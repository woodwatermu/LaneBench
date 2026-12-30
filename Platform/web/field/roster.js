import {$,icon,notice} from '../ui.js'
import {sideKeys,palette} from './core.js'
import {demoTree} from './catalog.js'

export function seating(ids){
 return '<aside class="seatIndex"><div class="row"><b>参赛席位</b><small id="nReady"></small></div><div class="seatChips">'+ids.map((k,i)=>
 '<button type="button" data-pick-seat="'+k+'" id="'+k+'Pick" style="--tone:'+palette[i]+'"><b>'+String(i+1).padStart(2,'0')+'</b><strong></strong><small></small></button>'
 ).join('')+'</div><div class="emptyTools"><button class="textBtn" id="seedEmpty" type="button">'+icon('bot',16)+'空席使用本地行为树</button><button type="button" title="把当前席的接口、协议、模型与密钥复制到空席" class="textBtn" id="copySeat">'+icon('copy',15)+'复制本席接口到空席</button></div></aside>'
}
export function rosterCount(game,current,params){
 const n=+(current?.count??params.get('count')??game.maxSeats)
 return Number.isInteger(n)&&n>=2&&n<=game.maxSeats?n:game.maxSeats
}
export function rosterOption(count,max){
 return '<label>人数<select id="seatCount" aria-label="参赛人数">'+sideKeys(max).slice(1).map((_,i)=>'<option value="'+(i+2)+'" '+(count===i+2?'selected':'')+'>'+(i+2)+' 人</option>').join('')+'</select></label>'
}
export function bindRoster(game,ids,{read,fill,privacy,resize}){
 const selector=$('seatCount')
 const blank=k=>$(k+'Type').value!=='book'&&!$(k+'Endpoint').value.trim()&&!$(k+'Key').value&&!$(k+'Model').value
 const state=k=>$(k+'Type').value==='book'?'local':$(k+'Endpoint').value.trim()&&$(k+'Endpoint').validity.valid&&$(k+'Model').validity.valid?'ready':'empty'
 let selected='blue'
 function choose(k){
   selected=k
   for(const id of ids){
     $(id+'Panel').hidden=k!==id
     $(id+'Pick').classList.toggle('active',k===id)
     $(id+'Pick').setAttribute('aria-pressed',String(k===id))
     if(k!==id)$(id+'Key').type='password'
   }
   update()
 }
 function update(){
   let ready=0
   for(const [i,k]of ids.entries()){
     const status=state(k),b=$(k+'Pick')
     const local=status==='local'
     const title=$(k+'Name').value.trim()||(local?$(k+'TreeName').textContent:$(k+'Model').value.trim())
     b.classList.toggle('ok',status!=='empty')
     b.querySelector('strong').textContent=title||'席位 '+(i+1)
     b.querySelector('small').textContent=local?'本地':status==='ready'?'就绪':'待填'
     if(status!=='empty')ready++
   }
   $('nReady').textContent=ready+' / '+ids.length+' 已填写'
   $('seedEmpty').disabled=!ids.some(blank)
   $('copySeat').disabled=state(selected)!=='ready'||!ids.some(blank)
 }
 for(const [i,k] of ids.entries()){
   const b=$(k+'Pick'),panel=$(k+'Panel')
   b.onclick=()=>choose(k)
   panel.style.setProperty('--tone',palette[i]);panel.style.setProperty('--wash',palette[i]+'1a')
   panel.querySelector('h2').innerHTML=icon('bot',20)+'席位 '+String(i+1).padStart(2,'0')
   $(k+'Order').textContent='单人作战'
   $(k+'Name').placeholder='选手 '+(i+1)
   panel.addEventListener('input',update)
   panel.addEventListener('change',update)
   panel.addEventListener('click',()=>queueMicrotask(update))
 }
 selector.onchange=()=>resize(+selector.value)
 function batch(local){
   let count=0
   const data=read(selected)
   for(const [i,k]of ids.entries())if(blank(k)){
     const name=$(k+'Name').value
     if(local)fill(k,{name,protocol:'book',book:demoTree(game,i)})
     else fill(k,{...data,name:name||'选手 '+(i+1)})
     count++
   }
   if(count)notice(local?'已为 '+count+' 个空席选择本地行为树':'已复制接口设置和密钥到 '+count+' 个空席，发起比赛时将分别请求')
   privacy();update()
 }
 $('seedEmpty').onclick=()=>batch(true)
 $('copySeat').onclick=()=>batch(false)
 $('configForm').noValidate=true
 choose(selected)
 return {update,choose,valid(){
   for(const field of $('configForm').elements){
     if(!field.willValidate||field.validity.valid)continue
     const panel=field.closest('.seat')
     if(panel)choose(panel.id.slice(0,-5))
     field.reportValidity()
     return false
   }
   return true
 }}
}
