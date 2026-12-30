import {$,all,esc,games,icon,modal,assets} from './ui.js'
import {featured,latest as latestRows,scoreText} from './records.js'
import {eligible,laneRows,standings} from './benchmarks.js'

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
function replayLink(record){
 const base=(record.builtIn?'?example=':'?saved=')+encodeURIComponent(record.id)
 if(record.builtIn&&record.game==='tide')return base+'&at=180'
 return record.game==='drop'?base+'&view=multi':base
}
function intro(route){
 return `<h1 id="headline">AI 游戏<em>竞技场</em></h1>
    <p>接入 2–10 位 AI，<span>复盘每一步决策。</span></p>
    <div class="actions">
     ${route?`<a href="?live=${encodeURIComponent(route.id)}" class="btn accent">${icon('play',17)}继续观战</a>`:
      `<button type="button" id="previewPlay" class="btn accent">${icon('play',17)}观看示范对局</button>`}
     <a class="btn ghost" href="?page=rank">${icon('medal',19)}查看榜单</a>
    </div>`
}
function tile(id,base){
 const p=posters[id],compact=id==='lane'||id==='arc'
 const file=(compact?'card-':'')+id+'.webp'
 return `<a class="game gameCard" id="game-${id}" href="?game=${id}" aria-label="进入${games[id].name}">
  <div class="hero">
   <img src="${base}xs-${file}" srcset="${base}xs-${file} ${compact?344:456}w, ${base}sm-${file} ${compact?520:720}w, ${base}${file} ${compact?920:1640}w" sizes="(max-width: 960px) 43vw, (max-width: 1380px) 18vw, 240px" width="${compact?920:1640}" height="${compact?600:752}" alt="${p.art}">
   <span class="tag">${icon(id==='arc'?'clock':id==='drop'?'user':'bolt',14)}${p.meta}</span>
  </div>
  <div class="description">
   <div><h3>${games[id].name}</h3><p>${id==='deck'?'射击':p.tag} · ${p.sub}</p></div>
   <span class="launch" aria-hidden="true">${icon('arrow',21)}</span>
  </div>
 </a>`
}
export function heroArt(base){
 return {srcset:base+'sm-champions.webp 672w, '+base+'champions.webp 1200w',sizes:'(max-width: 960px) 44vw, 530px'}
}
function screen(base){
 const {srcset,sizes}=heroArt(base)
 return `<section id="spot" class="welcome spot" aria-label="游戏推荐" aria-roledescription="轮播">
  <div class="billboard">
   <div class="rays"></div><img class="champions" src="${base}sm-champions.webp" srcset="${srcset}" sizes="${sizes}" fetchpriority="high" width="1200" height="600" alt="">
  </div>
  <div id="spotIntro" class="welcomeCopy" aria-live="polite">${intro()}</div>
  <div class="stageDots">${slides.map((id,i)=>`<button data-spot="${i}" aria-pressed="${i===0}" aria-label="显示${games[id]?.name||'竞技场介绍'}"></button>`).join('')}</div>
  <div class="arrows"><button id="prevSpot" aria-label="上一个推荐">${icon('right',19)}</button><button id="nextSpot" aria-label="下一个推荐">${icon('right',19)}</button></div>
 </section>`
}
function wire(room,selected){
 let route=null
 let at=-1
 const spot=$('spot'),tabs=all('[data-spot]'),art=spot.querySelector('.billboard')
 async function showSamples(){
  const options=await selected
  if(options.length)modal('选择示范对局','<p>使用已归档的回放，无需填写接口。</p><div class="shelf">'+replays(options)+'</div>')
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
   if(route||!$('previewPlay'))$('spotIntro').innerHTML=intro(route)
   if(!route)$('previewPlay').onclick=showSamples
   return
  }
  art.style.setProperty('--poster','url("'+assets+id+'.webp")')
  art.style.setProperty('--compact','url("'+assets+(id==='arc'||id==='lane'?'card-':'')+id+'.webp")')
  $('spotIntro').innerHTML=`<h1>${g.name}</h1>
   <p><b>${p.tag} · ${p.note}</b><span>${p.desc}</span></p>
   <div class="actions"><a href="?game=${id}" class="btn accent">创建对局 ${icon('arrow',17)}</a></div>`
  selected.then(rows=>{
   const sample=rows.find(r=>r.game===id)
   if(slides[at]!==id||!sample)return
   const actions=$('spotIntro').querySelector('.actions')
   if(!actions.querySelector('.ghost'))actions.insertAdjacentHTML('beforeend',`<a href="${replayLink(sample)}" class="btn ghost" aria-label="观看${g.name}示范局">${icon('play',16)}<span>看示范局</span></a>`)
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
 // A slow room check must not delay any navigation or reset a user's slide.
 return Promise.resolve(room).then(value=>{
  route=value
  if(route&&at===0&&spot.isConnected)set(0)
 })
}
function replays(rows,base=assets){
 return rows.map(r=>{
  const g=games[r.game],players=Object.values(r.players)
  return `<a class="clip" href="${replayLink(r)}">
   <span class="thumb"><img src="${base}sm-${r.game}.webp" alt=""><i>${icon('play',16)}</i></span>
   <span class="clipInfo"><strong>${g.maxSeats?
     '<span>'+players.length+' 人混战</span><em>·</em><span>'+esc(g.map[r.map])+'</span>':
     '<span>'+esc(r.players.blue)+'</span><em>VS</em><span>'+esc(r.players.red)+'</span>'}</strong>
    <small>${g.name} · ${g.maxSeats?'#'+r.seed:g.map[r.map]} · ${scoreText(r)}</small></span>
   ${icon('right',17)}
  </a>`
 }).join('')
}
function preview(id,rows){
 const list=standings(eligible(rows)),g=games[id]
 if(list.length!==2)return ''
 const [a,b]=list
 return `<a class="preview" href="?page=rank&game=${id}">
  <div><b>${g.name}</b><small>${id==='arc'?'回合实战':'留出集'} · ${rows.length} 局</small></div>
  <div class="duel"><div><span>${esc(a.name)}</span><b>${a.wins} <em>:</em> ${b.wins}</b><span>${esc(b.name)}</span></div>
   <div class="split" aria-hidden="true"><i style="width:${100*a.rate}%"></i><i style="width:${100*b.rate}%"></i></div>
  </div>${icon('right',17)}
 </a>`
}
function section(glyph,title,link,label,id){
 return `<div class="row sectionHead"><h2 id="${id}">${icon(glyph,23)}${title}</h2>
  <a href="${link}">${label}${icon('right',16)}</a></div>`
}
const samples=rows=>order.map(id=>rows.find(row=>row.game===id)).filter(Boolean)
function summaryMarkup(holdout,rows){
 return preview('lane',holdout)+preview('arc',rows.filter(r=>r.game==='arc'))||'<p class="quiet">暂时无法读取评测记录。</p>'
}
function recentMarkup(db,examples,base=assets){
 return section('replay',db.length?'最近对局':'精选回放','?page=history','全部记录','recentTitle')+
  '<div class="shelf" id="recent">'+(replays((db.length?db:examples).slice(0,2),base)||'<p class="quiet">暂无回放，完成评测后即可查看。</p>')+'</div>'
}
// Only data shipped with the release can be used for the shared document.
// Local opponents, keys, and active room links are filled in by the browser.
export function lobbyMarkup(snapshot,base=assets){
 const selected=snapshot?samples(snapshot.examples):[]
 const summary=snapshot?summaryMarkup(snapshot.holdout,snapshot.examples):''
 const latest=snapshot?recentMarkup([],selected,base):''
 const data=snapshot?'<template id="lobbyData">'+esc(JSON.stringify(selected))+'</template>':''
 return `${screen(base)}
 <section class="selection" aria-labelledby="choose">
  <div class="row sectionHead"><h2 id="choose">${icon('game',25)}选择游戏</h2>
   <a href="?page=docs">如何接入自己的 AI${icon('right',16)}</a></div>
  <div id="library">${order.map(id=>tile(id,base)).join('')}</div>
 </section>
 <div class="highlights">
  <section aria-labelledby="summaryTitle">${section('medal','战绩速览','?page=rank','完整榜单','summaryTitle')}<div class="shelf" id="summary" aria-live="polite">${summary}</div></section>
  <section id="latest" aria-labelledby="recentTitle">${latest}</section>
 </div>
 <div id="movies" class="movies"></div>`+data
}
export async function lobby(room){
 const snapshot=$('lobbyData')
 if(!snapshot)$('root').innerHTML=lobbyMarkup()
 if(location.hash==='#library')$('library').scrollIntoView({block:'center'})
 const picks=snapshot?Promise.resolve(JSON.parse(snapshot.content.textContent)):featured()
 const selected=picks.then(samples)
 const checked=wire(room,selected)
 if(!snapshot){
  const summary=$('summary'),lanes=laneRows('holdout').catch(()=>[])
  Promise.all([lanes,picks]).then(([rows,all])=>{summary.innerHTML=summaryMarkup(rows,all)})
 }
 // Finishing a match can add a new local replay. Read after the room check.
 const latest=$('latest')
 await checked
 if(!latest.isConnected)return
 const [db,examples]=await Promise.all([latestRows(),selected])
 if(!snapshot||db.length)latest.innerHTML=recentMarkup(db,examples)
}
