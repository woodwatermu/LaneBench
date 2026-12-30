import {portrait} from './badges.js'
import {$,all,esc,fmt,icon} from '../ui.js'
import {clamp,dist,closest,delta,aimAt,palette,TAU} from './core.js'
import {guns,tools} from './weapons.js'
import {reserve} from './reserve.js'
import {wilderness} from './wilds.js'
import {gunView,gunAudio} from './gun-view.js'
import {gunInput,practiceHelp,radarMap,cssColor} from './gun-controls.js'
import {fill,text,line,circ} from './gfx.js'
import {lootName,canReach} from './loot.js'

const itemLabel=id=>guns[id]?.name||tools[id]?.name||'风暴'
const reason=e=>e.weapon==='storm'?'未能进圈':itemLabel(e.weapon)+(e.head?' · 头部命中':'')
const help='<p>独立空降，最后幸存者获胜。可从门口进屋，沿木楼梯上楼。窗户可透视，玻璃会挡住首发子弹。山坡和楼板能挡住视线与射击。安全区会收缩 6 次。蓝线表示当前边界，虚线是下一圈。圈外会持续扣除生命，后期的风暴更强。</p><p>黄色补给箱含稀有装备，红色信标指示新空投。每名选手可以持有两把枪、三份医疗包和一件投掷物。治疗耗时 2.4 秒，可恢复 55 点生命。</p>'
const manualText='<p>落地前可以点击雷达选落点，距离太远时无法转向。落地后按 E 搜集附近的物资，X 切换主副枪，Q 治疗，靠近窗户按 V 击碎玻璃。阵亡后可以继续观战。</p>'+practiceHelp
const spectator='<p>点击选手或按数字 1–9、0 切换第一人称。M 显示战术全景，V 打开多视角，点击分屏就能放大。自动跟随会在你当前观察的选手淘汰后切到淘汰者或幸存者。关闭后固定所选视角。</p><p>空格或 P 暂停，H 打开帮助。时间轴可定位到任意时刻，右侧席位和下方行为树会同步更新。</p>'
const number=n=>String(n).padStart(2,'0')
export function highlights(rec,events){
 const names=rec.players
 return events.filter(e=>e.type==='down'||e.type==='upstairs'||e.type==='glass'||e.type==='cache'||e.type==='zone'&&e.closing||e.type==='survivor'||e.type==='pickup'&&e.source==='air').map(e=>{
   switch(e.type){
     case 'glass':return {time:e.time,k:e.side,desc:'击碎'+(e.floor===2?'二':'一')+'楼玻璃'}
     case 'upstairs':return {time:e.time,k:e.side,desc:'登上二楼'}
     case 'zone':return {time:e.time,desc:'第 '+e.step+' 阶段 · 开始缩圈'}
     case 'cache':return {time:e.time,desc:'空投落地 · '+itemLabel(e.gun)}
     case 'pickup':return {time:e.time,k:e.side,desc:'拾取空投 · '+lootName(e.item)}
     case 'survivor':return {time:e.time,k:e.winner,desc:e.winner==='draw'?'并列第一':'最后幸存者'}
     default:return e.by==='storm'?{time:e.time,k:e.side,desc:'在风暴中出局'}:{time:e.time,k:e.by,desc:reason(e)+' · 淘汰 '+names[e.side]}
   }
 })
}
export function reportExtra(rec,events){
 const names=rec.players,keys=Object.keys(names)
 const out=events.filter(e=>e.type==='down')
 const rows=Object.entries(rec.tape.score).sort((a,b)=>a[1].place-b[1].place)
 const header=['名次','选手','淘汰','伤害','生存','拾取','换枪','治疗','进屋','登楼','破窗','高处淘汰','风暴伤害','命中率','移动 / 米','最后武器','淘汰者','接口耗时']
 const row=([k,p])=>{
   const i=keys.indexOf(k),e=out.find(v=>v.side===k)
   const by=e?.by==='storm'?'风暴':names[e?.by]||'幸存'
   return '<tr><td><b class="place'+p.place+'">#'+p.place+'</b></td><td style="color:'+palette[i]+'">'+number(i+1)+' · '+esc(names[k])+'</td>'+
   [p.kills,p.damage,fmt(p.survival),p.pickups,p.weaponChanges,p.heals,p.houses,p.upstairs,p.windows,p.highKills,p.storm,p.accuracy+'%',p.travel,itemLabel(p.gun),by,rec.stats?.[k]?.requests?rec.stats[k].ms+' ms':'—'].map(v=>'<td>'+esc(String(v))+'</td>').join('')+'</tr>'
 }
 return '<div class="fieldTable ranks"><table><thead><tr>'+header.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row).join('')+'</tbody></table></div>'
}
function roster(rec){
 return Object.entries(rec.players).map(([k,n],i)=>
   '<button data-seat="'+i+'" style="--tone:'+palette[i]+'"><b>'+number(i+1)+'</b>'+portrait(i)+'<div><strong>'+esc(n)+'</strong><div class="gauge"><i></i></div></div><small></small></button>'
 ).join('')
}
const modeLabel={pov:'第一人称',map:'战术全景',multi:'多视角'}
function strip(practice){
 return '<div class="viewStrip">'+Object.entries(modeLabel).map(([k,n],i)=>'<button data-camera="'+k+'">'+icon(['eye','map','grid'][i],15)+n+'</button>').join('')+
 '<label class="followPick"><input id="followWinner" type="checkbox" checked>自动跟随</label></div>'+
 (practice?'<div id="dropHelp">空降时点击雷达选择落点 · E 拾取 · X 切枪 · Q 治疗 · G 投掷 · R 换弹 · V 破窗</div>':'')
}
function band(){
 return '<div class="huntHead"><div class="watching"><span class="seatBadge"><span id="huntFace"></span><b id="huntSeat"></b></span><div><strong id="huntName"></strong><small id="huntGear"></small></div></div>'+
 '<div class="huntAlive"><small>存活人数</small><b id="huntAlive"></b></div>'+
 '<div class="huntStorm"><div><b id="huntTimer"></b><small id="huntPhase"></small></div><i id="stormIcon">'+icon('target',26)+'</i></div></div>'
}
function paint(info,rec,personal,pointer,wld){
 const {kit,g,p,actors,t,a,overview,project,events}=info
 if(info.boxes)return
 const {w,h}=kit,s=Math.max(.51,w/1030),W=w/s,H=h/s,mid=W/2,z=a.zone
 const name=rec.players[p.side],tone=palette[p.slot]
 g.save();g.scale(s,s)
 function pill(str,y,c='#ecf9ff',x=mid,size=15){
   g.font='650 '+size+'px -apple-system, PingFang SC,sans-serif'
   const width=Math.min(750,g.measureText(str).width+32)
   fill(g,x-width/2,y,width,size+16,7,'#1a0a32f0')
   text(g,str,x,y+size+7,c,size)
 }
 if(a.stage==='glide'){
   pill(personal?'点击雷达选择落点　·　'+a.clock.toFixed(1)+'s':'空降中　·　'+a.clock.toFixed(1)+'s',18,'#fff5bd')
   if(!overview)pill(number(p.slot+1)+'　'+name+'　/　高度 '+Math.round(p.y)+' m',H-71,tone,mid,18)
 }
 if(overview){
   const circle=(o,color,dotted)=>{
     const path=new Path2D()
     for(let j=0;j<120;j++){
       const u=j*TAU/120,x=o.x+o.r*Math.cos(u),z=o.z+o.r*Math.sin(u)
       const q=project(x,wld.terrain.at(x,z)+.32,z)
       if(j)path.lineTo(q.x/s,q.y/s)
       else path.moveTo(q.x/s,q.y/s)
     }
     path.closePath();g.save()
     if(dotted)g.setLineDash([6,6])
     else{
       g.strokeStyle='#cd30ff';g.lineWidth=6;g.stroke(path)
       const outside=new Path2D(path)
       outside.rect(0,0,W,H)
       g.fillStyle='#8117a354';g.fill(outside,'evenodd')
     }
     g.lineWidth=2.65;g.strokeStyle=color;g.stroke(path);g.restore()
   }
   circle(z,'#ffe9ff',false);circle(z.next,'#ffed9b',true)
   // Short ticks face the safe side even on a monochrome display.
   for(let j=0;z.r>4&&j<24;j++){
     const angle=j*TAU/24
     const edge=f=>{
       const x=z.x+Math.cos(angle)*f,y=z.z+Math.sin(angle)*f
       return project(x,wld.terrain.at(x,y)+.32,y)
     }
     const inner=edge(z.r-Math.min(2.15,z.r*.19)),outer=edge(z.r)
     g.beginPath();g.moveTo(inner.x/s,inner.y/s);g.lineTo(outer.x/s,outer.y/s)
     g.lineWidth=1.7;g.strokeStyle='#ffe7ff';g.stroke()
   }
   for(const u of a.items)if(u.kind==='air'){
     const q=project(u.x,u.y+.6,u.z)
     circ(g,q.x/s,q.y/s,5.4,'#ff5728','white')
   }
   if(a.stage!=='glide'){
     pill('实线  当前圈　　虚线  下一圈',H-48,'#e2f9ff',mid,13)

   }
 }else if(p.hp&&p.grounded){
   fill(g,22,17,226,54,9,'#1a0a32f2')
   text(g,number(p.slot+1)+'   '+name.slice(0,10),35,40,tone,16,'left')
   text(g,p.kills+' 次淘汰　'+p.damage+' 伤害',35,59,'#d5e6f8',12,'left')
   const location=p.floor?(p.floor===1?'一楼':'二楼'):'室外'
   fill(g,22,77,164,26,7,'#281442e8')
   text(g,location+'　·　海拔 '+p.y.toFixed(1)+' m',35,95,'#b9def6',13,'left')
   const n=dist(p,z),to=dist(p,z.next),unsafe=n>z.r
   const a1=delta(p.yaw,aimAt(p,z.next))
   if(to>z.next.r){
     const metres=Math.max(1,Math.ceil(to-z.next.r))
     const str='进圈  '+metres+' m'
     const c=unsafe?'#ffa9f6':'#a9efff'
     pill(str,17,c,mid+12)
     g.save();g.translate(mid-57,33);g.rotate(-a1)
     g.beginPath();g.moveTo(0,-11);g.lineTo(9,8);g.lineTo(0,3);g.lineTo(-9,8);g.closePath();g.fillStyle=c;g.fill();g.restore()
     if(unsafe)pill('风暴伤害  −'+z.damage+' / 秒',55,'#ffc16e')
   }else pill(z.closing?'安全区收缩中':'下一圈内',17,'#b3ff9a',mid,14)
   const nearby=personal&&closest(p,a.items,u=>canReach(wld,p,u))
   if(p.heal>t)pill('治疗中　'+(p.heal-t).toFixed(1)+'s',H-133,'#87f9ca')
   else if(nearby&&personal)pill('E　'+lootName(nearby),H-132,'#ffdd81')
   else{
     const pickup=events.findLast(e=>e.type==='pickup'&&e.side===p.side&&t-e.time<1.61)
     if(pickup)pill('拾取　'+lootName(pickup.item),H-132,'#ffdd81')
   }
   fill(g,24,H-113,200,26,6,'#2a1249ee')
   text(g,'医疗包 '+p.kits+'　/　副枪 '+(p.spare?guns[p.spare.gun].name:'无'),34,H-95,'#e7f5ff',13,'left')
   if(personal&&!pointer&&!matchMedia('(pointer:coarse)').matches)pill('点击锁定鼠标　·　Esc 释放',H-52,'#d8f3ff',mid,13)
 }
 if(!overview&&a.stage==='live'&&!p.hp){
   pill(name+' 已淘汰　·　第 '+p.place+' 名',H*.37,tone,mid,22)
 }
 if(a.stage==='result'){
   const winner=rec.players[a.winner]
   pill(winner?'最后幸存者　'+winner:'并列第一',H*.26,'#ffdf8a',mid,24)
 }
 if(!overview&&p.grounded){
   let y=20
   for(const e of events.filter(x=>x.type==='down'&&t-x.time<4).slice(-3)){
     const left=(rec.players[e.by]||'风暴').slice(0,8),right=rec.players[e.side].slice(0,8)
     const str=left+'  ›  '+right
     pill(str,y,'#f7e2c9',W-139,13);y+=32
   }
 }
 g.restore()
}
export function mount(ctx){
 const {on,rec,practice}=ctx,keys=Object.keys(rec.players)
 $('fScore').innerHTML=band()
 $('commandStrip').innerHTML=strip(practice)
 $('toolsRail').innerHTML='<div class="row"><b class="railTitle">安全区</b><small id="huntMargin"></small></div><canvas id="miniMap" width="400" height="400"></canvas>'+
 '<div class="huntRoster"><div class="row"><b>选手视角</b><small>淘汰数</small></div><div id="huntList">'+roster(rec)+'</div></div>'
 const seats=all('[data-seat]'),cams=all('[data-camera]'),follow=$('followWinner')
 const w=ctx.world||reserve(rec.map,rec.seed)
 const view=gunView($('fieldCanvas'),w,rec,wilderness)
 const radar=radarMap($('miniMap'),w),audio=gunAudio(ctx),mouse=practice?gunInput(ctx):null
 const params=new URLSearchParams(location.search),query=params.get('view')
 let slot=practice?0:Math.max(0,keys.indexOf(params.get('seat'))),mode=practice||!Object.hasOwn(modeLabel,query)?'pov':query
 let last=-1,latest=-1,lastStage='',lastSlot=-1,lastMode='',boxes=[],landing=null,manual=practice,info=null
 follow.checked=!params.has('seat')
 function choose(i,cam='pov'){
   if(manual&&practice)return
   slot=clamp(i,0,keys.length-1);mode=cam;last=-1
 }
 seats.forEach((b,i)=>on(b,'click',()=>choose(i)))
 cams.forEach(b=>on(b,'click',()=>choose(slot,b.dataset.camera)))
 on(window,'keydown',e=>{
   if(e.repeat||!ctx.reveal()||e.ctrlKey||e.metaKey||practice&&manual)return
   if(e.code==='KeyM')choose(slot,mode==='map'?'pov':'map')
   if(e.code==='KeyV')choose(slot,mode==='multi'?'pov':'multi')
   if(e.code.startsWith('Digit')){
     const n=(Number(e.code[5])||10)-1
     if(n<keys.length)choose(n)
   }
 })
 const pointer=(el,e)=>{
   const b=el.getBoundingClientRect()
   return {x:(e.clientX-b.left)/b.width,z:(e.clientY-b.top)/b.height}
 }
 on('miniMap','click',e=>{
   const v=pointer($('miniMap'),e)
   if(!info)return
   if(practice&&manual&&info.a.stage==='glide'){
     landing={x:v.x*w.w,z:v.z*w.h};return
   }
   const person=closest({x:v.x*w.w,z:v.z*w.h},info.actors,q=>q.hp>0)
   if(person)choose(person.slot)
 })
 on('fieldCanvas','click',e=>{
   if(mode!=='multi'||!info)return
   const v=pointer($('fieldCanvas'),e),x=v.x*info.kit.w,y=v.z*info.kit.h
   const n=boxes.findIndex(b=>x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h)
   if(n>=0)choose(n)
 })
 function sidebar(info){
   const {p,a,actors}=info,control=practice&&manual
   $('huntName').textContent=rec.players[p.side]
   if($('huntSeat').textContent!==number(p.slot+1)){
     $('huntSeat').textContent=number(p.slot+1);$('huntSeat').style.color=palette[p.slot]
     $('huntFace').innerHTML=portrait(p.slot)
   }
   $('huntGear').textContent=p.hp?guns[p.gun].name+'　·　'+p.kills+' 次淘汰':'已出局　·　第 '+p.place+' 名'
   $('huntAlive').textContent=number(a.alive)+' / '+number(keys.length)
   $('huntTimer').textContent=fmt(Math.ceil(a.clock))
   $('huntPhase').textContent=a.stage==='glide'?'空降倒计时':a.stage==='result'?'对局结束':'第 '+a.zone.step+' 圈 · '+(a.zone.closing?'收缩中':'等待')
   const n=Math.round(a.zone.r-dist(p,a.zone))
   $('huntMargin').textContent=a.stage==='glide'?(control?'点击选落点':'空降中'):n>=0?'圈内 '+n+' m':'圈外 '+(-n)+' m'
   $('huntMargin').classList.toggle('hazard',n<0)
   for(const [i,b]of seats.entries()){
     const player=actors[i]
     b.disabled=!!control
     b.classList.toggle('chosen',slot===i);b.classList.toggle('dead',!player.hp)
     b.querySelector('small').textContent=player.hp?player.kills:'#'+player.place
     b.querySelector('i').style.width=(control&&i?player.hp?100:0:player.hp)+'%'
   }
   for(const b of cams){b.disabled=!!control;b.classList.toggle('chosen',mode===b.dataset.camera)}
   follow.disabled=!!control
   $('fieldCanvas').style.cursor=mode==='multi'?'pointer':control?'crosshair':'default'
   radar(info,control)
   if(a.stage==='glide'){
     const m=$('miniMap'),c=m.getContext('2d'),x=p.landing.x*m.width/w.w,y=p.landing.z*m.height/w.h
     c.lineWidth=4;circ(c,x,y,10,null,'#fcdb75')
     line(c,p.x*m.width/w.w,p.z*m.height/w.h,x,y,'#fcdb75',2.35)
   }
 }
 return {
   get side(){return keys[slot]},
   log:(a,k)=>a.actors[keys.indexOf(k)]?.log,
   moveTo(m){
     if(!m)return
     if(keys.includes(m.k))choose(keys.indexOf(m.k))
     else choose(slot,'map')
   },
   input(s){
     if(s.stage()==='glide'){
       if(!landing)return null
       const u=landing;landing=null
       return {landing:u}
     }
     if(s.stage()==='live'&&s.actors[0].hp)return mouse.input(s)
     return null
   },
   draw(a,b,f,t,events){
     manual=practice&&a.actors[0].hp>0
     if(practice)mouse.setActive(manual&&a.stage==='live')
     const q=a.actors[slot]
     if(!manual&&mode!=='multi'&&follow.checked&&!q.hp&&t-q.down>1.4){
       const agent=events.findLast(e=>e.type==='down'&&e.side===q.side)?.by
       const next=a.actors.find(p=>p.side===agent&&p.hp)||a.actors.find(p=>p.hp)
       if(next)slot=next.slot
     }
     const change=lastStage!==a.stage||lastMode!==mode||lastSlot!==slot||last<0
     if(!change&&t===latest&&!practice&&view.kit.unchangedSize())return
     info=view.draw(a,b,f,t,events,slot,mode);boxes=info.boxes||[]
     latest=t;paint(info,rec,manual,mouse?.locked,w)
     if(Math.abs(last-t)>.091||change){
       sidebar(info);last=t;lastStage=a.stage;lastMode=mode;lastSlot=slot
     }
   },
   sound:(e,a)=>audio(e,a,slot),
   help:help+(practice?manualText:spectator),
   dispose(){view.dispose()}
 }
}
