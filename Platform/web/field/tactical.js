// A replay still works when WebGL 2 is unavailable. Read the same verified
// timeline as the 3D cameras. A player never gets this omniscient view live.
import {$,esc,fmt} from '../ui.js'
import {mix,palette} from './core.js'
import {circ,line,text,fill} from './gfx.js'
import {radarMap} from './gun-controls.js'
import {W,H} from './coast.js'
import {tileMap} from './tide-view.js'
import {table} from './arsenal.js'
import {guns} from './weapons.js'

export function tactical(ctx,automatic){
 const {rec,world:w,on}=ctx,keys=Object.keys(rec.players),tide=rec.game==='tide'
 const params=new URLSearchParams(location.search)
 let slot=Math.max(keys.indexOf(params.get('seat')),0),last=-1,seen=-1
 const canvas=document.createElement('canvas'),drop=rec.game==='drop'
 canvas.width=drop?1000:1512
 canvas.height=drop?1000:916
 canvas.className='chartWorld'
 $('fieldCanvas').replaceChildren(canvas)
 $('gpu').textContent='2D'
 $('fScore').innerHTML='<div class="chartScore"><b>战术全景</b><span id="chartStage"></span></div>'
 $('commandStrip').innerHTML='<p class="chartNote">'+(automatic?'此浏览器未启用 WebGL 2，已切换到二维回放。':'')+'选择选手，可查看当时命中的行为树分支。</p>'
 const rail=$('toolsRail')
 rail.innerHTML='<h2 class="railTitle">跟踪选手</h2>'+keys.map((k,i)=>
   '<button type="button" class="chartPlayer" style="--tone:'+palette[i]+'"><b>'+String(i+1).padStart(2,'0')+'　'+esc(rec.players[k])+'</b><small></small></button>').join('')
 const buttons=[...rail.querySelectorAll('button')]
 buttons.forEach((b,i)=>on(b,'click',()=>{slot=i}))
 const g=canvas.getContext('2d'),u=canvas.width/(tide?W:w.w),v=canvas.height/(tide?H:w.h)
 let bg,radar
 if(tide){
   bg=document.createElement('canvas');bg.width=canvas.width;bg.height=canvas.height
   tileMap(bg,w)
 }else radar=radarMap(canvas,w)
 const color=k=>palette[keys.indexOf(k)]||'#f2e4ac'
 const mark=(p,label,tone)=>{
   const x=p.x*u,z=p.z*v
   fill(g,x-23,z-16,46,32,9,'#1b0b3aed',tone)
   text(g,label,x,z+7,tone,21)
 }
 function fleet(a,b,f){
   g.drawImage(bg,0,0)
   for(const [i,h]of w.hubs.entries())mark(h,'ABC'[i],color(a.hubs[i].owner))
   if(a.convoy)mark(a.convoy,'运','#ffdc29')
   const next=new Map(b.units.map(p=>[p.id,p]))
   for(const p of a.units){
     const q=next.get(p.id)||p,tone=color(p.side),spec=table[p.kind]
     const x=mix(p.x,q.x,f)*u,z=mix(p.z,q.z,f)*v,r=Math.max(5,spec.radius*10.5)
     if(spec.domain==='base'){
       fill(g,x-r,z-r,r*2,r*2,5,tone,'#1a0a32')
       text(g,spec.name.slice(0,1),x,z+6,'#251247',Math.min(r*1.45,19))
     }else{
       circ(g,x,z,r,tone,'#1a0a32')
       line(g,x,z,x+Math.sin(p.yaw)*r*1.5,z+Math.cos(p.yaw)*r*1.5,'#fff9ed',2)
     }
     if(p.hp<spec.hp)fill(g,x-r,z-r-7,2*r*Math.max(0,p.hp/spec.hp),4,1,'#d0ff74')
   }
 }
 function draw(a,b,f,t,events){
   if(last===t&&slot===seen)return
   last=t;seen=slot
   if(tide)fleet(a,b,f)
   else{
     const actors=a.actors.map((p,i)=>{
       const q=b.actors[i],r=a.round===b.round&&a.stage===b.stage?f:0
       return {...p,x:mix(p.x,q.x,r),z:mix(p.z,q.z,r)}
     })
     radar({p:actors[slot],a,actors},false)
     for(const p of actors)if(p.hp)mark({x:p.x,z:p.z-32/v},String(p.slot+1),color(p.side))
   }
   for(const e of events){
     const age=t-e.time
     if(age>.39)continue
     if(e.type==='shot'||e.type==='fire'){
       const p=e.start||e,q=e.end||e.ends[0]
       line(g,p.x*u,p.z*v,q.x*u,q.z*v,color(e.side),3)
     }else if(e.type==='glass'||e.type==='impact'||e.type==='wreck'){
       circ(g,e.x*u,e.z*v,4+age*34,null,e.type==='glass'?'#9af5ff':'#ffea83')
     }
   }
   $('chartStage').textContent=tide?(t<900?'进入决战还需 '+fmt(900-t):'决战阶段'):
     drop?'存活 '+a.alive+' / '+keys.length+'　'+(a.stage==='glide'?'空降中':'第 '+a.zone.step+' 圈'):
     '第 '+a.round+' 回合　'+({buy:'购买',live:'交火',result:'结算'})[a.stage]
   for(const [i,btn]of buttons.entries()){
     const p=tide?a.teams[keys[i]]:a.actors[i]
     btn.classList.toggle('chosen',i===slot)
     btn.querySelector('small').textContent=tide?'总部 '+p.hp+'　兵力 '+p.count+'　'+p.score+' 分':
       p.hp?guns[p.gun].name+'　'+p.hp+' HP '+(p.floor?'　'+p.floor+' 楼':''):p.place?'第 '+p.place+' 名':'已阵亡'
   }
 }
 return {draw,get side(){return keys[slot]},log:(a,k)=>tide?a.teams[k].log:a.actors[keys.indexOf(k)].log,
   moveTo(mark){if(mark&&keys.includes(mark.k))slot=keys.indexOf(mark.k)},
   sound(events){for(const e of events)if(e.type==='shot'||e.type==='wreck'||e.type==='glass')ctx.audio.hit(e.type==='wreck'?'blast':e.type)},
   help:'<p>当前使用二维战术全景。点击选手名称切换跟踪目标，按 P 暂停，用进度条跳转。开启 WebGL 2 后可以使用三维视角和手动练习。</p>',
   dispose(){}}
}
