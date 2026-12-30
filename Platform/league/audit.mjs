import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {schedule,schedules,verifyGame} from './competition.mjs'
import {disciplines,board,overall} from '../web/league-stats.js'

const digest=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex')

// Independent of wins and losses. The fixed roster order includes a reserved
// slot for a model without a submission, so later IDs do not get renumbered.
export function checkSchedule(catalog){
 const {models,rows}=catalog
 const roster=Object.fromEntries(models.map(m=>[m.id,m]))
 const active=models.filter(m=>!m.unavailable)
 const ids=active.map(m=>m.id)
 const expected=new Map()
 for(const game of Object.keys(schedules)){
   for(const match of schedule(game,roster,ids))expected.set(match.id,match)
 }
 const arcPairs=new Map()
 for(const row of rows){
   if(row.game==='arc'){
     const pair=Object.values(row.players).sort().join('\0')
     arcPairs.set(pair,(arcPairs.get(pair)||0)+1)
     continue
   }
   const {id,game,map,seed,players}=row
   assert.deepEqual({id,game,map,seed,players},expected.get(id),id)
   expected.delete(id)
 }
 assert.equal(expected.size,0,'存在缺失场次')
 assert.equal(arcPairs.size,active.length*(active.length-1)/2,'炮战没有覆盖全部对手')
 for(const n of arcPairs.values())assert.equal(n,2,'每对炮手各执先手一局')
 const size={}
 for(const g of disciplines){
   const list=board(rows,g)
   assert.equal(list.length,active.length,g)
   assert.ok(list.every(x=>x.played===list[0].played&&x.first===x.second),g)
   assert.ok(Math.abs(list.reduce((v,r)=>v+r.rate,0)-active.length/2)<1e-8,g)
   size[g]=rows.filter(r=>r.game===g).length
 }
 const total=overall(rows,models.map(m=>m.name))
 assert.equal(total.filter(r=>r.rank!=null).length,active.length)
 return {size,total}
}

export function inspect(batch,{quick=false}={}){
 const books=new Map(),variants=new Set()
 let turns=0,attempts=0,recomputed=0
 const {size,total}=checkSchedule(batch.catalog)
 for(const row of batch.catalog.rows){
   const {game,map,id}=row
   const {tape}=batch.get(id)
   const key=game+'-'+map
   if(!quick||game==='arc'||!variants.has(key)){
     verifyGame(row,tape)
     recomputed++
   }
   variants.add(key)
   if(game==='arc'){
     turns+=tape.actions.length
     for(const entry of tape.decisions)attempts+=entry.attempts
   }else{
     if(game==='tide')assert.ok(tape.result.time>=900&&tape.result.time<=1200,id)
     for(const [side,player] of Object.entries(tape.players)){
       const tag=[player,game,game==='lane'?map:''].join('/')
       const hash=digest(tape.tactics[side])
       if(books.has(tag))assert.equal(books.get(tag),hash,'重复使用的策略发生变化 '+tag)
       else books.set(tag,hash)
     }
   }
 }
 assert.equal(books.size,batch.catalog.models.filter(m=>!m.unavailable).length*6)
 return {size,total,books,turns,attempts,recomputed}
}
