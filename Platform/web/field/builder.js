import {games,esc,modal,icon,$,all,notice} from '../ui.js'
import {cards,instructions,demoTree,treeFor} from './catalog.js'
export function showRules(game){
 const source=instructions(game)
 modal(games[game].name+' · 参赛规则',
  '<p>每个接口都会收到以下规则和本局的场景信息。所有席位在同一时钟下运行各自的行为树。</p><pre class="brief">'+esc(source)+'</pre>',
  '<div class="ruleFooter"><button class="btn accent" id="copyTask">'+icon('copy')+'复制参赛规则</button></div>')
 $('copyTask').onclick=()=>navigator.clipboard.writeText(source).then(()=>notice('已复制规则'),()=>notice('请选中上方文字复制'))
}
export function localEditor(game,k,seat={}){
 const kind=$(k+'Type')
 kind.add(new Option('本地行为树','book'))
 const out=document.createElement('div')
 out.className='localTree';out.hidden=true
 out.innerHTML='<div class="row"><b id="'+k+'TreeName"></b><button type="button" class="textBtn" data-edit>'+icon('code')+'编辑行为树</button></div><small>本地执行，可粘贴 JSON 或选择文件。此席位无需接口。</small><div class="presetBar"></div>'
 $(k+'Panel').appendChild(out)
 const sample=i=>demoTree(game,i)
 const set=tree=>{
   out.book=tree
   $(k+'TreeName').textContent=tree.title
   out.dispatchEvent(new Event('input',{bubbles:true}))
   Array.from(out.querySelectorAll('[data-style]')).forEach(el=>el.classList.toggle('chosen',sample(+el.dataset.style).title===tree.title))
 }
 out.setBook=set
 for(let i=0;i<(cards[game].maxSeats||3);i++){
   const b=document.createElement('button')
   b.type='button';b.dataset.style=i;b.textContent=sample(i).title
   b.onclick=()=>set(sample(i));out.querySelector('.presetBar').appendChild(b)
 }
 set(seat.book||sample(k==='blue'?0:k==='red'?1:(+k.slice(1)-1)%(cards[game].maxSeats||3)))
 out.querySelector('[data-edit]').onclick=()=>{
   modal('编辑行为树','<p>每个通道按顺序匹配，本地检查通过后才会使用。可直接粘贴 JSON。</p>'+
    '<textarea class="codeInput" id="treeCode" spellcheck="false" aria-label="行为树 JSON"></textarea><div role="alert" id="treeHint"></div>',
    '<div class="ruleFooter"><button id="pickTree" class="btn ghost">'+icon('upload')+'读取 JSON</button><input id="treeFile" type="file" accept=".json" hidden><button id="saveTree" class="btn accent">校验并保存</button></div>')
   const code=$('treeCode')
   code.value=JSON.stringify(out.book,null,2)
   $('pickTree').onclick=()=>$('treeFile').click()
   $('treeFile').onchange=async e=>{
     const f=e.target.files[0]
     if(f&&f.size<=45000)code.value=await f.text()
     else if(f)$('treeHint').textContent='请选择 45 KB 之内的文件'
   }
   $('saveTree').onclick=()=>{
     try{
       if(code.value.length>45000)throw Error('行为树太长')
       set(treeFor(game,JSON.parse(code.value)).book)
       $('modal').close()
     }catch(e){$('treeHint').textContent=e instanceof SyntaxError?'JSON 格式有误，请检查引号、括号与逗号':e.message}
   }
 }
 if(seat.protocol)kind.value=seat.protocol
}
export function switchLocal(k,mark){
 const el=$(k+'Panel')?.querySelector('.localTree')
 if(!el)return false
 const local=$(k+'Type').value==='book'
 el.hidden=!local
 for(const key of ['Endpoint','Key','Model']){
   const f=$(k+key)
   f.disabled=local;f.closest('label').hidden=local
   if(local)f.setCustomValidity('')
 }
 if(local)$(k+'Key').value=''
 return local
}
