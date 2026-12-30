import {T,renderKit,fill,text,circ,line,trail,meter,spark,flare,butter,plum,lime} from './gfx.js'
import {W,H,archipelago,berths,location,coastTheme} from './coast.js'
import {model} from './fleet.js'
import {isleArt} from './isles.js'
import {table,buildings} from './arsenal.js'
import {rng,clamp,mix,delta,dist,TAU} from './core.js'
const tone={blue:'#55d8ff',red:'#ff6b79'}
const groundColor=c=>'#'+c.toString(16).padStart(6,'0')
const h=a=>a.kind==='hq'?5:a.kind==='dock'?4.4:{base:3.43,s:2.34,v:2.1,g:1.78,a:5.48}[table[a.kind].domain]
export function tileMap(canvas,w){
 const c=canvas.getContext('2d')
 const a=canvas.width/W,b=canvas.height/H
 const theme=coastTheme[w.map],t=[theme.water[0],theme.land[0],theme.cliff[0],0xbcb39c]
 for(let u=0;u<W;u++)for(let v=0;v<H;v++){
   c.fillStyle=groundColor(t[w.at(u,v)]);c.fillRect(u*a,v*b,a+.8,b+.85)
 }
 c.fillStyle='#01182760';c.fillRect(0,0,canvas.width,canvas.height)
 return canvas
}
export function tideView(el,config){
 const kit=renderKit(el,{x:44,z:27,width:60,shadow:2048}),{scene,renderer,ctx}=kit
 const w=archipelago(config.map,config.seed),art=isleArt(scene,w,config.seed)
 const cam=new T.OrthographicCamera(-46,46,26,-26,.1,280)
 const prototypes=new Map(),pool=new Map(),shown=new Map(),ray=new T.Raycaster()
 const flat=new T.Plane(new T.Vector3(0,1,0),-.66)
 const mini=document.createElement('canvas');mini.width=330;mini.height=210;tileMap(mini,w)
 let zoom=1,focus={x:44,z:27},unitScale=1,auto=false,track=null,lastTime=0
 let rect=null,hover=null,chase=null,lastBattle=0,manual=config.human
 const selected=new Set(),cache={}
 const view={kit,w,cam,selected,team:manual?'blue':'all',cursor:null,rect:null,follow:false,mini,focus,manual,placement:null,
   setFollow(value){auto=value;track=null;if(value){zoom=1.75;lastBattle=-10}else{zoom=1;focus.x=44;focus.z=27}},
   center(p){auto=false;focus.x=p.x;focus.z=p.z;track=null},
   pan(dx,dz){auto=false;track=null;focus.x+=dx/unitScale;focus.z+=dz/unitScale*1.28},
   zoom(step,p){
     auto=false
     const v=p&&unproject(p.x,p.y),old=zoom
     zoom=clamp(zoom*step,.94,3.4)
     if(v){focus.x=v.x+(focus.x-v.x)*old/zoom;focus.z=v.z+(focus.z-v.z)*old/zoom}
   },
   get zoomLevel(){return zoom},
   pick(x,y){
     let best=null,nearest=999
     for(const a of shown.values()){
       const d=Math.hypot(x-a.p.x,y-a.p.y)
       if(d<Math.max(10,a.r*1.16)&&d<nearest){nearest=d;best=a.u}
     }
     return best
   },
   inspect(id){return shown.get(id)?.u},
   selectBox(r){selected.clear();for(const {u,p} of shown.values())if(u.side==='blue'&&!buildings[u.kind]&&u.kind!=='miner'&&p.x>=r.x&&p.x<=r.x+r.w&&p.y>=r.y&&p.y<=r.y+r.h)selected.add(u.id)},
   unproject,draw,drawMini,
   dispose(){kit.dispose()}
 }
 function unproject(x,y){
   ray.setFromCamera(new T.Vector2(x/kit.w*2-1,1-y/kit.h*2),cam)
   const p=ray.ray.intersectPlane(flat,new T.Vector3())
   return {x:clamp(p?.x??44,0,W),z:clamp(p?.z??27,0,H)}
 }
 const project=(x,y,z)=>kit.screen(x,y,z,cam)
 function camera(t,events,dt){
   const ratio=kit.w/kit.h
   if(auto&&(t-lastBattle>3.6||t<lastTime)){
     const action=[...events].reverse().find(v=>v.type==='impact'||v.type==='wreck'||v.type==='fire')
     if(action){track=action;lastBattle=t}
     else if(t<3)track={x:21,z:25}
   }
   if(auto&&track){
     const a=1-Math.exp(-Math.min(dt||.04,.18)*3)
     focus.x=mix(focus.x,track.x,a);focus.z=mix(focus.z,track.z,a)
   }
   const width=Math.max(94,51*ratio)/zoom,hh=width/ratio
   unitScale=kit.w/width
   const minX=Math.min(width*.46,44),minZ=Math.min(hh*.54,27)
   focus.x=clamp(focus.x,minX,W-minX);focus.z=clamp(focus.z,minZ,H-2-minZ)
   cam.position.set(focus.x+5.3,65,focus.z+53)
   cam.lookAt(focus.x,.2,focus.z)
   Object.assign(cam,{left:-width/2,right:width/2,top:hh/2,bottom:-hh/2})
   cam.updateProjectionMatrix();cam.updateMatrixWorld()
   lastTime=t
 }
 function actor(u){
   let node=pool.get(u.id)
   const key=u.kind+u.side
   if(node&&node.userData.key!==key){scene.remove(node);pool.delete(u.id);node=null}
   if(!node){
     if(!prototypes.has(key))prototypes.set(key,model(u.kind,u.side))
     node=prototypes.get(key).clone()
     node.userData.key=key;pool.set(u.id,node);scene.add(node)
   }
   node.visible=true;return node
 }
 function draw(a,b,blend,t,events,dt){
   kit.begin();camera(t,events,dt)
   art.fields.forEach((p,i)=>p.scale.setScalar(Math.max(.03,Math.pow(a.ore[i]/w.ore[i].amount,.4))))
   art.waves.position.set(.38*Math.sin(t*.68),0,.24*Math.sin(t*.28))
   art.convoy.visible=!!a.convoy
   if(a.convoy){
     art.convoy.position.set(mix(a.convoy.x,b.convoy?.x??a.convoy.x,blend),.09,a.convoy.z)
     art.convoy.rotation.y=a.convoy.flip?-Math.PI/2:Math.PI/2
   }
   const next=new Map(b.units.map(u=>[u.id,u]))
   shown.clear()
   for(const node of pool.values())node.visible=false
   for(const u of a.units){
     if(view.team!=='all'&&view.team!==u.side&&!u.visible)continue
     const v=next.get(u.id)||u,d=table[u.kind],node=actor(u),joint=node.children[0]
     const x=mix(u.x,v.x,blend),z=mix(u.z,v.z,blend),plane=d.domain==='a',boat=d.domain==='s',base=!!buildings[u.kind]
     const sea=boat||u.kind==='dock',moving=u.moved
     const y=sea?.015+.052*Math.cos(t*2.8+u.id):plane?3.6+.17*Math.sin(t*3.2+u.id):base?.28:w.at(x,z)===3?.79:.65
     const age=t-u.spawn,offset=u.spawn&&age<.48?1-clamp(age/.48,0,1):0
     node.position.set(x,y-offset*(base?2:.62)+(moving&&d.domain==='g'?.065*Math.abs(Math.sin(t*16+u.id)):0),z)
     const yaw=base?0:u.yaw+delta(u.yaw,v.yaw)*blend
     node.rotation.set(boat?Math.sin(t*2+u.id)*.037:plane&&moving?.07:0,yaw,boat?.044*Math.sin(t*1.6+u.id):0)
     joint.rotation.y=['radar','silo'].includes(u.kind)?t*1.4:u.kind==='heli'?t*27:u.kind==='hq'?0:u.turret+delta(u.turret,v.turret)*blend-yaw
     if(u.kind==='miner')joint.visible=u.carry>0
     const p=project(x,y+(base?1.15:.71),z),r=unitScale*d.radius
     shown.set(u.id,{p,u,r,node,x,y,z})
   }
   for(const id of selected)if(!shown.has(id))selected.delete(id)
   kit.shadow(t)
   renderer.render(scene,cam)
   hud(a,t,events);return kit
 }
 function hud(a,t,events){
   const g=ctx
   g.save();g.lineWidth=1.2
   if(view.team!=='all'){
     fog(g,a)
   }
   if(a.convoy){
     const q=project(a.convoy.x,4.25,a.convoy.z)
     fill(g,q.x-54,q.y-14,108,22,7,'#17263ae8','#f1c570')
     text(g,a.convoy.blue+'   护航船   '+a.convoy.red,q.x,q.y+1,'#ffe7a0',12)
   }
   for(const side of ['blue','red']){
     const team=a.teams[side]
     if(team.backup>t||team.cover>t){
       const p=location(side,'hq'),v=project(p.x,.83,p.z),respawn=team.backup>t
       const color=tone[side]
       g.beginPath();g.ellipse(v.x,v.y,(respawn?3:17)*unitScale,(respawn?2.4:13)*unitScale,0,0,TAU)
       g.fillStyle=color+'29';g.fill();g.strokeStyle=color+'90';g.stroke()
       const msg=(respawn?'后备登陆 ':'舰队掩护 ')+Math.ceil((respawn?team.backup:team.cover)-t)+'s'
       fill(g,v.x-45,v.y+20,90,20,5,'#200c3bef')
       text(g,msg,v.x,v.y+34,color,11)
     }
   }
   for(let i=0;i<w.hubs.length;i++){
     const target=w.hubs[i],o=a.hubs[i],p=project(target.x,4.5,target.z)
     if(!p.inside)continue
     const col=tone[o.owner]||'#ffe378',value=Math.abs(o.progress)
     const big=unitScale>15&&kit.w>=690
     const width=big?84:24
     fill(g,p.x-width*.5,p.y-12,width,21,6,'#1a0a32f2',col)
     text(g,'ABC'[i]+(big?'  '+target.name:''),p.x,p.y+3,col,big?11:12)
     fill(g,p.x-width*.42,p.y+11,width*.84,3,1.5,'#27103b')
     if(value)fill(g,p.x-width*.42,p.y+11,width*.84*value,3,1.5,o.progress>0?tone.blue:tone.red)
   }
   if(view.placement&&berths[view.placement]){
     const p=location('blue',view.placement),q=project(p.x,.86,p.z)
     circ(g,q.x,q.y,2.8*unitScale,'#ffea404f','#fff172')
     text(g,buildings[view.placement].name,q.x,q.y-8,'#fff',13)
   }
   for(const [id,{p,u,r,node,x,y,z}]of shown){
     if(!p.inside)continue
     const d=table[u.kind],col=tone[u.side],chosen=selected.has(id),over=view.cursor?.id===id,friendly=view.team===u.side
     const a=project(x,.76,z)
     if(chosen||over){
       g.beginPath();g.ellipse(a.x,a.y,Math.max(r*1.27,9),Math.max(r*.9,7),0,0,TAU)
       g.strokeStyle=plum;g.lineWidth=4;g.stroke();g.strokeStyle=over?'#fff':friendly?butter:col;g.lineWidth=2.3;g.stroke()
       if(d.range&&over){g.beginPath();g.ellipse(a.x,a.y,d.range*unitScale,d.range*unitScale*.77,0,0,TAU);g.strokeStyle='#ffffff99';g.lineWidth=1;g.setLineDash([5,5]);g.stroke();g.setLineDash([])}
     }
     if(u.moved&&d.domain==='s'){
       const rot=node.rotation.y
       const len=u.kind==='cruiser'?2.63:u.kind==='cutter'?1.81:2.07
       for(const q of [-1,1]){
         for(let j=0;j<4;j++){
           const f=(j+(t*3+id)%1)/4,d=len-.57+f*2.18,v=q*(.804+.664*f)
           const p=project(x-Math.sin(rot)*d+Math.cos(rot)*v,.051,z-Math.cos(rot)*d-Math.sin(rot)*v)
           circ(g,p.x,p.y,Math.max(1,unitScale*(.17-.1*f)),j<2?'#fffefd':'#affffdbe')
         }
       }
     }
     const head=project(x,h(u),z)
     if(u.kind==='hq'||chosen||over||t-u.hit<3.85||u.hp<d.hp*.5){
       const width=u.kind==='hq'?64:clamp(r*1.74,14,46),height=u.kind==='hq'?7:unitScale>15?4.5:3
       const x=head.x-width/2,y=head.y-5
       meter(g,x,y,width,height,u.hp/d.hp,chosen?lime:u.hp/d.hp<.25?'#ffbf25':col,height<4?1:1.65)
       if(u.kind==='hq'){
         if(u.side==='blue')fill(g,x-9,y,6,6,1,col,plum)
         else circ(g,x+width+6,y+3,3.6,col,plum)
       }
       if(u.rank)text(g,'★'.repeat(u.rank),head.x,y-3,'#ffe18c',8)
     }
     if(u.repair&&shown.has(u.repair)){
       const to=shown.get(u.repair).p
       line(g,p.x,p.y,to.x,to.y,'#85ffb6bf',1.6)
     }
     if(u.hp<d.hp*.42&&d.domain==='base'){
       const q=project(x,y+1.38,z)
       for(let j=0;j<5;j++){
         const k=(j*.19+t*.8+id*.4)%1
         g.globalAlpha=(1-k)*.6
         circ(g,q.x+k*13,q.y-unitScale*4.2*k,unitScale*(.34+.48*k),k<.25?'#ff8e32':'#37404c')
       }
       g.globalAlpha=1
     }
   }
   for(const e of events){
     const age=t-e.time
     if(age<0||age>2.35)continue
     if(view.team!=='all'&&e.side!==view.team&&!visibleAt(e))continue
     effects(e,age,t)
   }
   if(view.rect){
     const {x,y,w,h}=view.rect
     fill(g,x,y,w,h,3,'#3fffc71a','#75fff6')
   }
   if(view.cursor&&shown.has(view.cursor.id)){
     const {u,p}=shown.get(view.cursor.id),q=table[u.kind]
     const x=clamp(p.x,80,kit.w-80),y=clamp(p.y-2.6*unitScale,29,kit.h-14)
     fill(g,x-72,y-23,144,26,6,'#102037ef');text(g,q.name+'  '+u.hp+' / '+q.hp,x,y-5,'#f7ffff',12)
   }
   g.restore()
 }
 function visibleAt(p){
   for(const v of shown.values())if(v.u.side===view.team&&dist(v,p)<14)return true
   return false
 }
 function fog(g,a){
   if(a.teams[view.team].scan>lastTime)return
   if(!cache.fog)cache.fog=document.createElement('canvas')
   const c=cache.fog
   if(c.width!==kit.w||c.height!==kit.h){c.width=kit.w;c.height=kit.h}
   const f=c.getContext('2d')
   f.globalCompositeOperation='source-over';f.clearRect(0,0,c.width,c.height);f.fillStyle='#07173382';f.fillRect(0,0,c.width,c.height)
   f.globalCompositeOperation='destination-out'
   for(const [,{u,p}] of shown)if(u.side===view.team){
     const r=unitScale*(u.kind==='radar'&&a.teams[view.team].power>=0?27:Math.max(10,(table[u.kind].range||8)+2))
     const grad=f.createRadialGradient(p.x,p.y,r*.61,p.x,p.y,r)
     grad.addColorStop(0,'black');grad.addColorStop(1,'transparent')
     circ(f,p.x,p.y,r,grad)
   }
   g.drawImage(c,0,0)
 }
 function effects(e,age,t){
   const g=ctx
   if(e.type==='fire'){
     if(age>e.duration+.025)return
     const q=clamp(age/e.duration,0,1),arc=e.kind==='mortar'?5:e.kind==='missile'?1.35:.17
     const at=f=>project(mix(e.x,e.end.x,f),mix(e.fromY,e.toY,f)+Math.sin(Math.PI*f)*arc,mix(e.z,e.end.z,f))
     const p=at(q),old=at(Math.max(0,q-.095)),tiny=e.kind==='pulse'
     if(!p.inside)return
     if(e.kind==='missile'||e.kind==='mortar'){
       for(let j=1;j<=6&&q>.045*j;j++){
         const p=at(q-.045*j)
         g.globalAlpha=.38-j*.045;circ(g,p.x,p.y,1.66+j*.44,'#fff8ea')
       }
       g.globalAlpha=1
     }
     const tint=flare(e.side),scale=clamp(unitScale/16,.73,1.57)
     g.lineCap='round'
     line(g,old.x,old.y,p.x,p.y,tint,(tiny?2.6:5.2)*scale)
     line(g,old.x,old.y,p.x,p.y,'#fffff3',(tiny?1:2.6)*scale)
     if(!tiny){
       g.lineWidth=1.5*scale
       circ(g,p.x,p.y,2.74*scale,'#fffcf2',tint)
     }
     if(age<.095){const o=at(.061);spark(g,o.x,o.y,(1-age/.095)*10*scale,t*.24,butter)}
     g.lineCap='butt'
   }else if(e.type==='wreck'||e.type==='impact'){
     const dead=e.type==='wreck',duration=dead?1.1:e.kind==='pulse'?.21:.44
     if(age>duration)return
     const p=project(e.x,e.height||.92,e.z)
     if(!p.inside)return
     const k=age/duration,sz=unitScale*(dead?(e.big?3.42:1.43):.37+e.radius*.41),r=rng((e.time*19+e.x*84)|0)
     g.globalAlpha=1-k;g.lineWidth=1.5
     g.beginPath();g.ellipse(p.x,p.y+2,sz*(k+.45),sz*(k+.45)*.62,0,0,TAU);g.strokeStyle='#fff09a';g.stroke()
     if(k<.61)spark(g,p.x,p.y-k*sz*.5,sz*(1.81-k*2),e.time,'#ffbc0b',8)
     for(let j=0;j<(dead?10:5);j++){
       const phi=j*2.4,off=k*(.37+r())*sz
       const x=p.x+Math.sin(phi)*off,y=p.y+Math.cos(phi)*off*.76-sz*k*.9
       const rr=(.22+(.58-k*.53)*r())*sz*.66
       circ(g,x,y,rr,k<.37?j%2?'#ff9128':'#fff6a9':j%2?'#884b64':'#ffdad8')
       if(j%2&&dead)line(g,x,y,x+(x-p.x)*.76,y+(y-p.y)*.76,'#ffe6a1',1.8)
     }
     g.globalAlpha=1
   }else if(e.type==='support'&&e.kind==='storm'&&age<2){
     const p=project(e.x,.6,e.z)
     g.lineWidth=2;circ(g,p.x,p.y,unitScale*(6-age*2),'#ff552130','#ffce53')
     if(age>1.5){line(g,p.x,p.y,p.x-23,-20,'#8defff',8);line(g,p.x,p.y,p.x-23,-20,'white',3)}
   }else if(['built','support','harvest','order','capture','land'].includes(e.type)&&age<1.45&&e.x!=null){
     const p=project(e.x,2+age*1.64,e.z),v=e.type==='harvest'?'+ '+e.amount:e.type==='capture'?'占领 '+e.name:e.type==='order'?'▼':e.type==='land'?'登陆':table[e.kind]?.name||({repair:'修复',drop:'空投',scan:'扫描'})[e.kind]
     if(!v||!p.inside)return
     g.globalAlpha=clamp((1.45-age)*3,0,1);g.shadowBlur=4;g.shadowColor='#10223c'
     text(g,v,p.x,p.y,e.type==='harvest'?'#ffef72':'#f6fbff',13)
     g.shadowBlur=0;g.globalAlpha=1
   }
 }
 function drawMini(target,frame){
   const g=target.getContext('2d'),u=target.width/W,v=target.height/H
   g.drawImage(mini,0,0,target.width,target.height)
   for(let i=0;i<3;i++){
     const h=w.hubs[i];circ(g,h.x*u,h.z*v,6,tone[frame.hubs[i].owner]||'#fff5c3')
   }
   if(frame.convoy)circ(g,frame.convoy.x*u,frame.convoy.z*v,6,'#fef369')
   for(const {u:a} of shown.values()){
     const p=buildings[a.kind]?7:4
     g.lineWidth=1.3
     if(a.side==='blue')fill(g,a.x*u-p/2,a.z*v-p/2,p,p,1,'#2975ff',plum)
     else circ(g,a.x*u,a.z*v,p*.564,'#ff475b',plum)
   }
   g.beginPath()
   for(const [x,y] of [[0,0],[kit.w,0],[kit.w,kit.h],[0,kit.h]]){
     const a=unproject(x,y);g.lineTo(a.x*u,a.z*v)
   }
   g.closePath();g.lineWidth=2.5;g.strokeStyle='#ffffffbc';g.stroke()
 }
 return view
}
