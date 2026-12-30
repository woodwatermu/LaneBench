import {createHash} from 'node:crypto'
import {readFileSync,mkdirSync,openSync,closeSync,writeFileSync,readSync,renameSync,statSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {gzipSync,gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {disciplines,fixtures} from '../web/league-stats.js'

export const dataRoot=fileURLToPath(new URL('./data/',import.meta.url))
const json=path=>JSON.parse(readFileSync(path,'utf8'))
const digest=buf=>createHash('sha256').update(buf).digest('hex')
const known=id=>/^s1-(?:lane|arc|tide|deck|drop)-[a-z\d-]{1,72}$/.test(id)
function checkRoster(models,rows){
 const active=new Set(models.filter(x=>!x.unavailable).map(x=>x.name))
 assert.equal(new Set(models.map(m=>m.name)).size,models.length)
 assert.equal(new Set(models.map(m=>m.id)).size,models.length)
 for(const m of models)assert.ok(m.name?.trim()&&m.id?.trim()&&m.effort?.trim())
 for(const row of rows){
   assert.ok(known(row.id)&&row.id.startsWith('s1-'+row.game+'-'))
   for(const name of Object.values(row.players))assert.ok(active.has(name))
 }
 assert.equal(fixtures(rows).pending.length,0,'不完整的换边组或轮转组')
}
const pathFor=(folder,key)=>join(folder,key+'.jsonl.gz')

// Each member is one complete replay. gzip -dc also reads the entire season
// of one game as ordinary JSON Lines. Byte ranges avoid decoding other games.
export function publish(folder,models,games){
 mkdirSync(folder,{recursive:true})
 const offsets=[],rows=[]
 const stages=[]
 for(const game of disciplines){
   const path=pathFor(folder,game)
   const list=games.filter(m=>m.game===game)
   if(!list.length)continue
   const file=openSync(path+'.part','w')
   let offset=0
   try{
     for(const match of list){
       const {id,map,seed}=match,tape=match.load()
       assert.ok(known(id)&&id.startsWith('s1-'+game+'-'))
       assert.deepEqual(tape.players,match.players)
       assert.equal(tape.seed??tape.config?.seed,seed)
       assert.equal(tape.map??tape.config?.hero,map)
       const result=game==='arc'?tape.score.result:tape.result
       const row={id,game,map,seed,players:tape.players,result}
       if(game==='drop')row.places=Object.fromEntries(Object.entries(tape.score).map(([k,v])=>[k,v.place]))
       const raw=Buffer.from(JSON.stringify(tape)+'\n')
       const packed=gzipSync(raw,{level:7})
       writeFileSync(file,packed)
       rows.push(row)
       offsets.push([offset,packed.length,digest(raw)])
       offset+=packed.length
     }
   }finally{closeSync(file)}
   stages.push(path)
 }
 checkRoster(models,rows)
 const catalog={version:1,models,rows}
 const id=digest(JSON.stringify({catalog,offsets})).slice(0,16)
 const index=join(folder,'index.json')
 writeFileSync(index+'.part',JSON.stringify({...catalog,id,offsets})+'\n')
 for(const p of stages)renameSync(p+'.part',p)
 renameSync(index+'.part',index)
 return {id,rows:rows.length}
}
export function season(folder=dataRoot){
 const {version,id,models,rows,offsets}=json(join(folder,'index.json'))
 assert.ok(version===1&&rows.length===offsets.length)
 assert.equal(id,digest(JSON.stringify({catalog:{version,models,rows},offsets})).slice(0,16))
 const byId=new Map(rows.map((row,i)=>[row.id,i]))
 checkRoster(models,rows)
 function get(key){
   if(!known(key)||!byId.has(key))return null
   const i=byId.get(key),row=rows[i],[start,length,hash]=offsets[i]
   const file=openSync(pathFor(folder,row.game),'r')
   const part=Buffer.alloc(length)
   try{assert.equal(readSync(file,part,0,length,start),length)}finally{closeSync(file)}
   const raw=gunzipSync(part)
   assert.equal(digest(raw),hash,'回放摘要不符')
   const tape=JSON.parse(raw)
   assert.deepEqual(tape.players,row.players)
   assert.equal(tape.seed??tape.config?.seed,row.seed)
   assert.equal(tape.map??tape.config?.hero,row.map)
   if(row.game==='drop')assert.deepEqual(row.places,Object.fromEntries(Object.entries(tape.score).map(([k,v])=>[k,v.place])))
   assert.deepEqual(tape.format==='arc-bench'?tape.score.result:tape.result,row.result)
   return {...row,tape,builtIn:true,league:id}
 }
 return {catalog:{version,id,models,rows},get}
}
export function seasonReader(folder=dataRoot){
 let memo,stamp
 return ()=>{
   const s=statSync(join(folder,'index.json'),{throwIfNoEntry:false})
   if(!s)return null
   const current=[s.ino,s.size,s.mtimeMs].join('-')
   if(!memo||current!==stamp){memo=season(folder);stamp=current}
   return memo
 }
}
