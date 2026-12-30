// Assert a 180-degree rotation and a seat swap at every decision boundary.
// Action labels and IDs are compared as well as the game result.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {opposite,VERSION} from '../public/src/rules.js'
const read=file=>JSON.parse(readFileSync(file))
const neg=n=>n===0?0:-n
export function rotateAction(a){
 if(a==null)return a
 const out={...a}
 for(const k of ['move','aim'])if(a[k])out[k]=a[k].map(neg)
 if(a.attack)out.attack=a.attack.replace(/^(blue|red)/,team=>opposite(team))
 return out
}
export function paired(a,b){
 assert.equal(a.version,VERSION);assert.equal(b.version,VERSION)
 assert.equal(a.players.blue,b.players.red);assert.equal(a.players.red,b.players.blue)
 assert.equal(a.config.hero,b.config.hero);assert.equal(a.config.seed,b.config.seed)
 assert.equal(a.frames.length,b.frames.length)
 for(const [i,[tick,x,y]] of a.frames.entries()){
   const [tickB,u,v]=b.frames[i]
   assert.equal(tick,tickB)
   assert.deepEqual(rotateAction(x),v,'蓝方镜像动作不一致，帧 '+tick)
   assert.deepEqual(rotateAction(y),u,'红方镜像动作不一致，帧 '+tick)
 }
 assert.equal(a.ticks,b.ticks)
 assert.deepEqual(a.score.map(o=>({...o,side:opposite(o.side)})).reverse(),b.score)
 assert.deepEqual({...a.result,winner:a.result.winner==='draw'?'draw':opposite(a.result.winner)},b.result)
 return a.frames.length*2
}
export function verifyPairs(dir){
 const list=read(join(dir,'index.json')),pairs=list.filter(r=>!r.swapped)
 assert.equal(pairs.length*2,list.length)
 const ids=new Set(list.map(r=>r.file))
 assert.equal(ids.size,list.length)
 let count=0
 for(const row of pairs){
   const second=row.file.replace('-A.json','-B.json')
   assert.ok(ids.has(second)&&second!==row.file)
   try{count+=paired(read(join(dir,row.file)),read(join(dir,second)))}
   catch(e){throw new Error(row.file+'　'+e.message,{cause:e})}
 }
 return {pairs:pairs.length,comparisons:count}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 for(const dir of process.argv.length>2?process.argv.slice(2):['public/matches','public/holdout']){
  const result=verifyPairs(dir)
  console.log(dir, result.pairs, '组换边',result.comparisons,'次动作镜像对照一致，比分与时长相同')
 }
}
