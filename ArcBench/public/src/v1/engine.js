// Pure rule engine. Coordinates are screen pixels, y increases down the page.
// The same trace and damage functions evaluate candidates and resolve live turns.
export const WORLD={w:1280,h:576,gravity:360,wind:22,maxTurns:24,maxHp:1000}
export const GUNS={
 shell:{name:'榴弹',cost:0,damage:256,r:84,dig:50,color:'#ffb13a',count:1},
 drill:{name:'地裂弹',cost:16,damage:183,r:87,dig:91,color:'#51effc',count:1},
 split:{name:'三联弹',cost:34,damage:124,r:77,dig:41,color:'#a381ff',count:3},
 nova:{name:'超载炮',cost:76,damage:428,r:112,dig:82,color:'#ff5950',count:1}
}
export const MAPS={harbor:'流云港',ridge:'风车岭',rift:'断桥湾'}
export const DEFAULTS={map:'harbor',seed:37,blue:'codex',red:'neon'}
export const SIDES=['blue','red']
export const clamp=(n,a,b)=>Math.max(a,Math.min(b,n))
export const other=side=>side==='blue'?'red':'blue'
export const sign=side=>side==='blue'?1:-1
export const GRAVE=716
const RAD=Math.PI/180
export function random(seed){
 let v=seed>>>0
 return ()=>{v=(v+0x6d2b79f5)|0;let a=Math.imul(v^(v>>>15),1|v);a^=a+Math.imul(a^(a>>>7),61|a);return ((a^(a>>>14))>>>0)/4294967296}
}
function windAt(seed,turn){
 return Math.round((random((seed^Math.imul(turn,2654435769))>>>0)()*8-4)*10)/10
}
function generate(map,seed){
 const rand=random(seed*7+Object.keys(MAPS).indexOf(map)*654791)
 const x0=Math.round(183+rand()*62),phase=rand()*6.28,bump=rand()*28
 const base=map==='rift'?405:map==='ridge'?370:390
 const crown=map==='ridge'?112+rand()*48:map==='harbor'?54:5
 const ground=Array(WORLD.w+1),floor=Array(WORLD.w+1)
 for(let x=0;x<=WORLD.w;x++){
  const d=Math.min(x,WORLD.w-x),c=640-d
  const gap=d<30||(map==='rift'?d>362&&d<482:map==='harbor'?d>421&&d<475:false)
  const wave=13*Math.sin(phase+d/61)+14*Math.cos(d/98+phase)+3*Math.sin(d/22+phase)
  const platform=map==='rift'&&d>450?82:0
  const edge=map==='rift'?Math.min(d-30,Math.abs(d-422)-57):map==='harbor'?Math.min(d-30,Math.abs(d-448)-25):d-30
  const top=Math.round(base+wave-bump*.52-crown*Math.exp(-((c*c)/19050))-platform)
  const thick=Math.round(121+bump+18*Math.sin(d/63+phase)+12*Math.cos(d/48-phase)+12*Math.sin(d/10)*Math.sin(d/15))
  const underside=Math.min(565,top+Math.round(thick*clamp(edge/72,.13,1))+Math.round(7*Math.cos(d*.47)))
  floor[x]=gap?0:underside
  ground[x]=gap?GRAVE:top
 }
 return {x0,ground,floor}
}
export function create(config={}){
 const map=config.map??DEFAULTS.map,seed=Number(config.seed??DEFAULTS.seed)
 if(!Object.hasOwn(MAPS,map)||!Number.isInteger(seed)||seed<1||seed>2147483647)throw Error('地图或种子无效')
 const {x0,ground,floor}=generate(map,seed)
 const pilot=(side,x)=>({side,x,y:ground[x],hp:1000,energy:48,shield:0,dealt:0,hits:0,fired:0,fallen:false})
 return {version:1,map,seed,ground,floor,turn:1,side:'blue',wind:windAt(seed,1),blue:pilot('blue',x0),red:pilot('red',1280-x0),result:null}
}
export function rock(s,x){return Math.max(0,s.floor[x]-s.ground[x])}
export function facts(s){
 const a=s[s.side],b=s[other(s.side)]
 return {turn:s.turn,hp:a.hp,enemyHp:b.hp,energy:a.energy,enemyEnergy:b.energy,shield:b.shield,
  distance:Math.abs(a.x-b.x),height:b.y-a.y,wind:sign(s.side)*s.wind,rock:rock(s,a.x),enemyRock:rock(s,b.x),lead:a.hp-b.hp}
}
export function price({move,gun,guard}){
 return GUNS[gun].cost+(guard?22:0)+Math.ceil(Math.abs(move)/4)
}
export function costReason(s,a){
 if(s.result)return '本局已经结束'
 if(!a||!Object.hasOwn(GUNS,a.gun)||typeof a.guard!=='boolean')return '弹种或护盾无效'
 if(!Number.isInteger(a.move)||Math.abs(a.move)>88)return '移动上限为 88'
 if(!Number.isInteger(a.angle)||a.angle<8||a.angle>82)return '仰角范围为 8° 到 82°'
 if(!Number.isInteger(a.power)||a.power<16||a.power>100)return '力度范围为 16 到 100'
 const x=s[s.side].x+sign(s.side)*a.move
 if(x<42||x>1238||s.ground[x]===GRAVE)return '无法在此处降落'
 if((s[other(s.side)].x-x)*sign(s.side)<105)return '与对方至少保持 105 距离'
 if(price(a)>s[s.side].energy)return '能量不足'
 return ''
}
export function action(s,raw){
 const bad=costReason(s,raw)
 if(bad)throw Error(bad)
 const {move,angle,power,gun,guard,node}=raw
 return {move,angle,power,gun,guard,...(Number.isInteger(node)&&node>=0&&node<15?{node}:{})}
}
export function muzzle(x,y,d,angle){
 return {x:x+d*(22+45*Math.cos(angle*RAD)),y:y-23-45*Math.sin(angle*RAD)}
}
const sq=(x,y)=>x*x+y*y
function trace(s,sx,sy,b,d,angle,power,collect){
 const speed=95+5.3*power,vx=d*speed*Math.cos(angle*RAD),vy=-speed*Math.sin(angle*RAD),ax=11*s.wind
 const start=muzzle(sx,sy,d,angle)
 let x=start.x,y=start.y,time=0,kind='',t=0
 const path=collect?[]:null
 // 120 Hz exact parabola samples. Shots may cross the top of the viewport.
 for(let i=0;i<=780;i++){
  t=i/120;x=start.x+vx*t+ax*t*t;y=start.y+vy*t+180*t*t
  if(collect&&i%3===0)path.push([x,y,t])
  if(x<0||x>1280||y>626){kind='miss';break}
  if(sq(x-b.x,y-b.y+34)<=27*27){kind='direct';break}
  if(t>.14&&sq(x-sx,y-sy+34)<=27*27){kind='rebound';break}
  const k=Math.round(x)
  if(y>=s.ground[k]&&y<=s.floor[k]){kind='land';break}
 }
 time=t
 if(collect){
  if(path.at(-1)[2]!==t)path.push([x,y,t])
  return {x,y,time,path,kind:kind||'miss',angle}
 }
 return {x,y,kind:kind||'miss'}
}
function cutAt(s,gun,x,y,px,py){
 const dx=x-px
 if(Math.abs(dx)>=gun.dig||y===GRAVE)return y
 const d=Math.sqrt(gun.dig**2-dx**2)
 if(py-d>s.floor[x])return y
 const next=Math.max(y,Math.round(py+d))
 return next>=s.floor[x]?GRAVE:next
}
function finishUnit(s,origin,x,y,shots,gun,shield){
 let to=y,raw=0,miss=500
 for(const shot of shots){
   if(shot.kind==='miss')continue
   const dist=Math.sqrt(sq(shot.x-x,shot.y-y+34))
   miss=Math.min(miss,dist)
   raw+=Math.round(gun.damage*clamp((gun.r-dist)/(gun.r-27),0,1))
   to=cutAt(s,gun,x,to,shot.x,shot.y)
 }
 const blocked=Math.min(raw,shield)
 const fall=to===GRAVE?origin.hp:Math.round(Math.max(0,to-y-38)*1.15)
 const lost=Math.min(origin.hp,raw-blocked+fall)
 return {x,y:to,rock:Math.max(0,s.floor[x]-to),raw,miss,blocked,fall,lost,hp:origin.hp-lost}
}
function getResult(s,a,b){
 const tied=a.hp===b.hp
 if(a.hp>0&&b.hp>0&&s.turn<WORLD.maxTurns)return null
 const winner=tied?'draw':a.hp>b.hp?s.side:other(s.side),loser=a.hp>b.hp?b:a
 const reason=tied?'draw':loser.y===GRAVE?'fall':loser.hp===0?'ko':'hp'
 return {winner,reason,turn:s.turn}
}
export function evaluate(s,a,collect=false){
 const me=s[s.side],foe=s[other(s.side)],gun=GUNS[a.gun],d=sign(s.side)
 const x=me.x+d*a.move,y=s.ground[x],shots=[]
 for(let n=0;n<gun.count;n++){
   const angle=a.angle+(gun.count===3?(n-1)*3:0)
   shots.push(trace(s,x,y,foe,d,angle,a.power,collect))
 }
 const own=finishUnit(s,me,x,y,shots,gun,0)
 const enemy=finishUnit(s,foe,foe.x,foe.y,shots,gun,foe.shield)
 const r=getResult(s,own,enemy),left=Math.min(100,me.energy-price(a)+30)
 const metrics={win:+(r?.winner===s.side),loss:+(r?.winner===foe.side),draw:+(r?.winner==='draw'),
   damage:enemy.lost,selfDamage:own.lost,blocked:enemy.blocked,guard:+a.guard,left,charged:+(left>=76),
   dig:rock(s,foe.x)-enemy.rock,ownRock:own.rock,advance:a.move,altitude:enemy.y-own.y,gap:Math.abs(foe.x-x),
   miss:enemy.miss,angle:a.angle,power:a.power}
 return collect?{a,own,enemy,shots,metrics,result:r,launch:{x,y}}:metrics
}
export function resolve(s,raw){
 const a=action(s,raw)
 const side=s.side,foe=other(side),r=evaluate(s,a,true),gun=GUNS[a.gun]
 const ground=s.ground.slice()
 for(const p of r.shots)if(p.kind!=='miss'){
  const from=Math.max(0,Math.floor(p.x-gun.dig)),until=Math.min(1280,Math.ceil(p.x+gun.dig))
  for(let x=from;x<=until;x++)ground[x]=cutAt(s,gun,x,ground[x],p.x,p.y)
 }
 const apply=(p,q)=>({...p,x:q.x,y:q.y,hp:q.hp,fallen:q.y===GRAVE})
 const me=apply(s[side],r.own),enemy=apply(s[foe],r.enemy)
 me.fired++;me.dealt+=r.enemy.lost;me.hits+=+(r.enemy.raw>0)
 me.energy=r.metrics.left;me.shield=a.guard?125:0
 enemy.energy=Math.min(100,enemy.energy+(r.enemy.lost?14:0));enemy.shield=0
 const next={...s,[side]:me,[foe]:enemy,ground,result:r.result}
 if(!r.result){next.turn++;next.side=foe;next.wind=windAt(s.seed,next.turn)}
 return {before:s,after:next,...r}
}
export function summary(s){
 const value=({hp,dealt,hits,fired,fallen})=>({hp,dealt,hits,fired,fallen})
 return {result:s.result,blue:value(s.blue),red:value(s.red)}
}
export function record(config,players,actions,state){
 return {format:'arc-bench',version:1,map:config.map,seed:config.seed,players:{...players},actions,score:summary(state)}
}
export function replay(tape){
 if(!tape||tape.format!=='arc-bench'||tape.version!==1||!Array.isArray(tape.actions)||tape.actions.length>WORLD.maxTurns||
  !SIDES.every(k=>typeof tape.players?.[k]==='string'&&tape.players[k].length<=40))throw Error('回放格式无效')
 let s=create(tape)
 const rounds=[]
 for(const a of tape.actions){const r=resolve(s,a);rounds.push(r);s=r.after}
 if(JSON.stringify(summary(s))!==JSON.stringify(tape.score))throw Error('动作与存档比分不符')
 return {rounds,final:s}
}
