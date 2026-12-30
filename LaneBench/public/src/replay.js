import { Game,cleanAction } from './game.js'
import { Game as Previous } from './v2/game.js'
import { Game as Original } from './v1/game.js'
import { VERSION,HZ } from './rules.js'

export function score(g){
  return g.heroes.map(({side,role,level,kills,deaths,cs,csNearby,earned,damage,towerDamage,items})=>
    ({side,role,level,kills,deaths,cs,csNearby,earned,damage,towerDamage,items:[...items]}))
}
export function createTape(game,players={},meta={}){
  return {format:'lane-bench',version:VERSION,config:{...game.config},players:{...players},...meta,frames:[],ticks:0}
}
export function appendFrame(g,tape,actions) {
  const frame=[g.tick,null,null]
  if(actions.blue)frame[1]=cleanAction(actions.blue)
  if(actions.red)frame[2]=cleanAction(actions.red)
  if(frame[1]||frame[2])tape.frames.push(frame)
  g.step(actions)
  tape.ticks=g.tick
  if(g.result)finalize(g,tape)
}
export function finalize(g,tape){
  tape.ticks=g.tick
  tape.result=g.result
  tape.score=score(g)
  tape.events=g.log
  return tape
}
export class Replay{
  constructor(tape){
    if(!tape||tape.format!=='lane-bench'||![VERSION,'2.1.0','2.0.0','1.0.0'].includes(tape.version)||!Number.isInteger(tape.ticks)||
      tape.ticks<0||tape.ticks>HZ*7200||!Array.isArray(tape.frames)||tape.frames.length>tape.ticks)throw Error('录像文件无效或版本不兼容')
    this.tape=tape
    this.Engine=tape.version==='1.0.0'?Original:tape.version==='2.0.0'?Previous:Game
    this.hz=this.Engine===Original?20:HZ
    this.cache=new Map()
    this.reset()
  }
  reset(){this.pos=0;this.game=new this.Engine(this.tape.config)}
  next(){
    const g=this.game
    if(g.tick>=this.tape.ticks||g.result)return false
    const f=this.tape.frames[this.pos],a={}
    if(f&&f[0]===g.tick){if(f[1])a.blue=f[1];if(f[2])a.red=f[2];this.pos++}
    g.step(a)
    if(g.tick%(this.hz*15)===0&&!this.cache.has(g.tick)&&this.cache.size<160)
      this.cache.set(g.tick,{pos:this.pos,game:structuredClone({...g,log:g.log.slice(-40)})})
    return true
  }
  seek(tick){
    const to=Math.max(0,Math.min(Math.round(tick),this.tape.ticks))
    if(to<this.game.tick)this.reset()
    let best=this.game.tick
    for(const key of this.cache.keys())if(key<=to&&key>best)best=key
    if(best>this.game.tick){
      const copy=structuredClone(this.cache.get(best))
      this.game=Object.assign(new this.Engine(this.tape.config),copy.game)
      this.pos=copy.pos
    }
    while(this.game.tick<to&&this.next()){}
    return this.game.state()
  }
  verify(){
    this.seek(this.tape.ticks)
    return this.game.tick===this.tape.ticks&&this.pos===this.tape.frames.length&&
      JSON.stringify(score(this.game))===JSON.stringify(this.tape.score)&&
      JSON.stringify(this.game.result)===JSON.stringify(this.tape.result)
  }
}
