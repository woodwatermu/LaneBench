import {T,Sculpt,group} from './gfx.js'
import {runner} from './runners.js'
import {blaster as gunParts,hands as arms,coats,span} from './blaster.js'
import {guns} from './weapons.js'
import {clamp,mix,TAU} from './core.js'
const team=i=>coats[i]
const pi=Math.PI
export function viewmodel(){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(62,16/9,.024,5)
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
     gunParts(s,k,team(p.slot),true);arms(s,k,team(p.slot))
     models.set(n,s.bake(node,'lit',false,.0032))
   }
   if(showing)showing.visible=false
   showing=models.get(n);showing.visible=true
   const gunTime=t-p.fire,throwTime=t-p.throwAt
   const reload=p.loading?Math.sin(pi*clamp(p.loading/g.reload,0,1)):0
   const throwing=throwTime<.59?Math.sin(pi*clamp(throwTime/.59,0,1)):0
   const fast=p.moving&&p.sprint?1:0,step=Math.sin(p.stride*2.7),bob=p.moving?.014:.004
   const kick=gunTime<0?0:Math.exp(-Math.min(6,gunTime*24))*Math.min(1,.44+g.kick*9)
   const sway=(p.moving?bob*step:Math.sin(t*2)*.003)*(1-zoom*.84)
   const short=span(k)<.36,ret=short?.111:k==='prism'||g.scope?.183:.171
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
export function operator(scene,i){
 const root=group(scene),color=team(i)
 const {hips,torso,head,legs,shoulders}=runner(root,i)
 const cache=new Map(),gun=group(shoulders,-.126,-.024,.327)
 gun.rotation.y=pi
 const shine=new Sculpt().orb(0xffda63,0,0,0,.15,.15,.226,[],0).bake(gun,'glow',false)
 let lastGun
 return {root,update(p,t){
   if(!cache.has(p.gun)){
     const w=new Sculpt();gunParts(w,p.gun,color);cache.set(p.gun,w.bake(gun,'lit',true,.008))
   }
   if(lastGun)lastGun.visible=false
   lastGun=cache.get(p.gun);lastGun.visible=true
   const fall=p.hp?0:clamp((t-p.down)*2.35,0,1)
   const low=p.crouch?.51:0,stride=p.moving?Math.sin(p.stride*2.7)*.59:0
   root.position.set(p.x,p.y,p.z);root.rotation.y=p.yaw
   hips.position.y=.75-low-fall*(.585-low)+.033*Math.abs(stride)
   hips.rotation.x=-1.51*fall
   torso.rotation.x=low*.76+(p.sprint?.18:.046)-p.pitch*.17
   head.rotation.x=-p.pitch*.65-torso.rotation.x*.65
   head.rotation.z=.045*stride
   legs[0].rotation.x=stride-low*.96;legs[1].rotation.x=-stride+low
   legs[0].scale.y=legs[1].scale.y=1-low/.75
   shoulders.rotation.x=-p.pitch*.8+(p.loading?.51:0)+(p.sprint?.29:-.066)-low*.67
   shine.position.set(0,.04,-span(p.gun)-.124);shine.visible=t-p.fire>=0&&t-p.fire<.073
 }}
}
