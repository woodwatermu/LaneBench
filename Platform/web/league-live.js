import {esc,games} from './ui.js'

// A running two-leg round robin can publish a small scoreboard while the
// archive still includes only pairs with two verified results.
function elapsed(now,start){
 const seconds=Math.max(0,Math.floor((now-start)/1000))
 return Math.floor(seconds/60)+' 分 '+String(seconds%60).padStart(2,'0')+' 秒'
}
export function livePanel(displayed,data,now=Date.now()){
 if(!data)return ''
 const {total,done,posted,waiting}=data
 const names=new Set(displayed.models.filter(m=>!m.unavailable).map(m=>m.name))
 const n=names.size
 if(n<2||data.id!==displayed.id||total!==n*(n-1)||posted!==displayed.rows.filter(r=>r.game==='arc').length||
    !Number.isInteger(done)||done>total||done<posted||!Array.isArray(waiting)||waiting.length!==total-done)return ''
 const lines=waiting.map(q=>{
   if(!q||!names.has(q.blue)||!names.has(q.red)||q.blue===q.red||!['blue','red'].includes(q.side)||
      !Number.isInteger(q.turn)||q.turn<1||q.turn>24||!Object.hasOwn(games.arc.map,q.map)||
      !Array.isArray(q.hp)||q.hp.length!==2||!q.hp.every(v=>Number.isInteger(v)&&v>=0&&v<=1000))return ''
   const active=Number.isSafeInteger(q.since)&&q.since>0
   const task=active?esc(q[q.side])+' 正在决策 · 已用 <time data-began="'+q.since+'">'+elapsed(now,q.since)+'</time>':'等待下一次操作'
   const other=names.has(q.other)?'另一局由 '+esc(q.other)+' 获胜':q.other==='平局'?'另一局平局':''
   return `<li><div><b>${games.arc.map[q.map]} · 第 ${q.turn} 回合</b><small>${other}</small></div>
    <div class="liveTeams"><span>${esc(q.blue)} <b>${q.hp[0]}</b></span><i>生命</i><span><b>${q.hp[1]}</b> ${esc(q.red)}</span></div>
    <span>${task}</span></li>`
 }).join('')
 const extra=done-posted
 return `<section class="liveLeague" aria-label="浮空炮手赛况">
   <div class="liveHeadline"><strong>浮空炮手 · 已结束 ${done} / ${total} 局</strong>
    <span>${posted} 局已计分${extra?' · '+extra+' 局待'+(done===total?'核验':'换边核验'):''}</span>
    <small>${done===total?'正在核验回放':'每手实时请求模型'} · 自动更新</small></div>
   <div class="liveMeter" role="progressbar" aria-label="已结束场次" aria-valuenow="${done}" aria-valuemin="0" aria-valuemax="${total}"><i style="width:${100*done/total}%"></i></div>
   ${lines?'<ul>'+lines+'</ul>':''}</section>`
}

export function followRound(batch,update){
 const panel=document.getElementById('roundProgress')
 if(!panel)return
 let rendered,busy=false,unavailable=false,stopped=false
 const count=batch.rows.filter(r=>r.game==='arc').length
 function stop(){
   stopped=true
   clearInterval(tick)
   document.removeEventListener('visibilitychange',pull)
 }
 function show(html){
   if(!panel.isConnected){stop();return}
   if(rendered===html)return
   rendered=html
   if(html){
     panel.className=''
     panel.innerHTML=html
   }else{
     panel.className='liveNotice'
     panel.textContent='浮空炮手 · 已计分 '+count+' 局 · '+(unavailable?'正在重新连接赛况':'换边两局完成后自动更新')
   }
 }
 async function pull(){
   if(stopped||busy||document.hidden)return
   if(!panel.isConnected){stop();return}
   busy=true
   try{
     const response=await fetch('./showcase/league-live.json',{cache:'no-store',signal:AbortSignal.timeout(6000)})
     if(!response.ok)throw Error('无法获取赛况')
     const data=await response.json()
     unavailable=false
     if(data.id!==batch.id){
       const next=await update(data.id)
       if(next){stop();return}
     }
     // The clock is the only moving part between turns. Keep selection
     // and screen-reader position in live match rows when polling.
     show(livePanel(batch,data,0)||null)
   }catch{unavailable=true;show('')}
   finally{busy=false;if(!stopped)updateClocks()}
 }
 function updateClocks(){
   const now=Date.now()
   for(const item of panel.querySelectorAll('time[data-began]'))item.textContent=elapsed(now,Number(item.dataset.began))
 }
 let laps=0
 const tick=setInterval(()=>{
   if(document.hidden)return
   if(++laps%5===0)void pull()
   if(!panel.isConnected)stop()
   else updateClocks()
 },1000)
 document.addEventListener('visibilitychange',pull)
 void pull()
}
