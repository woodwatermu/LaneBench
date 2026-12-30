import {GUNS,ARENAS as MAPS,DEFAULTS,createLive,AP,budget,resolve,record,replay,costReason,origin,face,clamp,other} from './engine.js'
import {linkedReplay,attachedBooks,saveBook} from './linked.js'
import {compile,describe} from './strategy.js'
import {nearestLanding,TACTICS,levelNames} from './islands.js'
import {landingInfo} from './flight.js'
import {Field} from './view.js'
import {timeline,sequence,current} from './timeline.js'
import {Effects} from './audio.js'
import {icon,icons} from './icons.js'

const $=id=>document.getElementById(id),all=q=>document.querySelectorAll(q)
const html=(id,content)=>{const n=$(id);if(n._last!==content){n.innerHTML=content;n._last=content}}
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const tag=(k,x)=>'<b class="'+k+'Text">'+esc(x)+'</b>'
const get=async path=>{const r=await fetch(path);if(!r.ok)throw Error('无法载入 '+path);return r.json()}
const clock=t=>String(Math.floor(t/60)).padStart(2,'0')+':'+String(Math.floor(t%60)).padStart(2,'0')
const roles={alpha:'疾风 · 练习',beta:'岩甲 · 练习',human:'手动控制'}
const oldNames={codex:'Codex',neon:'Gemini Neon'}
const keys=['blue','red']
const sideTitle=k=>k==='blue'?'蓝方':'红方'
const modeIcon=k=>k==='human'?'target':'bot'
const displayName=(config,k)=>config[k]==='human'?sideTitle(k)+'玩家':roles[config[k]]
const chips=(id,name,primary=false,ic='')=>'<button class="'+(primary?'primary':'secondary')+'" id="'+id+'">'+(ic?icon(ic,16):'')+esc(name)+'</button>'
const dice='<svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" stroke-width="1.9" fill="none" stroke-linecap="round"><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M8 8h.1M16 8h.1M8 16h.1M16 16h.1M12 12h.1" stroke-width="3"/></svg>'
const modal=$('modal'),menu=$('menu'),field=new Field($('field')),audio=new Effects()
const ai=new Worker('/src/agent.js',{type:'module'})
const books={},oldBooks={},catalog={}
const params=new URLSearchParams(location.search)
let cfg={...DEFAULTS,map:'bastion',seed:2007,blue:'alpha',red:'beta'},players={},initial,s,phase='setup',entry=null,list=[],tape=null,elapsed=0,duration=0
let playing=false,speed=1,ambient=0,last=0,request=0,job=null,cursor=0,customAction,manual={}
let sound=true,labels=true,menuFrom,noticeTimer,drag=false,hold=0,holdStart=0
let historyType='local',historyMap='all',historyPage=0
const seedValue=n=>clamp(Math.round(Number(n)||1),1,2147483647)
const defaults=()=>({angle:36,power:85,gun:'shell',guard:false,move:0})
const isReplay=()=>!!tape
const isHuman=()=>phase==='aim'&&!tape
const isRunning=()=>phase!=='setup'&&phase!=='done'
const makeRoster=()=>Object.fromEntries(keys.map(k=>[k,displayName(cfg,k)]))
const library=()=>tape?.tactics||(tape?.version===1?oldBooks:books)
const actor=side=>tape?.version===3?null:tape?.tactics?side:Object.keys(books).find(k=>oldNames[k]===players[side])
const getRule=(side,a)=>library()[actor(side)]?.rules[a?.node]
const getEvents=()=>list.filter(p=>elapsed>=p.at+p.last)
const story={ko:'击破对方炮车',fall:'击穿岩层，对方坠落',hp:'回合结束，剩余生命领先',draw:'双方生命相同'}
const eventsFor=t=>t?story[t.reason]:'进行中'
const heroName=side=>side==='blue'?'霜尾':'榛果'
const prepareSound=()=>{if(sound&&!audio.enabled)audio.enable().catch(()=>say('音效暂时不可用'))}
document.addEventListener('pointerdown',prepareSound,{once:true})
icons(document);$('roll').innerHTML=dice
function say(message){
 clearTimeout(noticeTimer);$('toast').textContent=message;$('toast').classList.add('visible')
 noticeTimer=setTimeout(()=>$('toast').classList.remove('visible'),2400)
}
function dialog(title,body,foot='',wide=false){
 menu.hidden=true;modal.className=wide?'wide':''
 modal.innerHTML='<div class="mHead"><h2>'+esc(title)+'</h2><button id="close" class="icon" aria-label="关闭">'+icon('close',20)+'</button></div><div class="content">'+body+'</div>'+(foot?'<div class="foot">'+foot+'</div>':'')
 $('close').onclick=()=>modal.close()
 if(!modal.open)modal.showModal()
}
modal.addEventListener('click',e=>{
 if(e.target===modal){const r=modal.getBoundingClientRect();if(e.clientX<r.x||e.clientY<r.y||e.clientX>r.right||e.clientY>r.bottom)modal.close()}
})
function pop(btn,opts,chosen,change){
 if(!menu.hidden&&menuFrom===btn){menu.hidden=true;return}
 menuFrom=btn
 menu.innerHTML=opts.map(([k,label,ic],i)=>'<button class="'+(k===chosen?'selected':'')+'" data-i="'+i+'">'+(ic?icon(ic):'')+esc(label)+(k===chosen?icon('check',15):'')+'</button>').join('')
 menu.hidden=false
 const r=btn.getBoundingClientRect(),h=menu.offsetHeight
 menu.style.minWidth=Math.max(130,r.width)+'px';menu.style.left=clamp(r.left,7,innerWidth-menu.offsetWidth-8)+'px'
 menu.style.top=clamp(r.top>h+12?r.top-h-8:r.bottom+8,8,innerHeight-h-9)+'px'
 menu.onclick=e=>{const b=e.target.closest('[data-i]');if(b){menu.hidden=true;change(opts[b.dataset.i][0])}}
}
document.addEventListener('pointerdown',e=>{if(!menuFrom?.contains(e.target)&&!menu.contains(e.target))menu.hidden=true})
window.addEventListener('resize',()=>{menu.hidden=true;if(s)renderUI()})
function wipe(){
 field.cancelPick()
 request++;job=null;tape=null;list=[];entry=null;duration=0;elapsed=0;cursor=0;playing=false
 hold=0;drag=false;$('end').hidden=true;$('feed').hidden=true;menu.hidden=true;modal.close()
}
function setup(patch={}){
 wipe();cfg={...cfg,...patch};players=makeRoster()
 initial=s=createLive(cfg);phase='setup';field.reset(s)
 manual={blue:defaults(),red:defaults()}
 customAction=defaults()
 $('seed').value=cfg.seed
 renderUI()
}
function hud(state){
 for(const side of keys){
  const p=state[side],player=side+'Player'
  const who=players[side]
  if($(player).dataset.who!==who){
   $(player).dataset.who=who
   $(player).innerHTML='<i class="avatar"></i><div class="hudData"><div class="identity"><b>'+esc(who)+'</b><small id="'+side+'Life"></small></div><div class="hp"><i id="'+side+'HP"></i></div><div class="energyline"><b>'+icon('bolt',12)+'<span id="'+side+'Power"></span></b><div class="energy"><i id="'+side+'Energy"></i></div><small id="'+side+'Shield"></small></div></div>'
  }
  $(player).classList.toggle('active',side===s.side&&!s.result)
  $(player).title=heroName(side)+' · '+(actor(side)?'查看旧版行为书':'查看操作')
  $(side+'Life').textContent=innerWidth<=515?p.hp:p.hp+' / 1000'
  $(side+'HP').style.width=p.hp/10+'%'
  let shownAP=p.ap
  if(s.version===3&&side===s.side&&state===s&&!s.result){
    const a=entry?.r.a||customAction
    const bill=budget(s,a)
    const tm=entry?elapsed-entry.at:0
    if(isHuman()||entry&&tm>=entry.warm)shownAP=bill.start-bill.movement+bill.refund-bill.guard
    if(entry&&tm>=entry.fire)shownAP=bill.left
  }
  $(side+'Power').textContent=s.version===3?Math.max(0,shownAP)+' AP':p.energy
  $(side+'Energy').style.width=(s.version===3?Math.max(0,shownAP):p.energy)+'%'
  $(side+'Energy').parentElement.title=s.version===3?'本回合可用行动点，每次轮到自己恢复至 100 AP':'旧版能量'
  const shownShield=entry&&elapsed-entry.at>=entry.warm&&side===entry.side&&entry.r.a.guard?125:p.shield
  html(side+'Shield',shownShield?icon('hero',13)+shownShield:'')
  $(side+'Shield').hidden=!shownShield
 }
 $('turnNo').textContent='第 '+s.turn+' 回合'
 $('windNum').textContent=Math.abs(s.wind).toFixed(1)
 html('windArrow',s.wind?icon('arrow',24):'静')
 $('windArrow').style.transform=s.wind<0?'scaleX(-1)':''
 $('wind').title='水平风力 '+(s.wind>0?'向右 ':s.wind<0?'向左 ':'')+Math.abs(s.wind)
}
function cockpit(a){
 const manual=isHuman(),bad=costReason(s,a)
 for(const key of ['angle','power','move']){
  const v=a[key],n=$(key)
  n.value=v;n.disabled=!manual||(key==='move'&&(field.selecting||!!a.fly))
  n.style.setProperty('--v',((v-n.min)/(n.max-n.min)*100)+'%')
  $(key+'Val').textContent=(key==='move'&&v>0?'+':'')+v+(key==='angle'?'°':'')
 }
 for(const k of Object.keys(GUNS)){
  const btn=$('gun-'+k)
  btn.classList.toggle('active',k===a.gun)
  btn.setAttribute('aria-pressed',String(k===a.gun))
  const blocked=budget(s,{...a,gun:k}).left<0
  btn.disabled=!manual||blocked&&k!==a.gun
  btn.classList.toggle('dear',blocked)
 }
 $('guard').classList.toggle('on',a.guard);$('guard').setAttribute('aria-pressed',String(a.guard))
 $('guard').disabled=!manual||(!a.guard&&budget(s,{...a,guard:true}).left<0)
 const me=s[s.side],flying=!!a.fly||field.selecting
 const hint='消耗 '+AP.fly+' AP，瞬移到另一座平台 · T'
 const btn=$('flight')
 btn.classList.toggle('on',flying)
 btn.setAttribute('aria-pressed',String(flying))
 btn.disabled=!manual||me.ap<AP.fly
 btn.title=field.selecting?'取消飞行 · Esc':a.fly&&manual?'重选落点 · T，取消 · Esc':hint
 $('flightTitle').textContent=field.selecting?'取消':a.fly&&manual?'重选':'飞行'
 $('flightPrice').textContent=AP.fly
 if(manual){
   $('play').disabled=!!bad||field.selecting
   $('play').title=bad||'发射后剩余 '+budget(s,a).left+' AP'
   $('move').title='正数向敌方移动，负数后撤'
 }
}
function renderUI(){
 if(!s)return
 const ready=phase==='setup',done=phase==='done',watch=isReplay()
 const postImpact=entry&&elapsed-entry.at>=entry.last
 const shown=postImpact?entry.r.after:s
 hud(shown)
 $('deck').className=watch?'replaying':ready?'':'playing'
 $('setup').hidden=!ready||watch;$('cockpit').hidden=ready||watch
 $('actions').hidden=watch;$('timeline').hidden=!watch
 const a=entry?.r.a||customAction
 if(ready){
   for(const k of keys)html(k+'Mode',icon(modeIcon(cfg[k]))+'<span>'+roles[cfg[k]]+'</span>'+icon('down',15))
   html('map',icon('flag')+'<span>'+MAPS[cfg.map]+'</span>'+icon('down',15))
 }else if(!watch)cockpit(a)
 const landOpen=isHuman()&&(field.selecting||!!a.fly)
 $('trialFlight').hidden=!ready
 $('landBar').hidden=!landOpen
 $('stage').classList.toggle('picking',landOpen)
 if(landOpen)landingHud()
 const label=isHuman()?(field.selecting?'选择落点':'发射'):done?'再来一局':ready?'开始对战':playing?'暂停对战':'继续对战'
 const ico=isHuman()?'target':done?'reset':ready||!playing?'play':'pause'
 if(!isHuman()){$('play').disabled=false;$('play').title=label}
 html('play',icon(ico,17)+label)
 html('mapInfo',icon('flag',16)+MAPS[s.map]+'<em>· '+s.seed+'</em>')
 html('speed',speed+'×'+icon('down',14))
 if(watch){
   $('seek').value=elapsed
   $('stamp').textContent=clock(elapsed)+' / '+clock(duration)
   html('pauseReplay',icon(done?'reset':playing?'pause':'play',18))
   html('replaySpeed',speed+'×'+icon('down',14))
 }
 html('books',isReplay()&&s.version!==3?icon('book',17)+'旧版行为书':icon('bot',17)+'接入 Agent')
 const rule=getRule(s.side,a)
 const who=tag(s.side,players[s.side])
 const node=$('liveLabel')
 node.hidden=done||ready||landOpen||!labels&&!isHuman()
 let text=''
 if(isHuman())text=costReason(s,a)||(apText(budget(s,a))+' · T 飞行，空格发射')
 else if(entry)text=(rule?rule.label+' · ':'')+describe(a)+(s.version===3?' · '+apText(entry.r.bill):entry.r.metrics.pickup?' · 补给':'')
 else if(phase==='plan')text='正在选择弹道'
 if(!node.hidden)html('liveLabel',who+'<span>'+esc(text)+'</span>')
 node.title=rule?'查看当前行为分支':'查看操作说明'
 if(!$('feed').hidden)refreshLog()
 if($('liveRule'))highlight()
}
function apText(b){
 return '本回合 '+b.total+' / '+b.start+' AP · 余 '+b.left
}
function refreshLog(){
 const done=getEvents().reverse()
 html('feed',done.length?done.map(({r})=>'<div><em class="gold">'+r.before.turn+'</em><div><b>'+tag(r.before.side,players[r.before.side])+' · '+esc(GUNS[r.a.gun].name)+'　'+r.enemy.lost+' 伤害</b><small>'+esc(describe(r.a))+'</small><p>'+esc(r.bill?apText(r.bill):getRule(r.before.side,r.a)?.label||'手动操作')+'</p></div></div>').join(''):'本局还没有炮击记录')
}
function choose(){
 field.cancelPick()
 if(s.result){finish();return}
 const mode=cfg[s.side]
 entry=null
 if(mode==='human'){
   phase='aim';playing=false
   customAction={...manual[s.side],move:0,guard:false}
   if(costReason(s,customAction))customAction.gun='shell'
   renderUI()
   return
 }
 phase='plan';customAction=defaults();job=null
 const id=++request
 ai.postMessage({id,state:s,name:mode})
 renderUI()
}
ai.onmessage=({data})=>{
 if(data.id!==request||phase!=='plan')return
 if(data.error){say(data.error);playing=false;renderUI();return}
 job=data.a
 if(playing)commit(job)
}
function commit(a){
 if(costReason(s,a)){say(costReason(s,a));return}
 const seen=isHuman()&&a.fly&&field.warpStart!==null?clamp(ambient-field.warpStart,0,1.06):0
 if(isHuman())manual[s.side]={...defaults(),angle:a.angle,power:a.power,gun:a.gun}
 field.cancelPick()
 phase='show';job=null
 entry=timeline(resolve(s,a),elapsed)
 list.push(entry);duration=entry.end;elapsed+=seen
 cursor=entry.cues.filter(c=>c[0]<seen).length;playing=true
 field.mount(entry.r.after)
 renderUI()
}
function playPause(){
 if(!s)return
 prepareSound()
 if(isReplay()){
  if(phase==='done'){seek(0);playing=true}
  else playing=!playing
  renderUI();return
 }
 if(phase==='setup'){
   if(+stoSeed()!==cfg.seed)setup({seed:stoSeed()})
   playing=true;choose();return
 }
 if(phase==='done'){setup();return}
 if(isHuman()){if(!field.selecting)commit(customAction);return}
 playing=!playing
 if(job&&playing)return commit(job)
 renderUI()
}
const stoSeed=()=>seedValue($('seed').value)
function currentTape(){
 if(tape)return tape
 const turns=getEvents()
 return record(cfg,players,turns.map(k=>k.r.a),turns.at(-1)?.r.after||initial)
}
function finish(){
 playing=false;phase='done';s=entry?.r.after||s;elapsed=duration
 if(!isReplay()){
   const t=currentTape()
   try{
    const hist=localHistory()
    localStorage.setItem('arc-local',JSON.stringify([{...t,date:Date.now()},...hist].slice(0,60)))
   }catch{}
 }
 renderUI();endCard()
}
function endCard(){
 const r=s.result,end=$('end')
 if(!r)return
 end.hidden=false
 end.innerHTML='<div class="result"><button id="dismiss" class="icon" aria-label="关闭战报">'+icon('close')+'</button>'+icon('crown',36)+
 '<h2>'+(r.winner==='draw'?'平局':tag(r.winner,players[r.winner])+' 获胜')+'</h2><p>'+eventsFor(r)+' · '+r.turn+' 回合 · '+MAPS[s.map]+'</p>'+
 '<div class="scoreRow"><small>参赛方</small><span>剩余生命</span><span>命中轮次</span><span>总伤害</span></div>'+
 keys.map(k=>'<div class="scoreRow">'+tag(k,players[k])+'<span>'+s[k].hp+'</span><span>'+s[k].hits+' / '+s[k].fired+'</span><span>'+s[k].dealt+'</span></div>').join('')+
 (s.version>=2?'<p>飞行 '+(s.blue.flights+s.red.flights)+' 次　补给 '+(s.blue.pickups+s.red.pickups)+' 次　击落 '+(s.blue.descents+s.red.descents)+' 次</p>':'')+
 '<div class="tabs">'+chips('exportEnd','导出',false,'save')+chips('again','看回放')+chips('new',isReplay()?'回炮战台':'再来一局',true)+'</div></div>'
 $('dismiss').onclick=()=>end.hidden=true
 $('new').onclick=()=>setup()
 $('again').onclick=()=>load(currentTape(),true)
 $('exportEnd').onclick=()=>download(currentTape())
}
function download(t){
 const a=document.createElement('a')
 const url=URL.createObjectURL(new Blob([JSON.stringify(t)],{type:'application/json'}))
 a.href=url;a.download='ArcBench-'+t.map+'-'+t.seed+'-'+t.actions.length+'.json';a.click()
 setTimeout(()=>URL.revokeObjectURL(url),2200)
}
async function load(data,auto=true){
 if(data.version!==3&&!data.tactics){
   const lib=data.version===1?oldBooks:books
   await Promise.all(['codex','neon'].map(async k=>lib[k]??=await get((data.version===1?'/classic':'')+'/strategies/'+k+'.json')))
 }
 attachedBooks(data,compile)
 const {rounds}=replay(data)
 if(!rounds.length)throw Error('回放中没有动作')
 wipe();tape=data;players=data.players
 const seq=sequence(rounds);list=seq.list;duration=seq.duration
 initial=rounds[0].before;field.reset(initial)
 $('seek').max=duration.toFixed(5)
 phase='show';playing=auto
 seek(0)
}
function seek(to){
 if(!tape)return
 elapsed=clamp(to,0,duration)
 entry=current(list,elapsed)
 s=entry.r.before
 cursor=entry.cues.filter(x=>x[0]<elapsed-entry.at).length
 $('end').hidden=true;phase='show'
 if(elapsed>duration-.009)finish()
 else renderUI()
}
function advance(dt){
 if(!playing||!entry||phase!=='show')return
 const previous=elapsed
 elapsed=Math.min(entry.end,elapsed+dt*speed)
 const time=elapsed-entry.at
 while(cursor<entry.cues.length&&time>=entry.cues[cursor][0]){
   const [,id,gain,rate,pan]=entry.cues[cursor++]
   if(sound)audio.cue(id,gain,rate,pan)
 }
 if(elapsed>=entry.end-1e-7){
   elapsed=entry.end;s=entry.r.after
   if(isReplay()){
     if(elapsed>=duration-1e-7)finish()
     else{
       entry=current(list,elapsed);s=entry.r.before;cursor=0
       field.mount(entry.r.after);renderUI()
     }
   }else if(s.result)finish()
   else choose()
 }else if(isReplay()||[entry.warm,entry.fire,entry.last].some(t=>previous-entry.at<t&&time>=t))renderUI()
}
function frame(ms){
 const dt=clamp((ms-last)/1000,0,.085)
 if(ms-last<(phase==='setup'||phase==='done'?30:5)){requestAnimationFrame(frame);return}
 last=ms
 if(playing||!isRunning()||isHuman())ambient+=dt
 if(hold&&isHuman()){
   const progress=clamp((ms-holdStart)/1350,0,1)
   if(progress>.12){customAction.power=Math.round(16+progress*84);renderUI()}
 }
 advance(dt)
 field.render(s,elapsed,entry,customAction,isHuman()||phase==='setup',ambient)
 requestAnimationFrame(frame)
}

