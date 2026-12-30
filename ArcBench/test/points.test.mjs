import test from 'node:test'
import assert from 'node:assert/strict'
import {create,createArchive,costReason,resolve,record,replay,budget,AP} from '../public/src/engine.js'
import {observation,readMove,turnEntry,spar} from '../public/src/turn.js'
const stage=()=>create({map:'bastion',seed:2007})
const idle={move:0,guard:false,gun:'shell',angle:9,power:38}
const back={...idle,fly:{deck:0,x:1216}}
test('AP 从 100 开始，飞行、弹药、护盾逐项收费，不保留旧版能量',()=>{
 const s=stage()
 assert.equal(s.version,3)
 assert.equal(s.blue.ap,100);assert.equal(s.red.ap,100)
 assert.equal(s.blue.energy,undefined)
 assert.deepEqual(budget(s,{...back,guard:true}),{start:100,movement:40,refund:0,weapon:30,guard:25,total:95,left:5})
 const move=resolve(s,{...back,guard:true})
 assert.equal(move.after.blue.ap,5)
 assert.equal(move.after.blue.shield,125)
 assert.equal(move.after.red.ap,100)
 assert.equal(move.after.blue.flights,1)
 assert.ok(move.metrics.flank)
 assert.equal(s.blue.ap,100)
 assert.equal(AP.fly,40)
})
test('超支动作原子拒绝，不改 HP、地形和回合，恰好 100 可以发射',()=>{
 const s=stage(),before=structuredClone(s)
 const over={...back,gun:'nova'}
 assert.match(costReason(s,over),/25 AP/)
 assert.throws(()=>resolve(s,over),/行动点/)
 assert.deepEqual(s,before)
 assert.throws(()=>resolve(s,{...back,move:4}),/不能同时/)
 const hit=resolve(s,{...back,gun:'split'})
 assert.equal(hit.bill.total,100)
 assert.equal(hit.after.blue.ap,0)
})
test('落地补给在移动后返还 15，预览与结算一致且不能凭空生成 AP',()=>{
 const s=stage()
 s.blue.hp=717
 const a={...idle,fly:{x:640,deck:2},gun:'drill',guard:true}
 const q=resolve(s,a)
 assert.deepEqual(q.bill,{start:100,movement:40,refund:15,weapon:45,guard:25,total:95,left:5})
 assert.equal(q.metrics.heal,90);assert.equal(q.after.blue.ap,5)
 assert.equal(q.after.caches.find(k=>k.x===640).used,true)
 assert.equal(costReason(s,{...a,guard:false,gun:'nova'}),'行动点不足，还差 10 AP')
 assert.equal(s.caches.find(k=>k.x===640).used,false)
})
test('再次轮到自己时 AP 回满，上一回合的飞行无需额外等待',()=>{
 const first=resolve(stage(),back)
 const next=resolve(first.after,idle)
 assert.equal(next.after.side,'blue')
 assert.equal(next.after.blue.ap,100)
 assert.equal(next.after.blue.lock,0)
 assert.equal(next.after.red.ap,70)
 assert.equal(next.after.blue.shield,0)
 assert.equal(costReason(next.after,{...idle,fly:{deck:2,x:640}}),'')
})
test('实时端只接收当前回合的具体动作，瞄准参考不绑定武器和策略',()=>{
 const s=stage(),obs=observation(s)
 const a=readMove(s,obs,{position:'stay',gun:'nova',angle:51,power:75})
 assert.deepEqual(a,{move:0,gun:'nova',angle:51,power:75,guard:false})
 assert.throws(()=>readMove(s,obs,{...idle,rules:[]}))
 assert.throws(()=>readMove(s,obs,{...idle,position:'unknown'}))
 assert.throws(()=>readMove(s,obs,{...idle,turn:99}))
 assert.deepEqual(readMove(s,obs,back),back)
 assert.throws(()=>readMove(s,obs,{...back,move:12}),/同时/)
 const next=resolve(s,back).after
 assert.throws(()=>readMove(next,obs,idle),/回合/)
})
test('V3 四个地图均可完成逐回合实战并重算，篡改 AP 和战报会被拒绝',()=>{
 for(const map of ['harbor','rift','ridge','bastion']){
   const spec={map,seed:421}
   let s=create(spec),rows=[]
   while(!s.result){
     const a=spar(s,s.turn%2)
     const r=resolve(s,a)
     rows.push(turnEntry(r,3300));s=r.after
     assert.ok(r.bill.left>=0)
     assert.ok(!('node' in a))
   }
   const tape=record(spec,{blue:'Alpha',red:'Beta'},rows.map(r=>r.action),s)
   tape.decisions=rows
   assert.equal(tape.version,3)
   assert.deepEqual(replay(tape).final,s)
   for(const key of ['fall','heal','wind','blocked','flank','drop']){
     const real=rows[0][key]
     rows[0][key]=typeof real==='boolean'?!real:real+1
     assert.throws(()=>replay(tape),/记录不符/)
     rows[0][key]=real
   }
   rows[0].bill.left++
   assert.throws(()=>replay(tape),/记录不符/)
 }
})
test('历史 v2 回放仍使用独立的能量与冷却规则',()=>{
 const s=createArchive({map:'bastion',seed:2007})
 const r=resolve(s,back)
 assert.equal(s.blue.energy,48)
 assert.equal(r.after.blue.lock,1)
 assert.equal(r.after.blue.energy,54)
 assert.equal(s.blue.ap,undefined)
})
