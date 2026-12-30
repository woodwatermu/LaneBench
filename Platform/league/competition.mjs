import assert from 'node:assert/strict'
import {Game,observe} from '../../LaneBench/public/src/game.js'
import {HZ,SIDES} from '../../LaneBench/public/src/rules.js'
import {compileBook} from '../../LaneBench/public/src/strategy.js'
import {createTape,appendFrame,Replay} from '../../LaneBench/public/src/replay.js'
import {replay} from '../../ArcBench/public/src/engine.js'
import {simulate} from '../web/field/engine.js'
import {cards} from '../web/field/catalog.js'
import {sideKeys} from '../web/field/core.js'

// A schedule is fixed before any result is read. Seat numbers are stable
// even if a model cannot participate in a particular game.
export const schedules={
 lane:{maps:['mage','warrior','ranger'],seeds:10,base:311001},
 tide:{maps:Object.keys(cards.tide.map),seeds:6,base:421001},
 deck:{maps:Object.keys(cards.deck.map),seeds:10,base:531001},
 drop:{maps:Object.keys(cards.drop.map),seeds:12,base:641001}
}
const seats=(ids,roster)=>Object.fromEntries(sideKeys(ids.length).map((side,i)=>[side,roster[ids[i]].name]))
export function schedule(game,roster,participants=Object.keys(roster)){
 const rule=schedules[game]
 const active=Object.keys(roster).filter(k=>participants.includes(k))
 assert.ok(rule&&active.length>=2&&active.length<=10)
 assert.equal(active.length,participants.length)
 assert.equal(new Set(active.map(k=>roster[k].name)).size,active.length)
 const list=[]
 for(const [mapIndex,map] of rule.maps.entries()){
   for(let i=0;i<rule.seeds;i++){
     const seed=rule.base+mapIndex*10000+i*101
     const add=(ids,leg,group)=>{
       const players=seats(ids,roster)
       const id=['s1',game,map,i+1,...group,leg].join('-')
       list.push({id,game,map,seed,players})
     }
     if(game==='drop'){
       // Seat permutations are balanced within each seed. Change neighbours
       // between seeds using a deterministic shuffle independent of the game.
       const order=[...active]
       let random=seed
       for(let j=order.length-1;j>0;j--){
         random=(Math.imul(1664525,random)+1013904223)>>>0
         const slot=random%(j+1)
         ;[order[j],order[slot]]=[order[slot],order[j]]
       }
       for(let j=0;j<order.length;j++)add(order.slice(j).concat(order.slice(0,j)),j+1,[])
     }else{
       for(const [a,first] of active.entries())for(const second of active.slice(a+1)){
         const group=[first,second].map(k=>Object.keys(roster).indexOf(k)+1)
         add([first,second],'a',group)
         add([second,first],'b',group)
       }
     }
   }
 }
 return list
}

export function compete(match,tactics){
 const {game,map,seed,players,id}=match
 assert.notEqual(game,'arc','炮战必须提交逐回合操作')
 if(game!=='lane')return simulate({game,map,seed,players,tactics})
 const choose=Object.fromEntries(SIDES.map(side=>[side,compileBook(tactics[side],map)]))
 const g=new Game({hero:map,seed,blue:'external',red:'external',decision:10,cs:100,kills:2})
 const tape=createTape(g,players,{id,tactics,onlyHero:map})
 while(!g.result&&g.tick<1800*HZ){
   const moves={}
   if(g.tick%g.config.decision===0){
     const state=g.state()
     for(const side of SIDES)moves[side]=choose[side](observe(state,side))
   }
   appendFrame(g,tape,moves)
 }
 if(!g.result)throw Error('中路对局超时，不能计分')
 return tape
}

export function verifyGame(match,tape){
 const {game,map,seed,players}=match
 assert.deepEqual(tape.players,players)
 if(game==='lane'){
   assert.equal(tape.config.hero,map)
   assert.equal(tape.config.seed,seed)
   assert.ok(new Replay(tape).verify(),match.id)
   // JSON recordings represent both -0 and +0 as 0 in movement vectors.
   // Compare the entire serialized timeline as well as the replayed score.
   const canonical=JSON.stringify(compete(match,tape.tactics),(_,value)=>{
     if(typeof value==='number')assert.ok(Number.isFinite(value))
     return value
   })
   assert.deepEqual(JSON.parse(canonical),tape)
 }else{
   assert.equal(tape.map,map)
   assert.equal(tape.seed,seed)
   if(game==='arc'){
     assert.equal(tape.version,3)
     assert.equal(tape.decisions.length,tape.actions.length)
     assert.ok(replay(tape).final.result)
   }else{
     assert.equal(tape.game,game)
     assert.deepEqual(simulate(tape),tape)
   }
 }
 return tape
}
