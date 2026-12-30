import {archiveReplay} from './benchmarks.js'
import {palette} from './field/core.js'
import {isField} from './field/catalog.js'
import {downloadCsv} from './scores.js'
import {games,reason,esc,fmt,icon,notice,modal,$,all} from './ui.js'
const dbName='gamebench-local-v1',limit=40
const req=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})
let db
async function database(){
 if(db)return db
 const r=indexedDB.open(dbName,1)
 r.onupgradeneeded=()=>r.result.createObjectStore('rounds',{keyPath:'id'})
 db=await req(r);return db
}
export async function getLocal(id){
 const db=await database()
 return req(db.transaction('rounds').objectStore('rounds').get(id))
}
// Replays are immutable by match ID. Remember only their order in this tab.
// A new or deleted match in another tab invalidates the hint. No schema
// upgrade is needed for existing browsers or full history/leaderboard reads.
const orderKey='gamebench-recent-ids'
export async function latest(){
 try{
  const ids=JSON.parse(sessionStorage.getItem(orderKey))
  if(Array.isArray(ids)&&ids.length<=limit){
   const db=await database()
   const store=db.transaction('rounds').objectStore('rounds')
   const keys=await req(store.getAllKeys())
   if(JSON.stringify(keys)===JSON.stringify([...ids].sort())){
    const rows=await Promise.all(ids.slice(0,2).map(id=>req(store.get(id))))
    return rows.map(({tape,...row})=>row)
   }
  }
 }catch{/* Storage may be disabled. Fall back to the ordinary read. */}
 return (await recent()).slice(0,2)
}
export async function recent(){
 try{
   const db=await database()
   const list=await req(db.transaction('rounds').objectStore('rounds').getAll())
   list.sort((a,b)=>b.finished-a.finished)
   try{sessionStorage.setItem(orderKey,JSON.stringify(list.map(row=>row.id)))}catch{}
   return list.map(({tape,...row})=>row)
 }catch{return []}
}
export async function keep(item){
 const db=await database()
 const store=()=>db.transaction('rounds','readwrite').objectStore('rounds')
 await req(store().put(item))
 const old=(await recent()).slice(limit)
 for(const x of old)await req(store().delete(x.id))
}
async function remove(id){
 const db=await database()
 await req(db.transaction('rounds','readwrite').objectStore('rounds').delete(id))
}
export async function featured(){
 async function read(file){
  try{
   const r=await fetch('./showcase/'+file+'.json')
   if(r.ok)return await r.json()
  }catch{}
  return []
 }
 const [fields,legacy]=await Promise.all([read('fields'),read('index')])
 return [...fields,...legacy]
}
export async function getFeatured(id){
 const archived=await archiveReplay(id)
 if(archived)return archived
 const row=(await featured()).find(x=>x.id===id)
 if(!row)throw Error('示范对局不存在')
 const url=row.game==='arc'||isField(row.game)?'./showcase/'+id+'.json':'/matches/'+id+'.json'
 const r=await fetch(url)
 if(!r.ok)throw Error('示范对局无法读取')
 return {...row,tape:await r.json()}
}
function name(k){return games[k].name}
export const scoreText=t=>t.game==='arc'?t.result.turn+' 回合':fmt(t.result.time)
export function table(list,short=false){
 if(!list.length)return '<p class="empty">这里还没有对局。选择游戏，完成第一场评测。</p>'
 return `<div class="rows">${list.map(x=>{
  const victor=x.players[x.result.winner]
  const demo=!!x.builtIn
  const local=!x.builtIn
  const target=(demo?'?example=':'?saved=')+encodeURIComponent(x.id)
  const roster=games[x.game].maxSeats
  const group=Object.entries(x.players)
  const facts=(demo?x.game==='arc'?'逐回合 • 实战':isField(x.game)?'行为树示范':'赛前战术':x.imported?'导入战报':x.human?'自由练习':x.localBooks?'本地行为树':x.training?'本地演示':'接口对局')
  return `<div class="entry">
   <a href="${target}" class="entryLink">
    <div class="mini"><img src="./${x.game}.webp" alt=""><span><b>${name(x.game)}</b><small>${games[x.game].map[x.map]} · #${x.seed}</small></span></div>
    ${roster?'<div class="rivals many" title="'+esc(Object.values(x.players).join(' · '))+'"><div>'+group.map(([,n],i)=>'<i style="--tone:'+palette[i]+'">'+esc(n.slice(0,1))+'</i>').join('')+'</div><b>'+group.length+' 人混战</b></div>':'<div class="rivals"><b class="blue">'+esc(x.players.blue)+'</b><em>VS</em><b class="red">'+esc(x.players.red)+'</b></div>'}
    <div class="meta"><span>${facts}</span><small>${scoreText(x)}</small></div>
    <div class="winner">${icon('medal',17)}<span>${victor?esc(victor)+' 胜':'平局'}<small>${reason[x.result.reason]||''}</small></span></div>
    <span class="watch">${icon('replay',17)}<span>回放</span></span>
   </a>
   ${local&&!short?`<button class="bare" data-remove="${esc(x.id)}" title="删除此条记录" aria-label="删除此条记录">${icon('trash')}</button>`:''}
  </div>`
 }).join('')}</div>`
}
function importDialog(total){
 modal('导入战报','<p>支持潮汐前线、甲板交锋和终圈猎场的完整 JSON 战报。文件仅在本机复算，不调用模型。</p>'+
  '<input id="replayFile" type="file" accept=".json,application/json"><p id="checkLabel" role="status">请选择结算页导出的 JSON 文件，最大 8 MB。</p>'+
  (total>=limit?'<p>已保存 '+limit+' 场。保存后最早的一场会被替换。</p>':''),
  '<div class="ruleFooter"><button id="openReplay" class="btn accent" disabled>保存并查看</button></div>')
 const file=$('replayFile'),label=$('checkLabel'),save=$('openReplay')
 let worker,timer,verified
 function stop(){clearTimeout(timer);worker?.terminate()}
 $('modal').addEventListener('close',stop,{once:true})
 file.onchange=()=>{
   stop();save.disabled=true;verified=null
   const source=file.files[0]
   if(!source||source.size>8*1024*1024){label.textContent='请选择 8 MB 以内的文件';return}
   label.textContent='正在独立复算时间、胜负与各席成绩…'
   worker=new Worker(new URL('./field/check-import.js',import.meta.url),{type:'module'})
   timer=setTimeout(()=>{stop();label.textContent='复核超时，请检查文件或稍后重试'},30000)
   worker.onmessage=({data})=>{
     stop()
     if(data.error){label.textContent=data.error;return}
     verified=data.tape
     const {game,map,seed,result,players}=verified
     label.textContent='复核通过 · '+games[game].name+' · '+games[game].map[map]+' #'+seed+' · '+Object.keys(players).length+' 人 · '+fmt(result.time)
     save.disabled=false
   }
   worker.onerror=()=>{stop();label.textContent='本机无法复核该文件，请使用原始战报'}
   worker.postMessage(source)
 }
 save.onclick=async()=>{
   if(!verified)return
   save.disabled=file.disabled=true
   const {game,map,seed,players,result,human}=verified,id=crypto.randomUUID().replaceAll('-','')
   try{
     const now=Date.now()
     await keep({id,game,map,seed,players,result,created:now,finished:now,imported:true,human:!!human,tape:verified})
     location.assign('?saved='+id+'&result=1')
   }catch{
     label.textContent='浏览器未能保存战报，请检查站点存储空间'
     save.disabled=file.disabled=false
   }
 }
}
export async function historyPage(params=new URLSearchParams()){
 const db=await recent(),samples=await featured()
 const source=params.get('source'),id=params.get('game')
 let active=['local','sample'].includes(source)?source:db.length?'local':'sample'
 let which=Object.hasOwn(games,id)?id:'all'
 $('root').innerHTML=`<section class="pageIntro row">
  <div><h1>对局记录</h1><p>本机保留最近 ${limit} 场已完成的评测。回放时不调用任何接口。</p></div>
  <div class="actions"><button id="importReplay" class="btn ghost">${icon('upload')}导入战报</button><a class="btn ghost" href="./对战台.html">${icon('history')}旧版评测档案</a></div></section>
  <div class="row historyTabs"><div class="pills"><button id="local">本机对局 <small>${db.length}</small></button><button id="sample">示范对局 <small>${samples.length}</small></button></div>
  <div class="actions exportTools"><button id="csv" class="textBtn">${icon('downfile',17)}导出成绩 CSV</button>
  <select id="filter" aria-label="筛选游戏"><option value="all">全部游戏</option>${Object.entries(games).map(([id,x])=>`<option value="${id}">${x.name}</option>`).join('')}</select></div></div>
  <section id="records"></section>`
 $('filter').value=which
 $('importReplay').onclick=()=>importDialog(db.length)
 const show=()=>{
   $('local').classList.toggle('active',active==='local')
   $('sample').classList.toggle('active',active==='sample')
   for(const id of ['local','sample'])$(id).setAttribute('aria-pressed',id===active)
   const curr=(active==='local'?db:samples).filter(x=>which==='all'||x.game===which)
   $('records').innerHTML=(active==='sample'?tournament(curr):'')+table(curr)
   const csv=$('csv')
   csv.disabled=!curr.length
   csv.onclick=async()=>{
     csv.disabled=true
     try{
       const entries=await Promise.all(curr.map(x=>x.builtIn?getFeatured(x.id):getLocal(x.id)))
       downloadCsv(entries)
     }catch{notice('未能读取完整记录，请刷新后重试')}
     finally{csv.disabled=!curr.length}
   }
   all('[data-remove]').forEach(el=>el.onclick=()=>{
     modal('删除这条本机记录？','<p>删除后，本浏览器将不再保存这场对局的结果和回放。</p>','<div class="row right"><button id="keep" class="btn">取消</button><button id="remove" class="btn danger">删除</button></div>')
     $('keep').onclick=()=>$('modal').close()
     $('remove').onclick=async()=>{
       try{await remove(el.dataset.remove);db.splice(db.findIndex(k=>k.id===el.dataset.remove),1);$('local').querySelector('small').textContent=db.length;show()}
       catch{notice('无法访问浏览器记录')}
       $('modal').close()
     }
   })
 }
 const filter=()=>{
   const url=new URL(location.href)
   url.searchParams.set('source',active)
   if(which==='all')url.searchParams.delete('game')
   else url.searchParams.set('game',which)
   history.replaceState(null,'',url)
   show()
 }
 for(const k of ['local','sample'])$(k).onclick=()=>{active=k;filter()}
 $('filter').onchange=e=>{which=e.target.value;filter()}
 show()
}

