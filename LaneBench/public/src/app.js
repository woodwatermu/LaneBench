import {DEFAULTS,HEROES,ITEMS,LANE,MODES,STATS,SIDES,HZ,priceFor,statText,clamp,opposite,forward,nextBuy} from './rules.js'
import {linkedReplay,attachedBooks,saveBook} from './linked.js'
import {compileBook} from './strategy.js'
import {Game} from './game.js'
import {Replay,score} from './replay.js'
import {CombatAudio} from './combat.js'
import {BattleView} from './view.js'
import {icon,icons} from './icons.js'

const $=id=>document.getElementById(id), all=s=>document.querySelectorAll(s)
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const time=t=>String(Math.floor(t/60)).padStart(2,'0')+':'+String(Math.floor(t%60)).padStart(2,'0')
const faction=s=>s==='blue'?'蓝方':'红方'
const sideTag=(s,label=faction(s))=>'<span class="'+s+'Text">'+esc(label)+'</span>'
const portrait=role=>'<i class="portrait '+role+'"></i>'
const grid=index=>'background-position:'+(index%5)*25+'% '+Math.floor(index/5)*25+'%'
const itemIcon=(id,attrs='')=>'<i class="itemIcon" title="'+ITEMS[id].name+' · '+statText(id)+'" style="'+grid(Object.keys(ITEMS).indexOf(id)+9)+'" '+attrs+'></i>'
const keyIndex=(role,k)=>Object.keys(HEROES).indexOf(role)*3+['q','e','r'].indexOf(k)
const html=(id,content)=>{const n=$(id);if(n._html!==content){n.innerHTML=content;n._html=content}}
const text=(id,value)=>{const n=$(id);if(n.textContent!==String(value))n.textContent=String(value)}
const ctrlIcon=key=>key==='human'?'hero':key==='external'?'plug':'bot'
const cameraNames={wide:'全景视角',fight:'交战跟随',blue:'跟随蓝方',red:'跟随红方'}
const modeTips={codex:'Codex 子智能体编写的本地策略',neon:'Gemini Neon High 编写的本地策略',rush:'优先压制对手',steady:'控制距离，稳健换血',farm:'优先补刀，低血撤退',human:'键鼠控制这名英雄',external:'独立的本地 HTTP 客户端'}
icons(document)
const view=new BattleView($('stage'))
const modal=$('modal'),menu=$('menu'),end=$('end')
const params=new URLSearchParams(location.search)
let config={...DEFAULTS},room=null,state=null,stream=null,replay=null,replayTime=0,speed=1
let page='',activeMenu=null,lastEvent=0,notifyTimer,bannerTimer,serverOnline=false,resetting=false,ending=false
let autoShop=true,manual={keys:new Set(),attack:null,move:null,aim:null,skill:null},cameraAuto=true
let sound=true,showNodes=true
const mixer=new CombatAudio()
const books={}
const getBooks=Promise.all(['codex','neon'].map(async name=>{books[name]=await api('/strategies/'+name+'.json')}))
view.onEffect=e=>{if(sound&&(state.phase==='running'||view.finale!==null))mixer.event(e)}
const spectator=params.get('watch')
function say(message){
  clearTimeout(notifyTimer)
  text('toast',message)
  $('toast').classList.add('show')
  notifyTimer=setTimeout(()=>$('toast').classList.remove('show'),2450)
}
function banner(msg){
  clearTimeout(bannerTimer);html('banner',msg);$('banner').hidden=false
  bannerTimer=setTimeout(()=>$('banner').hidden=true,2050)
}
function activateSound(){
  if(sound&&!mixer.enabled)mixer.enable(true).catch(()=>say('音效未能载入'))
}
document.addEventListener('pointerdown',activateSound,{once:true})
function beep(type){if(sound)mixer.event({type})}
async function api(path,body,key){
  const r=await fetch(path,{method:body?'POST':'GET',headers:{...(key?{Authorization:'Bearer '+key}:{}),...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined})
  if(!r.ok){let msg;try{msg=(await r.json()).error}catch{}throw Error(msg||'请求失败 '+r.status)}
  return r.json()
}
const roomUrl=()=>'/api/rooms/'+room.id
const post=(op,data={})=>api(roomUrl()+'/'+op,data,room.hostToken)
async function control(op,data={}){
  const old=room.id
  const s=await post('control',{op,...data})
  if(old===room.id&&!replay&&s.tick>=state.tick)update(s)
}
function online(ok){
  serverOnline=ok
  $('online').className=ok?'on':''
  html('online','<b></b>'+(ok?'本地已连接':'重新连接中'))
}
function subscribe(){
  stream?.close()
  const id=room.id
  stream=new EventSource(roomUrl()+'/stream')
  stream.onopen=()=>online(true)
  stream.onerror=()=>online(false)
  stream.onmessage=({data})=>{
    if(id!==room.id||replay)return
    const s=JSON.parse(data)
    if(s.phase==='closed'){stream.close();say('房主已结束此对局');return}
    if(s.tick>=state.tick)update(s)
  }
}
function clearTransient(){
  lastEvent=0;ending=false;end.hidden=true
  manual={keys:new Set(),attack:null,move:null,aim:null,skill:null}
  view.selectedSkill=null
  $('feed').hidden=true;$('banner').hidden=true;$('waiting').hidden=true
  menu.hidden=true
  modal.close()
}
async function newRoom(opts={},start=false){
  if(resetting||spectator)return
  resetting=true
  try{
    const next=await api('/api/rooms',{...config,...opts})
    stream?.close()
    if(room?.hostToken&&room.id!==next.id)post('control',{op:'close'}).catch(()=>{})
    room=next;config={...room.state.config};speed=config.speed
    replay=null;clearTransient()
    $('timeline').hidden=true;$('controls').hidden=false
    if(cameraAuto)view.setCamera(SIDES.find(s=>config[s]==='human')||'wide')
    update(room.state);subscribe()
    if(start)await control('start')
  }catch(e){say(e.message);online(false)}
  finally{resetting=false}
}
function showMenu(anchor,options,current,change){
  if(!menu.hidden&&activeMenu===anchor){menu.hidden=true;return}
  activeMenu=anchor
  menu.innerHTML=options.map(([val,label,ic,detail,disabled],idx)=>'<button data-mi="'+idx+'" class="'+(val===current?'active':'')+'" '+(disabled?'disabled':'')+'>'+(ic?icon(ic,17):'')+'<span>'+esc(label)+(detail?'<small>'+esc(detail)+'</small>':'')+'</span>'+(val===current?icon('check',16):'')+'</button>').join('')
  menu.hidden=false
  const r=anchor.getBoundingClientRect()
  menu.style.minWidth=Math.max(120,r.width)+'px'
  menu.style.left=Math.max(9,Math.min(r.left,window.innerWidth-menu.offsetWidth-10))+'px'
  menu.style.top=(r.top>menu.offsetHeight+9?r.top-menu.offsetHeight-8:Math.min(r.bottom+8,window.innerHeight-menu.offsetHeight-8))+'px'
  menu.onclick=e=>{const btn=e.target.closest('[data-mi]');if(!btn)return;menu.hidden=true;change(options[btn.dataset.mi][0])}
}
document.addEventListener('pointerdown',e=>{if(!menu.contains(e.target)&&!activeMenu?.contains(e.target))menu.hidden=true})
window.addEventListener('resize',()=>{menu.hidden=true})
function dialog(title,body,foot='',which='',wide=false){
  page=which;menu.hidden=true
  modal.className=wide?'wide':''
  modal.innerHTML='<div class="dialogHead"><h2>'+title+'</h2><button aria-label="关闭" class="iconBtn" id="closeModal">'+icon('close',21)+'</button></div><div class="dialogBody">'+body+'</div>'+(foot?'<div class="dialogFoot">'+foot+'</div>':'')
  $('closeModal').onclick=()=>modal.close()
  if(!modal.open)modal.showModal()
  manual.keys.clear();manual.attack=null;manual.move=null
}
modal.addEventListener('click',e=>{
  if(e.target===modal){const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close()}
})
modal.addEventListener('close',()=>{if(!modal.open)page=''})
const button=(id,title,primary=false,ic='')=>'<button id="'+id+'" class="'+(primary?'primary':'button')+'">'+(ic?icon(ic,16):'')+title+'</button>'
function confirmReset(callback){
  if(replay||state.phase==='ready'||state.phase==='ended')return callback()
  dialog('重置对局','<p>当前对局会终止，尚未结束的比赛不会保存在记录中。可以先导出动作文件。</p>',
    button('saveNow','导出当前对局',false,'save')+button('confirm','确认重置',true))
  $('saveNow').onclick=exportCurrent;$('confirm').onclick=callback
}
function logText(e){
  const side=sideTag(e.side)
  switch(e.type){
    case 'wave':return '第 '+e.n+' 波兵线出发'+(e.cannon?' · 弩车加入':'')
    case 'buy':return side+' 购入 '+ITEMS[e.item].name
    case 'sell':return side+' 出售 '+ITEMS[e.item].name
    case 'level':return side+' 升至 '+e.level+' 级'
    case 'home':return side+' 回到泉水'
    case 'revive':return side+' 复活'
    case 'execute':return sideTag(opposite(e.side))+' 被防御设施或小兵击败'
    case 'kill':return side+' 击杀 '+sideTag(opposite(e.side))
    case 'tower':return side+' 摧毁敌方防御塔'
    case 'finish':return '对局结束'
    default:return ''
  }
}
function scoreboard(s){
  for(const h of s.heroes){
    const side=h.side,who=s.players[side]
    const panel=document.querySelector('.teamPanel.'+side)
    const name=h.hp?HEROES[h.role].name+' · '+HEROES[h.role].role:'复活 '+Math.ceil(h.respawn)+'s'
    if(panel.dataset.title!==who+h.role){
      panel.dataset.title=who+h.role
      panel.innerHTML='<div class="head">'+portrait(h.role)+'<b id="lv-'+side+'" class="lv"></b></div><div class="nameBox"><strong>'+esc(who)+'</strong><small id="class-'+side+'"></small></div><div class="tally" title="英雄补刀数 / 累计获得金币"><i>'+icon('minion',16)+'</i><span id="cs-'+side+'"></span><i class="gold">'+icon('coin',16)+'</i><span id="gold-'+side+'"></span></div>'
    }
    text('class-'+side,name)
    text('lv-'+side,h.level);text('cs-'+side,h.cs);text('gold-'+side,h.earned)
    text(side+'Score',h.kills)
  }
  text('clock',time(s.time))
  text('phase',s.replay?(s.phase==='paused'?'回放暂停':s.phase==='ended'?'回放结束':'对局回放'):({ready:'准备就绪',paused:'已暂停',ended:'已结束',closed:'已关闭',running:s.waiting?.length?'等待决策':'对战中'})[s.phase])
  html('goal',icon('crown',15)+'率先 '+s.config.kills+' 次击杀或 '+s.config.cs+' 次补刀获胜')
  html('wave',icon('wave',16)+'第 '+s.wave+' 波 <em>下波 '+Math.ceil(s.nextWave)+'s</em>')
  html('view',icon('camera',16)+cameraNames[view.cameraMode]+icon('down',14))
  $('range').classList.toggle('selected',view.ranges)
  const enabled=s.phase==='ready'
  if(!replay&&!spectator){
    html('picks',Object.entries(HEROES).map(([key,h])=>'<button data-pick="'+key+'" aria-pressed="'+(s.config.hero===key)+'" class="heroChoice '+(s.config.hero===key?'active':'')+'" title="'+h.name+' · '+h.style+'" '+(enabled?'':'disabled')+'>'+portrait(key)+'<b>'+h.role+'</b></button>').join(''))
    for(const side of SIDES){
      const key=s.config[side]
      const name=key==='external'?(s.online?.includes(side)?'已接入':'等待接入'):s.players[side]
      html(side+'Mode',icon(ctrlIcon(key),18)+'<span>'+esc(name)+'</span>'+icon('down',15))
      $(side+'Mode').title=modeTips[key]
      $(side+'Mode').disabled=!enabled
    }
    html('play',icon(s.phase==='running'?'pause':s.phase==='ended'?'reset':'play',17)+({ready:'开始对局',running:'暂停对局',paused:'继续对局',ended:'再来一局',closed:'新建对局'})[s.phase])
    html('speed',s.speed+'×'+icon('down',15))
  }
  $('waiting').hidden=!(s.waiting?.length&&s.phase==='running'&&s.waiting.some(side=>!s.online?.includes(side)))
  if(!$('waiting').hidden)text('waiting','等待 '+s.waiting.map(faction).join(' / ')+' 提交动作 · 点击「智能体接入」获取连接')
}
function update(s,silent=false){
  if(cameraAuto&&s.phase==='running'&&s.config.blue!=='human'&&s.config.red!=='human'&&view.cameraMode==='wide')view.setCamera('fight')
  state=s
  view.show(s,silent)
  nodeDisplay(s)
  scoreboard(s)
  if(!$('feed').hidden)html('feed',[...s.log].reverse().map(e=>'<div><time>'+time(e.time)+'</time><span>'+logText(e)+'</span></div>').join(''))
  for(const e of s.events){
    if(e.id<=lastEvent)continue
    lastEvent=e.id
    if(!silent&&s.phase==='running'){
      if(['kill','tower','execute'].includes(e.type))banner(logText(e))
    }
  }
  const player=!spectator&&!replay&&s.heroes.find(h=>s.config[h.side]==='human')
  $('overlay').classList.toggle('manual',!!player)
  $('skills').hidden=!player
  if(player)showSkills(player)
  if(page==='shop')renderShop(false)
  if(page==='connect')for(const side of SIDES)if($('link-'+side))text('link-'+side,s.online.includes(side)?'已接入':'等待接入')
  if(s.result&&!ending&&view.finale===null){ending=true;showEnd(s)}
  if(replay){
    $('seek').value=s.tick
    text('stamp',time(s.time)+' / '+time(replay.tape.ticks/replay.hz))
    html('pauseReplay',icon(s.phase==='running'?'pause':s.phase==='ended'?'reset':'play',18))
    html('replaySpeed',speed+'×'+icon('down',14))
  }
}
function showEnd(s){
  const r=s.result,p=s.players
  end.hidden=false
  const reason=r.reason==='kills'?'率先击杀英雄 '+s.config.kills+' 次':r.reason==='cs'?'率先补刀 '+s.config.cs+' 个小兵':'双方在同一帧达标'
  end.innerHTML='<div class="result"><button id="endClose" title="关闭战报" class="iconBtn">'+icon('close')+'</button><i class="gold">'+icon('crown',34)+'</i><h2>'+(r.winner==='draw'?'平局':sideTag(r.winner,p[r.winner])+' 获胜')+'</h2><p>'+reason+' · '+time(r.time)+'</p><div class="row"><strong>参赛方</strong><span>击杀</span><span>补刀</span><span>经济</span><span>伤害</span></div>'+
    score(s).map(h=>'<div class="row"><strong>'+sideTag(h.side,p[h.side])+'</strong><span>'+h.kills+'</span><span>'+h.cs+'</span><span>'+h.earned+'</span><span>'+h.damage+'</span></div>').join('')+
    '<div class="inline">'+button('endSave','导出',false,'save')+(spectator?'':button('endView','看回放',false,'history')+button('endNew',replay?'回对战台':'再来一局',true))+'</div></div>'
  $('endClose').onclick=()=>end.hidden=true
  $('endSave').onclick=exportCurrent
  if(!spectator){
    $('endView').onclick=async()=>loadTape(await currentTape())
    $('endNew').onclick=()=>newRoom()
  }
}
async function playPause(){
  if((spectator&&!replay)||!state||resetting)return
  if(replay){
    if(state.result||replayTime>=replay.tape.ticks){seek(0);replay.playing=true}
    else replay.playing=!replay.playing
    replayRefresh();return
  }
  if(['ended','closed'].includes(state.phase))return newRoom()
  if(state.phase==='ready'&&SIDES.some(k=>config[k]==='external'&&!state.online.includes(k)))return connect()
  const op=state.phase==='running'?'pause':'start'
  if(op==='start'){activateSound();beep('go')}
  await control(op)
}
$('play').onclick=playPause
$('reset').onclick=()=>confirmReset(()=>newRoom())
$('picks').onclick=e=>{
  const btn=e.target.closest('[data-pick]')
  if(!btn||btn.disabled)return
  if(btn.dataset.pick===config.hero)heroInfo(config.hero)
  else newRoom({hero:btn.dataset.pick})
}
for(const side of SIDES)$(side+'Mode').onclick=()=>showMenu($(side+'Mode'),
 Object.entries(MODES).map(([k,v])=>[k,v,ctrlIcon(k),modeTips[k],k==='human'&&config[opposite(side)]==='human']),config[side],
 async key=>{await newRoom({[side]:key});if(key==='external')connect()})
function speeds(btn){
  showMenu(btn,[1,2,4,8,16].map(n=>[n,n+'×'+(n===1?'  实时':'')]),speed,v=>{
    speed=v
    if(replay)replayRefresh()
    else{config.speed=v;control('speed',{speed:v})}
  })
}
$('speed').onclick=()=>speeds($('speed'))
$('view').onclick=()=>showMenu($('view'),Object.entries(cameraNames).map(([k,v])=>[k,v,'camera']),view.cameraMode,v=>{
  cameraAuto=false;view.setCamera(v);scoreboard(state)
})
$('range').onclick=()=>{view.ranges=!view.ranges;scoreboard(state)}
$('events').onclick=()=>{$('feed').hidden=!$('feed').hidden;update(state,true)}
$('audio').onclick=async()=>{
  sound=!sound
  await mixer.enable(sound);beep('go')
  $('audio').title=sound?'关闭音效':'开启音效'
  $('audio').innerHTML=icon(sound?'sound':'mute')
}
$('full').onclick=async()=>{
  try{if(document.fullscreenElement)await document.exitFullscreen();else await $('app').requestFullscreen()}catch{say('当前浏览器不支持全屏')}
}
document.addEventListener('fullscreenchange',()=>{$('full').innerHTML=icon(document.fullscreenElement?'shrink':'full')})
$('arenaBtn').onclick=()=>{
  if(spectator){location.href='/';return}
  if(replay){newRoom();return}
  view.setCamera('wide');scoreboard(state);$('feed').hidden=true
}
async function currentTape(){return replay?replay.tape:api(roomUrl()+'/replay',null,room.hostToken)}
function exportTape(tape){
  const a=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify(tape)],{type:'application/json'}))
  a.href=url;a.download='LaneBench-'+tape.config.hero+'-'+tape.config.seed+'-'+tape.ticks+'.json';a.click()
  setTimeout(()=>URL.revokeObjectURL(url),1500)
}
async function exportCurrent(){exportTape(await currentTape())}
function loadTape(tape,autoplay=true,pace=1){
  attachedBooks(tape,compileBook)
  const next=new Replay(tape)
  if(!next.verify())throw Error('回放与存档比分不匹配，无法载入')
  if(!tape.players||typeof tape.players.blue!=='string'||typeof tape.players.red!=='string')throw Error('缺少选手名')
  next.reset()
  if(!replay&&room?.hostToken&&state.phase==='running')control('pause').catch(()=>{})
  stream?.close()
  clearTransient()
  replay=next;replayTime=0;speed=pace;replay.playing=autoplay
  if(cameraAuto)view.setCamera('fight')
  $('timeline').hidden=false;$('controls').hidden=true
  $('timeline').innerHTML='<button id="pauseReplay" class="primary" title="暂停或继续"></button><time id="stamp"></time><input type="range" min="0" max="'+tape.ticks+'" id="seek" value="0" aria-label="回放进度"><button class="button" id="replaySpeed"></button>'+button('replaySave','导出',false,'save')+button('exitReplay','退出回放')
  $('seek').oninput=()=>seek(Number($('seek').value))
  $('pauseReplay').onclick=playPause
  $('exitReplay').onclick=()=>spectator?location.reload():newRoom({speed:config.speed})
  $('replaySpeed').onclick=()=>speeds($('replaySpeed'))
  $('replaySave').onclick=()=>exportTape(tape)
  replayRefresh()
}
function replayRefresh(quiet=false){
  if(!replay)return
  const s=replay.game.state(),done=s.tick>=replay.tape.ticks
  if(done)replay.playing=false
  update({...s,players:replay.tape.players,replay:true,speed,id:'replay-'+replay.tape.id,phase:done?'ended':replay.playing?'running':'paused'},quiet)
}
function seek(tick){
  replayTime=tick
  replay.seek(tick);lastEvent=0
  end.hidden=true;ending=false;$('banner').hidden=true
  replayRefresh(true)
}
let lastFrame=0
function frame(ms){
  const delta=Math.max(0,Math.min(.15,(ms-lastFrame)/1000))
  const active=state?.phase==='running'||view.finale!==null&&view.finale<1.42
  if(ms-lastFrame<(active?5:32)){requestAnimationFrame(frame);return}
  lastFrame=ms
  if(replay?.playing){
    replayTime=Math.min(replay.tape.ticks,replayTime+replay.hz*delta*speed)
    const tick=replay.game.tick
    while(replay.game.tick<Math.floor(replayTime)&&replay.next()){}
    if(tick!==replay.game.tick)replayRefresh()
  }
  view.render(ms)
  if(state?.result&&!ending&&view.finale!==null&&view.finale>=.92){
    ending=true
    if(sound)mixer.event({type:'finish'})
    showEnd(state)
  }
  requestAnimationFrame(frame)
}
async function init(){
  if(spectator){
    if(!/^[a-f0-9]{12}$/.test(spectator))throw Error('房间号无效')
    room={id:spectator};$('controls').hidden=true
    const s=await api(roomUrl())
    config={...s.config}
    update(s);subscribe()
  }else if(location.hash.startsWith('#duel=')){
    const tape=await linkedReplay(32*1024*1024)
    await getBooks
    online(true);loadTape(tape,params.get('paused')!=='1')
  }else if(params.has('match')){
    const file=params.get('match')
    if(!/^(warrior|mage|ranger)-[0-9]+-[AB]\.json$/.test(file))throw Error('无效比赛录像')
    const folder=params.get('set')==='holdout'?'holdout':params.get('set')==='v1'?'matches-v1':'matches'
    const tape=await api('/'+folder+'/'+file)
    online(true);loadTape(tape,params.get('paused')!=='1',[1,2,4,8,16].includes(+params.get('speed'))?+params.get('speed'):1)
    const from=Number(params.get('from'))
    if(Number.isFinite(from)&&from>0&&tape.ticks>1)seek(Math.min(tape.ticks-1,Math.round(from*replay.hz)))
  }else{
    if(Object.hasOwn(HEROES,params.get('hero')))config.hero=params.get('hero')
    const seed=Number(params.get('seed'))
    if(Number.isInteger(seed)&&seed>0&&seed<=2147483647)config.seed=seed
    if(params.get('practice')==='1')config.blue='human'
    const g=new Game(config)
    update({...g.state(),speed:1,phase:'ready',players:{blue:'Codex',red:'Gemini Neon'},online:[]},true)
    await newRoom()
  }
  requestAnimationFrame(frame)
}
window.addEventListener('unhandledrejection',e=>{say(e.reason?.message||'操作失败')})
init().catch(e=>{say(e.message);setTimeout(()=>location.replace('/'),2000)})
function heroInfo(role){
  const h=HEROES[role], editable=state.phase==='ready'&&!spectator&&!replay
  const cards=Object.entries(HEROES).map(([id,t])=>'<button class="heroCard '+(role===id?'active':'')+'" data-hero="'+id+'">'+portrait(id)+'<strong>'+t.name+' · '+t.role+'</strong><small>'+t.style+'</small></button>').join('')
  const skills=['q','e','r'].map(k=>{
    const a=h[k]
    return '<div class="skillRow"><i class="skillIcon" style="'+grid(keyIndex(role,k))+'"></i><div><strong>'+k.toUpperCase()+' · '+a.name+'</strong><small>冷却 '+a.cd+'s · 能量 '+a.cost+' · '+a.range+' 米'+(a.lv===4?' · 4 级解锁':'')+'</small><p>'+a.desc+'</p></div></div>'
  }).join('')
  dialog('镜像英雄','<div class="kit">'+cards+'</div><div class="heroInfo"><div class="statLine"><strong class="gold">初始属性</strong> 生命 '+h.hp+'　物攻 '+h.ad+'　法强 '+h.ap+'　射程 '+h.range+' 米　移速 '+h.speed+'</div><p>'+h.hint+'</p>'+skills+'</div>',
    editable?button('useHero','双方选择 · '+h.name,true,'check'):'','hero')
  all('[data-hero]').forEach(btn=>btn.onclick=()=>heroInfo(btn.dataset.hero))
  if(editable)$('useHero').onclick=()=>newRoom({hero:role})
}
$('heroInfo').onclick=()=>heroInfo(state.config.hero)
$('settings').onclick=()=>{
  const c=state.config,lock=spectator||replay
  dialog('对局设置','<div class="formGrid">'+
    '<label>英雄击杀目标<input type="number" required id="targetKills" min="1" max="100" value="'+c.kills+'"></label>'+
    '<label>补刀目标<input type="number" required id="targetCS" min="1" max="500" value="'+c.cs+'"></label>'+
    '<label>随机种子<input type="number" required id="seed" min="1" max="2147483647" value="'+c.seed+'"></label>'+
    '<label>每次决策推进<select id="decision">'+[5,10,25,50].map(d=>'<option value="'+d+'" '+(c.decision===d?'selected':'')+'>'+d*20+' 毫秒</option>').join('')+'</select></label>'+
    '<label>受击震动<select id="feedbackOption"><option value="1">开启</option><option value="0">关闭</option></select></label>'+
    '<label>行为书提示<select id="nodesOption"><option value="1">显示当前分支</option><option value="0">隐藏</option></select></label>'+
    '<label>伤害数字<select id="showNums"><option value="1">显示</option><option value="0">隐藏</option></select></label>'+
    '<label>手动方出装<select id="autoBuy"><option value="1">自动购买推荐装备</option><option value="0">手动购买</option></select></label>'+
    '</div><p style="margin-top:18px">满足任一目标即获胜。相同种子会生成相同的兵线偏移。每次模拟固定推进 20 毫秒，倍速只改变播放节奏。</p>'+
    '<div class="line"><span class="hint">当前渲染模式　'+(view.is3d?'WebGL 2 · 3D 俯视':'Canvas · 兼容视图')+'</span>'+button('restore','恢复默认')+'</div>',
    button('applySettings',lock?'应用显示设置':state.phase==='ready'?'应用设置':'应用并新建对局',true),'settings')
  $('nodesOption').value=Number(showNodes);$('feedbackOption').value=Number(view.feedback);$('autoBuy').value=Number(autoShop);$('showNums').value=Number(view.numbers)
  for(const id of ['targetCS','targetKills','seed','decision','autoBuy'])if(lock)$(id).disabled=true
  $('restore').onclick=()=>{
    if(!lock){$('targetCS').value=100;$('targetKills').value=2;$('seed').value=37;$('decision').value=10;$('autoBuy').value=1}
    $('showNums').value=1;$('feedbackOption').value=1;$('nodesOption').value=1
  }
  $('applySettings').onclick=()=>{
    for(const n of modal.querySelectorAll('input'))if(!n.reportValidity())return
    showNodes=+$('nodesOption').value===1;view.feedback=+$('feedbackOption').value===1;nodeDisplay(state);autoShop=+$('autoBuy').value===1;view.numbers=+$('showNums').value===1
    const opt={kills:+$('targetKills').value,cs:+$('targetCS').value,seed:+$('seed').value,decision:+$('decision').value}
    if(!lock&&Object.keys(opt).some(k=>opt[k]!==config[k]))confirmReset(()=>newRoom(opt))
    else modal.close()
  }
}
$('guide').onclick=()=>dialog('玩法与操作',
 '<h3>'+icon('crown')+' 中路镜像对决</h3><p>双方使用相同英雄、属性和初始资源。先补刀 '+state.config.cs+' 个敌方小兵或击杀对方英雄 '+state.config.kills+' 次即胜。英雄在同一帧达标判平局。摧毁防御塔获 230 金币，比赛继续。</p>'+
 '<h3>'+icon('bot')+' 评测模式</h3><p>Codex 与 Gemini Neon 分别运行两位参赛者编写的本地策略。强攻、稳健和补刀是三种内置练习对手。需要新策略时，在「智能体接入」创建双端房间。成绩比较当前策略，不能代表模型所有能力。</p>'+
 '<h3>'+icon('target')+' 手动操作</h3><p>在蓝方或红方控制中选择「手动操作」。点击地面移动，点击敌人锁定并追击。<kbd>WASD</kbd> 按屏幕方向移动，鼠标瞄准，按 <kbd>Q</kbd> <kbd>E</kbd> <kbd>R</kbd> 施法。也可以先点技能再点地图。长按 <kbd>空格</kbd> 普攻，长按 <kbd>F</kbd> 优先补刀。<kbd>B</kbd> 回城，<kbd>P</kbd> 打开装备，<kbd>Esc</kbd> 取消瞄准。</p>'+
 '<h3>'+icon('coin')+' 兵线与成长</h3><p>每 12 秒一波，两名盾卫和一名咒术兵，每三波加一辆弩车。7.5 米内敌兵阵亡获得 36 / 30 / 64 金币，英雄最后一击获得 54 / 45 / 96 金币并增加补刀。起始 300 金币，每秒 3 金币，击杀英雄再得 180。大招 4 级解锁。</p>'+
 '<h3>'+icon('tower')+' 防御与复活</h3><p>塔有 4400 生命，攻击半径 5.6 米。优先打兵，塔下伤害敌方英雄会引火。连续锁定英雄每秒一发，从 235 提高至 705 点，护甲无法减免。前 75 秒塔额外减伤 35%，无兵线时再减伤 75%。英雄被塔或兵击败，若对手在最近 4 秒内造成过伤害，对手记一次击杀。6 秒后复活，3 秒回城可被打断。</p>'+
 '<h3>'+icon('camera')+' 观战与复盘</h3><p>滚轮缩放，右下角切换全景、交战跟随或任一英雄。上方金币为累计收入，装备页显示可用余额。观战时空格暂停或继续，记录页支持查看正式比赛、导入与导出 JSON 回放。</p>',
 button('moreHero','英雄技能',false,'hero')+button('okGuide','知道了',true),'guide')
