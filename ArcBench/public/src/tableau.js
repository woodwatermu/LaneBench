import * as T from '/vendor/three.module.min.js'
import {Sculpt,group,ivory,gold} from '/src/sculpt.js'
import {terrain3d,materials} from './strata.js'
import {vehicle} from './riders.js'
import {sky} from './scenery.js'
const pitch=.238
const disposeMesh=g=>g?.traverse(n=>{if(n.isMesh)n.geometry.dispose()})
function cache(parent){
  const g=group(parent),s=new Sculpt()
  s.round(gold,0,16,0,23,10,12,3.51)
  s.round(ivory,0,0,0,42,30,22,5.83)
  s.round(0xffcc7e,0,-11.432,.12,42.21,6.244,22,2.947)
  s.bake(g,undefined,1.897)
  new Sculpt().box(0xea3948,0,1,11.66,19,7.13,1.96)
    .box(0xea3948,0,1,11.73,7.11,19,1.96).bake(g,'flat')
  return g
}

export class Tableau{
 constructor(front,art){
   this.front=front;this.art=art
   const canvas=document.createElement('canvas')
   this.sky=document.createElement('canvas')
   for(const node of [this.sky,canvas]){
     node.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;display:block'
     node.setAttribute('aria-hidden','true')
   }
   const opts={alpha:true,antialias:true,powerPreference:'high-performance'}
   const context=canvas.getContext('webgl2',opts)
   if(!context)throw Error('WebGL 2 不可用')
   const renderer=this.renderer=new T.WebGLRenderer({canvas,context,...opts})
   renderer.setClearColor(0,0)
   const scene=this.scene=new T.Scene()
   this.camera=new T.OrthographicCamera(-640,640,320,-320,.1,4800)
   this.camera.position.set(0,2000*Math.sin(pitch),2000*Math.cos(pitch))
   this.camera.lookAt(0,0,0)
   // The firing plane z=0 always projects 1:1 to the referee's XY coordinates.
   this.world=group(scene)
   this.world.scale.y=1/Math.cos(pitch)
   this.riders={blue:vehicle(this.world,'blue'),red:vehicle(this.world,'red')}
   this.boxes=[cache(this.world),cache(this.world),cache(this.world)]
   this.cache=new Map()
   this.materials=materials()
   this.sc=this.sky.getContext('2d')
   this.canvas=canvas;canvas.className='arc-depth'
   front.before(this.sky,canvas)
   front.dataset.renderer='webgl2'
   canvas.addEventListener('webglcontextlost',e=>{
     e.preventDefault();this.lost=true;canvas.hidden=true;front.dataset.renderer='2d'
   })
   canvas.addEventListener('webglcontextrestored',()=>{
     this.lost=false;canvas.hidden=false;front.dataset.renderer='webgl2'
   })
 }
 reset(s){
   for(const obj of this.cache.values()){obj.removeFromParent();disposeMesh(obj)}
   this.cache.clear();this.active=null;this.original=s
   this.skyAt=-Infinity
 }
 mount(land){
   const key=land.ground
   if(this.cache.has(key))return this.cache.get(key)
   if(this.cache.size>=4){
     const old=[...this.cache.keys()].find(k=>this.cache.get(k)!==this.active)
     disposeMesh(this.cache.get(old));this.cache.delete(old)
   }
   const obj=terrain3d(land,this.original,this.materials)
   this.cache.set(key,obj)
   return obj
 }
 begin(field,land,t,ignore){
   const {w,h,scale,offX,offY}=field,d=Math.min(1.7,devicePixelRatio||1)
   const width=Math.round(w*d),height=Math.round(h*d)
   if(width!==this.canvas.width||height!==this.canvas.height){
     this.renderer.setSize(width,height,false)
     this.sky.width=width;this.sky.height=height;this.sc.setTransform(d,0,0,d,0,0)
     this.skyAt=-Infinity
   }
   if(t<this.skyAt||t-this.skyAt>1/22){
     sky(this.sc,this.art,w,h,t,land);this.skyAt=t
   }
   const obj=this.mount(land)
   if(this.active!==obj){this.active?.removeFromParent();this.active=obj;this.world.add(obj)}
   Object.assign(this.camera,{left:-offX/scale,right:(w-offX)/scale,top:offY/scale,bottom:(offY-h)/scale})
   this.camera.updateProjectionMatrix()
   for(const [i,g] of this.boxes.entries()){
     const c=land.caches?.[i]
     g.visible=!!(c&&!c.used&&c.id!==ignore)
     if(g.visible){
       g.position.set(c.x,-c.y+24+3.4*Math.cos(t*3.5+c.x),3)
       g.rotation.y=.163*Math.sin(t*2+c.x)
     }
   }
 }
 present(){this.renderer.render(this.scene,this.camera)}
 dispose(){
   disposeMesh(this.scene)
   for(const item of this.cache.values())disposeMesh(item)
   this.materials.wall.dispose();this.materials.rim.dispose()
   this.renderer.dispose();this.canvas.remove();this.sky.remove()
 }
}
