import {clamp,closest,dist,grid,aimAt,sqdist,wrap,TAU} from './core.js'
export const bodyRadius=.35
export const height=p=>p.crouch?1.28:1.88
export const eyes=p=>p.y+(p.crouch?1.12:1.66)
export const direction=(yaw,pitch=0)=>({x:Math.sin(yaw)*Math.cos(pitch),y:Math.sin(pitch),z:Math.cos(yaw)*Math.cos(pitch)})
export const impact=(src,v,t)=>({x:src.x+v.x*t,y:src.y+v.y*t,z:src.z+v.z*t})
export function rect(x,z,w,d,h=3,kind='cargo',color=0,base=0){
 return {x,z,w,d,h,kind,color,base,x0:x-w*.5,x1:x+w*.5,z0:z-d*.5,z1:z+d*.5,y0:base,y1:base+h}
}
export const inRect=(p,b,r=0)=>p.x>b.x0-r&&p.x<b.x1+r&&p.z>b.z0-r&&p.z<b.z1+r
export function rayBox(o,d,b,limit=200){
 let lo=.002,hi=limit
 for(const k of ['x','z','y']){
   const u=d[k],p=o[k],v=b[k+'0'],w=b[k+'1']
   if(Math.abs(u)<1e-8){if(p<v||p>w)return Infinity;continue}
   let n=(v-p)/u,f=(w-p)/u
   if(n>f){const z=n;n=f;f=z}
   if(n>lo)lo=n
   if(f<hi)hi=f
   if(lo>hi)return Infinity
 }
 // A walkable ramp is a triangular prism. Clip the ray against its top
 // plane as well as the four vertical bounds, so the ramp also stops shots.
 if(b.ramp){
   const axis=b.axis
   const slope=b.ramp*b.h/(axis==='x'?b.w:b.d)
   const y=b.y0+(b.ramp<0?b.h:0)+(o[axis]-b[axis+'0'])*slope
   const speed=d.y-d[axis]*slope
   if(Math.abs(speed)<1e-8){if(o.y>y)return Infinity}
   else if(speed>0)hi=Math.min(hi,(y-o.y)/speed)
   else lo=Math.max(lo,(y-o.y)/speed)
   if(lo>hi)return Infinity
 }
 return lo
}
export function cast(objects,src,v,limit=160){
 let t=limit,hit=null
 for(const b of objects){
   const k=rayBox(src,v,b,t)
   if(k<t){t=k;hit=b}
 }
 if(v.y<0&&src.y/-v.y<t){hit={kind:'floor'};t=src.y/-v.y}
 return {t,hit,point:impact(src,v,t)}
}
export function lineClear(world,a,b,smoke=[],from=eyes(a),to=eyes(b)-.21){
 const n=dist(a,b)
 if(n<.01)return Math.abs(from-to)<2
 const d={x:(b.x-a.x)/n,z:(b.z-a.z)/n,y:(to-from)/n}
 const start={x:a.x,y:from,z:a.z}
 const cx=Math.min(a.x,b.x),cy=Math.max(a.x,b.x),cz=Math.min(a.z,b.z),cw=Math.max(a.z,b.z)
 if(world.terrain&&world.terrain.ray(start,d,n-.04)<n-.04)return false
 for(const box of world.rayObstacles?.(start,d,n,'vision')||world.rays||world.solid){
   if(box.x0>cy||box.x1<cx||box.z0>cw||box.z1<cz||box.y1<Math.min(from,to))continue
   if(rayBox(start,d,box,n-.04)<n-.04)return false
 }
 for(const u of smoke){
   const t=clamp((u.x-a.x)*d.x+(u.z-a.z)*d.z,0,n)
   if(Math.hypot(a.x+d.x*t-u.x,a.z+d.z*t-u.z,from+d.y*t-u.y)<u.radius)return false
 }
 return true
}
export function hitBody(src,d,b,max){
 const ax=src.x-b.x,az=src.z-b.z
 const r=.38,A=d.x*d.x+d.z*d.z,B=ax*d.x+az*d.z,C=ax*ax+az*az-r*r
 const disc=B*B-A*C
 if(disc<0||A<.000001)return
 const rt=Math.sqrt(disc),entry=Math.max(.001,(-B-rt)/A),exit=(-B+rt)/A
 if(entry>max||exit<entry)return
 const cap=height(b),y=src.y+d.y*entry-b.y
 if(y<0||y>cap)return
 const region=y>cap-.41?'head':y<cap*.31?'leg':'body'
 if(region==='head'){
   const narrow=B*B-A*(C+r*r-.28*.28)
   if(narrow<0)return
   const t=(-B-Math.sqrt(narrow))/A
   if(t>max||src.y+d.y*t-b.y>cap)return
   return {t,region}
 }
 return {t:entry,region}
}
export function surface(world,x,z){
 let y=0
 for(const b of world.raised)if(x>=b.x0&&x<=b.x1&&z>=b.z0&&z<=b.z1){
   const f=b.axis==='x'?(x-b.x0)/b.w:(z-b.z0)/b.d
   y=Math.max(y,b.h*(b.ramp===1?f:b.ramp===-1?1-f:1))
 }
 return y
}
export function walkable(world,x,z,y=0,r=bodyRadius){
 if(x<r||x>world.w-r||z<r||z>world.h-r)return false
 const boxes=world.nearby?world.nearby(x,z):world.solid
 for(const b of boxes){
  if(b.broken||b.y1<=y+(b.kind==='bridge'?.21:b.kind==='slab'?.33:.12)||b.y0>=y+1.86)continue
  if(x>b.x0-r&&x<b.x1+r&&z>b.z0-r&&z<b.z1+r)return false
 }
 return true
}
export function finishWorld(world,step){
 world.rays=world.solid.concat(world.raised.filter(r=>r.ramp))
 world.ground=(x,z)=>surface(world,x,z)
 // A cell centre can sit on a different floor from the actor, and thin
 // walls can fall between two walkable nodes. Validate the full segment.
 const cols=Math.ceil(world.w/6),rows=Math.ceil(world.h/6)
 const buckets=Array.from({length:cols*rows},()=>[])
 for(const b of world.solid){
   for(let j=Math.max(0,Math.floor((b.z0-.6)/6));j<=Math.min(rows-1,Math.floor((b.z1+.6)/6));j++)
     for(let i=Math.max(0,Math.floor((b.x0-.6)/6));i<=Math.min(cols-1,Math.floor((b.x1+.6)/6));i++)buckets[j*cols+i].push(b)
 }
 world.nearby=(x,z)=>buckets[Math.floor(x/6)+cols*Math.floor(z/6)]||world.solid
 world.can=(x,z)=>walkable(world,x,z,surface(world,x,z),.435)
 world.cross=(a,b,margin=.382)=>{
   let y=world.ground(a.x,a.z)
   const dx=b.x-a.x,dz=b.z-a.z,n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.32))
   for(let j=1;j<=n;j++){
     const x=a.x+dx*j/n,z=a.z+dz*j/n,h=world.ground(x,z)
     if(Math.abs(y-h)>.32||!walkable(world,x,z,h,margin))return false
     y=h
   }
   return true
 }
 world.grid=grid(world.w,world.h,step,c=>world.can(c.x,c.z),world.cross)
 return world
}
export function travel(world,p,x,z,dt,opts={}){
 const mag=Math.max(1,Math.hypot(x,z))
 const a=p.x,b=p.z
 const y=p.y
 const valid=(x,z)=>{
   const top=world.ground(x,z,y)
   return top<y+.43&&walkable(world,x,z,Math.max(y,top))&&(!opts.clamp||opts.clamp(x,z))
 }
 let mx=x/mag*opts.speed*dt,mz=z/mag*opts.speed*dt
 const steps=Math.max(1,Math.ceil(Math.hypot(mx,mz)/.24))
 for(let i=0;i<steps;i++){
   if(valid(p.x+mx/steps,p.z))p.x+=mx/steps
   if(valid(p.x,p.z+mz/steps))p.z+=mz/steps
 }
 let floor=world.ground(p.x,p.z,p.y)
 if(opts.jump&&p.onGround){p.vy=5.35;p.onGround=false}
 p.vy=(p.vy||0)-15.1*dt;p.y+=p.vy*dt
 if(world.terrain&&p.vy>0&&!walkable(world,p.x,p.z,p.y)){p.y=y;p.vy=0}
 // An actor stepping off a high platform may clear the lip before the
 // capsule clears its footprint. Slide outside the nearest face on the way down.
 if(p.vy<0&&p.y>floor-.1&&!walkable(world,p.x,p.z,p.y)){
   for(const b of world.nearby(p.x,p.z)){
     if(b.broken||!inRect(p,b,bodyRadius)||b.y1<=p.y+.12||p.y+1.86<=b.y0)continue
     const edges=[[b.x0-bodyRadius-.004,p.z],[b.x1+bodyRadius+.004,p.z],
       [p.x,b.z0-bodyRadius-.004],[p.x,b.z1+bodyRadius+.004]]
     const candidates=edges.filter(([x,z])=>Math.hypot(x-p.x,z-p.z)<bodyRadius+.12&&walkable(world,x,z,p.y)&&world.ground(x,z,p.y)<=p.y+.15)
     const best=closest(p,candidates.map(([x,z])=>({x,z})))
     if(best){p.x=best.x;p.z=best.z;floor=world.ground(p.x,p.z,p.y)}
   }
 }
 if(p.y<=floor){p.vy=0;p.y=floor;p.onGround=true}
 else p.onGround=false
 p.moving=(p.x-a)**2+(p.z-b)**2>.0001
 if(p.moving){p.stride+=(p.sprint?1.4:1)*Math.hypot(p.x-a,p.z-b)}
 return p.moving
}
export function toward(world,p,goal){
 const g=world.grid
 let target=g.towards(p,goal)
 if(!g.multi&&(!world.cross(p,target,.35)||target===p)){
   const f=g.field(g.near(goal)),s=g.step
   let min=Infinity
   for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){
     const k=g.at(p.x+i*s,p.z+j*s),c=g.cells[k]
     if(!g.free[k]||f[k]===65535||sqdist(p,c)<.025)continue
     const cost=f[k]+dist(p,c)/s*.55
     if(cost>=min||!world.cross(p,c,.35))continue
     min=cost;target=c
   }
 }
 const n=dist(p,target)
 if(n<.03)return {x:0,z:0}
 return {x:(target.x-p.x)/n,z:(target.z-p.z)/n}
}
export function nearestCover(world,p,q){
 let best=null,value=Infinity
 for(const x of world.cover){
   const n=sqdist(x,p)
   if(n>value||n>320||!world.can(x.x,x.z))continue
   if(!lineClear(world,{...x,y:world.ground(x.x,x.z)},q)){value=n;best=x}
 }
 return best
}
