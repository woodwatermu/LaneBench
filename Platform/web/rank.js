import {$,esc,games,icon} from './ui.js'
import {featured,recent,table} from './records.js'
import {laneRows,eligible,standings,pairs} from './benchmarks.js'

function leaderboard(rows,arc,multi){
 const sideCell=(won,count)=>count?won+' / '+count:'—'
 return `<div class="rankBox">
 <table class="rankTable${multi?' freeForAll':''}"><caption class="sr">按胜率排序，同胜率并列。${multi?'':'阵营列表示该位置的胜局与总局数。'}</caption>
  <thead><tr><th scope="col">排名</th><th scope="col">选手</th><th scope="col">胜率</th><th scope="col">对局</th>
   <th scope="col">胜 / 平 / 负</th>${multi?'':`<th scope="col">${arc?'先手':'蓝方'}胜局</th><th scope="col">${arc?'后手':'红方'}胜局</th>`}</tr></thead>
  <tbody>${standings(rows).map(x=>`<tr>
   <td><span class="place pos${x.rank}">${x.rank}</span></td><th scope="row">${esc(x.name)}</th>
   <td><div class="percent"><i><b style="width:${100*x.rate}%"></b></i>${(100*x.rate).toFixed(1)}%</div></td>
   <td>${x.games}</td><td data-caption="胜 / 平 / 负">${x.wins} / ${x.draws} / ${x.losses}</td>
   ${multi?'':`<td data-caption="${arc?'先手':'蓝方'}胜局">${sideCell(x.blueWins,x.blue)}</td><td data-caption="${arc?'后手':'红方'}胜局">${sideCell(x.redWins,x.red)}</td>`}
  </tr>`).join('')}</tbody>
 </table></div>`
}

function context(rows,arc,local,set,excluded,multi){
 const swaps=pairs(rows),blue=rows.filter(r=>r.result.winner==='blue').length
 const intro=local?'按显示名统计本机已完成的接口对局。演示、同名、纯本地行为树、导入和练习不计入排名。':
  arc?'同一地图和种子下交换先后手，每回合请求一次决策。':
  (set==='matches'?'正式赛':'留出集')+'使用相同职业和种子换边对战。双方各提交一份行为书，裁判每 200 毫秒执行一次。'
 const note=local?(excluded?'本次筛选已排除 '+excluded+' 局。':''):arc?'样本较少，请结合先手优势解读。':'这些战绩只反映所选赛组中的行为书表现。'
 if(multi){
  const players=new Set(rows.flatMap(row=>Object.values(row.players).map(n=>n.trim())))
  return `<div class="rankFacts"><span><strong>${rows.length}</strong> 局对战</span><span><strong>${players.size}</strong> 位选手</span></div>
   <p class="rankNote">每位选手只计算自己参加的场次。${intro}${note}</p>`
 }
 return `<div class="rankFacts"><span><strong>${rows.length}</strong> 局对战</span><span><strong>${swaps}</strong> 组换边</span>
 <span>${arc?'先手':'蓝方'}胜 <strong>${blue}</strong> / ${rows.length} 局</span></div>
 <p class="rankNote">${intro}${note}</p>`
}

