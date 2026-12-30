import {readFileSync} from 'node:fs'
import {compile} from '../public/src/strategy.js'
import {resolve,createArchive as create,record,replay,MAPS} from '../public/src/engine.js'
export const seeds=[11,37,73,131,223,307,421,547,631,787]
export const names={codex:'Codex',neon:'Gemini Neon'}
export const asFile=(map,seed,swapped)=>[map,seed,swapped?'B':'A'].join('-')+'.json'
export function policy(name){
 const source=Object.hasOwn(names,name)?new URL('../public/strategies/'+name+'.json',import.meta.url):name
 return compile(JSON.parse(readFileSync(source,'utf8')))
}
export function schedule(roundSeeds=seeds,maps=Object.keys(MAPS)){
 const list=[]
 for(const map of maps)for(const seed of roundSeeds)for(const swapped of [false,true])list.push({map,seed,swapped,file:asFile(map,seed,swapped)})
 return list
}
export async function playRound({map,seed},players,decide){
 let s=create({map,seed})
 const actions=[]
 while(!s.result){
   const a=await decide(s)
   const r=resolve(s,a)
   actions.push(r.a)
   s=r.after
 }
 const tape=record({map,seed},players,actions,s)
 replay(tape)
 return tape
}
