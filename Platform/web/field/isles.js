import {T,Sculpt,group,poly,crate,pine,gold,steel,shade,light,glass,dark,amber,stamp} from './gfx.js'
import {W,H,SEA,LAND,SPAN,ROCK,coastTheme,berths} from './coast.js'
import {rng,dist,TAU} from './core.js'
const nearSite=(x,z,r)=>Object.values(berths).some(([u,v])=>Math.hypot(u-Math.min(x,W-x),v-z)<r)
const step=x=>Math.sin(2*x)*.32+Math.sin(x*.52)*.19
function freighter(scene){
 const root=group(scene),s=new Sculpt()
 poly(s,0,.45,0,2.2,.96,5.85,0x22405a,.72,1.15)
 poly(s,0,1,0,2.45,.25,6,gold,.74,1)
 s.box(light,0,1.68,-1.83,1.74,1.22,1.41)
 s.box(glass,0,2.21,-1.75,1.82,.37,1.55)
 s.box(light,0,2.46,-1.74,2,.15,1.69)
 for(let i=0;i<2;i++)for(let j=0;j<3;j++)crate(s,-.53+i,1.12,-.42+j*1.1,.98,[0xeba338,0x447d84,0xe38144,0x579678][(i+j)%4])
 s.bake(root,'matte')
 root.visible=false;return root
}
export function isleArt(scene,w,seed){
 const land=new Sculpt(),deco=new Sculpt(),sea=new Sculpt(),bridge=new Sculpt(),theme=coastTheme[w.map],rand=rng(seed+511)
 const choose=a=>a[Math.floor(rand()*a.length)]
 const vec=(x,z,y)=>[x+step(z)*.6+Math.sin(4*x+z)*.08,y,z+step(x)*.6+Math.sin(2*z+x)*.08]
 const dry=(x,z)=>[ROCK,LAND].includes(w.at(x,z))
 const bank=(x,z,n)=>[[n,0],[-n,0],[0,n],[0,-n]].some(([u,v])=>!dry(x+u,z+v))
 const color=new T.Color()
 const shift=(base,c)=>color.set(base).multiplyScalar(c).getHex()
 for(let i=-5;i<W+5;i++)for(let j=-6;j<H+6;j++){
   const x=i+.5,z=j+.5,d=w.at(x,z),q=Math.min(x,W-x)
   if(!dry(x,z)){
     let value=0
     for(let r=1;r<=4;r++)if([[r,0],[-r,0],[0,r],[0,-r]].some(([u,v])=>dry(x+u,z+v))){value=4-r;break}
     const c=theme.water[value],p=vec(i,j,0),a=vec(i+1,j,0),b=vec(i+1,j+1,0),e=vec(i,j+1,0)
     const m=.98+Math.sin(x*.35+Math.cos(z*.33))*Math.cos(z*.65)*.055+rand()*.05
     sea.tri(shift(c,m),p,e,b).tri(shift(c,m*1.034),b,a,p)
     if(value>1&&rand()>.57||rand()>.964)sea.box(value>1?0x97efe1:0x52b8d0,x,.015,z,rand()*.82+.14,.01,.04+rand()*.03,[0,.1*rand(),0])
     continue
   }
   const edge=bank(x,z,1),diagonal=bank(x,z,1.7),road=w.road(x,z),mount=d===ROCK
   const c=mount?choose(theme.cliff):edge?theme.sand:road?0x9c956f:diagonal?theme.land[2]:theme.land[Math.max(0,Math.min(3,Math.floor(1.66+Math.sin(q*.47)+Math.cos(z*.51)+rand()*.57)))]
   const p=vec(i,j,.62),a=vec(i+1,j,.62),b=vec(i+1,j+1,.62),e=vec(i,j+1,.62)
   const m=rand()*.043+.954
   land.tri(shift(c,m),p,e,b).tri(c,b,a,p)
   for(const [u,v,from,to] of [[0,-1,p,a],[1,0,a,b],[0,1,b,e],[-1,0,e,p]]){
     if(dry(x+u,z+v))continue
     const base=t=>[t[0]+u*.27,-.1,t[2]+v*.26]
     const cliff=choose(theme.cliff)
     land.tri(cliff,from,to,base(to)).tri(cliff,from,base(to),base(from))
     land.beam(0xc2f9dc,[from[0]+u*.29,.033,from[2]+v*.29],[to[0]+u*.29,.033,to[2]+v*.29],.058,.062,4)
   }
   if(mount){
     const h=(.4+rand()*.9)*(edge?1:2)
     deco.orb(choose(theme.cliff),x,.67,z,1.08,h,1.08,[.04,rand(),.12],0)
     if(!edge&&rand()>.54)deco.orb(choose(theme.land),x,.6+h*.77,z,.68,h*.29,.67,[.21,rand(),.13],0)
     if(!edge&&rand()>.64)pine(deco,x,.58+h*.76,z,1.28+rand()*2.2,theme.tree,rand)
   }else if(!road&&!nearSite(x,z,3.42)&&!w.hubs.some(o=>dist(o,{x,z})<3.86)&&!w.ore.some(o=>dist(o,{x,z})<2.7)){
     if(!edge&&rand()>.915&&q>1)pine(deco,x,.58,z,1.37+rand()*2.18,theme.tree,rand)
     else if(rand()>.924)for(let f=0;f<3;f++)deco.orb(choose(edge?theme.cliff:theme.tree),x+rand()*.69,.67,z+rand()*.44,.28,.32,.32,[],0)
   }
 }
 sea.box(theme.water[0],44,-.13,28,170,.16,116)
 const waves=group(scene),ripples=new Sculpt()
 for(let i=0;i<470;i++){
   const x=rand()*110-10,z=rand()*68-6
   if(!dry(x,z))ripples.box(0x8dd6d8,x,.037,z,.36+rand()*.68,.012,.047,[0,.08+rand()*.1,0])
 }
 ripples.bake(waves,'matte',false)
 const seaMesh=sea.bake(scene,'matte',false)
 seaMesh.receiveShadow=true
 land.bake(scene,'matte',false)
 for(const b of w.links){
   const w=b.length,h=b.size
   bridge.box(shade,b.x,.45,b.z,w,.46,h)
   bridge.box(0x687283,b.x,.725,b.z,w,.14,h*.94)
   for(let i=0;i<w-.4;i+=1.43)bridge.box(0xf9d493,b.x-w*.5+.36+i,.817,b.z,.64,.015,.082)
   for(const q of [-1,1]){
     bridge.box(light,b.x,.8,b.z+q*(h*.46),w,.18,.16)
     for(let i=-w/2+.5;i<=w/2;i+=2.4){
       bridge.box(shade,b.x+i,.66,b.z+q*h*.46,.35,1.26,.35)
       bridge.box(gold,b.x+i,1.26,b.z+q*h*.46,.37,.11,.37)
     }
   }
 }
 bridge.bake(scene,'matte')
 for(const h of w.hubs){
   const {x,z,type}=h,y=type==='rig'?.36:.72
   if(type==='signal'){
    deco.cyl(steel,x,y,z,1.81,1.98,.37,8)
    for(let j=0;j<4;j++)deco.beam(dark,[x+Math.cos(j*1.57),y,z+Math.sin(j*1.57)],[x,y+3.15,z],.15,.13,5)
    deco.cyl(amber,x,y+2.65,z,.59,.61,.29,8)
    deco.cyl(light,x,y+3.1,z,.11,.15,2,6)
    for(let i=0;i<3;i++)deco.box(gold,x,y+3+i*.41,z,1.71-i*.22,.08,.11)
   }else{
    if(type==='rig'){
      deco.box(steel,x,.56,z,4.52,.53,4.2)
      for(const a of [-1,1])for(const b of [-1,1])deco.cyl(amber,x+a*2,.6,z+b*1.89,.28,.32,1.61,6)
    }
    for(const q of [-1,1]){
     deco.beam(shade,[x+q*.86,y,z],[x,y+2.91,z],.18,.18)
     deco.cyl(light,x+q*1.3,y+.7,z+.82,.56,.56,1.46,8)
     deco.cyl(dark,x+q*1.3,y+1.43,z+.82,.62,.64,.22,8)
    }
    deco.box(gold,x,y+2.58,z,3.7,.26,.36,[0,0,-.25])
    deco.box(amber,x+1.7,y+1.92,z,.55,1,.47,[0,0,.32])
    deco.cyl(dark,x+1.4,y+.99,z,.045,.05,2,6)
   }
 }
 const fields=w.ore.map(o=>{
   const node=group(scene,o.x,.62,o.z),s=new Sculpt()
   for(let j=0;j<15;j++){
     const a=rand()*TAU,r=rand()*1.88,h=.42+rand()*1.25
     s.cyl(j%3?gold:0xffed8f,r*Math.cos(a),h*.35,r*Math.sin(a),.138,.39,h,5,[rand()-.5,rand(),rand()-.5])
   }
   s.bake(node,'matte');return node
 })
 deco.bake(scene,'matte')
 return {waves,fields,convoy:freighter(scene)}
}
