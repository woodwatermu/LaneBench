import {test} from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {createServer} from 'node:http'
import {setTimeout as wait} from 'node:timers/promises'
import {profile,contact,example,laneTask,laneBook} from '../agents.mjs'
import {decide} from '../examples/agent.mjs'
import {Match,config} from '../matches.mjs'
import {attachedBooks} from '../../LaneBench/public/src/linked.js'
import {compileBook} from '../../LaneBench/public/src/strategy.js'
import {Replay} from '../../LaneBench/public/src/replay.js'
import {replay} from '../../ArcBench/public/src/engine.js'

async function server(t,fn){
 const log=[]
 const s=createServer(async(req,res)=>{
   const buffers=[]
   for await(const buf of req)buffers.push(buf)
   const call={url:req.url,headers:req.headers,job:JSON.parse(Buffer.concat(buffers))}
   log.push(call)
   const body=await fn(call,log,res)
   if(!res.destroyed&&!res.writableEnded&&body!==undefined)res.end(JSON.stringify(body))
 })
 s.listen(0,'127.0.0.1')
 await once(s,'listening')
 t.after(()=>{s.close();s.closeAllConnections()})
 return {url:'http://127.0.0.1:'+s.address().port,log}
}
const base={game:'arc',seed:2007,map:'bastion'}
const act={position:'stay',gun:'shell',power:76,guard:true,angle:33}
const job={kind:'turn',game:'arc',task:'只返回 JSON',side:'blue',turn:3,observation:{turn:3},world:{privateField:'native'}}
const secret='test-only-placeholder'
const send=(url,options={},signal=new AbortController().signal)=>contact(profile({endpoint:url,key:secret,...options},'blue'),job,signal)

test('四种协议经过真实 HTTP，分别处理路径、授权头与文本容器',async t=>{
 const {url,log}=await server(t,({url,job})=>{
   if(url==='/act')return {action:act}
   const text=JSON.stringify({action:act}),fence=String.fromCharCode(96).repeat(3)
   if(url==='/v1/chat/completions')return {choices:[{message:{content:fence+'json\n'+text+'\n'+fence}}]}
   if(url==='/v1/responses')return {output:[{type:'reasoning'},{type:'message',content:[{type:'output_text',text}]}]}
   if(url==='/v1/messages')return {content:[{type:'thinking',thinking:'omitted'},{type:'text',text}]}
   return {error:true}
 })
 for(const [protocol,suffix] of [['agent','/act'],['chat','/v1/'],['responses',''],['messages','/v1/messages']]){
   assert.deepEqual(await send(url+suffix,{model:'sample',protocol}),act)
   const {headers,job:q}=log.at(-1)
   const messages=protocol==='messages'
   assert.equal(headers.authorization,messages?undefined:'Bearer '+secret)
   assert.equal(headers['x-api-key'],messages?secret:undefined)
   assert.equal(headers['anthropic-version'],messages?'2023-06-01':undefined)
   assert.equal(q.model,'sample')
   assert.ok(!JSON.stringify(q).includes(secret))
   if(protocol==='agent')assert.deepEqual(q.world,job.world)
   else{
     assert.equal(q.stream,false)
     assert.equal(q.input??q.messages[0].content,job.task+'\n'+JSON.stringify(job.observation))
     assert.ok(!JSON.stringify(q).includes('privateField'))
   }
 }
 assert.deepEqual(log.map(x=>x.url),['/act','/v1/chat/completions','/v1/responses','/v1/messages'])
})

test('不跟随重定向，不透传错误正文，拒收过大回复与非 JSON',async t=>{
 const {url,log}=await server(t,({url},_,res)=>{
   if(url==='/large'){res.end('A'.repeat(530000));return}
   if(url==='/bad'){res.end('secret: '+secret);return}
   if(url==='/go')res.writeHead(302,{location:'/other'})
   else res.statusCode=401
   return {error:secret}
 })
 for(const [path,re] of [['/go',/重定向/],['/auth',/401/],['/bad',/JSON/],['/large',/512 KB/]])
   await assert.rejects(send(url+path),e=>re.test(e.message)&&!e.message.includes(secret))
 assert.equal(log.length,4)
})

