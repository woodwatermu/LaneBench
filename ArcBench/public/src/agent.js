// Optional offline sparring in the manual practice room. The platform's
// remote seats are decided exclusively by Platform/matches.mjs.
import {spar} from './turn.js'
self.onmessage=({data:{id,state,name}})=>{
 try{
   if(state.version!==3||!['alpha','beta'].includes(name))throw Error('练习席位无效')
   self.postMessage({id,a:spar(state,+(name==='beta'))})
 }catch(e){self.postMessage({id,error:e.message})}
}
