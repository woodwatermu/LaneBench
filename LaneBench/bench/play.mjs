import { pathToFileURL } from 'node:url'
import path from 'node:path'
import {policies,bookFromFile} from './book.mjs'
import { baseline } from '../public/src/bots.js'
export async function request(url,token,body){
  const res=await fetch(url,{method:body?'POST':'GET',headers:{
    ...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{})
  },body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(23000)})
  const data=await res.json()
  if(!res.ok)throw Object.assign(new Error(data.error||'HTTP '+res.status),{status:res.status})
  return data
}
export async function play(link,decide,{quiet=false,onTurn}={}){
  const url=new URL(link),key=url.hash.slice(1)
  if(!['127.0.0.1','localhost'].includes(url.hostname)||!key||url.protocol!=='http:')throw Error('使用本机接入链接，凭证应包含在 # 后')
  url.hash=''
  const base=url.href.replace(/\/$/,'')
  let after=-1,turns=0,last
  for(;;){
    const {phase,side,obs,canPlay,tick}=await request(base+'/turn?wait=1&after='+after,key)
    if(phase==='ended'){
      if(!quiet)console.log(JSON.stringify({result:obs.result,side,turns,kills:obs.self.kills,cs:obs.self.cs}))
      return obs
    }
    if(phase==='closed')throw Error('房主已关闭房间')
    if(!canPlay)continue
    if(!quiet&&(!last||last!==obs.self.kills+'-'+obs.self.cs)){
      last=obs.self.kills+'-'+obs.self.cs
      console.log(side,obs.time+'s',obs.self.kills+' 击杀',obs.self.cs+' 补刀')
    }
    onTurn?.(obs)
    const action=await decide(obs)
    try{
      await request(base+'/action',key,{tick,action})
    }catch(error){if(error.status===409)continue;throw error}
    turns++
    after=tick
  }
}
export async function resolvePolicy(name){
  if(['codex','neon'].includes(name))return policies[name]
  if(name.endsWith('.json'))return bookFromFile(name)
  if(['rush','steady','farm'].includes(name))return o=>baseline(o,name)
  const m=await import(pathToFileURL(path.resolve(name)).href)
  if(typeof m.default!=='function')throw Error('策略模块需要 export default function decide(obs)')
  return m.default
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const [link,policy]=process.argv.slice(2)
  if(!link||!policy){
    console.log("node bench/play.mjs 'http://127.0.0.1:4180/api/rooms/房间号#本方凭证' codex")
    process.exit(1)
  }
  try{console.log('准备接入，等待房主开始');await play(link,await resolvePolicy(policy))}
  catch(e){console.error(e.message);process.exitCode=1}
}
