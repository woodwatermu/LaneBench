import {Worker,workerData,parentPort,isMainThread} from 'node:worker_threads'
import {simulate} from './web/field/engine.js'
if(!isMainThread&&workerData?.field){
 const tape=simulate(workerData.field)
 parentPort.postMessage(tape)
}
export function judge(field,signal){
 return new Promise((resolve,reject)=>{
   if(signal.aborted){reject(Error('对局已停止'));return}
   const worker=new Worker(new URL('./referee.mjs',import.meta.url),{
     workerData:{field},execArgv:[],resourceLimits:{maxOldGenerationSizeMb:180}
   })
   let done=false
   const stop=()=>{void worker.terminate()}
   const timeout=setTimeout(stop,55000)
   signal.addEventListener('abort',stop,{once:true})
   worker.once('message',result=>{done=true;resolve(result)})
   worker.once('error',reject)
   worker.once('exit',()=>{
     clearTimeout(timeout)
     signal.removeEventListener('abort',stop)
     if(!done)reject(Error('本机裁判任务结束'))
   })
 })
}
