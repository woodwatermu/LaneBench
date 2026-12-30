// Public per-turn observation. The sight only measures one central trajectory.
// It does not score weapons, choose actions or look ahead into a future turn.
import {AP,ARENAS,GRAVE,GUNS,other,origin,face,budget,costReason,action,evaluate,flightSites} from './engine.js'
import {coverAt,cacheAt,destinationError,surface,thickness} from './islands.js'

function groundInfo(s,{x,deck}){
 return {x,y:surface(s,deck,x),deck,rock:thickness(s,deck,x),cover:coverAt(s,deck,x),
   abyss:deck>0&&s.ground[x]===GRAVE,pickup:!!cacheAt(s,deck,x)}
}
const basic={gun:'shell',guard:false,angle:35,power:65,move:0}
function options(s){
 const foe=s[other(s.side)],out=[],seen=new Set()
 const add=(id,move,fly)=>{
   const a={...basic,move,...(fly?{fly}:{})}
   if(costReason(s,a))return
   const pos=origin(s,a),key=pos.deck+'-'+pos.x
   if(seen.has(key))return
   seen.add(key)
   const {movement,refund}=budget(s,a)
   out.push({id,move,...groundInfo(s,pos),cost:movement,refund,fly:!!fly,flank:pos.d!==face(s)})
 }
 add('stay',0)
 for(const dx of [-72,-32,32,72])add('hop'+dx,dx)
 for(const [id,p] of Object.entries(flightSites(s)))add(id,0,p)
 for(const p of s.caches)if(!p.used)add('box'+p.id,0,{deck:p.deck,x:p.x})
 for(const d of [-1,1])for(let i=115;i<=255;i+=7){
   const p={x:foe.x+i*d,deck:foe.deck}
   if(!destinationError(s,p)){add(d>0?'east':'west',0,p);break}
 }
 return out
}
export function relocate(p){
 return p.fly?{move:0,fly:{x:p.x,deck:p.deck}}:{move:p.move}
}
function sight(s,p){
 const foe=s[other(s.side)],a={...basic,...relocate(p)}
 const low=[10,16,23,29,36,43],high=[52,59,66,72,78,82]
 return [low,high].map(angles=>{
   let best=Infinity,chosen=null
   for(const angle of angles){
     a.angle=angle
     for(let power=16;power<=100;power+=2){
       a.power=power
       const shot=evaluate(s,a,true).shots[0]
       if(shot.kind==='miss'||shot.kind==='rebound')continue
       const d=Math.hypot(shot.x-foe.x,shot.y-foe.y+34)
       if(d<best){
         best=d
         chosen=[angle,power,shot.kind,Math.round(shot.x),Math.round(shot.y)]
       }
     }
   }
   return chosen
 }).filter(Boolean)
}
export function observation(s,history=[]){
 if(s.version!==3||s.result)throw Error('本回合不可行动')
 const unit=p=>({...groundInfo(s,p),hp:p.hp,shield:p.shield})
 const positions=options(s).map(p=>({...p,tracks:sight(s,p)}))
 return {map:s.map,arena:ARENAS[s.map],turn:s.turn,limit:24,side:s.side,ap:s[s.side].ap,
   me:unit(s[s.side]),enemy:unit(s[other(s.side)]),wind:s.wind,prices:AP,positions,
   supplies:s.caches.filter(p=>!p.used).map(({x,y,deck})=>({x,y,deck})),
   history:history.slice(-6).map(v=>({turn:v.turn,side:v.side,...v.action,damage:v.damage,fall:v.fall,self:v.self,heal:v.heal}))}
}
export function readMove(s,obs,answer){
 if(!answer||typeof answer!=='object'||Array.isArray(answer)||'rules' in answer||'node' in answer||'weights' in answer)
   throw Error('应提交本回合的一次操作')
 if(obs.side!==s.side||obs.turn!==s.turn||answer.turn!=null&&answer.turn!==s.turn)throw Error('回合不匹配')
 const {gun,guard=false,angle,power,position,move,fly}=answer
 if(typeof gun!=='string'||!Object.hasOwn(GUNS,gun))throw Error('未知的弹种')
 let loc={move:move??0,...(fly!=null?{fly}:{})}
 if(position!=null){
   const p=obs.positions.find(p=>p.id===position)
   if(!p)throw Error('请使用当前回合提供的 position 或指定自由坐标')
   if(fly!=null||move!=null)throw Error('position 与 fly、move 不可同时提交')
   loc=relocate(p)
 }
 return action(s,{gun,guard,angle,power,...loc})
}
export function turnEntry(r,ms=0,attempts=1){
 const {before,after,a,metrics:m,bill}=r
 return {turn:before.turn,side:before.side,wind:before.wind,action:a,bill,damage:r.enemy.lost,
   self:r.own.lost,blocked:r.enemy.blocked,drop:!!m.drop,heal:m.heal,fall:r.enemy.fall,flank:!!m.flank,
   hp:[after.blue.hp,after.red.hp],ms:Math.round(ms),attempts}
}

// Explicitly marked, key-free sparring partners. Never used for an endpoint seat.
export function spar(s,style=0,obs=observation(s)){
 let best=-Infinity,chosen
 for(const p of obs.positions)for(const [angle,power] of p.tracks.length?p.tracks:[[42,80]]){
  for(const gun of Object.keys(GUNS))for(const guard of [false,true]){
   const a={...relocate(p),gun,guard,angle,power}
   if(costReason(s,a))continue
   const m=evaluate(s,a)
   const grade=(m.win-m.loss)*100000+m.damage-m.selfDamage*1.3+m.heal+
     m.guard*(style?123:82)+m.ownRock*.13+m.dig*(style?.17:.6)-m.miss*.042+m.breach*.27+m.shelter*.04
   if(grade>best){best=grade;chosen=a}
  }
 }
 return chosen
}
