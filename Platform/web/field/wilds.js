import {T,Sculpt,group,poly,stamp,sky,clouds,pine,dark,steel,shade,light,gold,amber,glass,cyan,tire,fill,text,line,circ} from './gfx.js'
import {clamp,rng,mix,dist,TAU,palette} from './core.js'
import {container,supplyCase,ramp} from './shipyard.js'
import {furnished,glazing} from './room-art.js'
import {hills,rise} from './hills.js'
import {lineClear} from './range.js'
import {lootName} from './loot.js'
const pi=Math.PI,iron=0x3a4d68,navy=0x2b485f,white=0xf4f0d9
const biomes={
 cove:{
   ground:[0x89b35c,0x8ab660,0x95ba62,0x98bf67,0x96b959],sand:0xe9cf91,
   rock:[0x6e8282,0x899593,0x94a6a4],leaves:[0x24785a,0x3f9c60,0x368f68],grass:0x739f44,
   road:0x74818a,water:0x11a6ba,sky:0x308fdf,horizon:0xffe8ad,fog:0xc9e8eb
 },
 mesa:{
   ground:[0xd39c69,0xe4ae6d,0xd4985c,0xdb9e58,0xe8ae69],sand:0xb97b46,
   rock:[0x954138,0xc85a3f,0xf18748],leaves:[0x437560,0x7a953f,0x9dae52],grass:0xb58441,
   road:0x9c7964,water:0x178da3,sky:0x8275b4,horizon:0xffcf8c,fog:0xffddb7
 },
 frost:{
   ground:[0xc3d6df,0xe2ebe6,0xc5d8dc,0xd7e2ea,0xc2dbe1],sand:0x8babbb,
   rock:[0x49637f,0x688099,0x738ca9],leaves:[0x286475,0x79a8ad,0xc7eceb],grass:0x9dbace,
   road:0x687f8f,water:0x29698a,sky:0x477cca,horizon:0xffeee1,fog:0xd3e5f5
 }
}
function tree(s,b,r,bio,map){
 const {x,z}=b,h=6+r()*3
 s.cyl(0x775239,x,h*.27,z,.315,.447,h*.58,7)
 if(map==='cove'&&b.color===1){
   for(let j=0;j<8;j++){
     const a=TAU*j/8,c=bio.leaves[j%3]
     const step=(d,y,k=0)=>[x+d*Math.sin(a)+Math.cos(a)*k,h*.56+y,z+d*Math.cos(a)-Math.sin(a)*k]
     for(const m of [-1,1]){
       s.tri(c,step(0,0),step(1.64,.96,m*.57),step(1.54,1.1))
       s.tri(c,step(1.54,1.1),step(1.64,.96,m*.57),step(3.17,-.33))
     }
   }
 }else if(map==='mesa'&&b.color%2===1){
   s.cyl(bio.leaves[0],x,h*.36,z,.332,.45,h*.74,7)
   for(const k of [-1,1]){
     const y=h*(.32+.069*k)
     s.beam(bio.leaves[0],[x,y,z],[x+k,y+.61,z],.235)
     s.beam(bio.leaves[1],[x+k,y+.61,z],[x+k,y+1.75,z],.228,.189)
   }
 }else{
   for(let j=0;j<3;j++){
     const radius=h*(.32-j*.051)
     s.cyl(bio.leaves[(j+b.color)%3],x,3.18+h*(.14+j*.171),z,.08,radius,h*(.37-j*.022),7,[0,j*.65,0])
   }
 }
}
function scenery(scene,w,bio,r){
 const {map}=w,s=new Sculpt(),ocean=new Sculpt()
 const n=4,half=80
 sky(scene,bio.sky,bio.horizon)
 scene.fog=new T.FogExp2(bio.fog,.008)
 hills(scene,w,bio,r)
 // Chunk the dense cover so the first-person frustum can cull most of it.
 const groups=Array.from({length:16},()=>new Sculpt())
 for(const b of w.footprints){
   const {x,z,h,d,w:width,kind}=b
   const g=groups[Math.floor(x/40)+4*Math.floor(z/40)]
   if(kind==='cargo')container(g,b)
   else if(kind==='case')supplyCase(g,b)
   else if(kind==='pine')rise(g,b.y0,()=>tree(g,b,r,bio,map))
   else if(kind==='wall'){
     g.box(bio.rock[1],x,b.y0+h*.5,z,width,h,d)
     g.box(bio.rock[2],x,b.y0+h-.067,z,width+.08,.138,d+.078)
   }else if(kind==='rock'){
     poly(g,x,b.y0+h*.46-1,z,width,h*.92+2,d,bio.rock[b.color%3],.33,.84)
     poly(g,x,b.y0+h*.88,z,width*.9,h*.29,d*.9,map==='frost'?0xd9eef4:bio.rock[2],.38,.69,.22)
   }else if(kind==='bridge'){
     g.box(bio.rock[0],x,b.y0+h*.5,z,width,h,d)
     g.box(bio.rock[2],x,b.y0+h-.2,z,width+.096,.35,d+.075)
     for(let j=0;j<6;j++)g.box(bio.rock[1],x+width*(j-2.5)/6,b.y0+h*.45,z,.38,h*.9,d+.28)
   }else furnished(g,b)
 }
 for(const b of w.raised)if(b.kind!=='stairs'&&b.ramp)rise(s,b.y0,()=>ramp(s,b))
 for(let i=0;i<1720;i++){
   const x=r()*160,z=r()*160
   if(w.districts.some(d=>Math.abs(d.x-x)<3.8||Math.abs(d.z-z)<3.8))continue
   const g=groups[Math.floor(x/40)+4*Math.floor(z/40)]
   for(let j=0;j<3;j++){
     const h=.08+r()*.26,y=w.terrain.at(x,z)
     g.tri(j===1?bio.grass:bio.leaves[1],[x+j*.08,y,z],[x+j*.08+.06,y+h,z+r()*.183],[x+j*.1+.084,y,z+.087])
   }
 }
 for(const g of groups)if(g.p.length)g.bake(scene,'matte')
 for(let i=0;i<98;i++){
   const a=i*TAU/98,d=122+r()*50,x=half+d*Math.sin(a),z=half+d*Math.cos(a)
   const h=7+r()*28
   s.orb(bio.rock[i%3],x,-3,z,16,h,14,[0,a,0],0)
   s.orb(map==='frost'?0xf8fffb:bio.leaves[i%3],x,h*.52-3,z,11,h*.51,9,[0,a,0],0)
 }
 for(let i=0;i<115;i++){
   const x=r()*163,z=r()*163,v=i%3===0?160:0,d=r()*3+2.32
   const a=i%2===0?x:v,b=i%2===0?v:z
   s.orb(bio.sand,a,-1.35,b,d,1.29,d*1.1,[0,r(),0],0)
 }
 ocean.box(bio.water,80,-2.47,80,599,1,599)
 for(let i=0;i<700;i++){
   const x=r()*314-73,z=r()*315-73
   if(x>0&&x<160&&z>0&&z<160)continue
   ocean.box(0x8fe5e0,x,-1.939,z,.65+r()*4,.021,.16+r()*.39)
 }
 s.bake(scene,'matte')
 const cloud=new Sculpt()
 clouds(cloud,w.seed,{x:80,z:80},146,47)
 cloud.bake(scene,'matte',false)
 return ocean.bake(scene,'matte',false)
}
function chute(groupNode,color,isCargo=false){
 const s=new Sculpt(),root=group(groupNode)
 const size=isCargo?2.68:3.74
 const crown=(a,d,y)=>[size*Math.cos(a)*d,5.61+size*y,size*Math.sin(a)*d]
 for(let i=0;i<16;i++){
   const a=i/16*TAU,b=(i+1)/16*TAU,c=i%4===0?white:color
   const top=[0,5.61+size*.69,0]
   const p=crown(a,1,0),q=crown(b,1,0),v=crown(a,.69,.51),u=crown(b,.69,.51)
   s.tri(c,p,q,v).tri(c,v,q,u).tri(c,v,u,top)
   if(i%2===0)s.beam(0x384e61,p,[Math.cos(a)*.39,1.38,Math.sin(a)*.39],.026,.018,4)
 }
 if(!isCargo){
   s.box(iron,0,.97,0,.62,.85,.44)
   s.orb(color,0,1.58,0,.29,.31,.29,[],0);s.box(glass,0,1.58,.192,.44,.144,.192)
   s.box(color,0,.98,-.26,.62,.71,.26)
   for(const m of [-1,1]){
     s.beam(navy,[m*.17,.71,0],[m*.216,.09,.38],.134,.111,6)
     s.beam(color,[m*.25,1.21,0],[m*.551,1.73,.22],.126,.096,6)
     s.box(tire,m*.22,.1,.47,.22,.15,.35)
   }
 }
 s.bake(root,'matte')
 return root
}
const category=u=>u.kind==='air'||u.kind==='fallen'||u.kind==='rare'?u.kind:
 u.gun?'gun':u.kits?'health':u.utility?'utility':u.armor?'armor':'ammo'
