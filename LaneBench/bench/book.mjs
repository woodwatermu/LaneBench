import {readFileSync} from 'node:fs'
import {compileBook} from '../public/src/strategy.js'
export const bookFromFile=path=>compileBook(JSON.parse(readFileSync(path,'utf8')))
// Each CLI client loads just its own book. A local two-bot room loads both on demand.
export const policies=Object.create(null)
for(const key of ['codex','neon']){
 let compiled
 Object.defineProperty(policies,key,{enumerable:true,get(){
   return compiled??=bookFromFile(new URL('../public/strategies/'+key+'.json',import.meta.url))
 }})
}
