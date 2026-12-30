// Paired control. Run each book against a restricted copy of itself.
// A restriction only filters position choices. The facts, scoring, move
// candidates of the other seat, 4800 samples and seed schedule stay unchanged.
import {readFileSync} from 'node:fs'
import {compile} from '../public/src/strategy.js'
import {schedule,playRound} from './common.mjs'
import assert from 'node:assert/strict'
const challenge=process.argv.includes('--challenge')
const seeds=challenge?Array.from({length:30},(_,i)=>2001+i):undefined
const table=[]
for(const who of ['codex','neon']){
 const book=JSON.parse(readFileSync(new URL('../public/strategies/'+who+'.json',import.meta.url)))
 for(const control of ['ground','stationary']){
  const copy=structuredClone(book)
  for(const rule of copy.rules){
   delete rule.flights
   if(control==='stationary')rule.moves=rule.moves.filter(v=>v===0)
  }
  copy.rules=copy.rules.filter(r=>r.moves.length>0)
  const actors={full:compile(book),limited:compile(copy)}
  const row={book:who,control,full:0,limited:0,draw:0,fullBlue:0,fullRed:0,...(challenge?{bastion:0}:{harbor:0,ridge:0,rift:0})}
  for(const job of schedule(seeds,challenge?['bastion']:undefined)){
   const players=job.swapped?{blue:'limited',red:'full'}:{blue:'full',red:'limited'}
   const t=await playRound(job,players,state=>{
    const id=players[state.side]
    const a=actors[id](state)
    if(id==='limited')assert.ok(!a.fly&&(control==='ground'||!a.move))
    return a
   })
   const side=t.score.result.winner
   const winner=players[side]??'draw'
   row[winner]++
   if(winner==='full'){
     row[job.map]++
     row[side==='blue'?'fullBlue':'fullRed']++
   }
  }
  table.push(row)
 }
}
console.log(JSON.stringify(table,null,2))
