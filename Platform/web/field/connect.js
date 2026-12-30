import {api,esc,modal,notice,$,icon,sideName,games,latency} from '../ui.js'
import {keep} from '../records.js'
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms))
export async function receive(opts){
 const {link,clear,refreshLink,editFailed,rematch}=opts
 const call=(path='',body)=>api('/'+link.id+path,{token:link.token,body})
 const game=games[link.game],root=$('root')
 root.innerHTML='<section class="roomWait"><div class="waitHero"><img src="./field/'+link.game+'-stage.webp" alt=""><div><h1>'+game.name+'</h1><p id="waitTitle">准备赛场</p></div></div><div id="arrivals"></div><div id="waitHint" role="status"></div><div class="row actions"><button class="btn ghost" id="stop">停止对局</button><div class="actions" id="retryActions"></div></div></section>'
 let finished=false,busy=false
 $('stop').onclick=()=>{
   modal('停止这场评测？','<p>仍在等待的提交会取消，已发出的请求可能产生费用。</p>','<div class="row right"><button id="confirm" class="btn danger">停止对局</button></div>')
   $('confirm').onclick=async()=>{
     $('modal').close()
     try{await call('/stop',{});busy=false}catch(e){notice(e.message)}
   }
 }
 const submit=async (changes,training=false)=>{
   if(finished||!busy)return false
   try{
     await call('/retry',changes)
     if(Object.keys(changes).length)link.previous=null
     if(training)link.training=true
     refreshLink();busy=false;return true
   }catch(e){notice(e.message);return false}
 }
 while(!finished){
   if(busy){await delay(220);continue}
   let q
   try{
     q=await call()
     if(!$('arrivals'))return
     const {id,game,map,seed,created,players,finished:end,result,stats,phase}=q
     const text={thinking:'向选手发送规则，等待行为树',retry:'部分选手需要重试',simulating:'战术已齐，裁判正在模拟对局',done:'正在核对结果'}
     $('waitTitle').textContent=text[phase]||'正在处理'
     $('arrivals').innerHTML=Object.entries(players).map(([k,name])=>{
       const v=stats[k]
       return '<div class="arrival"><strong>'+esc(name)+'</strong><small>'+sideName(k)+'</small><span class="'+(v.valid?'ok':v.error?'err':'')+'">'+(v.valid?icon('check')+(v.local?'本地规则通过':'已提交 · '+latency(v.ms)):v.error?esc(v.error):'等待中 · '+latency(Math.max(0,q.now-v.waiting)))+'</span></div>'
     }).join('')
     $('retryActions').innerHTML=''
     $('waitHint').textContent=phase==='retry'?'已通过校验的选手无需重新提交。':''
     if(phase==='retry'){
       busy=true
       $('retryActions').innerHTML='<button class="btn" id="edit">修改接口</button><button class="btn accent" id="retry">原地重试</button>'
       $('retry').onclick=()=>submit({})
       $('edit').onclick=()=>editFailed(q,submit)
     }
     if(phase==='stopped'||phase==='unscored'){
       clear();finished=true
       root.innerHTML='<div class="empty"><h2>本局未计分</h2><p>'+esc(q.notice||'已停止对局')+'</p><button class="btn" id="reconfigure">重新配置</button></div>'
       $('reconfigure').onclick=()=>rematch(q,false)
       return
     }
     if(phase==='done'){
       const tape=await call('/tape')
       const record={id,game,map,seed,created,players,finished:end,result,stats,tape,training:!!link.training,localBooks:!!link.localBooks,previous:link.previous||null}
       if($('modal').open)$('modal').close()
       finished=true
       try{await keep(record);clear();history.replaceState(null,'','?saved='+id)}
       catch{notice('浏览器未保存本场，请从结算页导出 JSON')}
       return record
     }
   }catch(e){
     if(e.status===404){clear();throw e}
     $('waitHint').textContent='连接中断，正在重新连接本机服务。'
     await delay(1300)
   }
   await delay(370)
 }
}
