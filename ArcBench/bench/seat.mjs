import {readFileSync} from 'node:fs'
import {policy} from './common.mjs'
const [file,name]=process.argv.slice(2)
const choose=policy(name)
const {route,key}=JSON.parse(readFileSync(file,'utf8'))
if(!/^http:\/\/127\.0\.0\.1:\d+$/.test(route))throw Error('仅可接入本机裁判')
const api=async(endpoint,body)=>{
 const r=await fetch(route+endpoint,{headers:{'Content-Type':'application/json',Authorization:'Bearer '+key},...(body?{method:'POST',body:JSON.stringify(body)}:{})})
 const s=await r.json();if(!r.ok)throw Error(s.error||String(r.status));return s
}
let serial=0,turns=0
while(true){
 const job=await api('/next')
 if(job.done)break
 if(job.pending)continue
 const {state,id}=job
 if(id<=serial)throw Error('拒绝重复回合')
 serial=id
 const move=choose(state)
 const {accepted}=await api('/act',{id,move})
 if(!accepted)throw Error('未获裁判确认')
 turns++
 console.log(id,state.map,state.seed,state.side,state.turn,'#'+(move.node+1),move.gun,move.guard?'guard':'-',move.fly?'fly@'+move.fly.x+'/'+move.fly.deck:move.move,move.angle,move.power)
}
console.log('完赛 ·',name,'提交',turns,'次开火决策')