test('限时适用于响应头与正文，停止对局会中断正在等待的请求',async t=>{
 const {url}=await server(t,({url},log,res)=>{if(url==='/half')res.write('{"unfinished":')})
 const controller=new AbortController()
 const outcomes=Promise.all([
   assert.rejects(send(url+'/timeout',{timeout:5}),/等待 5 秒/),
   assert.rejects(send(url+'/half',{timeout:5}),/等待 5 秒/),
   assert.rejects(send(url+'/cancel',{},controller.signal),/对局已停止/)
 ])
 await wait(50)
 controller.abort()
 await outcomes
})

test('无效地址、时间、模型或场景在发起网络请求前被拒绝',()=>{
 const local={endpoint:'http://localhost/act'}
 for(const endpoint of ['file:///tmp/nofile','invalid','http://a:b@localhost/','http://localhost/#test'])
   assert.throws(()=>profile({endpoint},'blue'))
 for(const invalid of [{protocol:'chat'},{protocol:'unknown'},{timeout:1},{key:'bad\nkey'}])
   assert.throws(()=>profile({...local,...invalid},'blue'))
 for(const bad of [{seed:0},{seed:3.14},{map:'constructor'},{game:'invalid'}])
   assert.throws(()=>config({...base,blue:local,red:local,...bad}))
})

test('炮战逐回合请求，超支不落子，原地重试提供纠正提示并复核每笔 AP',async t=>{
 const {url,log}=await server(t,({url,job},log)=>log.length===1?{...act,gun:'nova'}:example(+(url==='/right'),job))
 const m=new Match({...base,blue:{endpoint:url+'/left',key:secret},red:{endpoint:url+'/right'}})
 const before=structuredClone(m.state)
 await m.run()
 assert.equal(m.phase,'retry')
 assert.match(m.stats.blue.error,/行动点/)
 assert.deepEqual(m.state,before)
 assert.equal(m.journal.length,0)
 await Promise.all([m.run(),m.run()])
 assert.equal(m.phase,'done')
 assert.equal(m.seats,null)
 assert.equal(m.tape.decisions[0].attempts,2)
 assert.equal(log.length,m.journal.length+1)
 assert.deepEqual(log[1].job.observation,log[0].job.observation)
 assert.match(log[1].job.correction,/行动点/)
 for(const [i,call] of log.slice(1).entries()){
   const j=call.job
   assert.equal(call.url,i%2?'/right':'/left')
   assert.equal(j.turn,i+1)
   assert.equal(j.world.turn,i+1)
   assert.equal(j.observation.history.length,Math.min(i,6))
   assert.equal(j.observation.ap,100)
   assert.ok(!JSON.stringify(j).includes(secret))
   assert.equal(call.headers.authorization,i%2?undefined:'Bearer '+secret)
   assert.ok(m.journal[i].bill.left>=0)
 }
 const pub=JSON.stringify([m.snapshot(),m.tape])
 for(const word of [secret,url,m.token,'"node"'])assert.ok(!pub.includes(word))
 assert.equal(replay(m.tape).final.result.winner,m.tape.score.result.winner)
})

test('中路选定职业使用完整的六件装备，禁止伪造其余职业的战术',()=>{
 for(const role of ['mage','warrior','ranger']){
   const text=laneTask(role)
   assert.ok(text.includes('"roles":{"'+role+'"'))
   const book=laneBook(example(0,{game:'lane'}),role)
   assert.deepEqual(Object.keys(book.roles),[role])
   assert.doesNotThrow(()=>compileBook(book,role))
   assert.throws(()=>compileBook(book))
   assert.throws(()=>laneBook({...book,roles:{[role]:{...book.roles[role],build:['bad']}}},role))
 }
})

