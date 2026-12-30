import {games,esc,api,icon,modal,notice,$,all,fmt} from '../ui.js'
import {keep} from '../records.js'
import {createGame,seal,film,sample,windowEvents} from './engine.js'
import {demoTree} from './catalog.js'
import {clamp,sideKeys} from './core.js'
import {foley} from './sound.js'
import {receive} from './connect.js'
import {highlights,moments,showBranches,report} from './panels.js'

const controllers={tide:()=>import('./tide-controls.js'),deck:()=>import('./deck-controls.js'),drop:()=>import('./drop-controls.js')}
const loadGame=game=>controllers[game]()
const shell=(rec,manual)=>{
 const g=games[rec.game]
 const rates=rec.game==='tide'?[.5,1,2,4,8,16,32]:manual?[1]:[.25,.5,1,1.5,2,4,8]
 document.body.classList.add('fieldMode')
 return `<section id="liveGame" class="liveGame ${rec.game} ${manual?'hands':''}">
  <div class="matchNav row">
    <div class="actions"><a href="${rec.league?'?page=rank&game='+rec.game:'./'}" class="bare" aria-label="${rec.league?'返回榜单':'返回大厅'}">${icon('back',23)}</a>
      <h1>${g.name}</h1><small>${g.map[rec.map]} · #${rec.seed}</small><span class="matchFlag">${manual?'自由练习':rec.imported?'导入战报':rec.human?'练习回放':rec.league?'模型联赛':rec.builtIn?'示范回放':rec.training?'本机演示':'行为树评测'}</span></div>
    <div class="actions">
      <button class="bare" id="how" title="操作方法" aria-label="操作方法">${icon('info',19)}</button>
      <button class="bare" id="quiet" title="切换音效" aria-label="切换音效">${icon('sound',19)}</button>
      <button class="bare" id="large" title="全屏" aria-label="全屏">${icon('expand',19)}</button>
      <button id="jump" class="btn ghost">${manual?'退出练习':'查看结果'}</button>
    </div>
  </div>
  <div class="playGrid">
   <div class="playMain">
    <section id="fScore"></section>
    <div id="fieldViewport" tabindex="0"><div id="fieldCanvas"></div><div id="floating"></div><div id="curtain" hidden></div></div>
    <div class="playTools row">
     <button class="bare" id="go" title="播放或暂停" aria-label="播放或暂停">${icon('pause')}</button>
     <span id="fTimer">00:00</span>
     <input id="fProgress" aria-label="回放进度" type="range" min="0" max="1" value="0" step="0.01" ${manual?'disabled':''}>
     <span id="fLength"></span>
     ${rates.length>1?'<select id="rate" aria-label="播放速度">'+rates.map(n=>'<option value="'+n+'" '+(n===1?'selected':'')+'>'+n+'×</option>').join('')+'</select>':''}
     <small id="gpu">3D</small>
    </div>
    <div id="commandStrip"></div>
   </div>
   <aside id="toolsRail" class="rail"></aside>
  </div></section>
  <div class="readouts"><section id="branches"></section><section id="moments"></section></div>`
}
function collect(capture,t){
 const rows=capture.events
 return windowEvents(rows,Math.max(0,t-5.6),t)
}
function route(rec,tail){
 history.replaceState(null,'',(rec.builtIn?'?example=':'?saved=')+rec.id+(tail||''))
}
async function gamePlayer(rec,opts,manual=false){
 const {game}=rec,root=$('root'),params=new URLSearchParams(location.search)
 const waiting=manual?'准备练习':'核对战报与决策'
 root.innerHTML='<div class="roomWait"><div class="waitHero"><img src="./'+game+'.webp"><div><h1>'+games[game].name+'</h1><p id="progressLabel">'+waiting+'</p></div></div></div>'
 const loading=loadGame(game)
 let capture=manual?null:await film(rec.tape,p=>{$('progressLabel').textContent=waiting+' · '+Math.round(p)+'%'})
 const module=await loading
 const {tactical}=await import('./tactical.js')
 let done=false,controls,stop=()=>{},items=manual?[]:(module.highlights||highlights)(rec,capture.events)
 function results(){
   if(!capture||done)return
   done=true;stop()
   route(rec,'&result=1')
   report(rec,items,(from,event)=>{
     done=false;route(rec,from?'&at='+from.toFixed(1):'');open(from,false,event)
   },opts.rematch,module.reportExtra?.(rec,capture.events))
 }
 function open(start,practice,event){
   root.innerHTML=shell(rec,practice)
   window.scrollTo(0,0)
   const actions=[],audio=foley(),signal=new AbortController()
   const listen=(node,type,handler,extra={})=>node.addEventListener(type,handler,{...extra,signal:signal.signal})
   const on=(sel,type,fn,extra)=>listen(typeof sel==='string'?$(sel):sel,type,fn,extra)
   const sim=practice?createGame(rec.tape):null
   const rate=$('rate'),button=$('go'),track=$('fProgress')
   let length=practice?(games[game].manualDuration||games[game].duration||1200):rec.result.time
   let t=clamp(start,0,length),speed=Number(rate?.value||1),paused=!practice&&params.has('paused'),request=0,last=0,handoff=0
   let frame=sim?.frame(),view=sim?.frame(),hold=0,previous=t,ended=false,lock=false,oldRate=1
   const setPause=value=>{
     paused=!!value
     button.innerHTML=icon(paused?'play':'pause')
     $('liveGame').classList.toggle('suspended',paused)
     if(paused&&document.pointerLockElement)document.exitPointerLock()
   }
   function seek(time,entry){
     if(practice)return
     t=clamp(time,0,length);previous=t;handoff=0
     controls?.moveTo?.(entry)
     if(entry)setPause(false)
   }
   const ctx={rec,practice,audio,on,world:sim?.world||capture?.world,events:capture?.events,get time(){return t},get paused(){return paused},get length(){return length},setPause,seek,
     get speed(){return speed},setSpeed(v){if(rate){speed=v;rate.value=String(v)}},
     push(command){actions.push(command)},reveal(){return !document.querySelector('dialog[open]')}}
   track.max=String(length);$('fLength').textContent=fmt(length)
   setPause(paused)
   try{
     controls=!practice&&params.get('view')==='radar'?tactical(ctx,false):module.mount(ctx)
   }catch(e){
     if(!practice&&e.code==='NO_WEBGL')controls=tactical(ctx,true)
     else{
       signal.abort();audio.dispose()
       document.body.classList.remove('fieldMode')
       throw e
     }
   }
   controls.moveTo?.(event)
   if(rate)on(rate,'change',()=>speed=+rate.value)
   on(track,'input',()=>seek(+track.value))
   on(button,'click',()=>setPause(!paused))
   on('large','click',async()=>{
     try{if(document.fullscreenElement)await document.exitFullscreen();else await $('liveGame').requestFullscreen()}
     catch{notice('当前浏览器不支持全屏')}
   })
   on('quiet','click',()=>{$('quiet').innerHTML=icon(audio.toggle()?'sound':'mute')})
   function help(){
     if(document.pointerLockElement)document.exitPointerLock()
     const prior=paused
     setPause(true)
     modal(games[game].name+' · 操作方法',controls.help)
     $('modal').addEventListener('close',()=>{if(!ended)setPause(prior)},{once:true})
   }
   on('how','click',help)
   on('jump','click',()=>{
     if(!practice){results();return}
     const prior=paused;setPause(true)
     modal('退出练习？','<p>未结束的练习不会计入评测。</p>','<div class="row right"><button id="stay" class="btn">继续</button><a class="btn danger" href="?game='+game+'&map='+rec.map+'&seed='+rec.seed+'">退出练习</a></div>')
     $('stay').onclick=()=>$('modal').close()
     $('modal').addEventListener('close',()=>setPause(prior),{once:true})
   })
   on(window,'keydown',e=>{
     if(e.repeat||$('modal').open||e.target.matches('input,select,textarea,button')&&e.code==='Space')return
     if(e.code==='KeyP'||(e.code==='Space'&&(!practice||game==='tide'))){e.preventDefault();setPause(!paused)}
     else if(e.code==='KeyH'&&!e.metaKey&&!e.ctrlKey&&game!=='tide')help()
   })
   on(document,'visibilitychange',()=>{last=0;if(document.hidden&&practice)setPause(true)})
   stop=()=>{
     cancelAnimationFrame(request);ended=true
     signal.abort();audio.dispose();controls?.dispose()
     if(document.fullscreenElement)void document.exitFullscreen().catch(()=>{})
     if(document.pointerLockElement)document.exitPointerLock()
     document.body.classList.remove('fieldMode')
   }
   on(window,'pagehide',e=>{if(!e.persisted)stop();else setPause(true)})
   const inputs=[]
   async function save(){
     const tape=seal(sim,rec.players,inputs)
     Object.assign(rec,{finished:Date.now(),tape,result:tape.result})
     items=(module.highlights||highlights)(rec,sim.events)
     try{await keep(rec)}catch{notice('浏览器未保存练习，可导出 JSON')}
     capture=await film(tape)
     results()
   }
   if(practice){
     $('moments').hidden=true
     $('branches').parentElement.hidden=true
   }else moments(rec,items,(time,entry)=>{seek(time,entry);window.scrollTo(0,0)})
   let logTime=-1
   function render(ts){
     if(ended)return
     const dt=last?Math.min(.1,(ts-last)/1000):0
     last=ts;previous=t
     let part=0
     if(practice){
       if(!paused&&!lock)hold+=dt*speed
       while(hold>=sim.dt&&!sim.result){
         const input=controls.input?.(sim)||null
         const action=game==='tide'?(actions.length?{actions:actions.splice(0)}:null):input
         if(action)inputs.push([sim.tick+1,action])
         sim.step(action);hold-=sim.dt
         frame=view;view=sim.frame()
       }
       part=clamp(hold/sim.dt,0,1);t=sim.result?sim.time:Math.max(0,sim.time-sim.dt+hold)
       if(sim.result)frame=view
     }else{
       if(!paused)t=Math.min(length,t+dt*speed)
       ;[frame,view,part]=sample(capture,t)
     }
     const ev=collect(sim||capture,t)
     controls.draw(frame,view,part,t,ev,dt)
     if(previous<t&&!paused)controls.sound?.(ev.filter(e=>e.time>previous),frame)
     if(!practice&&(ts-logTime>290||logTime===-1)){
       const side=controls.side||'blue'
       showBranches(rec,side,controls.log?.(frame,side))
       logTime=ts
     }
     const str=fmt(t);if($('fTimer').textContent!==str)$('fTimer').textContent=str
     track.value=String(t);track.style.setProperty('--filled',100*t/length+'%')
     if((practice?sim.result:t>=length)&&!paused){
       handoff+=dt
       if(handoff>.96&&!lock){
         lock=true
         if(practice){void save().catch(e=>{console.error(e);notice('练习复核失败')})}
         else results()
         return
       }
     }else handoff=0
     request=requestAnimationFrame(render)
   }
   request=requestAnimationFrame(render)
 }
 if(!manual&&params.has('result'))return results()
 open(Number(params.get('at'))||0,manual)
}
export async function watchGame(opts){
 const rec=opts.item||await receive(opts)
 if(rec)await gamePlayer(rec,opts)
}
export async function practice(game,params){
 const g=games[game],m=params.get('map'),v=Number(params.get('seed'))
 const map=Object.hasOwn(g.map,m)?m:g.def,seed=Number.isInteger(v)&&v>=1&&v<=2147483647?v:g.seed
 const n=Number(params.get('count'))
 const keys=sideKeys(g.maxSeats&&Number.isInteger(n)&&n>=2&&n<=g.maxSeats?n:g.maxSeats||2),players={},tactics={}
 for(const [i,k] of keys.entries()){
   tactics[k]=i===0?null:demoTree(game,i)
   players[k]=i===0?'我方':tactics[k].title
 }
 const id=Array.from(crypto.getRandomValues(new Uint8Array(12)),v=>v.toString(16).padStart(2,'0')).join('')
 return gamePlayer({id,game,map,seed,players,created:Date.now(),human:true,tape:{game,map,seed,players,tactics,human:true}},{},true)
}
