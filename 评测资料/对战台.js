'use strict'
;(()=>{
const {data,group,usage,books,HEROES,ITEMS,MAPS,GUNS}=window.ARENA
const L='LaneBench',A='ArcBench',games=[L,A],names=['Codex','Gemini Neon'],actors=['codex','neon']
const role={...MAPS,...Object.fromEntries(Object.entries(HEROES).map(([k,v])=>[k,v.role]))}
const title={[L]:'中路镜像对决',[A]:'浮空炮手'},setLabel={matches:'正式赛',holdout:'扩测'}
const $=id=>document.getElementById(id),all=q=>Array.from(document.querySelectorAll(q))
// The offline archive and the served lobby use the same original game art.
const covers=location.protocol==='file:'?'Platform/web/':'./'
for(const image of all('[data-cover]')){
 const fallback=image.src
 image.addEventListener('error',()=>{image.src=fallback},{once:true})
 image.src=covers+image.dataset.cover+'.webp'
}
if(location.protocol!=='file:')$('lobby').href='./'
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const icon=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>'
const anchor=(url,label,style='link')=>'<a href="'+esc(url)+'" class="'+style+'" target="_blank" rel="noopener">'+label+'</a>'
const color=name=>name===names[0]?'co':'ne'
const short=name=>name===names[0]?'Codex':'Neon'
const clock=t=>String(Math.floor(t/60)).padStart(2,'0')+':'+String(Math.floor(t%60)).padStart(2,'0')
const pct=(v,n)=>+(100*v/n).toFixed(1)+'%'
const min=(a,b)=>Math.min(a,b),clamp=(n,v,m)=>Math.max(v,min(m,n))
const num=n=>n.toLocaleString('zh-CN')
const pick=(key,value)=>all('[data-'+key+']').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset[key]===value)))
const rowsPerPage=8
let current=L,set='matches',page=0,cleanup=()=>{}
function dialog(name,content){
 cleanup();cleanup=()=>{}
 $('backToReview')?.remove()
 $('popTitle').textContent=name
 $('body').innerHTML=content
 if(!$('pop').open)$('pop').showModal()
 $('pop').scrollTop=0
}
$('close').onclick=()=>$('pop').close()
$('pop').onclose=()=>{cleanup();cleanup=()=>{}}
$('pop').onclick=e=>{
 if(e.target!==$('pop'))return
 const b=$('pop').getBoundingClientRect()
 if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)$('pop').close()
}
$('help').onclick=()=>dialog('启动与复盘',
 '<h3>第一次打开</h3><p>在此页面所在文件夹双击「启动对战台.command」，保持终端窗口开启，随后点「进入中路」或「进入炮战」。需要 Node.js 20 或以上版本。也可在此目录运行 <code>node start.mjs</code>。</p>'+
 '<h3>看一场对局</h3><p>比分、逐局曲线和行为书可离线查看。本机视频包还提供分章录像。进入游戏和跳到某一秒的互动回放需要本机服务。中路使用 4180 端口，炮战使用 4181 端口。</p>'+
 '<h3>自己上场</h3><p>把一方改成手动。中路用 WASD 移动，鼠标瞄准，Q、E、R 释放技能，空格普攻，F 补刀，P 购买装备。炮战按 T 选落点，点击发光平台瞬移。Esc 撤回，拖动瞄准，1 至 4 选武器，F 开盾，空格射击。</p>'+
 '<h3>这次在比较什么</h3><p>Codex 子智能体和 Antigravity 中的 Gemini Neon High 分别为两种游戏编写行为书。正式赛使用独立进程，扩测在本机重新执行相同行为书。对局和复盘不需要在线模型。蓝红换边时图表照旧用浅蓝表示 Codex，用粉色表示 Neon。</p>'+
 '<div class="row bmt">'+anchor('LaneBench/README.md','中路说明 '+icon('go'))+anchor('ArcBench/README.md','炮战说明 '+icon('go'))+anchor('评测资料/评测报告.html','评测报告 '+icon('go'))+'</div>')
