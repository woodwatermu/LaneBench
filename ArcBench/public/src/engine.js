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
// Keep the three predeclared tournament arenas separate from the extra challenge.
export const ARENAS={...MAPS,bastion:'双闸要塞'}
// The historical v1/v2 tapes use energy. Endpoint matches have a separate single-turn budget.
export {AP}
export const DEFAULTS={map:'harbor',seed:37,blue:'codex',red:'neon'}
export const SIDES=['blue','red']
import {clamp,random,GRAVE,LAYERS,AP,FLIGHT_COST,MIN_GAP,generate,layer,thickness,coverAt,cacheAt,
  surface,supported,destinationError,flightSites} from './islands.js'
import * as classic from './v1/engine.js'
export {clamp,random,GRAVE,layer,flightSites}
export const other=side=>side==='blue'?'red':'blue'
export const sign=side=>side==='blue'?1:-1
export const face=(s,side=s.side)=>Math.sign(s[other(side)].x-s[side].x)||sign(side)
export const HULL=27
const RAD=Math.PI/180
function windAt(seed,turn){
 return Math.round((random((seed^Math.imul(turn,2654435769))>>>0)()*8-4)*10)/10
}
export function create(config={}){
 const map=config.map??DEFAULTS.map,seed=Number(config.seed??DEFAULTS.seed)
 if(!Object.hasOwn(ARENAS,map)||!Number.isInteger(seed)||seed<1||seed>2147483647)throw Error('地图或种子无效')
 const {x0,...ground}=generate(map,seed)
 const version=config.version===2?2:3
 const pilot=(side,x)=>({side,x,y:ground.ground[x],deck:0,lock:0,hp:1000,...(version===3?{ap:AP.max}:{energy:48}),shield:0,dealt:0,hits:0,fired:0,fallen:false,flights:0,pickups:0,descents:0})
 return {version,map,seed,...ground,turn:1,side:'blue',wind:windAt(seed,1),blue:pilot('blue',x0),red:pilot('red',1280-x0),result:null}
}
export const createArchive=(config={})=>create({...config,version:2})
export const createLive=(config={})=>create({...config,version:3})
export function rock(s,x,k){
 const who=x===s.blue.x?s.blue:x===s.red.x?s.red:null
 return thickness(s,k??who?.deck??0,x)
}
export function facts(s){
 if(s.version===1)return classic.facts(s)
 const a=s[s.side],b=s[other(s.side)]
 const live=s.version===3
 return {turn:s.turn,hp:a.hp,enemyHp:b.hp,...(live?{ap:a.ap,enemyAP:b.ap}:{energy:a.energy,enemyEnergy:b.energy}),shield:b.shield,
  distance:Math.abs(a.x-b.x),height:b.y-a.y,wind:face(s)*s.wind,rock:rock(s,a.x),enemyRock:rock(s,b.x),lead:a.hp-b.hp,
  canFly:+(live?a.ap>=AP.fly:!a.lock&&a.energy>=FLIGHT_COST),enemyCanFly:+(live?!s.result:!b.lock&&b.energy>=FLIGHT_COST),
  deck:a.deck,enemyDeck:b.deck,cover:coverAt(s,a.deck,a.x),enemyCover:coverAt(s,b.deck,b.x),
  loot:s.caches.filter(q=>!q.used).length,exposed:+(a.deck>0&&s.ground[a.x]===GRAVE)}
}
// Energy price for archived strategies only. Current turns use budget(state, action).
export function price({move,gun,guard,fly}){
 return GUNS[gun].cost+(guard?22:0)+(fly?FLIGHT_COST:Math.ceil(Math.abs(move)/4))
}
export function origin(s,a){
 const m=s[s.side],foe=s[other(s.side)]
 const x=a.fly?.x??m.x+face(s)*a.move,deck=a.fly?.deck??m.deck??0
 return {x,y:surface(s,deck,x),deck,d:Math.sign(foe.x-x)||face(s)}
}
export function budget(s,a){
 const {x,deck}=origin(s,a)
 const start=s[s.side].ap
 const movement=a.fly?AP.fly:Math.ceil(Math.abs(a.move)/4)
 // A supply is collected after movement and before arming. It cannot finance the move itself.
 const refund=cacheAt(s,deck,x)?Math.min(AP.cache,AP.max-start+movement):0
 const weapon=AP[a.gun],guard=a.guard?AP.guard:0
 const total=movement+weapon+guard-refund
 return {start,movement,refund,weapon,guard,total,left:start-total}
}
export function costReason(s,a){
 if(s.version===1)return classic.costReason(s,a)
 if(s.result)return '本局已经结束'
 if(!a||typeof a.gun!=='string'||!Object.hasOwn(GUNS,a.gun)||typeof a.guard!=='boolean')return '弹种或护盾无效'
 if(!Number.isInteger(a.move)||Math.abs(a.move)>88)return '移动上限为 88'
 if(!Number.isInteger(a.angle)||a.angle<8||a.angle>82)return '仰角范围为 8° 到 82°'
 if(!Number.isInteger(a.power)||a.power<16||a.power>100)return '力度范围为 16 到 100'
 if(a.fly!=null){
  if(a.move)return '同一回合不能同时跳跃和飞行'
  const error=destinationError(s,a.fly)
  if(error)return error
 }else if(a.move){
  const me=s[s.side],foe=s[other(s.side)]
  const {x,y,deck}=origin(s,a)
  if(!supported(s,deck,x)||Math.abs(me.y-y)>52)return '跳跃落点不稳，可改用飞行'
  if(Math.abs(foe.x-x)<MIN_GAP)return '与对方至少保持 110 距离'
  for(let u=1;u<8;u++){
   const dx=Math.round(me.x+(x-me.x)*u/8),dy=me.y+(y-me.y)*u/8-Math.sin(u*Math.PI/8)*34
   if(surface(s,deck,dx)<dy-9)return '岩壁挡住跳跃路线'
   for(let j=deck+1;j<LAYERS;j++)if(layer(s,j).floor[dx]>dy-72)return '上方空间不足，试试飞行'
  }
 }
 if(s.version===3){
   const bill=budget(s,a)
   if(bill.movement>bill.start)return '行动点不足，无法移动'
   return bill.left<0?'行动点不足，还差 '+(-bill.left)+' AP':''
 }
 if(price(a)>s[s.side].energy)return '能量不足，还差 '+(price(a)-s[s.side].energy)+' 点'
 return ''
}
export function action(s,raw){
 const bad=costReason(s,raw)
 if(bad)throw Error(bad)
 const {move,angle,power,gun,guard,node,fly}=raw
 const out={move,angle,power,gun,guard}
 if(fly)out.fly={x:fly.x,deck:fly.deck}
 if(s.version!==3&&Number.isInteger(node)&&node>=0&&node<18)out.node=node
 return out
}
export function muzzle(x,y,d,angle){
 return {x:x+d*(22+45*Math.cos(angle*RAD)),y:y-23-45*Math.sin(angle*RAD)}
}
const sq=(x,y)=>x*x+y*y
function intersects(s,x,y){
 if(y<140)return -1
 if(y>=s.ground[x]&&y<=s.floor[x])return 0
 const a=s.decks[0],b=s.decks[1]
 if(y>=a.ground[x]&&y<=a.floor[x])return 1
 if(y>=b.ground[x]&&y<=b.floor[x])return 2
 return -1
}
function trace(s,sx,sy,b,d,angle,power,collect){
 const speed=95+5.3*power,vx=d*speed*Math.cos(angle*RAD),vy=-speed*Math.sin(angle*RAD),ax=11*s.wind
 const start=muzzle(sx,sy,d,angle)
 let x=start.x,y=start.y,kind='',deck=-1,t=0
 const path=collect?[]:null
 // Test the gap between the gun pivot and the muzzle too. A wall at
 // point-blank range must not let a long barrel fire through it.
 for(let i=1;i<15;i++){
   const xx=sx+d*22+i*(start.x-sx-d*22)/15,yy=sy-23+i*(start.y-sy+23)/15
   const k=intersects(s,Math.round(xx),yy)
   if(k>=0){deck=k;x=xx;y=yy;kind='land';if(collect)path.push([x,y,0]);break}
 }
 for(let i=0;!kind&&i<=780;i++){
   t=i/120;x=start.x+vx*t+ax*t*t;y=start.y+vy*t+180*t*t
   if(collect&&i%3===0)path.push([x,y,t])
   if(x<0||x>1280||y>=GRAVE-1){kind='miss';break}
   deck=intersects(s,Math.round(x),y)
   if(deck>=0){kind='land';break}
   if(sq(x-b.x,y-b.y+34)<=HULL*HULL){kind='direct';break}
   if(t>.14&&sq(x-sx,y-sy+34)<=HULL*HULL){kind='rebound';break}
 }
 if(collect){
   if(path.at(-1)[2]!==t)path.push([x,y,t])
   return {x,y,time:t,path,kind:kind||'miss',angle,deck}
 }
 return {x,y,kind:kind||'miss',deck}
}
// One continuous top and bottom per slab and column. Impacts on the underside
// remove the underside first. Hitting a bridge no longer erases a floor below.
function carve(s,k,x,gun,shots){
 const slab=layer(s,k)
 let y=slab.ground[x],base=slab.floor[x]
 if(y===GRAVE)return {y,base:0}
 for(const p of shots){
   if(p.kind==='miss'||Math.abs(x-p.x)>=gun.dig)continue
   const r=Math.sqrt(gun.dig**2-(p.x-x)**2)
   if(p.y-r>base||p.y+r<y)continue
   if(p.y>(y+base)/2)base=Math.min(base,Math.floor(p.y-r))
   else y=Math.max(y,Math.round(p.y+r))
   if(y+3>=base)return {y:GRAVE,base:0}
 }
 return {y,base}
}
function finishUnit(s,p,x,y,k,shots,gun,shield,health=0){
 let raw=0,miss=500
 for(const shot of shots){
   if(shot.kind==='miss')continue
   const dist=Math.sqrt(sq(shot.x-x,shot.y-y+34))
   miss=Math.min(miss,dist)
   raw+=Math.round(gun.damage*clamp((gun.r-dist)/(gun.r-HULL),0,1))
 }
 const blocked=Math.min(raw,shield)
 let deck=k,ground=carve(s,k,x,gun,shots)
 while(ground.y===GRAVE&&deck>0)ground=carve(s,--deck,x,gun,shots)
 const to=ground.y,fall=to===GRAVE?p.hp+health:Math.round(Math.max(0,to-y-38)*1.15)
 const lost=Math.min(p.hp+health,raw-blocked+fall)
 const ownRock=Math.max(0,ground.base-to)
 return {x,y:to,deck,rock:ownRock,raw,miss,blocked,fall,lost,hp:p.hp+health-lost,drop:k>deck&&to!==GRAVE}
}
function getResult(s,a,b){
 const tied=a.hp===b.hp
 if(a.hp>0&&b.hp>0&&s.turn<WORLD.maxTurns)return null
 const winner=tied?'draw':a.hp>b.hp?s.side:other(s.side),loser=a.hp>b.hp?b:a
 const reason=tied?'draw':loser.y===GRAVE?'fall':loser.hp===0?'ko':'hp'
 return {winner,reason,turn:s.turn}
}

