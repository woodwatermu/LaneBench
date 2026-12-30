import {base,clamp,dist,closest,rng,aimAt,TAU,mix} from './core.js'
import {reserve,safeSpot,pickSector} from './reserve.js'
import {roomAt,paneAhead,floorNo} from './district.js'
import {eyes} from './range.js'
import {guns} from './weapons.js'
import {dropSpec} from './drop-rules.js'
import {combatant,observation,sense,aim,walkAI,walkHuman,fire,applyHits,projectiles,rhythm,scoreAgent,agentFrame,point} from './combat.js'
import {chooseLoot,lootStats,collect,inventory,dropCrate} from './loot.js'
const flight=7
const notices=[27,62,96,124]
const gear=['anchor','comet','owl','prism','eclipse','dusk']
const jitter=(s,a,r)=>({x:s.x+Math.cos(a)*r,z:s.z+Math.sin(a)*r})
const inv=(a,b)=>b.kills-a.kills||b.damage-a.damage||b.prevHp-a.prevHp
function drawSeats(n,seed){
 const rand=rng(seed+701)
 const seats=Array.from({length:n},(_,i)=>Math.floor(i*10/n))
 for(let j=n-1;j>0;j--){
   const i=Math.floor(rand()*(j+1)),k=seats[j]
   seats[j]=seats[i];seats[i]=k
 }
 return seats
}
function landTarget(w,p,method,taken){
 const dest=pickSector(p.sector,w.rotation,method==='middle'?30:method==='rim'?70:60)
 const preference=method==='rare'?u=>u.kind==='rare':method==='ridge'?u=>u.y>10:method==='village'?u=>w.districts.some(x=>dist(x,u)<17):u=>true
 const open=u=>!w.siteAt(u.x,u.z)&&taken.every(v=>dist(v,u)>=23)
 const near=closest(dest,w.items,u=>preference(u)&&open(u)&&dist(u,dest)<22)||closest(dest,w.items,u=>u.gun&&open(u))||dest
 return safeSpot(w,near,true)
}
export function drop(input,plans){
 const s=base(input,plans,dropSpec.hz),w=s.world=reserve(input.map,input.seed)
 s.sight=p=>guns[p.gun].scope?39:p.zoom?35:29
 s.hearing=28;s.scale=.52;s.runSpeed=4.4
 s.actors=[];s.stats={};s.contacts=[];s.smoke=[];s.thrown=[]
 s.items=w.items;s.serial=w.items.length;s.liveTime=0;s.zone=w.zone(0);s.alive=s.keys.length
 const lot=drawSeats(s.alive,input.seed),taken=[],drops=rng(input.seed+11)
 let stage='glide',pod=null,supply=0,final=null,banner=0
 let glass=[]
 const pending=new Map()
 s.breakPane=(pane,p,where)=>{
   if(pane.broken||pending.has(pane.pane))return
   pending.set(pane.pane,{pane,p,where})
 }
 function resolveGlass(){
   for(const {pane,p,where} of pending.values()){
     pane.broken=true;glass=glass.concat(pane.pane)
     s.stats[p.side].windows++
     s.note('glass',{side:p.side,pane:pane.pane,room:pane.room,floor:pane.level+1,...point(where)})
   }
   pending.clear()
 }
 const observe=(p,find=false)=>{
   const z=s.zone,next=z.next,n=dist(p,z),edge=z.r-n
   const nearby=find?chooseLoot(s,p):{}
   const h=roomAt(w,p),focus=p.seen||p.memory
   const screened=p.seen&&w.trace({x:p.x,y:eyes(p),z:p.z},
     {x:p.seen.x-p.x,y:eyes(p.seen)-.21-eyes(p),z:p.seen.z-p.z},1).hit?.kind==='glass'
   p.home=closest(p,w.homes)
   p.tower=closest(p,w.homes,h=>!!h.loft)
   const building={indoors:+!!h,floor:floorNo(h,p),elevation:Math.round(p.y),
     uphill:+!!(focus&&focus.y>p.y+2),overlook:+!!(focus&&p.y>focus.y+2),
     homeRange:Math.round(dist(p,p.home)),loftRange:Math.round(dist(p,p.tower)),
     window:+!!paneAhead(w,p,4),screened:+!!screened,explored:p.entered.size,climbed:p.climbed.size}
   return {...observation(s,p),...building,high:+(p.y>=10||building.floor===2),alive:s.alive,kills:p.kills,sector:p.sector+1,stage:z.step,safe:+(edge>=0),inside:+(dist(p,next)<=next.r),
     outside:Math.max(0,Math.ceil(-edge)),margin:Math.floor(edge),ring:Math.round(z.r),nextRadius:next.r,distance:Math.round(dist(p,next)),
     shrinking:+z.closing,until:Math.ceil(z.remaining),worth:guns[p.gun].price,backup:+!!p.spare,
     secondWorth:p.spare?guns[p.spare.gun].price:0,secondAmmo:p.spare?p.spare.ammo+p.spare.reserve:0,
     kits:p.kits,healing:+!!p.heal,...nearby,
     ...Object.fromEntries(Object.keys(guns).map(k=>['loot_'+k,+(p.found?.gun===k)]))}
 }
 for(const [i,k] of s.keys.entries()){
   const p=Object.assign(combatant(k,i),{prevHp:100,sector:lot[i],kits:0,spare:null,heal:0,useAt:0,collectAt:0,ignore:new Map(),
     pick:'best',movement:'loot',trigger:'hold',utility:null,ammo:13,reserve:13,air:null,found:null,place:0,grounded:false,
     entered:new Set(),climbed:new Set(),travel:0,way:0,behaviorSeed:rng(input.seed+109*lot[i]),moveSince:-1})
   s.actors.push(p);s.stats[k]={...scoreAgent(),...lootStats(),windows:0,houses:0,upstairs:0,highKills:0,place:0,survival:0}
   const log=s.logs[k]={}
   p.land=plans[k]?.pick('land',observe(p),log)||'village'
   p.landing=landTarget(w,p,p.land,taken);taken.push(p.landing)
   const start=pickSector(p.sector,w.rotation,83)
   p.from={...start,y:49};Object.assign(p,p.from)
   p.yaw=aimAt(p,p.landing);p.pitch=-.13
   s.note('drop',{side:k,kind:p.land,...point(p.landing)})
 }
 function glide(input){
   const v=clamp(s.time/flight,0,1),q=1-(1-v)**1.18
   for(const p of s.actors){
     if(!plans[p.side]&&input?.landing&&v<.85){
       const {x,z}=input.landing
       if(Number.isFinite(x)&&Number.isFinite(z)){
         const dest=safeSpot(w,{x:clamp(x,2,158),z:clamp(z,2,158)},true)
         if(dist(p,dest)<Math.max(16,(1-v)*170))p.landing=dest
       }
     }
     p.yaw=aimAt(p.from,p.landing)
     p.x=mix(p.from.x,p.landing.x,q);p.z=mix(p.from.z,p.landing.z,q);p.y=mix(p.from.y,p.landing.y,v)
     const flyOver=w.siteAt(p.x,p.z);if(flyOver)p.y=Math.max(p.y,flyOver.y1+1.2)
     if(v>=1){
       Object.assign(p,p.landing,{grounded:true,onGround:true,pitch:0,yaw:aimAt(p,w.districts[4])})
       s.note('land',{side:p.side,kind:p.land,...point(p)})
     }
   }
   if(v>=1)stage='live'
 }
 function air(){
   const t=s.liveTime
   if(supply<notices.length&&t>=notices[supply]-5&&!pod){
     const circle=s.zone.next
     const loc=safeSpot(w,jitter(circle,drops()*TAU,circle.r*(.2+.61*drops())),true)
     const land=notices[supply],gun=gear[Math.floor(drops()*gear.length)]
     pod={...loc,land,gun,start:s.time}
     s.note('supply',{...loc,gun})
   }
   if(pod&&t>=pod.land){
     const {gun}=pod,g=guns[gun]
     s.items=s.items.concat({id:s.serial++,...point(pod),gun,ammo:g.clip,reserve:g.reserve,
       armor:100,kits:2,kind:'air',utility:'frag'})
     s.note('cache',{...point(pod),gun});pod=null;supply++
   }
 }
 function forage(p,method){
   const next=s.zone.next
   if(!p.patrol||p.way!==s.zone.step||dist(p,p.patrol)<2||s.time>p.seekAt){
     const a=p.behaviorSeed()*TAU
     let target
     if(method==='edge')target=jitter(next,Math.atan2(p.z-next.z,p.x-next.x)+(p.slot%2?1:-1)*.5,next.r*.84)
     else{
       const n=jitter(p,a,10+p.behaviorSeed()*13)
       const phi=Math.atan2(n.z-next.z,n.x-next.x)
       target=jitter(next,phi,Math.min(dist(n,next),next.r*.92))
     }
     p.way=s.zone.step;p.seekAt=s.time+7
     p.patrol=safeSpot(w,target)
   }
   return p.patrol
 }
 function goal(p){
   const n=s.zone.next,m=p.movement
   if(m==='house')return p.home.center
   if(m==='loft')return p.tower.loft
   if(m==='ridge'){
     const hill=closest(p,w.districts,h=>h.y>=10&&dist(h,s.zone)<s.zone.r)
     if(hill)return hill
   }
   if(m==='zone'){
     const target=jitter(n,p.sector*.628+w.rotation,Math.min(n.r*.27,9))
     if(!p.zoneTarget||p.zoneStep!==s.zone.step){
       p.zoneTarget=safeSpot(w,target);p.zoneStep=s.zone.step
     }
     return p.zoneTarget
   }
   if(m==='loot'&&p.found)return p.found
   if(m==='supply'&&p.air)return p.air
   if(['dodge','push','evade','anchor','back'].includes(m)&&p.memory?.until>s.time)return p.memory
   return forage(p,m)
 }
 function think(p){
   const k=p.side,book=plans[k],log=s.logs[k],info=observe(p,true)
   for(const ch of ['movement','pick','trigger','action'])p[ch]=book.pick(ch,info,log)
   p.useTool=book.pick('utility',info,log)
   if(p.movement!==p.lastMove){p.patrol=null;p.lastMove=p.movement}
 }
 function play(input){
   const old=s.zone
   s.liveTime=(s.tick-flight*s.hz)/s.hz
   s.zone=w.zone(s.liveTime)
   if(old.step!==s.zone.step||old.closing!==s.zone.closing)s.note('zone',{step:s.zone.step,closing:s.zone.closing,remaining:s.zone.remaining})
   air()
   const live=s.actors.filter(p=>p.hp>0),tick=s.tick-flight*s.hz
   for(const p of live){
     if((tick-1)%s.hz===0)p.prevHp=p.hp
     rhythm(s,p);sense(s,p)
   }
   for(const p of live){
     const x=p.x,z=p.z,human=!plans[p.side]
     if(human){
       walkHuman(s,p,input)
       if(input?.pickup)collect(s,p,true)
       inventory(s,p,input?.heal?'heal':input?.swap?'swap':'keep')
     }else{
       if((tick-1)%6===0)think(p)
       p.breach=null
       if(p.trigger==='breach'&&!p.seen){
         const pane=paneAhead(w,p,5)
         if(pane)p.breach={x:pane.x,y:pane.y0+.68,z:pane.z}
       }
       const target=goal(p)
       aim(s,p,target,p.trigger);walkAI(s,p,target,p.movement)
       collect(s,p)
       inventory(s,p,p.action)
     }
     p.travel+=Math.hypot(p.x-x,p.z-z)
   }
   for(const p of live){
     const h=roomAt(w,p),st=s.stats[p.side]
     if(h&&!p.entered.has(h.index)){
       p.entered.add(h.index);st.houses++
       s.note('inside',{side:p.side,room:h.index,...point(p)})
     }
     if(h&&floorNo(h,p)===2&&!p.climbed.has(h.index)){
       p.climbed.add(h.index);st.upstairs++
       s.note('upstairs',{side:p.side,room:h.index,...point(p)})
     }
     if(!plans[p.side]&&input?.use){
       const pane=paneAhead(w,p,2.5)
       if(pane)s.breakPane(pane,p,{x:pane.x,y:pane.y0+.66,z:pane.z})
     }
     if(!p.heal)fire(s,p,!plans[p.side],input)
   }
   projectiles(s)
   // All contestants fire through the same set of intact panes this tick.
   resolveGlass()
   if(tick%s.hz===0){
     for(const p of live)if(!s.zone.r||dist(p,s.zone)>s.zone.r){
       s.contacts.push({p:null,q:p,raw:s.zone.damage,pierce:1,head:false,weapon:'storm'})
     }
   }
   const out=[]
   applyHits(s,(p,source)=>{if(source&&source.y-p.y>2)s.stats[source.side].highKills++;dropCrate(s,p);out.push(p)})
   for(let i=s.events.length-1;i>=0&&s.events[i].time===s.time;i--){
     const e=s.events[i]
     if(e.type==='hurt'&&e.by==='storm')s.stats[e.side].storm+=e.damage
   }
   if(out.length){
     s.alive-=out.length
     out.sort(inv)
     let place=s.alive+1
     for(const [i,p]of out.entries()){
       if(i&&inv(out[i-1],p)!==0)place=s.alive+i+1
       p.place=place;p.heal=0
       s.stats[p.side].place=place;s.stats[p.side].survival=+s.liveTime.toFixed(2)
     }
     if(s.alive<2){
       const last=s.actors.find(q=>q.hp)
       if(last){
         last.place=1;s.stats[last.side].place=1;s.stats[last.side].survival=+s.liveTime.toFixed(2)
       }
       const winners=s.actors.filter(p=>p.place===1)
       final=winners.length===1?winners[0].side:'draw';stage='result';banner=s.tick+3*s.hz
       s.note('survivor',{winner:final})
     }
   }
 }
 s.step=command=>{
   if(s.result)return
   s.next()
   if(stage==='glide')glide(command)
   else if(stage==='live')play(command)
   else if(s.tick>=banner)s.finish(final,'survival')
 }
 s.stage=()=>stage
 s.score=()=>Object.fromEntries(s.actors.map(p=>{
   const st=s.stats[p.side]
   return [p.side,{...st,travel:Math.round(p.travel),gun:p.gun,hp:p.hp,accuracy:Math.round(100*st.hits/Math.max(1,st.shots))}]
 }))
 s.frame=()=>({time:s.time,stage,liveTime:s.liveTime,clock:stage==='glide'?flight-s.time:s.zone.remaining,
   alive:s.alive,zone:s.zone,winner:final,pod,glass,items:s.items,
   actors:s.actors.map(p=>({...agentFrame(p),grounded:p.grounded,landing:p.landing,kits:p.kits,heal:p.heal,
     spare:p.spare&&{...p.spare},floor:floorNo(roomAt(w,p),p),room:roomAt(w,p)?.index,place:p.place,damage:p.damage,seen:p.hp?p.seen?.side||null:null,log:{...s.logs[p.side]}})),
   thrown:s.thrown.slice(),smoke:s.smoke.slice()})
 return s
}