function boards(){
 pick('set',set);$('phase').value=set
 $('cards').innerHTML=games.map(g=>{
  const d=group[g][set],v=d.all,c=v.win.Codex,n=v.win[names[1]],lane=g===L
  return '<article class="board"><div class="row"><h3>'+title[g]+'</h3><small class="right">'+v.n+' 局 · '+(lane?'蓝方胜 ':'先手胜 ')+pct(v.blue,v.n)+'</small></div>'+
  '<div class="fig"><span class="co">Codex <b>'+c+'</b></span><small>胜场</small><span class="ne"><b>'+n+'</b> Neon</span></div>'+
  '<div class="track" aria-hidden="true"><div class="cobar" style="width:'+(100*c/v.n)+'%"></div><div class="nebar"></div></div>'+
  '<div class="groups">'+Object.keys(d).filter(k=>k!=='all').map(k=>'<button class="group" data-pick="'+g+'" data-shape="'+k+'" title="筛选'+role[k]+'对局"><span>'+role[k]+'</span><b><em class="co" style="font-style:normal">'+d[k].win.Codex+'</em> ∶ <em class="ne" style="font-style:normal">'+d[k].win[names[1]]+'</em></b></button>').join('')+'</div>'+
  '<div class="pair"><b>换边 '+(v.n/2)+' 组</b><span class="right co">Codex 全胜 '+v.pair[2]+'</span><span>各赢一局 '+v.pair[1]+'</span><span class="ne">Neon 全胜 '+v.pair[0]+'</span></div></article>'
 }).join('')
 const summary=group[A][set].all
 const flights=summary.codex.flights+summary.neon.flights
 $('caution').textContent=(set==='matches'?'正式赛用独立双端控制器。':'扩测沿用相同行为书，更换种子。')+'炮战先手赢了 '+summary.blue+' / '+summary.n+' 局，共飞行 '+num(flights)+' 次。点击职业或地图可筛选下方记录。'
 all('[data-pick]').forEach(b=>b.onclick=()=>{switchGame(b.dataset.pick,b.dataset.shape);$('records').scrollIntoView()})
}
function switchGame(g,k=''){
 current=g;page=0;pick('game',g)
 $('seed').value='';$('victor').value=''
 $('csv').href='评测资料/'+(g===L?'中路':'炮战')+'逐局成绩.csv'
 $('shape').innerHTML='<option value="">'+(g===L?'全部职业':'全部地图')+'</option>'+Object.keys(group[g][set]).filter(x=>x!=='all').map(x=>'<option value="'+x+'">'+role[x]+'</option>').join('')
 $('shape').value=k
 list()
}
function switchSet(k){
 set=k;page=0;boards()
 $('seed').value=''
 list()
}
function fmt(g,r,owner){
 const e=r[owner]
 if(g===L)return e.cs+' 刀 <span class="muted">· '+e.kills+' 杀</span>'
 return e.hp+' 生命 <span class="muted">· '+e.fired+' 发</span>'
}
function list(){
 const map=$('shape').value,victor=$('victor').value,seed=$('seed').value.trim(),lane=current===L
 all('[data-pick]').forEach(b=>b.classList.toggle('active',b.dataset.pick===current&&b.dataset.shape===map))
 const rows=data[current][set].filter(r=>(!map||r.shape===map)&&(!victor||r.winner===victor)&&(!seed||String(r.seed).includes(seed)))
 const pages=Math.max(1,Math.ceil(rows.length/rowsPerPage))
 page=clamp(page,0,pages-1)
 $('counter').textContent=(page+1)+' / '+pages
 $('prev').disabled=page===0;$('nextPage').disabled=page===pages-1
 $('n').textContent='共 '+rows.length+' 局'
 $('head').innerHTML='<tr><th>'+(lane?'职业':'地图')+' · 种子</th><th>'+(lane?'蓝方':'先手')+'</th><th>Codex</th><th>Gemini Neon</th><th>胜者与胜因</th><th>'+(lane?'时长':'回合')+'</th><th>查看</th></tr>'
 $('rows').innerHTML=rows.slice(page*rowsPerPage,(page+1)*rowsPerPage).map(r=>{
  const who=r.swapped?'Neon':'Codex'
  return '<tr><td>'+role[r.shape]+'　<span class="muted">'+r.seed+' '+(r.swapped?'B':'A')+'</span></td><td>'+who+'</td>'+
    '<td>'+fmt(current,r,'codex')+'</td><td>'+fmt(current,r,'neon')+'</td><td><b class="'+color(r.winner)+'">'+short(r.winner)+'</b> <span class="muted">· '+r.reason+'</span></td>'+
    '<td>'+(lane?clock(r.duration):r.duration)+'</td><td><button data-detail="'+r.ref+'">'+icon('graph')+'复盘</button>'+anchor(r.url,icon('play')+'回放','')+'</td></tr>'
 }).join('')||'<tr><td colspan="7" style="text-align:center;padding:30px">没有匹配的对局。<button id="clearFilter">清空筛选</button></td></tr>'
 if($('clearFilter'))$('clearFilter').onclick=()=>switchGame(current)
 all('[data-detail]').forEach(b=>b.onclick=()=>inspect(current,set,data[current][set][+b.dataset.detail]))
}
all('[data-set]').forEach(b=>b.onclick=()=>switchSet(b.dataset.set))
all('[data-game]').forEach(b=>b.onclick=()=>switchGame(b.dataset.game))
$('phase').onchange=()=>switchSet($('phase').value)
for(const k of ['victor','seed','shape'])$(k).oninput=()=>{page=0;list()}
$('prev').onclick=()=>{page--;list()}
$('nextPage').onclick=()=>{page++;list()}
const chosen=[
 [L,'matches','mage-223-A',41,'法师 · 两次击杀','47.42 秒首次击杀。第 229.16 秒，Codex 补刀落后一刀，率先达成两次击杀。'],
 [L,'holdout','ranger-1011-B',367,'射手 · 只差一刀','蓝方 Neon 以 100 比 99 取胜。看最后一波兵线的选择。'],
 [L,'matches','warrior-11-A',7.5,'战士 · 近身换血','从第一波兵交汇看两位剑士的护盾和补刀优先级。'],
 [A,'matches','harbor-421-B',7,'流云港 · 反身超载','第 7 发，Neon 绕到对手身后，拿到补给并用超载炮击落对手。'],
 [A,'matches','ridge-421-B',3,'风车岭 · 高低反转','九发炮击导致四次换层跌落。第 3 发，Neon 飞上高台绕后。'],
 [A,'matches','rift-547-A',9,'断桥湾 · 只剩 102 生命','第 9 发，Codex 绕后用地裂弹击落对手。最后一发让对手坠入深渊。']
]
$('showcase').onclick=()=>{
 dialog('精彩局',chosen.map(([g,k,file,x,h,desc],i)=>'<button class="showcase" data-example="'+i+'"><span>'+(g===L?'中路':'炮战')+' · '+setLabel[k]+'</span><span>'+h+'<small>'+desc+'</small></span>'+icon('next')+'</button>').join(''))
 all('[data-example]').forEach(b=>b.onclick=()=>{
  const [g,k,f,x]=chosen[b.dataset.example]
  inspect(g,k,data[g][k].find(r=>r.file===f+'.json'),x,true)
 })
}


