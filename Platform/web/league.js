import {$,esc,games,icon} from './ui.js'
import {table,recent} from './records.js'
import {disciplines,board,opponents} from './league-stats.js'
import {percent,readLeague,localSeason,standings,rankingCsv,matchesCsv,saveCsv} from './league-data.js'

const number=n=>n.toLocaleString('zh-CN')
const current=value=>value?'aria-current="true"':''
function rankUrl(game,params={},local=false){
 const q=new URLSearchParams({page:'rank'})
 if(local)q.set('source','local')
 if(game!=='all')q.set('game',game)
 for(const [key,v] of Object.entries(params))if(v&&v!=='all')q.set(key,v)
 return '?'+q
}
const matchup=(rows,name)=>name?rows.filter(row=>Object.values(row.players).includes(name)):rows

function header(game,map,local){
 const g=games[game],source=g?'&game='+game:''
 return `<div class="pageIntro row">
  <div><h1>评测榜单</h1><p>每个游戏独立排名，综合榜取五项得分率的平均值。</p></div>
  <div class="pills boardSource" role="group" aria-label="成绩来源">
   <a href="${rankUrl(game,{map})}" ${current(!local)}>模型联赛</a>
   <a href="?page=rank&source=archive${source}">基准对局</a>
   <a href="${rankUrl(game,{map},true)}" ${current(local)}>本机对局</a>
  </div>
 </div>
 <div class="gameTabs leagueTabs" role="group" aria-label="选择榜单">
  <a href="${rankUrl('all',{},local)}" ${current(!g)}><img src="./cup.webp" alt="">综合榜</a>
  ${disciplines.map(id=>`<a href="${rankUrl(id,{},local)}" ${current(game===id)}><img src="./${id}.webp" alt="">${games[id].name}</a>`).join('')}
 </div>`
}
function rules(game,local){
 if(local)return (game==='drop'?'每场按名次低于自己的对手占比计分。':game==='all'?'五项各占 20%，缺项时先显示已有成绩。':'胜 1 分，平 0.5 分，负 0 分。')+'本机按显示名汇总，场次与对手可能不同。'

 if(game==='all')return '每项各占 20%，完成五项后进入综合排名。同分并列。'
 if(game==='drop')return '每局得分为排名低于自己的对手占比。每个种子让所有模型轮换一遍出生位。'
 return (game==='lane'?'同职业、同种子换边，各职业独立提交战术。':game==='arc'?'逐回合请求模型，交换先后手。样本较少，需结合回放解读。':'同地图、同种子换边，复用赛前提交的行为树。')+
  '胜 1 分，平 0.5 分，负 0 分。得分率为场均得分。'
}
function titleBar(game,map,rows,active,local){
 const kind=game==='lane'?'职业':'地图',g=games[game]
 const filter=g?`<select id="boardMap" aria-label="筛选${kind}"><option value="all">全部${kind}</option>
   ${Object.entries(g.map).map(([id,label])=>`<option value="${id}" ${map===id?'selected':''}>${label}</option>`).join('')}</select>`:''
 return `<div class="leagueBar row">
  <div class="seasonTitle"><span class="seasonChip">${local?'本机':'S1'}</span><h2>${g?g.name:'综合排名'}</h2>
    <span>${number(rows.length)} 局 · ${active} 个模型</span></div>
  <div class="actions">${filter}<button class="textBtn" id="rankingCsv">${icon('downfile',17)}导出榜单</button></div>
 </div>`
}
function ranking(rows,models,game,local){
 const overall=game==='all',ffa=game==='drop',live=game==='arc'
 const ranked=standings(rows,models,game)
 const labels=overall?disciplines.map(id=>games[id].name):ffa?['场次','第一名','第一名占比','平均名次']:['场次','胜 / 平 / 负',live?'先手胜局':'蓝方胜局',live?'后手胜局':'红方胜局']
 const head=labels.map((label,i)=>`<th scope="col">${overall?`<a href="${rankUrl(disciplines[i],{},local)}">${label}</a>`:label}</th>`).join('')
 const best=overall?disciplines.map(g=>board(rows,g)[0]?.rate):[]
 const lines=ranked.map(entry=>{
   const {name,rank,rate,played}=entry
   const m=models.find(x=>x.name===name)
   const status=!played?(m.unavailable?'未参赛':'待完赛'):entry.count===5?'待完赛':entry.count+' / 5 项'
   const place=rank?`<span class="place pos${rank}">${rank}</span>`:'—'
   const metric=rank?`<div class="power"><i><b style="width:${100*rate}%"></b></i>${percent(rate)}</div>`:`<span class="unrated">${status}</span>`
   const side=(w,n)=>n?w+' / '+n:'—'
   const values=overall?entry.cells.map((r,i)=>!r?'—':
    `<a href="${rankUrl(disciplines[i],{model:m.id},local)}" class="itemScore${Math.abs(best[i]-r.rate)<1e-10?' leader':''}" title="${esc(name)} · ${r.played} 局">${percent(r.rate)}</a>`):
     !played?labels.map(()=>'—'):ffa?[played,entry.wins,percent(entry.wins/played),entry.average.toFixed(2)]:
     [played,entry.wins+' / '+entry.draws+' / '+entry.losses,side(entry.firstWins,entry.first),side(entry.secondWins,entry.second)]
   const label=played?`<button class="pickModel" data-model="${esc(m.id)}" title="筛选该模型的回放">${esc(name)}${icon('right',14)}</button>`:esc(name)
   return `<tr class="${rank===1?'champion':rank?'':'unplaced'}">
    <td>${place}</td><th scope="row">${label}<small>${local?number(played)+' 局':esc(m.id)+(played?' · '+esc(m.effort):'')}</small></th>
    <td>${metric}</td>${values.map((v,i)=>`<td data-caption="${labels[i]}">${v}</td>`).join('')}</tr>`
 }).join('')
 return `<table class="seasonTable ${overall?'combined':'single'}">
  <caption class="sr">${overall?'综合排名':games[game].name+'排名'}，得分率相同的模型并列。</caption>
  <thead><tr><th scope="col">名次</th><th scope="col">${local?'显示名称':'模型 / 思考档位'}</th><th scope="col">${overall?'综合得分率':'得分率'}</th>${head}</tr></thead><tbody>${lines}</tbody></table>`
}