test('中路两方独立请求，一方失败保留另一方的战术，重试只联系失败方',async t=>{
 let fix=false
 const {url,log}=await server(t,({url,job})=>{
   if(!fix&&url==='/b')return {rules:[],build:[]}
   return example(+(url==='/b'),job)
 })
 const m=new Match({game:'lane',map:'mage',seed:223,blue:{endpoint:url+'/a'},red:{endpoint:url+'/b'}})
 await m.run()
 assert.equal(m.phase,'retry')
 assert.equal(log.length,2)
 assert.equal(m.stats.blue.valid,1)
 assert.equal(m.stats.red.valid,0)
 fix=true
 await m.run()
 assert.equal(m.phase,'done')
 assert.equal(log.length,3)
 assert.equal(log.at(-1).url,'/b')
 assert.equal(m.tape.onlyHero,'mage')
 assert.deepEqual(Object.keys(m.tape.tactics.red.roles),['mage'])
 assert.doesNotThrow(()=>attachedBooks(m.tape,compileBook))
 assert.throws(()=>attachedBooks({...m.tape,onlyHero:'ranger'},compileBook))
 assert.ok(new Replay(m.tape).verify())
 assert.equal(m.tape.result.reason,'kills')
})


test('可运行的入门 Agent 能在四张地图打完并提交三个职业的战术',async t=>{
 const {url}=await server(t,({url,job})=>url==='/sample'?decide(job):example(1,job))
 for(const role of ['mage','ranger','warrior']){
   const r=decide({game:'lane',kind:'strategy',observation:{hero:role}})
   assert.deepEqual(Object.keys(laneBook(r,role).roles),[role])
 }
 for(const [map,seed] of [['bastion',2007],['ridge',437],['harbor',421],['rift',547]]){
   const m=new Match({game:'arc',map,seed,blue:{endpoint:url+'/sample'},red:{endpoint:url+'/spar'}})
   await m.run()
   assert.equal(m.phase,'done')
   assert.ok(replay(m.tape).final.result)
   assert.ok(m.journal.every(row=>row.bill.left>=0&&row.attempts===1))
 }
})

test('一场混用 Chat Completions 与 Responses，另一场混用 Messages 与 Agent JSON',async t=>{
 const routes={'/v1/chat/completions':'chat','/v1/responses':'responses','/v1/messages':'messages','/act':'agent'}
 const {url,log}=await server(t,({url,job:q},_,res)=>{
   const protocol=routes[url]
   if(!protocol){res.writeHead(404);return {}}
   if(protocol==='agent')return example(1,q)
   const prompt=q.input??q.messages[0].content
   const observation=JSON.parse(prompt.trim().split('\n').at(-1))
   const game=observation.hero?'lane':'arc'
   const answer=example(+(observation.side==='red'),{game,observation})
   const text=JSON.stringify(answer)
   if(protocol==='chat')return {choices:[{message:{content:text}}]}
   if(protocol==='responses')return {output_text:text}
   return {content:[{type:'text',text}]}
 })
 const seat=protocol=>({endpoint:url+(protocol==='agent'?'/act':'/v1'),model:protocol+'-test',protocol,key:secret+'-'+protocol})
 for(const [game,map,blue,red] of [['arc','bastion','chat','responses'],['lane','warrior','messages','agent']]){
   const at=log.length
   const m=new Match({game,map,seed:2007,blue:seat(blue),red:seat(red)})
   await m.run()
   assert.equal(m.phase,'done')
   const batch=log.slice(at)
   assert.equal(batch.length,game==='arc'?m.tape.actions.length:2)
   for(const [i,item] of batch.entries()){
     const protocol=routes[item.url]
     if(game==='arc')assert.equal(protocol,i%2?red:blue)
     const key=secret+'-'+protocol
     assert.equal(item.headers.authorization,protocol==='messages'?undefined:'Bearer '+key)
     assert.equal(item.headers['x-api-key'],protocol==='messages'?key:undefined)
     assert.ok(!JSON.stringify(item.job).includes(secret))
   }
   assert.ok(!JSON.stringify(m.tape).includes(secret))
 }
})

test('留空显示名时用模型本身区分选手，显式名称优先',()=>{
 const entry={protocol:'chat',model:'model-version-2026',endpoint:'https://models.example/v1'}
 for(const name of [undefined,'','   ','\t'])assert.equal(profile({...entry,name},'blue').name,entry.model)
 assert.equal(profile({...entry,name:' 对战版 '},'red').name,'对战版')
 assert.equal(profile({endpoint:'http://localhost/act'},'p3').name,'选手 3')
})