function reset(){
 if(isReplay()||phase==='setup'||phase==='done')return setup()
 if(playing){playing=false;renderUI()}
 dialog('重新准备','<p>本局尚未结束。重置将清除当前进度，已经落地的炮击可以先导出。</p>',chips('cancel','取消')+chips('backup','导出已完成回合')+chips('accept','确认重置',true))
 $('accept').onclick=()=>setup()
 $('cancel').onclick=()=>modal.close()
 $('backup').disabled=!getEvents().length
 $('backup').onclick=()=>download(currentTape())
}
function speeds(which){
 pop($(which),[.5,1,1.5,2,4].map(n=>[n,n+'×'+(n===1?' 实时':'')]),speed,n=>{speed=n;renderUI()})
}
function mapMenu(btn){pop(btn,Object.entries(MAPS).map(([k,v])=>[k,v,'flag']),cfg.map,map=>setup({map}))}
for(const key of keys){
 $(key+'Mode').onclick=()=>pop($(key+'Mode'),Object.entries(roles).map(([k,v])=>[k,v,modeIcon(k)]),cfg[key],mode=>setup({[key]:mode}))
 $(key+'Player').onclick=()=>actor(key)?showBook(actor(key)):how()
}
$('map').onclick=()=>mapMenu($('map'))
$('mapInfo').onclick=()=>phase==='setup'?mapMenu($('mapInfo')):settings()
$('liveLabel').onclick=()=>actor(s.side)?showBook(actor(s.side)):how()
$('log').onclick=()=>{$('feed').hidden=!$('feed').hidden;refreshLog()}
$('seed').onchange=()=>setup({seed:stoSeed()})
$('roll').onclick=()=>setup({seed:Math.floor(Math.random()*9999+1)})
$('swap').onclick=()=>setup({blue:cfg.red,red:cfg.blue})
$('speed').onclick=()=>speeds('speed')
$('replaySpeed').onclick=()=>speeds('replaySpeed')
$('play').onclick=playPause;$('pauseReplay').onclick=playPause
$('reset').onclick=reset;$('exitReplay').onclick=()=>setup()
$('logo').onclick=$('arena').onclick=reset
$('seek').oninput=()=>seek(+$('seek').value)
$('save').onclick=()=>download(currentTape())
$('full').onclick=async()=>{
 try{if(document.fullscreenElement)await document.exitFullscreen();else await $('app').requestFullscreen()}catch{say('当前浏览器不支持全屏')}
}
document.addEventListener('fullscreenchange',()=>html('full',icon(document.fullscreenElement?'shrink':'full')))
$('sound').onclick=async()=>{
 sound=!sound;html('sound',icon(sound?'sound':'mute'));$('sound').title=sound?'关闭音效':'开启音效'
 await audio.enable(sound)
 if(sound)audio.cue('latch')
}
$('weapons').innerHTML=Object.entries(GUNS).map(([k,v])=>'<button class="weapon" id="gun-'+k+'" title="'+v.name+' · '+v.damage+(v.count===3?' × 3':'')+' 最大伤害 · 挖坑 '+v.dig+'"><i class="ammo '+k+'"></i><span>'+v.name+'</span><small>'+AP[k]+'</small></button>').join('')
function aim(key,val){
 if(!isHuman()||key==='move'&&(customAction.fly||field.selecting))return
 if(['gun','guard'].includes(key)&&budget(s,{...customAction,[key]:val}).left<0&&!(key==='guard'&&!val)){
   say('本回合行动点不足，请先调整位移或弹种');return
 }
 customAction[key]=val
 if(['gun','guard'].includes(key)&&sound)audio.cue('latch',.8,1.16)
 renderUI()
}
for(const key of Object.keys(GUNS))$('gun-'+key).onclick=()=>aim('gun',key)
for(const key of ['angle','power','move'])$(key).oninput=()=>aim(key,+$(key).value)
$('guard').onclick=()=>aim('guard',!customAction.guard)
function landingHud(){
 const a=customAction
 const b=budget(s,a)
 $('landTitle').textContent=field.selecting?'点击亮起的平台 · 飞行 −40 AP':costReason(s,a)||'飞行 −40'+(b.refund?' · 补给 +'+b.refund:'')+(b.guard?' · 开盾 −25':'')+' · 发射前 '+(100-b.movement+b.refund-b.guard)+' AP'
 $('landInfo').textContent=field.selecting?landingInfo(s,field.hover):levelNames[a.fly.deck]+' · '+GUNS[a.gun].name+' −'+b.weapon+' · 发射后余 '+b.left+' AP'
}
function cancelFlight(){
 if(!isHuman())return
 delete customAction.fly
 field.cancelPick();renderUI()
}
function selectFlight(){
 if(!isHuman())return
 if(field.selecting)return cancelFlight()
 const me=s[s.side]
 if(me.ap<AP.fly){say($('flight').title);return}
 drag=false;hold=0
 field.cancelPick();field.selecting=true
 field.canvas.classList.add('selecting')
 delete customAction.fly
 customAction.move=0
 $('feed').hidden=true
 if(sound)audio.cue('latch',.8,1.28)
 renderUI()
}
function findLanding(e){
 const [x,y]=field.coords(e.clientX,e.clientY)
 const p=nearestLanding(s,x,y)
 field.hover=p;landingHud()
 return p
}
function teleport(e){
 const p=findLanding(e)
 if(!p||p.error){say(p?.error||'请点选亮起的岩层');return}
 field.cancelPick()
 customAction.fly={x:p.x,deck:p.deck}
 if(budget(s,customAction).left<0){
   const changes=[]
   if(customAction.guard){customAction.guard=false;changes.push('关闭护盾')}
   if(budget(s,customAction).left<0){customAction.gun='shell';changes.push('改用榴弹')}
   say('飞行预留 40 AP，已'+changes.join('并'))
 }
 field.warpStart=ambient
 if(sound){
   audio.cue('flight',1.1,.89,(s[s.side].x-640)/755)
   const stamp=field.warpStart
   setTimeout(()=>{if(sound&&field.warpStart===stamp)audio.cue('shield',.89,1.78,(p.x-640)/755)},738)
 }
 renderUI()
}
function trialFlight(){
 setup({blue:'human',red:cfg.red==='human'?'beta':cfg.red,seed:stoSeed()})
 choose();selectFlight()
}
$('trialFlight').onclick=trialFlight
$('flight').onclick=selectFlight
$('cancelFlight').onclick=cancelFlight
function dragAim(e){
 const [x,y]=field.coords(e.clientX,e.clientY)
 const {x:cx,y:cy,d}=origin(s,customAction)
 const vx=Math.max(1,d*(x-cx)),vy=cy-y-23
 customAction.angle=clamp(Math.round(Math.atan2(vy,vx)*180/Math.PI),8,82)
 customAction.power=clamp(Math.round(Math.hypot(vx,vy)/3.5),16,100)
 renderUI()
}
$('field').addEventListener('pointerdown',e=>{
 if(!isHuman()||e.button!==0)return
 if(field.selecting){teleport(e);return}
 drag=true;$('field').setPointerCapture(e.pointerId);dragAim(e)
})
$('field').addEventListener('pointermove',e=>{
 if(!isHuman())return
 if(field.selecting)findLanding(e)
 else if(drag)dragAim(e)
})
$('field').addEventListener('pointerleave',()=>{if(field.selecting){field.hover=null;landingHud()}})
$('field').addEventListener('contextmenu',e=>{
 if(isHuman()&&(field.selecting||customAction.fly)){e.preventDefault();cancelFlight()}
})
$('field').addEventListener('lostpointercapture',()=>drag=false)
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'){
   if(!modal.open&&menu.hidden&&isHuman()&&(field.selecting||customAction.fly))cancelFlight()
   menu.hidden=true;$('end').hidden=true;return
 }
 if(modal.open||e.metaKey||e.ctrlKey||e.altKey||e.target.matches('input:not([type=range]),select'))return
 const k=e.key.toLowerCase()
 if(k===' '){
  e.preventDefault()
  if(e.repeat||field.selecting)return
  if(isHuman()){prepareSound();hold=1;holdStart=performance.now();return}
  playPause();return
 }
 if(!isHuman())return
 if(k==='t'&&!e.repeat){e.preventDefault();selectFlight();return}
 if(field.selecting)return
 let dx=0
 const car=customAction
 if(k==='a'||k==='arrowleft')dx=-4*face(s)
 if(k==='d'||k==='arrowright')dx=4*face(s)
 if(dx)aim('move',clamp(car.move+dx,-88,88))
 else if(k==='w'||k==='arrowup')aim('angle',clamp(car.angle+1,8,82))
 else if(k==='s'||k==='arrowdown')aim('angle',clamp(car.angle-1,8,82))
 else if(k==='q')aim('power',clamp(car.power-1,16,100))
 else if(k==='e')aim('power',clamp(car.power+1,16,100))
 else if(k==='f'&&!e.repeat)aim('guard',!car.guard)
 else if(['1','2','3','4'].includes(k))aim('gun',Object.keys(GUNS)[+k-1])
 else return
 e.preventDefault()
})
document.addEventListener('keyup',e=>{
 if(e.key===' '&&hold){hold=0;if(isHuman()&&!modal.open)playPause()}
})
window.addEventListener('blur',()=>{hold=0;drag=false})
async function init(){
 await field.ready
 setup({map:Object.hasOwn(MAPS,params.get('map'))?params.get('map'):cfg.map,seed:seedValue(params.get('seed')||cfg.seed)})
 const q=params.get('match')
 if(location.hash.startsWith('#duel=')){
   await load(await linkedReplay(512*1024),params.get('paused')!=='1')
 }else if(q){
   if(!/^(harbor|ridge|rift|bastion)-[0-9]+-[AB]\.json$/.test(q))throw Error('回放编号无效')
   if([.5,1,1.5,2,4].includes(+params.get('speed')))speed=+params.get('speed')
   const set=params.get('set')
   const dir=set==='challenge'?'challenge':set==='classic'?'classic/matches':set==='classic-extended'?'classic/holdout':set==='holdout'?'holdout':'matches'
   await load(await get('/'+dir+'/'+q),params.get('paused')!=='1')
   const turn=Number(params.get('turn'))
   if(Number.isInteger(turn)&&turn>=1&&turn<=list.length)seek(list[turn-1].at)
 }else if(params.get('flight')==='1')trialFlight()
 else if(params.get('pilot')==='blue'){setup({blue:'human'});choose()}
 field.render(s,elapsed,entry,customAction,isHuman()||phase==='setup',ambient)
 $('loading').hidden=true
 requestAnimationFrame(frame)
}
init().catch(e=>{
 if(s){say(e.message);$('loading').hidden=true;requestAnimationFrame(frame)}
 else $('loading').textContent='载入失败 · '+e.message
})

