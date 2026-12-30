import {rect,inRect} from './range.js'
import {dist,closest,aimAt,delta} from './core.js'

export const storey=3.4
const thickness=.24
export function floorNo(h,p){
 return h&&h.levels===2&&p.y>=h.base+storey-.25?2:h?1:0
}
export function roomAt(w,p){
 const h=w.siteAt(p.x,p.z)
 return h&&p.y<h.y1&&p.y>=h.y0-.32?h:null
}
export function paneAhead(w,p,range=2.65){
 return closest(p,w.nearby(p.x,p.z),u=>u.kind==='glass'&&!u.broken&&u.y0<p.y+1.8&&u.y1>p.y+1&&dist(p,u)<range&&
   Math.abs(delta(p.yaw,aimAt(p,u)))<1.04)
}
export function layoutHouse(w,h,add){
 const W=h.w,D=h.d,th=thickness,x=h.x,z=h.z,y=h.y0
 const len=storey,stories=h.levels
 h.index=w.homes.length;w.homes.push(h)
 h.parts=[];h.windows=[];h.slabs=[];h.exits=[]
 const part=(b,what,level=0)=>{
   b.room=h.index;b.level=level;b.face=what
   h.parts.push(b)
   add(b)
   return b
 }
 // Two independent entrances, chest-high sills, transparent panes and a
 // concrete lintel over each opening. The openings are actual empty space.
 function wall(axis,sign,level){
   const front=axis==='z',span=front?W:D
   const pass=front?z+sign*(D-th)/2:x+sign*(W-th)/2
   const y0=y+len*level
   function section(u,v,height,base,name,depth=th){
     if(v-u<.018||height<.01)return
     const q=(u+v)*.5,a=front?x+q:pass,b=front?pass:z+q
     const segment=rect(a,b,front?v-u:depth,front?depth:v-u,height,
       name==='pane'?'glass':'facade',h.color,y0+base)
     segment.orient=axis;segment.sign=sign
     if(name==='pane'){
       segment.pane=w.panes.length;segment.broken=false
       w.panes.push(segment);h.windows.push(segment)
     }
     return part(segment,name,level)
   }
   const garage=h.kind==='hangar'&&front
   const door=garage?2.21:1.32,win=span>=10?1.17:1.01
   const gap=span*.314
   const sills=level?.88:.94
   const openings=[[-gap-win,-gap+win,'window'],[gap-win,gap+win,'window']]
   if(front&&!level)openings.splice(1,0,[-door,door,'door'])
   let start=-span/2
   for(const [a,b,type]of openings){
     section(start,a,len,0,'wall')
     if(type==='window'){
       section(a,b,sills,0,'sill')
       section(a,b,2.58-sills,sills,'pane',.036)
       section(a,b,len-2.58,2.58,'lintel')
     }else{
       section(a,b,len-2.56,2.56,'lintel')
       h.exits.push({x,y,z:pass+sign*1.68})
     }
     start=b
   }
   section(start,span/2,len,0,'wall')
 }
 for(let j=0;j<stories;j++)for(const a of ['x','z'])for(const k of [-1,1])wall(a,k,j)
 const deck=(x0,z0,x1,z1)=>{
   const b=rect((x0+x1)/2,(z0+z1)/2,x1-x0,z1-z0,.19,'slab',0,y+len-.19)
   part(b,'ceiling',1)
   h.slabs.push(b);w.decks.push(b)
 }
 if(stories===2){
   const a=h.x0+th,b=h.x0+2.89,c=h.z0+2.24,d=h.z1-2.24
   // The stair run occupies a cut-out in the actual second floor.
   const stairs=rect((a+b)/2,(c+d)/2,b-a,d-c,len,'stairs',0,y)
   Object.assign(stairs,{ramp:-1,axis:'z',room:h.index})
   h.stairs=stairs
   w.raised.push(stairs)
   deck(b,h.z0,h.x1,h.z1);deck(h.x0,h.z0,b,c);deck(h.x0,d,b,h.z1)
   h.loft={x:x+1.26,z:z-.22,y:y+len}
 }
 const roof=rect(x,z,W,D,.23,'roof',0,y+stories*len-.23)
 part(roof,'roof',stories)
 h.center={x:x+.4,z,y}
 // Low furnishings provide real crouch cover without blocking the doors.
 const shelf=rect(h.x1-.76,z,1.05,2.1,1.12,'cabinet',h.color,y)
 part(shelf,'locker')
 if(stories===1)part(rect(x-W*.31,z+.93,1.4,1.38,1.04,'cabinet',1,y),'locker')
 if(stories===2)part(rect(x+W*.32,z+1.53,1.02,1.51,.84,'cabinet',1,y+len),'locker',1)
 for(const sign of [-1,1]){
   w.cover.push({x:x+sign*(W/2+1.33),z},{x:x+sign*1.91,z:z-D*.5-1.53},{x:x+sign*1.74,z:z+D*.5+1.61})
 }
}
