import {clamp,dist,TAU,rng,mix} from './core.js'
import {rect,inRect} from './range.js'
import {elevation} from './elevation.js'
import {prepareLandscape} from './terrain-nav.js'
import {layoutHouse,storey} from './district.js'
import {armory,guns} from './weapons.js'
export const SIZE=160
export const sectors=['西港','气象站','山麓镇','棕榈湾','中转站','盐田','关隘','研究区','货场']
export const phases=[
 // Waiting ends, movement ends, destination radius, damage per second.
 [20,44,65,2],[54,76,47,4],[84,104,32,7],[111,128,19,11],[134,149,9,17],[154,166,0,26]
]
function storm(r){
 let old={x:80,z:80,r:115}
 const rings=phases.map(([start,end,radius,damage],i)=>{
   const limit=i===0?13:(old.r-radius)*.84
   const a=r()*TAU,len=limit*(.53+r()*.45)
   const next={x:old.x+Math.sin(a)*len,z:old.z+Math.cos(a)*len,r:radius}
   const step={old,next,start,end,damage}
   old=next
   return step
 })
 return t=>{
   let i=rings.findIndex(p=>p.end>t)
   if(i<0)i=5
   const {start,end,damage,next,old}=rings[i]
   const closing=t>=start&&t<end
   const v=clamp((t-start)/(end-start),0,1)
   return {step:i+1,closing,remaining:Math.max(0,(t>=start?end:start)-t),damage,next,
     x:mix(old.x,next.x,v),z:mix(old.z,next.z,v),r:mix(old.r,next.r,v)}
 }
}
export const safeSpot=(w,p,outdoor=false)=>{
 const s=w.grid,c=s.cells[s.near(p,outdoor)]
 if(!c)throw Error('无法找到有效落点')
 return {x:c.x,z:c.z,y:c.y}
}
export const pickSector=(id,rot,radius)=>({x:80+Math.cos(id*TAU/10+rot)*radius,z:80+Math.sin(id*TAU/10+rot)*radius})
export function reserve(map,seed){
 const offset={cove:0,mesa:7403,frost:1687}[map]
 const r=rng(seed+offset+972),solid=[],raised=[],cover=[],districts=[],roads=[],lots=[]
 const choose=n=>r()*n|0
 const homes=[],panes=[],decks=[]
 for(let i=0;i<9;i++)districts.push({id:i,name:sectors[i],x:29+i%3*51,z:29+(i/3|0)*51})
 const terrain=elevation(map,districts,SIZE,seed)
 const space={homes,panes,decks,raised,cover}
 const solidPart=b=>{b.id=solid.length;solid.push(b)}
 const footprints=[]
 function prop(x,z,w,d,h,kind,color=0,y=0){
   const base=terrain.at(x,z)+y
   const u=rect(x,z,w,d,h,kind,color,base)
   footprints.push(u)
   if(['villa','radio','radar','tower','hangar'].includes(kind)){
     const levels=kind==='hangar'||kind==='villa'&&h<5.1?1:2
     Object.assign(u,{levels,h:storey*levels,y1:base+storey*levels})
     layoutHouse(space,u,solidPart)
     return u
   }
   solidPart(u)
   if(h>1.7&&kind!=='pine')for(const sign of [1,-1]){
     cover.push({x:x+sign*(w/2+1.16),z},{x,z:z+sign*(d/2+1.16)})
   }
   return u
 }
 const high=(x,z,w,d,ramp=0,axis='x')=>{
   const b={...rect(x,z,w,d,3.3,'raised',0,terrain.at(x,z)),ramp,axis}
   raised.push(b)
   if(!ramp)prop(x,z,w,d,3.3,'bridge')
 }
 // Each district is a cluster around a traversable plaza, with two open
 // approach routes. Which corner has the high ground varies across biomes.
 const heights={cove:[1,6],mesa:[2,3,7],frost:[0,5,7]}[map]
 for(let row=0;row<3;row++)for(let col=0;col<3;col++){
   const n=row*3+col
   const {x,z}=districts[n]
   const a=choose(2)?1:-1
   const landmark=['hangar','radar','villa','villa','radio','hangar','tower','radar','hangar'][n]
   prop(x-9*a,z-9,landmark==='hangar'?13:10,9,landmark==='radio'?9:5.5+r()*1.7,landmark,choose(4))
   prop(x+9*a,z-8,8.1,10.3,3.6+r()*3.1,'villa',choose(4))
   if(heights.includes(n)){
     high(x,z+10,16,10)
     high(x-12,z+10,8,10,1);high(x+12,z+10,8,10,-1)
     prop(x+a*4,z+10,3.3,3.7,1.29,'case',1,3.3)
   }else{
     prop(x+10*a,z+9.7,10.4,8.1,4.7,'villa',choose(4))
     prop(x-9*a,z+10,3.1,8.7,3,'cargo',choose(5))
     prop(x-14*a,z+5.8,6.3,2.81,2.74,'cargo',choose(5))
     prop(x-3*a,z+11,2,2.1,1.37,'case',choose(3))
   }
   prop(x+4*a,z+.8,1.76,2.4,1.15,'case',choose(3))
   prop(x-5.6*a,z+1.7,2.1,1.91,choose(2)?1.25:2.05,'case',choose(3))
   prop(x-6*a,z-17,7.8,.68,1.27,'wall',1)
   prop(x+15*a,z+.2,1.11,5.3,1.39,'wall',0)
   for(const [dx,dz] of [[-1,1],[1,2],[10,1],[-12,-2],[18,7],[-19,-7],[0,10],[6,-15],[-5,14]]){
     lots.push({x:x+dx*a,z:z+dz,district:n})
   }
   if(row>0)roads.push([districts[n-3],districts[n]])
   if(col>0)roads.push([districts[n-1],districts[n]])
 }
 for(let i=0;i<320;i++){
   const x=3+r()*154,z=3+r()*154
   const rock=i%3===0,wh=rock?2.81+r()*2.2:.8
   if(footprints.some(b=>inRect({x,z},b,1.95+wh*.65))||raised.some(b=>inRect({x,z},b,1.52+wh*.6)))continue
   if(districts.some(q=>dist({x,z},q)<7))continue
   prop(x,z,wh,wh,rock?1.41+r()*2.64:3.4,rock?'rock':'pine',choose(4))
 }
 const w=prepareLandscape({map,seed,terrain,solid,raised,cover,districts,roads,heights,footprints,homes,panes,decks,w:SIZE,h:SIZE,
   zone:storm(rng(seed+4705+offset)),rotation:r()*TAU})
 const occupied=[]
 function lot(pos){
   const p=safeSpot(w,pos)
   if(occupied.some(q=>dist(p,q)<1.99&&Math.abs(p.y-q.y)<2.5)||w.raised.some(b=>b.ramp&&inRect(p,b)))return
   occupied.push(p);return p
 }
 const pools=[armory.map(([k])=>k),['pine','wave','fox','judge','mist','comet','bore','dusk','anchor','owl'],['prism','owl','eclipse','dusk','comet','anchor']]
 const items=[]
 function add(p,k,rare=false){
   const id=items.length
   const gun=id<13?pools[0][id]:rare?pools[2][choose(6)]:pools[1][choose(10)]
   const type=id<13||rare?0:k
   const gunData={gun,ammo:guns[gun].clip,reserve:guns[gun].clip*(rare?3:1)}
   items.push({id,...p,kind:rare?'rare':'supply',
     ...(type===0?gunData:{}),...(type===1||rare?{armor:rare?80:55}:{}),...(type===2||rare?{kits:rare?2:1}:{}),
     ...(type===3?{ammoPack:1}:{}),...(type===4||rare?{utility:['flash','smoke','frag'][choose(3)]}:{})})
 }
 for(const pos of lots){
   const p=lot(pos)
   if(p)add(p,choose(6)%5,p.y-w.terrain.at(p.x,p.z)>=3||pos.district===4&&r()>.52||r()>.93)
 }
 for(let i=0;i<89;i++){
   const m=pickSector(i%10,w.rotation+(r()-.5)*.48,23+r()*50)
   const p=lot(m)
   if(p)add(p,i%6<2?0:1+choose(4),r()>.94)
 }
 // A small guaranteed find on each outer route to prevent empty openings.
 for(let i=0;i<10;i++){
   const p=lot(pickSector(i,w.rotation,64))
   if(p)add(p,0)
 }
 for(const h of homes){
   const inside=lot(h.center)
   if(inside)add(inside,h.index%5,h.kind==='hangar'&&r()>.65)
   if(h.loft){
     const top=lot(h.loft)
     if(top)add(top,0,true)
   }
 }
 w.items=items
 return w
}