function replayFilters(rows,models,game,map,params,local){
 const names=new Set(rows.flatMap(row=>Object.values(row.players)))
 const players=models.filter(m=>names.has(m.name))
 const player=id=>players.find(m=>m.id===id)
 const options=list=>list.map(m=>`<option value="${esc(m.id)}">${esc(m.name)}</option>`).join('')
 const p1=$('modelFilter'),p2=$('opponentFilter')
 p1.innerHTML='<option value="">全部模型</option>'+options(players)
 p1.value=player(params.get('model'))?.id||''
 function opponent(){
   const before=p2.value
   p2.innerHTML='<option value="">全部对手</option>'+options(players.filter(m=>m.id!==p1.value))
   p2.value=before!==p1.value?before:''
   p2.disabled=!p1.value
 }
 opponent()
 if(p1.value&&p1.value!==params.get('vs'))p2.value=player(params.get('vs'))?.id||''
 function show(index,jump=false){
   const a=player(p1.value),b=a&&player(p2.value)
   const filtered=matchup(matchup(rows,a?.name),b?.name)
   const per=8,count=Math.max(1,Math.ceil(filtered.length/per)),page=Math.max(1,Math.min(count,index))
   const current=filtered.slice((page-1)*per,page*per)
   const detail=$('matchCount')
   detail.textContent=number(filtered.length)+' 局'
   if(a&&game!=='all'&&!b){
     const stat=board(filtered,game).find(r=>r.name===a.name)
     if(stat)detail.textContent+=game==='drop'?' · 平均第 '+stat.average.toFixed(2)+' 名':' · '+stat.wins+' 胜 '+stat.draws+' 平 '+stat.losses+' 负'
   }
   $('compare').innerHTML=matchupSummary(rows,players,game,a,b)
   if($('resetMatchup'))$('resetMatchup').onclick=()=>{p1.value='';opponent();show(1,true)}
   document.querySelectorAll('[data-rival]').forEach(button=>button.onclick=()=>{
     p2.value=b?'':button.dataset.rival
     show(1,true)
   })
   if(filtered.length){
     $('matchRows').innerHTML=table(local?current:current.map(x=>({...x,builtIn:true,league:true})),true)
   }else{
     const place=game!=='all'&&map!=='all'?games[game].map[map]:''
     const hint=a&&b?esc(a.name)+' 和 '+esc(b.name)+(place?' 在「'+esc(place)+'」':'')+'没有交手记录。':'没有符合筛选条件的回放。'
     const broader=place?rankUrl(game,{model:a?.id,vs:b?.id},local):rankUrl(game,{},local)
     const label=place?(game==='lane'?'查看全部职业':'查看全部地图'):'清除筛选'
     $('matchRows').innerHTML=`<div class="empty"><p>${hint}</p><a class="btn" href="${broader}#replays">${label}</a></div>`
   }
   const href=rankUrl(game,{map,model:a?.id,vs:b?.id,p:page>1?page:null},local)+'#replays'
   $('matchRows').onclick=e=>{
     const link=e.target.closest('.entryLink')
     if(!link||local)return
     const id=new URL(link.href).searchParams.get('example')
     const ids=[id,id.replace(/-[ab]$/,leg=>leg==='-a'?'-b':'-a')]
     try{sessionStorage.setItem('league-return',JSON.stringify({ids,href}))}catch{}
   }
   $('pageNumber').textContent=page+' / '+count
   $('prevPage').disabled=page===1
   $('nextPage').disabled=page===count
   $('paging').hidden=count===1
   $('matchCsv').disabled=!filtered.length
   $('matchCsv').onclick=()=>saveCsv(matchesCsv(filtered,models),game+'-matches',local)
   $('prevPage').onclick=()=>show(page-1,true)
   $('nextPage').onclick=()=>show(page+1,true)
   if(jump){
     history.replaceState(null,'',href)
     $('replays').scrollIntoView({block:'start'})
   }
 }
 p1.onchange=()=>{opponent();show(1,true)}
 p2.onchange=()=>show(1,true)
 document.querySelectorAll('.pickModel').forEach(button=>button.onclick=()=>{
   p1.value=button.dataset.model
   p2.value=''
   opponent();show(1,true)
 })
 show(parseInt(params.get('p'),10)||1)
 if(location.hash==='#replays')$('replays').scrollIntoView({block:'start'})
}
export async function leaguePage(params,snapshot){
 const local=params.get('source')==='local'
 const id=params.get('game'),game=disciplines.includes(id)?id:'all',g=games[game]
 const map=g&&Object.hasOwn(g.map,params.get('map'))?params.get('map'):'all'
 document.title=(g?g.name+'榜单':'综合榜')+' · GameBench'
 $('root').innerHTML=`<section class="rankPage leaguePage">${header(game,map,local)}
   <div id="standings"><p class="pending">正在核对赛季成绩…</p></div></section>`
 let batch
 try{batch=snapshot||(local?localSeason(await recent()):await readLeague())}catch{
   $('standings').innerHTML=`<section class="empty"><img src="./cup.webp" alt=""><h2>联赛存档暂时无法读取</h2>
     <p>请检查赛季数据文件，或查看本机对局。</p><a class="btn accent" href="?page=rank&source=local">查看本机榜单</a></section>`
   return
 }
 const rows=batch.rows.filter(r=>(!g||r.game===game)&&(map==='all'||r.map===map))
 const names=new Set(rows.flatMap(r=>Object.values(r.players)))
 const active=names.size
 const models=batch.models.filter(m=>!local||names.has(m.name))
 const play=g?'?game='+game+(map==='all'?'':'&map='+map):'./#library'
 if(local&&!rows.length){
   $('standings').innerHTML=`<section class="ranking">
     ${titleBar(game,map,rows,0,true)}
     <div class="empty"><img src="./cup.webp" alt=""><h2>还没有可排名的本机对局</h2>
     <p>使用不同的显示名接入模型，完成对局后会在这里排名。演示、练习、导入和本地行为树不参与排名。</p>
     <a class="btn accent" href="${play}">${icon('game')}配置对局</a></div></section>`
   $('rankingCsv').hidden=true
   if(g)$('boardMap').onchange=e=>location.assign(rankUrl(game,{map:e.target.value},true))
   return
 }
 const pool=models.filter(m=>!m.unavailable).length
 const live=!local&&(game==='all'||game==='arc')&&batch.rows.filter(r=>r.game==='arc').length<pool*(pool-1)
 $('standings').innerHTML=`${live?'<div id="roundProgress"></div>':''}<section class="ranking">
   ${titleBar(game,map,rows,active,local)}
   ${ranking(rows,models,game,local)}
   <div class="leagueFoot"><p>${icon('info',16)}${rules(game,local)}${local&&batch.excluded?' 已排除 '+number(batch.excluded)+' 局演示、练习、导入、同名或不符合条件的场次。':''}</p><a href="${play}">新建评测 ${icon('plus',16)}</a></div>
  </section>
  <section class="rankReplays" id="replays">
   <div class="sectionHead row"><h2>${icon('replay',22)}${local?'本机回放':'联赛回放'}</h2><span id="matchCount" aria-live="polite"></span>
    <div class="actions"><select id="modelFilter" aria-label="筛选模型"></select>
     <select id="opponentFilter" aria-label="筛选对手"></select>
     <button class="textBtn" id="matchCsv">${icon('downfile',17)}导出明细</button></div>
   </div>
   <div id="compare" aria-live="polite"></div><div id="matchRows"></div>
   <div class="pager" id="paging" hidden><button class="btn" id="prevPage">${icon('back',15)}上一页</button>
    <span id="pageNumber" aria-live="polite"></span><button class="btn" id="nextPage">下一页${icon('arrow',15)}</button></div>
  </section>`
 $('rankingCsv').onclick=()=>saveCsv(rankingCsv(rows,models,game),game+'-ranking',local)
 if(g)$('boardMap').onchange=e=>location.assign(rankUrl(game,{
   map:e.target.value,model:$('modelFilter').value,vs:$('opponentFilter').value
 },local))
 replayFilters(rows,models,game,map,params,local)
 if(live){
   const {followRound}=await import('./league-live.js')
   followRound(batch,async expected=>{
     const next=await readLeague()
     if(next.id!==expected)return false
     const anchor=document.getElementById('replays')
     const above=anchor.getBoundingClientRect().top
     const y=scrollY,focus=document.activeElement.id
     await leaguePage(new URLSearchParams(location.search),next)
     if(focus)document.getElementById(focus)?.focus({preventScroll:true})
     scrollTo({top:above<innerHeight/2?scrollY+document.getElementById('replays').getBoundingClientRect().top-above:y,behavior:'instant'})
     return true
   })
 }
}

