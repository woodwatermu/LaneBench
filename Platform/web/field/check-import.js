import {verifyExport} from './verify.js'
import {verifyLane,verifyArc} from './duel-import.js'

async function restore(input){
 if(input?.format==='lane-bench')return verifyLane(input,await import('/src/duel.js'))
 if(input?.format==='arc-bench'){
   const [engine,turn]=await Promise.all([import('/bench/arc/src/engine.js'),import('/bench/arc/src/turn.js')])
   return verifyArc(input,engine,turn)
 }
 const tape=verifyExport(input)
 const {game,map,seed,result,players,human}=tape
 return {game,map,seed,result,players,human:!!human,tape}
}
self.onmessage=async({data:file})=>{
 try{
   self.postMessage(await restore(JSON.parse(await file.text())))
 }catch(e){
   const error=e instanceof SyntaxError?'无法解析 JSON，请检查文件是否完整':
     e.constructor===Error?e.message:'无法读取这份战报'
   self.postMessage({error})
 }
}
