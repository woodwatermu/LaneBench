// Standalone audit of book decisions. No HTTP fixture data or model calls needed.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {Game,observe} from '../public/src/game.js'
import {HEROES,SIDES} from '../public/src/rules.js'
import {Replay,createTape,appendFrame} from '../public/src/replay.js'
import {policies} from './book.mjs'
const who={'Codex':'codex','Gemini Neon':'neon'}
export function run(config,players){
 const game=new Game(config),tape=createTape(game,players)
 const choose=Object.fromEntries(SIDES.map(k=>[k,policies[who[players[k]]]]))
 while(!game.result){
   if(game.time>3600)throw Error('一小时内未分出胜负')
   const actions={}
   if(game.tick%config.decision===0){
     const snapshot=game.state()
     for(const side of SIDES)actions[side]=choose[side](observe(snapshot,side))
   }
   appendFrame(game,tape,actions)
 }
 return tape
}
export function verifyDecisions(tape){
 const expected=run(tape.config,tape.players)
 for(const field of ['ticks','result','score','frames','events']){
   if(JSON.stringify(tape[field])!==JSON.stringify(expected[field]))throw Error('行为书复算不符 · '+field)
 }
 return true
}
export function challenge(folder,seeds){
 mkdirSync(folder,{recursive:true})
 const all=[]
 for(const hero of Object.keys(HEROES))for(const seed of seeds)for(const swapped of [false,true]){
   const players=swapped?{blue:'Gemini Neon',red:'Codex'}:{blue:'Codex',red:'Gemini Neon'}
   const file=hero+'-'+seed+'-'+(swapped?'B':'A')+'.json'
   const tape=run({hero,seed,blue:'external',red:'external',decision:10},players)
   tape.id='extra-'+file.slice(0,-5)
   if(!new Replay(tape).verify())throw Error('回放复验失败 · '+file)
   const {result,score,ticks}=tape
   all.push({hero,seed,swapped,players,result,score,ticks,file})
   writeFileSync(join(folder,file),JSON.stringify(tape))
   console.log(file,players[result.winner]||'平局',result.reason,result.time)
 }
 writeFileSync(join(folder,'index.json'),JSON.stringify(all,null,2))
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [op,folder]=process.argv.slice(2)
 if(op==='challenge')challenge(folder||'.matches/holdout-'+Date.now(),Array.from({length:20},(_,i)=>1001+i))
 else{
   const sets=folder?[folder]:['public/matches','public/holdout']
   for(const dir of sets){
     let turns=0
     const list=JSON.parse(readFileSync(join(dir,'index.json')))
     for(const {file} of list){
       const tape=JSON.parse(readFileSync(join(dir,file)))
       verifyDecisions(tape)
       turns+=tape.frames.length
     }
     console.log(dir,list.length,'局',turns*2,'次行动与行为书输出完全一致')
   }
 }
}