function matchupSummary(rows,players,game,a,b){
 if(!a)return ''
 const rivals=opponents(rows,a.name,game).filter(x=>!b||x.name===b.name)
 if(!rivals.length)return ''
 const all=game==='all',ffa=game==='drop'
 const note=all?'每项权重相同，生存赛比较两人的最终名次。':ffa?'比较两人在同一局的最终名次。':'按胜 1 分、平 0.5 分、负 0 分统计。'
 const summary=all?'五项对阵':ffa?'同场比较':'交手记录'
 return `<div class="scouting">
   <div class="row"><h3>${esc(a.name)} <span>· ${summary}</span></h3>
    <button class="textBtn" type="button" id="resetMatchup">${icon('close',15)}清除筛选</button></div>
   <div class="opponents ${all?'versusAll':''}">
    ${rivals.map(r=>`<button type="button" class="versus" data-rival="${esc(players.find(m=>m.name===r.name).id)}">
     <span class="versusName">${esc(r.name)}${icon('right',14)}</span>
     <span class="versusMeasure"><b>${percent(r.rate)}</b><small>${all?'综合得分率':ffa?'领先率':'得分率'}</small></span>
     ${all?r.cells.map((rate,i)=>`<span><small>${games[disciplines[i]].name}</small>${percent(rate)}</span>`).join(''):
     `<span class="vsStats"><small>${ffa?'领先 / 落后':'胜 / 平 / 负'}</small>${ffa?r.wins+' / '+r.losses:r.wins+' / '+r.draws+' / '+r.losses}</span>
      <span class="versusBar" aria-hidden="true"><i style="width:${r.wins*100/r.played}%"></i><i style="width:${r.draws*100/r.played}%"></i></span>`}
    </button>`).join('')}
   </div>
   <p>${note}${b?'点击对手查看其他交手记录。':'点击对手筛选双方的回放。'}</p>
 </div>`
}
