import { randomBytes } from 'node:crypto'
import { EventEmitter } from 'node:events'
import { Game,observe,cleanAction } from '../public/src/game.js'
import { createTape,appendFrame,finalize } from '../public/src/replay.js'
import { MODES,HZ,SIDES } from '../public/src/rules.js'
import { baseline } from '../public/src/bots.js'
import {policies} from './book.mjs'
const nonce=()=>randomBytes(18).toString('base64url')
const sanitize=s=>typeof s==='string'?s.replace(/[^\p{L}\p{N}_.() ·-]/gu,'').trim().slice(0,26):''
export function fault(message,status=400){return Object.assign(Error(message),{status})}
export class Room extends EventEmitter {
  constructor(opts,{fast=false}={}){
    super()
    this.id=randomBytes(6).toString('hex')
    this.created=Date.now()
    this.lastSeen=this.created
    this.game=new Game(opts)
    this.c=this.game.config
    this.speed=this.c.speed
    this.interactive=SIDES.some(side=>this.c[side]==='human')
    this.host=nonce()
    this.keys={}
    this.inputs={}
    this.pending={}
    this.connected={}
    this.players={}
    this.fast=fast
    this.phase='ready'
    this.next=0
    this.nextPaint=0
    this.clients=new Set()
    for(const side of SIDES){
      if(this.c[side]==='external')this.keys[side]=nonce()
      this.players[side]=this.keys[side]?(sanitize(opts.players?.[side])||MODES.external):MODES[this.c[side]]
    }
    this.tape=createTape(this.game,this.players,{id:this.id,created:this.created})
  }
  hostCheck(key){if(this.host!==key)throw fault('仅房主可以进行此操作',403)}
  sideOf(key) {
    const side=SIDES.find(s=>this.keys[s]&&this.keys[s]===key)
    if(!side)throw fault('接入凭证无效',403)
    return side
  }
  mark(side){
    const first=!this.connected[side]||Date.now()-this.connected[side]>30000
    this.connected[side]=this.lastSeen=Date.now()
    if(first)this.broadcast()
  }
  get missing(){return this.game.tick%this.c.decision===0?Object.keys(this.keys).filter(s=>!this.pending[s]):[]}
  get state(){
    return {id:this.id,phase:this.phase,speed:this.speed,players:this.players,waiting:this.phase==='running'?this.missing:[],
      online:Object.keys(this.keys).filter(k=>this.connected[k]&&Date.now()-this.connected[k]<30000),
      ...this.game.state()}
  }
  control({op,speed}){
    if(this.phase==='closed')throw fault('对局已关闭',410)
    if(op==='close'){this.close();return}
    if(op==='speed'){
      if(![1,2,4,8,16].includes(speed))throw fault('倍速无效')
      this.speed=speed
    }else if(op==='start'&&['ready','paused'].includes(this.phase))this.phase='running'
    else if(op==='pause'&&this.phase==='running')this.phase='paused'
    else throw fault('无法执行该操作',409)
    this.next=performance.now()
    this.lastSeen=Date.now()
    this.broadcast()
    this.emit('change')
  }
  manual(side,action){
    if(this.c[side]!=='human'||this.phase!=='running')throw fault('该阵营未处于手动操作状态',409)
    const a=cleanAction(action)
    // A key can be pressed between two physics frames. Keep the one-shot part
    // even when a newer pointer position arrives in the same simulation tick.
    const prev=this.inputs[side]||{}
    for(const k of ['skill','aim','buy','sell','recall'])if(!a[k]&&prev[k])a[k]=prev[k]
    this.inputs[side]=a
  }
  canPlay(side,after=-1){
    return this.phase==='running'&&this.game.tick>after&&this.game.tick%this.c.decision===0&&!this.pending[side]
  }
  turn(side,after=-1){
    const canPlay=this.canPlay(side,after)
    return {phase:this.phase,tick:this.game.tick,side,canPlay,result:this.game.result,
      obs:canPlay||this.phase==='ended'?observe(this.game.state(),side):undefined}
  }
  submit(side,{tick,action}){
    if(tick!==this.game.tick||!this.canPlay(side))throw fault('已提交、过期或当前未轮到决策',409)
    this.pending[side]=cleanAction(action)
    this.mark(side)
    if(this.fast)this.pump(performance.now())
    return {accepted:tick}
  }
  advance(){
    const g=this.game, decision=g.tick%this.c.decision===0
    const actions={}
    let snap
    for(const side of SIDES){
      if(this.c[side]==='human'){
        if(this.inputs[side])actions[side]=this.inputs[side]
      }else if(decision){
        if(this.keys[side])actions[side]=this.pending[side]
        else actions[side]=(policies[this.c[side]]||baseline)(observe(snap??=g.state(),side))
      }
    }
    this.inputs={}
    this.pending={}
    appendFrame(g,this.tape,actions)
    if(g.result){
      this.phase='ended'
      this.emit('finish',this.tape)
      this.emit('change')
    }else if(g.tick%this.c.decision===0)this.emit('change')
  }
  pump(now){
    if(this.phase!=='running')return
    if(this.missing.length){
      this.next=now
      if(now>=this.nextPaint){this.nextPaint=now+500;this.broadcast()}
      return
    }
    let count=0
    while((this.fast||now>=this.next)&&this.phase==='running'&&!this.missing.length&&count<(this.fast?100:10)){
      this.advance()
      count++
      this.next+=1000/HZ/this.speed
    }
    if(this.next<now-500)this.next=now
    if(count&&(now>=this.nextPaint||this.game.result)){
      // At real speed send every 20 ms step to a human, including the first
      // step after a keypress. Keep the lower network rate for spectators.
      this.nextPaint=now+(this.interactive&&this.speed===1?0:26)
      this.broadcast()
    }
  }
  broadcast(){
    if(!this.clients.size)return
    const msg='data: '+JSON.stringify(this.state)+'\n\n'
    for(const client of this.clients)if(!client.writableNeedDrain&&!client.destroyed)client.write(msg)
  }
  close(){
    this.phase='closed';this.broadcast();this.emit('change')
    for(const r of this.clients)r.end()
    this.clients.clear()
  }
  replay(){return finalize(this.game,this.tape)}
}
