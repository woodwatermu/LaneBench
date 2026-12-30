import {T,circ,text,line,fill} from './gfx.js'
import {palette,clamp} from './core.js'
import {guns} from './weapons.js'
const pi=Math.PI
export function partitions(n,w,h){
 const rows=n<4?1:n<7?2:3,table=[]
 for(let i=0;i<rows;i++){
   const cols=Math.floor(n/rows)+(i<n%rows?1:0)
   for(let j=0;j<cols;j++)table.push({x:j*w/cols,y:h*i/rows,w:w/cols,h:h/rows})
 }
 return table
}
// One WebGL context and one set of meshes for all cameras. Avoid creating
// ten scenes, shadow maps and event loops in the ten-seat view.
export function cameras(kit,config,dolls,hand){
 const camera=new T.PerspectiveCamera(70,1,.045,310)
 const {renderer,scene,ctx:g}=kit
 function render(p,box,time){
   const k=kit.ratio
   const left=Math.round(box.x*k),right=Math.round((box.x+box.w)*k)
   const y=Math.round((kit.h-box.y-box.h)*k),end=Math.round((kit.h-box.y)*k)
   renderer.setViewport(left,y,right-left,end-y)
   renderer.setScissor(left,y,right-left,end-y)
   const aspect=box.w/box.h
   camera.aspect=aspect
   camera.fov=69
   if(p.grounded){
     camera.position.set(p.x,p.camY,p.z)
     camera.rotation.set(p.pitch+p.recoil*.48,p.yaw+pi,0,'YXZ')
     if(p.zoom)camera.fov=2*Math.atan(Math.tan(.6)/guns[p.gun].zoom)*180/pi
   }else{
     const dx=Math.sin(p.yaw),dz=Math.cos(p.yaw)
     camera.position.set(p.x-13*dx,p.y+10,p.z-13*dz)
     camera.lookAt(p.x+3*dx,p.y+1.38,p.z+3*dz)
   }
   camera.updateProjectionMatrix()
   const doll=dolls[p.slot].root,prev=doll.visible
   doll.visible=false
   renderer.clear()
   renderer.render(scene,camera)
   doll.visible=prev
   if(p.grounded&&!(guns[p.gun].scope&&p.zoom)){
     hand.update(p,time,aspect,+p.zoom)
     renderer.clearDepth();renderer.render(hand.scene,hand.camera)
   }
 }
 return (actors,t,active,a)=>{
   const {w,h}=kit
   const boxes=partitions(actors.length,w,h)
   const s=clamp(w/1010,.55,1.38)
   renderer.setScissorTest(true)
   for(const p of actors){
     const box=boxes[p.slot],tone=palette[p.slot],x=box.w/2,y=box.h/2
     g.save();g.translate(box.x,box.y)
     g.beginPath();g.rect(0,0,box.w,box.h);g.clip()
     if(p.hp){
       render(p,box,t)
       if(p.grounded){
         if(p.zoom&&guns[p.gun].scope){
           const r=Math.min(x,y)*.94
           g.beginPath();g.rect(0,0,box.w,box.h);g.arc(x,y,r,0,Math.PI*2,true)
           g.fillStyle='#091423fb';g.fill('evenodd')
           line(g,x-r,y,x+r,y,'#041828',1);line(g,x,y-r,x,y+r,'#041828',1)
         }
         circ(g,x,y,2.35*s,'#adfff5','#142c39')
         if(t-p.hit<.28){g.fillStyle='#db152a43';g.fillRect(0,0,box.w,box.h)}
         if(p.flashed>t){g.fillStyle='#fffff9be';g.fillRect(0,0,box.w,box.h)}
       }
     }else{
       g.fillStyle='#132135';g.fillRect(0,0,box.w,box.h)
       text(g,'#'+p.place,x,y+5*s,tone,26*s)
       text(g,'已淘汰',x,y+24*s,'#8da1b8',11*s)
     }
     const gradient=g.createLinearGradient(0,0,0,box.h)
     gradient.addColorStop(0,'#0a1121ed');gradient.addColorStop(.32,'#0a112100')
     gradient.addColorStop(.66,'#0a112100');gradient.addColorStop(1,'#0a1121f1')
     g.fillStyle=gradient;g.fillRect(0,0,box.w,box.h)
     const name=config.players[p.side].slice(0,Math.min(13,Math.floor(box.w/(13*s))-5))
     text(g,String(p.slot+1).padStart(2,'0'),12*s,22*s,tone,13*s,'left',800)
     text(g,name,35*s,22*s,'#f7fbff',13*s,'left')
     text(g,p.kills+' 淘汰',box.w-11*s,22*s,'#fce1b2',11.5*s,'right')
     if(p.hp){
       const known=p.grounded?(p.loading?'换弹':p.heal?'治疗':guns[p.gun].name+'  '+p.ammo):'空降'
       text(g,known,box.w-11*s,box.h-14*s,'#fffcf1',12*s,'right')
       text(g,p.hp+' HP',12*s,box.h-21*s,'#c7ffe3',11*s,'left')
       fill(g,12*s,box.h-16*s,Math.min(box.w*.33,85*s),4*s,1,'#768093')
       fill(g,12*s,box.h-16*s,Math.min(box.w*.33,85*s)*p.hp/100,4*s,1,tone)
     }else text(g,p.damage+' 伤害',x,box.h-13*s,'#97a9bd',12*s)
     g.lineWidth=active===p.slot?4:3
     g.strokeStyle=active===p.slot?tone:'#0a1423'
     g.strokeRect(1,1,box.w-2,box.h-2)
     g.restore()
   }
   renderer.setScissorTest(false)
   renderer.setViewport(0,0,kit.canvas.width,kit.canvas.height)
   return boxes
 }
}