export function evaluate(s,a,collect=false){
 if(s.version===1)return classic.evaluate(s,a,collect)
 const me=s[s.side],foe=s[other(s.side)],gun=GUNS[a.gun]
 const launch=origin(s,a),{x,y,d,deck}=launch,shots=[]
 const cache=cacheAt(s,deck,x),heal=cache?Math.min(90,1000-me.hp):0
 for(let n=0;n<gun.count;n++){
   const angle=a.angle+(gun.count===3?(n-1)*3:0)
   shots.push(trace(s,x,y,foe,d,angle,a.power,collect))
 }
 const own=finishUnit(s,me,x,y,deck,shots,gun,0,heal)
 const enemy=finishUnit(s,foe,foe.x,foe.y,foe.deck,shots,gun,foe.shield)
 const r=getResult(s,own,enemy),left=s.version===3?budget(s,a).left:Math.min(100,me.energy-price(a)+30+(cache?18:0))
 let breach=0
 for(const p of shots)if(p.kind==='land'&&p.deck>0&&Math.abs(p.x-foe.x)<200&&p.y<foe.y-65){
   const px=Math.round(p.x),newCol=carve(s,p.deck,px,gun,shots)
   breach=Math.max(breach,thickness(s,p.deck,px)-Math.max(0,newCol.base-newCol.y))
 }
 const afterGap=Math.abs(foe.x-x)
 const metrics={win:+(r?.winner===s.side),loss:+(r?.winner===foe.side),draw:+(r?.winner==='draw'),
   damage:enemy.lost,selfDamage:own.lost,blocked:enemy.blocked,guard:+a.guard,left,charged:+(s.version!==3&&left>=76),
   dig:Math.max(0,rock(s,foe.x)-(enemy.deck===foe.deck?enemy.rock:0)),ownRock:own.rock,
   advance:Math.abs(foe.x-me.x)-afterGap,altitude:enemy.y-own.y,gap:afterGap,miss:enemy.miss,angle:a.angle,power:a.power,
   fly:+!!a.fly,flank:+(d!==face(s)),shelter:coverAt(s,deck,x),pickup:+!!cache,heal,breach,drop:+enemy.drop,
   risky:+(deck>0&&s.ground[x]===GRAVE)}
 return collect?{a,own,enemy,shots,metrics,result:r,launch,pickup:cache?.id??null}:metrics
}
export function resolve(s,raw){
 if(s.version===1)return classic.resolve(s,raw)
 const a=action(s,raw)
 const side=s.side,foe=other(side),r=evaluate(s,a,true),gun=GUNS[a.gun]
 const copy=v=>({ground:v.ground.slice(),floor:v.floor.slice()})
 const geology={...copy(s),decks:s.decks.map(copy)}
 for(const p of r.shots)if(p.kind!=='miss'){
   const from=Math.max(0,Math.floor(p.x-gun.dig)),until=Math.min(1280,Math.ceil(p.x+gun.dig))
   for(let x=from;x<=until;x++)for(let k=0;k<LAYERS;k++){
     const src=layer(s,k)
     if(p.y+gun.dig<src.ground[x]||p.y-gun.dig>src.floor[x])continue
     const col=carve(s,k,x,gun,r.shots),dst=layer(geology,k)
     dst.ground[x]=col.y;dst.floor[x]=col.base
   }
 }
 const caches=s.caches.map(c=>({...c,used:c.used||r.pickup===c.id||Math.abs(surface(geology,c.deck,c.x)-c.y)>=8}))
 const apply=(p,q)=>({...p,x:q.x,y:q.y,deck:q.deck,hp:q.hp,fallen:q.y===GRAVE,descents:p.descents+Number(q.drop)})
 const me=apply(s[side],r.own),enemy=apply(s[foe],r.enemy)
 me.fired++;me.dealt+=r.enemy.lost;me.hits+=+(r.enemy.raw>0)
 me.flights+=r.metrics.fly;me.pickups+=r.metrics.pickup
 if(s.version===3){
   r.bill=budget(s,a)
   me.ap=r.bill.left
   if(!r.result)enemy.ap=AP.max
 }else{
   me.lock=a.fly?1:Math.max(0,me.lock-1)
   me.energy=r.metrics.left
   enemy.energy=Math.min(100,enemy.energy+(r.enemy.lost?14:0))
 }
 me.shield=a.guard?125:0;enemy.shield=0
 const next={...s,...geology,[side]:me,[foe]:enemy,caches,result:r.result}
 if(!r.result){next.turn++;next.side=foe;next.wind=windAt(s.seed,next.turn)}
 return {before:s,after:next,...r}
}
export function summary(s){
 if(s.version===1)return classic.summary(s)
 const value=({hp,dealt,hits,fired,fallen,flights,pickups,descents})=>({hp,dealt,hits,fired,fallen,flights,pickups,descents})
 return {result:s.result,blue:value(s.blue),red:value(s.red)}
}
export function record(config,players,actions,state){
 return {format:'arc-bench',version:state.version,map:config.map,seed:config.seed,players:{...players},actions,score:summary(state)}
}
export function replay(tape){
 if(tape?.version===1)return classic.replay(tape)
 if(!tape||tape.format!=='arc-bench'||![2,3].includes(tape.version)||!Array.isArray(tape.actions)||tape.actions.length>WORLD.maxTurns||
  !SIDES.every(k=>typeof tape.players?.[k]==='string'&&tape.players[k].length<=40))throw Error('回放格式无效')
 let s=create(tape)
 const rounds=[]
 for(const a of tape.actions){const r=resolve(s,a);rounds.push(r);s=r.after}
 if(tape.version===3&&tape.decisions!=null){
   if(!Array.isArray(tape.decisions)||tape.decisions.length!==rounds.length)throw Error('决策记录不完整')
   for(let i=0;i<rounds.length;i++){
     const row=tape.decisions[i],r=rounds[i]
     if(row?.side!==r.before.side||row?.turn!==r.before.turn||!Number.isSafeInteger(row.ms)||row.ms<0||
       !Number.isSafeInteger(row.attempts)||row.attempts<1||
       !Object.keys(r.bill).every(k=>row.bill?.[k]===r.bill[k])||
       row.wind!==r.before.wind||row.damage!==r.enemy.lost||row.self!==r.own.lost||
       row.blocked!==r.enemy.blocked||row.fall!==r.enemy.fall||row.heal!==r.metrics.heal||
       row.drop!==!!r.metrics.drop||row.flank!==!!r.metrics.flank||
       row.hp?.[0]!==r.after.blue.hp||row.hp?.[1]!==r.after.red.hp||
       JSON.stringify(action(r.before,row.action))!==JSON.stringify(r.a))throw Error('第 '+(i+1)+' 回合记录不符')
   }
 }
 if(JSON.stringify(summary(s))!==JSON.stringify(tape.score))throw Error('动作与存档比分不符')
 return {rounds,final:s}
}
