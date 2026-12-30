'use strict'
window.addTrials=function({L,A,actors,names,books,role,title,esc,icon,dialog,clock,$,all,current}){
 const seat=['甲方','乙方'],orig=[11,37,73,131,223],arcOrig=orig.concat([307,421,547,631,787])
 const track={[L]:['warrior','mage','ranger'],[A]:['harbor','ridge','rift']}
 let game=L,run=null,worker=null,p=0,first=true
 const loads={[L]:[null,null],[A]:[null,null]}
 const setup={[L]:{picks:[0,1],key:'all',seeds:'223'},[A]:{picks:[0,1],key:'all',seeds:'223'}}
 const go=$('newTrial')
 const href=g=>location.protocol==='https:'?
  (g===L?location.origin+'/?lane=1':'https://arc.'+location.host+'/'):
  'http://127.0.0.1:'+(g===L?'4180':'4181')+'/'
 const download=(name,blob)=>{
  const el=document.createElement('a')
  el.href=URL.createObjectURL(blob);el.download=name;el.click()
  setTimeout(()=>URL.revokeObjectURL(el.href),8000)
 }
 const max=g=>g===L?20:100
 const scenarios=g=>setup[g].key==='all'?track[g]:[setup[g].key]
 function seeds(g){
  const all=setup[g].seeds.trim().split(/[,，\s、]+/).filter(Boolean)
  if(all.length<1||all.length>max(g)||all.some(n=>!/^[0-9]+$/.test(n)||+n<1||+n>2147483647))throw Error('请输入 1 至 '+max(g)+' 个整数种子，编号范围为 1 至 2147483647。')
  if(new Set(all.map(Number)).size<all.length)throw Error('种子编号重复，请删掉重复项。')
  return all.map(Number)
 }
 function agent(g,i){
  const k=setup[g].picks[i]
  if(k===2){
   const book=loads[g][i]
   if(!book)throw Error('请为'+seat[i]+'选择 JSON 文件，或粘贴行为书。')
   const display=typeof book.title==='string'?book.title.trim().slice(0,13):''
   return {name:seat[i]+' · '+display,book,custom:true}
  }
  return {name:names[k],book:books[g][actors[k]],custom:false}
 }
 const shape=(g,k)=>k==='all'?g===L?'全部职业':'正式赛三图':role[k]
 function participant(g,i){
  const k=setup[g].picks[i],custom=k===2
  const source=custom?loads[g][i]:books[g][actors[k]]
  return '<div class="item person"><div class="row"><label class="'+(i?'ne':'co')+'" for="source'+i+'">'+seat[i]+'</label>'+
  '<select class="right" id="source'+i+'" data-person="'+i+'">'+names.concat(['导入 JSON']).map((label,j)=>'<option value="'+j+'" '+(k===j?'selected':'')+'>'+label+'</option>').join('')+'</select></div>'+
  '<div id="trialName'+i+'" class="bname">'+(source?'《'+esc(source.title)+'》':'等待提交')+'</div>'+
  (custom?'<div class="row personBtns"><label tabindex="0" role="button" for="upload'+i+'" class="watch">选文件</label><input type="file" accept=".json,application/json" id="upload'+i+'" hidden><button id="paste'+i+'" class="sub">粘贴内容</button></div><textarea id="input'+i+'" rows="4" spellcheck="false" aria-label="'+seat[i]+' JSON" placeholder="粘贴完整 JSON" hidden></textarea>':
    '<button data-template="'+k+'" class="link">'+icon('down')+'下载 JSON 样例</button>')+'</div>'
 }
 function form(){
  const g=game,lane=g===L,c=setup[g]
  dialog('新建评测',
    '<div id="trialHome"><div class="row topLine"><div class="switch">'+[L,A].map(id=>'<button data-contest="'+id+'" aria-pressed="'+(g===id)+'">'+title[id]+'</button>').join('')+'</div>'+
    '<button id="copyQ" class="link right">'+icon('book')+'复制参赛题</button><a class="link" href="'+g+'/docs/参赛题.txt" download="'+g+'-参赛题.txt">'+icon('down')+'下载</a></div>'+
    '<textarea id="question" aria-label="完整参赛题" rows="6" hidden readonly></textarea>'+
    '<p class="hint">把同一道题分别交给两个 AI，导入各自返回的 JSON。也可以直接选已提交的行为书。</p>'+
    '<div class="twocol entrants">'+[0,1].map(i=>participant(g,i)).join('')+'</div>'+
    '<div class="row infoRow config"><label for="trialMap">'+(lane?'职业':'地图')+'</label><select id="trialMap">'+['all',...track[g],...(lane?[]:['bastion'])].map(k=>'<option value="'+k+'" '+(c.key===k?'selected':'')+'>'+shape(g,k)+'</option>').join('')+'</select>'+
    '<label for="trialSeeds">种子</label><input id="trialSeeds" placeholder="数字，用逗号隔开" autocomplete="off" value="'+esc(c.seeds)+'"></div>'+
    '<div class="row infoRow seedTools"><button id="defaultPick" class="ghost">正式赛种子</button><button id="shufflePick" class="ghost">随机 5 个</button><button id="onePick" class="ghost">单个种子</button></div>'+
    '<div class="disclosure"><b id="expected"></b><p>'+(lane?'双方同职业，补刀 100 个小兵或击杀英雄 2 次。自定义比赛若 30 游戏分钟仍无人达标则中止，不计胜负。':'每回合各用相同的 4800 次试射预算，飞行可在当回合接炮击。双闸要塞是单独的挑战地图。蓝方先手，同一张地图和风序各执一边。')+'</p><small>在浏览器本地计算，上传的文件只在此页面使用，不影响存档成绩。</small></div>'+
    '<div id="trialError" role="alert"></div><div class="row infoRow"><button class="primary" id="startTrial">'+icon('play')+'开始评测</button>'+(run?'<button class="watch" id="oldTrial">上一批结果</button>':'')+'<small class="right">每个种子都交换蓝红方</small></div></div>')
  const error=m=>$('trialError').textContent=m||''
  const estimate=()=>{
   try{const n=seeds(g).length,k=scenarios(g).length
    $('expected').textContent=n+' 个种子 × '+k+(lane?' 个职业':' 张地图')+' × 2 个席位，共 '+n*k*2+' 局'
    error('')
   }catch(e){$('expected').textContent='检查种子编号';error(e.message)}
  }
  const seedChange=v=>{c.seeds=v;$('trialSeeds').value=v;estimate()}
  $('trialSeeds').oninput=e=>{c.seeds=e.target.value;estimate()}
  $('defaultPick').onclick=()=>seedChange((lane?orig:arcOrig).join(', '))
  $('shufflePick').onclick=()=>{const a=new Set();while(a.size<5)a.add(1+Math.floor(Math.random()*1000000));seedChange(Array.from(a).join(', '))}
  $('onePick').onclick=()=>seedChange('223')
  $('trialMap').onchange=e=>{c.key=e.target.value;estimate()}
  $('copyQ').onclick=async()=>{
    const q=window.BOOK_TASKS[g]
    try{
     await navigator.clipboard.writeText(q)
     if($('copyQ'))$('copyQ').textContent='已复制'
    }catch{
     if(!$('question'))return
     const t=$('question');t.hidden=false;t.value=q;t.focus();t.select()
     $('copyQ').textContent='已全选，请复制'
    }
  }
  all('[data-contest]').forEach(b=>b.onclick=()=>{game=b.dataset.contest;form()})
  all('[data-person]').forEach(b=>b.onchange=()=>{c.picks[+b.dataset.person]=+b.value;form()})
  all('[data-template]').forEach(b=>b.onclick=()=>{const id=actors[b.dataset.template];download(g+'-'+id+'.json',new Blob([JSON.stringify(books[g][id],null,2)],{type:'application/json'}))})
  function submit(i,text){
   const it=$('trialName'+i)
   try{
    loads[g][i]=null;it.textContent='等待提交'
    if(text.length>180000)throw Error('单份行为书不能超过 180 KB')
    if(!text.trim()){error('');return}
    let value
    try{value=JSON.parse(text.trim().replace(/^\x60{3}(?:json)?\s*/i,'').replace(/\x60{3}$/,''))}
    catch{throw Error('请提供可解析的完整 JSON。')}
    if(!value||typeof value.title!=='string'||!value.title.trim()||value.title.length>80)throw Error('需要有效的 title 书名，最多 80 字。')
    if(value.version!==2||(lane?!value.roles:!Array.isArray(value.rules)))throw Error('行为书的游戏或版本不匹配。')
    if(new Blob([JSON.stringify(value)]).size>180000)throw Error('单份行为书不能超过 180 KB')
    it.textContent='《'+value.title+'》';loads[g][i]=value;error('')
   }catch(e){error(seat[i]+'　'+e.message)}
  }
  for(const i of [0,1]){
   const upload=$('upload'+i),box=$('input'+i)
   if(!upload)continue
   const label=upload.previousElementSibling
   label.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();upload.click()}}
   upload.onchange=async()=>{
    const f=upload.files[0]
    if(!f)return
    if(f.size>180000){loads[g][i]=null;$('trialName'+i).textContent='文件过大';return error('文件超过 180 KB。')}
    try{const contents=await f.text();if(!upload.isConnected)return;box.value=contents;submit(i,contents)}
    catch{error('文件无法读取。')}
   }
   $('paste'+i).onclick=()=>{box.hidden=!box.hidden;if(!box.hidden){if(!box.value&&loads[g][i])box.value=JSON.stringify(loads[g][i],null,2);box.focus();box.select()}}
   box.oninput=()=>submit(i,box.value)
  }
  if($('oldTrial'))$('oldTrial').onclick=results
  estimate()
  $('startTrial').onclick=()=>{
   try{
    const people=[agent(g,0),agent(g,1)]
    const job={game:g,people,seeds:seeds(g),shapes:scenarios(g)}
    start(job)
   }catch(e){error(e.message)}
  }
 }


 function start(job){
  if(worker)return
  const link=URL.createObjectURL(new Blob([window.DUEL_WORKER],{type:'text/javascript'}))
  try{worker=new Worker(link)}finally{URL.revokeObjectURL(link)}
  const w=worker
  const prev=run
  run={job,records:[],total:job.shapes.length*job.seeds.length*2,status:'计算中',error:'',prev}
  function finish(text,message){
   w.terminate()
   worker=null;run.status=text;run.error=message||''
   if(!run.error||run.records.length)run.prev=null
   else if(run.prev)run.prev.prev=null
   $('trialTitle').textContent='本次评测'
   if($('pop').open&&$('trialView'))results()
  }
  w.onerror=e=>{e.preventDefault();finish('未完成',e.message||'浏览器未能启动本机裁判。')}
  w.onmessage=({data:s})=>{
    if(w!==worker)return
    if(s.kind==='done')return finish('已复核')
    if(s.kind==='error')return finish('未完成',s.message)
    run.records.push(s)
    if(run.records.length===1)run.prev=null
    $('trialTitle').textContent='评测中 '+s.n+' / '+s.total
    if($('pop').open&&$('trialView'))render()
  }
  w.postMessage(job)
  p=0;results()
 }
 const reasons={cs:'补刀',kills:'击杀',simultaneous:'同帧达标',draw:'平局',ko:'击破',fall:'坠落',hp:'生命'}
 const who=idx=>idx===-2?'未计分':idx===-1?'平局':seat[idx]
 const limit=8
 const file=s=>run.job.game+'-'+s.map+'-'+s.seed+(s.swapped?'-B':'-A')+'.json'
 function render(){
  const {job,records:v,total,status}=run,g=job.game,lane=g===L
  const sum=k=>v.filter(s=>s.idx===k).length
  const redWins=sum(1),blueWins=sum(0)
  $('trialProgress').value=v.length
  $('trialCount').textContent=status+' · '+v.length+' / '+total+' 局'
  $('leftWins').textContent=blueWins;$('rightWins').textContent=redWins
  const matches=v.filter(s=>s.idx>=0)
  const firstWins=matches.filter(s=>s.idx===+s.swapped).length
  const paired=v.filter(s=>s.swapped&&s.mirror!=null&&s.idx!==-2)
  $('trialSummary').textContent=sum(-1)+' 平 · '+sum(-2)+' 局未计分 · '+(lane?'镜像动作完全一致 '+paired.filter(s=>s.mirror).length+' / '+paired.length+' 组':'先手获胜 '+firstWins+' / '+matches.length+' 局')
  const pages=Math.max(1,Math.ceil(v.length/limit))
  p=Math.min(Math.max(0,p),pages-1)
  $('resultPrev').disabled=p===0;$('resultNext').disabled=p>=pages-1;$('resultPages').textContent=(p+1)+' / '+pages
  $('trialCSV').disabled=!v.length
  $('trialZIP').disabled=!v.length||!!worker||!!run.zipping
  $('trialRows').innerHTML=v.slice(p*limit,(p+1)*limit).map(s=>{
   const n=s.n-1,label=role[s.map]+' '+s.seed+(s.swapped?' B':' A')
   return '<tr><td>'+label+'</td><td>'+esc(s.detail[0]||'—')+'</td><td>'+esc(s.detail[1]||'—')+'</td><td><b class="'+(s.idx===0?'co':s.idx===1?'ne':'')+'">'+who(s.idx)+'</b> <small>'+esc(reasons[s.reason]||'中止')+'</small></td><td>'+
   (s.raw?'<button data-tape="'+n+'" aria-label="下载 '+label+' 动作 JSON">'+icon('down')+'JSON</button>'+(s.link?'<a class="trialWatch" data-view="'+n+'" href="'+href(g)+'#duel='+s.link+'" target="_blank" rel="noopener noreferrer">'+icon('play')+'回放</a>':''):'—')+'</td></tr>'
  }).join('')||'<tr><td colspan="5" style="text-align:center;padding:24px">'+(worker?'正在检查行为书和第一局的动作…':'没有新对局')+'</td></tr>'
  all('[data-tape]').forEach(b=>b.onclick=()=>{const s=run.records[+b.dataset.tape];download(file(s),s.raw)})
 }
 function csvBlob(){
  const {job,records}=run
  const lines=[['游戏','职业或地图','种子','局次','甲方','乙方','蓝方','获胜方','胜因',job.game===L?'秒数':'回合数','甲方成绩','乙方成绩','中路换边验证']]
  for(const s of records)lines.push([job.game,role[s.map],s.seed,s.swapped?'B':'A',...job.people.map(x=>x.name),seat[+s.swapped],who(s.idx),reasons[s.reason]||'未达标',s.time,s.detail[0],s.detail[1],s.mirror==null?'':s.mirror?'镜像一致':'不一致'])
  const text=lines.map(line=>line.map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(',')).join('\r\n')
  return new Blob(['\ufeff'+text+'\r\n'],{type:'text/csv;charset=utf-8'})
 }
 const csv=()=>download(run.job.game+'-本机评测.csv',csvBlob())
 async function zip(){
  if(worker||run.zipping||!run.records.length)return
  const batch=run,{job,records}=batch
  const btn=$('trialZIP'),original=btn.innerHTML
  const json=v=>new Blob([JSON.stringify(v,null,2)],{type:'application/json'})
  const entries=[['成绩.csv',csvBlob()],['参赛题.txt',new Blob([window.BOOK_TASKS[job.game]])],['甲方.json',json(job.people[0].book)],['乙方.json',json(job.people[1].book)],
   ['赛程.json',json({game:job.game,seeds:job.seeds,shapes:job.shapes,participants:job.people.map(v=>v.name),total:batch.total,processed:records.length,status:batch.status})],
   ...records.filter(v=>v.raw).map(v=>['回放/'+file(v),v.raw])]
  batch.zipping=true;btn.disabled=true
  try{
   const blob=await window.exportSeries(entries,(i,n)=>{btn.textContent='打包 '+i+' / '+n})
   download(job.game+'-本机评测-'+records.length+'局.zip',blob)
  }catch(e){
   if(batch===run&&$('zipNote'))$('zipNote').textContent='打包失败，'+e.message+'。仍可分开下载。'
  }finally{
   batch.zipping=false
   if(batch===run&&$('trialZIP')){
    $('trialZIP').disabled=false;$('trialZIP').innerHTML=original
   }
  }
 }
 function results(){
  const {job,status,error}=run,g=job.game,lane=g===L,people=job.people
  dialog('本机评测 · '+title[g],
   '<div id="trialView"><div class="row infoRow"><b id="trialCount"></b><small class="right">'+job.seeds.length+' 个种子 × '+job.shapes.length+' 个'+(lane?'职业':'场景')+' × 2</small></div>'+
   '<progress id="trialProgress" max="'+run.total+'" value="0"></progress>'+
   '<div class="fig localScore"><span class="co">甲方 <b id="leftWins">0</b></span><small>胜场</small><span class="ne"><b id="rightWins">0</b> 乙方</span></div>'+
   '<div class="row infoRow"><span class="co">'+esc(people[0].name)+'</span><span class="ne right">'+esc(people[1].name)+'</span></div><p id="trialSummary"></p>'+
   (error?'<div id="trialError" role="alert">'+esc(error)+'</div>':'')+
   '<div class="scroll localResults"><table><thead><tr><th>'+(lane?'职业':'地图')+' · 种子</th><th>甲方</th><th>乙方</th><th>结果</th><th>对局</th></tr></thead><tbody id="trialRows"></tbody></table></div>'+
   '<div class="row pages"><small>A 局甲方执蓝，B 局乙方执蓝。</small><button class="ghost right" id="resultPrev" aria-label="上一页">‹</button><span id="resultPages"></span><button class="ghost" id="resultNext" aria-label="下一页">›</button></div>'+
   '<div class="row bmt"><button class="primary" id="trialZIP">'+icon('down')+'整批下载 ZIP</button><button class="watch" id="trialCSV">'+icon('down')+'下载成绩</button><button id="moreTrials" class="watch">'+(worker?'停止计算':'新建评测')+'</button>'+(!worker&&run.prev?'<button class="sub" id="previous">上一批</button>':'')+'</div>'+
   '<p id="zipNote" class="hint">关闭面板后计算继续。刷新或重开一批会清空本批结果。完成或停止后可打包赛题、两份行为书、成绩和已完赛的回放。回放需启动本机游戏。</p></div>')
  $('resultPrev').onclick=()=>{p--;render()}
  $('resultNext').onclick=()=>{p++;render()}
  $('trialCSV').onclick=csv;$('trialZIP').onclick=zip
  if($('previous'))$('previous').onclick=()=>{if(worker)return;run=run.prev;results()}
  $('moreTrials').onclick=()=>{
   if(worker){
    worker.terminate();worker=null;run.status='已停止'
    $('trialTitle').textContent='本次评测';results()
   }else form()
  }
  render()
 }
 go.onclick=()=>{
  if(first){game=current();first=false}
  if(run)results()
  else form()
 }
}
