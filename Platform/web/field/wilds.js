import {T,Sculpt,group,poly,stamp,sky,clouds,pine,dark,steel,shade,light,gold,amber,glass,cyan,tire,fill,text,line,circ} from './gfx.js'
import {clamp,rng,mix,dist,TAU,palette} from './core.js'
import {container,supplyCase,ramp} from './shipyard.js'
import {furnished,glazing} from './room-art.js'
import {hills,rise} from './hills.js'
import {lineClear} from './range.js'
import {guns} from './weapons.js'
import {lootName} from './loot.js'
const pi=Math.PI,iron=0x494372,navy=0x362354,white=0xfffcf2
const biomes={
 cove:{
   ground:[0xff9d6d,0xff9d6d,0xffa16d,0xffa16d,0xffa16d],sand:0xffc579,
   rock:[0x99618b,0xc64355,0xff9a53],leaves:[0x5aaa06,0xa6d500,0xc4ef11],grass:0xffc461,
   road:0x9b6480,water:0x00ced2,sky:0x06acff,horizon:0x83ecff,fog:0xbceafa
 },
 mesa:{
   ground:[0xec7253,0xf17353,0xf17353,0xf58057,0xf58057],sand:0xffaf48,
   rock:[0x87355b,0xcf3044,0xffad4d],leaves:[0x42b25a,0x9fdb22,0xc5f125],grass:0xffc640,
   road:0x864756,water:0x11d5e3,sky:0x9048da,horizon:0xffcf77,fog:0xffbdb1
 },
 frost:{
   ground:[0xcae6ff,0xdaf4ff,0xdaf4ff,0xe7faff,0xe7faff],sand:0x99caff,
   rock:[0x6351a9,0x896ed7,0xb2fbff],leaves:[0x1686ac,0x21cabe,0xfaffff],grass:0x8ddaf5,
   road:0x7c83c3,water:0x1aadf5,sky:0x6276ef,horizon:0xa6eeff,fog:0xc7e5ff
 }
}
function tree(s,b,r,bio,map){
 const {x,z}=b,h=6+r()*2.31,colors=bio.leaves
 s.cyl(0xaa5260,x,h*.28,z,.29,.48,h*.62,9)
 if(map==='cove'&&b.color===1){
   for(let j=0;j<7;j++){
     const a=TAU*j/7,d=1.26
     s.orb(colors[j%3],x+d*Math.sin(a),h*.62,z+d*Math.cos(a),.631,.45,1.82,[.138,a,0],0)
   }
   s.orb(colors[1],x,h*.67,z,1.256,.74,1.22,[],0)
   for(let j=0;j<3;j++)s.orb(0xff8820,x+Math.sin(j*2)*.596,h*.527,z+Math.cos(j*2)*.596,.334,.397,.334,[],0)
 }else if(map==='mesa'&&b.color%2===1){
   s.pod(colors[0],x,h*.346,z,.514,h*.74,[],1,9)
   for(const k of [-1,1]){
     const y=h*(.315+.08*k)
     s.beam(colors[0],[x,y,z],[x+k,y+.61,z],.31)
     s.pod(colors[1],x+k,y+1.06,z,.327,1.53,[],1,8)
   }
   for(let j=0;j<5;j++)s.orb(0xff3e89,x+.37*Math.cos(j*1.257),h*.719,z+.37*Math.sin(j*1.257),.364,.254,.353,[],0)
   s.orb(gold,x,h*.747,z,.296,.28,.296,[],0)
 }else if(map==='frost'){
   for(let j=0;j<3;j++){
     const radius=h*(.32-j*.051)
     s.cyl(colors[j],x,3.18+h*(.14+j*.171),z,.25,radius,h*(.37-j*.022),10,[0,j*.65,0])
     s.orb(colors[j],x,3.18+h*(-.032+j*.18),z,radius,.485,radius,[],0)
   }
 }else{
   s.orb(colors[0],x,h*.672,z,2.16,1.71,2.03)
   for(let j=0;j<4;j++){
     const a=1.571*j
     s.orb(colors[1],x+1.33*Math.sin(a),h*.748,z+1.23*Math.cos(a),1.36,1.494,1.32,[],0)
   }
   s.orb(colors[2],x,h*.905,z,1.76,1.63,1.85)
 }
}
function scenery(scene,w,bio,r){
 const {map}=w,s=new Sculpt(),ocean=new Sculpt()
 const half=80
 sky(scene,bio.sky,bio.horizon)
 scene.fog=new T.FogExp2(bio.fog,.008)
 hills(scene,w,bio,r)
 // Chunk the dense cover so the first-person frustum can cull most of it.
 const groups=Array.from({length:64},()=>new Sculpt())
 for(const b of w.footprints){
   const {x,z,h,d,w:width,kind}=b
   const g=groups[Math.floor(x/20)+8*Math.floor(z/20)]
   if(kind==='cargo')container(g,b)
   else if(kind==='case')supplyCase(g,b)
   else if(kind==='pine')rise(g,b.y0,()=>tree(g,b,r,bio,map))
   else if(kind==='wall'){
     g.round(bio.rock[1],x,b.y0+h*.5,z,width,h,d,.174)
     g.round(bio.rock[2],x,b.y0+h-.139,z,width+.027,.279,d+.028,.108)
   }else if(kind==='rock'){
     g.round(bio.rock[0],x,b.y0+h*.46-1,z,width,h*.92+2,d,.52)
     g.round(map==='frost'?0xe5ffff:0xbf83a1,x,b.y0+h*.876,z,width*.954,h*.255,d*.945,.337)
   }else if(kind==='bridge'){
     g.box(bio.rock[0],x,b.y0+h*.5,z,width,h,d)
     g.box(bio.rock[2],x,b.y0+h-.2,z,width+.096,.35,d+.075)
     for(let j=0;j<6;j++)g.box(bio.rock[1],x+width*(j-2.5)/6,b.y0+h*.45,z,.38,h*.9,d+.28)
   }else furnished(g,b)
 }
 for(const b of w.raised)if(b.kind!=='stairs'&&b.ramp)rise(s,b.y0,()=>ramp(s,b))
 // Sparse leaf clumps keep open sightlines clear at seated eye height.
 for(let i=0;i<237;i++){
   const x=r()*160,z=r()*160
   if(w.districts.some(d=>Math.abs(d.x-x)<4.6||Math.abs(d.z-z)<4.6)||w.homes.some(o=>Math.abs(x-o.x)<o.w*.5+1&&Math.abs(z-o.z)<o.d*.5+1))continue
   const g=groups[Math.floor(x/20)+8*Math.floor(z/20)]
   for(let j=-2;j<=2;j++){
     const h=.17+r()*.19,u=x+j*.19
     g.orb(bio.leaves[1+Math.abs(j)%2],u,w.terrain.at(u,z)+h*.29,z,.153,h,.18,[0,0,-j*.26],0)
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
 s.bake(scene,'matte',false)
 const cloud=new Sculpt()
 clouds(cloud,w.seed,{x:80,z:80},146,47)
 cloud.bake(scene,'glow',false)
 return ocean.bake(scene,'glow',false)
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
const colors={air:0xff6a24,fallen:0x8670c3,rare:0xffdc1a,gun:0x47d6ff,health:0xff4c65,utility:0xe7a5ff,armor:0x74bfff,ammo:0xffd845}
const css=k=>'#'+colors[k].toString(16).padStart(6,'0')
const goods=item=>category(item)==='gun'?item.gun:category(item)
// A backpack, medical cross, cartridge rack and shield can be told apart
// without text. Ground guns use an inexpensive silhouette of their family.
function chest(outer,kind){
 const s=new Sculpt(),n=kind==='air'?1.76:1,c=colors[kind],gun=guns[kind]
 if(gun){
   const pistol=kind==='ember'||kind==='judge',short=kind==='mist'||kind==='fox'
   const length=gun.scope?1.44:pistol?.58:short?.76:1.13
   const barrel=gun.scope?.29:gun.pellets>1?.144:.109
   s.cyl(0x43315c,0,.06,0,.46,.52,.106,8,[],.55)
   s.box(gold,0,.103,0,.53,.067,.3)
   s.round(0x2b76ff,-.052,.411,0,length*.69,.266,.209,.078)
   s.box(shade,-length*.192,.266,0,.135,.267,.163,[0,0,-.22])
   s.beam(steel,[length*.22,.412,0],[length*.52,.412,0],barrel*.61,.076,8)
   s.cyl(tire,length*.489,.412,0,.111,.111,.118,8,[0,0,pi/2])
   if(!pistol){
     s.box(0x4556a7,-length*.386,.412,0,.32,.207,.189)
     s.box(gold,length*.093,.254,0,.159,.242,.171,[0,0,.13])
   }
   if(gun.scope||kind==='prism')s.cyl(iron,-.135,.585,0,.101,.098,.45,8,[0,0,pi/2])
   if(gun.pellets>1)s.cyl(amber,.287,.307,0,.066,.066,.409,8,[0,0,pi/2])
   if(kind==='anchor')s.cyl(shade,.017,.239,0,.148,.148,.262,10,[pi/2,0,0])
 }else if(kind==='armor'){
   s.round(0x255ac5,0,.33,0,.649,.53,.437,.13)
   for(const m of [-1,1])s.box(c,m*.211,.598,0,.168,.206,.411)
   for(const m of [-1,1])s.box(white,0,.336,m*.216,.217,.219,.028,[0,0,.785])
 }else if(kind==='utility'){
   s.orb(0x8c4bda,0,.288,0,.269,.289,.269)
   s.pod(iron,0,.584,0,.155,.159,[],1,8)
   s.ring(gold,.126,.683,0,.104,.032,0,0,0,10)
 }else if(kind==='ammo'){
   s.round(iron,0,.19,0,.79,.332,.505,.056)
   for(let j=-1;j<=1;j++){
     s.cyl(gold,j*.236,.421,0,.092,.098,.252,8)
     s.cyl(amber,j*.236,.594,0,.039,.094,.118,8)
   }
 }else{
   const prize=kind==='rare'||kind==='air',med=kind==='health'
   s.round(prize?0xfaa115:med?white:0x493966,0,.298*n,0,n,.576*n,.721*n,n*.094)
   s.round(c,0,.509*n,0,n*1.052,n*.212,n*.773,n*.092)
   s.box(prize?tire:c,0,.39*n,0,1.034*n,.069*n,.753*n)
   for(const sign of [-1,1]){
     if(med){
       s.box(0xff2c4e,0,.252,.37*sign,.32,.117,.028)
       s.box(0xff2c4e,0,.252,.37*sign,.118,.335,.028)
     }else{
       s.box(iron,0,n*.323,.389*n*sign,n*.287,.24*n,.061*n)
       s.box(prize?gold:c,0,n*.337,.427*n*sign,n*.172,.128*n,.031*n)
     }
   }
   if(prize)s.box(0xffef7c,0,.571*n,0,.265*n,.094*n,.769*n)
 }
 return s.bake(outer,'matte',false)
}
function supplyView(scene,w){
 const pool={},n=w.items.length+20,probe=new T.Object3D()
 let last
 for(const key of [...Object.keys(colors).filter(c=>c!=='gun'),...Object.keys(guns)]){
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
       const m=pool[goods(v)]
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
// Keep the bright lower edge on the actual slope. Vertices are updated
// from the sampled circle, including when a replay is scrubbed backwards.
function stormWall(scene,w){
 const segments=224,geometry=new T.CylinderGeometry(1,1,1,segments,1,true)
 const pos=geometry.attributes.position
 pos.setUsage(T.DynamicDrawUsage)
 const ring=Array.from({length:segments+1},(_,j)=>[Math.sin(TAU*j/segments),Math.cos(TAU*j/segments)])
 const m=new T.Mesh(geometry,new T.ShaderMaterial({
   transparent:true,side:T.DoubleSide,depthWrite:false,uniforms:{time:{value:0},size:{value:0}},
   vertexShader:'varying vec2 u; void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:`varying vec2 u;
     uniform float time;
     uniform float size;
     void main(){
       float b=u.y;
       float wave=sin(44.*u.x+1.8*time)+sin(94.24*u.x-time);
       float n=6.2831853*size*u.x;
       float sparks=pow(max(0.,cos(n+sin(11.*b+wave-time)*.7)),41.);
       float rim=1.-smoothstep(.019,.029,b+.004*wave);
       float glow=1.-smoothstep(.022,.167,b);
       vec3 color=mix(vec3(.293,.009,.60),vec3(.947,.13,1.),clamp(glow+.61*sparks,0.,1.));
       color=mix(color,vec3(1.,.897,1.),rim);
       float alpha=clamp(.223+rim+.24*glow+sparks*.39+.046*wave,0.,1.)*(1.-smoothstep(.34,1.,b));
       gl_FragColor=vec4(color,alpha);
       #include <colorspace_fragment>
     }`
 }))
 m.frustumCulled=false
 scene.add(m)
 let x,y,r
 return (t,z,overview)=>{
   m.visible=z.r>0&&!overview
   if(!m.visible)return
   if(x!==z.x||y!==z.z||r!==z.r){
     x=z.x;y=z.z;r=z.r
     for(let j=0;j<=segments;j++){
       const a=x+ring[j][0]*r,b=y+ring[j][1]*r,h=w.terrain.at(a,b)
       pos.setXYZ(j,a,h+27,b)
       pos.setXYZ(j+segments+1,a,h-.334,b)
     }
     pos.needsUpdate=true
   }
   m.material.uniforms.time.value=t
   m.material.uniforms.size.value=Math.max(9,Math.ceil(z.r*.86))
 }
}
export function wilderness(scene,w){
 const bio=biomes[w.map],r=rng(w.seed+116)
 const water=scenery(scene,w,bio,r),wall=stormWall(scene,w),supplies=supplyView(scene,w)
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
       v.addColorStop(0,'#8914aa04');v.addColorStop(1,'#9024cb9d')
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
       fill(g,q.x-len/2,q.y-13,len,19,6,'#1a0a32e3')
       text(g,title,q.x,q.y+1,near?'#ffda28':css(category(u)),11)
       circ(g,q.x,q.y+11,3.45,css(category(u)),'#2b163c')
       prev.push(q)
     }
     g.restore()
   }
 }
}
