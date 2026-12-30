import {$} from '../ui.js'
import {clamp,wrap,palette} from './core.js'
import {line,text,circ} from './gfx.js'

export const shortHelp='WASD 移动　左键开火　右键瞄准　R 换弹　G 投掷　Shift 冲刺　C 蹲伏　空格跳跃'
export const practiceHelp='<p>点击场景锁定鼠标，Esc 释放。按 P 暂停或继续。浏览器禁用鼠标锁定时，拖动鼠标转向，按 F 开火。</p><p>'+shortHelp+'</p><p>触屏可用左半屏拖动移动，右半屏滑动转向。长按射击，点按瞄准切换。</p>'
export const cssColor=g=>'#'+g.color.toString(16).padStart(6,'0')
export function gunInput(ctx){
 const {on}=ctx,el=$('fieldViewport'),canvas=$('fieldCanvas'),keys=new Set(),once=new Set(),touch=new Map()
 let yaw=0,pitch=0,round=-1,down=false,zoom=false,locked=false,prev=false,tapZoom=false,allowed=false
 let ax=0,az=0,last=null,active=false
 function reset(){
   keys.clear();once.clear();down=zoom=false;last=null;ax=az=0;touch.clear()
 }
 on(window,'blur',reset)
 on(document,'pointerlockchange',()=>{
   locked=document.pointerLockElement===canvas
   if(prev&&!locked){reset();if(active&&ctx.reveal())ctx.setPause(true)}
   prev=locked
 })
 on(canvas,'contextmenu',e=>e.preventDefault())
 const actions=['KeyW','KeyS','KeyA','KeyD','KeyF','Space','KeyR','KeyG','ShiftLeft','ShiftRight','KeyC','KeyE','KeyQ','KeyX','KeyV']
 on(window,'keydown',e=>{
   if(!active||ctx.paused||!ctx.reveal()||e.metaKey||e.ctrlKey||!actions.includes(e.code))return
   e.preventDefault();keys.add(e.code)
   if(!e.repeat)once.add(e.code)
 })
 on(window,'keyup',e=>keys.delete(e.code))
 const aim=(x,y)=>{
   const gain=(zoom||tapZoom ? .00148 : .00276)
   yaw=wrap(yaw-x*gain);pitch=clamp(pitch-y*gain,-1.35,1.35)
 }
 on(canvas,'pointerdown',e=>{
   if(!active||!ctx.reveal())return
   if(ctx.paused)ctx.setPause(false)
   el.focus({preventScroll:true})
   if(e.pointerType==='touch'){
     e.preventDefault()
     const box=el.getBoundingClientRect()
     canvas.setPointerCapture(e.pointerId)
     touch.set(e.pointerId,{left:e.clientX<box.x+box.width*.5,x:e.clientX,y:e.clientY});return
   }
   if(e.button===2){zoom=true;return}
   if(e.button!==0)return
   if(!locked){
     last={x:e.clientX,y:e.clientY}
     try{canvas.requestPointerLock?.()?.catch(()=>{})}catch{}
   }else{down=true;once.add('fire')}
 })
 on(window,'mousemove',e=>{
   if(!active||ctx.paused)return
   if(locked)aim(e.movementX,e.movementY)
   else if(last&&(e.buttons&1)){aim(e.clientX-last.x,e.clientY-last.y);last={x:e.clientX,y:e.clientY}}
 })
 on(canvas,'pointermove',e=>{
   const t=touch.get(e.pointerId)
   if(!t)return
   if(t.left){ax=clamp((e.clientX-t.x)/36,-1,1);az=clamp((t.y-e.clientY)/36,-1,1)}
   else{aim((e.clientX-t.x)*2,(e.clientY-t.y)*2);t.x=e.clientX;t.y=e.clientY}
 })
 const release=e=>{
   if(e.pointerType==='touch'){
     if(touch.get(e.pointerId)?.left)ax=az=0
     touch.delete(e.pointerId);return
   }
   if(e.button===0){down=false;last=null}
   if(e.button===2)zoom=false
 }
 on(window,'pointerup',release);on(window,'mouseup',release);on(window,'pointercancel',release)
 const buttons=document.createElement('div');buttons.className='touchControls'
 const items=[['KeyR','换弹'],['KeyG','投掷'],['zoom','瞄准'],['fire','射击'],['Space','跳跃']]
 if(ctx.rec.game!=='deck')items.push(['KeyE','拾取'],['KeyQ','治疗'],['KeyX','切枪'],['KeyV','破窗'])
 buttons.innerHTML=items.map(([k,name])=>'<button data-gun-key="'+k+'">'+name+'</button>').join('')
 $('floating').append(buttons)
 for(const btn of buttons.children){
   const k=btn.dataset.gunKey
   on(btn,'pointerdown',e=>{
     e.preventDefault();btn.setPointerCapture(e.pointerId)
     if(k==='zoom'){tapZoom=!tapZoom;btn.classList.toggle('hold',tapZoom)}
     else if(k==='fire'){down=true;once.add('fire')}
     else once.add(k)
   })
   on(btn,'lostpointercapture',()=>{if(k==='fire')down=false})
 }
 return {
   setActive(value){
     if(active&&!value){
       reset();tapZoom=false
       if(document.pointerLockElement===canvas)document.exitPointerLock()
     }
     active=value;buttons.hidden=!active
   },
   get locked(){return locked},
   input(s){
     const p=s.actors[0]
     if(round!==(s.round||1)){yaw=p.yaw;pitch=p.pitch;round=s.round||1}
     if(!p.hp||!active){reset();return null}
     const yes=k=>keys.has(k)||once.has(k)
     const input={yaw,pitch}
     const f=+yes('KeyW')-yes('KeyS')+az,r=+yes('KeyD')-yes('KeyA')+ax
     if(f)input.f=f
     if(r)input.r=r
     if(down||yes('KeyF')||once.has('fire'))input.fire=true
     if(zoom||tapZoom)input.zoom=true
     if(yes('KeyC'))input.crouch=true
     if(yes('ShiftLeft')||yes('ShiftRight'))input.sprint=true
     for(const [code,kind] of [['Space','jump'],['KeyR','reload'],['KeyG','throw'],['KeyE','pickup'],['KeyQ','heal'],['KeyX','swap'],['KeyV','use']])if(once.has(code))input[kind]=true
     once.clear()
     if(Object.keys(input).length===2&&yaw===p.yaw&&pitch===p.pitch)return null
     return input
   }
 }
}
export function radarMap(canvas,w){
 const bg=document.createElement('canvas');bg.width=canvas.width;bg.height=canvas.height
 const width=bg.width,height=bg.height,scale=width/w.w,sy=height/w.h
 const g=bg.getContext('2d'),c=canvas.getContext('2d')
 g.fillStyle='#37265c';g.fillRect(0,0,width,height)
 if(w.terrain){
   for(let x=0;x<w.w;x+=2)for(let z=0;z<w.h;z+=2){
     const v=Math.floor(w.terrain.at(x,z)/2)*3
     g.fillStyle='rgb('+(42+v)+','+(44+v*2)+','+(81+v*1.3)+')'
     g.fillRect(x*scale,z*sy,2*scale,2*sy)
   }
   for(const [a,b]of w.roads)line(g,a.x*scale,a.z*sy,b.x*scale,b.z*sy,'#ffc48379',10)
 }
 for(let x=0;x<=width;x+=scale*4)line(g,x,0,x,height,'#ac8ce623')
 for(let z=0;z<=height;z+=sy*4)line(g,0,z,width,z,'#bdaaff1f')
 for(const box of [...w.raised,...(w.footprints||w.solid)]){
   const k=box.kind
   g.fillStyle=k==='raised'||k==='bridge'?'#765592':k==='case'?'#eb9847':k==='cargo'?['#3777ff','#f35268','#ffc841','#ea4566','#7660be'][box.color]:'#8e80b3'
   if(box.levels===2)g.fillStyle='#ffb479'
   g.fillRect(box.x0*scale,box.z0*sy,box.w*scale,box.d*sy)
   if(box.stairs){
     g.fillStyle='#fff592';g.fillRect(box.stairs.x0*scale,box.stairs.z0*sy,box.stairs.w*scale,box.stairs.d*sy)
   }
 }
 if(w.objective){
   const {x,z,r}=w.objective
   g.lineWidth=2;circ(g,x*scale,z*sy,r*scale,'#ffe9443a','#ffc818')
   text(g,'S',x*scale,z*sy+6,'#ffdf44',18)
 }
 function draw(info,restricted){
   c.drawImage(bg,0,0)
   const {actors,p,a}=info
   if(a.zone){
     const q=a.zone
     c.save();c.beginPath();c.rect(0,0,width,height);c.arc(q.x*scale,q.z*sy,q.r*scale,0,2*Math.PI,true)
     c.fillStyle='#bb27de6e';c.fill('evenodd');c.restore()
     c.lineWidth=2.4;circ(c,q.x*scale,q.z*sy,q.r*scale,null,'#ffbbff')
     if(q.next){c.setLineDash([7,6]);circ(c,q.next.x*scale,q.next.z*sy,q.next.r*scale,null,'#fff4a8');c.setLineDash([])}
   }
   for(const m of a.smoke)circ(c,m.x*scale,m.z*sy,m.radius*scale,'#e8f4fe67')
   for(const b of actors){
     if(restricted&&p.side!==b.side&&p.seen!==b.side)continue
     if(!b.hp)continue
     c.save();c.translate(b.x*scale,b.z*sy);c.rotate(-b.yaw)
     const me=b.slot===p.slot
     const col=palette[b.slot]
     c.beginPath();c.moveTo(0,0);c.lineTo(-18,36);c.lineTo(18,36);c.closePath()
     c.fillStyle=col+'77';c.fill()
     c.lineWidth=me?3:2
     circ(c,0,0,me?10:8,col,me?'white':'#1a0a32')
     c.rotate(b.yaw)
     if(actors.length>2)text(c,b.slot+1,0,4,'#150a33',11)
     c.restore()
   }
 }
 return draw
}
