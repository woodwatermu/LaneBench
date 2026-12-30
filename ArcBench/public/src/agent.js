import {compile} from './strategy.js'
const policies={}
self.onmessage=({data})=>{
 const {id,state,name,book}=data
 try{
  if(!policies[name]||book)policies[name]=compile(book)
  self.postMessage({id,a:policies[name](state)})
 }catch(e){self.postMessage({id,error:e.message})}
}
