import * as T from '/vendor/three.module.min.js'
import {Sculpt,group} from './mesh.js'
import {clamp,rng,TAU} from './core.js'
export {T,Sculpt,group}
export const dark=0x31204b,steel=0x7973a4,shade=0x534579,light=0xfff8df,gold=0xffd407,amber=0xff941b,
 glass=0x292855,cyan=0x66f7ff,tire=0x22153f
export const tint=side=>side==='blue'?[0x2375fb,0x2546bf,0x87edff]:[0xfc4855,0xbe253e,0xffc37a]
export function poly(s,x,y,z,w,h,d,c,trim=.18,top=.88,offset=0){
 const layer=(a,b,v,o)=>{
   const m=Math.min(a,b)*trim
   return [[-a+m,-b],[a-m,-b],[a,-b+m],[a,b-m],[a-m,b],[-a+m,b],[-a,b-m],[-a,-b+m]].map(([u,r])=>[x+u,v,z+r+o])
 }
 const p=layer(w/2,d/2,y-h/2,0),q=layer(w/2*top,d/2*top,y+h/2,offset)
 for(let i=0;i<8;i++){
   const j=(i+1)%8
   s.tri(c,p[i],q[i],q[j]).tri(c,p[i],q[j],p[j])
   if(i>0&&i<7)s.tri(c,q[0],q[j],q[i]).tri(c,p[0],p[i],p[j])
 }
}
export function crate(s,x,y,z,n=1,color=0xf48e32){
 s.round(color,x,y+.47*n,z,n,.94*n,n,n*.11)
 for(const k of [-.36,.36])s.box(shade,x+k*n,y+.47*n,z,.073*n,n,1.028*n)
 s.box(0xead7aa,x,y+.65*n,z+.51*n,.37*n,.19*n,.01*n)
}
export function pine(s,x,y,z,h,colors,rand){
 const a=rand()
 s.cyl(0x725440,x,y+h*.19,z,h*.039,h*.068,h*.4,6)
 for(let j=0;j<3;j++){
  const r=h*(.238-j*.038)*(.85+a*.22)
  s.cyl(colors[(j+(a*2|0))%3],x,y+h*(.45+j*.18),z,.012,r,h*(.48-j*.04),6,[0,rand()*.9,0])
 }
}
export function clouds(s,seed,center,radius,high){
 const r=rng(seed)
 for(let i=0;i<16;i++){
   const a=r()*TAU,d=radius*(.83+r()*.22),x=center.x+Math.cos(a)*d,z=center.z+Math.sin(a)*d
   const y=high*(.36+r()*.86),n=.76+r()*.49
   for(const [dx,dy,w,h] of [[0,0,11,1.6],[-5,.9,4.8,2.2],[.4,1.6,5.5,3.9],[6,.66,4.3,2.2]]){
     s.orb(0xfff8e9,x-Math.sin(a)*dx*n,y+dy*n,z+Math.cos(a)*dx*n,w*n,h*n,h*n,[0,-a+Math.PI/2,0])
   }
 }
}
export function fill(g,x,y,w,h,r,color,stroke){
 g.beginPath();g.roundRect(x,y,w,h,r)
 if(color){g.fillStyle=color;g.fill()}
 if(stroke){g.strokeStyle=stroke;g.stroke()}
}
export function text(g,value,x,y,color,size=12,align='center',weight=650){
 g.textAlign=align;g.font=Math.max(700,weight)+' '+size+'px "Avenir Next",-apple-system, "PingFang SC", "Microsoft YaHei", sans-serif'
 g.fillStyle=color;g.fillText(value,x,y)
}
export function stamp(scene,value,opts={}){
 const {w=256,h=96,color='#ecfcff',bg='#152e49',size=52}=opts
 const canvas=document.createElement('canvas')
 canvas.width=w;canvas.height=h
 const ctx=canvas.getContext('2d')
 if(bg){ctx.fillStyle=bg;ctx.fillRect(0,0,w,h)}
 ctx.font='900 '+size+'px "Avenir Next", system-ui, sans-serif';ctx.fillStyle=color;ctx.textAlign='center';ctx.textBaseline='middle'
 ctx.fillText(value,w/2,h*.53,w-8)
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 const mesh=new T.Mesh(new T.PlaneGeometry(w/h,1),new T.MeshBasicMaterial({map,transparent:!bg,depthWrite:true,side:T.DoubleSide,alphaTest:.15}))
 mesh.castShadow=false;scene.add(mesh)
 return mesh
}
export function sky(scene,color=0x579fcf,horizon=0xffedcc){
 const dome=new T.Mesh(new T.SphereGeometry(420,32,12),new T.ShaderMaterial({
   uniforms:{sky:{value:new T.Color(color)},horizon:{value:new T.Color(horizon)}},
   vertexShader:'varying vec3 n;void main(){n=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:'varying vec3 n;uniform vec3 sky;uniform vec3 horizon;void main(){vec3 v=normalize(n);float d=max(dot(v,normalize(vec3(-.58,.32,-.7))),0.);vec3 c=mix(horizon,sky,smoothstep(-.1,.62,v.y));c+=vec3(1.,.85,.48)*(.25*pow(d,18.)+.6*pow(d,95.)+smoothstep(.9987,.9991,d));gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}',
   depthWrite:false,side:T.BackSide
 }))
 dome.renderOrder=-10
 scene.add(dome);return dome
}
export function renderKit(el,opts={}){
 const canvas=document.createElement('canvas'),hud=document.createElement('canvas')
 canvas.className='fWorld';hud.className='fHud'
 el.replaceChildren(canvas,hud)
 const attrs={antialias:true,alpha:false,powerPreference:'high-performance',preserveDrawingBuffer:false}
 const context=canvas.getContext('webgl2',attrs)
 if(!context){
   const error=new Error('练习需要 WebGL 2。请在浏览器开启硬件加速。评测和战术回放仍可使用。')
   error.code='NO_WEBGL'
   throw error
 }
 const renderer=new T.WebGLRenderer({canvas,context,...attrs})
 renderer.setPixelRatio(1)
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
 renderer.shadowMap.autoUpdate=false
 const scene=new T.Scene()
 scene.background=new T.Color(0x98c9df)
 const {x=0,z=0,width=45,shadow=1536}=opts
 const light=new T.DirectionalLight(0xffedd3,2.36)
 light.position.set(x-32,58,z+20);light.target.position.set(x,0,z);light.castShadow=true
 const sc=light.shadow.camera
 Object.assign(sc,{left:-width,right:width,top:width,bottom:-width,near:1,far:180})
 sc.updateProjectionMatrix()
 light.shadow.mapSize.set(shadow,shadow)
 light.shadow.bias=-.00017;light.shadow.normalBias=.043
 light.shadow.radius=1.7
 scene.add(light,light.target,new T.HemisphereLight(0xe0f4ff,0xa7b3cb,1.61))
 const ctx=hud.getContext('2d'),p=new T.Vector3(),mats=new Map()
 const kit={canvas,hud,renderer,scene,ctx,light,el,w:1,h:1,dpr:1,detail:1,lastShadow:-1,offset:0,count:0,
  unchangedSize(){return el.clientWidth===kit.w&&el.clientHeight===kit.h},
  resize(){
    const w=el.clientWidth||1,h=el.clientHeight||1
    const dpr=Math.min(window.devicePixelRatio||1,1.65,Math.sqrt(2380000/(w*h)))
    const ratio=dpr*kit.detail
    if(w===kit.w&&h===kit.h&&ratio===kit.ratio)return false
    Object.assign(kit,{w,h,ratio,dpr})
    renderer.setSize(Math.max(1,w*ratio|0),Math.max(1,h*ratio|0),false)
    hud.width=w*dpr|0;hud.height=h*dpr|0
    ctx.setTransform(dpr,0,0,dpr,0,0)
    return true
  },
  begin(){
    const changed=kit.resize()
    ctx.clearRect(0,0,kit.w,kit.h)
    return changed
  },
  shadow(t,force=false){
    if(force||t<kit.lastShadow||t-kit.lastShadow>.095){renderer.shadowMap.needsUpdate=true;kit.lastShadow=t}
  },
  screen(x,y,z,cam){
    p.set(x,y,z).project(cam)
    return {x:(p.x*.5+.5)*kit.w,y:(.5-p.y*.5)*kit.h,inside:p.z<1&&p.z>-1&&Math.abs(p.x)<1.1&&Math.abs(p.y)<1.1}
  },
  dispose(){
    const resources=new Set()
    scene.traverse(obj=>{
      if(obj.geometry)resources.add(obj.geometry)
      if(obj.material)for(const mat of [].concat(obj.material)){resources.add(mat);if(mat.map)resources.add(mat.map)}
    })
    for(const item of resources)item.dispose()
    light.shadow.dispose();renderer.dispose()
    renderer.forceContextLoss();canvas.remove();hud.remove()
  }
 }
 kit.resize();return kit
}
export const line=(g,x1,y1,x2,y2,c,w=1)=>{
 g.beginPath();g.moveTo(x1,y1);g.lineTo(x2,y2);g.lineWidth=w;g.strokeStyle=c;g.stroke()
}
export const circ=(g,x,y,r,c,stroke)=>{
 g.beginPath();g.arc(x,y,Math.max(0,r),0,TAU)
 if(c){g.fillStyle=c;g.fill()}
 if(stroke){g.strokeStyle=stroke;g.stroke()}
}
export function trail(ctx,x,y,r,c){
 const a=ctx.createRadialGradient(x,y,0,x,y,r)
 a.addColorStop(0,c+'ff');a.addColorStop(.35,c+'9a');a.addColorStop(1,c+'00')
 circ(ctx,x,y,r,a)
}

