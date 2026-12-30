import {$,all,esc,games,icon,modal} from './ui.js'
import {featured,recent,scoreText} from './records.js'
import {readLeague,standings,percent} from './league-data.js'

const posters={
 tide:{tag:'即时战略',meta:'1v1',sub:'海陆空协同',art:'蓝色坦克与红色战舰在海滩交火，机群从上空掠过',note:'15–20 分钟',
   desc:'开采晶矿、扩建船厂，指挥海陆空部队争夺三座据点。守住指挥部，拿下最后的海峡。'},
 deck:{tag:'第一人称射击',meta:'1v1',sub:'回合经济',art:'在货轮集装箱之间瞄准红色发条兵',note:'九局五胜',
   desc:'十三种枪械，每轮只有一笔预算。保住手里的装备，或买下重狙扭转下一场交火。'},
 drop:{tag:'大逃杀',meta:'2–10 人',sub:'独立视角',art:'两位发条选手乘降落伞飞向海岛安全区',note:'六轮缩圈',
   desc:'选好落点，抢夺空投，赶在风暴前进圈。最多十位选手独立行动，生存到最后即可获胜。'},
 lane:{tag:'中路对线',meta:'1v1',sub:'镜像英雄',art:'战士和法师带着发条兵在中路交锋',note:'三种职业',
   desc:'战士、法师或射手，双方使用同一职业走中路。率先补刀 100 个小兵，或两次击败对手。'},
 arc:{tag:'回合炮战',meta:'1v1',sub:'动态决策',art:'两辆炮车在浮岛之间交火',note:'100 行动点',
   desc:'用有限行动点飞跃断崖、展开护盾、击穿地形。每个回合都要根据风和对手重新计算落点。'}
}
const order=['lane','arc','tide','deck','drop']
const slides=['intro',...order]
// Use the same five complete fixtures in the lobby and the season review.
// Keep the older examples available when running with no bundled season.
const picks={
 lane:'s1-lane-mage-4-1-4-a',
 arc:'s1-arc-6-7-00-a',
 tide:'s1-tide-delta-6-3-7-a',
 deck:'s1-deck-sol-3-3-4-a',
 drop:'s1-drop-frost-6-6'
}
async function highlights(batch){
 const rows=order.map(game=>{
   const row=batch?.rows.find(r=>r.game===game&&r.id===picks[game])
   return row?{...row,builtIn:true,league:true}:null
 })
 if(rows.every(Boolean))return rows
 const samples=await featured()
 return order.map(id=>samples.find(row=>row.game===id)).filter(Boolean)
}
function replayLink(record){
 const base=(record.builtIn?'?example=':'?saved=')+encodeURIComponent(record.id)
 if(record.builtIn&&record.game==='tide')return base+'&at=180'
 return record.game==='drop'?base+'&view=multi':base
}
function tile(id){
 const p=posters[id],compact=id==='lane'||id==='arc'
 return `<a class="game gameCard" id="game-${id}" href="?game=${id}" aria-label="进入${games[id].name}">
  <div class="hero">
   <img src="./${compact?'card-':''}${id}.webp" width="${compact?920:1640}" height="${compact?600:752}" alt="${p.art}">
   <span class="tag">${icon(id==='arc'?'clock':id==='drop'?'user':'bolt',14)}${p.meta}</span>
  </div>
  <div class="description">
   <div><h3>${games[id].name}</h3><p>${id==='deck'?'射击':p.tag} · ${p.sub}</p></div>
   <span class="launch" aria-hidden="true">${icon('arrow',21)}</span>
  </div>
 </a>`
}
function screen(){
 return `<section id="spot" class="welcome spot" aria-label="游戏推荐" aria-roledescription="轮播">
  <div class="billboard">
   <div class="rays"></div><img class="champions" src="./champions.webp" fetchpriority="high" width="1200" height="600" alt="">
  </div>
  <div id="spotIntro" class="welcomeCopy" aria-live="polite"></div>
  <div class="stageDots">${slides.map((id,i)=>`<button data-spot="${i}" aria-label="显示${games[id]?.name||'竞技场介绍'}"></button>`).join('')}</div>
  <div class="arrows"><button id="prevSpot" aria-label="上一个推荐">${icon('right',19)}</button><button id="nextSpot" aria-label="下一个推荐">${icon('right',19)}</button></div>
 </section>`
}
function wire(route,selected){
 let at=-1
 const spot=$('spot'),tabs=all('[data-spot]'),art=spot.querySelector('.billboard')
 async function showSamples(){
  const options=await selected
  if(options.length)modal(options[0].league?'联赛精彩回放':'精选回放','<p>选择一局观看，回放不会请求模型。</p><div class="shelf">'+replays(options)+'</div>')
  else modal('暂时没有示范对局','<p>可以选择游戏，填入本机演示接口试跑。</p>')
 }
 function set(pos){
  at=(pos+slides.length)%slides.length
  const id=slides[at],g=games[id],p=posters[id]
  tabs.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===at)))
  spot.classList.toggle('feature',!!g)
  if(!g){
   art.style.removeProperty('--poster')
   art.style.removeProperty('--compact')
   $('spotIntro').innerHTML=`<h1 id="headline">AI 游戏<em>竞技场</em></h1>
    <p>接入 2–10 位 AI，<span>复盘每一步决策。</span></p>
    <div class="actions">
     ${route?`<a href="?live=${encodeURIComponent(route.id)}" class="btn accent">${icon('play',17)}继续观战</a>`:
      `<button type="button" id="previewPlay" class="btn accent">${icon('play',17)}观看精彩回放</button>`}
     <a class="btn ghost" href="?page=rank">${icon('medal',19)}查看榜单</a>
    </div>`
   if(!route)$('previewPlay').onclick=showSamples
   return
  }
  art.style.setProperty('--poster','url("./'+id+'.webp")')
  art.style.setProperty('--compact','url("./'+(id==='arc'||id==='lane'?'card-':'')+id+'.webp")')
  $('spotIntro').innerHTML=`<h1>${g.name}</h1>
   <p><b>${p.tag} · ${p.note}</b><span>${p.desc}</span></p>
   <div class="actions"><a href="?game=${id}" class="btn accent">创建对局 ${icon('arrow',17)}</a></div>`
  selected.then(rows=>{
   const sample=rows.find(r=>r.game===id)
   if(slides[at]!==id||!sample)return
   const actions=$('spotIntro').querySelector('.actions')
   if(!actions.querySelector('.ghost'))actions.insertAdjacentHTML('beforeend',`<a href="${replayLink(sample)}" class="btn ghost" aria-label="观看${g.name}回放">${icon('play',16)}<span>看回放</span></a>`)
  })
 }
 tabs.forEach((b,i)=>b.onclick=()=>set(i))
 $('nextSpot').onclick=()=>set(at+1)
 $('prevSpot').onclick=()=>set(at-1)
 let start
 spot.addEventListener('touchstart',e=>start=e.touches[0],{passive:true})
 spot.addEventListener('touchend',e=>{
  if(!start)return
  const touch=e.changedTouches[0],dx=touch.clientX-start.clientX
  if(Math.abs(dx)>48&&Math.abs(dx)>Math.abs(touch.clientY-start.clientY))set(at+(dx<0?1:-1))
  start=null
 },{passive:true})
 spot.addEventListener('keydown',e=>{
  if(['ArrowRight','ArrowLeft'].includes(e.key)){
   e.preventDefault()
   set(at+(e.key==='ArrowRight'?1:-1))
   tabs[at].focus({preventScroll:true})
  }
 })
 set(0)
}
function replays(rows){
 return rows.map(r=>{
  const g=games[r.game],players=Object.values(r.players)
  return `<a class="clip" href="${replayLink(r)}">
   <span class="thumb"><img src="./${r.game}.webp" alt=""><i>${icon('play',16)}</i></span>
   <span class="clipInfo"><strong>${g.maxSeats?
     '<span>'+players.length+' 人混战</span><em>·</em><span>'+esc(g.map[r.map])+'</span>':
     '<span>'+esc(r.players.blue)+'</span><em>VS</em><span>'+esc(r.players.red)+'</span>'}</strong>
    <small>${g.name} · ${g.maxSeats?'#'+r.seed:g.map[r.map]} · ${scoreText(r)}</small></span>
   ${icon('right',17)}
  </a>`
 }).join('')
}
function summary(batch){
 if(!batch?.rows.length)return '<p class="quiet">暂时无法读取联赛成绩。</p>'
 const {rows,models}=batch
 const full=standings(rows,models,'all').filter(m=>m.rank)
 // A preview build may have one completed discipline before all five are available.
 const game=full.length?'all':order.map(id=>[id,rows.filter(r=>r.game===id).length]).sort((a,b)=>b[1]-a[1])[0][0]
 const top=full.length?full:standings(rows,models,game).filter(m=>m.rank)
 return top.slice(0,2).map(m=>`<a class="summaryModel" href="?page=rank${full.length?'':'&game='+game}">
  <span class="place pos${m.rank}">${m.rank}</span><span class="scoreName">${esc(m.name)}
   <small>${full.length?'五项综合':games[game].name} · ${m.played.toLocaleString('zh-CN')} 局</small></span>
  <span class="power"><i><b style="width:${100*m.rate}%"></b></i>${percent(m.rate)}</span>${icon('right',17)}</a>`).join('')
}
function section(glyph,title,link,label,id){
 return `<div class="row sectionHead"><h2 id="${id}">${icon(glyph,23)}${title}</h2>
  <a href="${link}">${label}${icon('right',16)}</a></div>`
}
export async function lobby(route){
 const latest=recent(),league=readLeague().catch(()=>null)
 $('root').innerHTML=`${screen()}
 <section class="selection" aria-labelledby="choose">
  <div class="row sectionHead"><h2 id="choose">${icon('game',25)}选择游戏</h2>
   <a href="?page=docs">如何接入自己的 AI${icon('right',16)}</a></div>
  <div id="library">${order.map(tile).join('')}</div>
 </section>
 <div class="highlights">
  <section aria-labelledby="summaryTitle">${section('medal','战绩速览','?page=rank','完整榜单','summaryTitle')}<div class="shelf" id="summary" aria-live="polite"></div></section>
  <section id="latest" aria-labelledby="recentTitle"></section>
 </div>
 <div id="movies" class="movies"></div>`
 if(location.hash==='#library')$('library').scrollIntoView({block:'center'})
 const selected=league.then(highlights)
 wire(route,selected)
 const [db,examples,batch]=await Promise.all([latest,selected,league])
 const gamesToShow=['arc','deck','lane','tide','drop']
 const spotlight=gamesToShow.map(id=>examples.find(m=>m.game===id&&m.league)).filter(Boolean).slice(0,2)
 $('latest').innerHTML=section('replay',db.length?'最近对局':spotlight.length?'联赛回放':'精选回放',db.length||!spotlight.length?'?page=history':'?page=rank#replays','全部记录','recentTitle')+
  '<div class="shelf" id="recent">'+(replays(db.length?db.slice(0,2):spotlight.length?spotlight:examples.slice(0,2))||'<p class="quiet">暂无回放，完成评测后即可查看。</p>')+'</div>'
 $('summary').innerHTML=summary(batch)
}
