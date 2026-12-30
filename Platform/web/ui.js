import {cards,competition} from './field/catalog.js'
const paths={
 grid:'M4 3h6v7H3V4zM15 3h6v7h-7V4zM4 14h6v7H3v-6zm11 0h6v7h-7v-6z',
 history:'M3 5v5h5M3 10a9 9 0 1 1 1.8 7M12 7v5l3 2',
 book:'M12 6q-4-3-10-1v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
 arrow:'M4 12h16m-7-7 7 7-7 7',back:'M20 12H4m7-7-7 7 7 7',
 diagonal:'M6 18 18 6M7 6h11v11',right:'M9 5l7 7-7 7',down:'M6 9l6 6 6-6',
 play:'M6 4v16l14-8Z',pause:'M8 4h1v16H8zM15 4h1v16h-1z',
 replay:'M3 4v6h6M3 10a9 9 0 1 1 1.8 7M11 9v6l5-3-5-3',
 stop:'M6 6h12v12H6z',close:'M6 6l12 12M18 6 6 18',
 sound:'M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8M19 5q7 7 0 14',
 mute:'M3 9h4l5-5v16l-5-5H3zM16 9l6 6m-6 0 6-6',
 user:'M12 12a4 4 0 1 0 0-8 4 4 0 1 0 0 8zm-8 9v-2a7 5 0 0 1 7-5h2a7 5 0 0 1 7 5v2',
 bot:'M7 6h10q4 0 4 4v6q0 4-4 4H7q-4 0-4-4v-6q0-4 4-4zM12 6V3h-1M8 11v3m8-3v3M1 11v4m22-4v4',
 game:'M9 6h6q5-1 6 5l1 5c.5 4-2.3 5-5.3 1L15 15H9l-1.7 2c-3 4-5.8 3-5.3-1l1-5Q4 5 9 6zM6 11h4M8 9v4m8-1h.1m2-2h.1',
 connection:'M9 15 15 9M8 8l-3 3a5 5 0 0 0 7 7l2-2M10 8l2-2a5 5 0 1 1 7 7l-2 2',
 swap:'M3 8h17l-4-4m5 12H4l4 4',
 key:'M13 6a5 5 0 1 1 4 6l-8 8H4v-4l2-2h3v-3l3-2zM17 7h.1',
 check:'M5 12l4 4L19 6',plus:'M12 4v16M4 12h16',
 dice:'M7 3h10q4 0 4 4v10q0 4-4 4H7q-4 0-4-4V7q0-4 4-4zM7 7h.2M17 17h.2M12 12h.2M7 17h.2M17 7h.2',
 eye:'M2 12q10-15 20 0-10 15-20 0zM9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0',off:'M3 3l18 18M7 6Q13 1 22 12l-3 3M4 9l-2 3q8 12 15 6',
 clock:'M12 3a9 9 0 1 1 0 18 9 9 0 1 1 0-18zM12 7v5l4 2',
 shield:'M12 2l8 3v6q0 7-8 11-8-4-8-11V5zM8 11l3 3 5-5',
 downfile:'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',
 upload:'M12 16V4M6 10l6-6 6 6M3 16v4h18v-4',
 expand:'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
 copy:'M9 8h12v13H9zM5 16H3V3h12v2',
 medal:'M7 3h10v7a5 5 0 0 1-10 0zM7 5H3v2a5 5 0 0 0 5 5m9-7h4v2a5 5 0 0 1-5 5m-4 3v5m-5 1h10',
 bolt:'M14 2 5 13h6l-1 9L20 9h-7z',wind:'M3 8h11q5 0 3-4-2-2-4 0M2 12h17q4 0 2 4M4 16h8q4 0 2 4-2 2-4-1',
 trash:'M4 6h16M6 6l1 15h10l1-15M10 6V3h4v3m-3 4v6m3-6v6',
 code:'M8 6l-6 6 6 6m8-12 6 6-6 6M14 3l-4 18',
 target:'M4 12a8 8 0 1 1 16 0 8 8 0 0 1-16 0zM12 1v5m0 12v5M1 12h5m12 0h5M12 11v2',
 map:'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15m6-12v15',
 search:'M16 16l5 5M4 10a6.5 6.5 0 1 0 13 0 6.5 6.5 0 1 0-13 0z',
 info:'M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20zm0 8v7m0-11v1',
 list:'M8 6h13M8 12h13M8 18h13M3 6h.4M3 12h.4M3 18h.4'
}
export const icon=(k,n=18)=>'<svg aria-hidden="true" width="'+n+'" height="'+n+'" viewBox="0 0 24 24" stroke="currentColor" fill="'+(['play','pause','stop','bolt'].includes(k)?'currentColor':'none')+'" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[k]+'"/></svg>'
// The cloud serves one versioned directory per release. The local server
// continues to use ordinary relative URLs, including when rendering in Node.
export const assets=import.meta.url.startsWith('file:')?'./':new URL('.',import.meta.url).pathname
export const $=id=>document.getElementById(id)
export const all=s=>[...document.querySelectorAll(s)]
export const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
export const sides=['blue','red']
export const sideName=k=>k==='blue'?'蓝方':k==='red'?'红方':'席位 '+k.slice(1)
export const games={
  ...cards,
  lane:{name:'中路对决',code:'LaneBench',mode:'实时对战',desc:'双方使用同一英雄对线。先补刀 100 个小兵或击杀对手 2 次获胜。',map:{warrior:'战士 · 凌锋',mage:'法师 · 星漪',ranger:'射手 · 翎羽'},def:'mage',seed:223},
  arc:{name:'浮空炮手',code:'ArcBench',mode:'回合制',desc:'逐回合分配行动点，飞行、开盾、开炮。击破对手或让其坠入深渊。',map:{bastion:'双闸要塞',harbor:'流云港',ridge:'风车岭',rift:'断桥湾'},def:'bastion',seed:2007}
}
export const reason={...competition,kills:'击杀达标',cs:'补刀达标',simultaneous:'同时达标',ko:'击破炮车',hp:'生命领先',fall:'击落深渊',draw:'双方平局'}
export const protocols={agent:'Agent JSON',chat:'Chat Completions',responses:'Responses',messages:'Messages'}
export const fmt=t=>String(Math.floor(t/60)).padStart(2,'0')+':'+String(Math.floor(t%60)).padStart(2,'0')
export const latency=ms=>ms<1000?Math.round(ms)+' ms':(ms/1000).toFixed(1)+' s'
let handle
export function notice(text){
 $('toast').hidden=false;$('toast').textContent=text
 clearTimeout(handle);handle=setTimeout(()=>$('toast').hidden=true,3400)
}
export function modal(title,body,foot=''){
 const m=$('modal')
 m.innerHTML='<div class="row"><h2>'+esc(title)+'</h2><button id="dismiss" class="bare" aria-label="关闭">'+icon('close',22)+'</button></div>'+body+foot
 $('dismiss').onclick=()=>m.close()
 m.onclose=()=>{if(!m.open)m.replaceChildren()}
 if(!m.open)m.showModal()
}
export async function api(url,opt={}){
 const {token,body}=opt
 const headers={}
 if(token)headers.Authorization='Bearer '+token
 if(body)headers['Content-Type']='application/json'
 const r=await fetch('./api/matches'+url,{method:body?'POST':'GET',headers,body:body?JSON.stringify(body):undefined,cache:'no-store'})
 const data=await r.json()
 if(!r.ok)throw Object.assign(Error(data.error||'请求失败'),{status:r.status})
 return data
}
export function download(t,id){
 const url=URL.createObjectURL(new Blob([JSON.stringify(t)],{type:'application/json'})),a=document.createElement('a')
 a.download=id?'GameBench-'+id+'.json':(t.format==='gamebench'?'GameBench-'+t.game+'-'+t.map+'-'+t.seed:t.format==='arc-bench'?'ArcBench-'+t.map+'-'+t.seed:'LaneBench-'+t.config.hero+'-'+t.config.seed)+'.json'
 a.href=url;a.click();setTimeout(()=>URL.revokeObjectURL(url),3000)
}
