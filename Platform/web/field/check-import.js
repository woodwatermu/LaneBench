import {verifyExport} from './verify.js'
self.onmessage=async({data:file})=>{
 try{
   const replay=JSON.parse(await file.text())
   self.postMessage({tape:verifyExport(replay)})
 }catch(e){
   const error=e instanceof SyntaxError?'无法解析 JSON，请检查文件是否完整':
     e.constructor===Error?e.message:'无法读取这份战报'
   self.postMessage({error})
 }
}
