import {T,Sculpt,group,poly,stamp,sky,clouds,pine,dark,steel,shade,light,gold,amber,glass,cyan,tire} from './gfx.js'
import {rng,TAU} from './core.js'

const pi=Math.PI
const yellow=0xffb522,ochre=0xc17c21,white=0xfff5d7
const boxes=[[0x1c8695,0x2f9faf,0x23596c],[0xd94f31,0xf26740,0x96381e],[0xe19831,0xfbb249,0x945722],
 [0x2866ab,0x3c7acf,0x204578],[0xc3d4cc,0xd7e3db,0x6e8e96]]
const decks={
 sol:[0x339ee0,0xffe8be,0x1782ae,0x92a0ab,0xb8dde9],
 ice:[0x2c5790,0xf1bcbd,0x175676,0x98a7b6,0xb6c3d8],
 coral:[0x089bc0,0xffffe1,0x007e97,0xaaa99f,0xc1efe5]
}
// The local X axis follows the long side of a container. Inset fluting and a
// reinforced door surround are part of the same mesh as the load itself.
export function container(s,b){
 const {x,y0,z,w,h,d,color:c,id}=b,[body,rib,edge]=boxes[c%boxes.length]
 const rotate=d>w,u=rotate?d:w,v=rotate?w:d
 const box=(k,a,e,f,i,j,l,rot=0)=>rotate?s.box(k,x+f,y0+e,z+a,l,j,i,[rot,0,0]):s.box(k,x+a,y0+e,z+f,i,j,l,[0,0,rot])
 box(body,0,h*.5,0,u-.08,h-.06,v-.09)
 for(const i of [-1,1]){
   for(const j of [.09,h-.09]){
     box(edge,0,j,i*(v/2-.045),u,.17,.096)
     box(edge,i*(u/2-.042),j,0,.102,.17,v)
   }
   for(let k=1,n=Math.floor(u/.32);k<n;k++)box(rib,-u/2+u*k/n,h*.5,i*(v/2-.046),.132,h-.35,.084)
   for(const j of [-1,1]){
     box(edge,u*i/2-i*.058,h/2,v*j/2-j*.052,.115,h,.119)
     box(rib,i*(u/2-.053),h/2,j*v*.228,.096,h-.35,v*.44)
     box(body,i*(u/2-.031),h/2,j*v*.228,.068,h-.64,v*.337)
     for(const f of [v*.128,v*.332]){
       box(steel,i*(u/2+.018),h/2,j*f,.04,h-.28,.046)
       box(light,i*(u/2+.045),h*.45,j*(f-.055),.035,.055,.16)
       for(const g of [.2,.78])box(dark,i*(u/2+.012),h*g,j*f,.049,.096,.1)
     }
     for(const e of [.18,.53,.82])box(shade,i*(u/2+.011),h*e,j*v*.425,.058,.091,.195)
     for(const y of [.22,h-.22])box(white,i*(u/2-.25),y,v*j/2,.19,.065,.025)
   }
   // Stencilled bow and serial bars.
   const a=i*(u*.5-.7)
   box(edge,a,h*.72,v*i*.5,.94,.63,.024)
   for(const m of [-1,1])box(white,a-.2,h*.72+m*.1,v*i*.505,.29,.078,.028,m*i*.7)
   for(let k=0;k<4;k++)box(white,a+.055+.074*k,h*.72,v*i*.505,.036,.15+((k+id)%4)*.04,.03)
   box(white,-a,h*.27,v*i*.5,.43,.24,.025)
   box(edge,-a,h*.28,v*i*.506,.31,.044,.026)
   box(yellow,i*(u/2+.005),h*.67,v*.24,.028,.18,.19)
 }
}
export function supplyCase(s,b){
 const {x,z,h,w,d,y0:y}=b,[main,side,edge]=[[0x557163,0x424e46,0x293c43],[0xad754e,0x815030,0x4d423a],
  [0xe5b875,0xc58c53,0x5f4f41],[0x8aabbb,0x567683,0x22404d]][b.color%4]
 s.box(side,x,y+h/2,z,w-.065,h-.08,d-.065)
 for(let i=0;i<4;i++)s.box(main,x,y+h*(i+.5)/4,z,w-.046,h*.25-.024,d-.046)
 for(const k of [-1,1]){
   s.box(edge,x+k*w*.35,y+h/2,z,.091,h,d+.008)
   s.box(edge,x,y+h/2,z+k*d*.35,w+.006,h,.079)
   for(const j of [-1,1]){
     s.box(side,x+(w/2-.075)*k,y+h*.5,z+j*(d/2-.075),.155,h,.155)
     s.box(edge,x+(w/2-.08)*k,y+h*.93,z+j*(d/2-.08),.188,.119,.188)
   }
   s.box(white,x,y+h*.636,z+d*k*.5,.48,.21,.02)
   s.box(edge,x,y+h*.631,z+(d+.028)*k*.5,.3,.037,.02)
   s.box(edge,x+w*k/2,y+h*.7,z,.022,.17,.37)
 }
 for(const e of [y+.055,y+h-.055])s.box(side,x,e,z,w,.108,d)
}
export function ramp(s,b){
 const {w,d,x,z,h,axis,ramp}=b,isX=axis==='x',a=isX?w:d,c=isX?d:w
 const rot=-Math.atan2(h,a)*ramp
 const slope=isX?[0,0,-rot]:[rot,0,0]
 const half=(isX?x:z)-ramp*a/2
 const p=(u,r,y)=>isX?[half+u*ramp,y,z+r]:[x+r,y,half+u*ramp]
 const strip=(color,u,v,y,len,w,t=.04)=>s.box(color,...p(u,v,y+u*h/a),isX?len:w,t,isX?w:len,slope)
 strip(0x687984,a/2,0,-.065,Math.hypot(h,a),c,.13)
 for(const sign of [-1,1]){
   const v=sign*c/2
   s.tri(0x4e6071,p(0,v,0),p(a,v,0),p(a,v,h))
   strip(yellow,a/2,v*.97,.002,Math.hypot(h,a),.085)
   s.beam(steel,p(0,v,0),p(a,v,h),.078)
   for(let i=1;i<=6;i++)s.box(shade,...p(a*i/6,v,h*i/12),.13,h*i/6,.13)
 }
 for(let i=.3;i<a;i+=.47)strip(0x92a0a4,i,0,.012,.058,c-.48)
}
function gantry(s,b){
 const {x,z,h}=b,k=z<10?1:-1,side=x<28?1:-1
 const mast=h+3.2,reach=k>0?6.8:5.1
 s.box(shade,x,.31,z,b.w,.62,b.d)
 s.box(ochre,x,h*.5+.32,z,1,h-.3,.93)
 for(const e of [-1,1]){
   s.box(yellow,x+.52*e,h/2,z,.14,h,1.17)
   for(let i=0;i<5;i++)s.box(dark,x+e*.32,i*.26+.82,z+.49*k,.24,.134,.05,[0,0,.4])
   s.beam(yellow,[x+.47*e,h,z],[x+.34*e,mast,z-.75*k],.225,.135,5)
   s.beam(shade,[x+.32*e,mast-.2,z-.68*k],[x+.32*e,h+.68,z+reach*k],.044)
   s.beam(shade,[x+.32*e,mast-.2,z-.68*k],[x+.32*e,h+.7,z-3*k],.044)
   for(const dy of [0,.77])s.box(yellow,x+e*.53,h+dy,z+(reach-3)*k/2,.16,.2,reach+3)
   for(let i=0;i<10;i++){
     const n=(reach+3)/10
     s.beam(yellow,[x+.52*e,h+(i%2)*.75,z+(n*i-3)*k],[x+.52*e,h+((i+1)%2)*.75,z+(n*(i+1)-3)*k],.095)
   }
 }
 s.box(dark,x,h+.26,z-k*2.53,1.43,1.32,1.54)
 s.box(amber,x,mast,z-.74*k,1.21,.25,.51)
 s.box(yellow,x+side*.8,h-.66,z+k*.61,1.23,1.52,1.72)
 s.box(glass,x+side*.8,h-.6,z+k*.61,1.3,.82,1.86)
 s.box(steel,x+side*.8,h+.14,z+k*.61,1.4,.2,2.04)
 for(const e of [-1,1])s.beam(tire,[x+e*.38,h,z+(reach-.62)*k],[x+e*.12,h-1.58,z+(reach-.62)*k],.035)
 s.box(yellow,x,h-1.55,z+(reach-.62)*k,.45,.43,.49)
 s.ring(dark,x,h-1.92,z+(reach-.62)*k,.23,.056,0)
}
function cockpit(s,b){
 const {x,z,w,d,h}=b,k=x>28?-1:1
 s.box(0xdce8e4,x,h/2,z,w,h,d)
 s.box(0x3d647e,x,.51,z,w+.03,1.02,d+.04)
 s.box(amber,x,1.08,z,w+.05,.116,d+.07)
 s.box(0x36495b,x,3.27,z,w+.26,.29,d+.63)
 s.box(0x344b63,x,5.47,z,w+.48,.25,d+.85)
 for(let i=0;i<7;i++){
   const v=z+(i-3)*1.27
   s.box(steel,x+(w/2+.04)*k,4.49,v,.105,1.2,1.18)
   s.box(glass,x+(w/2+.1)*k,4.5,v,.032,1,1.024)
   s.box(0x477790,x+(w/2+.125)*k,4.81,v,.032,.3,.98)
 }
 for(const e of [-1,1]){
   s.box(shade,x+(w/2+.05)*k,1.38,z+e*2.95,.135,2.72,1.74)
   s.box(steel,x+(w/2+.13)*k,1.34,z+e*2.95,.03,2.52,1.57)
   s.box(glass,x+(w/2+.17)*k,1.89,z+e*2.95,.024,.54,.73)
   s.box(gold,x+(w/2+.19)*k,1.14,z+e*2.64,.055,.096,.41)
   s.cyl(white,x,h+.65,z+2.94*e,.62,.73,1.3)
   s.cyl(dark,x,h+1.34,z+2.94*e,.73,.72,.29)
   s.orb(0xe8e5db,x,h+1.75,z+2.94*e,.69,.75,.69)
 }
 s.box(steel,x,6.13,z,1.85,1.1,3.1)
 s.cyl(dark,x,8.52,z,.09,.29,6.12,7)
 for(let j=0;j<3;j++){
   s.box(white,x,7+j*1.44,z,.24,.23,5-j)
   for(const m of [-1,1])s.cyl(shade,x,7.51+j*1.44,z+(2.43-j*.5)*m,.026,.05,1.15,6)
 }
 s.box(amber,x,10.68,z,.32,.78,1.46)
}
function rail(s,x,z,len,across){
 const at=(u,y,v=0)=>across?[x+u,y,z+v]:[x+v,y,z+u]
 const add=(k,u,y,w,h,d)=>s.box(k,...at(u,y),across?w:d,h,across?d:w)
 add(tire,len/2,.156,len,.315,.13)
 add(white,len/2,.95,len,.068,.068)
 add(steel,len/2,.59,len,.046,.046)
 for(let i=0;i<=len;i+=2){
   add(white,i,.49,.085,1,.085)
   if(i%12===4){
     s.ring(amber,...at(i,.68),.321,.088,0,across?0:pi*.5)
     for(const v of [-1,1])add(white,i+v*.315,.677,.16,.13,.19)
   }
   if(i%8===0){
     s.cyl(shade,...at(i,.36),.19,.22,.68,8)
     s.cyl(steel,...at(i,.72),.254,.261,.11,8)
   }
 }
}
function surface(s,w,decal){
 const floor=decks[w.map][3]
 s.box(0x354959,28,-.66,16,56,1.215,32)
 s.box(0x1d314c,28,-1.54,16,55,.7,31.43)
 for(let i=0;i<14;i++)for(let j=0;j<8;j++){
   const x=2+i*4,z=2+j*4
   s.box(((j*5+i*2)%7===0)?floor-0x040403:floor,x,-.035,z,3.98,.07,3.98)
   if((i+j)%3===1)for(const f of [-1,1])s.box(0x617480,x+1.8*f,.002,z-1.66,.137,.008,.078)
 }
 for(const z of [1.15,30.85,14.7,20.7]){
   for(let x=.9;x<=55;x+=2)s.box(z<2||z>30?yellow:white,x,.003,z,1.27,.008,.095)
 }
 for(const dir of [1,-1]){
   const f=x=>dir===1?x:56-x
   for(const k of [11,16.25,19.6]){
     for(const j of [1,-1])s.box(white,f(k),.011,19.29+.29*j,.63,.012,.15,[0,j*.6*dir,0])
   }
   for(const k of [10.01,15.98,19.98,24.17]){
     s.box(yellow,f(k),.007,14.35,.088,.012,4)
     s.box(yellow,f(k),.007,22.57,.088,.012,3.74)
   }
   for(let i=0;i<23;i++)s.box(dark,f(11.1),.009,2.95+.237*i,.45,.012,.13,[0,.48,0])
   for(const z of [4,26])for(let j=0;j<2;j++){
     s.box(shade,f(7.52+j*.18),.004,z,.054,.008,5)
   }
 }
 for(const item of w.solid){
   if(item.kind==='cargo')container(s,item)
   if(item.kind==='case')supplyCase(s,item)
   if(item.kind==='bridgehouse')cockpit(s,item)
   if(item.kind==='crane')gantry(s,item)
   if(item.kind==='bridge'){
     const {x,z,h,d,w}=item
     s.box(0x48586a,x,h/2,z,w,h-.04,d)
     s.box(0x909ba5,x,h-.076,z,w+.051,.15,d+.024)
     s.box(0xffab2b,x,h-.44,z,w+.08,.13,d+.052)
     for(let n=-1;n<=1;n+=2)s.box(yellow,x,h+.008,z+(d/2-.17)*n,w,.016,.08)
     for(let k=0;k<w;k+=1.38)s.box(0x596d7b,x-w/2+k,h+.006,z,.027,.015,d-.38)
     for(let i=1;i<w;i++)s.box(0x83919e,x-w*.5+i,h*.44,z,.082,h*.876,d+.035)
   }
 }
 for(const b of w.raised)if(b.ramp)ramp(s,b)
 rail(s,0,0,56,true);rail(s,0,32,56,true);rail(s,0,0,32,false);rail(s,56,0,32,false)
 for(const side of [1,-1]){
   const x=side===1?9.56:46.44
   decal(side===1?'A1':'B2',[x,1.49,15.84],side*pi*.5,1.21)
   decal('N ↑',[28+side*3.2,1.25,9.06],0,.77)
   decal('04',[side>0?2.64:53.36,1.75,16],side*pi*.5,1)
 }
 if(w.map==='sol')decal('PORT  •  17',[28,1.57,14.104],0,.7)
}
function distant(scene,w,r){
 const s=new Sculpt(),sea=new Sculpt(),wake=new Sculpt(),ice=w.map==='ice'
 const [blue,y,water,floor,fog]=decks[w.map]
 sky(scene,blue,y);scene.fog=new T.FogExp2(fog,.0101)
 sea.box(water,28,-2.51,16,520,.5,520)
 for(let i=0;i<740;i++){
   const x=r()*192-70,z=r()*148-54
   sea.box(i%3===0?0x489bb5:0x0678a4,x,-2.255,z,2+r()*5,.005,.1+r()*.6)
   wake.box(i%3===0?0x99d1d9:0x65bed2,x,-2.23,z,r()*2.4+.48,.023,.06+r()*.18)
 }
 for(let i=0;i<33;i++){
   const a=i*TAU/33,d=44+36*r(),x=28+Math.cos(a)*d,z=16+Math.sin(a)*d
   const h=3+16*r()
   s.orb(ice?0x789fb7:0x607e8b,x,-1.65,z,8,h,10,[0,a,0],0)
   s.orb(ice?0xfffcef:w.map==='coral'?0x72a957:0x478878,x,h*.58-1.4,z,5.6,h*.41,6.9,[0,a,0],0)
   if(i%3===0)for(let j=-2;j<=2;j++)pine(s,x+j*1.8,h*.62,z-1,3+r()*4,ice?[0xb1d4da,0x91cddc,0xffffff]:[0x367470,0x4f8e5c,0x296561],r)
 }
 const x=40,z=58
 s.cyl(0x788996,x,1.1,z,3,5,6,7)
 for(let i=0;i<4;i++)s.cyl(i%2?white:0xe75d45,x,5.12+i*2.6,z,1.9-.2*i,2.1-.2*i,2.6,10)
 s.cyl(dark,x,14.51,z,2,2,.31)
 s.cyl(0xffcc69,x,15.45,z,1.13,1.22,1.71)
 s.cyl(amber,x,16.98,z,.078,1.87,1.31)
 clouds(s,w.seed,{x:28,z:16},91,23)
 s.bake(scene,'matte',false)
 sea.bake(scene,'matte',false)
 return wake.bake(scene,'glow',false)
}
export function shipyard(scene,w){
 const s=new Sculpt(),r=rng(w.seed+152)
 const sea=distant(scene,w,r)
 const decal=(val,p,y,size)=>{
   const m=stamp(scene,val,{w:val.length>4?416:172,h:100,bg:null,color:'#fff4d7',size:77})
   m.position.set(...p);m.rotation.y=y;m.scale.setScalar(size)
 }
 surface(s,w,decal)
 s.bake(scene,'matte')
 const {x,z,r:radius}=w.objective
 const target=group(scene,x,w.ground(x,z)+.025,z)
 const t=new Sculpt()
 for(let i=0;i<16;i++){
   const q=i/16*TAU,a=x+Math.sin(q)*radius,b=z+Math.cos(q)*radius
   const h=w.ground(a,b)
   t.box(0xffc455,a,h+.036,b,1.04,.026,.132,[0,q,0])
 }
 t.bake(scene,'glow',false)
 const center=new Sculpt()
 center.ring(white,0,.025,0,.91,.035).ring(amber,0,.02,0,1.28,.042)
 center.box(yellow,0,.039,0,.81,.036,.81,[0,pi*.25,0])
 center.bake(target,'glow',false)
 const active=new T.Mesh(new T.CylinderGeometry(radius,radius,.4,48,1,true),
   new T.MeshBasicMaterial({color:0xffcb52,transparent:true,depthWrite:false,side:T.DoubleSide,opacity:.18}))
 target.add(active)
 return {tick(t,frame){
   sea.position.set(Math.sin(t*.55)*1.1,0,Math.sin(t*.36)*4.2)
   active.visible=frame.liveTime>=14&&frame.stage==='live'
   active.position.y=.24
   active.material.opacity=.18+Math.sin(t*4)*.12
 }}
}
