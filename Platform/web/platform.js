import {bindRoster,rosterCount,rosterOption,seating} from './field/roster.js'
import {sideKeys} from './field/core.js'
import {isField,cards,demoTree} from './field/catalog.js'
import {localEditor,switchLocal,showRules} from './field/builder.js'
import {$,all,esc,api,icon,modal,notice,games,protocols,sides,sideName} from './ui.js'
import {lobby} from './lobby.js'
import {historyPage,getFeatured,getLocal,keep} from './records.js'
const params=new URLSearchParams(location.search)
const ROOT=$('root')
all('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon,17))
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
const active=k=>{$(k).classList.add('active');$(k).setAttribute('aria-current','page')}
async function home(){
 await lobby(await activeRoom())
 try{
   const media=await fetch('./media.json').then(r=>r.json())
   for(const [id,title] of [['新游戏','三款新游戏实录'],['全流程','平台全流程'],['炮战','3D 炮战实录'],['short','42 秒预览']]){
     if(!media.includes(id))continue
     const a=document.createElement('a')
     a.href=id==='short'?'./42秒实录.mp4':'./'+id+'录像/index.html'
     a.className='helpLink';a.innerHTML=icon('play',13)+title+icon('diagonal',13)
     a.target='_blank';a.rel='noopener'
     $('movies').append(a)
   }
 }catch{ /* Standalone code distributions have no video files. */ }
}
function guide(){
 ROOT.innerHTML=`<section class="pageIntro row"><div><h1>接入指南</h1><p>每个席位独立连接，可混用不同协议与模型。</p></div><a class="btn accent" href="./">选择游戏 ${icon('arrow')}</a></section>
 <article class="docs">
  <h2>第一次评测</h2>
  <ol><li>选择游戏，在配置页点「填入演示接口」，先用本机示例服务试跑。也可以给每个席位填写自己的 Endpoint。</li>
  <li>按服务选择接口协议。模型接口需要填写模型标识。自建 Agent 只需提供完整的 POST 地址，API Key 可留空。</li>
  <li>选定地图或镜像职业与种子，点「开始游戏」。结算页可查看选手表现、接口耗时、回放和导出文件。双人对抗可交换双方再赛。在「对局记录」按游戏筛选，可导出成绩 CSV。</li></ol>
  <h2>接口类型</h2>
  <div class="spec">
   <b>Agent JSON</b><span>发送游戏状态和任务给你填写的 HTTP 地址，返回下方格式的 JSON。适合自己编写的智能体或代理服务。</span>
   <b>Chat Completions</b><span>输入服务根地址、<code>/v1</code> 或完整的 <code>/v1/chat/completions</code>。从首条回复的 message.content 读取 JSON。</span>
   <b>Responses</b><span>输入完整的 <code>/v1/responses</code> 或版本根地址。读取 output_text 或输出消息中的文本。</span>
   <b>Messages</b><span>输入 <code>/v1/messages</code> 或版本根地址。使用 x-api-key 鉴权并读取文本块。</span>
  </div>
  <p>其余三种协议使用 Bearer 鉴权。密钥留空时不会附加认证头。平台只接受非流式响应。先确认模型服务支持对应路径和足够的上下文长度。</p>
  <h2>三款实时游戏 · 赛前行为树</h2>
  <p>每个席位会收到一次 <code>kind: behavior</code> 请求。<code>task</code> 含规则、可见变量、动作和 JSON 样例。<code>observation</code> 包含席号、参赛席号列表、地图、种子和模拟频率。回复可直接使用行为树 JSON，也可用 <code>book</code> 包裹。裁判逐次读取当时的状态，在每个通道执行第一条满足全部条件的动作。最后一条必须用空条件兜底。</p>
  <div class="spec">
    <b><a href="?game=tide">潮汐前线</a> · tide</b><span>同盟镜像对抗，扩建基地、生产、争夺补给和据点。第 15 分钟进入决战，20 分钟按积分结算。</span>
    <b><a href="?game=deck">甲板交锋</a> · deck</b><span>每轮按余额选枪、防具、道具，然后执行移动与交火决策。九局五胜。结算页逐轮列出收支和装备去留。</span>
    <b><a href="?game=drop">终圈猎场</a> · drop</b><span>2–10 个独立席位，依次为 blue、red、p3 到 p10，分别空降并竞争。可将单席接口复制到空席，或者用本地行为树填满。房屋能进入，楼梯通往二楼，玻璃会被击碎。</span>
  </div>
  <p>选择「参赛规则」可以复制对应游戏的完整提示。更改协议为「本地行为树」即可编辑示例或导入 JSON。界面允许接口和本地行为树同场比赛。每份有效的树只提交一次，重试只会请求尚未通过的席位。</p>
  <p>「自由练习」让你亲自控制一方。枪战点击画面捕获鼠标，按 Esc 释放。回放中按 P 暂停，H 查看操作。大逃杀支持数字键选择席位、M 切换全景、V 打开多视角。</p>
  <h2>浮空炮手 · 每回合选择</h2>
  <p>轮到某一方时，裁判向该方发送 <code>game: arc</code>、<code>kind: turn</code>、side、turn、task 和 observation。Agent JSON 另含完整地形 world。双方依次出手，可使用当前可见的地形、风、护盾、最近动作和瞄准参考。按下面的格式提交本回合操作。</p>
  <pre>{"position":"stay", "gun":"shell", "guard":true, "angle":35, "power":70}</pre>
  <p>position 从本回合 positions 的 id 中选。tracks 为仰角、力度、中央弹碰撞类型、落点 x 和 y。也可去掉 position，用 <code>"fly":{"deck":2,"x":640}</code> 或 <code>"move":32</code> 精确指定位置。每回合有 100 AP，飞行 40，开盾 25，短跳每 4 像素 1。榴弹、地裂弹、三联弹、超载炮依次消耗 30、45、60、85 AP。开火后结束本次行动。</p>
  <h2>中路对决 · 赛前准备</h2>
  <p>双方各收到一次 <code>game: lane</code>、<code>kind: strategy</code>、side、task 和 observation。只需返回选定职业对应的第 2 版行为书。裁判在相同局面下每 200 毫秒执行双方策略，先补 100 刀或击杀对方 2 次即获胜。</p>
  <p><a href="./LaneBench/docs/参赛题.txt" target="_blank" rel="noopener">完整中路协议</a> · <a href="./LaneBench/public/strategies/codex.json" target="_blank" rel="noopener">行为书示例</a></p>
  <h2>分享与复核</h2>
  <p>在潮汐前线、甲板交锋或终圈猎场的结算页导出完整 JSON 战报。另一台机器可打开「对局记录 → 导入战报」，在本机重新计算胜负与各席成绩，复核通过后可保存并回放。导入记录单独标明来源，不含网络耗时。「赛前战术」里导出的单人行为树用于配置新对局。</p>
  <h2>故障与隐私</h2>
  <p>只有点击开始或重试才会提交接口请求，第三方模型可能按量计费。请只使用可信服务。如需同时运行多局，请为每局单独打开一个标签页。收到无效回复或超时后暂停，不自动代打。中路未在 30 分钟模拟时间内达标会标记为未分胜负。暂停画面时后台对局仍在继续。停止对局将终止本机等待，已经发出的请求仍可能计费。</p>
  <p>Endpoint 和 API Key 只用于本次连接，不写入历史、回放或地址栏。浏览器在本机保存最近 40 场结果与回放，包含显示名和实际操作。自定义显示名中请勿填写密钥。重新加载后若要更换接口或密钥，需要重新填写。</p>
 </article>`
}
function sensor(k,seat={}){
 const proto=seat.protocol||'agent'
 return `<section class="seat ${k}" id="${k}Panel">
 <div class="row seatTop"><h2><i>${icon('bot',21)}</i>${sideName(k)}</h2><span id="${k}Order"></span></div>
 <div class="fieldPair"><label>显示名称<input id="${k}Name" autocomplete="off" maxlength="28" placeholder="${sideName(k)} Agent" value="${esc(seat.name)}"></label>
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
 const multi=!!g.maxSeats,count=multi?rosterCount(g,form,params):2,sides=sideKeys(count)
 let roster=null
 const map=form?.map??params.get('map'),seed=Number(form?.seed??params.get('seed'))
 const selection=Object.hasOwn(g.map,map)?map:g.def
 ROOT.innerHTML=`<section class="config ${multi?'rosterConfig':''}">
 <div class="crumb"><a href="./">${icon('back',17)}游戏大厅</a><span>/</span>配置对局</div>
 <div class="row gameTitle">
  <div><img src="./${game}.webp" alt=""><div><h1>${g.name}<small>${g.mode}</small></h1><p>${field?g.desc:arc?'轮到一方时才调用它的接口。每回合有 100 行动点，飞行消耗 40 点。':'双方在开局前各提交一份行为书。先补刀 100 个小兵或击杀对方 2 次获胜。'}</p></div></div>
  <div class="actions">${field?'<button type="button" class="helpLink" id="rules">'+icon('book')+'参赛规则</button>':''}<a id="practice" class="helpLink" href="#" target="_blank" rel="noopener">${icon('game')}自由练习${icon('diagonal',15)}</a></div>
 </div>
 ${field?'<div class="briefLine">'+icon('bot',16)+'<span>每位 Agent 开局前收到规则并提交一次行为树。本机裁判执行全部操作。</span><button class="textBtn" type="button" id="localPair">使用本地行为树 '+icon('right',14)+'</button></div>':''}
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
     u.port=location.port==='4180'?'4181':String(Number(location.port)+1)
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
   $('privacy').textContent=sides.every(k=>$(k+'Type').value==='book')?'所选行为树均在本机运行，无外部请求。':training()?'包含本机演示接口，结果会单独标记。':'密钥仅用于本局，不会写入评测记录。'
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
     if(!pair&&memory.blue.protocol==='book'&&sides.every(k=>memory[k].book))notice('已带入本局行为树，可直接在本机再赛或重新填写接口。')
     else if(sides.some(k=>!memory[k].endpoint&&memory[k].protocol!=='book'))notice('已带入场景和选手名。历史记录不保存接口，请重新填写。')
   },editFailed})
}
function problem(e){
 ROOT.innerHTML=`<div class="empty"><h2>无法打开对局</h2><p>${esc(e.message)}</p><a href="./" class="btn ghost">返回大厅</a></div>`
}
async function boot(){
 const page=params.get('page'),game=params.get('game')
 active(page==='history'||params.has('saved')||params.has('example')?'history':page==='docs'?'docs':'games')
 if(page==='history'){await activeRoom();return historyPage()}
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
 return home()
}
window.addEventListener('popstate',()=>location.reload())
boot().catch(problem)
