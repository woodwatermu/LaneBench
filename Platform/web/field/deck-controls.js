import {portrait,loadout} from './badges.js'
import {$,all,esc,fmt,icon,games} from '../ui.js'
import {clamp,palette} from './core.js'
import {guns,merch,armory,tools} from './weapons.js'
import {carrier} from './freight.js'
import {shipyard} from './shipyard.js'
import {gunView,gunAudio} from './gun-view.js'
import {cssColor,gunInput,practiceHelp,shortHelp,radarMap} from './gun-controls.js'
import {fill,text,line,circ} from './gfx.js'

const cash=n=>'₵ '+n.toLocaleString('en-US')
const reason={frag:'击倒对手',signal:'占领信标',priority:'限时判定'}
const explain='<p>九局五胜，每回合交换出生点。14 秒后中央金色信标开启，单独占领 5 秒或击倒对手即可获胜。45 秒后依次对比占领进度、伤害和距离。</p><p>开局 900，赢一局得 2100，击倒对手再得 300。连败补助从 1350 增至 2700。阵亡丢失所有装备，存活者保留枪、剩余护甲和未用的投掷物。</p>'
const directions='<p>按 1、2 切换选手视角，按 M 切换战术全景。单击右侧回合或下方关键时刻跳转。空格或 P 暂停，H 查看帮助。</p>'
const side=k=>k==='blue'?0:1
const roundText=(a,names)=>a.last.winner==='draw'?'平局':names[a.last.winner]+' · '+reason[a.last.reason]
const label=k=>merch[k]?.name||'—'
function roundBill(a,k){
 const v=a.rewards[k]
 return '<td class="billGun"><b>'+label(v.gun)+'</b><small>'+esc(v.order.map(label).join(' / ')||'未购物')+'</small></td><td>'+cash(v.opening)+'</td><td>−'+v.spent+'</td><td>+'+v.earned+'</td><td>'+cash(v.closing)+'</td><td>'+v.damage+'</td><td>'+(v.carry?'保留':'丢失')+'</td>'
}
export function highlights(rec,events){
 return events.filter(e=>e.type==='round'||e.type==='fight').map(e=>{
   if(e.type==='round'){
     const victim=events.findLast(v=>v.type==='down'&&v.time===e.time)
     return {time:e.time,k:e.winner,desc:'第 '+e.round+' 回合 · '+(e.winner==='draw'?'平局':(victim?.head?'头部命中 · ':'')+reason[e.reason])}
   }
   const [a,b]=e.bills
   return {time:e.time,desc:'第 '+e.round+' 回合 · '+label(a.gun)+' 对 '+label(b.gun)}
 })
}
export function reportExtra(rec,events){
 const heads='<th>回合</th><th>参赛席</th><th>武器 / 购物清单</th><th>期初</th><th>花费</th><th>奖励</th><th>结余</th><th>伤害</th><th>装备</th>'
 const list=events.filter(e=>e.type==='round').map(e=>['blue','red'].map((k,i)=>{
   const name=esc(rec.players[k])
   return '<tr class="line'+i+'">'+(i?'':'<th rowspan="2">'+String(e.round).padStart(2,'0')+'</th>')+'<td class="'+k+'">'+name+(e.winner===k?' ✓':'')+'</td>'+roundBill(e,k)+'</tr>'
 }).join('')).join('')
 return '<div class="sectionHead row"><h2>回合账本</h2><small>✓ 本回合胜方</small></div><div class="fieldTable"><table><thead><tr>'+heads+'</tr></thead><tbody>'+list+'</tbody></table></div>'
}
const stat=(i,v)=>'<span>'+i+'</span><b>'+v+'</b>'
function shop(el,on,dispatch){
 const item=([k,g])=>{
   const line=g.damage?g.type+' · '+g.damage+(g.pellets>1?'×'+g.pellets:'')+' 伤害 · '+g.clip+' 发':g.armor?g.armor+' 护甲':({smoke:'阻断视线',flash:'短暂致盲',frag:'范围伤害'})[k]
   const desc=g.damage?line+' · 有效距离 '+g.optimal+' · 换弹 '+g.reload+'s':line
   const tone=g.color?cssColor(g):g.armor?'#94bbff':'#eab66b'
   return '<button type="button" data-buy="'+k+'" title="'+desc+'" style="--tone:'+tone+'">'+loadout(k)+'<strong>'+g.name+'</strong><b>'+(g.price?cash(g.price):'免费')+'</b><small>'+line+'</small></button>'
 }
 el.className='gunShop'
 el.innerHTML='<div class="shopHead row"><h3>回合整备 <small id="shopCount"></small></h3><b id="myCash"></b></div>'+
 '<div class="buyItems">'+[...armory,...Object.entries(tools)].map(item).join('')+'</div>'+
 '<div class="shopEnd row"><span id="myGear"></span><div class="actions"><button id="resetBuy" class="btn ghost">撤销</button><button id="ready" class="btn accent">确认出击 '+icon('arrow',16)+'</button></div></div>'
 on(el,'click',e=>{
   const b=e.target.closest('button')
   if(!b||b.disabled)return
   if(b.dataset.buy)dispatch({buy:b.dataset.buy})
   else if(b.id==='resetBuy')dispatch({undo:true})
   else if(b.id==='ready')dispatch({ready:true})
   b.blur()
 })
 let last=''
 return (a,p)=>{
   el.hidden=a.stage!=='buy'
   if(el.hidden)return
   $('shopCount').textContent='· '+Math.ceil(a.clock)+'s'
   const row=a.round+'/'+p.order.join()
   if(last===row)return
   last=row
   $('myCash').textContent='可用 '+cash(p.cash)
   $('myGear').textContent=label(p.gun)+'　护甲 '+p.armor+(p.utility?'　'+label(p.utility):'')
   $('resetBuy').disabled=!p.order.length
   for(const btn of el.querySelectorAll('[data-buy]')){
     const k=btn.dataset.buy,m=merch[k],isGun=!!guns[k],armor=m.armor
     const own=isGun?p.gun===k:armor?p.armor===armor:p.utility===k
     const used=isGun?p.order.some(v=>guns[v]):armor?(p.armor>=armor||p.order.some(v=>merch[v].armor)):p.utility
     btn.disabled=!!(own||used||p.cash<m.price);btn.classList.toggle('owned',own)
   }
 }
}
function head(rec){
 return '<div class="duelBand">'+['blue','red'].map((k,i)=>{
   const band=i?'<div class="dClock"><small id="dRound"></small><b id="dTime"></b></div>':''
   return band+'<div class="dSeat '+k+'">'+portrait(i)+'<div class="dId"><b>'+esc(rec.players[k])+'</b><small id="dFunds'+i+'"></small></div><div class="life"><div id="dHp'+i+'"></div><div id="dArmor'+i+'"></div></div><b class="dWins" id="dWins'+i+'"></b></div>'
 }).join('')+'</div>'
}
function rail(rec,practice){
 return '<div class="row"><b class="railTitle">甲板雷达</b><small>北 ↑</small></div><canvas id="miniMap" width="448" height="256"></canvas>'+
 '<div class="railLine"></div><div class="railStatus"><div class="row"><b>随身装备</b><small id="dPocket"></small></div><div id="dWeapon"></div><div id="dSpecs"></div><div class="railLine"></div><div class="row"><b>对局进度</b><small>九局五胜</small></div><div id="dMatches"></div><div id="dNews"></div></div>'+
 '<div id="dRule">14 秒后中央信标开启<br>单独占领 5 秒或击倒对手获胜</div>'
}
function strip(rec,practice){
 return practice?'<div class="tDock"><span>'+shortHelp+'</span></div>':
 '<div class="viewStrip"><b>'+icon('eye',16)+'观察视角</b>'+Object.entries(rec.players).map(([k,n],i)=>'<button style="--tone:'+palette[i]+'" data-pov="'+i+'"><kbd>'+(i+1)+'</kbd>'+esc(n)+'</button>').join('')+
 '<button id="mapView">'+icon('map',15)+'战术全景</button></div>'
}
function banner(info,rec,manual,locked){
 const {kit,a,p,t,g,overview}=info
 const {w,h}=kit,s=Math.max(.5,w/1024),x=w/(2*s),height=h/s
 g.save();g.scale(s,s)
 if(a.stage==='buy'){
   if(!manual){
     const k=a.round
     fill(g,x-197,26,394,71,12,'#211042f2','#fff8ba73')
     text(g,'回合 '+k+'　·　装备采购　'+Math.ceil(a.clock)+'s',x,55,'#fff1be',21)
     text(g,a.actors.map(q=>label(q.gun)+'  '+cash(q.opening-q.cash)).join('    /    '),x,81,'#fff9e9',16)
   }
 }else if(a.stage==='result'){
   const color=palette[side(a.last.winner)]||'#a6f4ee'
   fill(g,x-217,height*.25,434,89,10,'#1a0a32ee',color+'88')
   const msg=roundText(a,rec.players)
   text(g,'第 '+a.round+' 回合结束',x,height*.25+32,'#decaf8',16)
   text(g,msg,x,height*.25+66,color,Math.min(24,390/msg.length))
   const reward=a.last.rewards[p.side]
   fill(g,x-132,height*.25+96,264,34,8,'#321659ed')
   text(g,'+'+cash(reward.earned)+'　'+(reward.carry?'保留装备':'阵亡 · 重置装备'),x,height*.25+119,'#ffe47e',15)
 }else{
   const open=a.liveTime>=14,max=a.actors.reduce((m,v)=>m.progress>v.progress?m:v),progress=max.progress
   const status=open?(progress?'占领进度  '+Math.floor(progress*100)+'%':'中央信标已开启'):'信标开启  '+Math.ceil(14-a.liveTime)+'s'
   fill(g,x-96,18,192,33,8,'#1a0a32dc')
   text(g,status,x,40,open?'#ffdf28':'#fff9e9',15)
   if(progress)fill(g,x-88,47,176*progress,3,1,palette[max.slot])
   if(!overview){
     const name=rec.players[p.side].slice(0,15)
     fill(g,24,18,Math.max(120,name.length*16+74),34,8,'#1a0a32dc')
     fill(g,36,29,7,12,2,palette[p.slot])
     text(g,'POV   '+name,53,41,'#e9f8ff',15,'left')
   }
   if(manual&&!locked&&!matchMedia('(pointer:coarse)').matches){
     fill(g,x-173,height-124,346,34,8,'#200d46e5')
     text(g,'点击画面锁定鼠标，Esc 暂停并释放',x,height-101,'#d1fcf5',15)
   }
 }
 g.restore()
}
export function mount(ctx){
 const {rec,practice,on}=ctx
 $('fScore').innerHTML=head(rec)
 $('commandStrip').innerHTML=strip(rec,practice)
 $('toolsRail').innerHTML=rail(rec,practice)
 const w=carrier(rec.map,rec.seed)
 const view=gunView($('fieldCanvas'),w,rec,shipyard)
 const audio=gunAudio(ctx),radar=radarMap($('miniMap'),w)
 const params=new URLSearchParams(location.search)
 let slot=practice?0:params.get('seat')==='red'?1:0,mode=!practice&&params.get('view')==='map'?'map':'pov'
 let latest=-1,lastMode='',last=-1,lastSlot=-1,lastBill='',queue=[],round=0
 const mouse=practice?gunInput(ctx):null
 const buyUI=practice?shop($('curtain'),on,a=>{if(ctx.paused)ctx.setPause(false);queue.push(a);ctx.audio.hit('tap')}):null
 const history=ctx.events?.filter(e=>e.type==='fight')||[]
 const track=()=>{
   if(practice)return
   for(const b of all('[data-pov]'))b.classList.toggle('chosen',mode==='pov'&& +b.dataset.pov===slot)
   $('mapView').classList.toggle('chosen',mode==='map')
 }
 const pov=n=>{slot=n;mode='pov';track()}
 const toggle=()=>{mode=mode==='map'?'pov':'map';track()}
 if(!practice){
   for(const b of all('[data-pov]'))on(b,'click',()=>pov(+b.dataset.pov))
   on('mapView','click',toggle)
   on(window,'keydown',e=>{
     if(e.repeat||!ctx.reveal()||e.ctrlKey||e.metaKey)return
     if(['Digit1','Digit2'].includes(e.code))pov(e.code==='Digit1'?0:1)
     if(e.code==='KeyM')toggle()
   })
   on('dMatches','click',e=>{
     const b=e.target.closest('[data-round]')
     if(b){ctx.seek(Math.max(0,history[+b.dataset.round].time-2.5));ctx.setPause(false)}
   })
 }
 track()
 function sidebar(a,p,events){
   if(round!==a.round){round=a.round;lastBill=''}
   for(const q of a.actors){
     const i=q.slot
     $('dWins'+i).textContent=q.wins
     const hidden=practice&&i===1&&a.stage!=='result'
     $('dFunds'+i).textContent=hidden?'对方席位':cash(q.cash)+'　'+label(q.gun)
     $('dHp'+i).style.width=(hidden?100:q.hp)+'%'
     $('dArmor'+i).style.width=(hidden?0:q.armor)+'%'
   }
   $('dRound').textContent='第 '+a.round+' 回合 · '+({buy:'采购',live:'交火',result:'结算'})[a.stage]
   $('dTime').textContent=fmt(Math.ceil(a.clock))
   $('dPocket').textContent=cash(p.cash)
   const weapon=guns[p.gun]
   const key=[p.side,p.gun,p.utility,p.armor,p.saved,p.opening,p.cash,p.order.join()].join('/')
   if(key!==lastBill){
     lastBill=key
     $('dWeapon').innerHTML=loadout(p.gun)+'<b style="color:'+cssColor(weapon)+'">'+weapon.name+'</b><small>'+weapon.type+' · '+(p.order.includes(p.gun)?'新购':p.saved?'上局保留':'初始装备')+'</small>'
     $('dSpecs').innerHTML=stat('单发伤害',weapon.damage+(weapon.pellets>1?' × '+weapon.pellets:''))+stat('弹匣 / 换弹',weapon.clip+' / '+weapon.reload+'s')+stat('护甲 / 道具',p.armor+' / '+label(p.utility))+stat('回合开支',cash(p.order.reduce((v,k)=>v+merch[k].price,0)))
   }
   const note=events.findLast(e=>e.type==='hurt'&&(e.side===p.side||e.by===p.side)||e.type==='fight'||e.type==='round'||e.type==='shop')
   const msg=note?.type==='round'&&a.last?roundText(a,rec.players):note?.type==='shop'?'本轮预算 '+cash(p.opening):note?.type==='hurt'?(note.side===p.side?'受到 ':'造成 ')+note.damage+' 伤害'+(note.head?' · 头部命中':''):a.liveTime>=14?'中央信标已开启':'交火阶段'
   $('dNews').textContent=msg
   const nodes=Array.from({length:9},(_,i)=>'<button '+((history[i]&&!practice)?'data-round="'+i+'"':'disabled')+' class="'+(i===a.round-1?'here':i<a.round-1?'past':'')+'" title="回合 '+(i+1)+'">'+(i+1)+'</button>').join('')
   if($('dMatches')._html!==nodes){$('dMatches').innerHTML=nodes;$('dMatches')._html=nodes}
 }
 return {
   get side(){return slot?'red':'blue'},
   log:(a,k)=>a.actors[side(k)].log,
   moveTo(m){if(m?.k==='blue'||m?.k==='red')pov(side(m.k))},
   input(s){
     if(s.stage()==='buy')return queue.shift()||null
     queue.length=0
     return s.stage()==='live'?mouse.input(s):null
   },
   draw(a,b,f,t,events){
     if(!practice&&t===latest&&slot===lastSlot&&mode===lastMode&&view.kit.unchangedSize())return
     latest=t;lastMode=mode
     const info=view.draw(a,b,f,t,events,slot,!practice&&mode==='pov'&&a.stage==='buy'?'arrival':mode)
     if(mouse){mouse.setActive(a.stage==='live');buyUI(a,info.p)}
     banner(info,rec,practice,mouse?.locked)
     if(lastSlot!==slot||Math.abs(t-last)>.075||last<0||a.round!==round||a.stage==='buy'){
       radar(info,practice)
       sidebar(a,info.p,events)
       last=t;lastSlot=slot
     }
   },
   sound:(e,a)=>audio(e,a,slot),
   help:explain+(practice?practiceHelp:directions),
   dispose(){view.dispose()}
 }
}