function how(){
 dialog('浮空炮手 · 玩法',
  '<h3>击破炮车，或让对方坠出浮岛</h3><p>双方各有 1000 生命，蓝方先手。上方箭头是风吹向的方向。可以直接命中车身，也可以击穿对方脚下的岩层。24 回合未分胜负时，剩余生命多的一方获胜。生命相同则平局。</p>'+
  '<h3>四张战场</h3><p>流云港的高台控制中央通道。风车岭能从山峰上攻击谷底。断桥湾的外侧桥下方可能是深渊。双闸要塞的出生点被岩顶和城墙包住，先飞到外翼或轰开缺口再攻击。</p>'+
  '<h3>飞行与补给</h3><p>点「试玩飞行」，或在自己的回合按 T。点发光的岩层就能瞬移，开炮前可以重新选点或按 Esc 撤回。每次消耗 40 点行动点（AP），连续两个回合都可以飞行。可跨越深渊或绕到背后，炮口会自动转向。落点须离敌人至少 110 像素，飞行当回合不能短跳。</p>'+
  '<p>绿色补给箱恢复至多 90 生命，落地先返还最多 15 AP，总量不超过 100。顶棚可以挡炮，也会拦住自己的炮弹。击穿悬桥会把炮车打落到下一层，落下时会受伤。下方是深渊时直接出局。</p>'+
  '<h3>手动开火</h3><p>开局前将一方或双方切换为「手动控制」。在战场上拖动调整仰角和力度，虚线提示前半段轨迹。轻点空格按当前力度开火，长按后松开可蓄力发射。也可以直接点击发射。</p>'+
  '<div class="card"><p>← / → 移动，↑ / ↓ 调整仰角，Q / E 减小或加大力度，1 到 4 切换弹种，F 开盾。位移滑块正值向对方跳，负值远离。</p>'+
  '<p>短跳每 4 像素用 1 AP，最多 88 像素。开盾消耗 25 AP，抵挡下一轮最多 125 点爆炸伤害。落差超过 38 会受伤，护盾无法防止坠落。</p></div>'+
  '<h3>本回合的行动点</h3><p>每次轮到自己时恢复到 100 AP，剩余点数不结转。移动、开盾、发射合计不能超支。飞行加开盾再发射榴弹共用 95 AP。超载炮需要 85 AP，飞行后无法使用。</p>'+
  Object.entries(GUNS).map(([k,g])=>'<div class="statsGrid"><i class="ammo '+k+'"></i><div><b class="gold">'+g.name+'</b>　'+AP[k]+' AP<br>最大伤害 '+g.damage+(g.count===3?' × 3':'')+'　爆炸半径 '+g.r+'　挖坑半径 '+g.dig+'</div></div>').join('')+
  '<h3>逐回合决策</h3><p>炮战台用于手动或本地练习。点「接入 Agent」在平台上配置双方 Endpoint。每次轮到一方，裁判发送当前状态，只接受该回合的一次行动。超时或动作无效时可以重试，不会自动代打。历史行为书仅用于旧版回放。</p>',
  chips('openBooks','接入 Agent',false,'bot')+chips('howOK','返回',true))
 $('openBooks').onclick=connectAgents
 $('howOK').onclick=()=>modal.close()
}
$('how').onclick=how
function settings(){
 const ready=phase==='setup',locked=ready?'':' disabled'
 const tick=(id,active,label,desc)=>'<label class="setting"><span>'+label+'<small>'+desc+'</small></span><input type="checkbox" id="'+id+'" '+(active?'checked':'')+'></label>'
 dialog('对战设置','<div class="settingsGrid"><label>战场<select id="newMap"'+locked+'>'+Object.entries(MAPS).map(([k,v])=>'<option value="'+k+'" '+(s.map===k?'selected':'')+'>'+v+'</option>').join('')+'</select></label><label>地图种子<input type="number" id="newSeed" value="'+s.seed+'" min="1" max="2147483647"'+locked+'></label></div><p>'+(ready?'地图和种子共同决定地形。相同种子的风向序列一致。':'重置对局后可以修改地图和种子。')+'</p>'+
 tick('shakeOption',field.feedback,'命中震动','炮口后坐与命中时的短促震动')+
 tick('labelOption',labels,'实时决策提示','显示当前行动点、弹种和力度')+
 tick('guideOption',field.preview,'手动练习 · 完整弹道','显示预计落点与爆炸范围，不影响练习对手决策')+
 '<p>正式赛三张地图与额外的双闸要塞均左右对称。每局双方控制同规格炮车，先手固定为蓝方。</p>',
 chips('goHelp','查看玩法')+chips('setOK','保存设置',true))
 $('goHelp').onclick=how
 $('setOK').onclick=()=>{
   field.feedback=$('shakeOption').checked;labels=$('labelOption').checked;field.preview=$('guideOption').checked
   const patch={map:$('newMap').value,seed:seedValue($('newSeed').value)}
   modal.close()
   if(ready)setup(patch)
   else renderUI()
 }
}
$('settings').onclick=settings
const weightsCN={fly:'飞行',flank:'绕后',shelter:'头顶掩体厚度',pickup:'补给',heal:'回血',breach:'破顶',drop:'击落',risky:'悬空',win:'胜',loss:'负',draw:'平',damage:'敌方损失生命',selfDamage:'自身损失生命',blocked:'削盾',guard:'开盾',left:'剩余能量',charged:'蓄满超载',dig:'破坏地层',ownRock:'自身岩厚',advance:'接近敌方',altitude:'相对高度',gap:'水平距离',miss:'偏离目标',angle:'角度',power:'力度'}
function weightText(weights){
 return Object.entries(weights).map(([k,v])=>esc(weightsCN[k])+' '+v).join('　')
}
function highlight(){
 if(!$('liveRule'))return
 const key=$('liveRule').dataset.book
 const rule=actor(s.side)===key?entry?.r.a.node:undefined
 $('liveRule').textContent=rule!=null?'当前分支　#'+(rule+1)+' '+library()[key].rules[rule]?.label:'按顺序执行第一个满足条件的分支'
 all('.branch').forEach(x=>x.classList.toggle('run',Number(x.dataset.node)===rule))
}
function showBook(key='codex'){
 const books=library()
 if(!Object.hasOwn(books,key))key=tape?.tactics?'blue':'codex'
 const book=books[key]
 dialog('行为书 · '+book.title,
 '<div class="tabs">'+Object.keys(books).sort().map(k=>'<button class="secondary '+(key===k?'selected':'')+'" data-booktab="'+k+'">'+(tape?.tactics?sideTitle(k)+' · '+esc(players[k]):oldNames[k])+'</button>').join('')+'<small>4800 次试射 / 回合</small></div><div class="card">'+
 book.doctrine.map(sentence=>'<p>'+esc(sentence)+'</p>').join('')+'<details><summary>基础评分权重</summary><p>'+weightText(book.weights)+'</p></details></div>'+
 '<div class="between"><b id="liveRule" data-book="'+key+'" class="gold"></b>'+chips('jump','定位当前')+'</div>'+
 book.rules.map((r,i)=>'<div class="branch" data-node="'+i+'"><i>'+String(i+1).padStart(2,'0')+'</i><div><b>'+esc(r.label)+'</b><p>'+(r.when.map(w=>'<code>'+esc(w)+'</code>').join(' ')||'默认分支')+'</p><p>'+r.packages.map(p=>GUNS[p.split('+')[0]].name+(p.includes('+')?'＋盾':'')).join('、')+'</p>'+(r.flights?.length?'<p class="gold">飞行 · '+r.flights.map(k=>TACTICS[k]).join('、')+'</p>':'')+'<small>短跳 '+(r.moves.join(' / ')||'无')+'　仰角 '+r.angle.join('° 至 ')+'°　力度 '+r.power.join(' 至 ')+'</small>'+(r.bias?'<details><summary>额外权重</summary>'+weightText(r.bias)+'</details>':'')+'</div></div>').join(''),
 chips('saveBook','下载行为书',false,'save')+chips('booksOK','返回对局',true),true)
 all('[data-booktab]').forEach(b=>b.onclick=()=>showBook(b.dataset.booktab))
 $('saveBook').onclick=()=>saveBook(book,key+'-ArcBench')
 $('booksOK').onclick=()=>modal.close()
 $('jump').onclick=()=>modal.querySelector('.branch.run')?.scrollIntoView({behavior:'smooth',block:'center'})
 highlight()
}
function connectAgents(){
 const link=new URL('/bench/',location.origin)
 if(location.protocol==='https:')link.hostname=location.hostname.replace(/^arc\./,'')
 else link.port=location.port?String(Number(location.port)-1):'4180'
 link.search=new URLSearchParams({game:'arc',map:s.map,seed:s.seed}).toString()
 location.assign(link)
}
$('books').onclick=()=>isReplay()&&s.version!==3?showBook(actor(s.side)||'codex'):connectAgents()
function localHistory(){
 try{
   const items=JSON.parse(localStorage.getItem('arc-local')||'[]')
   return Array.isArray(items)?items.filter(p=>p?.format==='arc-bench'&&p.score?.result&&Object.hasOwn(MAPS,p.map)):[]
 }catch{return []}
}
async function history(){
 const data=historyType==='local'?localHistory():catalog[historyType]??=await get('/'+historyType+'/index.json')
 if(historyMap!=='all'&&!data.some(p=>p.map===historyMap))historyMap='all'
 const filtered=data.filter(p=>historyMap==='all'||historyMap===p.map)
 const pages=Math.max(1,Math.ceil(filtered.length/12))
 historyPage=clamp(historyPage,0,pages-1)
 const shown=filtered.slice(historyPage*12,(historyPage+1)*12)
 const winner=m=>m.players[m.score.result.winner]
 const blue=filtered.filter(m=>winner(m)==='Codex').length,red=filtered.filter(m=>winner(m)==='Gemini Neon').length
 const first=filtered.filter(m=>m.score.result.winner==='blue').length
 const tab=(k,label,attr,selected)=>'<button class="secondary '+(k===selected?'selected':'')+'" data-'+attr+'="'+k+'">'+esc(label)+'</button>'
 const bar='<div class="tabs">'+Object.entries({local:'本机练习',matches:'旧版正式赛',holdout:'旧版扩测',challenge:'旧版要塞','classic/matches':'初版 60 局','classic/holdout':'初版扩测'}).map(([k,l])=>tab(k,l,'set',historyType)).join('')+'</div>'+
 '<div class="tabs">'+Object.entries({all:'全部地图',...MAPS}).filter(([k])=>k==='all'||data.some(p=>p.map===k)).map(([k,v])=>tab(k,v,'filter',historyMap)).join('')+'</div>'
 const card=historyType==='local'?'<p>浏览器仅在本机保留最近 60 局已完成的对战。</p>':'<div class="card"><div class="tabScore"><strong class="blueText">Codex　'+blue+'</strong><strong class="redText">'+red+'　Gemini Neon</strong></div><div class="meterLine"><i style="width:'+(blue/Math.max(1,filtered.length)*100)+'%"></i><b></b></div><p>每个种子互换先后手。蓝方先手共赢 '+first+' / '+filtered.length+' 局。'+(historyType==='challenge'?'单独的要塞挑战，成绩不计入正式赛。':historyType.endsWith('matches')?'两名选手进程分别连接同一个本机裁判。':'固定两份行为书，用新种子在本机批量运行。')+'</p></div>'
 dialog('评测记录',bar+card+
 '<div class="rows">'+(shown.length?shown.map((m,i)=>{
   const r=m.score.result,title=winner(m)||'平局'
   return '<button class="historyRow" data-row="'+i+'"><span>'+MAPS[m.map]+'<small>#'+esc(m.seed)+' '+(m.swapped===undefined?'':m.swapped?'B':'A')+'</small></span><span>'+tag('blue',m.players.blue)+'<small>蓝方 · 先手</small></span><span>'+tag('red',m.players.red)+'<small>红方 · 后手</small></span><span class="gold">'+esc(title)+'<small>'+r.turn+' 回合 · '+({ko:'击破',fall:'坠落',hp:'生命',draw:'平'})[r.reason]+'</small></span>'+icon('play',16)+'</button>'
 }).join(''):'<p>暂无对局，完成一局后可以在这里回放。</p>')+'</div>',
 chips('importBtn','导入',false,'upload')+chips('prev','上一页')+'<small>'+(historyPage+1)+' / '+pages+'</small>'+chips('next','下一页'),true)
 $('prev').disabled=historyPage===0;$('next').disabled=historyPage+1>=pages
 $('prev').onclick=()=>{historyPage--;history()};$('next').onclick=()=>{historyPage++;history()}
 all('[data-set]').forEach(n=>n.onclick=()=>{historyType=n.dataset.set;historyPage=0;history()})
 all('[data-filter]').forEach(n=>n.onclick=()=>{historyMap=n.dataset.filter;historyPage=0;history()})
 all('[data-row]').forEach(n=>n.onclick=async()=>{
   const item=shown[n.dataset.row]
   try{await load(historyType==='local'?item:await get('/'+historyType+'/'+item.file))}catch(e){modal.close();say(e.message)}
 })
 $('importBtn').onclick=()=>$('import').click()
}
$('history').onclick=()=>{if(playing){playing=false;renderUI()}history()}
$('import').onchange=async()=>{
 const [f]=$('import').files
 if(!f)return
 try{
  if(f.size>512*1024)throw Error()
  await load(JSON.parse(await f.text()))
 }catch{modal.close();say('无法载入，文件格式或比分校验失败')}
 $('import').value=''
}
