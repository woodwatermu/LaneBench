import {fmt,sideName} from './ui.js'
const cap=(v,a,b)=>Math.min(b,Math.max(a,v))
const fallback={gun:'shell',move:0,power:72,angle:35,guard:false}
export const weapons={shell:'榴弹',drill:'地裂弹',split:'三联弹',nova:'超载炮'}
export const shot=a=>[a.fly?'飞往'+['下层','中层','高台'][a.fly.deck]+' '+a.fly.x:a.move?(a.move>0?'前进 ':'后撤 ')+Math.abs(a.move):'原地',
  a.guard?'开盾':null,weapons[a.gun],a.angle+'°',a.power+' 力'].filter(Boolean).join(' · ')
export function invoice(b){
 return [b.movement?(b.movement===40?'飞行 −':'短跳 −')+b.movement:null,b.refund?'补给 +'+b.refund:null,b.guard?'盾 −'+b.guard:null,'弹药 −'+b.weapon,'余 '+b.left+' AP'].filter(Boolean).join('  ')
}
export async function makeScene(spec,container){
 const scene=spec.game==='arc'?new Artillery(spec):new Lane(spec)
 await scene.init(container)
 return scene
}
class Engine{
 constructor(spec){
  this.spec=spec;this.duration=0;this.t=0;this.age=0;this.audioOn=true;this.ready=false;this.rate=spec.game==='arc'?1:4
  this.frozen=false;this.current=0;this.complete=false;this.entries=[]
 }
 get waiting(){return !this.complete&&this.t>=this.duration}
 get ended(){return this.complete&&this.t>=this.duration}
 tick(dt,now){
   const before=this.t
   this.age+=dt
   if(!this.frozen)this.t=Math.min(this.duration,this.t+dt*this.rate)
   this.paint(before,now)
 }
 async sound(v){
   this.audioOn=v
   try{await this.fx.enable(v)}catch{this.audioOn=false}
 }
}
class Artillery extends Engine{
 async init(container){
   const [engine,seq,{Field},{Effects},{turnEntry}]=await Promise.all([import('/bench/arc/src/engine.js'),import('/bench/arc/src/timeline.js'),import('/bench/arc/src/view.js'),import('/bench/arc/src/audio.js'),import('/bench/arc/src/turn.js')])
   this.engine=engine;this.seq=seq;this.row=turnEntry
   this.state=engine.createLive(this.spec)
   container.innerHTML='<canvas id="field" aria-label="3D 炮战"></canvas>'
   this.fx=new Effects()
   this.field=new Field(container.querySelector('#field'))
   await this.field.ready
   this.field.reset(this.state)
   this.ready=true;this.log=[]
 }
 append(list){
   for(const item of list.slice(this.entries.length)){
     const r=this.engine.resolve(this.state,item.action)
     const e=this.seq.timeline(r,this.duration)
     this.entries.push(e);this.log.push(this.row(r,item.ms,item.attempts))
     this.state=r.after;this.duration=e.end
   }
 }
 setTape(t){
   if(t.version!==3)throw Error('旧版对局请从旧版档案中回放')
   const {rounds}=this.engine.replay(t)
   this.append(rounds.map((r,i)=>({action:r.a,ms:t.decisions?.[i]?.ms||0,attempts:t.decisions?.[i]?.attempts||1})))
   this.complete=true
 }
 seek(t){
   this.t=cap(t,0,this.duration)
   this.old=-1
   this.paint(this.t,performance.now())
 }
 paint(previous){
   const e=this.t<this.duration?this.seq.current(this.entries,this.t):null
   const s=e?.r.before||this.state
   if(e&&this.last!==e)this.field.mount(e.r.after)
   this.field.render(s,this.t,e,e?.r.a||fallback,false,this.age)
   if(e&&this.audioOn&&this.t>previous)for(const [when,id,gain,rate,pan] of e.cues){
     if(e.at+when>=previous&&e.at+when<this.t)this.fx.cue(id,gain,rate,pan)
   }
   this.frame=e;this.last=e
   this.current=e?e.r.before.turn:this.state.turn
 }
 info(){
   const e=this.frame,r=e?.r,dt=this.t-(e?.at||0),s=r?.before||this.state
   const post=e&&dt>=e.last
   const a=post?r.after:s
   const players=['blue','red'].map(k=>{
     let ap=a[k].ap
     if(e&&s.side===k&&!post){
       if(dt>=e.warm)ap-=r.bill.movement-r.bill.refund+r.bill.guard
       if(dt>=e.fire)ap=r.bill.left
     }
     return {hp:a[k].hp,max:1000,value:ap,status:ap+' AP',extra:a[k].shield?'盾 '+a[k].shield:''}
   })
   const event=e?this.log[s.turn-1]:this.log.at(-1)
   return {players,side:s.side,center:'第 '+s.turn+' 回合',wind:s.wind,
      text:e?shot(r.a):'',bill:e?invoice(r.bill):'',event,damage:post?r.enemy.lost:null,
      gpu:this.field.canvas.dataset.renderer==='webgl2'}
 }
 dispose(){this.field?.dispose();this.fx?.ctx?.close().catch(()=>{})}
}
class Lane extends Engine{
 async init(container){
   const [{Game},{Replay},{BattleView},{CombatAudio}]=await Promise.all([import('/src/game.js'),import('/src/replay.js'),import('/src/view.js'),import('/src/combat.js')])
   this.Replay=Replay
   container.innerHTML='<canvas id="field" aria-label="3D 中路"></canvas><canvas id="overlay"></canvas>'
   this.field=new BattleView(container)
   this.field.setCamera('fight')
   this.fx=new CombatAudio()
   this.field.onEffect=e=>{if(this.audioOn&&!this.frozen)this.fx.event(e)}
   this.state=new Game({hero:this.spec.map,seed:this.spec.seed,blue:'external',red:'external'}).state()
   this.show(true);this.ready=true
 }
 setTape(t){
   this.replay=new this.Replay(t)
   if(!this.replay.verify())throw Error('回放复核失败')
   this.replay.reset();this.duration=t.ticks/this.replay.hz
   this.complete=true;this.seek(0)
 }
 show(silent){
   const phase=this.state.result?'ended':!this.complete?'ready':this.frozen?'paused':'running'
   this.field.show({...this.state,id:'arena',phase,replay:true,speed:this.rate,players:this.spec.players},silent)
   this.phase=phase
 }
 seek(t){
   if(!this.replay)return
   this.t=cap(t,0,this.duration)
   this.replay.seek(Math.round(this.t*this.replay.hz))
   this.state=this.replay.game.state();this.show(true)
 }
 paint(previous,now){
   if(this.replay){
     const endTick=Math.floor(this.t*this.replay.hz+1e-5)
     let changed=false
     while(this.replay.game.tick<endTick&&this.replay.next())changed=true
     if(changed||!this.ended&&this.frozen!==(this.phase==='paused')){
       this.state=this.replay.game.state();this.show(false)
     }
   }
   this.field.render(now)
 }
 info(){
   const players=this.state.heroes.map(p=>({hp:Math.round(p.hp),max:Math.round(p.maxHp),value:p.energy,
     status:p.kills+' 击杀 · '+p.cs+' 补刀',extra:'Lv.'+p.level}))
   return {players,center:fmt(this.state.time),sub:'第 '+this.state.wave+' 波',
     text:'英雄击杀 '+players.map((p,i)=>this.state.heroes[i].kills).join(' 比 '),
     bill:'补刀 '+this.state.heroes.map(p=>p.cs).join(' 比 ')+'　·　经济 '+this.state.heroes.map(p=>p.earned).join(' 比 '),
     gpu:this.field.is3d}
 }
 dispose(){
   this.field?.watchSize?.disconnect();this.field?.renderer?.dispose()
   this.fx?.context?.close().catch(()=>{})
 }
}
