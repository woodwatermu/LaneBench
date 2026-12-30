import {readFileSync} from 'node:fs'
import {policy,playRound} from './common.mjs'
import {join} from 'node:path'
const choose={'Codex':policy('codex'),'Gemini Neon':policy('neon')}
for(const dir of ['public/matches','public/holdout','public/challenge']){
 const list=JSON.parse(readFileSync(join(dir,'index.json')))
 let decisions=0
 for(const job of list){
  const tape=JSON.parse(readFileSync(join(dir,job.file)))
  const fresh=await playRound(job,job.players,s=>choose[job.players[s.side]](s))
  if(JSON.stringify(fresh)!==JSON.stringify(tape))throw Error('复算不一致 · '+job.file)
  decisions+=tape.actions.length
 }
 console.log(dir,list.length,'局',decisions,'次行动与行为书输出完全一致')
}
