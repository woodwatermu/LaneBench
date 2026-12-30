import {unitBadge} from './badges.js'
import {tideView} from './tide-view.js'
import {table,buildings,tideSpec,tech,unlockTime} from './arsenal.js'
import {obstacle,unavailable,skillInfo,prodChannel} from './tide.js'
import {W,H,location} from './coast.js'
import {clamp} from './core.js'
import {esc,icon,fmt,notice,$,all} from '../ui.js'
const id=(k,n)=>k+'T'+n,owners=['blue','red'],caption={blue:'蓝方',red:'红方'}
const phases=['开拓','研发','攻坚','决战']
const num=n=>Math.round(n).toLocaleString('en-US')
const orders={...tideSpec.channels.orders.actions}
const top=(k,name)=>`<div class="tFaction ${k}">
 <div class="crest">${icon('shield',22)}</div>
 <div class="tFunds"><b>${esc(name)}</b><div><span id="${id(k,'cash')}"></span><span id="${id(k,'power')}"></span></div></div>
 <div class="tBase"><span id="${id(k,'score')}"></span><div><i id="${id(k,'hp')}"></i></div></div></div>`
const tabs={construct:'基地',army:'步兵',armor:'车辆',navy:'舰艇',wing:'空军',research:'研发',skill:'支援'}
const helper={
 construct:'选择建筑后自动在预留地块施工。点击队列可取消并返还 80% 造价。',
 army:'工程师修复邻近友军，占领速度加倍。',
 armor:'采矿车自动采矿和回厂，其他战车按你的指令进攻。',
 navy:'船厂只在海岸生产。用护航指令让舰队跟随补给船。',
 wing:'弹药用尽自动返航补充。飞行基地失守后整备会变慢。',
 research:'每种科技限选一次。第 5、9、13 分钟各获得 1 个研发点。',
 skill:'支援使用独立冷却。风暴发生器在 10 分钟后解锁。'
}
export function mount(ctx){
 const {practice:manual,on,rec,audio}=ctx,el=$('fieldViewport'),view=tideView($('fieldCanvas'),{...rec,human:manual})
 $('fScore').innerHTML='<div class="tScore">'+top('blue',rec.players.blue)+'<div class="tPhase"><b id="tPhase"></b><small id="zoneScore"></small></div>'+top('red',rec.players.red)+'</div>'
 $('toolsRail').innerHTML=`<div class="railTitle row"><b>战术地图</b><button id="resetView" class="textBtn">${icon('target',14)}全景</button></div>
   <canvas id="miniMap" width="352" height="224" aria-label="点击小地图定位"></canvas>
   <div class="railButtons">${manual?'<button id="base">'+icon('shield',15)+' 回到基地</button>':'<button id="track">'+icon('eye',17)+' 跟随交火</button>'}<button id="minus" title="缩小">−</button><button id="plus" title="放大">＋</button></div>
   <div class="railLine"></div>
   <div class="railStatus">
    <div class="row"><b>${manual?'我的部队':'观察视角'}</b>${manual?'<button class="textBtn" id="armyAll">全选</button>':'<select aria-label="观战方" id="eyeSide"><option value="all">全场</option><option value="blue">蓝方</option><option value="red">红方</option></select>'}</div>
    <div id="forces"></div>
    <div id="zoneList"></div>
    <p id="condition"></p>
   </div>
   <div id="fNews"></div>`
 const strip=$('commandStrip')
 strip.innerHTML=manual?`<div class="tCommand"><div class="commandHead row"><b id="selection">全军</b><div class="actions">${Object.entries(orders).map(([k,name])=>'<button data-action="'+k+'">'+(k==='wait'?'驻守':name)+'</button>').join('')}</div></div>
  <div class="productionTabs">${Object.entries(tabs).map(([k,label])=>'<button data-tab="'+k+'">'+label+'</button>').join('')}</div>
  <div class="prodItems"></div>
  <div class="prodInfo"><span id="pHint"></span><strong id="rp"></strong></div><div id="queue"></div></div>`:
  '<div class="tDock"><span class="zoomHint">滚轮缩放 · 拖动平移 · 点选单位</span><div id="chosenUnit"></div><select id="inspect" aria-label="查看哪方行为树"><option value="blue">蓝方行为树</option><option value="red">红方行为树</option></select></div>'
 const map=$('miniMap'),selection=view.selected,keys=new Set()
 let state,allUnits=[],down,follow=false,tab='construct',last=0,prevQueue='',mobileMove=false,lastT=0
 const put=(id,value)=>{const n=$(id);if(n&&n.textContent!==value)n.textContent=value}
 const html=(id,value)=>{const n=$(id);if(n._old===value)return;n.innerHTML=value;n._old=value}
 function followOff(){
   follow=false;$('track')?.classList.remove('chosen')
 }
 function pickAll(){
   selection.clear();for(const u of allUnits)if(!buildings[u.kind]&&u.side==='blue'&&u.kind!=='miner')selection.add(u.id)
 }
 function production(k){
   tab=k
   all('[data-tab]').forEach(b=>b.classList.toggle('current',b.dataset.tab===tab))
   const box=document.querySelector('.prodItems')
   box.innerHTML=Object.entries(tideSpec.channels[k].actions).filter(([v])=>v!=='wait').map(([v,name])=>{
    const d=table[v]||skillInfo[v]||{}
    return '<button class="product" data-product="'+v+'">'+unitBadge(v)+'<strong>'+name+'</strong><span>'+(d.price!=null?'$'+d.price:'1 点')+(d.seconds?'　'+d.seconds+'s':'')+'</span><small></small></button>'
   }).join('')
   const hint=$('pHint');hint.textContent=helper[tab]
   for(const b of all('[data-product]')){
     const kind=b.dataset.product
     on(b,'pointerenter',()=>{
       view.placement=kind
       const def=table[kind]
       const msg=def?[def.name,def.hp+' 生命',def.power?(def.power>0?'+':'')+def.power+' 电力':'',def.damage?def.damage+' 伤害':'',def.range?def.range+' 射程':''].filter(Boolean).join(' · '):tech[kind]?.effect||helper[tab]
       hint.textContent=msg
     })
     on(b,'pointerleave',()=>{view.placement=null;hint.textContent=helper[tab]})
     on(b,'click',()=>{
       const reason=b.dataset.block
       if(reason){notice(reason);return}
       ctx.push(tab==='skill'?{skill:kind}:tab==='research'?{research:kind}:{build:kind})
       if(ctx.paused)notice('已下达指令，继续游戏后执行')
       audio.hit('tap')
     })
   }
   if(state)productionStatus(state.teams.blue,lastT)
 }
 function productionStatus(team,t){
   for(const b of all('[data-product]')){
     const k=b.dataset.product
     let msg=''
     if(tab==='skill')msg=unavailable(team,k,t)
     else if(tab==='research')msg=team.upgrades[k]?'已研究':!team.counts.lab?'需要联合研究所':team.power<0?'电力不足':!team.rp?'缺少研发点':''
     else msg=obstacle(team,k)
     if(msg==='尚未解锁')msg=fmt(unlockTime[k])+' 解锁'
     if(msg==='冷却中')msg='冷却 '+Math.ceil(team.cd[k]-t)+'s'
     if(b.dataset.block!==msg){b.dataset.block=msg;b.querySelector('small').textContent=msg||'可用';b.classList.toggle('available',!msg)}
   }
   put('rp','研发点 '+team.rp)
   const ids=Object.keys(team.queue)
   const str=ids.map(k=>k+team.queue[k].kind).join(',')
   if(str!==prevQueue){
     $('queue').innerHTML=ids.map(k=>'<button data-cancel="'+k+'" title="取消并返还 80%"><span>'+table[team.queue[k].kind].name+'</span><b></b> ×</button>').join('')
     for(const b of all('[data-cancel]'))b.onclick=()=>ctx.push({cancel:b.dataset.cancel})
     prevQueue=str
   }
   for(const b of all('[data-cancel]'))b.querySelector('b').textContent=Math.ceil(team.queue[b.dataset.cancel].remaining)+'s'
 }
 if(manual){
   production('construct')
   all('[data-tab]').forEach(b=>on(b,'click',()=>production(b.dataset.tab)))
   all('[data-action]').forEach(b=>on(b,'click',()=>{
     if(!selection.size)pickAll()
     ctx.push({ids:[...selection],order:b.dataset.action});audio.hit('tap')
     notice('已指挥 '+selection.size+' 支部队 · '+b.textContent)
   }))
   on('base','click',()=>{view.zoom(1.84/view.zoomLevel);view.center(location('blue','hq'))})
   on('armyAll','click',pickAll)
   $('floating').innerHTML='<div id="tHint" class="fieldHint">先点下方建筑开始生产 · A 全选 · 右键移动或进攻</div>'
 }else{
   on('track','click',()=>{follow=!follow;view.setFollow(follow);$('track').classList.toggle('chosen',follow)})
   on('eyeSide','change',()=>{view.team=$('eyeSide').value;if(view.team!=='all')$('inspect').value=view.team})
 }
 on('minus','click',()=>{view.zoom(.8);followOff()});on('plus','click',()=>{view.zoom(1.25);followOff()})
 on('resetView','click',()=>{view.setFollow(false);followOff()})
 on(map,'click',e=>{
   const r=map.getBoundingClientRect()
   if(view.zoomLevel<1.25)view.zoom(1.76)
   view.center({x:(e.clientX-r.left)*W/r.width,z:(e.clientY-r.top)*H/r.height})
   followOff()
 })
 const point=e=>{const r=el.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top}}
 on(el,'wheel',e=>{e.preventDefault();view.zoom(Math.exp(-clamp(e.deltaY,-120,120)*.0023),point(e));followOff()},{passive:false})
 on(el,'contextmenu',e=>e.preventDefault())
 on(el,'pointerdown',e=>{
   if(e.target.closest('button'))return
   el.setPointerCapture(e.pointerId)
   const p=point(e)
   down={...p,old:p,button:e.button,pan:!manual||e.button===1||e.altKey||e.pointerType==='touch'}
 })
 on(el,'pointermove',e=>{
   const p=point(e)
   view.cursor=view.pick(p.x,p.y)
   if(!down)return
   const moved=Math.hypot(p.x-down.x,p.y-down.y)>4
   if(moved||down.drag){
     down.drag=true
     if(down.pan){
       view.pan(down.old.x-p.x,down.old.y-p.y);followOff()
     }else if(!down.button){
       view.rect={x:Math.min(down.x,p.x),y:Math.min(down.y,p.y),w:Math.abs(down.x-p.x),h:Math.abs(down.y-p.y)}
     }
   }
   down.old=p
 })
 on(el,'pointerup',e=>{
   if(!down)return
   const p=point(e),unit=view.pick(p.x,p.y),here=view.unproject(p.x,p.y)
   if(view.rect)view.selectBox(view.rect)
   else if(!down.drag){
    if(manual&&(down.button===2||e.pointerType==='touch'&&selection.size&&(!unit||unit.side==='red'))){
     if(!selection.size)pickAll()
     const target=unit?.side==='red'?unit.id:null
     ctx.push({ids:[...selection],...here,target});audio.hit('tap')
    }else{
     if(!e.shiftKey)selection.clear()
     if(unit){
       if(manual&&buildings[unit.kind]&&unit.side==='blue'){
         production(({barracks:'army',refinery:'armor',factory:'armor',dock:'navy',hangar:'wing',lab:'research',radar:'skill'})[unit.kind]||'construct')
       }else if(!manual||unit.side==='blue')selection.add(unit.id)
     }
    }
   }
   down=null;view.rect=null
 })
 on(el,'pointercancel',()=>{down=null;view.rect=null})
 on(el,'pointerleave',()=>{view.cursor=null})
 on(window,'keydown',e=>{
   if(!ctx.reveal()||e.target.matches('input,textarea')||e.ctrlKey||e.metaKey)return
   if(e.code.startsWith('Arrow')){keys.add(e.code);e.preventDefault()}
   if(manual&&e.code==='KeyA')pickAll()
   if(e.code==='Escape')selection.clear()
 })
 on(window,'keyup',e=>keys.delete(e.code));on(window,'blur',()=>keys.clear())
 function renderStatus(a,t,events){
   for(const k of owners){
     const f=a.teams[k]
     put(id(k,'cash'),'$ '+num(f.cash))
     put(id(k,'power'),(f.power>=0?'ϟ +':'ϟ ')+f.power)
     $(id(k,'power')).classList.toggle('bad',f.power<0)
     put(id(k,'score'),num(f.score)+' 分')
     $(id(k,'hp')).style.width=f.hp/buildings.hq.hp*100+'%'
   }
   put('tPhase',phases[Math.min(3,Math.floor(t/300))]+'  ·  '+fmt(t))
   put('zoneScore','控制区  '+owners.map(k=>a.hubs.filter(h=>h.owner===k).length).join(' ∶ '))
   const list=manual?['blue']:owners
   html('forces','<div class="forceRow legend"><span>兵力</span><span>陆</span><span>海</span><span>空</span></div>'+list.map(k=>{
     const d=a.teams[k]
     return '<div class="forceRow '+k+'"><span>'+caption[k]+'</span><b>'+d.land+'</b><b>'+d.fleet+'</b><b>'+d.planes+'</b></div>'
   }).join(''))
   html('zoneList',a.hubs.map((zone,i)=>{
     const own=zone.owner
     return '<div><b>'+'ABC'[i]+'</b><span>'+view.w.hubs[i].name+'</span><small class="'+(own||'')+'">'+(own?caption[own]:Math.abs(zone.progress)>.01?'争夺中':'中立')+'</small></div>'
   }).join(''))
   const leader=owners.find(k=>a.teams[k].dom>0)
   put('condition',leader?caption[leader]+'全面控制 '+Math.floor(a.teams[leader].dom)+' / 75 秒':t<900?'决战倒计时 '+fmt(Math.ceil(900-t))+' · 争夺据点，护航补给船，为决战积累优势。':'摧毁指挥部或控制三区 75 秒获胜。超时按战区积分结算。')
   const describe=e=>e.type==='wreck'&&e.big?table[e.kind].name+'被摧毁':e.type==='routed'?'请求后备登陆':e.type==='return'?'指挥部重建':e.type==='escort'?'护航任务结束':e.type==='research'?tech[e.kind].name+'完成':e.type==='built'?table[e.kind].name+'建成':e.type==='capture'?'占领'+e.name:''
   const news=events.filter(e=>describe(e)&&(view.team==='all'||view.team===e.side||['routed','capture','escort'].includes(e.type))).slice(-2)
   html('fNews',news.map(e=>'<div><b class="'+e.side+'">'+(caption[e.side]||'')+'</b> '+describe(e)+'</div>').join(''))
   if(manual){
     if(t>10&&$('tHint'))$('tHint').remove()
     put('selection',selection.size?'已选 '+selection.size+' 队':'全军')
     productionStatus(a.teams.blue,t)
   }else{
     const u=view.inspect([...selection][0])
     put('chosenUnit',u?caption[u.side]+' · '+table[u.kind].name+' · '+u.hp+' HP'+(!buildings[u.kind]?' · '+(u.kind==='miner'?'采矿':orders[u.order]):''):'')
   }
 }
 return {
   get side(){return $('inspect')?.value||'blue'},
   log:(a,k)=>a.teams[k].log,
   help:'<p>滚轮缩放，方向键或拖动移动镜头。点击小地图定位，P 暂停。点击单位查看状态。</p>'+
   (manual?'<p>左键点选或框选，按 A 全选作战部队。右键向目的地移动或点击敌军进攻。手机先选部队再点空地。按住 Alt 拖动可平移。底部选择建筑或兵种下单，点击队列取消。采矿车自动工作，飞机自动返航。</p>':'<p>跟随交火会把镜头移到正在交战的区域。可切换阵营视野。下方逐条显示行为树命中的分支及对应条件。</p>')+
    '<p>每方的指挥部在前 15 分钟失守后可由后备舰队恢复，攻破一次得 1500 分。第 15 分钟起，摧毁总部或同时控制全部据点 75 秒获胜。20 分钟按战区积分结算。</p>',
   moveTo(mark){if(mark?.pos){view.zoom(1.72/view.zoomLevel);view.center(mark.pos);followOff()}},
   draw(a,b,u,t,events,dt){
     state=a;allUnits=a.units;lastT=t
     if(keys.size){view.pan((+keys.has('ArrowRight')-keys.has('ArrowLeft'))*dt*475,(+keys.has('ArrowDown')-keys.has('ArrowUp'))*dt*475);followOff()}
     view.draw(a,b,u,t,events,dt)
     const now=performance.now()
     if(!last||now-last>90){renderStatus(a,t,events);view.drawMini(map,a);last=now}
   },
   sound(events){
     const heard=new Set()
     for(const e of events){
       if(view.team!=='all'&&e.side!==view.team)continue
       const kind=e.type==='fire'?e.kind==='pulse'?'pulse':'shot':e.type==='wreck'||e.type==='support'&&e.kind==='storm'?'blast':e.type==='capture'||e.type==='research'?'ping':e.type==='built'?'metal':e.type==='order'?'tap':null
       if(kind&&!heard.has(kind)){heard.add(kind);audio.hit(kind,((e.x||44)-44)/50,(kind==='shot'?.28:.45)/Math.sqrt(ctx.speed))}
     }
   },
   dispose:()=>view.dispose()
 }
}