function nearest(series,t){
 let best=0,err=Infinity
 for(let i=0;i<series.length;i++){
  const d=Math.abs(series[i][0]-t)
  if(d<err){err=d;best=i}
 }
 return best
}
function inspect(g,k,row,target,feature=false){
 const lane=g===L,points=window.TIMES[g][k][row.ref],last=points.length-1
 const from=target??(lane?Math.min(60,row.duration-6):1)
 let index=nearest(points,from)
 const id=role[row.shape]+' · '+setLabel[k]+' '+row.seed+' '+(row.swapped?'B':'A')
 const metricNames=lane?['补刀','总经济','生命 %']:['剩余生命']
 let metric=lane&&row.reason==='击杀'?2:0
 const seekLabel=t=>lane?clock(t)+(Math.round(t*100)%100?'.'+String(Math.round(t*100)%100).padStart(2,'0'):''):'第 '+t+' 发'
 const timeline=lane?'每秒及补刀、施法、击杀时记录。点击技能查看当时的分支。':'图上每个点代表该发结算后的生命。回放从选中回合的开头播放。'
 const jumps=lane?points.map((p,i)=>i&&p[9]+p[10]!==points[i-1][9]+points[i-1][10]?i:-1).filter(i=>i>=0):points.flatMap((p,i)=>p[16]>=0?[i]:[])
 const finalText=actors.map(x=>lane?row[x].cs+' 刀 / '+row[x].kills+' 杀':row[x].hp+' 生命')
 const pair=data[g][k].find(r=>r.seed===row.seed&&r.shape===row.shape&&r.swapped!==row.swapped)
 dialog(id,
 '<div class="row infoRow"><b class="'+color(row.winner)+'">'+esc(row.winner)+' 获胜</b><span class="muted">'+row.reason+' · '+(lane?clock(row.duration):row.duration+' 个回合')+'</span><span class="muted right">'+(row.swapped?'Neon':'Codex')+(lane?' 执蓝':' 先手')+'</span></div>'+
 '<div class="chart"><div class="row"><div class="switch">'+metricNames.map((m,i)=>'<button data-metric="'+i+'">'+m+'</button>').join('')+'</div><div class="metric"><span class="co">Codex</span><span class="ne">Neon</span></div></div>'+
 '<canvas id="chart" aria-label="比赛走势，拖动或用下方滑块查看数值"></canvas>'+
 '<input id="pos" type="range" aria-label="复盘位置" min="0" max="'+(lane?row.duration:last)+'" value="'+(lane?points[index][0]:index)+'" step="'+(lane?0.02:1)+'">'+
 '<div class="row legend"><span class="tiny">'+(lane?'00:00':'第 1 发')+'</span><div id="points" class="right"><button class="ghost" id="backT" aria-label="上一时点">'+icon('next')+'</button><b id="spot"></b><button class="ghost" id="nextT" aria-label="下一时点">'+icon('next')+'</button></div><span class="tiny right">'+seekLabel(row.duration)+'</span></div></div>'+
 '<div class="row infoRow" id="markers">'+jumps.map((j,i)=>'<button class="choice" data-jump="'+j+'">'+(lane?'击杀 '+(i+1):points[j][21]?'绕后':'飞行')+' · '+seekLabel(points[j][0])+'</button>').join('')+'<button class="choice" data-jump="'+(lane?nearest(points,row.duration-10):last)+'">'+(lane?'最后 10 秒':'最后一发')+'</button></div>'+
 '<div class="branches twocol" id="snapshot" aria-live="polite"></div><div id="action"></div>'+
 '<p class="hint">'+timeline+'</p><div class="row bmt"><a class="primary" id="launch" target="_blank" rel="noopener">'+icon('play')+'从这里回放</a>'+
 '<button id="reverse" class="watch">看换边局</button>'+anchor(row.url,'完整回放 '+icon('go'),'sub')+(feature?'<button class="sub right" id="more">精彩局</button>':'')+'</div>'+
 '<details class="dataNote"><summary>终局数据与原始记录'+icon('next')+'</summary>'+
 actors.map((a,i)=>'<p><b class="'+color(names[i])+'">'+names[i]+'</b>　'+finalText[i]+' · '+(lane?num(row[a].gold)+' 金币 · '+num(row[a].damage)+' 对敌伤害<br>'+row.build[i].map(esc).join(' → '):row[a].fired+' 发 · '+row[a].hits+' 发命中 · '+row[a].guard+' 次开盾 · '+row[a].drill+' 发地裂弹 · 飞行 '+row[a].flights+' 次 · 补给 '+row[a].pickups+' 次')+'</p>').join('')+
 '<a class="link" href="'+g+'/public/'+k+'/'+row.file+'" download>'+icon('down')+'原始动作 JSON</a></details>')
 const canvas=$('chart'),ctx=canvas.getContext('2d')
 const edge=39,endGap=12
 function draw(){
  const w=canvas.clientWidth,h=canvas.clientHeight,dpr=min(2,window.devicePixelRatio||1)
  if(w<50||h<20)return
  canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.scale(dpr,dpr)
  const start=points[0][0],len=Math.max(.001,points[last][0]-start),offset=1+metric*2
  const mx=Math.max(...points.map(p=>Math.max(p[offset],p[offset+1])))
  const top=lane?(metric===1?Math.ceil(mx/1000)*1000:metric===0?Math.ceil(mx/10)*10:100):1000
  const x=t=>edge+(w-edge-endGap)*(t-start)/len,y=a=>h-14-(h-35)*a/Math.max(1,top)
  const line=(x,y,x2,y2,c,width=1)=>{ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.lineWidth=width;ctx.strokeStyle=c;ctx.stroke()}
  function dot(x,y,r,c){ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=c;ctx.fill()}
  ctx.font='11px system-ui';ctx.textAlign='right';ctx.textBaseline='middle'
  for(const v of [0,top/2,top]){
   line(edge,y(v),w-endGap,y(v),'#233347')
   ctx.fillStyle='#91a4bc';ctx.fillText(String(v),edge-6,y(v))
  }
  for(const j of jumps){
   const a=x(points[j][0])
   ctx.setLineDash([3,4]);line(a,15,a,h-13,'#b78a49ac');ctx.setLineDash([]);dot(a,10,2.8,'#efc474')
  }
  for(const [i,c] of ['#77c8ff','#f898ab'].entries()){
   const z=offset+i
   ctx.strokeStyle=c;ctx.lineWidth=i?1.9:2.35;ctx.lineJoin='round'
   ctx.beginPath()
   for(const [j,p] of points.entries()){
    if(!j)ctx.moveTo(x(p[0]),y(p[z]))
    else{
      if(lane&&metric!==2)ctx.lineTo(x(p[0]),y(points[j-1][z]))
      ctx.lineTo(x(p[0]),y(p[z]))
    }
   }
   if(i===1)ctx.setLineDash([6,3])
   ctx.stroke();ctx.setLineDash([])
   if(!lane)for(const p of points)dot(x(p[0]),y(p[z]),3.6,c)
  }
  const p=points[index],a=x(p[0])
  line(a,12,a,h-11,'#f7dc9bd0',1.25)
  for(const [i,c] of ['#77c8ff','#f898ab'].entries()){
   const z=offset+i,v=y(p[z])
   dot(a,v,i?5:6,'#0f1825');dot(a,v,i?3.4:4.6,c)
  }
 }
 function update(j,castEnd=j,selected=-1){
  index=clamp(j,0,last);$('pos').value=lane?points[index][0]:index
  $('backT').disabled=index===0;$('nextT').disabled=index===last
  const p=points[index]
  $('spot').textContent=seekLabel(p[0])
  $('pos').setAttribute('aria-valuetext',seekLabel(p[0]))
  const preRoll=lane&&(index===last||jumps.includes(index))&&p[0]>=3
  $('launch').href=row.url+(lane?'&from='+(preRoll?+(p[0]-3).toFixed(2):p[0]):'&turn='+p[0])
  $('launch').innerHTML=icon('play')+(preRoll?'回看前 3 秒':'从这里回放')
  all('[data-jump]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.jump===index)))
  pick('metric',String(metric))
  $('snapshot').innerHTML=actors.map((a,i)=>{
   const n=lane?p[7+i]:p[3]===i?p[4]:-1
   const book=books[g][a],rule=lane?book.roles[row.shape].rules[n]:book.rules[n]
   const side=row.swapped===!!i?'蓝方':'红方'
   const value=lane?[p[1+i]+' 刀',num(p[3+i])+' 金币',p[5+i]+'%'][metric]:p[1+i]+' 生命'
   const money=lane?['经济 '+num(p[3+i]),'补刀 '+p[1+i],'补刀 '+p[1+i]+' · 经济 '+num(p[3+i])][metric]:''
   const label=lane?'等级 '+p[11+i]+' · '+p[9+i]+' 杀 · '+money+(metric!==2?' · 生命 '+p[5+i]+'%':''):p[3]===i?'本轮开火 · '+(p[8]?'已开盾':'未开盾'):'本轮承伤 '+p[11]+' · 吸收 '+p[14]
   return '<div class="item"><strong class="'+color(names[i])+'">'+names[i]+'</strong><div class="num">'+value+'<small>'+side+'</small></div><p>'+label+'</p>'+
    (rule?'<button class="entry" data-branch="'+i+'" data-index="'+n+'">#'+(n+1)+'　'+esc(rule.label)+icon('next')+'</button>':lane?'<span class="tiny">'+(p[0]?'回城或等待复活':'开局待行动')+'</span>':'')+'</div>'
  }).join('')
  all('[data-branch]').forEach(b=>b.onclick=()=>{
   const who=+b.dataset.branch
   const facts={values:p[lane?15+who:15],time:lane?seekLabel(Math.floor((Math.round(p[0]*50)-1)/10)/5):seekLabel(p[0]),at:seekLabel(p[0])}
   manual(g,actors[who],lane?row.shape:null,+b.dataset.index,()=>inspect(g,k,row,p[0],feature),facts)
  })
  if(lane){
   const buttons=[]
   for(let z=castEnd;z>=0&&points[castEnd][0]-points[z][0]<=3.001;z--){
    const q=points[z]
    for(const idx of [1,0]){
     const skill=q[13+idx]
     if(!skill)continue
     const label=short(names[idx])+' '+skill.toUpperCase()+' '+HEROES[row.shape][skill].name
     buttons.unshift('<button type="button" data-cast="'+z+'" data-caster="'+idx+'" class="'+color(names[idx])+'" aria-pressed="'+(z===index&&(selected<0||selected===idx))+'"><time>'+seekLabel(q[0])+'</time>'+label+'</button>')
    }
   }
   $('action').innerHTML=buttons.length?'<div class="casts"><span class="tiny">'+(castEnd===index?'最近 3 秒':'施法记录')+'</span>'+buttons.join('')+'</div>':''
   all('[data-cast]').forEach(b=>b.onclick=()=>update(+b.dataset.cast,castEnd,+b.dataset.caster))
   if(selected>=0)all('#snapshot .item')[selected]?.classList.add('selectedCast')
  }else{
   const wind=p[12]>0?'向右 '+p[12]:p[12]<0?'向左 '+Math.abs(p[12]):'无风'
   const move=p[16]>=0?(p[21]?'绕后飞行':'飞行')+'至'+['下层','中层','高台'][p[16]]+' x='+p[17]:p[9]>0?'前进 '+p[9]:p[9]<0?'后撤 '+(-p[9]):'原地'
   const info=[p[18]?'补给 +18 能量'+(p[22]?' / +'+p[22]+' 生命':''):'',p[19]?'破顶 '+p[19]+' 像素':'',p[20]?'击落至下层':''].filter(Boolean)
   $('action').innerHTML='<div class="disclosure"><b>'+short(names[p[3]])+'　'+GUNS[p[5]].name+' · '+p[6]+'° · '+p[7]+' 力</b><p>'+[move,...info].join(' · ')+' · 风力'+wind+' · 造成 '+p[11]+' 伤害 · 自损 '+p[13]+' · 对方脚下岩层减少 '+Math.round(p[10])+' 像素</p></div>'
  }
  draw()
 }
 $('reverse').onclick=()=>inspect(g,k,pair,points[index][0],feature)
 if($('more'))$('more').onclick=$('showcase').onclick
 all('[data-metric]').forEach(b=>b.onclick=()=>{metric=+b.dataset.metric;update(index)})
 $('pos').oninput=()=>update(lane?nearest(points,+$('pos').value):+$('pos').value)
 $('pos').onkeydown=e=>{
  if(!lane)return
  if(['ArrowLeft','ArrowDown','ArrowUp','ArrowRight'].includes(e.key)){
   e.preventDefault();update(index+(['ArrowLeft','ArrowDown'].includes(e.key)?-1:1))
  }
 }
 $('backT').onclick=()=>update(index-1)
 $('nextT').onclick=()=>update(index+1)
 all('[data-jump]').forEach(b=>b.onclick=()=>update(+b.dataset.jump))
 let drag=false
 function locate(e){
  const rect=canvas.getBoundingClientRect()
  const f=clamp((e.clientX-rect.left-edge)/(rect.width-edge-endGap),0,1)
  update(nearest(points,points[0][0]+f*(points[last][0]-points[0][0])))
 }
 canvas.onpointerdown=e=>{drag=true;canvas.setPointerCapture(e.pointerId);locate(e)}
 canvas.onpointermove=e=>{if(drag)locate(e)}
 canvas.onpointerup=canvas.onpointercancel=()=>drag=false
 const ro=new ResizeObserver(draw);ro.observe(canvas)
 cleanup=()=>ro.disconnect()
 update(index)
}


const terms={canFly:'飞行就绪',enemyCanFly:'对方飞行就绪',deck:'当前层',enemyDeck:'对方所在层',cover:'上方掩体厚度',enemyCover:'对方上方掩体厚度',loot:'剩余补给数',exposed:'下方悬空',turn:'回合',enemyHp:'对方生命',hp:'生命',enemyEnergy:'对方能量',energy:'能量',distance:'水平距离',height:'相对高度',wind:'顺风力',rock:'脚下岩厚',enemyRock:'对方岩厚',lead:'生命差',enemy:'对手存活',home:'位于泉水',enemyHome:'对手在泉水',atTower:'在己方塔下',q:'Q 可用',e:'E 可用',r:'R 可用',aa:'普攻就绪',lowAmmo:'能量不足 30',lethal:'估计能击杀',threatened:'可能被击杀',dodging:'需躲技能',rooted:'被定身',enemyRoot:'敌人被定身',enemyShield:'敌方有盾',shield:'我方有盾',aggro:'正引塔火',minions:'有敌兵',last:'普攻可补刀',canFarm:'射程内有敌兵',qLast:'Q 可补刀',siege:'目标为弩车',tower:'敌塔存活',diveRisk:'有越塔风险',locked:'被塔锁定',tanked:'有兵扛塔',canTower:'可攻击塔',behind:'经济或等级落后',ahead:'经济或等级领先',life:'含盾生命值',enemyLife:'敌方含盾生命值',shieldHP:'己方护盾',d:'双方距离',reach:'普攻距离',ad:'物攻',ap:'法强',speed:'移速',level:'等级',enemyLevel:'敌方等级',cd:'普攻冷却',qCD:'Q 冷却',eCD:'E 冷却',rCD:'R 冷却',enemyQ:'敌方 Q 冷却',enemyE:'敌方 E 冷却',enemyR:'敌方 R 冷却',enemyAA:'敌方普攻冷却',enemyRespawn:'敌复活倒计时',enemyRootSec:'敌定身剩余',x:'纵向坐标',z:'横向坐标',ex:'敌方纵向坐标',ez:'敌方横向坐标',towerDist:'距敌塔',farmDist:'距补刀目标',farmHP:'目标预估生命',enemyCount:'附近敌兵',allyCount:'附近友兵',pack:'密集敌兵数',cs:'补刀',enemyCS:'敌方补刀',kills:'击杀',enemyKills:'敌方击杀',csLead:'补刀差',goldLead:'经济差',time:'局内秒数',wave:'当前波次',nextWave:'下波倒计时'}
const words={hold:'原地',home:'回泉水',retreat:'后撤',guard:'守塔',center:'走向中线',lane:'跟兵线',farm:'靠近补刀目标',kite:'拉开距离',chase:'追击',strafe:'横移走射',dodge:'规避',push:'推塔'}
const atk={auto:'英雄优先',farm:'补刀优先',enemy:'攻击英雄',last:'只抢尾刀',minion:'攻击小兵',tower:'拆塔',none:'停火'}
const aim={enemy:'敌方英雄',minion:'小兵',pack:'兵群',move:'移动终点',self:'自己',home:'己方泉水',dodge:'规避点'}
const flights={summit:'高台',cover:'掩体下',flank:'绕后',cache:'补给',forward:'前沿',escape:'远端',base:'厚岩',ledge:'侧翼平台'}
const vals={fly:'飞行',flank:'绕后',shelter:'头顶掩体',pickup:'补给',heal:'回血',breach:'破顶',drop:'击落',risky:'悬空',win:'胜',loss:'负',draw:'平',damage:'敌方损血',selfDamage:'自身损血',blocked:'削盾',guard:'开盾',left:'剩余能量',charged:'超载就绪',dig:'挖坑',ownRock:'自身岩厚',advance:'前进距离',altitude:'相对高度',gap:'水平距离',miss:'偏离目标',angle:'仰角',power:'力度'}
const weight=t=>Object.entries(t).map(([k,v])=>vals[k]+' '+num(v)).join('、')
function condition(q,lane){
 const dict=lane?{...terms,hp:'生命比例',enemyHp:'对手生命比例'}:{...terms,shield:'对手护盾'}
 const m=q.replaceAll(' ','').match(/^(!?)([a-zA-Z]+)(.*)$/)
 if(!m)return q
 return (m[1]?'不满足「':'')+(dict[m[2]]||m[2])+(m[1]?'」':'')+m[3].replace(/[a-zA-Z]+/g,k=>dict[k]||k).replaceAll('<=',' ≤ ').replaceAll('>=',' ≥ ').replaceAll('==',' = ').replaceAll('!=',' ≠ ').replaceAll('<',' < ').replaceAll('>',' > ')
}
function describe(n,g,shape){
 if(g===L){
  const h=HEROES[shape]
  return [n.recall?'回城':null,words[n.move],n.gap!=null?'距离 '+n.gap+' 米':null,n.offset!=null?'偏移 '+n.offset+' 米':null,atk[n.attack],n.skill?n.skill.toUpperCase()+' '+h[n.skill].name:null,n.aim?'瞄准'+aim[n.aim]:null,n.lead!=null?'预判 '+n.lead+' 秒':null,n.dive?'允许越塔':null].filter(Boolean).join('，')||'原地待命'
 }
 return n.packages.map(w=>GUNS[w.split('+')[0]].name+(w.includes('+')?'＋盾':'')).join('、')+'。'+(n.flights?.length?'飞行至'+n.flights.map(k=>flights[k]).join('、')+'。':'')+'短跳 '+(n.moves.join(' / ')||'无')+'，仰角 '+n.angle.join('° 至 ')+'°，力度 '+n.power.join(' 至 ')+'。'
}
function observed(rule,facts,lane){
 if(!facts?.values)return ''
 const labels=Array.from(new Set(rule.when.flatMap(t=>t.match(/[a-zA-Z]+/g)||[])))
 if(!labels.length)return '<p>该时点执行兜底分支，前面的分支均不可用。</p>'
 const vars=Object.fromEntries(labels.map((n,i)=>[n,facts.values[i]]))
 const text=(k)=>{
  const v=vars[k]
  if(lane&&['hp','enemyHp'].includes(k))return +(v*100).toFixed(3)+'%'
  if(lane&&['d','reach','x','ex','z','ez','towerDist','farmDist'].includes(k))return +v.toFixed(3)+' 米'
  if(lane&&['time','cd','qCD','eCD','rCD','enemyQ','enemyE','enemyR','enemyAA','enemyRootSec','enemyRespawn','nextWave'].includes(k))return v+' 秒'
  return v
 }
 const describeTest=q=>{
   const [key,other]=q.match(/[a-zA-Z]+/g)||[]
   if(!/[=<>]/.test(q))return '<span>'+esc(condition(key,lane))+'</span><b>'+(vars[key]?'是':'否')+'</b>'
   return '<span>'+esc(condition(q,lane))+'</span><b>'+esc(text(key))+(other?' / '+esc(text(other)):'')+'</b>'
 }
 return '<section class="observed"><strong>'+facts.time+'　'+(lane?'决策前的观测值':'开火前的观测值')+'</strong>'+
 rule.when.map(q=>'<div>'+describeTest(q)+'</div>').join('')+'<small>'+(lane?'每 0.2 游戏秒决策。显示值四舍五入，判断用原始精度。':'使用射击前的风力与地形。正风力代表顺风。')+'</small></section>'
}
function manual(g,owner,shape='warrior',focus=-1,back=null,facts=null){
 const b=books[g][owner],lane=g===L,r=lane?b.roles[shape]:b
 const counts=usage[g][owner]
 const slots=lane?'<div class="switch">'+Object.keys(HEROES).map(k=>'<button data-job="'+k+'" aria-pressed="'+(shape===k)+'">'+role[k]+'</button>').join('')+'</div>':''
 const st=lane?'<strong>'+HEROES[shape].name+' · '+role[shape]+'</strong><p>'+esc(r.plan)+'</p><span>'+r.build.map(i=>ITEMS[i].name).join(' → ')+'</span>':'<strong>每回合试射 4800 次</strong><p>在第一个满足条件且有合法方案的分支内，按该书的权重给候选射击打分，选择得分最高的一发。</p>'
 dialog(title[g]+' · '+b.title,
  '<div class="row topLine">'+
  '<div class="switch">'+actors.map((n,i)=>'<button data-writer="'+n+'" aria-pressed="'+(n===owner)+'">'+names[i]+'</button>').join('')+'</div>'+slots+'</div>'+
  '<div class="disclosure">'+st+'</div><details><summary>整体战术'+icon('next')+'</summary>'+b.doctrine.map(s=>'<p>'+esc(s)+'</p>').join('')+'</details>'+
  (lane?'':'<details><summary>基础权重'+icon('next')+'</summary><p>'+esc(weight(b.weights))+'</p></details>')+
  '<div class="row topLine"><p class="hint">'+r.rules.length+' 个分支，自上而下选择。右侧为'+(lane?'同职业 50 局':'全部 660 局')+'的触发次数。</p></div>'+
  r.rules.map((n,i)=>{
    const total=lane?counts[shape][i]||0:Object.values(counts).reduce((s,m)=>s+(m[i]||0),0)
    return '<details id="node'+i+'" '+(i===focus?'open':'')+'><summary><span class="nr">'+String(i+1).padStart(2,'0')+'</span>'+esc(n.label)+'<small>'+num(total)+' 次</small>'+icon('next')+'</summary><div class="rule">'+
    (focus===i?observed(n,facts,lane):'')+'<p>'+(n.when.length?'同时满足 '+n.when.map(q=>esc(condition(q,lane))).join('、'):'其余分支均无法执行时使用')+'</p>'+
    '<div class="text">'+esc(describe(n,g,shape))+'</div>'+
    (n.bias?'<p>额外权重　'+esc(weight(n.bias))+'</p>':'')+
    n.when.map(q=>'<code>'+esc(q)+'</code>').join('')+'</div></details>'
  }).join('')+
  '<div class="row bmt"><a class="watch" href="'+g+'/public/strategies/'+owner+'.json" download="'+owner+'-'+g+'.json">'+icon('down')+'下载行为书</a>'+
  anchor(g+'/docs/参赛题.txt','参赛题 '+icon('go'))+anchor(g+'/docs/行为书协议.md','参赛协议 '+icon('go'))+anchor(g+'/docs/行为书实录.md','完整实录 '+icon('go'))+'</div>')
 all('[data-writer]').forEach(btn=>btn.onclick=()=>manual(g,btn.dataset.writer,shape,-1,back))
 all('[data-job]').forEach(btn=>btn.onclick=()=>manual(g,owner,btn.dataset.job,-1,back))
 if(back){
  $('popTitle').insertAdjacentHTML('beforebegin','<button class="watch" id="backToReview">'+icon('next')+'复盘</button>')
  $('backToReview').onclick=back
 }
 if(focus>=0){
  const d=$('node'+focus)
  if(d)$('pop').scrollTop=Math.max(0,d.offsetTop-94)
 }
}
$('manuals').innerHTML=games.flatMap(g=>actors.map((a,i)=>{
 const b=books[g][a],count=g===L?Object.values(b.roles).reduce((s,x)=>s+x.rules.length,0):b.rules.length
 return '<button class="manual" data-book="'+g+'" data-name="'+a+'"><span class="who '+color(names[i])+'">'+(g===L?'中路':'炮战')+' · '+names[i]+'</span><strong>'+esc(b.title)+'</strong><small>'+count+' 个分支'+icon('next')+'</small></button>'
})).join('')
all('[data-book]').forEach(b=>b.onclick=()=>manual(b.dataset.book,b.dataset.name))
all('[data-gamebook]').forEach(b=>b.onclick=()=>manual(b.dataset.gamebook,'codex'))
boards();switchGame(current)
window.addTrials({L,A,actors,names,books,role,title,esc,icon,dialog,clock,$,all,current:()=>current})

// The public source tree omits personal connection tools and large recordings.
function showMedia(id){
 const link=document.querySelector('[data-media="'+id+'"]')
 if(!link)return
 if(id==='short')link.href='42秒实录.mp4'
 else if(id==='route')link.href='NeonConnect/说明.md'
 else{
   link.href=id+'录像/index.html'
   link.innerHTML=icon('play')+(id==='全流程'?'全流程录像':'看录像')
 }
 link.hidden=false
}
if(location.protocol==='file:'){
 // The optional local delivery includes recordings. Never probe a user's disk.
 if(new URLSearchParams(location.search).get('media')==='local')for(const id of ['全流程','中路','炮战','short','route'])showMedia(id)
}else{
 fetch('media.json').then(r=>r.ok?r.json():[]).then(ids=>ids.forEach(showMedia)).catch(()=>{})
}
})()
