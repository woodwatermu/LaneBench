import {mkdirSync,writeFileSync} from 'node:fs'
import {names,policy,schedule,seeds,playRound} from './common.mjs'
import {join,basename} from 'node:path'
const [left='codex',right='neon',list=seeds.join(','),dir='.matches/series-'+Date.now(),maps]=process.argv.slice(2)
const agents=[policy(left),policy(right)],titles=[left,right].map(n=>names[n]||basename(n,'.json'))
const records=[]
mkdirSync(dir,{recursive:true})
for(const job of schedule(list.split(',').map(Number),maps?.split(','))){
 const {swapped,file}=job,players={blue:titles[+swapped],red:titles[+!swapped]}
 const tape=await playRound(job,players,s=>agents[+(swapped===(s.side==='blue'))](s))
 const {score}=tape
 records.push({...job,players,score})
 writeFileSync(join(dir,file),JSON.stringify(tape))
 console.log(file,players[score.result.winner]||'平局',score.result.reason,score.result.turn,score.blue.hp,score.red.hp)
}
writeFileSync(join(dir,'index.json'),JSON.stringify(records,null,2))
console.log(records.length+' 局已复验并存入 '+dir)
