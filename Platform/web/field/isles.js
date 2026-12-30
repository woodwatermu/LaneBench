import {T,Sculpt,group,poly,crate,pine,gold,steel,shade,light,glass,dark,amber,stamp} from './gfx.js'
import {W,H,SEA,LAND,SPAN,ROCK,coastTheme,berths} from './coast.js'
import {rng,dist,TAU} from './core.js'
const nearSite=(x,z,r)=>Object.values(berths).some(([u,v])=>Math.hypot(u-Math.min(x,W-x),v-z)<r)
const step=x=>Math.sin(x*.93)*.14+Math.sin(x*.52)*.11
function shrub(s,x,y,z,h,colors,r){
 if(r()<.17){
   s.orb(colors[0],x,y+h*.32,z,h*.35,h*.409,h*.35,[],0)
   for(let i=0;i<5;i++)s.orb(0xff3283,x+Math.cos(i*1.257)*h*.109,y+h*.721,z+Math.sin(i*1.257)*h*.109,h*.122,h*.08,h*.122,[],0)
   s.orb(gold,x,y+h*.78,z,h*.083,h*.068,h*.083,[],0)
   return
 }
 for(let j=-2;j<=2;j++)s.orb(colors[j%2===0?0:1],x+j*h*.117,y+h*.176,z+(j%2)*.108,h*.149,h*(.42-.043*Math.abs(j)),h*.187,[r()*.37,0,-j*.231],0)
}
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
 const dry=(x,z)=>[ROCK,LAND].includes(w.at(x,z))
 // Both banks that meet at a corner share the same rounded top and toe.
 // The surface still follows the grid used by the landing and ferry rules.
 const corners=new Map()
 function vec(x,z,y){
   const id=x*128+z
   if(!corners.has(id)){
     const a=+dry(x-.5,z-.5),b=+dry(x+.5,z-.5),c=+dry(x-.5,z+.5),d=+dry(x+.5,z+.5)
     const u=(a+c-b-d)*.5,v=(a+b-c-d)*.5
     const round=(a+b+c+d-2)*.474
     const px=x+step(z)+u*round,pz=z+step(x)+v*round
     const top=[px,.62,pz]
     corners.set(id,{top,foot:[px+.235*u,0,pz+.235*v]})
   }
   const p=corners.get(id)
   return y?p.top:p.foot
 }
 const bank=(x,z,n)=>[[n,0],[-n,0],[0,n],[0,-n]].some(([u,v])=>!dry(x+u,z+v))
 for(let i=-5;i<W+5;i++)for(let j=-6;j<H+6;j++){
   const x=i+.5,z=j+.5,d=w.at(x,z),q=Math.min(x,W-x)
   if(!dry(x,z)){
     let value=0
     for(let r=1;r<=4;r++)if([[r,0],[-r,0],[0,r],[0,-r]].some(([u,v])=>dry(x+u,z+v))){value=4-r;break}
     const c=theme.water[value],p=vec(i,j,0),a=vec(i+1,j,0),b=vec(i+1,j+1,0),e=vec(i,j+1,0)
     sea.tri(c,p,e,b).tri(c,b,a,p)
     continue
   }
   const edge=bank(x,z,1),diagonal=bank(x,z,1.7),road=w.road(x,z),mount=d===ROCK
   const c=mount?choose(theme.cliff):edge?theme.sand:road?theme.road:diagonal?theme.land[2]:theme.land[Math.max(0,Math.min(3,Math.floor(1.66+Math.sin(q*.47)+Math.cos(z*.51)+rand()*.57)))]
   const p=vec(i,j,.62),a=vec(i+1,j,.62),b=vec(i+1,j+1,.62),e=vec(i,j+1,.62)
   land.tri(c,p,e,b).tri(c,b,a,p)
   for(const [u,v,from,to,ax,az,bx,bz] of [
     [0,-1,p,a,i,j,i+1,j],[1,0,a,b,i+1,j,i+1,j+1],[0,1,b,e,i+1,j+1,i,j+1],[-1,0,e,p,i,j+1,i,j]
   ]){
     if(dry(x+u,z+v))continue
     const lo=vec(ax,az,0),hi=vec(bx,bz,0)
     const cliff=w.map==='fjord'?0x83bcf6:0xda6350
     land.tri(cliff,from,to,hi).tri(cliff,from,hi,lo)
     land.beam(0xcafcf1,[lo[0],.034,lo[2]],[hi[0],.034,hi[2]],.072,.072,6)
   }
   if(mount){
     const h=(.4+rand()*.9)*(edge?1:2)
     deco.orb(choose(theme.cliff),x,.67,z,1.08,h,1.08,[.04,rand(),.12],0)
     if(!edge&&rand()>.72)deco.orb(choose(theme.tree),x,.6+h*.77,z,.68,h*.29,.67,[.21,rand(),.13],0)
     if(!edge&&rand()>.86)shrub(deco,x,.56+h*.75,z,1.24+rand(),theme.tree,rand)
   }else if(!road&&!nearSite(x,z,3.42)&&!w.hubs.some(o=>dist(o,{x,z})<3.86)&&!w.ore.some(o=>dist(o,{x,z})<2.7)){
     if(!edge&&rand()>.938&&q>1)shrub(deco,x,.58,z,1.81+rand()*1.03,theme.tree,rand)
     else if(rand()>.957)for(let f=0;f<3;f++)deco.orb(choose(edge?theme.cliff:theme.tree),x+rand()*.69,.67,z+rand()*.44,.28,.32,.32,[],0)
   }
 }
 sea.box(theme.water[0],44,-.128,28,170,.161,116)
 const waves=group(scene),ripples=new Sculpt()
 for(let i=0;i<243;i++){
   const x=rand()*110-10,z=rand()*68-6
   if(!dry(x,z))ripples.orb(0x8ef6ed,x,.037,z,.38+rand()*.55,.024,.107,[0,.067,0],0)
 }
 ripples.bake(waves,'glow',false)
 const seaMesh=sea.bake(scene,'matte',false)
 seaMesh.receiveShadow=true
 land.bake(scene,'matte',false)
 for(const b of w.links){
   const w=b.length,h=b.size
   bridge.round(0x9c4d40,b.x,.45,b.z,w,.46,h,.135)
   bridge.box(0xf3a463,b.x,.717,b.z,w,.154,h*.94)
   for(let m=.18;m<w-.1;m+=1.76)bridge.box(0xe58954,b.x+m-w*.5,.794,b.z,.075,.011,h*.94)
   for(let i=0;i<w-.4;i+=1.43)bridge.box(0xf9d493,b.x-w*.5+.36+i,.817,b.z,.64,.015,.082)
   for(const q of [-1,1]){
     bridge.box(0xffdf92,b.x,.815,b.z+q*(h*.46),w,.192,.206)
     for(let i=-w/2+.5;i<=w/2;i+=2.4){
       bridge.round(0xaa584e,b.x+i,.66,b.z+q*h*.46,.53,1.26,.53,.096)
       bridge.box(gold,b.x+i,1.26,b.z+q*h*.46,.489,.16,.489)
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
   s.round(0x92525b,0,.165,0,3.55,.39,3.17,.184)
   s.round(0xffdf9b,0,.36,0,3.5,.188,3.109,.09)
   for(let j=0;j<7;j++){
     const a=j*TAU/6,r=j===6?0:.983,h=j===6?1.92:.75+rand()*.796
     const x=r*Math.cos(a),z=r*Math.sin(a)
     const tint=j%3?0xffc408:0xffe52a
     s.cyl(tint,x,h*.53+.284,z,.49,.816,h,5,[.13*Math.cos(a),a,.16*Math.sin(a)])
     s.cyl(0xffec56,x,h+.281,z,.128,.494,.34,5,[0,a,0])
   }
   s.bake(node,'lit',true,.029);return node
 })
 deco.bake(scene,'matte')
 return {waves,fields,convoy:freighter(scene)}
}