export async function rankPage(params){
 if(!['local','archive'].includes(params.get('source'))&&!params.has('set')){
   const {leaguePage}=await import('./league.js')
   return leaguePage(params)
 }
 const game=Object.hasOwn(games,params.get('game'))?params.get('game'):'lane'
 const g=games[game],arc=game==='arc',lane=game==='lane',multi=!!g.maxSeats
 const local=params.get('source')==='local'
 const set=lane&&params.get('set')==='matches'?'matches':'holdout'
 const map=Object.hasOwn(g.map,params.get('map'))?params.get('map'):'all'
 function link(changes){
  const q=new URLSearchParams({page:'rank',game})
  q.set('source',local?'local':'archive')
  if(!local&&lane&&set==='matches')q.set('set',set)
  if(map!=='all')q.set('map',map)
  for(const [key,value] of Object.entries(changes))value?q.set(key,value):q.delete(key)
  return '?'+q
 }
 $('root').innerHTML=`<section class="rankPage">
  <div class="pageIntro row">
   <div><h1>评测榜单</h1><p>各游戏独立按胜率排名。胜率相同的选手并列，平局计入总局数。</p></div>
   <div class="pills boardSource" role="group" aria-label="成绩来源">
    <a href="?page=rank&game=${game}">模型联赛</a>
    <a href="${link({source:'archive',set:null})}" ${!local?'aria-current="true"':''}>基准对局</a>
    <a href="${link({source:'local',set:null})}" ${local?'aria-current="true"':''}>本机对局</a>
   </div>
  </div>
  <div class="row rankFilters">
   <div class="gameTabs" role="group" aria-label="选择游戏">
   ${['lane','arc','tide','deck','drop'].map(id=>`<a href="${link({game:id,map:null,set:null})}" ${game===id?'aria-current="true"':''}>
    <img src="./${id}.webp" alt="">${games[id].name}</a>`).join('')}
   </div>
   <div class="actions">
    ${!lane||local?'':`<select id="set" aria-label="选择赛组"><option value="holdout">留出集</option><option value="matches">正式赛</option></select>`}
    <select id="boardMap" aria-label="筛选${lane?'职业':'地图'}"><option value="all">全部${lane?'职业':'地图'}</option>
     ${Object.entries(g.map).map(([id,title])=>`<option value="${id}">${title}</option>`).join('')}
    </select>
   </div>
  </div>
  <div id="standings" aria-live="polite"><p class="pending">正在核对成绩…</p></div>
 </section>`
 if($('set')){
  $('set').value=set
  $('set').onchange=e=>location.search=link({set:e.target.value==='matches'?'matches':null})
 }
 $('boardMap').value=map
 $('boardMap').onchange=e=>location.search=link({map:e.target.value==='all'?null:e.target.value})
 const target=$('standings')
 let data
 try{
  data=local?await recent():lane?await laneRows(set):await featured()
 }catch{data=[]}
 const filtered=data.filter(x=>x.game===game&&(map==='all'||x.map===map))
 const rows=eligible(filtered)
 const play='?game='+game+(map!=='all'?'&map='+map:'')
 if(!local&&!arc&&!lane){
  target.innerHTML=`<section class="empty"><img src="./cup.webp" alt="">
   <h2>${g.name}暂无基准成绩</h2><p>内置行为树的示范对局不计入模型排名。可以先看回放，或接入自己的 AI 建立本机榜单。</p>
   <div class="actions"><a class="btn accent" href="${play}">${icon('game')}配置对局</a>
   <a class="btn ghost" href="?page=history&source=sample&game=${game}">${icon('play')}示范回放</a></div></section>`
  return
 }
 if(!rows.length){
  target.innerHTML=`<section class="empty"><img src="./cup.webp" alt="">
   <h2>${local?'还没有可排名的本机对局':'没有可用的基准成绩'}</h2>
   <p>${local?'请为每位 AI 填写不同的显示名，接入模型并完成对局。演示和练习可在对局记录里查看。':'请检查本机服务，或切换到其他赛组。'}</p>
   <a class="btn accent" href="${play}">${icon('game')}配置对局</a></section>`
  return
 }
 target.innerHTML=`<section class="ranking">
   ${context(rows,arc,local,set,filtered.length-rows.length,multi)}
   ${leaderboard(rows,arc,multi)}
  </section>
  <section class="rankReplays">
   <div class="sectionHead row"><h2>${icon('replay',22)}逐局回放</h2>
    <a href="${play}">新建评测 ${icon('plus',17)}</a></div>
   <div id="matchRows"></div>
   <div class="pager" id="paging" hidden><button class="btn" id="prevPage">${icon('back',15)}上一页</button>
    <span id="pageNumber" aria-live="polite"></span><button class="btn" id="nextPage">下一页${icon('arrow',15)}</button></div>
  </section>`
 const per=8,count=Math.ceil(rows.length/per)
 function show(index,scroll){
  const curr=Math.max(1,Math.min(index,count))
  $('matchRows').innerHTML=table(rows.slice((curr-1)*per,curr*per),true)
  $('pageNumber').textContent=curr+' / '+count
  $('prevPage').disabled=curr===1
  $('nextPage').disabled=curr===count
  $('paging').hidden=count===1
  for(const [id,delta] of [['prevPage',-1],['nextPage',1]])$(id).onclick=()=>{
   const url=new URL(location.href)
   url.searchParams.set('p',curr+delta)
   history.replaceState(null,'',url)
   show(curr+delta,true)
  }
  if(scroll)document.querySelector('.rankReplays').scrollIntoView({block:'start'})
 }
 show(parseInt(params.get('p'),10)||1,false)
}
