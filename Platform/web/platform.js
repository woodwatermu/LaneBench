import {bindRoster,rosterCount,rosterOption,seating} from './field/roster.js'
import {sideKeys} from './field/core.js'
import {isField,cards,demoTree} from './field/catalog.js'
import {localEditor,switchLocal,showRules} from './field/builder.js'
import {$,all,esc,api,icon,modal,notice,games,protocols,sides,sideName,assets} from './ui.js'
import {guide} from './guide.js'
import {lobby} from './lobby.js'
import {historyPage,getFeatured,getLocal,keep} from './records.js'
let params=new URLSearchParams(location.search)
const ROOT=$('root')
const fullStyle=$('fullStyle')
if(fullStyle){
 // The lobby already has every rule it needs. Activate the preloaded
 // stylesheet before switching to an in-page match configuration.
 fullStyle.addEventListener('load',()=>{if(fullStyle.sheet)$('lobbyStyle')?.remove()})
 fullStyle.rel='stylesheet'
}
all('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon,el.closest('#base')?14:19))
const hosted=location.protocol==='https:'
if(hosted){
 const badge=document.querySelector('#mast .online')
 if(badge)badge.innerHTML='<i></i>云端服务在线'
}
const demoUrls=['alpha','beta'].map(k=>new URL('./agents/'+k,location.href).href)
function isDemo(value){
 try{
   const u=new URL(value)
   return (hosted?u.origin===location.origin:u.protocol==='http:'&&['127.0.0.1','localhost'].includes(u.hostname)&&u.port===location.port)&&
     demoUrls.some(v=>new URL(v).pathname===decodeURIComponent(u.pathname))
 }catch{return false}
}
export const demo=()=>sides.map((side,i)=>({endpoint:demoUrls[i],name:i?'岩甲':'疾风',key:'',model:'',protocol:'agent'}))
const examples={agent:hosted?'https://agent.example/act':'http://127.0.0.1:8000/act',chat:'https://provider.example/v1',messages:'https://provider.example/v1/messages',responses:'https://provider.example/v1/responses'}
function active(k){
 for(const a of all('#mast nav a')){
  a.classList.toggle('active',a.id===k)
  if(a.id===k)a.setAttribute('aria-current','page')
  else a.removeAttribute('aria-current')
 }
 document.title=$(k).textContent.trim()+' · GameBench'
}
function openCard(event){
 if(fullStyle&&!fullStyle.sheet)return
 if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.altKey||event.shiftKey)return
 const card=event.target.closest('#library a.gameCard, #spot a[href^="?game="]')
 if(!card||card.target||card.hasAttribute('download'))return
 const url=new URL(card.href),game=url.searchParams.get('game')
 if(url.origin!==location.origin||url.pathname!==location.pathname||!Object.hasOwn(games,game))return
 event.preventDefault()
 window.history.pushState(null,'',url)
 params=url.searchParams
 setup(game)
 window.scrollTo(0,0)
 ROOT.focus({preventScroll:true})
}
async function home(){
 // The form and its handlers are already loaded. Keep ordinary links as a
 // fallback before hydration, for new tabs and for the browser's context menu.
 ROOT.addEventListener('click',openCard)
 if($('lobbyData')&&'serviceWorker' in navigator){
  navigator.serviceWorker.register('./lobby-worker.js').catch(()=>{})
 }
 await lobby(activeRoom())
 if(!$('movies')||$('lobbyData'))return
 try{
   const media=await fetch('./media.json').then(r=>r.json())
   for(const [id,title] of [['新游戏','三款新游戏实录'],['全流程','平台全流程'],['炮战','3D 炮战实录'],['short','42 秒预览']]){
     if(!media.includes(id))continue
     const a=document.createElement('a')
     a.href=id==='short'?'./42秒实录.mp4':'./'+id+'录像/index.html'
     a.className='helpLink';a.innerHTML=icon('play',13)+title+icon('diagonal',13)
     a.target='_blank';a.rel='noopener'
     $('movies')?.append(a)
   }
 }catch{ /* Standalone code distributions have no video files. */ }
}
function sensor(k,seat={}){
 const proto=seat.protocol||'agent'
 return `<section class="seat ${k}" id="${k}Panel">
 <div class="row seatTop"><h2>${sides.includes(k)?'<img class="mascot" src="'+assets+'bot-'+k+'.webp" width="44" height="44" alt="">':'<i>'+icon('bot',21)+'</i>'}${sideName(k)}</h2><span id="${k}Order"></span></div>
 <div class="fieldPair"><label>显示名称<input id="${k}Name" autocomplete="off" maxlength="28" placeholder="留空使用模型名" value="${esc(seat.name)}"></label>
 <label>接口协议<select id="${k}Type">${Object.entries(protocols).map(([id,title])=>`<option value="${id}" ${proto===id?'selected':''}>${title}</option>`).join('')}</select></label></div>
 <label>Endpoint <span class="req">*</span><input id="${k}Endpoint" name="${k}-endpoint" type="url" placeholder="${examples[proto]}" value="${esc(seat.endpoint)}" maxlength="2048" required spellcheck="false" autocomplete="off" autocapitalize="off"></label>
 <label>模型 <small id="${k}Optional">${proto==='agent'?'选填':'*'}</small><input id="${k}Model" value="${esc(seat.model)}" placeholder="模型名称或 ID" spellcheck="false" autocomplete="off" autocapitalize="off" maxlength="160"></label>
 <label>API Key <small>选填</small><span class="secret"><input id="${k}Key" type="password" placeholder="无需鉴权时留空" autocomplete="new-password" autocapitalize="off" spellcheck="false" maxlength="4096"><button class="bare reveal" type="button" data-eye="${k}" aria-label="显示${sideName(k)}密钥">${icon('eye')}</button></span></label></section>`
}
function fill(k,p){
 $(k+'Endpoint').setCustomValidity('')
 if(p.book)$(k+'Panel').querySelector('.localTree')?.setBook(p.book)
 $(k+'Name').value=p.name||'';$(k+'Type').value=p.protocol||'agent';$(k+'Endpoint').value=p.endpoint||''
 $(k+'Model').value=p.model||'';$(k+'Key').value=p.key||''
 mark(k)
}
function mark(k){
 if(switchLocal(k))return
 const v=$(k+'Type').value
 $(k+'Name').placeholder=$(k+'Model').value.trim().slice(0,28)||'留空使用模型名'
 $(k+'Model').required=v!=='agent'
 $(k+'Optional').textContent=v==='agent'?'选填':'*'
 $(k+'Optional').classList.toggle('req',v!=='agent')
 $(k+'Endpoint').placeholder=examples[v]
 $(k+'Key').type='password'
 const b=document.querySelector('[data-eye='+k+']')
 b.innerHTML=icon('eye');b.setAttribute('aria-label','显示'+sideName(k)+'密钥')
}
function wires(k){
 $(k+'Type').onchange=()=>mark(k)
 $(k+'Model').oninput=()=>{$(k+'Name').placeholder=$(k+'Model').value.trim().slice(0,28)||'留空使用模型名'}
 const b=document.querySelector('[data-eye='+k+']')
 b.onclick=()=>{
  const input=$(k+'Key'),visible=input.type!=='text'
  input.type=visible?'text':'password';b.innerHTML=icon(visible?'off':'eye')
  b.setAttribute('aria-label',(visible?'隐藏':'显示')+sideName(k)+'密钥')
 }
 $(k+'Endpoint').oninput=()=>{
   $(k+'Endpoint').setCustomValidity('')
   if($(k+'Key').value){
     $(k+'Key').value=''
     mark(k)
     notice('接口地址已更改，请按需重新填写密钥')
   }
 }
 mark(k)
}
function read(k){
 const value=s=>$(k+s).value.trim()
 if(value('Type')==='book')return {name:value('Name'),protocol:'book',book:$(k+'Panel').querySelector('.localTree').book}
 return {name:value('Name'),endpoint:value('Endpoint'),protocol:value('Type'),model:value('Model'),key:value('Key'),timeout:Number($('timeout')?.value||300)}
}
const limit=sec=>`<select id="timeout" aria-label="每次请求的等待时间">${[[30,'30 秒'],[90,'90 秒'],[180,'3 分钟'],[300,'5 分钟'],[600,'10 分钟'],[900,'15 分钟']].map(([k,v])=>`<option value="${k}" ${k===sec?'selected':''}>${v}</option>`).join('')}</select>`
function resume(){
 try{const s=JSON.parse(sessionStorage.getItem('gamebench-seat'));return s?.id&&/^[\da-f]{24}$/.test(s.id)?s:null}catch{return null}
}
const setLink=value=>{try{if(value)sessionStorage.setItem('gamebench-seat',JSON.stringify(value));else sessionStorage.removeItem('gamebench-seat')}catch{}}
async function activeRoom(){
 const link=resume()
 if(!link)return null
 const id=link.id,options={token:link.token}
 try{
   const q=await api('/'+id,options)
   if(q.phase==='done'){
     const {game,map,seed,created,players,finished,result,stats}=q
     const tape=await api('/'+id+'/tape',options)
     await keep({id,game,map,seed,created,players,finished,result,stats,tape,training:!!link.training,localBooks:!!link.localBooks,previous:link.previous||null})
   }else if(!['stopped','unscored'].includes(q.phase))return link
 }catch(e){if(e.status!==404)return link}
 if(resume()?.id===id)setLink(null)
 return null
}
let memory=null
function setup(game,form=memory,prior=null){
 $('toast').hidden=true
 const arc=game==='arc',g=games[game],field=isField(game)
 active('games')
 document.title=g.name+' · 配置对局 · GameBench'
 const multi=!!g.maxSeats,count=multi?rosterCount(g,form,params):2,sides=sideKeys(count)
 let roster=null
 const map=form?.map??params.get('map'),seed=Number(form?.seed??params.get('seed'))
 const selection=Object.hasOwn(g.map,map)?map:g.def
 ROOT.innerHTML=`<section class="config ${multi?'rosterConfig':''}">
 <div class="crumb"><a href="./">${icon('back',17)}游戏大厅</a><span>/</span>配置对局<a class="boardJump" href="?page=rank&game=${game}">${icon('medal',17)}本游戏榜单</a></div>
 <div class="row gameTitle">
  <div><img src="${assets}sm-${game}.webp" alt=""><div><h1>${g.name}<small>${g.mode}</small></h1><p>${field?g.desc:arc?'轮到一方时才调用它的接口。每回合有 100 行动点，飞行消耗 40 点。':'双方在开局前各提交一份行为书。先补刀 100 个小兵或击杀对方 2 次获胜。'}</p></div></div>
  <div class="actions">${field?'<button type="button" class="helpLink" id="rules">'+icon('book')+'参赛规则</button>':''}<a id="practice" class="helpLink" href="#" target="_blank" rel="noopener">${icon('game')}自由练习${icon('diagonal',15)}</a></div>
 </div>
 ${field?'<div class="briefLine">'+icon('bot',16)+'<span>每位 Agent 开局前收到规则并提交一次行为树。裁判执行全部操作。</span><button class="textBtn" type="button" id="localPair">使用本地行为树 '+icon('right',14)+'</button></div>':''}
 <form id="configForm" autocomplete="off">
  <section class="options">
    <label class="scene">${icon(arc||field?'map':'user',16)}${arc||field?'战场':'镜像职业'} <select id="map">${Object.entries(g.map).map(([id,name])=>`<option value="${id}" ${id===selection?'selected':''}>${name}</option>`).join('')}</select></label>
    <label>种子<span class="seed"><input id="seed" type="number" min="1" max="2147483647" value="${Number.isInteger(seed)&&seed>0&&seed<2147483648?seed:g.seed}" required><button class="bare" type="button" id="roll" title="随机种子" aria-label="随机种子">${icon('dice')}</button></span></label>
    ${multi?rosterOption(count,g.maxSeats):''}
    <label>响应时限${limit(form?.blue?.timeout||300)}</label>
  </section>
  <div class="row formTitle"><h2>参赛接口</h2><div class="actions"><button class="textBtn" type="button" id="demo">${icon('bolt',16)}填入演示接口</button><button type="button" id="swap" class="textBtn" ${multi?'hidden':''}>${icon('swap',18)}交换双方</button></div></div>
  <section class="seats">${multi?seating(sides):''}${sides.map(k=>sensor(k,form?.[k])).join('')}</section>
  <aside id="hint" role="alert" hidden></aside>
  <div class="row kickoff"><div>${icon('shield',18)}<span id="privacy">密钥仅用于本局，不会写入评测记录。</span></div>
  <button id="start" class="btn accent" type="submit">${icon('play',17)}开始游戏</button></div>
 </form></section>`
 const hint=$('hint')
 for(const k of sides){
   if(field)localEditor(game,k,form?.[k])
   wires(k);if(form?.[k])fill(k,form[k])
   $(k+'Order').textContent=arc?(k==='blue'?'先手':'后手'):(k==='blue'?'左侧出生':'右侧出生')
 }
 const practice=()=>{
   const u=new URL('/',location.origin)
   if(field){
     u.pathname=location.pathname
     u.search=new URLSearchParams({game,map:$('map').value,seed:$('seed').value,practice:1})
     if(multi)u.searchParams.set('count',String(count))
   }else if(arc){
     if(hosted)u.hostname='arc.'+location.hostname
     else u.port=location.port==='4180'?'4181':String(Number(location.port)+1)
     u.search=new URLSearchParams({map:$('map').value,seed:$('seed').value,flight:1})
   }else u.search=new URLSearchParams({practice:'1',hero:$('map').value,seed:$('seed').value})
   $('practice').href=u.href
 }
 practice();$('map').onchange=practice;$('seed').oninput=practice
 $('roll').onclick=()=>{$('seed').value=Math.floor(Math.random()*99000)+1;practice()}
 const previous=p=>prior&&prior.game===p.game&&prior.seed===p.seed&&prior.map===p.map&&
   sides.every(k=>['endpoint','protocol','model','name'].every(field=>p[k][field]===form[k][field])&&JSON.stringify(p[k].book)===JSON.stringify(form[k].book))?prior.id:null
 const training=()=>sides.some(k=>$(k+'Type').value!=='book'&&isDemo($(k+'Endpoint').value.trim()))
 const privacy=()=>{
   roster?.update()
   $('privacy').textContent=sides.every(k=>$(k+'Type').value==='book')?'所选行为树由裁判直接执行，不调用模型。':training()?'包含内置演示接口，结果会单独标记。':hosted?'云端仅支持公网 HTTPS 接口。密钥经本平台转发，不写入战报。':'密钥仅用于本局，不会写入评测记录。'
 }
 if(multi){
   const resize=n=>{
     const active=Object.fromEntries(sides.map(k=>[k,read(k)]))
     setup(game,{...form,...active,count:n,map:$('map').value,seed:$('seed').value,game})
   }
   roster=bindRoster(game,sides,{read,fill,privacy,resize})
 }
 if(field){
   $('rules').onclick=()=>showRules(game)
   $('localPair').onclick=()=>{sides.forEach((k,i)=>fill(k,{protocol:'book',book:demoTree(game,i)}));privacy();hint.hidden=true}
 }
 $('demo').onclick=()=>{sides.forEach((k,i)=>fill(k,{...demo()[i%2],...(field?{name:demoTree(game,i).title}:{})}));hint.hidden=true;privacy();notice('已为 '+count+' 个席位填入本机演示接口，不消耗模型额度')}
 $('swap').onclick=()=>{const a=read('blue'),b=read('red');fill('blue',b);fill('red',a);privacy();notice('双方接口与名称已交换')}
 privacy()
 $('configForm').oninput=()=>{hint.hidden=true;privacy()}
 $('configForm').onsubmit=async e=>{
   e.preventDefault()
   if(roster&&!roster.valid())return
   const payload={game,map:$('map').value,seed:+$('seed').value,...(multi?{count}:{}),...Object.fromEntries(sides.map(k=>[k,read(k)]))}
   for(const k of sides){
     if(payload[k].protocol==='book')continue
     const u=$(k+'Endpoint')
     if(!/^https?:\/\//i.test(u.value.trim())){roster?.choose(k);u.setCustomValidity('请输入完整的 HTTP 或 HTTPS 地址');u.reportValidity();return}
   }
   const a=$('start');a.disabled=true;a.textContent='正在连接…'
   try{
     // Keep the current room reachable until it finishes or is explicitly stopped.
     const pending=resume()&&await activeRoom()
     if(pending){
       const next=new URLSearchParams({game,map:payload.map,seed:payload.seed})
       modal('上局仍在进行','<p>上局可能还在请求接口。你可以继续观战或停止上局，也可以另开标签页配置新对局。新标签页不会携带接口和密钥。</p>',
         '<div class="row right actions"><a class="btn ghost" target="_blank" rel="noopener" href="?'+next+'">另开标签页</a><a class="btn accent" id="resumeFirst" href="?live='+pending.id+'">继续观战</a></div>')
       a.disabled=false;a.innerHTML=icon('play')+'开始游戏'
       return
     }
     const auth=await api('',{body:payload})
     $('toast').hidden=true
     memory=payload
     const link={...auth,game,localBooks:sides.every(k=>payload[k].protocol==='book'),training:training(),previous:previous(payload)}
     setLink(link)
     window.history.pushState(null,'','?live='+link.id)
     window.scrollTo(0,0)
     await watch(link)
   }catch(e){if(a.isConnected){hint.hidden=false;hint.textContent=e.message;a.disabled=false;a.innerHTML=icon('play')+'开始游戏'}else problem(e)}
 }
}
export function editFailed(snapshot,submit){
 const failed=Object.keys(snapshot.players).filter(k=>snapshot.stats[k].error)
 const prior=k=>memory?.[k]||{name:snapshot.players[k]}
 modal('重新连接'+failed.map(sideName).join('、'),`<form id="retryForm">${failed.map(k=>sensor(k,prior(k))).join('')}<label class="allow">响应时限 ${limit(prior(failed[0]).timeout||300)}</label><button class="btn accent" type="submit">保存并重试</button></form>`)
 for(const k of failed){
   wires(k);fill(k,prior(k))
   $(k+'Name').readOnly=true
 }
 $('retryForm').onsubmit=e=>{
   e.preventDefault()
   const seats=Object.fromEntries(failed.map(k=>[k,read(k)]))
   $('modal').close()
   void submit(seats,Object.values(seats).some(p=>isDemo(p.endpoint))).then(accepted=>{
     if(accepted&&memory)Object.assign(memory,seats)
   })
 }
}
async function watch(link,item){
 const {watchGame}=isField(link?.game||item?.game)?await import('./field/player.js'):await import('./watch.js')
 return watchGame({link,item,refreshLink:()=>{if(link&&resume()?.id===link.id)setLink(link)},clear:()=>{if(link&&resume()?.id===link.id)setLink(null)},
   rematch:(rec,swap)=>{
     const sides=Object.keys(rec.players)
     const pair=swap&&memory?rec:null
     if(!memory||memory.game!==rec.game){
       memory={game:rec.game,map:rec.map,seed:rec.seed,count:sides.length}
       const books=isField(rec.game)&&rec.tape?.tactics
       for(const k of sides)memory[k]={name:rec.players[k],...(books?.[k]?{protocol:'book',book:books[k]}:{})}
     }
     if(swap)[memory.blue,memory.red]=[memory.red,memory.blue]
     window.history.pushState(null,'','?game='+rec.game)
     setup(rec.game,memory,pair);window.scrollTo(0,0)
     if(!pair&&memory.blue.protocol==='book'&&sides.every(k=>memory[k].book))notice('已带入本局行为树，可直接再赛或重新填写接口。')
     else if(sides.some(k=>!memory[k].endpoint&&memory[k].protocol!=='book'))notice('已带入场景和选手名。历史记录不保存接口，请重新填写。')
   },editFailed})
}
function problem(e){
 ROOT.innerHTML=`<div class="empty"><h2>无法打开对局</h2><p>${esc(e.message)}</p><a href="./" class="btn ghost">返回大厅</a></div>`
}
async function boot(){
 const page=params.get('page'),game=params.get('game')
 active(page==='rank'||params.get('example')?.startsWith('s1-')?'rank':page==='history'||params.has('saved')||params.has('example')?'history':page==='docs'?'docs':'games')
 if(page==='rank'){
  const {rankPage}=await import('./rank.js')
  return rankPage(params)
 }
 if(page==='history'){await activeRoom();return historyPage(params)}
 if(page==='docs')return guide()
 if(params.has('live')){
   const link=resume()
   if(link?.id!==params.get('live'))throw Error('对局凭证已过期，请从对局记录中打开已完成的比赛。')
   try{return await watch(link)}
   catch(e){if(e.status===404)setLink(null);throw e}
 }
 if(params.has('saved')||params.has('example')){
   const item=params.has('saved')?await getLocal(params.get('saved')):await getFeatured(params.get('example'))
   if(!item)throw Error('记录已删除或浏览器未保存本局')
   return watch(null,item)
 }
 if(isField(game)&&params.has('practice')){
   const {practice}=await import('./field/player.js')
   return practice(game,params)
 }
 if(Object.hasOwn(games,game))return setup(game)
 document.title='GameBench · AI 游戏竞技场'
 return home()
}
// Navigate the guide's anchors without reloading its contents.
if(params.get('page')!=='docs')window.addEventListener('popstate',()=>location.reload())
document.querySelector('.skip').onclick=e=>{e.preventDefault();ROOT.focus();ROOT.scrollIntoView()}
boot().catch(problem)
