import {randomBytes} from 'node:crypto'
import {setImmediate as yieldLoop} from 'node:timers/promises'
import {judge} from './referee.mjs'
import {isField,mission,treeFor,cards} from './web/field/catalog.js'
import {sideKeys} from './web/field/core.js'
import {Game,observe} from '../LaneBench/public/src/game.js'
import {HEROES,HZ,SIDES} from '../LaneBench/public/src/rules.js'
import {compileBook} from '../LaneBench/public/src/strategy.js'
import {createTape,appendFrame,Replay} from '../LaneBench/public/src/replay.js'
import {createLive,ARENAS,resolve,replay,record} from '../ArcBench/public/src/engine.js'
import {observation,turnEntry,readMove} from '../ArcBench/public/src/turn.js'
import {arcTask,laneTask,laneBook,profile,contact,ReplyError} from './agents.mjs'

const pair=(f,ids=SIDES)=>Object.fromEntries(ids.map(k=>[k,f(k)]))
const titled=(k,t)=>(k==='blue'?'蓝方':k==='red'?'红方':'选手 '+k.slice(1))+' · '+t
const last=()=>Date.now()
const terminal=new Set(['done','stopped','unscored'])
export function fieldSeat(game,input,k){
 if(input?.protocol==='book'&&isField(game)){
   const book=treeFor(game,input.book).book
   return {protocol:'book',name:String(input.name||book.title).trim().slice(0,28)||k,book}
 }
 return profile(input,k)
}
export function config(input){
 const {game,map,seed}=input||{}
 const list=game==='arc'?ARENAS:game==='lane'?HEROES:isField(game)?cards[game].map:null
 if(!list||typeof map!=='string'||!Object.hasOwn(list,map))throw Error('请选择游戏和场景')
 if(!Number.isInteger(seed)||seed<1||seed>2147483647)throw Error('种子应为 1 到 2147483647 的整数')
 const count=input.count??2
 if(!Number.isInteger(count)||count<2||count>(cards[game]?.maxSeats||2))throw Error('参赛人数不正确')
 const seats=pair(k=>{try{return fieldSeat(game,input[k],k)}catch(e){throw Error(titled(k,e.message))}},sideKeys(count))
 return {game,map,seed,seats}
}
const stat=()=>({requests:0,valid:0,ms:0,waiting:0,error:'',tries:0})
export class Match{
 constructor(input){
   const {game,map,seed,seats}=config(input)
   this.id=randomBytes(12).toString('hex')
   this.token=randomBytes(24).toString('hex')
   this.game=game;this.map=map;this.seed=seed
   this.ids=Object.keys(seats)
   this.players=pair(k=>seats[k].name,this.ids)
   this.seats=seats
   this.stats=pair(stat,this.ids)
   this.books={}
   this.created=this.touch=last()
   this.phase='ready';this.finished=0;this.journal=[];this.tape=null
   this.abort=new AbortController()
   this.state=game==='arc'?createLive({map,seed}):null
   this.busy=false
 }
 get terminal(){return terminal.has(this.phase)}
 snapshot(){
   const {id,game,map,seed,players,phase,created,finished,journal,stats,state}=this
   return {id,game,map,seed,players,phase,created,finished,journal,stats,now:last(),notice:this.notice||'',
     turn:state?.turn,side:state?.side,hp:state?[state.blue.hp,state.red.hp]:undefined,
     result:this.tape?.score?.result??this.tape?.result??null}
 }
 close(phase,notice=''){
   if(this.terminal)return
   this.phase=phase;this.notice=notice;this.finished=last()
   this.abort.abort()
   this.seats=null;this.books=null
   for(const k of this.ids)this.stats[k].waiting=0
 }
 async query(k,job,validate){
   const stats=this.stats[k],p=this.seats[k],started=last()
   if(stats.error&&stats.invalid)job.correction=stats.error
   stats.waiting=started;stats.requests++;stats.tries++;stats.error='';stats.invalid=false
   try{
     const answer=await contact(p,job,this.abort.signal)
     if(this.terminal)return null
     const value=validate(answer)
     stats.valid++
     return value
   }catch(error){
     if(this.terminal)return null
     const wrong=!(error instanceof ReplyError)
     stats.invalid=wrong
     // Never forward arbitrary content returned by a remote agent into a log or the other agent's prompt.
     stats.error=wrong?(this.game==='arc'||isField(this.game)?error.message:'中路行为书格式不正确，请检查装备、职业和规则条件'):error.message
     return null
   }finally{
     stats.waiting=0;stats.lastMs=last()-started;stats.ms+=stats.lastMs
   }
 }
 async arc(){
   while(!this.terminal&&!this.state.result){
     const s=this.state,k=s.side,obs=observation(s,this.journal)
     const job={version:1,game:'arc',kind:'turn',turn:s.turn,side:k,observation:obs,task:arcTask}
     if(this.seats[k].protocol==='agent')job.world=s
     const move=await this.query(k,job,answer=>readMove(s,obs,answer))
     if(this.terminal)return
     if(!move){this.phase='retry';return}
     const r=resolve(s,move)
     this.state=r.after
     this.journal.push(turnEntry(r,this.stats[k].lastMs,this.stats[k].tries))
     this.stats[k].tries=0
     if(this.pause&&!r.result){this.phase='paused';return}
     await yieldLoop()
   }
   if(this.terminal)return
   const t=record(this,this.players,this.journal.map(e=>e.action),this.state)
   t.decisions=this.journal
   replay(t);this.tape=t
   this.close('done')
 }
 async lane(){
   await Promise.all(SIDES.map(async side=>{
     if(this.books[side])return
     const job={version:1,game:'lane',kind:'strategy',side,task:laneTask(this.map),
       observation:{side,hero:this.map,seed:this.seed,cs:100,kills:2,decisionMs:200}}
     const value=await this.query(side,job,d=>laneBook(d,this.map))
     if(value&&!this.terminal)this.books[side]=value
   }))
   if(this.terminal)return
   if(!SIDES.every(k=>this.books[k])){this.phase='retry';return}
   this.phase='simulating'
   const choose=pair(k=>compileBook(this.books[k],this.map))
   const g=new Game({hero:this.map,seed:this.seed,blue:'external',red:'external',decision:10,cs:100,kills:2})
   const t=createTape(g,this.players,{id:this.id,tactics:this.books,onlyHero:this.map})
   while(!g.result&&g.tick<1800*HZ){
     if(this.terminal)return
     const moves={}
     if(g.tick%g.config.decision===0){
       const state=g.state()
       for(const k of SIDES)moves[k]=choose[k](observe(state,k))
     }
     appendFrame(g,t,moves)
     if(g.tick%1000===0)await yieldLoop()
   }
   if(!g.result){this.close('unscored','30 分钟模拟时间内没有达成胜利条件，本局不计分。');return}
   if(!new Replay(t).verify())throw Error('回放校验失败')
   this.tape=t;this.close('done')
 }
 async field(){
   await Promise.all(this.ids.map(async side=>{
     if(this.books[side])return
     const seat=this.seats[side]
     if(seat.protocol==='book'){
       this.books[side]=seat.book
       this.stats[side].valid=1
       this.stats[side].local=true
       return
     }
     const book=await this.query(side,mission(this,side),d=>treeFor(this.game,d).book)
     if(book&&!this.terminal)this.books[side]=book
   }))
   if(this.terminal)return
   if(!this.ids.every(k=>this.books[k])){this.phase='retry';return}
   this.phase='simulating'
   const {game,map,seed,players}=this
   const tape=await judge({game,map,seed,players,tactics:pair(k=>this.books[k],this.ids)},this.abort.signal)
   if(!this.terminal){this.tape=tape;this.close('done')}
 }
 async run(){
   if(this.busy||this.terminal||!['ready','retry','paused'].includes(this.phase))return
   this.busy=true;this.pause=false;this.phase='thinking'
   try{if(this.game==='arc')await this.arc();else if(isField(this.game))await this.field();else await this.lane()}
   catch{this.close('unscored','裁判校验未通过，未记录胜负。')}
   finally{this.busy=false}
 }
}
export function arena(){
 const rooms=new Map()
 const sweep=()=>{
   for(const [id,m] of rooms){
     if(!m.terminal&&last()-m.touch>30*60*1000)m.close('stopped','长时间未查看，对局已停止')
     if(m.terminal&&last()-m.touch>60*60*1000)rooms.delete(id)
   }
 }
 const timer=setInterval(sweep,60000)
 timer.unref()
 return {
   create(body){
     sweep()
     if([...rooms.values()].filter(m=>!m.terminal).length>=8)throw Error('当前运行中的对局过多')
     if(rooms.size>=64)for(const [id,m] of rooms)if(m.terminal){rooms.delete(id);break}
     const m=new Match(body)
     rooms.set(m.id,m)
     void m.run()
     return {id:m.id,token:m.token}
   },
   access(id,auth){
     const m=rooms.get(id)
     if(!m||auth!=='Bearer '+m.token)return null
     m.touch=last()
     return m
   },
   close(){clearInterval(timer);for(const m of rooms.values())m.close('stopped');rooms.clear()}
 }
}
