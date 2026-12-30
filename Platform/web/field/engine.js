import {cards,treeFor,isField} from './catalog.js'
import {sideKeys} from './core.js'
import {tide} from './tide.js'
import {deck} from './deck.js'
import {drop} from './drop.js'
const create={tide,deck,drop}
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
function requireTrue(test){if(!test)throw Error('对局参数或战报与当前规则不符')}
export function createGame(input){
 const {game,map,seed,tactics,players,human=false}=input
 requireTrue(isField(game)&&Object.hasOwn(cards[game].map,map)&&Number.isInteger(seed)&&seed>0&&seed<=2147483647)
 const ids=Object.keys(players)
 requireTrue(same(ids,sideKeys(ids.length))&&ids.length>=2&&ids.length<=(cards[game].maxSeats||2))
 const plans=Object.fromEntries(ids.map(k=>[k,human&&k==='blue'?null:treeFor(game,tactics[k])]))
 return create[game]({game,map,seed,human},plans)
}
export function seal(s,players,inputs){
 if(!s.result)throw Error('对局还未结束')
 const tactics=Object.fromEntries(s.keys.map(k=>[k,s.plans[k]?.book||null]))
 return {format:'gamebench',version:1,game:s.game,map:s.map,seed:s.seed,players,tactics,
  ...(!s.plans.blue?{human:true,inputs}:{}),ticks:s.tick,events:s.events.length,score:s.score(),result:s.result}
}
function runner(input,record=false){
 const s=createGame(input),frames=[]
 let cursor=0
 const factor=s.game==='tide'||s.game==='drop'?2:1
 const rules=cards[s.game]
 const max=rules.hz*1200
 if(record)frames.push(s.frame())
 function next(){
  const row=input.human?input.inputs?.[cursor]:null
  const action=row&&row[0]===s.tick+1?row[1]:null
  if(action)cursor++
  s.step(action)
  if(s.tick>max)throw Error('超出最长时限')
  if(record&&(s.tick%factor===0||s.result))frames.push(s.frame())
 }
 function end(){
   const tape=seal(s,input.players,input.inputs)
   if(input.format){
     requireTrue(input.format==='gamebench'&&input.version===1&&input.ticks===tape.ticks&&input.events===tape.events)
     requireTrue(same(tape.result,input.result)&&same(tape.score,input.score))
   }
   return {tape,frames,events:s.events,hz:s.hz/factor,world:record?s.world:undefined}
 }
 return {s,next,end}
}
// The server referees in a worker. A browser builds only one local timeline,
// yielding between batches to keep navigation and cancellation responsive.
export function simulate(input){
 const r=runner(input)
 while(!r.s.result)r.next()
 return r.end().tape
}
export async function film(input,progress=()=>{}){
 const r=runner(input,true)
 while(!r.s.result){
   const end=performance.now()+20
   do{r.next()}while(!r.s.result&&performance.now()<end)
   progress(Math.min(100,r.s.tick/input.ticks*100))
   if(!r.s.result)await new Promise(resolve=>setTimeout(resolve,0))
 }
 return r.end()
}
export function sample(film,time){
 const {frames,hz}=film
 const i=Math.max(0,Math.min(frames.length-1,Math.floor(time*hz+1e-6)))
 const a=frames[i],b=frames[i+1]||a
 const t=b.time===a.time?0:Math.max(0,Math.min(1,(time-a.time)/(b.time-a.time)))
 return [a,b,t]
}
export function windowEvents(list,start,end){
 let a=0,b=list.length
 while(a<b){const mid=(a+b)>>1;if(list[mid].time<start)a=mid+1;else b=mid}
 let last=a
 while(last<list.length&&list[last].time<=end)last++
 return list.slice(a,last)
}
