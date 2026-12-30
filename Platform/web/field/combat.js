import {clamp,mix,wrap,dist,sqdist,aimAt,delta,closest,TAU,round} from './core.js'
import {guns,arm,absorb,scatter,wound} from './weapons.js'
import {eyes,cast,hitBody,lineClear,direction,impact,travel,nearestCover,toward} from './range.js'

export const point=p=>({x:p.x,y:p.y,z:p.z})
export const eye=p=>({x:p.x,y:eyes(p),z:p.z})
export function combatant(k,slot){
 const p={side:k,slot,hp:100,armor:0,cash:0,x:0,y:0,z:0,vx:0,vz:0,yaw:0,pitch:0,vy:0,
   moving:false,sprint:false,onGround:true,crouch:false,stride:0,utility:null,hit:-99,hitTarget:-99,down:-1,
   heardUntil:0,loudUntil:0,lastSeen:-99,enemy:null,seen:null,memory:null,damage:0,kills:0,
   spottedAt:-10,recoil:0,burstAt:-1,throwAt:-30,lastReload:-10,shake:0}
 arm(p,'ember');return p
}
export function observation(s,p){
 const gun=guns[p.gun]
 const time=s.time-p.lastSeen
 const q=p.seen||(p.memory&&p.memory.until>=s.time?p.memory:null)
 const distance=q?Math.round(dist(p,q)):999
 return {time:Math.floor(s.time),roundTime:Math.floor(s.liveTime),life:Math.ceil(p.hp),shield:p.armor,visible:+!!p.seen,
    range:distance,lastSeen:Math.min(99,Math.floor(time)),heard:+(p.heardUntil>s.time),ammo:p.ammo,reserve:p.reserve,
    clip:gun.clip,optimal:gun.optimal,loading:+(p.loading>0),scoped:+!!gun.scope,auto:+(gun.period<.2),underFire:+(s.time-p.hit<2),
    blind:+(p.flashed>s.time),tool:+!!p.utility,high:+(p.y>1.25),close:+(distance<10),
    ...Object.fromEntries(Object.keys(guns).map(k=>['has_'+k,+(p.gun===k)]))}
}
export function sense(s,p,wide=false){
 const last=p.seen
 const candidates=s.actors.filter(a=>a!==p&&a.hp>0)
 const nearest=closest(p,candidates,a=>{
   const d=dist(p,a)
   if(d>(s.sight?.(p)||73)||p.flashed>s.time+.31)return false
   const angle=Math.abs(delta(p.yaw,aimAt(p,a)))
   if(d>4&&angle>(p.zoom?.92:wide?1.57:1.31))return false
   return lineClear(s.world,p,a,s.smoke)
 })
 p.seen=nearest
 if(nearest){
   if(last!==nearest)p.spottedAt=s.time
   p.lastSeen=s.time
   p.memory={...point(nearest),until:s.time+5.6}
   return
 }
 const near=closest(p,candidates,b=>dist(p,b)<(s.time-b.fire<1?s.hearing||45:b.moving&&!b.crouch?b.sprint?18:11:0))
 if(near&&s.time-p.lastSeen>.4){
   p.heardUntil=s.time+.82
   // Sound yields only a coarse location; firing still requires sight.
   p.memory={x:Math.round(near.x/4)*4+1.4,y:near.y,z:Math.round(near.z/4)*4+1.4,until:s.time+2.3}
 }
}
export function think(s,p,channels,info){
 const log=s.logs[p.side]||={}
 for(const c of channels)p[c]=s.plans[p.side].pick(c,info,log)
}
export function aim(s,p,target,mode){
 const enemy=p.seen,memory=p.memory?.until>=s.time?p.memory:null
 const point=enemy||p.breach||memory||target
 if(!point||dist(p,point)<.1)return
 const d=dist(p,point)
 const yaw=aimAt(p,point)
 let pitch=Math.atan2((point.y||0)-p.y,d)*.8
 if(enemy){
   const head=mode==='head'
   const targetHeight=eyes(enemy)-(head?0:enemy.crouch?.24:.42)
   pitch=Math.atan2(targetHeight-eyes(p),d)
 }
 if(!enemy&&p.breach)pitch=Math.atan2(p.breach.y-eyes(p),d)
 else if(!enemy&&s.game==='drop')pitch=clamp(pitch,-.29,.29)
 const rate=clamp(s.dt*6.85,.018,.42)
 p.yaw=wrap(p.yaw+clamp(delta(p.yaw,yaw),-rate,rate))
 p.pitch=clamp(p.pitch+clamp(pitch-p.pitch,-rate*.77,rate*.77),-1.25,1.25)
}
export function walkAI(s,p,goal,move){
 const target=p.seen
 let x=0,z=0
 const f=direction(p.yaw)
 if(move==='dodge'&&target){
   const dir=Math.sin(s.time*3.2+p.slot)>.03?1:-1
   x=dir*f.z;z=-dir*f.x
 }else if(move==='back'&&target){x=-f.x;z=-f.z}
 else if(move!=='anchor'&&goal&&(dist(p,goal)>.57||Math.abs(p.y-goal.y)>1.2)){
   if(move==='evade'&&target)goal=nearestCover(s.world,p,target)||goal
   const v=toward(s.world,p,goal);x=v.x;z=v.z
 }
 const g=guns[p.gun]
 p.zoom=['head','focus'].includes(p.trigger)&&!!target
 p.crouch=!!target&&move==='anchor'
 p.sprint=!target&&!p.breach&&!p.loading&&!p.heardUntil&&move!=='evade'&&move!=='anchor'
 if(p.heardUntil&&p.heardUntil<s.time)p.heardUntil=0
 travel(s.world,p,x,z,s.dt,{speed:(s.runSpeed||5.32)*g.speed*(p.crouch?.49:p.zoom?.59:p.sprint?1.28:1)})
}
export function walkHuman(s,p,inpt){
 const v=inpt||{}
 if(Number.isFinite(v.yaw))p.yaw=v.yaw
 if(Number.isFinite(v.pitch))p.pitch=v.pitch
 p.crouch=!!v.crouch;p.zoom=!!v.zoom&&!p.loading
 p.sprint=!!v.sprint&&!p.crouch&&!p.zoom&&!v.fire
 const f=direction(p.yaw),forward=v.f||0,side=v.r||0
 travel(s.world,p,f.x*forward-f.z*side,f.z*forward+f.x*side,s.dt,
   {speed:(s.runSpeed||5.32)*guns[p.gun].speed*(p.crouch?.49:p.zoom?.59:p.sprint?1.28:1),jump:v.jump})
}
export function reload(s,p){
 const g=guns[p.gun]
 if(p.ammo===g.clip||p.reserve<=0||p.loading>0)return
 p.loading=g.reload;p.lastReload=s.time;p.zoom=false;p.burst=0
 s.note('reload',{side:p.side,kind:p.gun,...point(p)})
}
export function rhythm(s,p){
 const g=guns[p.gun]
 p.cool=Math.max(-s.dt,p.cool-s.dt)
 p.kick*=Math.exp(-s.dt*5.55)
 p.recoil*=Math.exp(-s.dt*7.5)
 if(p.loading>0){
   p.loading=Math.max(0,p.loading-s.dt)
   if(!p.loading){
     const more=Math.min(g.clip-p.ammo,p.reserve)
     p.ammo+=more;p.reserve-=more
   }
 }
}
export function fire(s,p,manual,inpt){
 if(!p.hp)return
 const g=guns[p.gun],action=p.trigger
 if(p.ammo===0||(!manual&&action==='reload'||manual&&inpt?.reload))reload(s,p)
 if((manual?inpt?.throw:p.useTool==='throw')&&p.utility&&!p.loading&&s.time-p.throwAt>1)lob(s,p)
 const target=p.seen||p.breach
 const match=manual?!!inpt?.fire:!!target&&(!p.seen||s.time-p.spottedAt>.16)&&
   Math.abs(delta(p.yaw,aimAt(p,target)))<.1&&action!=='hold'&&action!=='reload'
 if(!(match||p.burst>0)||p.ammo<=0||p.cool>0||p.loading>0||p.sprint)return
 if(!manual){
   if(s.time<p.flashed||s.time<p.burstAt)return
   if(action==='burst'&&(g.clip-p.ammo)%3===2)p.burstAt=s.time+.39
   if((action==='focus'||action==='head')&&g.period<.18)p.burstAt=s.time+(action==='head'?.249:.177)
 }
 if(g.burst&&!p.burst)p.burst=Math.min(p.ammo,g.burst)
 p.ammo--;p.fire=s.time;p.cool=Math.max(.015,p.cool+g.period)
 if(p.burst>0&&!--p.burst)p.cool+=.247
 const spread=scatter(g,0,p.zoom,p.moving,p.crouch,p.kick)*(p.onGround?1:2.5)
 const src=eye(p)
 const event={id:p.slot,side:p.side,kind:p.gun,start:src,ends:[],hits:0}
 const stats=s.stats[p.side]
 stats.shots++
 const contacts=new Map()
 for(let i=0;i<g.pellets;i++){
   const angle=s.rand()*TAU,jitter=Math.sqrt(s.rand())*spread
   const d=direction(p.yaw+Math.cos(angle)*jitter,p.pitch+Math.sin(angle)*jitter+p.recoil*.58)
   const wall=s.world.trace?.(src,d)||cast(s.world.rays,src,d),max=wall.t
   let limit=max,zone,target=null
   for(const q of s.actors){
     if(p===q||q.hp<=0)continue
     const hit=hitBody(src,d,q,limit)
     if(hit){limit=hit.t;target=q;zone=hit.region}
   }
   const dest=impact(src,d,limit)
   if(!target&&wall.hit?.kind==='glass')s.breakPane?.(wall.hit,p,dest)
   if(i<4)event.ends.push({...dest,wall:!target&&!!wall.hit})
   if(target){
     const info=contacts.get(target)||{raw:0,head:false}
     info.raw+=wound(g,limit,zone)
     if(zone==='head')info.head=true
     contacts.set(target,info);event.hits++
   }
 }
 s.note('shot',event)
 if(contacts.size)stats.hits++
 for(const [q,m] of contacts)s.contacts.push({p,q,raw:s.scale?Math.max(1,Math.round(m.raw*s.scale)):m.raw,pierce:g.pierce,head:m.head,weapon:p.gun})
 p.kick=Math.min(.123,p.kick+g.kick)
 p.recoil=Math.min(.114,p.recoil+g.kick*.83)
}
export function applyHits(s,onDown){
 // Resolve after every seat has had its input for this simulation tick.
 for(const {p,q,raw,pierce,head,weapon} of s.contacts){
   if(q.hp<=0)continue
   const {damage,block}=absorb(q,raw,pierce)
   if(p){
     const st=s.stats[p.side]
     if(p!==q){st.damage+=damage;p.damage+=damage;p.hitTarget=s.time;if(head)st.headshots++}
     q.hitFrom=aimAt(q,p)
   }
   q.hit=s.time
   const source=p?.side||'storm'
   s.note('hurt',{side:q.side,by:source,damage,block,weapon,head,hp:q.hp,...point(q)})
   if(q.hp<=0){
     q.down=s.time;q.moving=false;q.zoom=false
     if(p&&p!==q){p.kills++;s.stats[p.side].kills++}
     s.stats[q.side].deaths++
     s.note('down',{side:q.side,by:source,weapon,head,...point(q)})
     onDown?.(q,p)
   }
 }
 s.contacts.length=0
}
function lob(s,p){
 const target=p.seen||p.memory||null
 const range=p.utility==='smoke'?5.4:Math.min(19,target?dist(p,target):15)
 const src=eye(p),v=direction(p.yaw,0)
 const ray=s.world.trace?.(src,v,range)||cast(s.world.rays,src,v,range)
 const end=impact(src,v,Math.max(.5,ray.t-.32))
 end.y=s.world.ground(end.x,end.z,p.y)+.58
 const m={start:src,...end,side:p.side,kind:p.utility,toss:s.time,land:s.time+.61}
 s.thrown.push(m);s.note('throw',m);p.utility=null;p.throwAt=s.time
}
export function projectiles(s){
 for(const m of s.thrown){
   if(m.land>s.time)continue
   const p=s.actors.find(a=>a.side===m.side)
   s.note('detonate',{side:m.side,kind:m.kind,...point(m)})
   if(m.kind==='smoke')s.smoke.push({...point(m),radius:3.37,end:s.time+6})
   else for(const q of s.actors){
     if(q.hp<=0||!lineClear(s.world,m,q,[],m.y+.48,eyes(q)))continue
     const d=dist(q,m)
     if(m.kind==='flash'&&d<10&&p!==q){
       const looking=Math.abs(delta(q.yaw,aimAt(q,m)))<1.67
       q.flashed=s.time+clamp(2.5-d*.184,.62,2.45)*(looking?1:.51)
     }
     if(m.kind==='frag'&&d<6.55)s.contacts.push({p,q,raw:Math.round(77*(1-d/6.6)*(s.scale||1)),pierce:.14,weapon:'frag',head:false})
   }
 }
 s.thrown=s.thrown.filter(m=>m.land>s.time)
 s.smoke=s.smoke.filter(m=>m.end>s.time)
}
export const scoreAgent=()=>({damage:0,kills:0,deaths:0,headshots:0,shots:0,hits:0})
export function agentFrame(p){
 return {side:p.side,slot:p.slot,...point(p),yaw:p.yaw,pitch:p.pitch,hp:p.hp,armor:p.armor,gun:p.gun,cash:p.cash,
   ammo:p.ammo,reserve:p.reserve,utility:p.utility,kick:p.kick,recoil:p.recoil,loading:p.loading,hit:p.hit,hitFrom:p.hitFrom,
   hitTarget:p.hitTarget,down:p.down,zoom:p.zoom,sprint:p.sprint,fire:p.fire,flashed:p.flashed,crouch:p.crouch,onGround:p.onGround,
   moving:p.moving,stride:p.stride,seen:p.seen?.side||null,kills:p.kills,throwAt:p.throwAt}
}
