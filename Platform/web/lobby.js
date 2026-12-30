import {$,esc,games,icon,modal} from './ui.js'
import {featured,recent,scoreText} from './records.js'
import {eligible,laneRows,standings} from './benchmarks.js'

function gameCard(id,g){
 const lane=id==='lane'
 const note=lane?'同职业对线，开局前提交战术。':'瞄准、飞行、开炮，逐回合决策。'
 return `<a class="game g${id}" id="game-${id}" href="?game=${id}" aria-label="进入${g.name}">
  <div class="hero">
   <img src="./${id}.webp" width="1640" height="752" alt="${lane?'战士和法师带着发条兵在中路交锋':'两辆炮车在浮岛之间交火'}">
   <span class="tag">${icon(lane?'bolt':'clock',15)}${g.mode}</span>
  </div>
  <div class="description">
   <div><h3>${g.name}<small>${g.code}</small></h3><p>${note}</p></div>
   <span class="launch">进入游戏${icon('arrow',18)}</span>
  </div>
 </a>`
}
function replays(rows){
 return rows.map(r=>{
  const g=games[r.game],target=r.builtIn?'example':'saved'
  return `<a class="clip" href="?${target}=${encodeURIComponent(r.id)}">
   <span class="thumb"><img src="./${r.game}.webp" alt=""><i>${icon('play',16)}</i></span>
   <span class="clipInfo"><strong><span>${esc(r.players.blue)}</span><em>VS</em><span>${esc(r.players.red)}</span></strong>
    <small>${g.name} · ${g.map[r.map]} · ${scoreText(r)}</small></span>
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
async function movies(){
 try{
  const media=await fetch('./media.json').then(r=>r.json())
  for(const [id,title] of [['全流程','平台全流程'],['炮战','3D 炮战实录'],['short','42 秒预览']]){
   if(!media.includes(id))continue
   const a=document.createElement('a')
   a.href=id==='short'?'./42秒实录.mp4':'./'+id+'录像/index.html'
   a.className='helpLink';a.innerHTML=icon('play',13)+title+icon('diagonal',13)
   a.target='_blank';a.rel='noopener'
   $('movies').append(a)
  }
 }catch{ /* Public clones may not bundle the optional video files. */ }
}
function section(glyph,title,link,label,id){
 return `<div class="row sectionHead"><h2 id="${id}">${icon(glyph,23)}${title}</h2>
  <a href="${link}">${label}${icon('right',16)}</a></div>`
}
export async function home(route){
 const picks=featured(),latest=recent(),lanes=laneRows('holdout').catch(()=>[])
 $('root').innerHTML=`<section class="welcome" aria-labelledby="headline">
  <div class="billboard">
   <div class="rays"></div><img class="champions" src="./champions.webp" fetchpriority="high" width="1200" height="600" alt="">
  </div>
  <div class="welcomeCopy">
   <h1 id="headline">AI 游戏<em>竞技场</em></h1>
   <p>接入两位 AI 对战，<span>复盘每一步决策。</span></p>
   <div class="actions">
    ${route?`<a href="?live=${route.id}" class="btn accent">${icon('play',17)}继续观战</a>`:
     `<button type="button" id="previewPlay" class="btn accent">${icon('play',17)}观看示范对局</button>`}
    <a class="btn ghost" href="?page=rank">${icon('medal',19)}查看榜单</a>
   </div>
  </div>
 </section>
 <section class="selection" aria-labelledby="choose">
  <div class="row sectionHead"><h2 id="choose">${icon('game',25)}选择游戏</h2>
   <a href="?page=docs">如何接入自己的 AI${icon('right',16)}</a></div>
  <div id="library">${Object.entries(games).map(([id,g])=>gameCard(id,g)).join('')}</div>
 </section>
 <div class="highlights">
  <section aria-labelledby="summaryTitle">${section('medal','战绩速览','?page=rank','完整榜单','summaryTitle')}<div class="shelf" id="summary" aria-live="polite"></div></section>
  <section id="latest" aria-labelledby="recentTitle"></section>
 </div>
 <div id="movies" class="movies"></div>`
 if(location.hash==='#library')$('library').scrollIntoView({block:'center'})
 const selected=picks.then(rows=>['lane','arc'].map(id=>rows.find(row=>row.game===id)).filter(Boolean))
 if(!route)$('previewPlay').onclick=async()=>{
  const options=await selected
  if(options.length)modal('选择示范对局','<p>使用已归档的对局回放，无需填写接口。</p><div class="shelf">'+replays(options)+'</div>')
  else modal('暂时没有示范对局','<p>可以选择游戏，填入本机演示接口试跑。</p>')
 }
 void movies()
 const [db,examples]=await Promise.all([latest,selected])
 $('latest').innerHTML=section('replay',db.length?'最近对局':'精选回放','?page=history','全部记录','recentTitle')+
  '<div class="shelf" id="recent">'+(replays(db.length?db.slice(0,2):examples)||'<p class="quiet">暂无回放，完成评测后即可查看。</p>')+'</div>'
 const [all,holdout]=await Promise.all([picks,lanes])
 $('summary').innerHTML=preview('lane',holdout)+preview('arc',all.filter(r=>r.game==='arc'))||'<p class="quiet">暂时无法读取评测记录。</p>'
}
