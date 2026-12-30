import {T,Sculpt,group,poly,dark,steel,shade,light,gold,amber,glass,cyan,tire} from './gfx.js'
import {guns} from './weapons.js'
import {clamp,mix,palette,TAU} from './core.js'
const pi=Math.PI,lens=0x46c1f1,black=0x121b29,silver=0xadbdc5
const team=i=>parseInt(palette[i].slice(1),16)
const glove=0x293447
const gunColor=(g)=>g.color
const span=k=>k==='ember'?.238:k==='judge'?.287:guns[k].scope?.98:guns[k].pellets>1?.766:k==='mist'||k==='fox'?.48:k==='anchor'?.85:.719
function gunParts(s,k){
 const g=guns[k],c=gunColor(g),pistol=k==='ember'||k==='judge',smg=k==='mist'||k==='fox',heavy=k==='anchor',scatter=g.pellets>1
 const length=span(k),drum=heavy||k==='bore',end=length-(g.scope?.32:scatter?.29:pistol?.04:.146)
 const barrel=(color,z,r,h,y=.04,t=r)=>s.cyl(color,0,y,-z,t,r,h,10,[pi/2,0,0])
 // Receiver, trigger guard and rear stock.
 s.box(tire,0,-.081,.017,.069,.178,.087,[-.27,0,0])
 s.box(c,0,-.139,.033,.071,.025,.091,[-.27,0,0])
 s.box(steel,0,-.051,-.08,.022,.026,.117)
 s.box(black,0,-.024,-.137,.02,.06,.024)
 if(pistol){
   s.box(shade,0,.012,-.065,.078,.08,.234)
   poly(s,0,.068,.04-length/2,.086,.071,length+.09,c,.15,.79)
   s.box(black,0,.07,.069,.083,.071,.041)
   for(const x of [-1,1]){
     for(let j=0;j<6;j++)s.box(tire,.04*x,.053,.035-j*.012,.008,.054,.005,[.23,0,0])
     s.box(tire,.029*x,.113,.035,.023,.021,.029)
     s.box(whiteDot,.029*x,.115,.051,.01,.01,.005)
   }
   s.box(black,0,.112,-length+.03,.014,.024,.027)
   s.box(amber,0,.117,-length+.044,.008,.011,.005)
   barrel(tire,length-.01,.029,.05,.069)
   barrel(dark,length-.026,.021,.052,.011)
   s.cyl(black,.047,.023,-.053,.011,.011,.021,6,[0,0,pi/2])
   return
 }
 const stock=smg?.21:.314
 s.box(shade,0,.03,stock*.5,.06,.062,stock)
 s.box(dark,0,.008,stock-.06,.074,.093,.19)
 s.box(c,0,.033,stock-.021,.085,.05,.14)
 s.box(black,0,-.026,stock+.046,.092,.174,.034,[.08,0,0])
 s.box(black,0,.015,-.109,.09,.127,.354)
 poly(s,0,.044,-.087,.105,.114,.327,c,.16,.77)
 s.box(shade,0,-.005,-.093,.105,.065,.327)
 s.box(tire,0,.093,-.116,.071,.026,.356)
 for(let i=0;i<14;i++)s.box(steel,0,.109,.051-i*.025,.066,.009,.016)
 for(const e of [-1,1]){
   s.box(black,e*.051,.042,-.077,.014,.041,.138)
   s.box(steel,e*.056,.036,-.083,.018,.024,.076)
   s.box(c,e*.055,-.009,-.224,.014,.053,.069)
   for(const z of [.028,-.18,-.236])s.cyl(dark,e*.054,.018,z,.009,.009,.01,6,[0,0,pi/2])
 }
 s.box(black,-.071,.04,-.048,.035,.02,.025)
 s.box(shade,-.092,.04,-.048,.024,.036,.045)
 s.box(black,0,.039,-(end+.202)*.5,smg?.077:.091,heavy?.159:.103,end-.19)
 s.box(c,0,.07,-(end+.2)*.5,.095,.057,end-.198)
 barrel(shade,(length+end)*.5,.026,length-end+.047)
 barrel(silver,end+.021,.03,.026)
 barrel(black,length-.043,g.scope?.045:.038,.111)
 barrel(c,length-.047,.039,.015)
 barrel(black,length+.009,.026,.009)
 if(scatter)barrel(steel,(length+.19)*.5,.019,length-.21,-.003)
 if(heavy||g.scope)for(const j of [-1,1])s.beam(dark,[0,.008,-end+.015],[j*.092,-.048,-end+.238],.016)
 for(let z=.247;z<end-.01;z+=.034){
   s.box(steel,0,.098,-z,.064,.016,.018)
   for(const m of [-1,1])s.box(tire,m*.048,.065,-z,.009,.027,.021,[.32,0,0])
 }
 if(g.scope||k==='prism'){
   s.box(shade,0,.13,-.059,.061,.052,.202)
   barrel(black,.044,.049,.325,.186)
   for(const z of [-.128,.199]){
     barrel(shade,z,.066,.073,.186)
     barrel(c,z,.068,.012,.186)
   }
   barrel(glass,-.163,.056,.007,.186)
   barrel(lens,-.165,.045,.006,.186)
   s.cyl(shade,0,.239,-.043,.029,.03,.046)
   s.cyl(steel,.049,.189,-.043,.022,.022,.055,9,[0,0,pi/2])
 }else{
   s.box(tire,0,.122,-.068,.096,.031,.108)
   for(const m of [-1,1]){
     s.box(black,.042*m,.158,-.078,.012,.068,.057,[0,0,.12*m])
     s.box(c,.045*m,.139,-.042,.011,.018,.02)
   }
   s.box(shade,0,.191,-.078,.079,.014,.057)
 }
 if(drum){
   s.cyl(shade,0,-.117,-.195,.102,.102,.174,12,[0,0,pi/2])
   s.cyl(black,0,-.117,-.195,.085,.085,.186,12,[0,0,pi/2])
   s.cyl(c,0,-.117,-.195,.054,.054,.19,8,[0,0,pi/2])
 }else if(!scatter){
   const len=smg?.22:g.scope?.122:.18
   s.box(tire,0,-.033-len*.5,-.192,.072,len+.033,.107,[.17,0,0])
   s.box(shade,0,-.028-len*.5,-.192,.075,len-.008,.061,[.17,0,0])
   s.box(c,0,-.032-len,-.205,.079,.023,.11,[.17,0,0])
 }
 for(const i of [-1,1])s.box(black,.03*i,.116,-end+.023,.014,.044,.021)
}
const whiteDot=0xd6f4d3
function sleeve(s,start,hand,c){
 const mid=start.map((n,i)=>mix(n,hand[i],.68))
 const wrist=start.map((n,i)=>mix(n,hand[i],.84))
 s.beam(0x32465d,start,mid,.105,.073,8)
 s.beam(black,mid,wrist,.086,.073,8)
 s.beam(glove,wrist,hand,.071,.052,9)
 s.beam(c,mid,start.map((n,i)=>mix(n,hand[i],.725)),.087,.084,8)
}
function arms(s,k,c){
 const short=span(k)<.36
 const x=short?-.054:-.06,y=short?-.106:-.034,z=short?-.023:-Math.min(.42,span(k)*.57)
 sleeve(s,[.28,-.355,.15],[.055,-.093,.038],c)
 s.orb(glove,.041,-.084,.039,.069,.084,.073,[-.34,0,.14])
 s.orb(steel,.068,-.043,-.06,.021,.019,.059,[-.04,.3,0])
 sleeve(s,[-.348,-.332,.071],[x-.028,y-.026,z+.042],c)
 s.orb(glove,x,y,z,.074,.069,.084,[-.2,.24,.42])
 for(let j=0;j<4;j++){
   const v=z-.072+j*.041
   s.orb(j%2?glove:shade,x+.055,y-.019,v,.071-j*.003,.031,.024,[0,.18,.12],0)
   s.orb(glove,x+.109,y+.003,v-.004,.022,.036,.019,[0,0,-.46],0)
 }
 s.orb(0x495b73,x-.007,y+.053,z+.014,.038,.037,.094,[.117,.23,0])
 s.box(0x102333,x-.089,y-.012,z+.073,.092,.039,.118,[.18,.25,1.12])
 s.box(c,x-.107,y-.003,z+.073,.051,.043,.079,[.18,.25,1.12])
}
export function viewmodel(){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(62,16/9,.024,5)
 const fill=new T.HemisphereLight(0xf2fbff,0x94a2bb,1.64)
 const key=new T.DirectionalLight(0xfff1da,2.82)
 key.position.set(-2.7,5.6,3.6)
 scene.add(fill,key)
 const node=group(scene),models=new Map()
 const burst=new Sculpt()
 burst.orb(0xfff9c1,0,0,0,.082,.08,.13,[0,0,0],0)
 for(let i=0;i<6;i++){
   const a=TAU*i/6
   burst.beam(i%2?0xff9a26:0xfbea7e,[0,0,-.03],[.15*Math.cos(a),.18*Math.sin(a),-.08],.044,.002,5)
 }
 const muzzle=burst.bake(node,'glow',false)
 const muzzlePoint=new T.Vector3()
 let showing
 function update(p,t,aspect,zoom){
   const k=p.gun,g=guns[k],n=k+'_'+p.slot
   if(!models.has(n)){
     const s=new Sculpt()
     gunParts(s,k);arms(s,k,team(p.slot))
     models.set(n,s.bake(node,'lit',false))
   }
   if(showing)showing.visible=false
   showing=models.get(n);showing.visible=true
   const gunTime=t-p.fire,throwTime=t-p.throwAt
   const reload=p.loading?Math.sin(pi*clamp(p.loading/g.reload,0,1)):0
   const throwing=throwTime<.59?Math.sin(pi*clamp(throwTime/.59,0,1)):0
   const fast=p.moving&&p.sprint?1:0,step=Math.sin(p.stride*2.7),bob=p.moving?.014:.004
   const kick=gunTime<0?0:Math.exp(-Math.min(6,gunTime*24))*Math.min(1,.44+g.kick*9)
   const sway=(p.moving?bob*step:Math.sin(t*2)*.003)*(1-zoom*.84)
   const short=span(k)<.36,ret=short?.111:k==='prism'||g.scope?.183:.159
   const lower=p.hp?0:clamp((t-p.down)*3,0,1)
   node.position.set(mix(short?.143:.217,0,zoom)+sway-reload*.057,
     mix(-.19, -ret,zoom)+Math.cos(t*2.3)*.002-bob*Math.abs(step)*(1-zoom)-reload*.069-throwing*.21+kick*.019-fast*.027-lower*.86,
     mix(short?-.508:-.426,short?-.683:-.57,zoom)+kick*.081+reload*.061)
   node.rotation.set(.06*(1-zoom)+kick*.13+reload*.28-fast*.12-throwing*.51,
     .079*(1-zoom)+fast*.43+reload*.27+step*bob,-.039*(1-zoom)+sway*1.24+reload*1.04+throwing*.52-fast*.21)
   muzzle.visible=gunTime>=-.006&&gunTime<.072
   muzzle.position.set(0,short?.065:.045,-span(k)-.117)
   muzzle.scale.setScalar((1-clamp(gunTime/.073,0,1))*(g.scope||g.pellets>1?1.6:1))
   muzzle.rotation.z=t*95
   camera.aspect=aspect;camera.updateProjectionMatrix()
   node.updateMatrixWorld(true)
   muzzle.getWorldPosition(muzzlePoint).project(camera)
   return {x:muzzlePoint.x*.5+.5,y:.5-muzzlePoint.y*.5,flash:muzzle.visible}
 }
 return {scene,camera,update,dispose(){scene.traverse(o=>o.geometry?.dispose())}}
}
function lowerLimb(s,t,c){
 s.beam(shade,[0,0,0],[0,-.36,.044],.143,.113,8)
 s.beam(black,[0,-.32,.044],[0,-.69,0],.118,.089,8)
 s.box(dark,0,-.735,.05,.224,.144,.36)
 s.box(black,0,-.792,.047,.231,.049,.384)
 s.orb(0x506375,0,-.357,.122,.102,.128,.071,[],0)
 s.box(c,t*.115,-.189,0,.061,.156,.191)
}
export function operator(scene,i){
 const root=group(scene),hips=group(root,0,.817,0),torso=group(hips),shoulders=group(torso,0,.567,0)
 const s=new Sculpt(),color=team(i)
 poly(s,0,.267,0,.584,.588,.371,dark,.25,1.21)
 poly(s,0,.379,.094,.57,.38,.34,color,.21,.94)
 s.box(black,0,.021,0,.602,.118,.451)
 s.box(steel,0,.02,.23,.11,.096,.021)
 for(let j=-1;j<=1;j++){
   s.box(0x263e52,j*.16,.231,.244,.143,.192,.084)
   s.box(steel,j*.16,.298,.289,.111,.033,.015)
 }
 s.box(color,0,.352,-.23,.526,.536,.194)
 s.box(black,0,.339,-.334,.439,.35,.041)
 s.box(color,0,.356,-.36,.33,.063,.029)
 s.beam(silver,[-.228,.25,-.266],[-.228,.845,-.266],.018,.01)
 s.cyl(shade,0,.606,0,.14,.159,.24,8)
 s.orb(black,0,.803,.017,.233,.232,.232)
 s.orb(color,0,.87,-.008,.262,.198,.271)
 s.box(color,0,.884,.184,.432,.082,.199,[-.06,0,0])
 s.orb(glass,0,.8,.171,.228,.112,.133)
 s.orb(0xffbb4c,0,.811,.196,.215,.083,.115)
 s.box(0xffefb9,-.077,.843,.297,.147,.017,.02)
 poly(s,0,.697,.213,.235,.139,.136,shade,.11,.8)
 for(const k of [-1,1]){
   s.box(dark,k*.224,.78,-.018,.076,.199,.177)
   s.box(color,k*.257,.76,-.018,.03,.125,.105)
 }
 s.bake(torso,'matte')
 const legs=[-1,1].map(k=>{
   const l=group(hips,k*.148,0,0),s=new Sculpt()
   lowerLimb(s,k,color);s.bake(l,'matte')
   return l
 })
 const a=new Sculpt()
 for(const e of [-1,1]){
   const elbow=[e*.324,-.235,.208],hand=[-.069,e===-1?-.022:-.069,e===-1?.586:.313]
   a.beam(shade,[.27*e,-.042,0],elbow,.132,.091)
   a.orb(color,.313*e,-.068,.081,.149,.157,.152,[],0)
   a.beam(tire,elbow,hand,.117,.083)
   a.orb(glove,...hand,.09,.092,.093,[],0)
 }
 a.bake(shoulders,'matte')
 const cache=new Map(),gun=group(shoulders,-.071,-.014,.327)
 gun.rotation.y=pi
 const shine=new Sculpt().orb(0xffda63,0,0,0,.15,.15,.226,[],0).bake(gun,'glow',false)
 let lastGun
 return {root,update(p,t){
   if(!cache.has(p.gun)){
     const w=new Sculpt();gunParts(w,p.gun);cache.set(p.gun,w.bake(gun,'matte'))
   }
   if(lastGun)lastGun.visible=false
   lastGun=cache.get(p.gun);lastGun.visible=true
   const fall=p.hp?0:clamp((t-p.down)*2.35,0,1)
   const low=p.crouch?.46:0,stride=p.moving?Math.sin(p.stride*2.7)*.59:0
   root.position.set(p.x,p.y,p.z);root.rotation.y=p.yaw
   hips.position.y=.817-low-fall*(.646-low)+.033*Math.abs(stride)
   hips.rotation.x=-1.51*fall
   torso.rotation.x=low*.83+(p.sprint?.21:.08)-p.pitch*.23
   legs[0].rotation.x=stride-low*.96;legs[1].rotation.x=-stride+low
   legs[0].scale.y=legs[1].scale.y=1-low
   shoulders.rotation.x=-p.pitch*.69+(p.loading?.5:0)+(p.sprint?.31:-.04)
   shine.position.set(0,.04,-span(p.gun)-.124);shine.visible=t-p.fire>=0&&t-p.fire<.073
 }}
}
