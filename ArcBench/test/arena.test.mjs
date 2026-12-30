import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createArchive as create,resolve,replay,other,evaluate,rock,GUNS,MAPS,price,GRAVE,facts,summary} from '../public/src/engine.js'
import {compile} from '../public/src/strategy.js'
import {surface} from '../public/src/islands.js'
import {sequence,current} from '../public/src/timeline.js'
import {policy,schedule,playRound} from '../bench/common.mjs'
import {app} from '../server.mjs'
const read=name=>JSON.parse(readFileSync(new URL('../public/'+name,import.meta.url)))
const shot={gun:'shell',angle:35,power:96,move:0,guard:false}
test('地图种子、地层和起始装备镜像',()=>{
 for(const map of Object.keys(MAPS))for(const seed of [37,223,421,1556]){
   const s=create({map,seed})
   assert.deepEqual(s,create({map,seed}))
   assert.deepEqual(s.ground,s.ground.slice().reverse())
   assert.deepEqual(s.floor,s.floor.slice().reverse())
   assert.equal(s.blue.x+s.red.x,1280);assert.equal(s.blue.hp,s.red.hp)
   assert.equal(s.blue.y,s.red.y);assert.equal(rock(s,s.blue.x),rock(s,s.red.x))
   assert.equal(facts(s).energy,48)
 }
 assert.throws(()=>create({map:'hidden'}));assert.throws(()=>create({seed:0}))
})
test('动作校验、能量开销与射击前位移',()=>{
 const s=create()
 for(const bad of [{guard:1},{power:101},{move:89},{move:4.5},{gun:'constructor'},{angle:7},{gun:'nova'},{gun:'split',guard:true}])
  assert.throws(()=>resolve(s,{...shot,...bad}))
 assert.equal(price({...shot,move:-17,guard:true,gun:'drill'}),43)
 const result=resolve(s,{...shot,move:16,guard:true})
 assert.equal(result.launch.x,s.blue.x+16)
 assert.equal(result.after.blue.energy,52);assert.equal(result.after.blue.shield,125)
 assert.equal(result.after.side,'red');assert.equal(result.after.turn,2)
 assert.deepEqual(s,create())
})
test('弹道受风力影响，抛物线采样与裁判口径一致',()=>{
 const s=create({map:'rift'}),arc={...shot,angle:75,fly:{x:535,deck:2}},pos=resolve({...s,wind:4},arc),neg=resolve({...s,wind:-4},arc)
 assert.ok(pos.shots[0].path[32][0]>neg.shots[0].path[32][0])
 for(const gun of Object.keys(GUNS)){
  const a={...shot,gun}
  s.blue.energy=100
  const {shots,metrics}=resolve(s,a)
  assert.equal(shots.length,GUNS[gun].count)
  assert.deepEqual(metrics,evaluate(s,a))
  for(const q of shots){assert.equal(q.path.at(-1)[2],q.time);assert.equal(q.path.at(-1)[1],q.y)}
 }
})
test('一次开盾只抵下一轮爆炸，不抵消坠落',()=>{
 const t=read('classic/matches/harbor-131-A.json')
 const [a,b]=replay(t).rounds
 assert.equal(a.after.blue.shield,125)
 assert.equal(b.enemy.blocked,125);assert.equal(b.after.blue.shield,0)
 const d=read('classic/matches/harbor-11-B.json')
 const {rounds,final}=replay(d)
 assert.equal(final.blue.y,GRAVE);assert.equal(final.result.reason,'fall')
 assert.equal(rounds.at(-1).enemy.hp,0);assert.equal(final.red.hp,135)
 const before=rounds.at(-1).before
 assert.ok(rock(before,before.blue.x)>0);assert.equal(rock(final,final.blue.x),0)
})
test('回合上限按生命比较，同血平局；终局不可重复开火',()=>{
 const s=create({seed:1,map:'rift'})
 s.turn=24
 const safe={...shot,angle:10,power:16}
 let r=resolve(s,safe)
 assert.equal(r.result.winner,'draw');assert.equal(r.result.reason,'draw')
 assert.throws(()=>resolve(r.after,safe))
 s.blue.hp-=12
 r=resolve(s,safe)
 assert.equal(r.result.winner,'red');assert.equal(r.result.reason,'hp')
})
test('行为书可运行，不允许未知指令、额外变量、非法范围或失效兜底',()=>{
 for(const k of ['neon','codex']){
   const b=read('strategies/'+k+'.json'),decide=compile(b),s=create()
   assert.deepEqual(decide(s),decide(s))
   for(const patch of [{packages:['bad']},{when:['seed>0']},{when:['hp>energy*2']},{angle:[70,45]},{moves:[99]},{bias:{bad:4}},{script:'invalid'}]){
    const x=structuredClone(b);Object.assign(x.rules[0],patch);assert.throws(()=>compile(x))
   }
   b.rules.at(-1).when=['lead>0'];assert.throws(()=>compile(b))
 }
})
test('60 局正式赛和 600 局扩测全部复验，双方换边，时间轴连续',()=>{
 const total=[]
 for(const [dir,count] of [['matches',60],['holdout',600]]){
   const index=read(dir+'/index.json')
   assert.equal(index.length,count)
   const pairs=new Map()
   let turns=0
   for(const m of index){
     const t=read(dir+'/'+m.file),{rounds,final}=replay(t)
     assert.ok(final.result);assert.deepEqual(m.score,summary(final))
     assert.deepEqual(m.players,t.players);assert.equal(m.map,t.map);assert.equal(m.seed,t.seed)
     assert.equal(t.players.blue,m.swapped?'Gemini Neon':'Codex')
     const key=m.map+'-'+m.seed
     pairs.set(key,(pairs.get(key)||0)+(m.swapped?1:-1))
     turns+=rounds.length
     const seq=sequence(rounds)
     for(const [i,e] of seq.list.entries()){
       assert.equal(e.r.before.turn,i+1);assert.equal(e.r.after[e.side].x,e.r.launch.x)
       if(i>0)assert.equal(seq.list[i-1].end,e.at)
       assert.equal(current(seq.list,e.at),e)
       assert.ok(e.cues.every(q=>q[0]>=0&&q[0]<e.duration))
       for(const k of ['blue','red']){
         const p=e.r.after[k]
         assert.equal(p.y,surface(e.r.after,p.deck,p.x));assert.ok(p.hp>=0&&p.hp<=1000)
         assert.ok(p.energy>=0&&p.energy<=100)
       }
       assert.deepEqual(e.r.metrics,evaluate(e.r.before,e.r.a))
     }
   }
   assert.equal(pairs.size,count/2);assert.ok([...pairs.values()].every(v=>v===0))
   total.push(turns)
 }
 assert.deepEqual(total,[445,4625])
})
test('篡改比分与缺失动作均不能通过回放校验',()=>{
 const t=read('matches/ridge-223-A.json')
 t.score.red.hp+=1
 assert.throws(()=>replay(t))
 t.actions.pop();assert.throws(()=>replay(t))
})
test('相同两本行为书重新推演产生完全相同的逐发动作',async()=>{
 const agents={Codex:policy('codex'),'Gemini Neon':policy('neon')}
 for(const m of schedule([11])){
   const t=read('matches/'+m.file)
   const result=await playRound(m,t.players,s=>agents[t.players[s.side]](s))
   assert.deepEqual(result,t)
 }
})
test('本机服务提供场景和回放，拒绝来自其他网页的请求',async()=>{
 const server=app()
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok))
 try{
   const host='http://127.0.0.1:'+server.address().port
   assert.equal((await fetch(host+'/')).status,200)
   assert.equal((await fetch(host+'/art/foxpilot.webp')).headers.get('content-type'),'image/webp')
   assert.equal((await fetch(host+'/matches/index.json')).status,200)
   assert.equal((await fetch(host+'/bench/seat.mjs')).status,404)
   assert.equal((await fetch(host+'/',{headers:{Origin:'https://outside.invalid'}})).status,403)
 }finally{server.closeAllConnections();server.close()}
})