modal.addEventListener('click',e=>{
  if(e.target.closest('#moreHero'))heroInfo(state.config.hero)
  if(e.target.closest('#okGuide'))modal.close()
})
function shop(){
  dialog('装备与经济','<div id="inventory" class="inventory"></div><div class="line"><h3>装备商店</h3><div class="inline" id="shopTools"></div></div><p class="hint">最多六格，合成时自动抵扣已有小件。点击自己的装备按 65% 价格出售。成装和鞋类不可重复。</p><div id="itemsList" class="itemRows"></div>','','shop',true)
  renderShop(true)
}
$('shop').onclick=shop
const human=()=>!replay&&!spectator&&state.heroes.find(h=>config[h.side]==='human')
function renderShop(first){
  const me=human(),canTrade=me&&state.phase==='running'
  if(!$('inventory'))return
  html('inventory',state.heroes.map(h=>{
    const slots=h.items.map(id=>itemIcon(id,canTrade&&me===h?'data-sell="'+id+'" role="button" aria-label="出售'+ITEMS[id].name+'"':'')).join('')+'<i></i>'.repeat(6-h.items.length)
    return '<section><div class="line"><b>'+sideTag(h.side,state.players[h.side])+'</b><span class="gold">'+icon('coin',14)+' '+h.gold+'</span></div><div class="slots">'+slots+'</div><div class="hint">物攻 '+h.ad+'　法强 '+h.ap+'　护甲 '+h.armor+'　法抗 '+h.mr+'<br>总经济 '+h.earned+'　英雄伤害 '+h.damage+'</div></section>'
  }).join(''))
  if(me&&first){
    $('shopTools').innerHTML=button('autoShop','自动出装 · '+(autoShop?'开启':'关闭'))
    $('autoShop').onclick=()=>{autoShop=!autoShop;text('autoShop','自动出装 · '+(autoShop?'开启':'关闭'))}
  }
  if(!first&&!canTrade)return
  html('itemsList',Object.entries(ITEMS).map(([id,t])=>{
    const bill=me?priceFor(me,id):{}
    return '<div class="card">'+itemIcon(id)+'<div><b>'+t.name+'</b>　<span class="gold">'+(bill.cost??t.cost)+' G</span><p>'+statText(id)+'</p><p>'+(t.parts.length?t.parts.map(i=>ITEMS[i].name).join(' + '):'基础装备')+'</p></div>'+
    (canTrade?'<button data-buy="'+id+'" class="button mini" title="'+bill.reason+'" '+(bill.ok?'':'disabled')+'>购买</button>':'')+'</div>'
  }).join(''))
  if(first)modal.querySelector('.dialogBody').onclick=e=>{
    const sell=e.target.closest('[data-sell]')?.dataset.sell,buy=e.target.closest('[data-buy]')?.dataset.buy
    if(sell||buy){autoShop=false;text('autoShop','自动出装 · 关闭');sendManual(sell?{sell}:{buy})}
  }
}
async function copy(value,btn){
  try{await navigator.clipboard.writeText(value)}
  catch{
    const area=document.createElement('textarea');area.value=value;modal.append(area);area.select()
    const ok=document.execCommand('copy');area.remove();if(!ok)return
  }
  const old=btn.innerHTML;btn.innerHTML=icon('check',15)+'已复制'
  setTimeout(()=>{btn.innerHTML=old},1500)
}
function connect(){
  const remote=!replay&&room?.hostToken?Object.keys(room.keys):[]
  const cards=remote.map(side=>{
    const link=location.origin+roomUrl()+'#'+room.keys[side]
    const name=side==='blue'?'codex':'neon'
    const run="node bench/play.mjs '"+link+"' "+name
    return '<div class="card"><div class="line"><strong>'+sideTag(side)+' · '+esc(state.players[side])+'</strong><span class="hint" id="link-'+side+'">'+(state.online.includes(side)?'已接入':'等待接入')+'</span></div><pre>'+esc(run)+'</pre><div class="inline">'+button('copy-'+side,'复制命令',false,'copy')+button('linkCopy-'+side,'仅复制连接',false,'plug')+'</div></div>'
  }).join('')
  dialog('智能体接入',remote.length?
    '<p>在项目目录中为每一方启动一个进程。命令默认运行已保存的参赛策略，也可以把最后一个参数替换成你自己的策略文件。接入凭证仅给对应一方。</p>'+cards+
    '<p>当前房间 <code>'+room.id+'</code> · 每次决策推进 '+state.config.decision*20+' ms。双方都提交后才推进对局。</p>':
    '<div class="card"><h3>'+icon('plug')+' 用两个 Endpoint 参赛</h3><p>从套件根目录启动 GameBench，即可分别填写双方的接口。两边各提交一次本局职业战术，赛后查看成绩。</p><a class="button mini" id="toPlatform" href="/bench/?game=lane&amp;map='+encodeURIComponent(state.config.hero)+'&amp;seed='+encodeURIComponent(state.config.seed)+'" target="_blank" rel="noopener">配置双方 Endpoint</a></div>'+
    '<h3>'+icon('bot')+' 本地参赛策略</h3><p>开局下方可以直接选择 Codex 子智能体或 Gemini Neon High 写好的策略。这些策略在本机运行，无需 API 密钥。每位选手只读取同一时刻的公开状态。</p>'+
    '<h3>'+icon('plug')+' 连接新的 AI 进程</h3><p>创建双端房间后，可分别复制蓝方和红方命令，也可以在对战台只把一方改成「外部 Agent」。相同英雄、同一条路，对阵双方独立提交动作。</p>'+
    '<div class="card"><div class="line"><b>观测</b><code>GET /api/rooms/{id}/turn?wait=1</code></div><p>返回 self、enemy、minions、towers、shots、zones 和当前 tick。服务仅监听本机。</p><div class="line"><b>提交</b><code>POST /api/rooms/{id}/action</code></div><pre>{"tick":0,"action":{"move":[-1,0],"attack":"farm","buy":"edge"}}</pre><p>请求头使用 Authorization: Bearer &lt;本方凭证&gt;。动作坐标为 [x, z]，蓝方向 +x 前进，红方向 −x 前进。</p></div>',
    (room&&!spectator&&!replay?button('copyWatch','复制观战链接',false,'eye'):'')+(spectator?'':remote.length?button('finishLink',state.phase==='ready'?'开始并等待双方':'返回对局',true):button('createExternal','创建双端房间',true,'plug')),'connect')
  if($('copyWatch'))$('copyWatch').onclick=()=>copy(location.origin+'/?watch='+room.id,$('copyWatch'))
  if($('createExternal'))$('createExternal').onclick=()=>confirmReset(async()=>{await newRoom({blue:'external',red:'external',players:{blue:'蓝方 Agent',red:'红方 Agent'}});connect()})
  if($('finishLink'))$('finishLink').onclick=()=>{modal.close();if(state.phase==='ready')control('start')}
  for(const side of remote){
    $('copy-'+side).onclick=()=>copy($('copy-'+side).closest('.card').querySelector('pre').textContent,$('copy-'+side))
    $('linkCopy-'+side).onclick=()=>copy(location.origin+roomUrl()+'#'+room.keys[side],$('linkCopy-'+side))
  }
}
$('connect').onclick=connect
async function records(tab='bench',filter='all'){
  const isBench=tab!=='local',old=tab==='v1',extra=tab==='holdout'
  const dir=old?'/matches-v1/':extra?'/holdout/':'/matches/'
  const items=await api(isBench?dir+'index.json':'/api/history').catch(()=>[])
  const rows=items.filter(r=>filter==='all'||(r.hero||r.config.hero)===filter)
  const wins=rows.filter(t=>t.players[t.result.winner]==='Codex').length
  const ties=rows.filter(t=>t.result.winner==='draw').length
  const head='<div class="line"><div class="tabs"><button class="button '+(tab==='bench'?'selected':'')+'" id="benchRecords">正式赛</button><button class="button '+(extra?'selected':'')+'" id="extraRecords">扩测</button><button class="button '+(old?'selected':'')+'" id="firstRecords">首版</button><button class="button '+(!isBench?'selected':'')+'" id="ownRecords">本地对局</button></div>'+button('inputFile','导入录像',false,'upload')+'</div>'
  const detail=isBench&&items.length?'<div class="card"><div class="line"><b class="gold">Codex　'+wins+' ∶ '+(rows.length-wins-ties)+'　Gemini Neon</b><span class="hint">'+rows.length+' 局 · '+ties+' 平</span></div><p>'+(old?'首版程序策略 · 旧塔规则 · 不计入评测':extra?'2.2 行为书扩测':'2.2 独立行为书')+' · '+(filter==='all'?'三职业':HEROES[filter].role)+' · '+(extra?20:5)+' 个种子 · 红蓝换边 · 已复验</p></div>':''
  const list=rows.map((r,i)=>{
    const h=r.hero||r.config.hero,win=r.result.winner
    return '<div class="record">'+portrait(h)+'<div><strong>'+HEROES[h].name+' · '+HEROES[h].role+'</strong><small>'+time(r.result.time)+' · 种子 '+(r.seed||r.config.seed)+(isBench?(r.swapped?' B':' A'):'')+'</small></div><div><strong>'+(win==='draw'?'平局':sideTag(win,r.players[win]))+'</strong><small>'+({cs:'补刀获胜',kills:'击杀获胜',simultaneous:'同时达标'})[r.result.reason]+'</small></div><div>'+r.score.map(h=>'<small>'+sideTag(h.side,h.kills+' 杀 '+h.cs+' 刀')+'</small>').join('')+'</div><div class="inline"><button class="iconBtn" data-download="'+i+'" title="导出动作记录">'+icon('save',16)+'</button><button data-replay="'+i+'" class="button mini">'+icon('play',12)+'回放</button></div></div>'
  }).join('')
  dialog('对局记录',head+detail+'<div class="inline" style="margin-top:15px">'+['all',...Object.keys(HEROES)].map(k=>'<button class="button mini '+(k===filter?'selected':'')+'" data-filter="'+k+'">'+(k==='all'?'全部':HEROES[k].role)+'</button>').join('')+'</div><div class="recList">'+(list||'<p>暂无记录，完成一局后会自动保存。</p>')+'</div>','','records',true)
  $('benchRecords').onclick=()=>records('bench')
  $('firstRecords').onclick=()=>records('v1')
  $('extraRecords').onclick=()=>records('holdout')
  $('ownRecords').onclick=()=>records('local')
  $('inputFile').onclick=()=>$('import').click()
  all('[data-filter]').forEach(n=>n.onclick=()=>records(tab,n.dataset.filter))
  const fetchTape=i=>api(isBench?dir+rows[i].file:'/api/rooms/'+rows[i].id+'/replay')
  all('[data-replay]').forEach(n=>n.onclick=async()=>{
    try{
      const tape=await fetchTape(n.dataset.replay)
      if(!replay&&state.phase==='running'&&!spectator)await control('pause')
      loadTape(tape,true,2)
    }catch(e){alertInModal(e.message)}
  })
  all('[data-download]').forEach(n=>n.onclick=async()=>exportTape(await fetchTape(n.dataset.download)))
}
function alertInModal(message){
  if(!modal.open){say(message);return}
  let n=$('feedback')
  if(!n){n=document.createElement('div');n.id='feedback';n.className='redText';modal.querySelector('.dialogHead').append(n)}
  n.textContent=message
}
$('history').onclick=()=>records()
$('import').onchange=async e=>{
  try{
    const file=e.target.files[0]
    if(!file)return
    if(file.size>32*1024*1024)throw Error('录像文件超过 32 MB')
    const tape=JSON.parse(await file.text())
    if(!replay&&state.phase==='running'&&!spectator)await control('pause')
    loadTape(tape)
  }catch(e){alertInModal('载入失败，请检查录像文件')}finally{$('import').value=''}
}
function showSkills(h){
  const t=HEROES[h.role]
  html('skills',['q','e','r'].map(k=>{
    const a=t[k],cd=h.cool[k],locked=cd>0||a.lv>h.level||h.energy<a.cost||!h.hp
    return '<button class="skillIcon '+(locked?'locked':'')+(manual.skill===k?' aim':'')+'" title="'+a.name+' · '+a.desc+'" data-skill="'+k+'" style="'+grid(keyIndex(h.role,k))+'"><small>'+k.toUpperCase()+'</small><b>'+(a.lv>h.level?'Lv.4':cd?Math.ceil(cd):h.energy<a.cost?'能量':'')+'</b></button>'
  }).join('')+'<button title="普攻" data-hand="auto">'+icon('vs',24)+'<small>空格</small></button><button title="优先补刀" data-hand="farm">'+icon('minion',21)+'<small>F</small></button>')
}
function sendManual(extra={},force=true){
  const h=human()
  if(!h||!room||state.phase!=='running')return
  const keys=manual.keys
  let move=manual.move,attack=manual.attack
  const dx=Number(keys.has('d'))-Number(keys.has('a')),dy=Number(keys.has('s'))-Number(keys.has('w'))
  if(dx||dy){
    const yaw=view.yaw,b=dy/Math.sin(view.pitch)
    move=[h.x+4*(dx*Math.cos(yaw)-b*Math.sin(yaw)),h.z+4*(dx*Math.sin(yaw)+b*Math.cos(yaw))]
  }else if(attack&&attack!=='auto'&&attack!=='farm'){
    const target=[...state.towers,...state.minions,...state.heroes].find(t=>t.id===attack&&t.hp>0)
    if(!target){manual.attack=null;move=null;attack=null}
    else if(Math.hypot(h.x-target.x,h.z-target.z)>h.range-.08)move=[target.x,target.z]
    else move=null
  }
  const a={...extra}
  if(!a.recall&&h.hp){
    if(move)a.move=move
    if(attack&&attack!=='none')a.attack=attack
  }
  if(autoShop&&!a.sell&&!a.buy){const item=nextBuy(h);if(item)a.buy=item}
  const sig=JSON.stringify(a)
  if(!force&&sig===manual.last)return
  manual.last=sig
  post('manual',{side:h.side,action:a}).catch(()=>{})
}
function cast(k,aim=manual.aim){
  const me=human()
  if(!me||state.phase!=='running')return
  const skill=HEROES[me.role][k]
  if(!me.hp)return say('等待复活')
  if(me.level<skill.lv)return say('大招在 4 级解锁')
  if(me.cool[k])return say(skill.name+' 还在冷却')
  if(me.energy<skill.cost)return say('能量不足')
  const target=state.heroes.find(t=>t.side!==me.side)
  sendManual({skill:k,aim:aim||[target.x,target.z]})
  manual.skill=view.selectedSkill=null
}
$('skills').addEventListener('click',e=>{
  const k=e.target.closest('[data-skill]')?.dataset.skill
  if(!k)return
  if(human()?.role==='warrior'&&k==='e')cast(k)
  else {manual.skill=view.selectedSkill=manual.skill===k?null:k;showSkills(human())}
})
$('skills').addEventListener('pointerdown',e=>{
  const hand=e.target.closest('[data-hand]')?.dataset.hand
  if(hand){manual.attack=hand;manual.pointerId=e.pointerId;sendManual()}
})
window.addEventListener('pointerup',e=>{
  if(e.pointerId===manual.pointerId){manual.attack=null;manual.pointerId=null;sendManual()}
})
const hud=$('overlay')
hud.addEventListener('contextmenu',e=>e.preventDefault())
hud.addEventListener('pointermove',e=>{if(human())manual.aim=view.pointer=view.ground(e.clientX,e.clientY)})
hud.addEventListener('pointerleave',()=>view.pointer=null)
hud.addEventListener('pointerdown',e=>{
  const me=human()
  if(!me||state.phase!=='running'||!me.hp)return
  e.preventDefault()
  const [x,z]=view.ground(e.clientX,e.clientY)
  manual.aim=view.pointer=[x,z]
  if(manual.skill&&e.button!==2)return cast(manual.skill)
  manual.skill=view.selectedSkill=null
  const p=hud.getBoundingClientRect()
  const hits=[...state.heroes,...state.towers,...state.minions].filter(t=>t.side!==me.side&&t.hp>0).map(t=>{
    const point=view.screen(t.x,t.z,t.kind==='hero'?1.23:t.kind==='tower'?1.88:.64)
    const d=Math.hypot(point[0]-(e.clientX-p.left),point[1]-(e.clientY-p.top))
    return {id:t.id,dist:d,hit:d<Math.max(13,view.unit*(t.kind==='hero'?.96:t.kind==='tower'?1.57:.62))}
  }).filter(t=>t.hit).sort((a,b)=>a.dist-b.dist)
  manual.attack=hits[0]?.id||null
  manual.move=hits.length?null:[clamp(x,-LANE.x,LANE.x),clamp(z,-LANE.z,LANE.z)]
  if(manual.move)view.clickMark={x:manual.move[0],z:manual.move[1],t:view.t}
  sendManual()
})
window.addEventListener('keydown',e=>{
  if(e.key==='Escape'){menu.hidden=true;manual.skill=view.selectedSkill=null;end.hidden=true;return}
  if(modal.open||e.metaKey||e.ctrlKey||e.altKey||e.target.matches('input,textarea,select'))return
  const k=e.key.toLowerCase()
  if(k==='p'){e.preventDefault();if(!e.repeat)shop();return}
  const me=human()
  if(k===' '&&(!me||state.phase!=='running')){
    e.preventDefault();if(!e.repeat)playPause();return
  }
  if(!me||state.phase!=='running'||!['w','a','s','d',' ','f','b','q','e','r'].includes(k))return
  e.preventDefault();if(e.repeat)return
  if('qer'.includes(k))return cast(k)
  if(k==='b'){
    manual.keys.clear();manual.move=null;manual.attack=null
    sendManual({recall:true})
    return
  }
  manual.keys.add(k)
  if(k===' '||k==='f')manual.attack=k===' '?'auto':'farm'
  else{
    if(!manual.keys.has(' ')&&!manual.keys.has('f'))manual.attack=null
    manual.move=null
  }
  sendManual()
})
window.addEventListener('keyup',e=>{
  const k=e.key.toLowerCase()
  if(!manual.keys.has(k))return
  manual.keys.delete(k)
  if(k===' '||k==='f')manual.attack=manual.keys.has(' ')?'auto':manual.keys.has('f')?'farm':null
  sendManual()
})
window.addEventListener('blur',()=>{
  manual.keys.clear()
  if(human()){manual.move=null;manual.attack=null;sendManual()}
})
setInterval(()=>{if(state&&human()&&state.phase==='running')sendManual({},false)},90)
function actor(s,side){
  if(s.version==='1.0.0')return null
  if(replay?.tape.tactics)return side
  const name=s.players[side]
  return name==='Codex'?'codex':name==='Gemini Neon'?'neon':null
}
function library(){return replay?.tape.tactics||books}
function nodeDisplay(s){
  const books=library()
  const active=s.heroes.filter(h=>actor(s,h.side)&&books[actor(s,h.side)]&&h.node!=null)
  const visible=showNodes&&(s.phase==='running'||s.phase==='paused')&&active.length&&!s.heroes.some(h=>s.config[h.side]==='human')
  $('liveNodes').hidden=!visible
  if(visible)html('liveNodes',active.map(h=>{
    const key=actor(s,h.side),rule=books[key].roles[h.role].rules[h.node]
    return '<button data-actor="'+key+'" title="'+esc(rule?.label||'恢复中')+'"><i class="dot '+h.side+'"></i><b class="'+h.side+'Text">'+esc(s.players[h.side])+'</b><span>'+esc(rule?.label||(h.recall?'回城读条':'等待复活'))+'</span></button>'
  }).join(''))
  if(page==='book'){
    const target=$('bookNow')
    if(target){
      const player=active.find(h=>actor(s,h.side)===target.dataset.key&&h.role===target.dataset.job)
      const rule=books[target.dataset.key].roles[target.dataset.job].rules[player?.node]
      const id=rule?player.node:-1
      if(target.dataset.node!==String(id)){
        target.dataset.node=String(id)
        text('bookNow',rule?'正在执行 #'+(id+1)+'  '+rule.label:'自上而下执行首个满足条件的分支')
        all('[data-branch]').forEach(el=>el.classList.toggle('run',+el.dataset.branch===id))
      }
    }
  }
}
const moveWords={hold:'原地',home:'回泉水',retreat:'后撤',guard:'守塔',center:'向中线',lane:'跟兵线',farm:'贴近尾刀目标',kite:'拉开距离',chase:'追击',strafe:'横移走射',dodge:'躲避',push:'推塔'}
const attackWords={auto:'英雄优先',farm:'补刀优先',enemy:'攻击英雄',last:'抢尾刀',minion:'攻击小兵',tower:'拆塔',none:'停火'}
function describeRule(n,k){
  return [n.recall?'回城':null,moveWords[n.move],n.gap!=null?'距离 '+n.gap+' m':null,n.offset!=null?'偏移 '+n.offset+' m':null,attackWords[n.attack],n.skill?k[n.skill].name:null,n.dive?'允许越塔':null].filter(Boolean).join(' · ')||'待命'
}
async function showBook(name='codex',role=state.config.hero){
  await getBooks
  const books=library(),custom=!!replay?.tape.tactics
  if(!Object.hasOwn(books,name))name=custom?'blue':'codex'
  const b=books[name],r=b.roles[role]
  const hero=HEROES[role]
  dialog('行为书 · '+esc(b.title),
   '<div class="tabs">'+(custom?SIDES:['codex','neon']).map(key=>'<button class="button '+(key===name?'selected':'')+'" data-owner="'+key+'">'+(custom?faction(key)+' · '+esc(state.players[key]):MODES[key])+'</button>').join('')+
   '<span class="divider"></span>'+Object.entries(HEROES).filter(([key])=>!replay?.tape.onlyHero||key===replay.tape.onlyHero).map(([key,h])=>'<button class="button mini '+(key===role?'selected':'')+'" data-job="'+key+'">'+h.role+'</button>').join('')+'</div>'+
   '<div class="card"><b>'+hero.name+' · '+hero.role+'</b><p>'+esc(r.plan)+'</p><div class="slots">'+r.build.map(i=>itemIcon(i)).join('')+'</div><p>'+r.build.map(i=>ITEMS[i].name).join(' → ')+'</p><details><summary>整体战术</summary>'+b.doctrine.map(d=>'<p>'+esc(d)+'</p>').join('')+'</details></div>'+
   '<div class="line booksticky"><strong class="gold" id="bookNow" data-key="'+name+'" data-job="'+role+'"></strong><button class="button mini" id="goNode">定位当前</button></div>'+
   '<div class="tree">'+r.rules.map((n,i)=>'<div class="branch" data-branch="'+i+'"><i>'+String(i+1).padStart(2,'0')+'</i><div><b>'+esc(n.label)+'</b><p>'+(n.when.length?n.when.map(q=>'<code>'+esc(q)+'</code>').join(' '):'默认分支')+'</p><small>'+esc(describeRule(n,hero))+'</small></div></div>').join('')+'</div>',
   button('saveBook','下载行为书',false,'save')+button('bookOK','返回对局',true),'book',true)
  all('[data-owner]').forEach(n=>n.onclick=()=>showBook(n.dataset.owner,role))
  all('[data-job]').forEach(n=>n.onclick=()=>showBook(name,n.dataset.job))
  $('goNode').onclick=()=>modal.querySelector('.branch.run')?.scrollIntoView({block:'center',behavior:'smooth'})
  $('saveBook').onclick=()=>saveBook(b,name+'-LaneBench')
  $('bookOK').onclick=()=>modal.close()
  nodeDisplay(state)
}
$('strategy').onclick=()=>showBook()
$('liveNodes').onclick=e=>{const btn=e.target.closest('[data-actor]');if(btn)showBook(btn.dataset.actor)}
