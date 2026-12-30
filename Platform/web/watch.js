import {$,all,esc,api,icon,modal,notice,games,sides,sideName,reason,fmt,latency,download} from './ui.js'
import {keep,scoreText,pairSummary,replayHome} from './records.js'
import {makeScene,shot,invoice} from './viewers.js'

const update=(id,text)=>{const el=$(id);if(el&&el.textContent!==String(text))el.textContent=text}
const badge=r=>r.league?'模型联赛':r.imported?'导入战报':r.training?'内置演示':r.game==='arc'?'逐回合决策':'赛前战术'
const btn=(id,title,i='',style='')=>`<button id="${id}" type="button" class="btn ${style}">${i?icon(i,16):''}${title}</button>`
const glyph=(id,title,i)=>`<button id="${id}" aria-label="${title}" title="${title}" type="button" class="bare">${icon(i,19)}</button>`
const corner=k=>`<div class="fighter ${k}" id="${k}Fighter">
 <div class="identity row"><b id="${k}Label"></b><span id="${k}Life"></span></div>
 <div class="track"><i id="${k}HP"></i></div>
 <div class="status"><span id="${k}Value"></span><div class="meter"><span id="${k}Points"></span></div><small id="${k}Guard"></small></div>
 </div>`
function shell(rec,replay){
 const g=games[rec.game]
 document.title=g.name+(replay?' · 对局回放':' · 实时观战')+' · GameBench'
 document.body.classList.add('viewing')
 $('root').innerHTML=`<section id="watching">
   <div class="topGame row">
    <div><a href="${replayHome(rec)}" class="bare" aria-label="${rec.league?'返回榜单':'返回大厅'}">${icon('back',22)}</a><h2>${g.name}</h2>
    <span>${g.map[rec.map]} · #${rec.seed}</span><em id="sessionBadge">${badge(rec)}</em></div>
    <div class="actions">${glyph('quiet','音效','sound')}${glyph('large','全屏','expand')}
      ${btn('jump','查看结果','medal','ghost')}${btn('stop','停止对局','','ghost')}</div>
   </div>
   <div id="viewport" class="${rec.game}">
    <div class="screen" id="screen"></div>
    <div class="scoreHud">${corner('blue')}<div class="mid"><strong id="round"></strong><span id="wind"></span></div>${corner('red')}</div>
    <div id="message" role="status" hidden></div>
    <div id="boardError" hidden></div>
    <div id="waiting"><i class="spinner"></i>正在布置战场</div>
   </div>
   <div class="tools row">
    <div class="actions">${glyph('go','暂停画面','pause')}<span id="timer"></span></div>
    <input id="progress" aria-label="对局回放时间" type="range" min="0" max="1" step="0.01" value="0">
    <select id="rate" aria-label="播放速度">${(rec.game==='lane'?[1,2,4,8,16]:[.5,1,1.5,2,4]).map(v=>`<option value="${v}">${v}×</option>`).join('')}</select>
    <span id="gpu"></span>
   </div>
   <div class="decision row" aria-live="polite">
     <span class="flag" id="phase"></span><strong id="what"></strong><span id="cost"></span>
   </div>
 </section>
 <section class="below"><div class="sectionHead row"><h2>${rec.game==='arc'?'行动记录':'评测进度'}</h2><span id="source">${replay?'回放不请求接口':'正在连接'}</span></div><div id="journal"></div></section>`
 for(const k of sides)update(k+'Label',rec.players[k])
 $('jump').hidden=!replay;$('stop').hidden=replay
}
function logTable(rec,rows,full){
 if(!rows?.length)return '<p class="hint">等待第一发炮击。</p>'
 return `<div class="shots">${(full?[...rows]:[...rows].reverse()).map(row=>{
   const a=row.action
   return `<button data-turn="${row.turn}" class="shot">
    <small>${String(row.turn).padStart(2,'0')}</small>
    <b class="${row.side}">${esc(rec.players[row.side])}</b>
    <span class="move">${shot(a)}<small>${invoice(row.bill)}</small></span>
    <span class="loss">−${row.damage} HP<small>${row.heal?'回复 '+row.heal+' HP':row.drop?'击落一层':row.blocked?'挡下 '+row.blocked+' 点':'造成伤害'}</small></span>
    <span class="after">${row.hp.join(' / ')}<small>蓝方 / 红方生命</small></span>
    <span class="ms">${row.ms!=null?latency(row.ms):'—'}<small>响应时间</small></span>
    ${icon('play',15)}
    </button>`}).join('')}</div>`
}
function seatStats(rec){
 return `<section class="seats">${sides.map(k=>{
 const st=rec.stats?.[k]
 const b=rec.tape?.tactics?.[k]
 return `<div class="well stats"><div class="row"><b class="${k}">${esc(rec.players[k])}</b><small>${st?st.error?'等待重试':st.valid?'已提交 · '+latency(st.ms):'等待提交':'已归档'}</small></div><p>${b?esc(b.title)+' · '+b.roles[rec.map].rules.length+' 条规则':rec.tape?'已有历史动作':'正在准备镜像战术'}</p></div>`
 }).join('')}</section>`
}
function finalReport(rec,events,play,rematch){
 const arc=rec.game==='arc',r=rec.result,k=r.winner,t=rec.tape,draw=k==='draw'
 const g=games[rec.game],score=t.score
 const fields=arc?[['hp','剩余生命'],['dealt','累计伤害'],['flights','飞行次数'],['pickups','拾取补给'],['hits','命中回合'],['ap','累计消耗 AP']]:[['kills','英雄击杀'],['cs','补刀数'],['damage','对英雄伤害'],['earned','累计金币'],['deaths','阵亡次数'],['towerDamage','对塔伤害']]
 const stats=side=>{
   const rows=events.filter(row=>row.side===side)
   const st=rec.stats?.[side]
   const value=arc?score[side]:score.find(s=>s.side===side)
   return {...value,ap:rows.reduce((n,q)=>n+q.bill.total,0),requests:st?.requests??rows.reduce((n,q)=>n+(q.attempts||1),0),time:st?.ms??rows.reduce((n,q)=>n+q.ms,0)}
 }
 const a=stats('blue'),b=stats('red')
 if(!rec.imported&&a.requests&&b.requests)fields.push(['requests','接口请求'],['time',rec.builtIn?'有效回复耗时':'累计接口耗时'])
 const cell=(o,id)=>id==='time'?latency(o[id]):Math.round(o[id]??0).toLocaleString('zh-CN')
 const headline=draw?'双方平局':esc(rec.players[k])+' 获胜'
 document.title=g.name+' · 评测结果 · GameBench'
 document.body.classList.remove('viewing')
 $('root').innerHTML=`<article class="report">
 <div class="crumb"><a href="${replayHome(rec)}">${icon('back',17)}${rec.league?'返回榜单':'游戏大厅'}</a><span>/</span>${g.name}<span>/</span>评测结果</div>
 <section class="resultHero ${draw?'tie':k}"><div class="trophy"><img src="./cup.webp" alt=""></div>
 <div class="outcome"><small>${g.map[rec.map]} · #${rec.seed} · ${badge(rec)}</small><h1>${headline}</h1>
 <p>${draw?'':sideName(k)+' · '}${reason[r.reason]} · ${scoreText(rec)} · 回放已复核</p></div>
 <div class="actions">${btn('replay','回放整局','replay','ghost')}${btn('again','换边再赛','swap','accent')}</div></section>
 <div class="sectionHead row"><h2>双方表现</h2><div class="actions"><button class="textBtn" id="export">${icon('downfile',17)}导出 JSON</button><a href="?game=${rec.game}&map=${rec.map}&seed=${rec.seed}">新建评测${icon('right',16)}</a></div></div>
 <div id="pairSummary"></div>
 <div class="scoreCard"><div class="pair"><strong class="blue">${esc(rec.players.blue)}</strong><em>VS</em><strong class="red">${esc(rec.players.red)}</strong></div>
 ${fields.map(([id,label])=>{
   const x=a[id]||0,y=b[id]||0,z=Math.max(1,x,y)
   return `<div class="pair metric"><span>${cell(a,id)}<i><b style="width:${100*x/z}%"></b></i></span><small>${label}</small><span><i><b style="width:${100*y/z}%"></b></i>${cell(b,id)}</span></div>`
 }).join('')}</div>
 <div class="sectionHead row"><h2>${arc?'逐回合复盘':'双方战术'}</h2><small>${arc?'点击某一行，从该回合开始播放':'战术提交后由裁判引擎执行'}</small></div>
 ${arc?logTable(rec,events,true):seatStats(rec)}
 <p class="hint">${rec.training?'本局使用了内置演示接口，成绩仅供试跑。':arc?'每次行动独立请求当前一方的接口。回放重现已提交动作，省略等待时间。':'双方按相同节拍决策。接口用时只计算赛前准备。'}</p>
 </article>`
 void pairSummary(rec,$('pairSummary'))
 $('replay').onclick=()=>play(0)
 $('export').onclick=()=>download(t,rec.league&&rec.id)
 $('again').onclick=()=>rematch(rec,true)
 all('[data-turn]').forEach(n=>n.onclick=()=>play(+n.dataset.turn))
 window.scrollTo(0,0)
}
function retryView(snapshot,submit,edit){
 const box=$('boardError')
 if(!box.hidden)return
 box.hidden=false
 box.innerHTML=`<div><h2>本次请求未完成</h2><p>${sides.filter(k=>snapshot.stats[k].error).map(k=>sideName(k)+' · '+esc(snapshot.stats[k].error)).join('<br>')}</p>
 <p>已保留当前进度，不会自动代打或判负。</p>
 <div class="actions">${btn('edit','修改接口')}${btn('retry','原地重试','replay','accent')}</div></div>`
 $('retry').onclick=()=>submit({})
 $('edit').onclick=()=>edit(snapshot,submit)
}
export async function watchGame(opts){
 const {link,item,clear,rematch,editFailed}=opts
 const rpc=(path='',body)=>api('/'+link.id+path,{token:link.token,body})
 const base=item||await rpc()
 const arc=base.game==='arc',rec={...base,training:(item?.training||link?.training||false)}
 let state=base,stored=item||null,live=!!link,dead=false,interval=0,delayed=0,lastTime=0,shownEnd=0,fullyReady=false,lastCount=-1
 shell(rec,!live)
 const controls=all('#watching button,#watching input,#watching select')
 controls.forEach(el=>el.disabled=true)
 let scene
 try{scene=await makeScene(rec,$('screen'))}
 catch(e){
   document.body.classList.remove('viewing')
   if(live){try{await rpc('/stop',{});clear()}catch{}}
   throw e
 }
 controls.forEach(el=>el.disabled=false)
 const after=()=>{
   scene.dispose();document.body.classList.remove('viewing')
   if(document.fullscreenElement)document.exitFullscreen().catch(()=>{})
   clearTimeout(interval);cancelAnimationFrame(delayed);dead=true
   window.removeEventListener('keydown',key)
 }
 $('rate').value=String(scene.rate)
 $('rate').onchange=()=>scene.rate=Number($('rate').value)
 $('waiting').hidden=true
 $('large').onclick=async()=>{
  try{if(document.fullscreenElement)await document.exitFullscreen();else await $('watching').requestFullscreen()}
  catch{notice('当前浏览器不支持全屏')}
 }
 const sound=async v=>{
   await scene.sound(v)
   if($('quiet')){$('quiet').innerHTML=icon(scene.audioOn?'sound':'mute',19);$('quiet').title=scene.audioOn?'关闭音效':'开启音效'}
 }
 sound(true)
 $('quiet').onclick=()=>sound(!scene.audioOn)
 const stopNow=async()=>{
   if(!live)return
   try{
     const q=await rpc('/stop',{})
     if(q.phase==='done'){notice('比赛已结束，正在获取结算');return}
   }catch(e){notice('未确认停止，请检查连接后重试。'+e.message);return}
   clear();after();rematch(rec,false)
 }
 $('stop').onclick=()=>{
   modal('停止这场对局？','<p>停止后不再请求下一步。已向服务发送的请求仍可能产生费用。</p>',`<div class="row right">${btn('cancel','继续观战')}${btn('confirm','停止对局','','danger')}</div>`)
   $('cancel').onclick=()=>$('modal').close()
   $('confirm').onclick=()=>{$('modal').close();stopNow()}
 }
 function goTurn(n){
   scene.seek(scene.entries[n-1]?.at||0)
   scene.frozen=false;shownEnd=0
 }
 const results=()=>{
   if(!stored||dead)return
   after()
   history.replaceState(null,'',(item?.builtIn?'?example=':'?saved=')+rec.id+'&result=1')
   finalReport(stored,scene.log||[],turn=>{
      const u=item?.builtIn?'?example='+item.id:'?saved='+rec.id
      history.replaceState(null,'',u+(turn?'&turn='+turn:''))
      window.scrollTo(0,0)
      void watchGame({...opts,item:stored,link:null})
   },rematch)
 }
 $('jump').onclick=results
 function log(){
   const readyRows=arc?scene.entries.filter(e=>e.at+e.last<=scene.t).length:0
   const n=arc?readyRows:state.stats?.blue?.valid+state.stats?.red?.valid
   if(lastCount===n&&arc)return
   lastCount=n
   $('journal').innerHTML=arc?logTable(rec,scene.log.slice(0,readyRows),false):seatStats({...rec,stats:state.stats,tape:stored?.tape})
   all('[data-turn]').forEach(node=>node.onclick=()=>{goTurn(+node.dataset.turn);window.scrollTo({top:0,behavior:'smooth'})})
 }
 function complete(record){
   scene.setTape(record.tape)
   stored=record;live=false;fullyReady=true
   $('boardError').hidden=true;$('stop').hidden=true;$('jump').hidden=false
   update('source',item?'动作回放 · 不调用接口':'提交完成 · 已复核')
   log()
 }
 async function submit(changes,training=false){
   try{
    if(!live)return
    const q=await rpc('/retry',changes)
    if(Object.keys(changes).length)link.previous=null
    if(training){
      rec.training=link.training=true
      update('sessionBadge',badge(rec))
    }
    opts.refreshLink?.()
    state=q
    $('boardError').hidden=true
    clearTimeout(interval)
    interval=setTimeout(poll,100)
    return true
   }catch(e){notice(e.message);return false}
 }
 async function poll(){
   if(!live||dead)return
   try{
     const q=state=await rpc()
     if(dead)return
     if(arc)scene.append(q.journal)
     log()
     if(q.phase==='done'){
       const tape=await rpc('/tape')
       if(dead)return
       if($('confirm')&&$('modal').open)$('modal').close()
       const {id,game,map,seed,created,players,finished,result,stats}=q
       const save={id,game,map,seed,created,players,finished,result,stats,tape,training:rec.training,previous:link.previous||null}
       complete(save)
       try{
         await keep(save);clear()
         if(!dead)history.replaceState(null,'','?saved='+save.id)
       }catch{notice('无法保存浏览器记录，可以在结算页导出 JSON')}
       return
     }
     if(q.phase==='stopped'||q.phase==='unscored'){
       clear();after()
       $('root').innerHTML=`<div class="empty"><h2>本局未计分</h2><p>${esc(q.notice||'对局已停止')}</p>${btn('back','返回配置')}</div>`
       $('back').onclick=()=>rematch(rec,false);return
     }
     if(q.phase==='retry'){retryView(q,submit,editFailed);return}
     update('source',q.phase==='simulating'?'复核中路对局':'已调用 '+sides.reduce((n,k)=>n+q.stats[k].requests,0)+' 次接口')
     interval=setTimeout(poll,520)
   }catch(e){
     if(dead)return
     if(e.status===404){
       clear();after()
       $('root').innerHTML='<div class="empty"><h2>对局已过期或服务已重启</h2><p>可以在对局记录中查看已保存的比赛。</p><a class="btn ghost" href="?page=history">查看对局记录</a></div>'
       return
     }
     notice('连接中断，保留当前画面。'+e.message)
     interval=setTimeout(poll,3500)
   }
 }
 if(item){
   complete(item)
   const p=new URLSearchParams(location.search)
   if(p.has('turn')&&arc)goTurn(+p.get('turn'))
   if(p.has('paused'))scene.frozen=true
   if(p.has('result')){results();return}
 }else void poll()
 function toggle(){
   if(scene.ended){scene.seek(0);shownEnd=0;scene.frozen=false}
   else scene.frozen=!scene.frozen
 }
 $('go').onclick=toggle
 $('progress').oninput=e=>{scene.seek(+e.target.value);shownEnd=0}
 function key(e){
   if(!dead&&e.code==='Space'&&!e.repeat&&!$('modal').open&&!e.target.matches('input,button,select,textarea')){
     e.preventDefault();toggle()
   }
 }
 window.addEventListener('keydown',key)
 const drawUI=()=>{
   if(arc)log()
   const {players,side,center,wind,sub,gpu,text,bill}=scene.info()
   for(const [i,k] of sides.entries()){
     const p=players[i]
     update(k+'Life',Math.ceil(p.hp)+' / '+p.max)
     update(k+'Value',p.status);update(k+'Guard',p.extra)
     $(k+'Fighter').classList.toggle('on',k===side)
     $(k+'HP').style.width=(Math.max(0,p.hp)/p.max*100)+'%'
     $(k+'Points').style.width=p.value+'%'
   }
   update('round',center);update('wind',arc?'风 '+(wind<0?'← ':wind>0?'→ ':'')+Math.abs(wind).toFixed(1):sub)
   update('gpu',gpu?'3D':'2D')
   const wait=scene.waiting&&!fullyReady
   const busy=state.stats?sides.filter(k=>state.stats[k].waiting):[]
   const who=arc?rec.players[side]:'中路对决'
   const phase=wait?(state.phase==='retry'?'等待重试':state.phase==='simulating'?'复核中':arc?'等待决策':'赛前准备'):scene.frozen?'已暂停':scene.ended?'对局结束':item?'回放中':'对局中'
   const sec=Math.max(0,...busy.map(k=>Math.floor((Date.now()-state.stats[k].waiting)/1000)))
   const message=wait?(arc?who+' 正在选择行动':state.phase==='simulating'?'双方战术已就绪，正在演算对局':busy.length===1?rec.players[busy[0]]+' 正在准备战术':'双方正在准备战术'):''
   update('phase',phase)
   update('what',wait?state.phase==='retry'?'已保留进度':message:arc?who+' · '+(text||'本局结束'):text)
   update('cost',wait?(busy.length?'已等待 '+sec+' 秒':''):bill)
   $('message').hidden=!wait||state.phase==='retry'||scene.frozen
   if(!$('message').hidden)update('message',message+' · '+sec+' s')
   $('progress').max=String(Math.max(.001,scene.duration))
   $('progress').value=scene.t
   $('progress').disabled=scene.duration===0
   $('progress').style.setProperty('--filled',100*scene.t/(scene.duration||1)+'%')
   const livePause=scene.frozen||scene.ended
   if($('go').dataset.pause!==String(livePause)){
     $('go').dataset.pause=String(livePause);$('go').innerHTML=icon(livePause?'play':'pause',18)
     $('go').title=livePause?'继续播放':'暂停画面，后台对局继续'
     $('go').setAttribute('aria-label',livePause?'继续播放':'暂停画面')
   }
   update('timer',fmt(scene.t)+(fullyReady?' / '+fmt(scene.duration):''))
 }
 let lastUI=0
 function frame(ms){
   if(dead){window.removeEventListener('keydown',key);return}
   const dt=Math.min(.1,Math.max(0,ms-lastTime)/1000)
   if(ms-lastTime>(scene.waiting||scene.frozen?32:4)){
     lastTime=ms;scene.tick(dt,ms)
     if(ms-lastUI>65){drawUI();lastUI=ms}
     if(scene.ended&&!scene.frozen){
       if(!shownEnd)shownEnd=ms
       if(ms-shownEnd>1430){window.removeEventListener('keydown',key);results();return}
     }
   }
   delayed=requestAnimationFrame(frame)
 }
 delayed=requestAnimationFrame(frame)
}
