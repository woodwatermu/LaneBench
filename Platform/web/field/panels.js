import {esc,icon,sideName,fmt,reason,download,$,all,games,modal} from '../ui.js'
import {pairSummary,replayHome} from '../records.js'
import {metrics} from './catalog.js'
import {palette} from './core.js'
export function treeDetails(rec,side){
 const book=rec.tape.tactics[side]
 if(!book)return
 const title=esc(rec.players[side])+' · '+esc(book.title)
 const contents=Object.entries(book.branches).map(([name,rows])=>{
   const parts=rows.map((r,i)=>'<div class="treeRow"><small>'+String(i+1).padStart(2,'0')+'</small><div><b>'+esc(r.label||r.do)+'</b><code>'+esc(r.when.join(' ∧ ')||'其余情况')+'</code></div><span>'+esc(r.do)+'</span></div>').join('')
   return '<details class="treePart"><summary>'+esc(name)+' · '+rows.length+' 条</summary>'+parts+'</details>'
 }).join('')
 modal('参赛行为树','<p>'+title+'</p>'+contents,
  '<div class="ruleFooter"><button class="btn" id="saveBook">'+icon('downfile')+'导出 JSON</button></div>')
 $('saveBook').onclick=()=>{
   const a=document.createElement('a')
   a.href=URL.createObjectURL(new Blob([JSON.stringify(book,null,2)],{type:'application/json'}))
   a.download=rec.game+'-'+side+'-tree.json';a.click()
   setTimeout(()=>URL.revokeObjectURL(a.href),3000)
 }
}
const eLabel={capture:'占领',escort:'护航胜出',convoy:'补给船驶入外海',phase:'战局推进',return:'指挥部重建',routed:'突破敌方基地',research:'战术强化',land:'登陆舰投送部队',vein:'矿区补充',finish:'比赛结束',support:'风暴打击'}
export function highlights(rec,events){
 const list=events.filter(e=>['routed','return','phase','escort','research','finish','land'].includes(e.type)||e.type==='support'&&e.kind==='storm'||e.type==='capture'&&e.time>892)
 return list.map(e=>{
   const k=e.type==='routed'?e.by:e.side,desc=eLabel[e.type]||''
   const extra=e.name||e.type==='phase'&&['','','研发','攻坚','决战'][e.phase]||e.type==='research'&&games[rec.game].channels.research.actions[e.kind]||''
   return {time:e.time,k,desc:desc+(extra?' · '+extra:''),pos:Number.isFinite(e.x)?{x:e.x,z:e.z}:null}
 })
}
export function moments(rec,items,play){
 const target=$('moments')
 if(!target)return
 target.innerHTML='<div class="row"><h2>关键时刻</h2><small>点击跳到事件前</small></div><div class="momentList">'+items.map(({time,k,desc},index)=>{
   const side=rec.players[k]
   return '<button class="moment" data-mark="'+index+'"><span>'+fmt(time)+'</span><span style="color:'+(palette[Object.keys(rec.players).indexOf(k)]||'var(--sub)')+'">'+esc(side||'全场')+'</span><strong>'+esc(desc)+'</strong>'+icon('play',13)+'</button>'
 }).join('')+'</div>'
 all('[data-mark]').forEach(b=>b.onclick=()=>{const entry=items[+b.dataset.mark];play(Math.max(0,entry.time-2.3),entry)})
}
export function showBranches(rec,side,log){
 const book=rec.tape?.tactics?.[side],target=$('branches')
 if(!target)return
 if(!book){target.innerHTML='<p class="hint">手动指挥，选择其他席位可查看行为树。</p>';return}
 const spec=games[rec.game]
 const html='<div class="row"><h2>'+esc(rec.players[side])+'</h2><button class="textBtn" id="bookDetail">'+icon('code')+'查看行为树</button></div><div class="liveRules">'+Object.keys(book.branches).map(name=>{
   const choice=log?.[name],r=book.branches[name][choice?.index]
   return '<div><small>'+spec.channels[name].description+'</small><strong>'+esc(r?spec.channels[name].actions[choice.action]:'等待')+'</strong><span>'+esc(r?.label||r?.when.join(' ∧ ')||(r?'默认分支':'—'))+'</span></div>'
 }).join('')+'</div>'
 if(target._content===html)return
 target._content=html;target.innerHTML=html
 $('bookDetail').onclick=()=>treeDetails(rec,side)
}
export function duelBars(rec){
 const {score}=rec.tape
 const name=k=>'<strong class="'+k+'">'+esc(rec.players[k])+'</strong>'
 const fields=metrics[rec.game].slice()
 if(rec.stats)fields.push(['ms','接口毫秒'])
 return '<div class="scoreCard"><div class="pair">'+name('blue')+'<em>VS</em>'+name('red')+'</div>'+fields.map(([id,label])=>{
   const stat=k=>Math.round((id==='ms'?rec.stats[k].ms:score[k][id])||0)
   const x=stat('blue'),y=stat('red'),z=Math.max(1,x,y)
   return '<div class="pair metric"><span>'+x.toLocaleString()+'<i><b style="width:'+(x/z*100)+'%"></b></i></span><small>'+label+'</small><span><i><b style="width:'+(y/z*100)+'%"></b></i>'+y.toLocaleString()+'</span></div>'
 }).join('')+'</div>'
}
export function report(rec,items,play,rematch,custom=''){
 const {game,map,seed,tape,players,result}=rec
 const victor=players[result.winner],spec=games[game],isDraw=result.winner==='draw'
 const tag=rec.imported?'导入战报':rec.human?'手动练习':rec.builtIn?'示范存档':rec.training?'本机演示':'行为树评测'
 $('root').innerHTML=`<article class="report">
  <div class="crumb"><a href="./">${icon('back',17)}游戏大厅</a><span>/</span>${spec.name}<span>/</span>评测结果</div>
  <section class="resultHero ${isDraw?'tie':result.winner}"><div class="trophy">${icon('medal',48)}</div>
   <div class="outcome"><small>${spec.map[map]} · #${seed} · ${rec.league?'模型联赛':tag}</small><h1>${isDraw?'本局平局':esc(victor)+' 获胜'}</h1>
   <p>${reason[result.reason]} · ${fmt(result.time)} · 已复核</p></div>
   <div class="actions"><button class="btn ghost" id="replay">${icon('replay')}回放整局</button>
    <button class="btn accent" id="again">${icon('swap')}${rec.human?'再练一局':spec.maxSeats?'再次配置':'换边再赛'}</button></div>
  </section>
  <div class="sectionHead row"><h2>${spec.maxSeats?'本场排名':'双方表现'}</h2><div class="actions">${rec.league?`<a href="${replayHome(rec)}">${icon('back',17)}返回榜单</a>`:''}<button class="textBtn" id="export">${icon('downfile',17)}导出 JSON</button><a href="?game=${game}&map=${map}&seed=${seed}">新建评测${icon('right',16)}</a></div></div>
  <div id="pairSummary"></div>${spec.maxSeats?'':duelBars(rec)}${custom}
  <div class="sectionHead row"><h2>赛前战术</h2><small>点选选手可检查分支</small></div>
  <div class="treeList">${Object.entries(tape.tactics).map(([k,b])=>!b?'':'<button class="btn" data-tree="'+k+'">'+icon('bot')+esc(players[k])+' · '+esc(b.title)+icon('right',14)+'</button>').join('')}</div>
  <section id="moments"></section>
 </article>`
 if(!spec.maxSeats)void pairSummary(rec,$('pairSummary'))
 $('replay').onclick=()=>play(0)
 $('export').onclick=()=>download(tape,rec.league&&rec.id)
 $('again').onclick=()=>rec.human?location.assign('?game='+game+'&map='+map+'&seed='+seed+'&practice=1'):rematch(rec,!spec.maxSeats)
 all('[data-tree]').forEach(b=>b.onclick=()=>treeDetails(rec,b.dataset.tree))
 moments(rec,items,play)
 window.scrollTo(0,0)
}
