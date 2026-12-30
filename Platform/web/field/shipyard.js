import {T,Sculpt,group,sky,clouds,pine,dark,steel,shade,light,gold,amber,glass,cyan,tire} from './gfx.js'
import {rng,TAU} from './core.js'

const pi=Math.PI
const yellow=0xffd204,ochre=0xef8611,white=0xfffbea
const boxes=[
 [0x2c75ff,0x4c94ff,0x234bce],[0xfb454e,0xff656a,0xc62944],
 [0xff9f17,0xffc626,0xdf6230],[0xf84959,0xff7075,0xbc2a42],[0x5261b3,0x6e82db,0x414496]
]
const decks={
 sol:[0x00acfa,0x6bdeff,0x00c5cc,0xffa372,0x98def9],
 ice:[0x424fcd,0xff94c5,0x21a5d2,0xdbb3df,0xb7cafa],
 coral:[0x18c8fa,0xffebaa,0x00d4c5,0xffad63,0x91e8fb]
}
// Cargo edges stay on the cover planes. Deep end panels and broad ribs
// replace the dense industrial corrugations of the old ship.
export function container(s,b){
 const {x,y0,z,w,h,d,color:c}=b,[body,rib,edge]=boxes[c%boxes.length]
 const rotate=d>w,u=rotate?d:w,v=rotate?w:d
 function part(k,a,e,f,i,j,l,r=0){
   const bounds=rotate?[x+f,y0+e,z+a,l,j,i]:[x+a,y0+e,z+f,i,j,l]
   if(r)s.round(k,...bounds,r)
   else s.box(k,...bounds)
 }
 part(body,0,h/2,0,u-.125,h-.15,v-.116,.122)
 for(const sign of [-1,1]){
   for(const y of [.102,h-.102])part(y>1?rib:edge,0,y,0,u,.205,v,.095)
   for(const side of [-1,1]){
     part(rib,sign*(u/2-.108),h/2,side*(v/2-.114),.217,h-.142,.227,.08)
     part(edge,(u/2-.065)*sign,h/2,side*(v/4-.05),.066,h-.36,v*.46)
     part(body,(u/2-.052)*sign,h/2,side*(v/4-.048),.104,h-.54,v*.393,.046)
     part(rib,(u/2-.022)*sign,h*.5,side*v*.3,.048,h-.51,.096)
     part(edge,(u/2-.015)*sign,h*.46,side*v*.157,.04,.105,.264)
   }
   const count=Math.max(4,Math.round(u/.78))
   for(let j=1;j<count;j++){
     const a=-u/2+j*u/count
     part(edge,a,h/2,sign*(v/2-.062),.226,h-.39,.04)
     part(rib,a-.042*sign,h/2,sign*(v/2-.057),.153,h-.35,.115,.042)
   }
 }
}
export function supplyCase(s,b){
 const {x,z,h,w,d,y0:y}=b
 const c=[0x8380ad,0xff8b31,0xffbf17,0x6754bc][b.color%4]
 s.round(c,x,y+h/2,z,w,h,d,Math.min(w,d,h)*.142)
 s.round(tire,x,y+.47*h,z,w+.006,h*.29,d+.008,.09)
 s.round(yellow,x,y+h-.111,z,w+.012,.221,d+.014,.096)
 for(const e of [-1,1]){
   for(let j=0,n=Math.max(1,Math.round(w/.56));j<n;j++)
     s.box(gold,x+w*.64*((j+.5)/n-.5),y+h*.47,z+d*e*.5,.167,.29*h,.02,[0,0,-.57])
   s.round(light,x+w*e*.5,y+.47*h,z,.042,.24,.26,.02)
 }
}
export function ramp(s,b){
 const {w,d,x,z,h,axis,ramp}=b,isX=axis==='x',a=isX?w:d,c=isX?d:w
 const rot=-Math.atan2(h,a)*ramp
 const slope=isX?[0,0,-rot]:[rot,0,0]
 const half=(isX?x:z)-ramp*a/2
 const p=(u,r,y)=>isX?[half+u*ramp,y,z+r]:[x+r,y,half+u*ramp]
 const strip=(color,u,v,y,len,w,t=.04)=>s.box(color,...p(u,v,y+u*h/a),isX?len:w,t,isX?w:len,slope)
 strip(0xd5815c,a/2,0,-.065,Math.hypot(h,a),c,.13)
 for(const sign of [-1,1]){
   const v=sign*c/2
   s.tri(0x8d5572,p(0,v,0),p(a,v,0),p(a,v,h))
   strip(yellow,a/2,v*.97,.002,Math.hypot(h,a),.085)
   s.beam(steel,p(0,v,0),p(a,v,h),.078)
   for(let i=1;i<=6;i++)s.box(shade,...p(a*i/6,v,h*i/12),.13,h*i/6,.13)
 }
 for(let i=.3;i<a;i+=.47)strip(0xfeb378,i,0,.012,.058,c-.48)
}
function gantry(s,b){
 const {x,z,h,w,d}=b,k=z<10?1:-1,side=x<28?1:-1
 const reach=k>0?6.8:5.1
 s.round(shade,x,.33,z,w,.66,d,.105)
 s.round(ochre,x,h*.49,z,w*.78,h*.97,d*.8,.091)
 for(const m of [-1,1]){
   s.round(yellow,x+w*.342*m,h*.5,z,w*.295,h,d,.12)
   s.round(yellow,x+m*.48,h+.404,z+(reach-2.37)*k/2,.31,.893,reach+2.37,.147)
   s.box(ochre,x+m*.641,h+.46,z+(reach-2.42)*k/2,.042,.434,reach+1.76)
   for(let i=0;i<6;i++){
     const len=(reach+1.81)/6
     s.beam(yellow,[x+m*.659,h+.19+(i%2)*.54,z+(len*i-2.11)*k],[x+m*.659,h+.19+((i+1)%2)*.54,z+(len*(i+1)-2.11)*k],.083,.083,6)
   }
   s.beam(shade,[x+m*.28,h+.16,z+(reach-.68)*k],[x+m*.17,h-1.91,z+(reach-.68)*k],.061)
 }
 s.round(yellow,x,h-.26,z-k*1.42,1.74,1.967,2.22,.227)
 s.round(0x505181,x,h-.43,z-k*1.43,1.76,.63,2.27,.16)
 s.round(0xffbb09,x+side*.51,h-.724,z+.67*k,1.43,1.45,1.654,.25)
 s.round(0x334b93,x+side*.51,h-.59,z+.7*k,1.49,.731,1.747,.211)
 s.round(yellow,x,h-1.781,z+(reach-.68)*k,.82,.79,.948,.183)
 s.ring(dark,x,h-2.391,z+(reach-.68)*k,.365,.129,0,pi*.5)
}
function cockpit(s,b){
 const {x,z,w,d,h}=b,k=x>28?-1:1
 s.round(white,x,h/2,z,w,h,d,.168)
 s.round(0x4561b6,x,.46,z,w+.044,.91,d+.05,.113)
 s.round(0xff7a36,x,.99,z,w+.059,.182,d+.076,.074)
 s.round(0xc1cef1,x,3.24,z,w+.36,.37,d+.61,.158)
 s.round(white,x,3.48,z,w+.52,.38,d+.89,.171)
 s.round(white,x,5.398,z,w+.665,.424,d+.96,.192)
 for(let i=0;i<7;i++){
   const v=z+(i-3)*1.204
   s.round(0x3056a8,x+(w/2+.038)*k,4.441,v,.135,1.27,1.035,.066)
   s.round(0x4cace7,x+(w/2+.096)*k,4.314,v,.076,.86,1.03,.034)
 }
 for(const e of [-1,1]){
   s.round(0x4e4e89,x+(w/2+.035)*k,1.37,z+e*2.95,.127,2.72,1.74,.06)
   s.round(0x7d85ca,x+(w/2+.084)*k,1.36,z+e*2.95,.051,2.47,1.48,.023)
   s.round(glass,x+(w/2+.12)*k,1.89,z+e*2.95,.046,.59,.84,.023)
   s.round(gold,x+(w/2+.16)*k,1.14,z+e*2.64,.094,.104,.43,.046)
   s.pod(steel,x,h+.57,z+2.94*e,.661,1.28)
   s.pod(white,x,h+1.38,z+2.94*e,.744,.67)
 }
 s.round(white,x,6.17,z,2.126,1.28,3.55,.241)
 s.pod(white,x,8.52,z,.204,5.442)
 for(let j=0;j<2;j++)s.round(white,x,7.5+j*1.72,z,.331,.3,5.1-j*1.48,.145)
 s.round(0xff3b57,x,10.48,z+.682,.16,.96,1.49,.079)
}
function rail(s,x,z,len,across){
 const at=(u,y,v=0)=>across?[x+u,y,z+v]:[x+v,y,z+u]
 const add=(k,u,y,w,h,d)=>s.box(k,...at(u,y),across?w:d,h,across?d:w)
 add(tire,len/2,.156,len,.315,.13)
 add(white,len/2,.95,len,.157,.148)
 add(0x91a8ea,len/2,.52,len,.123,.123)
 for(let i=0;i<=len;i+=2){
   add(white,i,.49,.143,1,.143)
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
function surface(s,w){
 const floor=decks[w.map][3]
 s.round(0x653976,28,-.66,16,56,1.215,32,.417)
 s.round(0x38285d,28,-1.54,16,55,.734,31.43,.28)
 s.box(w.map==='ice'?0x9978be:0xca6c56,28,-.142,16,56,.24,32)
 for(let i=0;i<14;i++)for(let j=0;j<16;j++){
   const x=i*4+2,z=j*2+1
   s.box((j+2*i)%5===0?floor+0x000506:floor,x,-.047,z,3.981,.094,1.981)
 }
 for(const z of [1.08,30.92]){
   for(let x=.96;x<=55;x+=2)s.box(white,x,.005,z,1.4,.013,.129)
 }
 for(const dir of [1,-1]){
   const f=x=>dir===1?x:56-x
   for(const k of [11,16.25]){
     for(const j of [1,-1])s.box(white,f(k),.013,19.29+.29*j,.73,.017,.18,[0,j*.6*dir,0])
   }
 }
 for(const item of w.solid){
   if(item.kind==='cargo')container(s,item)
   if(item.kind==='case')supplyCase(s,item)
   if(item.kind==='bridgehouse')cockpit(s,item)
   if(item.kind==='crane')gantry(s,item)
   if(item.kind==='bridge'){
     const {x,z,h,d,w}=item
     s.box(0x6d5784,x,h/2,z,w,h-.04,d)
     s.box(0xf9ae76,x,h-.076,z,w+.051,.15,d+.024)
     s.box(0xffab2b,x,h-.44,z,w+.08,.13,d+.052)
     for(let n=-1;n<=1;n+=2)s.box(yellow,x,h+.008,z+(d/2-.17)*n,w,.016,.08)
     for(let k=0;k<w;k+=1.38)s.box(0xd27757,x-w/2+k,h+.006,z,.027,.015,d-.38)
     for(let i=1;i<w;i++)s.box(0xa493cc,x-w*.5+i,h*.44,z,.082,h*.876,d+.035)
   }
 }
 for(const b of w.raised)if(b.ramp)ramp(s,b)
 rail(s,0,0,56,true);rail(s,0,32,56,true);rail(s,0,0,32,false);rail(s,56,0,32,false)

}
function distant(scene,w,r){
 const s=new Sculpt(),sea=new Sculpt(),wake=new Sculpt(),ice=w.map==='ice'
 const [blue,y,water,floor,fog]=decks[w.map]
 sky(scene,blue,y);scene.fog=new T.FogExp2(fog,.011)
 sea.box(water,28,-2.51,16,520,.5,520)
 for(let i=0;i<372;i++){
   const x=r()*192-70,z=r()*148-54
   sea.box(i%3===0?0x51e0da:0x1dd3dc,x,-2.255,z,2+r()*5,.005,.1+r()*.6)
   wake.box(i%3===0?0xe0ffff:0x90fcf8,x,-2.23,z,r()*2.4+.48,.023,.06+r()*.18)
 }
 for(let i=0;i<33;i++){
   const a=i*TAU/33,d=44+36*r(),x=28+Math.cos(a)*d,z=16+Math.sin(a)*d
   const h=1.6+7*r()
   s.orb(ice?0xbda5e6:0x8776c3,x,-1.65,z,8,h,10,[0,a,0],0)
   s.orb(ice?0xfffcef:w.map==='coral'?0xc1dc38:0x76c847,x,h*.58-1.4,z,5.6,h*.41,6.9,[0,a,0],0)
   if(i%3===0)for(let j=-2;j<=2;j++)pine(s,x+j*1.8,h*.62,z-1,3+r()*4,ice?[0xb1d4da,0x91cddc,0xffffff]:[0x56b77d,0xabde41,0x71c36e],r)
 }
 const x=40,z=58
 s.cyl(0x788996,x,1.1,z,3,5,6,7)
 for(let i=0;i<4;i++)s.cyl(i%2?white:0xe75d45,x,5.12+i*2.6,z,1.9-.2*i,2.1-.2*i,2.6,10)
 s.cyl(dark,x,14.51,z,2,2,.31)
 s.cyl(0xffcc69,x,15.45,z,1.13,1.22,1.71)
 s.cyl(amber,x,16.98,z,.078,1.87,1.31)
 const cloud=new Sculpt()
 clouds(cloud,w.seed,{x:28,z:16},74,18);cloud.bake(scene,'glow',false)
 s.bake(scene,'matte',false)
 sea.bake(scene,'glow',false)
 return wake.bake(scene,'glow',false)
}
export function shipyard(scene,w){
 const s=new Sculpt(),r=rng(w.seed+152)
 const sea=distant(scene,w,r)
 surface(s,w)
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
