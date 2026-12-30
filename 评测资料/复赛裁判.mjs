// Runs in a local Web Worker. Only JSON data crosses the worker boundary.
// Uses the same two public engines, book interpreters and replay formats as the games.
import {Game,observe} from '../LaneBench/public/src/game.js'
import {HEROES,HZ,SIDES} from '../LaneBench/public/src/rules.js'
import {compileBook} from '../LaneBench/public/src/strategy.js'
import {appendFrame,createTape,Replay} from '../LaneBench/public/src/replay.js'
import {compile} from '../ArcBench/public/src/strategy.js'
import {ARENAS,createArchive as create,resolve,record,replay} from '../ArcBench/public/src/engine.js'

function runLane({map,seed,agents,players,tactics}){
 const game=new Game({hero:map,seed,blue:'external',red:'external',decision:10,cs:100,kills:2})
 const tape=createTape(game,players,{id:'local-'+map+'-'+seed})
 // An imported pair may simply refuse to fight. This is an unscored stoppage.
 while(!game.result&&game.tick<1800*HZ){
  const actions={}
  if(game.tick%game.config.decision===0){
   const state=game.state()
   for(const side of SIDES)actions[side]=agents[side](observe(state,side))
  }
  appendFrame(game,tape,actions)
 }
 if(!game.result)return null
 if(!new Replay(tape).verify())throw Error('中路动作复核失败')
 if(tactics)tape.tactics=tactics
 return tape
}
function runArc({map,seed,agents,players,tactics}){
 let s=create({map,seed})
 const moves=[]
 while(!s.result){
  const q=resolve(s,agents[s.side](s))
  moves.push(q.a);s=q.after
 }
 const tape=record({map,seed},players,moves,s)
 replay(tape)
 if(tactics)tape.tactics=tactics
 return tape
}
function exactMirror(a,b){
 if(a==null||b==null)return a===b
 if(a.ticks!==b.ticks||a.frames.length!==b.frames.length)return false
 const twin=k=>k==='blue'?'red':k==='red'?'blue':k
 const rotate=a=>{
  const v={...a}
  for(const key of ['move','aim'])if(a[key])v[key]=a[key].map(n=>-n)
  if(a.attack)v.attack=a.attack.replace(/^(blue|red)/,twin)
  return v
 }
 if(a.result.winner!==twin(b.result.winner)||a.result.reason!==b.result.reason)return false
 return a.frames.every(([n,x,y],i)=>{
  const [j,u,v]=b.frames[i]
  return n===j&&JSON.stringify(rotate(x))===JSON.stringify(v)&&JSON.stringify(rotate(y))===JSON.stringify(u)
 })
}
async function packed(tape){
 if(!tape||typeof CompressionStream!=='function')return null
 const input=new Blob([JSON.stringify(tape)]).stream().pipeThrough(new CompressionStream('gzip'))
 const bytes=new Uint8Array(await new Response(input).arrayBuffer())
 if(bytes.length>650000)return null
 let str=''
 for(let i=0;i<bytes.length;i+=8192)str+=String.fromCharCode(...bytes.subarray(i,i+8192))
 return btoa(str)
}
function policy(person,lane,i){
 try{
  const b=person.book
  if(!b||typeof b.title!=='string'||!b.title.trim()||b.title.length>80)throw Error('请在 title 填写书名')
  return lane?compileBook(b):compile(b)
 }catch(e){throw Error((i===0?'甲方':'乙方')+'的行为书无法执行。'+e.message)}
}
export async function runSeries({game,people,shapes,seeds},emit){
 if(!['LaneBench','ArcBench'].includes(game))throw Error('游戏无效')
 const lane=game==='LaneBench'
 if(!Array.isArray(people)||people.length!==2)throw Error('需要两名参赛者')
 const choose=people.map((p,i)=>policy(p,lane,i))
 const valid=Object.keys(lane?HEROES:ARENAS)
 if(!Array.isArray(shapes)||!shapes.length||shapes.some(s=>!valid.includes(s)))throw Error('对战场景无效')
 if(!Array.isArray(seeds)||!seeds.length||seeds.length>(lane?20:100)||seeds.some(n=>!Number.isSafeInteger(n)||n<1||n>2147483647))throw Error('种子不符合范围')
 const custom=people.some(p=>p.custom)
 const total=shapes.length*seeds.length*2
 let n=0
 for(const map of shapes)for(const seed of seeds){
   let a=null
   for(const swapped of [false,true]){
    const left=+swapped,right=1-left
    const players={blue:people[left].name,red:people[right].name}
    const agents={blue:choose[left],red:choose[right]}
    const tactics=custom?{blue:people[left].book,red:people[right].book}:undefined
    const tape=(lane?runLane:runArc)({map,seed,agents,players,tactics})
    const result=tape?(lane?tape.result:tape.score.result):null
    const win=result?.winner,idx=!win?-2:win==='draw'?-1:win==='blue'?left:right
    const detail=!tape?[]:lane?tape.score.map(s=>s.cs+' 刀 / '+s.kills+' 杀'):[...['blue','red'].map(k=>tape.score[k].hp+' 生命 / 飞行 '+tape.score[k].flights+' 次')]
    if(swapped)detail.reverse()
    const mirror=swapped&&lane?exactMirror(a,tape):null
    if(!swapped)a=tape
    const link=await packed(tape)
    emit({kind:'game',map,seed,swapped,n:++n,total,detail,idx,reason:result?.reason,time:lane?result?.time:result?.turn,mirror,link,raw:tape?new Blob([JSON.stringify(tape)],{type:'application/json'}):null})
   }
 }
 emit({kind:'done',total})
}
if(typeof self!=='undefined'&&typeof document==='undefined'){
 self.onmessage=async({data})=>{
  try{await runSeries(data,status=>self.postMessage(status))}
  catch(e){self.postMessage({kind:'error',message:e.message})}
 }
}