const colors={air:0xff4d2d,fallen:0x624635,rare:0xf49228,gun:0x30adbd,health:0xec5445,utility:0xc894ef,armor:0x5e95ff,ammo:0xffd869}
const css=k=>'#'+colors[k].toString(16).padStart(6,'0')
function chest(outer,kind){
 const s=new Sculpt(),n=kind==='air'?1.76:1,c=colors[kind]
 s.box(kind==='health'?0xd8423a:0x35435c,0,.29*n,0,n,.54*n,.72*n)
 s.box(c,0,.503*n,0,n*1.032,n*.19,n*.75)
 for(const sign of [-1,1]){
   s.box(iron,.34*n*sign,.31*n,0,.082*n,.615*n,.789*n)
   s.box(c,0,n*.273,.372*n*sign,n*.22,.196*n,.03*n)
   if(kind==='health'){
     s.box(white,0,.3,.38*sign,.29,.089,.04)
     s.box(white,0,.3,.38*sign,.089,.29,.04)
   }
 }
 if(kind==='rare'||kind==='air')s.box(0xfffa9f,0,.57*n,0,.26*n,.095*n,.78*n)
 const mesh=s.bake(outer,'matte',false)
 return mesh
}
function supplyView(scene,w){
 const pool={},n=w.items.length+20,probe=new T.Object3D()
 let last
 for(const key in colors){
   const m=chest(scene,key)
   m.removeFromParent()
   const instanced=new T.InstancedMesh(m.geometry,m.material,n)
   instanced.frustumCulled=false;instanced.receiveShadow=true
   scene.add(instanced)
   pool[key]=instanced
 }
 const cargo=chute(scene,0xffb834,true)
 chest(cargo,'air')
 const tile=new T.BoxGeometry(.69,1,.69),poles=Array.from({length:4},()=>{
   const b=new T.Mesh(tile,new T.MeshBasicMaterial({color:0xff6437,transparent:true,opacity:.48,depthWrite:false}))
   scene.add(b);return b
 })
 return (a,p,t)=>{
   const items=a.items
   if(last!==items){
     last=items
     for(const key in pool)pool[key].count=0
     for(const m of poles)m.visible=false
     let j=0
     for(const v of items){
       if(v.kind==='air'&&poles[j]){
         const m=poles[j++]
         m.visible=true;m.position.set(v.x,v.y+7.5,v.z);m.scale.y=15
       }
       const m=pool[category(v)]
       probe.position.set(v.x,v.y+.052,v.z);probe.rotation.y=v.id*1.76;probe.updateMatrix()
       m.setMatrixAt(m.count++,probe.matrix)
     }
     for(const key in pool)pool[key].instanceMatrix.needsUpdate=true
   }
   cargo.visible=!!a.pod
   if(a.pod){
     const q=a.pod
     cargo.position.set(q.x,q.y+Math.max(0,5-(t-q.start))*7,q.z)
     cargo.rotation.z=.12*Math.sin(t*2.35)
   }
 }
}
function stormWall(scene){
 const m=new T.Mesh(new T.CylinderGeometry(1,1,1,112,1,true),new T.ShaderMaterial({
   transparent:true,side:T.DoubleSide,depthWrite:false,uniforms:{time:{value:0},size:{value:0}},
   vertexShader:'varying vec2 u; void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:`varying vec2 u;
     uniform float time;
     uniform float size;
     void main(){
       float b=u.y;
       float n=sin(44.*u.x+1.8*time);
       float y=b*1.34-0.35*time;
       float wave=sin(100.*b+6.*time+3.*n);
       float sparks=pow(max(0.,cos(6.2831853*size*u.x+sin(17.*y+5.*n)*0.8)),28.);
       float rim=1.-smoothstep(0.005,0.056,b);
       vec3 color=mix(vec3(0.02,0.17,0.76),vec3(.27,1.,1.),clamp(rim+sparks+.36+.075*wave,0.,1.));
       float alpha=clamp(.21+rim+sparks*.38+.063*wave,0.,1.)*(1.-smoothstep(.55,1.,b));
       gl_FragColor=vec4(color,alpha);
       #include <colorspace_fragment>
     }`
 }))
 scene.add(m)
 return (t,z,overview)=>{
   m.visible=z.r>0
   m.position.set(z.x,overview?9.15:16,z.z)
   m.scale.set(z.r,overview?21:34,z.r)
   m.material.uniforms.time.value=t;m.material.uniforms.size.value=Math.max(10,Math.ceil(z.r*1.4))
 }
}
export function wilderness(scene,w){
 const bio=biomes[w.map],r=rng(w.seed+116)
 const water=scenery(scene,w,bio,r),wall=stormWall(scene),supplies=supplyView(scene,w)
 const windows=glazing(scene,w)
 const chutes=palette.map(s=>chute(scene,parseInt(s.slice(1),16)))
 return {
   tick(t,a,p,actors,overview,events){
     windows(t,a,events)
     water.position.z=1.25*Math.sin(.43*t)
     wall(t,a.zone,overview)
     supplies(a,p,t)
     for(let i=0;i<chutes.length;i++){
       const u=actors[i],c=chutes[i];c.visible=!!u&&!u.grounded
       if(c.visible){c.position.set(u.x,u.y,u.z);c.rotation.set(.08*Math.sin(t+i),u.yaw,.11*Math.sin(t*1.74+i))}
     }
   },
   overlay({kit,p,actors,a,g,t,project,overview}){
     const {w:width,h:height}=kit
     if(overview){
       for(const d of w.districts){
         const q=project(d.x,d.y+.2,d.z)
         if(!q.inside)continue
         text(g,d.name,q.x,q.y+14,'#1d3345',clamp(width/85,9,14),'center',800)
       }
       return
     }
     if(!p.grounded)return
     g.save()
     const z=a.zone
     if(dist(p,z)>z.r){
       const v=g.createRadialGradient(width/2,height/2,height*.2,width/2,height/2,width*.56)
       v.addColorStop(0,'#356bf326');v.addColorStop(1,'#273effb9')
       g.fillStyle=v;g.fillRect(0,0,width,height)
     }
     let prev=[]
     for(const u of a.items){
       const n=dist(u,p)
       if(n>13&&u.kind!=='air')continue
       const q=project(u.x,u.y+(u.kind==='air'?3:1.12),u.z)
       if(!q.inside||u.kind!=='air'&&!lineClear(w,p,u,[],p.y+1.52,u.y+.65))continue
       if(prev.some(v=>Math.abs(q.x-v.x)<83&&Math.abs(q.y-v.y)<24))continue
       if(Math.abs(q.x-width/2)<40&&Math.abs(q.y-height/2)<32&&p.seen)continue
       const title=u.kind==='air'?'空投':lootName(u).split(' · ')[0]
       const near=n<2.6,len=title.length*11+21
       fill(g,q.x-len/2,q.y-13,len,19,5,'#0b1e30ce')
       text(g,title,q.x,q.y+1,near?'#ffffff':css(category(u)),11)
       circ(g,q.x,q.y+11,3.45,css(category(u)),'#132942')
       prev.push(q)
     }
     g.restore()
   }
 }
}