function tournament(list){
 const shots=list.filter(r=>r.game==='arc')
 const pairs=shots.filter(r=>r.id.endsWith('-A')&&shots.some(x=>x.id===r.id.slice(0,-1)+'B'))
 if(!pairs.length)return ''
 const rows=shots.filter(r=>pairs.some(a=>r.id.slice(0,-1)===a.id.slice(0,-1)))
 const won=name=>rows.filter(r=>r.players[r.result.winner]===name).length
 const first=rows.filter(r=>r.result.winner==='blue').length
 return `<section class="tournament">
   <div class="row"><h2>浮空炮手 · 换边实战</h2><b>Codex　${won('Codex')} ∶ ${won('Gemini Neon')}　Gemini Neon</b></div>
   <p>仅统计已完成换边的地图。同一种子，双方各先手一次。先手赢了 ${first} / ${rows.length} 局。样本有限，成绩只反映这组对局。</p>
   <div class="matchups">${pairs.map(a=>{
     const b=rows.find(x=>x.id===a.id.slice(0,-1)+'B')
     return `<div><strong>${games.arc.map[a.map]} <small>#${a.seed}</small></strong>
       ${[a,b].map(r=>`<a href="?example=${r.id}&result=1"><span>${r.id.at(-1)} · ${r.players.blue} 先手</span><b>${r.players[r.result.winner]?esc(r.players[r.result.winner])+' 胜':'平局'}</b>${icon('right',12)}</a>`).join('')}</div>`
   }).join('')}</div></section>`
}
export async function pairSummary(rec,node){
 if(!rec.previous||rec.builtIn)return
 try{
  const prior=await getLocal(rec.previous)
  if(!prior||!node.isConnected||prior.game!==rec.game||prior.seed!==rec.seed||prior.map!==rec.map)return
  if(prior.players.blue!==rec.players.red||prior.players.red!==rec.players.blue)return
  const points=(x,y)=>Number(prior.result.winner===x)+Number(rec.result.winner===y)
  const seat=rec.game==='arc'?'先手':'蓝方'
  node.innerHTML=`<div class="twoLegs row"><span>两局合计　<b>${esc(prior.players.blue)}　${points('blue','red')} ∶ ${points('red','blue')}　${esc(prior.players.red)}</b>　${seat}胜 ${points('blue','blue')} 局</span><a href="?saved=${prior.id}&result=1">查看上一局 ${icon('right',14)}</a></div>`
 }catch{ /* The current result stands even if its partner was cleared. */ }
}
