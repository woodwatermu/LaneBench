import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createArchive as create,origin,face,resolve,evaluate,price,costReason,flightSites,facts,replay,record,summary,MAPS,GRAVE} from '../public/src/engine.js'
import {nearestLanding,supported,surface,layer,thickness,cacheAt,TACTICS,destinationError} from '../public/src/islands.js'
import {compile} from '../public/src/strategy.js'
const read=name=>JSON.parse(readFileSync(new URL('../public/'+name,import.meta.url)))
const shot={gun:'shell',angle:28,power:67,move:0,guard:false}

test('三个场景的三层岩床对称，出生点、补给点和飞行方案都落在可用岩层',()=>{
 for(const map of Object.keys(MAPS))for(let seed=1;seed<=120;seed++){
   const s=create({map,seed})
   for(let i=0;i<3;i++){
    const {ground,floor}=layer(s,i)
    for(let x=0;x<=640;x++){
     assert.equal(ground[x],ground[1280-x]);assert.equal(floor[x],floor[1280-x])
     assert.ok(ground[x]===GRAVE?floor[x]===0:floor[x]>ground[x])
    }
   }
   assert.equal(s.version,2)
   assert.ok(thickness(s,0,s.blue.x)>184)
   for(const p of [s.blue,s.red,...s.caches])assert.ok(supported(s,p.deck,p.x))
   const sites=flightSites(s)
   assert.deepEqual(Object.keys(sites).sort(),Object.keys(TACTICS).sort())
   const mirror=flightSites({...s,side:'red'})
   for(const [name,p] of Object.entries(sites)){
     assert.equal(destinationError(s,p),'')
     assert.equal(p.x+mirror[name].x,1280);assert.equal(p.deck,mirror[name].deck)
     assert.equal(nearestLanding(s,p.x,surface(s,p.deck,p.x)-12).deck,p.deck)
   }
 }
})
test('拒绝悬空、重叠、越界、能量不足和跳飞叠加，合法落点不局限于预设坐标',()=>{
 const s=create()
 const fly={x:639,deck:2}
 for(const bad of [{x:s.red.x,deck:0},{x:s.blue.x,deck:0},{x:900,deck:2},{x:639.2,deck:2},{x:-5,deck:0},{x:5,deck:3},{}]){
  assert.throws(()=>resolve(s,{...shot,fly:bad}))
 }
 assert.equal(nearestLanding(s,600,-12),null)
 assert.equal(price({...shot,fly,guard:true}),46)
 assert.throws(()=>resolve(s,{...shot,fly,move:8}))
 assert.throws(()=>resolve(s,{...shot,fly,guard:true,gun:'drill'}))
 assert.equal(costReason(s,{...shot,fly}),'')
 s.blue.energy=23
 assert.throws(()=>resolve(s,{...shot,fly}))
 assert.deepEqual(flightSites(s),{})
})
test('穿过对方时自动转向，冷却只计自己的行动且可追溯到回放动作',()=>{
 for(const side of ['blue','red']){
  const s=create();s.side=side
  const fly=flightSites(s).flank,a={...shot,fly}
  assert.equal(origin(s,a).d,-face(s))
  const r=resolve(s,a)
  assert.deepEqual(r.metrics,evaluate(s,a));assert.equal(r.metrics.flank,1)
  assert.equal(r.after[side].flights,1);assert.equal(r.after[side].lock,1)
  assert.equal(face(r.after),face(s))
  assert.equal(r.shots[0].path[0][0]>r.launch.x,r.launch.d>0)
  const t=resolve(r.after,shot).after
  assert.equal(t[side].lock,1);assert.equal(facts(t).canFly,0)
  assert.throws(()=>resolve(t,{...shot,fly:{x:640,deck:2}}),/冷却/)
  assert.equal(resolve(t,shot).after[side].lock,0)
  if(side==='blue'){
   const tape=record(s,{blue:'a',red:'b'},[r.a],r.after)
   assert.deepEqual(summary(replay(tape).final),summary(r.after))
   tape.actions[0].fly.deck=4;assert.throws(()=>replay(tape))
  }
 }
})
test('补给一次性回血，额外能量在发射后结算，不能用来支付本次费用',()=>{
 const s=create()
 const fly={x:640,deck:2}
 s.blue.hp=935
 const r=resolve(s,{...shot,fly,angle:55,power:100})
 assert.equal(r.metrics.heal,65);assert.equal(r.metrics.pickup,1)
 assert.equal(r.after.blue.hp,1000);assert.equal(r.after.blue.energy,72)
 assert.equal(r.after.blue.pickups,1);assert.equal(cacheAt(r.after,2,640),undefined)
 assert.ok(cacheAt(s,2,640));assert.throws(()=>resolve(s,{...shot,fly,gun:'split'}),/能量/)
})
test('岩顶挡弹、开洞与层间跌落，护盾仍不能减免落差伤害',()=>{
 const s=create(),r=resolve(s,{...shot,angle:35,power:96,gun:'drill'})
 const hit=r.shots[0]
 assert.equal(hit.kind,'land');assert.equal(hit.deck,1)
 assert.ok(thickness(r.after,1,Math.round(hit.x))<thickness(s,1,Math.round(hit.x)))
 assert.deepEqual(r.after.ground,s.ground)
 const rounds=replay(read('matches/harbor-11-A.json')).rounds
 const d=rounds[2]
 assert.ok(d.enemy.drop);assert.equal(d.enemy.raw,d.enemy.blocked)
 assert.ok(d.enemy.fall>0);assert.equal(d.enemy.lost,d.enemy.fall)
 assert.equal(d.enemy.y,surface(d.after,0,d.enemy.x))
 assert.equal(d.after.red.descents,1)
 const b=replay(read('matches/harbor-73-A.json')).rounds[1]
 assert.ok(b.metrics.breach>0)
})
test('行为书拒绝非法飞行指令及不能执行的末条，允许只有飞行的非末条',()=>{
 const b=read('strategies/codex.json')
 const rule=b.rules[0];rule.moves=[];rule.flights=['escape']
 compile(b)
 for(const flights of [[],['teleport'],['constructor'],['cache','cache'],42,[0]]){
  rule.flights=flights;assert.throws(()=>compile(b))
 }
 rule.flights=['escape'];b.version=1;assert.throws(()=>compile(b))
 b.version=2;b.rules.at(-1).moves=[];b.rules.at(-1).flights=['summit'];assert.throws(()=>compile(b))
})
test('初版归档的 660 局仍由初版规则解释，比分与索引一致',()=>{
 for(const [set,count] of [['matches',60],['holdout',600]]){
  const rows=read('classic/'+set+'/index.json')
  assert.equal(rows.length,count)
  for(const row of rows){
   const t=read('classic/'+set+'/'+row.file)
   assert.equal(t.version,1)
   assert.deepEqual(summary(replay(t).final),row.score)
  }
 }
})

test('双闸要塞保留封闭的射界，双方能在闸门外翼立足',()=>{
 for(let seed=2001;seed<=2030;seed++){
   const s=create({map:'bastion',seed})
   for(const p of [s.blue,s.red,...s.caches])assert.ok(supported(s,p.deck,p.x))
   const flank=flightSites(s).flank
   assert.ok(flank.x>s.red.x)
   for(const angle of [8,17,23,39,54,66,75,82]){
    const r=evaluate(s,{...shot,angle,power:100},true)
    assert.equal(r.shots[0].kind,'land')
    assert.ok(r.shots[0].x<410);assert.equal(r.enemy.lost,0)
   }
 }
 const league=read('challenge/index.json')
 assert.equal(league.length,20)
 assert.equal(league.filter(g=>g.players[g.score.result.winner]==='Codex').length,8)
 for(const game of league){
   const tape=read('challenge/'+game.file)
   assert.deepEqual(summary(replay(tape).final),game.score)
   assert.equal(tape.map,'bastion')
 }
})
