import {$,all,esc,api,icon,modal,notice,games,protocols,sides,sideName} from './ui.js'
import {historyPage,getFeatured,getLocal,keep} from './records.js'
import {home} from './lobby.js'
import {guide} from './guide.js'
const params=new URLSearchParams(location.search)
const ROOT=$('root')
all('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon,el.closest('#base')?14:19))
const demoUrls=['alpha','beta'].map(k=>new URL('./agents/'+k,location.href).href)
function isDemo(value){
 try{
   const u=new URL(value)
   return u.protocol==='http:'&&['127.0.0.1','localhost'].includes(u.hostname)&&u.port===location.port&&
     demoUrls.some(v=>new URL(v).pathname===decodeURIComponent(u.pathname))
 }catch{return false}
}
export const demo=()=>sides.map((side,i)=>({endpoint:demoUrls[i],name:i?'岩甲':'疾风',key:'',model:'',protocol:'agent'}))
const examples={agent:'http://127.0.0.1:8000/act',chat:'https://provider.example/v1',messages:'https://provider.example/v1/messages',responses:'https://provider.example/v1/responses'}
function active(k){
 for(const a of all('#mast nav a')){
  a.classList.toggle('active',a.id===k)
  if(a.id===k)a.setAttribute('aria-current','page')
  else a.removeAttribute('aria-current')
 }
 document.title=$(k).textContent.trim()+' · GameBench'
}
function sensor(k,seat={}){
 const proto=seat.protocol||'agent'
 return `<section class="seat ${k}" id="${k}Panel">
 <div class="row seatTop"><h2><img class="mascot" src="./bot-${k}.webp" width="44" height="44" alt="">${sideName(k)}</h2><span id="${k}Order"></span></div>
 <div class="fieldPair"><label>显示名称<input id="${k}Name" autocomplete="off" maxlength="28" placeholder="${sideName(k)} Agent" value="${esc(seat.name)}"></label>
 <label>接口协议<select id="${k}Type">${Object.entries(protocols).map(([id,title])=>`<option value="${id}" ${proto===id?'selected':''}>${title}</option>`).join('')}</select></label></div>
 <label>Endpoint <span class="req">*</span><input id="${k}Endpoint" name="${k}-endpoint" type="url" placeholder="${examples[proto]}" value="${esc(seat.endpoint)}" maxlength="2048" required spellcheck="false" autocomplete="off" autocapitalize="off"></label>
 <label>模型 <small id="${k}Optional">${proto==='agent'?'选填':'*'}</small><input id="${k}Model" value="${esc(seat.model)}" placeholder="模型名称或 ID" spellcheck="false" autocomplete="off" autocapitalize="off" maxlength="160"></label>
 <label>API Key <small>选填</small><span class="secret"><input id="${k}Key" type="password" placeholder="无需鉴权时留空" autocomplete="new-password" autocapitalize="off" spellcheck="false" maxlength="4096"><button class="bare reveal" type="button" data-eye="${k}" aria-label="显示${sideName(k)}密钥">${icon('eye')}</button></span></label></section>`
}
function fill(k,p){
 $(k+'Name').value=p.name||'';$(k+'Type').value=p.protocol||'agent';$(k+'Endpoint').value=p.endpoint||''
 $(k+'Model').value=p.model||'';$(k+'Key').value=p.key||''
 mark(k)
}
function mark(k){
 const v=$(k+'Type').value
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
     await keep({id,game,map,seed,created,players,finished,result,stats,tape,training:!!link.training,previous:link.previous||null})
   }else if(!['stopped','unscored'].includes(q.phase))return link
 }catch(e){if(e.status!==404)return link}
 if(resume()?.id===id)setLink(null)
 return null
}
let memory=null
function setup(game,form=memory,prior=null){
 $('toast').hidden=true
 active('games')
 const arc=game==='arc',g=games[game]
 document.title=g.name+' · 配置对局 · GameBench'
 const map=form?.map??params.get('map'),seed=Number(form?.seed??params.get('seed'))
 const selection=Object.hasOwn(g.map,map)?map:g.def
 ROOT.innerHTML=`<section class="config">
 <div class="crumb"><a href="./">${icon('back',17)}游戏大厅</a><span>/</span>配置对局</div>
 <div class="row gameTitle">
  <div><img src="./${game}.webp" alt=""><div><h1>${g.name}<small>${g.mode}</small></h1><p>${arc?'轮到一方时才调用它的接口。每回合有 100 行动点，飞行消耗 40 点。':'双方在开局前各提交一份行为书。先补刀 100 个小兵或击杀对方 2 次获胜。'}</p></div></div>
  <a id="practice" class="helpLink" href="#" target="_blank" rel="noopener">${icon('game')}自由练习${icon('diagonal',15)}</a>
 </div>
 <form id="configForm" autocomplete="off">
  <section class="options">
    <label class="scene">${icon(arc?'map':'user',16)}${arc?'战场':'镜像职业'} <select id="map">${Object.entries(g.map).map(([id,name])=>`<option value="${id}" ${id===selection?'selected':''}>${name}</option>`).join('')}</select></label>
    <label>种子<span class="seed"><input id="seed" type="number" min="1" max="2147483647" value="${Number.isInteger(seed)&&seed>0&&seed<2147483648?seed:g.seed}" required><button class="bare" type="button" id="roll" title="随机种子" aria-label="随机种子">${icon('dice')}</button></span></label>
    <label>响应时限${limit(form?.blue?.timeout||300)}</label>
  </section>
  <div class="row formTitle"><h2>参赛接口</h2><div class="actions"><button class="textBtn" type="button" id="demo">${icon('bolt',16)}填入演示接口</button><button type="button" id="swap" class="textBtn">${icon('swap',18)}交换双方</button></div></div>
  <section class="seats">${sides.map(k=>sensor(k,form?.[k])).join('')}</section>
  <aside id="hint" role="alert" hidden></aside>
  <div class="row kickoff"><div>${icon('shield',18)}<span id="privacy">密钥仅用于本局，不会写入评测记录。</span></div>
  <button id="start" class="btn accent" type="submit">${icon('play',17)}开始游戏</button></div>
 </form></section>`
 const hint=$('hint')
 for(const k of sides){
   wires(k);if(form?.[k])fill(k,form[k])
   $(k+'Order').textContent=arc?(k==='blue'?'先手':'后手'):(k==='blue'?'左侧出生':'右侧出生')
 }
 const practice=()=>{
   const u=new URL('/',location.origin)
   if(arc){
     u.port=location.port==='4180'?'4181':String(Number(location.port)+1)
     u.search=new URLSearchParams({map:$('map').value,seed:$('seed').value,flight:1})
   }else u.search=new URLSearchParams({practice:'1',hero:$('map').value,seed:$('seed').value})
   $('practice').href=u.href
 }
 practice();$('map').onchange=practice;$('seed').oninput=practice
 $('roll').onclick=()=>{$('seed').value=Math.floor(Math.random()*99000)+1;practice()}
 const previous=p=>prior&&prior.game===p.game&&prior.seed===p.seed&&prior.map===p.map&&
   sides.every(k=>['endpoint','protocol','model','name'].every(field=>p[k][field]===form[k][field]))?prior.id:null
 const training=()=>sides.some(k=>isDemo($(k+'Endpoint').value.trim()))
 const privacy=()=>$('privacy').textContent=training()?'包含本机演示接口，结果会单独标记。':'密钥仅用于本局，不会写入评测记录。'
 $('demo').onclick=()=>{sides.forEach((k,i)=>fill(k,demo()[i]));hint.hidden=true;privacy();notice('已填入两个本机示例服务，不消耗模型额度')}
 $('swap').onclick=()=>{const a=read('blue'),b=read('red');fill('blue',b);fill('red',a);privacy();notice('双方接口与名称已交换')}
 privacy()
 $('configForm').oninput=()=>{hint.hidden=true;privacy()}
 $('configForm').onsubmit=async e=>{
   e.preventDefault()
   const payload={game,map:$('map').value,seed:+$('seed').value,blue:read('blue'),red:read('red')}
   for(const k of sides){
     const u=$(k+'Endpoint')
     if(!/^https?:\/\//i.test(u.value.trim())){u.setCustomValidity('请输入完整的 HTTP 或 HTTPS 地址');u.reportValidity();return}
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
     const link={...auth,training:training(),previous:previous(payload)}
     setLink(link)
     window.history.pushState(null,'','?live='+link.id)
     window.scrollTo(0,0)
     await watch(link)
   }catch(e){if(a.isConnected){hint.hidden=false;hint.textContent=e.message;a.disabled=false;a.innerHTML=icon('play')+'开始游戏'}else problem(e)}
 }
}
export function editFailed(snapshot,submit){
 const failed=sides.filter(k=>snapshot.stats[k].error)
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
 const {watchGame}=await import('./watch.js')
 return watchGame({link,item,refreshLink:()=>{if(link&&resume()?.id===link.id)setLink(link)},clear:()=>{if(link&&resume()?.id===link.id)setLink(null)},
   rematch:(rec,swap)=>{
     const pair=swap&&memory?rec:null
     if(!memory){
       memory={game:rec.game,map:rec.map,seed:rec.seed}
       for(const k of sides)memory[k]={name:rec.players[k]}
     }
     if(swap)[memory.blue,memory.red]=[memory.red,memory.blue]
     window.history.pushState(null,'','?game='+rec.game)
     setup(rec.game,memory,pair);window.scrollTo(0,0)
     if(!memory.blue.endpoint||!memory.red.endpoint)notice('已带入场景和选手名。历史记录不保存接口，请重新填写。')
   },editFailed})
}
function problem(e){
 ROOT.innerHTML=`<div class="empty"><h2>无法打开对局</h2><p>${esc(e.message)}</p><a href="./" class="btn ghost">返回大厅</a></div>`
}
async function boot(){
 const page=params.get('page'),game=params.get('game')
 active(page==='rank'?'rank':page==='history'||params.has('saved')||params.has('example')?'history':page==='docs'?'docs':'games')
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
 if(Object.hasOwn(games,game))return setup(game)
 document.title='GameBench · AI 游戏竞技场'
 return home(await activeRoom())
}
// Navigate the guide's anchors without reloading its contents.
if(params.get('page')!=='docs')window.addEventListener('popstate',()=>location.reload())
document.querySelector('.skip').onclick=e=>{e.preventDefault();ROOT.focus();ROOT.scrollIntoView()}
boot().catch(problem)
