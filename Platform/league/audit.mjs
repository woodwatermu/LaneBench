import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {schedule,schedules,verifyGame} from './competition.mjs'
import {liveSchedule,turnPrompts,strategyPrompt} from './season-one.mjs'
import {disciplines,board,overall} from '../web/league-stats.js'

const fingerprint=text=>createHash('sha256').update(text).digest('hex')
const digest=value=>fingerprint(JSON.stringify(value))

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
 for(const match of liveSchedule(models))expected.set(match.id,match)
 const arcPairs=new Map(),arcSeeds=new Map()
 for(const row of rows){
   if(row.game==='arc'){
     const pair=Object.values(row.players).sort().join('\0')
     if(!arcSeeds.has(row.seed))arcSeeds.set(row.seed,new Set())
     const round=arcSeeds.get(row.seed)
     assert.ok(!round.has(row.players.blue),row.id)
     round.add(row.players.blue)
     arcPairs.set(pair,(arcPairs.get(pair)||0)+1)
   }
   const {id,game,map,seed,players}=row
   assert.deepEqual({id,game,map,seed,players},expected.get(id),id)
   expected.delete(id)
 }
 assert.equal(expected.size,0,'存在缺失场次')
 assert.equal(arcPairs.size,active.length*(active.length-1)/2,'炮战没有覆盖全部对手')
 for(const n of arcPairs.values())assert.equal(n,2,'每对炮手各执先手一局')
 for(const round of arcSeeds.values())assert.equal(round.size,active.length,'所有模型每轮都应先手一次')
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

export function inspect(batch,receipts,{quick=false}={}){
 const books=new Map(),variants=new Set()
 let turns=0,attempts=0,recomputed=0
 const {size,total}=checkSchedule(batch.catalog)
 const {strategies,turns:turnReceipts}=receipts
 assert.equal(receipts.version,1)
 assert.equal(receipts.season,batch.catalog.id)
 const moves=new Map(turnReceipts.map(m=>[m.id+'/'+m.turn,m]))
 assert.equal(moves.size,turnReceipts.length)
 for(const r of [...strategies,...turnReceipts]){
   const player=batch.catalog.models.find(m=>m.name===r.name&&!m.unavailable)
   assert.equal(r.model,player.id)
   assert.equal(r.effort,player.effort)
   assert.ok(['api','cli'].includes(r.source))
   if(r.source==='api')assert.equal(r.returnedModel,player.id)
   if(r.attempts===1)assert.equal(r.inputSha256,r.originalInputSha256)
   assert.match(r.inputSha256,/^[0-9a-f]{64}$/)
   assert.match(r.outputSha256,/^[0-9a-f]{64}$/)
   assert.ok(Number.isSafeInteger(r.ms)&&r.ms>=0&&Number.isSafeInteger(r.attempts)&&r.attempts>0)
 }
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
     const prompts=turnPrompts(tape)
     turns+=tape.actions.length
     for(const entry of tape.decisions){
       const key=id+'/'+entry.turn
       const record=moves.get(key)
       assert.ok(record,key)
       assert.equal(record.originalInputSha256,fingerprint(prompts[entry.turn-1]),key)
       assert.equal(record.side,entry.side)
       assert.equal(record.name,tape.players[entry.side])
       assert.equal(record.attempts,entry.attempts)
       assert.equal(record.ms,entry.ms)
       assert.equal(record.actionSha256,digest(entry.action))
       attempts+=entry.attempts
       moves.delete(key)
     }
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
 assert.equal(moves.size,0)
 const pending=new Map(books)
 for(const receipt of strategies){
   const key=[receipt.name,receipt.game,receipt.hero||''].join('/')
   assert.ok(pending.has(key),key)
   assert.equal(receipt.originalInputSha256,fingerprint(strategyPrompt(receipt.game,receipt.hero)),key)
   assert.equal(receipt.bookSha256,pending.get(key))
   pending.delete(key)
 }
 assert.equal(pending.size,0,'缺少固定策略的调用记录')
 return {size,total,books,turns,attempts,recomputed}
}
