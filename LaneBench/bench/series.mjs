import {createApp} from '../server.mjs'
import {request,play,resolvePolicy} from './play.mjs'
import {Replay} from '../public/src/replay.js'
import {HEROES} from '../public/src/rules.js'
import {pathToFileURL} from 'node:url'
import {mkdirSync,writeFileSync} from 'node:fs'
import path from 'node:path'
export async function duel(base,config,agents){
  const {id,keys,hostToken}=await request(base+'/api/rooms',null,{...config,blue:'external',red:'external'})
  const route=base+'/api/rooms/'+id
  await request(route+'/control',hostToken,{op:'start'})
  const drive=async(side)=>play(route+'#'+keys[side],agents[side],{quiet:true})
  await Promise.all([drive('blue'),drive('red')])
  const tape=await request(route+'/replay')
  if(!new Replay(tape).verify())throw Error('对局回放校验失败 '+id)
  await request(route+'/control',hostToken,{op:'close'})
  return tape
}
export async function series({players,policies,seeds,heroes,folder,onRound}){
  const app=createApp({fast:true,archive:null})
  const base=await app.listen()
  const records=[]
  if(folder)mkdirSync(folder,{recursive:true})
  try{
    for(const hero of heroes)for(const seed of seeds)for(const swapped of [false,true]){
      const blue=Number(swapped),red=1-blue
      const config={hero,seed,players:{blue:players[blue],red:players[red]}}
      const tape=await duel(base,config,{blue:policies[blue],red:policies[red]})
      const {result,score,players:roster,ticks}=tape
      const file=[hero,seed,swapped?'B':'A'].join('-')+'.json'
      const rec={hero,seed,swapped,players:roster,result,ticks,score,file}
      records.push(rec)
      if(folder)writeFileSync(path.join(folder,file),JSON.stringify(tape))
      onRound?.(rec)
      app.rooms.delete(tape.id)
    }
    if(folder)writeFileSync(path.join(folder,'index.json'),JSON.stringify(records,null,2))
  }finally{app.close()}
  return records
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const args=process.argv.slice(2)
  const names=[args[0]||'codex',args[1]||'neon']
  const policies=await Promise.all(names.map(resolvePolicy))
  const players=names.map(p=>p==='codex'?'Codex':p==='neon'?'Gemini Neon':path.basename(p,path.extname(p)))
  const seeds=(args[2]||'37').split(',').map(Number)
  const folder=args[3]||'.matches/series-'+Date.now()
  const result=await series({players,policies,seeds,heroes:Object.keys(HEROES),folder,
    onRound:({hero,seed,players:p,result:r,score})=>console.log(HEROES[hero].role,seed,p.blue,'vs',p.red,p[r.winner]||'平局',r.reason,r.time+'s',score.map(a=>a.kills+' / '+a.cs).join(' — '))})
  console.log('已复验 '+result.length+' 局，动作记录位于 '+folder)
}
