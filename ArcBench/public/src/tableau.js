import * as T from '/vendor/three.module.min.js'
import {Sculpt,group,flare} from '/src/sculpt.js'
import {terrain3d,materials} from './strata.js'
import {vehicle} from './riders.js'
import {random} from './engine.js'
import {sky} from './scenery.js'
const PI=Math.PI, pitch=.238
const disposeMesh=g=>g?.traverse(n=>{if(n.isMesh)n.geometry.dispose()})
function distanceScene(map,seed){
  const root=new T.Group(),s=new Sculpt(),rng=random(seed+7012)
  root.scale.set(.68,.63,.7);root.position.set(180,-323,-123)
  const stone=0x70668e,warm=0x977889,dark=0x384879
  const mills=[]
  for(let i=0;i<18;i++){
    const x=-575+155*i+Math.floor(68*rng()),y=-595-rng()*220,z=-620-rng()*340
    const h=198+rng()*175
    s.orb(dark,x,y,z,174,h,137,[0,x,0],0)
    s.orb(0x77a987,x,y+.85*h,z,124,48,114,[0,0,.07],0)
    if(map==='bastion'||i%2){
      const col=i%3?stone:warm
      const cy=y+.77*h+60,rt=28+29*rng()
      s.cyl(col,x,cy,z,rt,rt*1.22,130,9)
      s.cyl(warm,x,cy+64,z,rt*1.26,rt,22,9)
      s.cyl(dark,x,cy+114,z,1,rt*1.42,93,9)
      for(let j=0;j<5;j++)s.box(j%3===0?0xfdd89d:0x394765,x+Math.sin(j*.57-1.14)*rt,cy+30,z+Math.cos(j*.57-1.14)*rt,8,32,8)
      s.cyl(warm,x,cy+165,z,2,2,58,6)
      s.tri(0xcc4747,[x,cy+193,z],[x,cy+168,z],[x+48,cy+182,z])
      if(map==='ridge'||map==='harbor'&&i%3===0){
        const b=group(root,x,cy+38,z+rt+1),w=new Sculpt()
        for(let j=0;j<4;j++){
          const th=PI/2*j
          w.box(dark,43*Math.cos(th),43*Math.sin(th),0,86,6,6,[0,0,th])
          w.box(warm,57*Math.cos(th),57*Math.sin(th),3,62,20,4,[0,0,th])
        }
        w.orb(dark,0,0,6,10);w.bake(b,'matte',false);mills.push(b)
      }
    }
  }
  if(map==='bastion'||map==='rift'){
    const z=-778
    for(let i=-5;i<14;i++){
      const x=i*153,y=-538+Math.sin(i*.24)*19
      s.box(stone,x,y,z,157,20,80);s.box(warm,x,y+11,z,157,5,88)
      s.cyl(dark,x-76,y-122,z,23,39,245,8)
      for(const d of [-1,1])s.beam(stone,[x+76*d,y-63,z+5],[x+16*d,y-3,z+5],20,10,6)
    }
  }
  const far=s.bake(root,'matte',false)
  far.material=far.material.clone();far.material.transparent=true;far.material.opacity=.60;far.material.side=T.FrontSide
  return {root,mills}
}
function cache(parent){
 const g=group(parent),s=new Sculpt()
 s.box(0x125364,0,1,0,29,24,22);s.box(0x0ead82,0,1,3,27,22,19)
 s.box(0x77ffd0,0,10,2,30,5,25);s.box(0x008269,0,14,2,14,5,6)
 for(const d of [-1,1])s.box(0xffde75,d*12,0,12,2,22,2)
 s.cyl(0x036760,0,1,13,10,10,2,12,[PI/2,0,0])
 s.box(0xeafff7,0,1,15,14,4.1,2);s.box(0xeafff7,0,1,15,4.1,14,2)
 s.orb(0xffd044,0,26,0,4.5,6,4.5,[0,0,0],0)
 s.bake(g,'matte')
 flare(g,0x46ffc4,0,0,5,75,.41)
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
   renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
   const scene=this.scene=new T.Scene()
   this.camera=new T.OrthographicCamera(-640,640,320,-320,.1,4800)
   this.camera.position.set(0,2000*Math.sin(pitch),2000*Math.cos(pitch))
   this.camera.lookAt(0,0,0)
   // The firing plane z=0 always projects 1:1 to the referee's XY coordinates.
   this.world=group(scene)
   this.world.scale.y=1/Math.cos(pitch)
   const sun=new T.DirectionalLight(0xffead0,2.18)
   sun.position.set(206,645,496);sun.target.position.set(645,-320,0)
   sun.castShadow=true
   sun.shadow.mapSize.set(2048,1024)
   Object.assign(sun.shadow.camera,{left:-800,right:800,top:428,bottom:-428,near:1,far:2400})
   sun.shadow.bias=-.00056;sun.shadow.normalBias=.89
   sun.shadow.camera.updateProjectionMatrix()
   const rim=new T.DirectionalLight(0xffddb6,1.72);rim.position.set(298,426,-531)
   scene.add(new T.HemisphereLight(0xfff6fb,0x8e9aba,1.8),sun,sun.target,rim)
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
   if(this.distant){this.distant.root.removeFromParent();this.distant.root.children.at(-1).material.dispose();disposeMesh(this.distant.root)}
   this.distant=distanceScene(s.map,s.seed)
   this.world.add(this.distant.root)
   this.scene.fog=new T.Fog(s.map==='bastion'?0xe5a6aa:0xffe3bf,2150,3150)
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
       g.rotation.y=.24*Math.sin(t*2+c.x)
     }
   }
   for(const [i,g] of this.distant.mills.entries())g.rotation.z=t*.65+i
 }
 present(){this.renderer.render(this.scene,this.camera)}
 dispose(){
   disposeMesh(this.scene)
   for(const item of this.cache.values())disposeMesh(item)
   this.distant?.root.children.at(-1).material.dispose()
   this.materials.wall.map.dispose()
   this.materials.wall.dispose();this.materials.rim.dispose()
   this.renderer.dispose();this.canvas.remove();this.sky.remove()
 }
}
