import {test} from 'node:test'
import {setTimeout as wait} from 'node:timers/promises'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {once} from 'node:events'
import {createApp} from '../../LaneBench/server.mjs'
import {dashboard} from '../../评测资料/本机展台.mjs'
import {example} from '../agents.mjs'
import {replay} from '../../ArcBench/public/src/engine.js'
import {Replay} from '../../LaneBench/public/src/replay.js'

async function setup(t){
 const app=createApp({archive:null,dashboard})
 const base=await app.listen()+'/bench/'
 t.after(()=>app.close())
 const native=name=>({name,protocol:'agent',endpoint:base+'agents/'+name})
 const create=async(changes={})=>{
   const body={game:'arc',map:'bastion',seed:2007,blue:native('alpha'),red:native('beta'),...changes}
   const r=await fetch(base+'api/matches',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
   assert.equal(r.status,201)
   const {id,token}=await r.json()
   const url=base+'api/matches/'+id
   const get=async(path='',payload)=>{
     const r=await fetch(url+path,{method:payload?'POST':'GET',
       headers:{'Content-Type':'application/json',authorization:'Bearer '+token},
       body:payload?JSON.stringify(payload):undefined})
     assert.ok(r.ok,path+' '+r.status)
     return r.json()
   }
   const until=async phase=>{
     for(let i=0;i<250;i++){
       const q=await get()
       if(q.phase===phase)return q
       if(['done','unscored','retry','stopped'].includes(q.phase))assert.equal(q.phase,phase)
       await wait(40)
     }
     assert.fail('未进入目标状态 '+phase)
   }
   return {url,token,get,until}
 }
 return {base,create,native}
}

test('平台和三维资源从本机加载，拒绝异源写入与非 JSON 请求',async t=>{
 const {base}=await setup(t)
 const r=await fetch(base)
 assert.equal(r.status,200)
 assert.match(await r.text(),/GameBench/)
 for(const f of ['arc/vendor/three.module.min.js','arc/src/view.js','arc/shared/sculpt.js','lane.webp','arc.webp','showcase/index.json','media.json']){
   const q=await fetch(base+f,{method:'HEAD'})
   assert.equal(q.status,200,f)
 }
 for(const [headers,code] of [[{origin:'https://outside.invalid'},403],[{'content-type':'text/plain'},415]]){
   const r=await fetch(base+'api/matches',{method:'POST',body:'{}',headers})
   assert.equal(r.status,code)
 }
 assert.equal((await fetch(base+'server.mjs')).status,404)
})

test('两种游戏可从启动到结算，需凭证读取对局，结果可以独立复核',async t=>{
 const {create,base}=await setup(t)
 for(const [game,map] of [['lane','ranger'],['arc','harbor']]){
   const {url,token,get,until}=await create({game,map,seed:421})
   assert.equal((await fetch(url)).status,404)
   const end=await until('done'),tape=await get('/tape')
   assert.deepEqual(end.players,{blue:'alpha',red:'beta'})
   const pub=JSON.stringify([end,tape])
   for(const word of [token,base,'endpoint','authorization','"key"'])assert.ok(!pub.includes(word))
   if(game==='lane'){
     assert.deepEqual(tape.result,end.result)
     assert.ok(new Replay(tape).verify())
   }else{
     assert.equal(end.journal.length,end.result.turn)
     assert.deepEqual(replay(tape).final.result,end.result)
   }
 }
})

test('认证失败可在本局修复，暂停在回合边界生效，停止后不再发起请求',async t=>{
 const {create,native}=await setup(t)
 let requests=0
 const agent=createServer(async(req,res)=>{
   const parts=[]
   for await(const c of req)parts.push(c)
   const job=JSON.parse(Buffer.concat(parts))
   requests++
   if(!req.headers.authorization){res.writeHead(401);res.end('private');return}
   await wait(180)
   if(!res.destroyed)res.end(JSON.stringify(example(0,job)))
 })
 agent.listen(0,'127.0.0.1')
 await once(agent,'listening')
 t.after(()=>{agent.close();agent.closeAllConnections()})
 const blue={...native('original'),endpoint:'http://127.0.0.1:'+agent.address().port+'/turn'}
 const {get,until}=await create({blue,red:{...blue,name:'second',key:'test'}})
 const failed=await until('retry')
 assert.match(failed.stats.blue.error,/401/)
 assert.doesNotMatch(failed.stats.blue.error,/private/)
 assert.equal(failed.journal.length,0)
 await get('/retry',{blue:{...blue,key:'test',name:'changed'}})
 await get('/pause',{})
 const paused=await until('paused')
 assert.equal(paused.journal.length,1)
 assert.equal(paused.players.blue,'original')
 assert.equal(paused.journal[0].attempts,2)
 assert.equal(requests,2)
 await get('/resume',{})
 await wait(55)
 assert.equal((await get('/stop',{})).phase,'stopped')
 await wait(240)
 assert.equal(requests,3)
 assert.equal((await get()).journal.length,1)
})
