import {T,Sculpt,group,poly,dark,steel,shade,light,gold,amber,glass,cyan,tire} from './gfx.js'
import {storey} from './district.js'
import {clamp,rng,TAU} from './core.js'
const pi=Math.PI,iron=0x5d4989,navy=0x453568,white=0xfffae8
const face=[0xffdc86,0xffecce,0x64dfde,0xffaa4e]
const trim=[0xad3c53,0x355eae,0x3969a9,0xaf4850]
const tile=[0xf43355,0x2876ff,0x7050d7,0xfe5e34]
const rooms=[0xffe4a2,0xffefcf,0xabf5ee,0xffd390]
function lid(s,b){
 const {x,z,w,d,y1:h,color:i}=b
 if(b.kind==='villa'){
   const top=h+1,span=w+.72
   const a=Math.atan2(1.17,d*.5+.41)
   for(const k of [-1,1]){
     s.round(tile[i],x,h+.47,z+k*(d+.74)*.25,span,.291,Math.hypot(d*.5+.43,1.18),.132,[k*a,0,0])
     const y=x+k*w*.5
     s.tri(face[i],[y,h-.12,z-d*.5],[y,h-.12,z+d*.5],[y,top,z])
     s.box(trim[i],x,h-.11,z+k*(d*.5+.35),span,.21,.25)
   }
   s.round(tile[i],x,top+.173,z,span,.33,.427,.158)
   const ix=x+w*.31
   s.box(0xe1d1b4,ix,h+.89,z-d*.24,.82,1.75,.77)
   s.box(tile[i],ix,h+1.78,z-d*.24,1,.18,.96)
 }else{
   s.round(navy,x,h-.082,z,w+.56,.21,d+.57,.094)
   s.round(tile[i],x,h+.094,z,w+.58,.226,d+.61,.105)
   for(const k of [-1,1])s.box(white,x+w*.31*k,h+.519,z+.6,1.71,.92,1.37)
 }
 if(b.kind==='radio'||b.kind==='tower'){
   const n=b.kind==='tower'?8:14
   for(const k of [-1,1]){
     for(const j of [-1,1])s.beam(iron,[x+2*k,h,z+2*j],[x+.54*k,h+n,z+j*.53],.22,.097,5)
     for(let i=0;i<6;i++){
       const a=2-.24*i,y=h+i*n/6,l=i%2?-1:1
       s.beam(i%2?white:amber,[x+l*a,y,z+k*a],[x-l*(a-.24),y+n/6,z+k*(a-.24)],.108)
       s.beam(i%2?white:amber,[x+a*k,y,z+l*a],[x+k*(a-.24),y+n/6,z-l*(a-.24)],.112)
     }
   }
   s.box(navy,x,h+n,z,2.44,.42,2.44)
   s.cyl(white,x,h+n+1.8,z,.13,.24,3.6,7)
   s.orb(amber,x,h+n+3.48,z,.31,.41,.31,[],0)
   for(let j=0;j<2;j++)s.box(j===0?amber:white,x,h+n+1+j*.78,z,2.75-j,.29,.26)
 }
 if(b.kind==='radar'){
   s.cyl(iron,x,h+1,z,2.83,3.34,2.09,12)
   s.orb(white,x,h+3.27,z,3.39,3.59,3.39,[],1)
   s.ring(amber,x,h+1.64,z,3.09,.145)
 }
}
function cabinet(s,b,h){
 const {x,z,w,d,h:H,y0:y}=b
 s.box(0xa54543,x,y+H/2,z,w,H,d)
 s.box(0xffad4c,x,y+H-.034,z,w+.077,.082,d+.055)
 for(const m of [-1,1]){
   for(const k of [-1,1]){
     s.box(0xe76d34,x+(w/2+.017)*m,y+H*.52,z+d*.223*k,.035,H*.78,d*.43)
     s.box(navy,x+(w/2+.047)*m,y+H*.63,z+d*.078*k,.055,H*.194,.051)
   }
 }
 s.box(0x345875,x-.086,y+H+.123,z-.37,.42,.24,.38)
 s.box(0xf2b14a,x-.086,y+H+.23,z-.37,.42,.048,.38)
 s.cyl(0xba6039,x,y+H+.148,z+.31,.206,.135,.284,7)
 for(let j=0;j<5;j++){
   const a=j*1.28
   s.beam(j%2?0x4dbb58:0x98d500,[x,y+H+.23,z+.31],[x+.24*Math.cos(a),y+H+.54+(j%2)*.13,z+.31+Math.sin(a)*.23],.115,.03,5)
 }
}
function stairs(s,b){
 const {x,y0:y,z0,z1,w,d}=b
 const n=18
 for(let i=0;i<n;i++){
   const v=z1-(i+.5)*d/n,h=storey*(i+1)/n
   s.box(0xb7564f,x,y+h*.5,v,w,h,d/n+.002)
   s.box(i%2?0xf7954a:0xffac55,x,y+h-.023,v,w+.024,.052,d/n+.013)
   s.box(0xffda8b,x,y+h-.018,v+d/(2*n),w,.037,.032)
   if(i%3===0)s.box(iron,x+w*.5,y+h+.43,v,.061,.86,.067)
 }
 const k=x+w*.5
 s.beam(0x663266,[k,y+.928,z1],[k,y+storey+.928,z0],.072,.072)
 s.beam(0x62315d,[k,y+storey+.91,z1],[k,y+storey+.91,z0+1.4],.052,.052)
 for(let j=0;j<=3;j++)s.box(0x62315d,k,y+storey+.45,mixAt(z1,z0+1.4,j/3),.051,.9,.048)
}
const mixAt=(a,b,k)=>a+(b-a)*k
export function furnished(s,b){
 const {x,z,d,w,color:i,levels,y0:y}=b
 const c=face[i],edge=trim[i]
 for(const u of b.parts){
   if(u.kind==='glass')continue
   if(u.kind==='cabinet'){cabinet(s,u,b);continue}
   const panel=u.kind==='facade'
   const tone=panel?(u.face==='lintel'?rooms[i]:c):u.kind==='slab'?0xffc17e:0xe5e0cc
   s.box(tone,u.x,u.y0+u.h*.5,u.z,u.w,u.h,u.d)
 }
 if(b.stairs)stairs(s,b.stairs)
 for(const win of b.windows){
   const front=win.orient==='z'
   const component=(col,a,dy,W,H,D)=>s.box(col,win.x+(front?a:0),win.y0+dy,win.z+(front?0:a),front?W:D,H,front?D:W)
   const span=front?win.w:win.d
   for(const side of [-1,1])component(navy,(span/2-.02)*side,win.h/2,.083,win.h+.07,.257)
   component(navy,0,win.h,span+.081,.087,.276)
   component(white,0,0,span+.17,.13,.4)
 }
 for(const k of [-1,1]){
   const side=z+k*(d/2-.098),span=b.kind==='hangar'?4.43:2.66
   for(const j of [-1,1]){
     s.box(edge,x+j*span*.5,y+1.296,side,.122,2.6,.297)
     s.box(0x865374,x+j*(w*.5-.127),y+levels*storey*.5,z+k*(d*.5-.127),.272,levels*storey,.274)
     s.box(navy,x+j*(w*.25+span*.25),y+.12,side,w*.5-span/2,.237,.325)
   }
   s.box(edge,x,y+2.57,side,span+.274,.15,.32)
   s.round(tile[i],x,y+2.826,side+k*.269,span+.62,.183,.81,.09,[k*.135,0,0])
   for(const a of [-1,1])s.box(0xffcc42,x+a*.58,y+2.833,side+k*.27,.36,.19,.818,[k*.135,0,0])
   s.box(white,x,y+.042,side+k*.19,span,.081,1)
   for(let level=0;level<levels;level++){
     const v=y+level*storey
     s.box(edge,x+(w/2-.113)*k,v+.102,z,.315,.206,d)
     s.box(edge,x,v+storey-.178,z+(d/2-.113)*k,w+.044,.19,.289)
     s.box(edge,x+(w/2-.113)*k,v+storey-.178,z,.293,.19,d)
   }
 }
 const plank=b.kind==='hangar'?0xb9bef1:0xf8af6b
 s.box(plank,x,y+.012,z,w-.25,.038,d-.3)
 for(let j=1;j<d*1.56;j++)s.box(0xdb8650,x,y+.032,z-d*.5+j*.63,w-.43,.008,.013)
 for(let level=0;level<levels;level++){
   const h=y+storey*level,rx=x+.38
   const rug=i%2?0x0cbabe:0xf95451
   s.box(rug,rx,h+.043,z,2.35,.015,3.41)
   for(const k of [-1,1])s.box(0xe8d298,rx,h+.054,z+k*1.48,2.27,.01,.13)
   s.box(0xe8d298,rx,h+.053,z,.82,.011,.82,[0,.786,0])
   s.box(rug,rx,h+.061,z,.57,.012,.57,[0,.786,0])
   s.box(iron,x+.37,h+storey-.286,z,.41,.13,1.54)
   s.box(0xffffdf,x+.37,h+storey-.356,z,.335,.075,1.39)
   // Framed geometric print on the solid strip between the windows.
   const a=x+w*.5-.253
   s.box(iron,a,h+2.01,z,.06,.97,1.31)
   s.box(0x62dcff,a-.039,h+2.01,z,.035,.83,1.15)
   s.box(0xfad371,a-.069,h+2.19,z-.261,.03,.189,.189,[.785,0,0])
   s.tri(0x18a376,[a-.088,h+1.659,z-.57],[a-.088,h+2.23,z+.16],[a-.088,h+1.659,z+.61])
 }
 lid(s,b)
}
// A pane is a real translucent surface. A frame supplies an immutable list
// of broken pane indices so scrubbing backward restores every window.
export function glazing(scene,w){
 const count=w.panes.length
 const material=new T.MeshBasicMaterial({color:0x45dfff,transparent:true,opacity:.207,depthWrite:false,side:T.DoubleSide})
 const pane=new T.InstancedMesh(new T.PlaneGeometry(1,1),material,count)
 const s=new Sculpt()
 for(const k of [-1,1]){
   const x=k<0?-.331:.27
   s.box(0xcdfaff,x,.138,.0012,k<0?.029:.016,k<0?.56:.34,.002,[0,0,-.43])
   s.box(0x9ee5fd,x+.049,.078,.001,.009,.287,.001,[0,0,-.43])
 }
 s.box(0xc2efff,0,.404,0,1,.13,.001)
 const shape=s.bake(scene,'glow')
 shape.removeFromParent()
 const sheen=new T.InstancedMesh(shape.geometry,new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.34,depthWrite:false,side:T.DoubleSide}),count)
 pane.frustumCulled=sheen.frustumCulled=false
 scene.add(pane,sheen)
 const probe=new T.Object3D()
 const matrices=w.panes.map(b=>{
   const front=b.orient==='z'
   probe.position.set(b.x,b.y0+b.h*.5,b.z);probe.rotation.set(0,front?0:pi/2,0)
   probe.scale.set(front?b.w:b.d,b.h,1)
   probe.updateMatrix();return probe.matrix.clone()
 })
 const chips=new T.InstancedMesh(new T.OctahedronGeometry(1,0),new T.MeshBasicMaterial({color:0xc8f7ff,transparent:true,opacity:.84}),240)
 chips.frustumCulled=false;scene.add(chips)
 let last
 return (t,a,events)=>{
   if(last!==a.glass){
     const broken=new Set(a.glass)
     let n=0
     for(const [i,matrix]of matrices.entries())if(!broken.has(i)){
       pane.setMatrixAt(n,matrix);sheen.setMatrixAt(n++,matrix)
     }
     pane.count=sheen.count=n
     pane.instanceMatrix.needsUpdate=sheen.instanceMatrix.needsUpdate=true
     last=a.glass
   }
   let j=0
   for(const e of events){
     const dt=t-e.time
     if(e.type!=='glass'||dt<0||dt>.91)continue
     const b=w.panes[e.pane],rand=rng(b.pane*791+13)
     if(!b)continue
     for(let k=0;k<46&&j<chips.instanceMatrix.count;k++){
       const length=.032+rand()*.107,start=(rand()-.5),x=b.x+start*b.w+(rand()-.5)*dt*4
       const z=b.z+start*b.d+(rand()-.5)*dt*4
       const y=b.y0+b.h*rand()+dt*(rand()*4+.38)-dt*dt*7.51
       probe.position.set(x,Math.max(y,b.y0-.81),z)
       probe.rotation.set(11*dt+rand(),rand()*8,k+7*dt)
       const r=length*clamp((.9-dt)*3,0,1)
       probe.scale.set(r*.71,r*1.44,r*.19);probe.updateMatrix()
       chips.setMatrixAt(j++,probe.matrix)
     }
   }
   chips.count=j;chips.visible=!!j
   if(j)chips.instanceMatrix.needsUpdate=true
 }
}
