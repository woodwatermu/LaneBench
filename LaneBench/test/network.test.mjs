import test from 'node:test'
import assert from 'node:assert/strict'
import {Room} from '../bench/rooms.mjs'
import {createApp} from '../server.mjs'
import {play,request} from '../bench/play.mjs'
import {policies} from '../bench/book.mjs'
import {Replay} from '../public/src/replay.js'
const external={blue:'external',red:'external',players:{blue:'Codex',red:'Gemini Neon'}}
async function withApp(callback){
 const app=createApp({fast:true,archive:null})
 try{return await callback(app,await app.listen())}finally{app.close()}
}
test('本机房间隔离两方凭证，支持同时提交、暂停与接续',async()=>{
 await withApp(async(app,base)=>{
  const {id,keys,hostToken}=await request(base+'/api/rooms',null,external)
  const u=base+'/api/rooms/'+id,op=(cmd)=>request(u+'/control',hostToken,{op:cmd})
  const state=await request(u)
  for(const token of [...Object.values(keys),hostToken])assert.ok(!JSON.stringify(state).includes(token))
  assert.notEqual(keys.blue,keys.red)
  await assert.rejects(request(u+'/control',keys.blue,{op:'start'}),e=>e.status===403)
  await assert.rejects(request(u+'/turn',hostToken),e=>e.status===403)
  await assert.rejects(request(u+'/replay'),e=>e.status===403)
  await op('start')
  const left=await request(u+'/turn',keys.blue)
  assert.equal(left.canPlay,true)
  await request(u+'/action',keys.blue,{tick:0,action:{move:[1,2]}})
  await assert.rejects(request(u+'/action',keys.blue,{tick:0,action:{}}),e=>e.status===409)
  const right=await request(u+'/turn',keys.red)
  assert.equal(right.obs.tick,0);assert.deepEqual(right.obs.self,left.obs.enemy)
  assert.deepEqual(left.obs.self,right.obs.enemy)
  assert.equal(right.obs.enemy.move,undefined);assert.deepEqual((await request(u)).waiting,['red'])
  await op('pause')
  await assert.rejects(request(u+'/action',keys.red,{tick:0,action:{}}),e=>e.status===409)
  await op('start')
  const pending=request(u+'/turn?wait=1&after=0',keys.blue)
  await request(u+'/action',keys.red,{tick:0,action:{attack:'auto'}})
  assert.equal((await pending).obs.tick,10)
  assert.equal((await request(u+'/turn',keys.red)).obs.tick,10)
  await assert.rejects(request(u+'/action',keys.red,{tick:0,action:{attack:'auto'}}),e=>e.status===409)
  assert.ok(new Replay(await request(u+'/replay',hostToken)).verify())
  await op('close')
  assert.equal(app.rooms.get(id).phase,'closed')
 })
})
test('两端独立 HTTP 客户端执行同英雄对决及动作回放',async()=>{
 await withApp(async(app,base)=>{
   const {id,keys,hostToken}=await request(base+'/api/rooms',null,{...external,hero:'mage',seed:131,cs:2})
   const path=base+'/api/rooms/'+id
   const p=Promise.all(['blue','red'].map(k=>play(path+'#'+keys[k],policies[k==='blue'?'codex':'neon'],{quiet:true})))
   await request(path+'/control',hostToken,{op:'start'})
   const [a,b]=await p
   assert.deepEqual(a.result,b.result);assert.equal(a.self.role,b.self.role)
   assert.equal(a.result.reason,'cs')
   const tape=await request(path+'/replay')
   assert.ok(new Replay(tape).verify());assert.deepEqual(tape.result,a.result)
   assert.equal((await request(base+'/api/history'))[0].id,id)
 })
})
test('拒绝外部网页跨源 POST，返回正确资源类型',async()=>{
 await withApp(async(_app,base)=>{
  const one=await fetch(base+'/api/rooms',{method:'POST',headers:{Origin:'https://outside.invalid','Content-Type':'application/json'},body:'{}'})
  assert.equal(one.status,403)
  assert.equal((await fetch(base+'/api/rooms',{method:'POST',body:'{}'})).status,415)
  assert.equal((await fetch(base+'/sfx/heavy.wav')).headers.get('content-type'),'audio/wav')
  assert.equal((await fetch(base+'/strategies/neon.json')).status,200)
  assert.equal((await fetch(base+'/server.mjs')).status,404)
  assert.equal((await request(base+'/api/rules')).hz,50)
 })
})
test('手动操作在相邻渲染帧之间合并且不会吞掉技能或交易',()=>{
 const r=new Room({blue:'human',red:'steady'})
 r.control({op:'start'})
 r.manual('blue',{skill:'e',aim:[1,0]})
 r.manual('blue',{move:[-1,0],buy:'edge'})
 r.advance()
 const h=r.game.heroes[0]
 assert.ok(h.shield>0);assert.ok(h.items.includes('edge'));assert.ok(h.cool.e>0)
 r.advance();assert.equal(h.items.length,1)
 r.control({op:'pause'});const tick=r.game.tick;r.pump(performance.now()+1000)
 assert.equal(r.game.tick,tick);r.close()
})
test('实时手动房间在每次模拟推进后推送状态，未改变决策或计分时钟',()=>{
 const room=new Room({blue:'human',red:'codex',hero:'mage',speed:1})
 const frames=[]
 room.broadcast=()=>{frames.push(room.game.tick)}
 room.control({op:'start'})
 const t=room.next
 for(let n=0;n<10;n++)room.pump(t+n*20+.1)
 assert.deepEqual(frames,[0,1,2,3,4,5,6,7,8,9,10])
 assert.equal(room.tape.frames.length,1)
 assert.equal(room.game.time,.2)
 room.close()
})
