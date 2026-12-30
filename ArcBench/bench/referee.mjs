// Referee for two separate controller processes on the same machine.
// Only the player to act receives a snapshot, the opponent's book is never sent.
import {createServer} from 'node:http'
import {randomBytes} from 'node:crypto'
import {writeFileSync,mkdirSync,renameSync,unlinkSync} from 'node:fs'
import {join} from 'node:path'
import {schedule,seeds,names,playRound} from './common.mjs'
import {action} from '../public/src/engine.js'
const [folder='.matches/league-'+Date.now(),accessDir=join(folder,'.seats'),seedString=seeds.join(',')]=process.argv.slice(2)
mkdirSync(folder,{recursive:true});mkdirSync(accessDir,{recursive:true,mode:0o700})
const save=(file,value,mode=0o644)=>{writeFileSync(file+'.part',JSON.stringify(value),{mode});renameSync(file+'.part',file)}
const players=['codex','neon'],keys=players.map(()=>randomBytes(20).toString('hex'))
let current=null,serial=0,done=false,closed=new Set(),signal
const send=(res,data,status=200)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data))}
const waiting=new Map()
function next(){
 for(const [k,r] of waiting){
   if(done){send(r,{done});waiting.delete(k);closed.add(k);if(closed.size===2)signal?.()}
   else if(current&&current.player===k){send(r,{id:current.id,state:current.state});waiting.delete(k)}
 }
}
const server=createServer(async(req,res)=>{
 const k=keys.findIndex(token=>req.headers.authorization==='Bearer '+token)
 if(k<0||req.headers.origin)return send(res,{error:'拒绝访问'},403)
 if(req.method==='GET'&&req.url==='/next'){
    if(waiting.has(k))send(waiting.get(k),{pending:true})
    waiting.set(k,res);res.on('close',()=>{if(waiting.get(k)===res)waiting.delete(k)})
    const timer=setTimeout(()=>{if(waiting.get(k)===res){waiting.delete(k);send(res,{pending:true})}},8000)
    res.on('close',()=>clearTimeout(timer))
    next();return
 }
 if(req.method==='POST'&&req.url==='/act'){
   try{
     let b='';for await(const chunk of req){b+=chunk;if(b.length>4096)throw Error('动作过大')}
     const a=JSON.parse(b)
     if(!current||current.player!==k||current.id!==a.id)return send(res,{error:'不是当前回合'},409)
     const move=action(current.state,a.move)
     const resolve=current.resolve
     current=null
     send(res,{accepted:true});resolve(move)
   }catch(e){send(res,{error:e.message},400)}
   return
 }
 send(res,{error:'未知请求'},404)
})
await new Promise(ok=>server.listen(0,'127.0.0.1',ok))
const route='http://127.0.0.1:'+server.address().port
const login=k=>join(accessDir,players[k]+'.json')
const rounds=[]
try{
 for(let k=0;k<2;k++)save(login(k),{route,key:keys[k]},0o600)
 console.log('参赛接口已开启，等待两位选手接入')
 for(const job of schedule(seedString.split(',').map(Number))){
   const {swapped,file}=job,index={blue:+swapped,red:+!swapped}
   const roster={blue:names[players[index.blue]],red:names[players[index.red]]}
   const decide=state=>new Promise((resolve,reject)=>{
     const timeout=setTimeout(()=>reject(Error('回合超时，比赛未计分')),30*60*1000)
     current={id:++serial,player:index[state.side],state,resolve:m=>{clearTimeout(timeout);resolve(m)}}
     next()
   })
   const tape=await playRound(job,roster,decide)
   const {score}=tape
   rounds.push({...job,players:roster,score})
   save(join(folder,file),tape)
   save(join(folder,'index.json'),rounds)
   console.log(rounds.length,file,roster[score.result.winner]||'平局',score.result.reason,score.result.turn,score.blue.hp,score.red.hp,'verified')
 }
 done=true
 await new Promise(ok=>{
   let timeout=setTimeout(ok,3000)
   signal=()=>{clearTimeout(timeout);ok()}
   next()
 })
 console.log('完赛',rounds.length,'局',serial,'发')
}finally{
 for(let k=0;k<2;k++)try{unlinkSync(login(k))}catch{}
 server.closeAllConnections();server.close()
}
