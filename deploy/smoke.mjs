// With no arguments, run against two ephemeral loopback ports. Supplying an
// HTTPS origin checks the published version with the same built-in agents.
import assert from 'node:assert/strict'
import {setTimeout as wait} from 'node:timers/promises'
const remote=process.argv[2]
const origin=remote||'https://gamebench.example.org'
assert.equal(new URL(origin).protocol,'https:')
assert.equal(new URL(origin).origin,origin)
let service
if(!remote){
 process.env.GAMEBENCH_PUBLIC_ORIGIN=origin
 process.env.GAMEBENCH_PUBLIC_IP='192.0.2.1'
 const {serve}=await import('./cloud.mjs')
 service=await serve(0,0)
}
const app=service?.url||origin
const headers={'Content-Type':'application/json',...remote?{Origin:origin}:{}}
async function request(url,options={}){
 const r=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(45000),...options})
 assert.ok(r.ok,new URL(url).pathname+' HTTP '+r.status)
 return r
}
try{
 const status=await (await request(app+'/healthz')).json()
 assert.equal(status.ok,true)
 if(process.argv[3])assert.equal(status.revision,process.argv[3])
 assert.match(await (await request(app+'/bench/')).text(),/GameBench/)
 assert.match(await (await request((service?.arc||'https://arc.'+new URL(origin).host)+'/')).text(),/ArcBench/)
 for(const path of ['对战台.html','评测资料/对局数据.js','评测资料/评测报告.html']){
  const doc=await (await request(app+'/bench/'+path)).text()
  assert.ok(doc.includes('https://arc.'+new URL(origin).host+'/'))
  assert.ok(!doc.includes('http://127.0.0.1:4181/'))
 }
 for(const [game,map,seed,count] of [
  ['lane','mage',223,2],['arc','bastion',2007,2],['tide','delta',7301,2],['deck','sol',904,2],['drop','cove',8201,10]
 ]){
  const body={game,map,seed,count}
  for(let i=0;i<count;i++)body[i<2?['blue','red'][i]:'p'+(i+1)]={
   name:'Example '+(i+1),protocol:'agent',endpoint:origin+'/bench/agents/'+(i%2?'beta':'alpha')
  }
  const base=app+'/bench/api/matches'
  const created=await request(base,{method:'POST',headers,body:JSON.stringify(body)})
  const {id,token}=await created.json()
  const get=async suffix=>(await request(base+'/'+id+suffix,{headers:{Authorization:'Bearer '+token}})).json()
  const deadline=Date.now()+100000
  let state
  do{
   state=await get('')
   if(['done','unscored','stopped','retry'].includes(state.phase))break
   await wait(remote?750:80)
  }while(Date.now()<deadline)
  assert.equal(state.phase,'done',game+' ended in '+state.phase)
  assert.equal(Object.keys(state.players).length,count)
  const tape=await get('/tape')
  assert.ok(!JSON.stringify(tape).includes(token))
  assert.ok(!JSON.stringify(tape).includes(origin))
  assert.ok(state.result?.winner)
  console.log(game,count,'participants, replay OK')
 }
}finally{service?.close()}