// These effects are reconstructed at the event time. They never keep a
// particle system alive across a seek, pause or change of viewpoint.
export const plum='#1a0a32',butter='#ffdc27',paper='#fffcf2',lime='#36f52b'
export const flare=side=>side==='blue'?'#0decff':'#ff278c'
export function spark(g,x,y,r,ang,color,arms=6){
 g.save()
 g.translate(x,y);g.rotate(ang)
 for(const [fill,scale] of [[color,1],[paper,.57]]){
   g.beginPath()
   for(let i=0;i<arms*2;i++){
     const a=Math.PI*i/arms,l=(i%2?.35:1-i%3*.12)*scale*r
     g.lineTo(Math.cos(a)*l,Math.sin(a)*l)
   }
   g.closePath();g.fillStyle=fill;g.fill()
 }
 g.restore()
}
export function meter(g,x,y,w,h,value,tone,edge=2){
 fill(g,x-edge,y-edge,w+2*edge,h+2*edge,(h+edge)/2,plum)
 fill(g,x,y,w,h,h/2,'#4c3066')
 const length=clamp(value,0,1)*w
 if(length>0){
   fill(g,x,y,length,h,h/2,tone)
   if(length>3&&h>=5)fill(g,x+1,y+.5,length-2,h*.34,h*.17,'#ffffff57')
 }
}
