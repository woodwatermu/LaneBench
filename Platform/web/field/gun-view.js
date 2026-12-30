import {T,Sculpt,renderKit,group,fill,text,circ,line,trail,steel,gold,shade,meter,spark,plum,lime,butter,flare} from './gfx.js'
import {clamp,mix,delta,TAU,dist,palette,rng} from './core.js'
import {guns,tools,scatter} from './weapons.js'
import {eyes} from './range.js'
import {cameras} from './mosaic.js'
import {operator,viewmodel} from './operator.js'
const pi=Math.PI
const ink='#1a0a32ee'
const page='#fffcf2'
const lerpAgent=(p,q,r)=>({...p,x:mix(p.x,q.x,r),z:mix(p.z,q.z,r),y:mix(p.y,q.y,r),camY:mix(eyes(p),eyes(q),r),
 yaw:p.yaw+delta(p.yaw,q.yaw)*r,pitch:mix(p.pitch,q.pitch,r),stride:mix(p.stride,q.stride,r),
 recoil:mix(p.recoil,q.recoil,r),kick:mix(p.kick,q.kick,r)})
function smokeBall(scene){
 const mesh=new T.SphereGeometry(1,9,6)
 const root=group(scene),mat=new T.MeshLambertMaterial({color:0xb7c1c7,flatShading:true})
 const r=rng(945)
 for(let i=0;i<17;i++){
   const b=new T.Mesh(mesh,mat)
   const angle=i*2.4
   b.position.set(Math.cos(angle)*.6,.62*r(),Math.sin(angle)*.6)
   b.scale.setScalar(.48+r()*.11)
   root.add(b)
 }
 return root
}
export function gunView(el,w,config,makeScene,opts={}){
 const size=Math.max(w.w,w.h),cx=w.w/2,cz=w.h/2
 const kit=renderKit(el,{x:cx,z:cz,width:size*.69,shadow:2048}),{scene,ctx:g,renderer}=kit
 const art=makeScene(scene,w),doll={},props=[],mist=[]
 const cam=new T.PerspectiveCamera(68,16/9,.045,560)
 const top=new T.OrthographicCamera(-28,28,16,-16,.1,620)
 const hand=viewmodel(),multiview=cameras(kit,config,doll,hand)
 renderer.autoClear=false
 let previous,focus=-1,zoom=0
 function draw(a,b,f,t,events,slot,mode='pov'){
   const change=kit.begin(),aspect=kit.w/kit.h,overview=mode==='map',camera=overview?top:cam
   const same=a.stage===b.stage&&a.round===b.round
   const actors=a.actors.map((p,i)=>lerpAgent(p,b.actors[i],same?f:0))
   const p=actors[slot],weapon=guns[p.gun],elapsed=previous===undefined?.1:t-previous
   if(focus!==slot||elapsed<0||elapsed>.24)zoom=+p.zoom
   zoom=mix(zoom,+p.zoom,1-Math.exp(-Math.abs(elapsed)*26))
   focus=slot;previous=t
   const flyby=mode==='arrival'
   if(flyby){
     const from=(p.x<cx?1:-1),u=clamp((4-a.clock)/4,0,1)
     cam.position.set(cx-from*(23.5-7.4*u),12.2-4.7*u,cz+from*(16-2.8*u))
     cam.fov=58;cam.aspect=aspect
     cam.lookAt(cx+from*3,1.76,cz+1);cam.updateProjectionMatrix()
   }else if(p.grounded===false&&!overview){
     const angle=p.yaw+Math.sin(t*.44)*.6
     cam.position.set(p.x-Math.sin(angle)*12,p.y+9.5,p.z-Math.cos(angle)*12)
     cam.fov=72;cam.aspect=aspect
     cam.lookAt(p.x+3*Math.sin(angle),p.y+1.52,p.z+3*Math.cos(angle));cam.updateProjectionMatrix()
   }else if(overview){
     const sw=Math.max(w.w,w.h*aspect*.89)*.539/(opts.zoom||1)
     top.left=-sw;top.right=sw;top.top=sw/aspect;top.bottom=-sw/aspect
     top.position.set(cx,size*1.02,cz+size*.646);top.lookAt(cx,w.terrain?8:0,cz);top.updateProjectionMatrix()
   }else{
     const hurt=t>=p.hit?clamp(1-(t-p.hit)*7,0,1):0
     const fall=p.hp?0:clamp((t-p.down)*2.36,0,1)
     const bob=p.moving&&p.onGround?Math.sin(p.stride*5.4)*.026*(1-zoom*.75):0
     cam.position.set(p.x,mix(p.camY,p.y+.365,fall)+bob,p.z)
     cam.rotation.set(p.pitch+p.recoil*.5+hurt*.025,p.yaw+pi,fall*.54+hurt*.021*Math.sin(t*74),'YXZ')
     cam.aspect=aspect
     cam.fov=2*Math.atan(Math.tan(pi*.185)/mix(1,weapon.zoom,zoom))*180/pi
     cam.updateProjectionMatrix()
   }
   for(const q of actors){
     const m=doll[q.slot]??=operator(scene,q.slot)
     m.root.visible=(overview||flyby||mode==='multi'||q.slot!==slot)&&(q.hp>0||t-q.down<3)&&q.grounded!==false
     if(m.root.visible)m.update(q,t)
   }
   for(const u of props)u.visible=false
   for(const u of mist)u.visible=false
   a.thrown.forEach((m,i)=>{
     const ball=props[i]??=new Sculpt().orb(gold,0,0,0,.14,.14,.14,[],0).bake(scene)
     const phase=clamp((t-m.toss)/(m.land-m.toss),0,1)
     ball.visible=overview||p.side!==m.side||phase>.125;ball.position.set(mix(m.start.x,m.x,phase),mix(m.start.y,m.y,phase)+2.35*Math.sin(phase*pi),mix(m.start.z,m.z,phase))
   })
   a.smoke.forEach((m,i)=>{
     const s=mist[i]??=smokeBall(scene)
     s.visible=true;s.position.set(m.x,m.y,m.z)
     s.scale.setScalar(m.radius*clamp(Math.min(m.end-t,t-m.end+6)*5,.2,1));s.rotation.y=t*.28
   })
   art.tick(t,a,p,actors,overview,events)
   kit.shadow(t,change)
   if(scene.fog?.isFogExp2){
     scene.fog.userData??={density:scene.fog.density}
     scene.fog.density=overview?.001:p.grounded===false?.004:scene.fog.userData.density
   }
   renderer.clear()
   if(mode==='multi'){
     const boxes=multiview(actors,t,slot,a)
     return {kit,actors,p,t,g,events,a,overview:false,boxes}
   }
   renderer.render(scene,camera)
   const project=(x,y,z)=>kit.screen(x,y,z,camera)
   const scope=weapon.scope&&zoom>.63
   let muzzle
   if(!overview&&!flyby&&!scope&&p.grounded!==false){
     muzzle=hand.update(p,t,aspect,zoom)
     renderer.clearDepth()
     renderer.render(hand.scene,hand.camera)
   }
   const info={kit,actors,p,overview,scope,muzzle,project,t,zoom,weapon,a,g,events}
   if(flyby)return info
   effects(info)
   if(!overview){
     if(p.hp&&p.grounded!==false)reticle(info)
     else if(!p.hp){g.fillStyle='#0d132c70';g.fillRect(0,0,kit.w,kit.h)}
     if(p.grounded!==false)meters(info)
   }else{
     for(const q of actors){
       if(!q.hp)continue
       const r=project(q.x,q.y+(q.grounded===false?9.6:2.75),q.z),x=r.x,y=r.y
       if(!r.inside)continue
       const c=palette[q.slot],name=config.players[q.side]
       const font=clamp(kit.w/84,10,15)
       const focus=p.slot===q.slot,label=String(q.slot+1).padStart(2,'0')+' '+[...name].slice(0,7).join('')
       const width=Math.min(label.length*font+18,kit.w*.45)
       g.lineWidth=focus?2:1
       fill(g,x-width/2,y-font-5,width,font+12,6,ink,focus?butter:plum)
       text(g,label,x,y,c,font,'center',850)
       meter(g,x-width/2+3,y+3,width-6,4,q.hp/100,focus?lime:c)
       if(focus){
         g.beginPath();g.moveTo(x-6,y+10);g.lineTo(x+6,y+10);g.lineTo(x,y+17);g.closePath()
         g.fillStyle=butter;g.fill();g.strokeStyle=plum;g.stroke()
       }else circ(g,x,y+11,3,c,plum)
     }
   }
   if(art.overlay)art.overlay(info)
   return info
 }
 return {draw,kit,dispose(){hand.dispose();kit.dispose()}}
}
function effects({kit,p,a,overview,scope,muzzle,project,t,g,events}){
 const {w,h}=kit,x=w/2,y=h/2
 const s=Math.max(.63,w/1010)
 g.save()
 if(!overview){
   const shade=g.createLinearGradient(0,h*.81,0,h)
   shade.addColorStop(0,'#1a0a3200');shade.addColorStop(1,'#1a0a323d')
   g.fillStyle=shade;g.fillRect(0,0,w,h)
 }
 for(const e of events){
   const age=t-e.time
   if(age<0||age>.57)continue
   const own=p.side===e.side&&!overview
   if(e.type==='shot'&&age<.18){
     const start=own?{x:muzzle?muzzle.x*w:x,y:muzzle?muzzle.y*h:y,inside:true}:project(e.start.x,e.start.y,e.start.z)
     for(const dest of e.ends){
       const end=project(dest.x,dest.y,dest.z)
       if(!end.inside)continue
       if(start.inside&&age<.09){
         const k=clamp(age/.09,0,1)
         g.globalAlpha=(1-k)*.9
         const x0=mix(start.x,end.x,k),y0=mix(start.y,end.y,k)
         line(g,x0,y0,end.x,end.y,own?'#21f2ff':flare(e.side),e.ends.length>1?2*s:4*s)
         line(g,x0,y0,end.x,end.y,page,1.46*s)
       }
       g.globalAlpha=1-age/.18
       spark(g,end.x,end.y,(dest.wall?11:17)*s*(1-age/.18),e.time,dest.wall?butter:own?'#ffb113':'#fc368d')
       for(let i=0;i<6;i++){
         const r=(6+age*150)*s,A=2.4*i+e.time
         line(g,end.x+Math.sin(A)*r,end.y+Math.cos(A)*r,end.x+Math.sin(A)*r*.69,end.y+Math.cos(A)*r*.69,'#fff3b9',1.75*s)
       }
       g.globalAlpha=1
     }
   }
   if(e.type==='detonate'&&e.kind!=='smoke'){
     const mark=project(e.x,e.y,e.z)
     if(!mark.inside)continue
     g.globalAlpha=1-age/.57
     const radius=clamp(h/dist(e,p),24,260)
     trail(g,mark.x,mark.y,radius*(.77+age),e.kind==='flash'?'#ffffe1':'#ff852c')
     g.globalAlpha=1
   }
 }
 if(!overview&&muzzle?.flash){
   g.globalCompositeOperation='lighter'
   g.globalAlpha=.81;trail(g,muzzle.x*w,muzzle.y*h,62*s,'#ffad35')
   g.globalCompositeOperation='source-over';g.globalAlpha=1
 }
 if(!overview&&p.hit<=t&&t-p.hit<.6){
   g.globalAlpha=1-(t-p.hit)/.6
   const v=g.createRadialGradient(x,y,h*.19,x,y,w*.56)
   v.addColorStop(.32,'#ff186300');v.addColorStop(.77,'#ff164331');v.addColorStop(1,'#ff1647b3')
   g.fillStyle=v;g.fillRect(0,0,w,h)
   if(Number.isFinite(p.hitFrom)){
     const a=-pi/2-delta(p.yaw,p.hitFrom)
     g.beginPath();g.arc(x,y,85*s,a-.38,a+.38);g.lineWidth=8*s;g.strokeStyle='#6220489f';g.stroke();g.lineWidth=5*s;g.strokeStyle='#ff415f';g.stroke()
   }
   g.globalAlpha=1
 }
 if(!overview&&t<p.flashed){g.fillStyle='rgba(255,253,248,'+Math.min(1,(p.flashed-t)*1.62)+')';g.fillRect(0,0,w,h)}
 if(!overview&&a.smoke.some(m=>dist(m,p)<m.radius*.95)){
   g.fillStyle='#bdc0c5ed';g.fillRect(0,0,w,h)
 }
 g.restore()
}
function reticle({kit,p,scope,weapon,g,t,events,zoom}){
 const {w,h}=kit,x=w/2,y=h/2,s=clamp(w/1000,.6,1.5)
 g.save();g.translate(x,y)
 if(scope){
   const r=h*.464
   g.beginPath();g.rect(-x,-y,w,h);g.arc(0,0,r,0,TAU,true);g.fillStyle='#050a0ff7';g.fill('evenodd')
   g.lineWidth=4;circ(g,0,0,r,null,'#293a44')
   for(const sign of [-1,1]){
     line(g,r*sign,0,6*sign,0,'#0b181a',1.6)
     line(g,0,r*sign,0,6*sign,'#0b181a',1.6)
     for(let i=1;i<7;i++)line(g,sign*i*r/8,-4,sign*i*r/8,4,'#142033',1.1)
   }
   text(g,weapon.zoom.toFixed(1)+'×',r*.67,-14,'#152536',12)
 }
 const gap=clamp((scatter(weapon,0,p.zoom,p.moving,p.crouch,p.kick)*h*.47+3)*(1-zoom*.7),3,44)
 if(!p.loading&&!scope&&zoom<.5){
   for(let j=0;j<4;j++){
     line(g,gap,0,gap+s*7,0,plum,4.9*s)
     line(g,gap,0,gap+s*6.5,0,page,2.44*s)
     g.rotate(pi/2)
   }
 }
 g.lineWidth=1.45*s;circ(g,0,0,s*2.57,zoom>.5?'#ff3748':page,plum)
 const mark=events.findLast(e=>e.type==='hurt'&&e.by===p.side&&e.side!==p.side&&t>=e.time&&t-e.time<.54)
 if(mark){
   const age=t-mark.time,c=mark.head?'#ffd85a':mark.hp?'#ffffff':'#ff603d'
   g.globalAlpha=clamp(1.6-age*3,0,1);g.shadowBlur=3;g.shadowColor=plum
   if(age<.235)for(let j=0;j<4;j++){
     line(g,s*6,s*6,s*14,s*14,c,3*s);g.rotate(pi/2)
   }
   text(g,(mark.head?'头部  ':'')+mark.damage,s*27,-s*(12+age*64),c,18*s,'left',850)
 }
 g.restore()
}
function meters({kit,p,a,weapon,g,t}){
 const {w,h}=kit,s=Math.max(.554,w/1030),ww=w/s,hh=h/s
 g.save();g.scale(s,s);g.translate(0,hh)
 const hp=p.hp<28?'#ff637c':lime,shield='#56ddff'
 g.lineWidth=2.5
 fill(g,23,-81,203,59,14,ink,plum)
 fill(g,33,-60,18,6,1.5,hp);fill(g,39,-66,6,18,1.5,hp)
 text(g,p.hp,58,-44,page,28,'left',900)
 text(g,'护甲  '+p.armor,211,-49,shield,15,'right',800)
 meter(g,35,-37,103,7,p.hp/100,hp)
 meter(g,146,-37,65,7,p.armor/100,shield)
 fill(g,ww-250,-81,226,59,14,ink,plum)
 text(g,weapon.name,ww-235,-54,butter,18,'left',840)
 text(g,weapon.type,ww-235,-34,'#d5cefa',12,'left')
 text(g,p.ammo,ww-99,-40,p.ammo>3?page:'#ff7e73',34,'right',900)
 text(g,'/ '+p.reserve,ww-87,-42,'#e2dcff',17,'left')
 if(p.utility){
   fill(g,ww-127,-117,103,29,9,ink,plum)
   text(g,'G  '+tools[p.utility].name,ww-76,-97,'#ffe697',14)
 }
 if(p.loading&&p.hp){
   const n=1-p.loading/weapon.reload
   fill(g,ww/2-76,-92,152,34,8,ink)
   text(g,'正在换弹  '+p.loading.toFixed(1)+'s',ww/2,-71,page,14)
   fill(g,ww/2-64,-63,128*n,2,0,shield)
 }else if(!p.ammo&&!p.reserve)text(g,'弹药耗尽',ww/2,-89,'#ffb671',17)
 if(a.stage==='live'&&p.sprint&&p.moving)text(g,'疾跑',ww/2,-38,page,13)
 g.restore()
}
export function gunAudio(ctx){
 let step=-1
 return (events,frame,slot)=>{
   const p=frame.actors[slot]
   if(ctx.speed>2||!p)return
   if(p.moving&&p.onGround&&p.hp&&Math.floor(p.stride)!==step){
     step=Math.floor(p.stride)
     ctx.audio.hit('foot',step%2?.21:-.21,p.crouch?.17:p.sprint?.7:.4)
   }
   for(const e of events){
     const me=e.side===p.side,origin=e.start||e
     const angle=Math.atan2(origin.x-p.x,origin.z-p.z)
     const pan=me||!Number.isFinite(angle)?0:Math.sin(p.yaw-angle)
     const gain=me?1:1/(1+Math.hypot(origin.x-p.x||0,origin.z-p.z||0)*.09)
     const hit=(type,v=1)=>ctx.audio.hit(type,pan,gain*v)
     if(e.type==='shot'){
       hit('shot',guns[e.kind].period>.26?1.12:.84)
       if(guns[e.kind].scope||guns[e.kind].pellets>1)hit('blast',.57)
       if(e.hits&&me)hit('hit')
     }else if(e.type==='reload'||e.type==='throw'||e.type==='pickup'&&me)hit('metal',.62)
     else if(e.type==='hurt'&&me)hit('hit')
     else if(e.type==='round'||e.type==='down'&&e.by===p.side)hit('ring')
     else if(e.type==='fight'||e.type==='zone')hit('ping')
     else if(e.type==='shop')hit('coin')
     else if(e.type==='glass')hit('glass',1.25)
     else if(e.type==='detonate')hit(e.kind==='frag'?'blast':'pulse')
   }
 }
}
