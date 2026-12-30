import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Game,cleanAction,observe} from '../public/src/game.js'
import {HEROES,LANE,WAVE,HZ,priceFor,ITEMS,validateOptions} from '../public/src/rules.js'
import {verifyPairs} from '../bench/mirror.mjs'
import {fileURLToPath} from 'node:url'
import {compileBook,compileCondition,sense} from '../public/src/strategy.js'
import {createTape,Replay,finalize,appendFrame,score} from '../public/src/replay.js'
import {MotionBuffer,soundCue} from '../public/src/combat.js'
import {policies} from '../bench/book.mjs'
import {verifyDecisions} from '../bench/reproduce.mjs'
const read=file=>JSON.parse(readFileSync(new URL('../public/'+file,import.meta.url)))
const go=(g,ticks)=>{for(let k=0;k<ticks;k++)g.step()}
test('镜像出场、三职业能力与决策边界',()=>{
 assert.deepEqual(Object.keys(HEROES),['warrior','mage','ranger'])
 for(const hero of Object.keys(HEROES)){
  const g=new Game({hero})
  const [a,b]=g.heroes
  assert.equal(a.role,b.role);assert.equal(a.hp,b.hp);assert.equal(a.x,-b.x);assert.equal(a.z,-b.z)
  assert.equal(a.gold,300);assert.equal(a.items.length,0)
  for(const k of ['q','e','r'])assert.ok(HEROES[hero][k].name)
  for(const choose of Object.values(policies)){
    const action=choose(observe(g.state(),'blue'))
    assert.ok(Number.isInteger(action.node));assert.ok(action.buy)
    assert.doesNotThrow(()=>cleanAction(action))
  }
  const x=g.state();x.heroes[0].items.push('heart');x.heroes[0].cool.q=9
  assert.equal(a.items.length,0);assert.equal(a.cool.q,0)
 }
 for(const args of [{hero:'bad'},{seed:0},{decision:2},{blue:'human',red:'human'},{blue:'bad'},{speed:3},{kills:0},{cs:501}])assert.throws(()=>validateOptions(args))
 for(const bad of [{skill:'a'},{move:[2,NaN]},{aim:[null,0]},{buy:'constructor'},{attack:'invalid'},[]])assert.throws(()=>cleanAction(bad))
})
test('兵线每 12 秒刷新，第三波加车，左右镜像',()=>{
 const g=new Game({seed:17})
 assert.equal(g.minions.length,6)
 go(g,HZ*LANE.waveSec*2-1)
 assert.equal(g.wave,2);g.step();assert.equal(g.wave,3)
 const last=g.minions.filter(x=>x.id.includes('-3-'))
 assert.equal(last.length,8)
 assert.equal(last.filter(x=>x.kind==='cannon').length,2)
 for(let i=0;i<4;i++)assert.ok(Math.abs(last[i].x+last[i+4].x)<1e-6)
})
test('尾刀与蹭线金币区分，兵线伤害不能直接计为补刀',()=>{
 for(const kind of Object.keys(WAVE))for(const credit of ['near','far','last','tie']){
   const g=new Game({cs:1}),h=g.hero('blue'),soldier=g.minions[0]
   g.spawnWave();g.spawnWave()
   const v=g.minions.find(m=>m.kind===kind&&m.side==='red')
   h.x=credit==='far'?-17:v.x-.5
   const last=credit==='last'||credit==='tie'
   if(credit!=='last')g.hurt(soldier,v,1000,'true')
   if(last)g.hurt(h,v,1000,'true')
   g.resolve();g.checkResult()
   assert.equal(h.cs,Number(last));assert.equal(h.gold-300,credit==='far'?0:WAVE[kind].gold*(last?1.5:1))
   assert.equal(g.result?.reason,last?'cs':undefined)
 }
})
test('防御塔仇恨、无兵保护、连射增伤、换目标重置、拆塔不直接取胜',()=>{
 const g=new Game(),t=g.tower('red'),u=g.hero('blue'),m=g.minions[0]
 u.x=t.x-3;u.z=0;g.towerAI(t)
 assert.equal(t.target,'blue');assert.equal(t.protected,true)
 t.target=null;m.x=t.x-2;m.z=0;g.towerAI(t);assert.equal(t.target,m.id);assert.equal(t.protected,false)
 u.aggro=1.2;g.towerAI(t);assert.equal(t.target,u.id)
 for(let i=0;i<6;i++)g.fire(t,u)
 assert.deepEqual(g.shots.map(e=>e.dmg),[235,352.5,470,587.5,705,705])
 u.x=0;g.towerAI(t);assert.equal(t.heat,0);assert.equal(t.target,m.id)
 t.protected=true;g.hurt(u,t,1000);assert.equal(g.pending[0].amount,163)
 g.resolve();g.hurt(u,t,1e6);g.resolve();g.checkResult()
 assert.equal(u.gold,530);assert.equal(g.result,null)
})
test('装备抵扣、满格合成、唯一装备和出售回款',()=>{
 const g=new Game(),h=g.hero('blue')
 h.gold=9999
 for(const id of ['edge','edge','coat','heart','glove','cloak'])g.shop(h,{buy:id})
 assert.equal(h.items.length,6)
 assert.equal(priceFor(h,'mote').ok,false);assert.equal(priceFor(h,'blade').cost,640)
 g.shop(h,{buy:'blade'})
 assert.deepEqual(h.items,['coat','heart','glove','cloak','blade'])
 assert.equal(priceFor(h,'blade').ok,false)
 const before=h.gold;g.shop(h,{sell:'blade'})
 assert.equal(h.gold-before,Math.floor(ITEMS.blade.cost*.65))
 g.shop(h,{buy:'shoe'});assert.equal(priceFor(h,'shoe').ok,false)
 g.shop(h,{buy:'boots'});assert.equal(priceFor(h,'shoe').ok,false)
})
test('击杀归属、复活、二次击杀和同帧达标判平',()=>{
 const g=new Game(),[a,b]=g.heroes
 g.hurt(a,b,2,'true');g.resolve()
 g.hurt(g.tower('blue'),b,5000,'true');g.resolve();g.checkResult()
 assert.equal(a.kills,1);assert.equal(g.result,null);assert.equal(b.hp,0);assert.equal(b.respawn,6)
 go(g,6*HZ);assert.equal(b.hp,b.maxHp);assert.ok(b.invuln)
 b.invuln=0;g.hurt(a,b,9000,'true');g.resolve();g.checkResult()
 assert.equal(g.result.reason,'kills');assert.equal(g.result.winner,'blue')
 const stop=g.tick;g.step();assert.equal(g.tick,stop)
 const f=new Game({kills:1})
 f.hurt(f.heroes[0],f.heroes[1],5000,'true');f.hurt(f.heroes[1],f.heroes[0],5000,'true')
 f.resolve();f.checkResult();assert.equal(f.result.winner,'draw')
 const e=new Game();e.hurt(e.tower('red'),e.heroes[0],9000,'true');e.resolve();assert.equal(e.heroes[1].kills,0)
})
test('50 Hz 普攻前摇、命中、突进接触、回城打断、4 级大招限制',()=>{
 const g=new Game(),[h,t]=g.heroes;g.minions=[]
 h.x=-.8;t.x=.8;h.z=t.z=0
 g.step({blue:{attack:'red'}})
 assert.equal(h.windTarget,'red');assert.equal(t.hp,t.maxHp)
 go(g,6);assert.equal(t.hp,t.maxHp);g.step();assert.ok(t.hp<t.maxHp)
 g.step({blue:{skill:'r'}});assert.equal(h.cool.r,0)
 g.step({blue:{skill:'q',aim:[4,0]}});assert.ok(h.dash)
 go(g,14);assert.equal(h.dash,null);assert.ok(h.x>0)
 g.step({blue:{recall:true}});assert.ok(h.recall)
 g.hurt(t,h,5);g.resolve();assert.equal(h.recall,0)
 const f=new Game({hero:'mage'});f.minions=[]
 f.income(f.heroes[0],0,500)
 f.step({blue:{skill:'r',aim:[0,0]}})
 assert.ok(f.zones.length);assert.equal(f.heroes[0].cool.r,15)
 go(f,HZ);assert.equal(f.zones.length,0);assert.ok(f.events.find(e=>e.type==='impact'))
})
test('行为书解释器拒绝非法字段、非法条件与缺少兜底的规则',()=>{
 const b=read('strategies/codex.json')
 assert.ok(compileCondition('hp < enemyHp')({hp:.4,enemyHp:.5}))
 assert.throws(()=>compileCondition('time > (1 + 1)'))
 b.roles.warrior.rules[0].bad=true;assert.throws(()=>compileBook(b))
 delete b.roles.warrior.rules[0].bad
 b.roles.warrior.rules.at(-1).when=['enemy'];assert.throws(()=>compileBook(b))
})
test('表现缓冲只触发一次重击，暂停不改变模拟时钟',()=>{
 const motion=new MotionBuffer(),seen=[]
 const a={time:0,phase:'running',speed:1,events:[]}
 motion.push(a,true)
 const e={id:2,type:'hit',kind:'hero',heavy:true,time:.02}
 const b={...a,time:.06,events:[e]}
 motion.push(b,false)
 for(let i=0;i<12;i++)motion.sample(.016,v=>seen.push(v.id))
 assert.deepEqual(seen,[2]);assert.equal(soundCue(e)[0],'heavy')
 motion.push({...b,phase:'paused'});assert.equal(motion.sample(1).sim,.06)
})
test('动作回放可前后跳转，并拒绝被修改的计分',()=>{
 const t=read('matches/mage-131-A.json'),r=new Replay(t)
 assert.equal(r.verify(),true);const h=r.seek(2700)
 r.seek(5400);const same=r.seek(2700)
 assert.deepEqual(same.heroes,h.heroes);assert.deepEqual(same.minions,h.minions)
 assert.deepEqual(score(r.seek(t.ticks)),t.score)
 t.score[0].kills+=1;assert.equal(new Replay(t).verify(),false)
 assert.throws(()=>new Replay({...t,ticks:999999999}))
 const g=new Game(),tape=createTape(g,{blue:'A',red:'B'})
 appendFrame(g,tape,{blue:{move:[2.36,.1]}});finalize(g,tape);assert.equal(new Replay(tape).verify(),true)
})
test('首版与行为书版各 30 局回放，与归档的胜者和比分一致',()=>{
 for(const set of ['matches-v1','matches']){
   const records=read(set+'/index.json')
   assert.equal(records.length,30)
   for(const item of records){
     const tape=read(set+'/'+item.file)
     assert.deepEqual(item.result,tape.result)
     assert.deepEqual(item.score,tape.score)
     assert.equal(new Replay(tape).verify(),true,item.file)
     if(set==='matches'&&item.seed===131)assert.equal(verifyDecisions(tape),true)
   }
 }
})
test('计时回归 · 真实步进时塔每秒一发，持续锁定并实际扣血',()=>{
 const g=new Game({hero:'warrior'})
 const t=g.tower('red'),target=g.hero('blue')
 g.minions=[];target.x=8;target.z=0;target.hp=target.maxHp=20000
 const launch=[],damage=[]
 let last=0,prev=target.hp
 for(let i=0;i<300;i++){
   g.step()
   assert.equal(t.period,LANE.towerInterval)
   assert.ok(Number.isFinite(t.cd)&&t.cd>=0)
   if(last!==t.attackSeq){launch.push(g.tick);last=t.attackSeq}
   if(prev>target.hp)damage.push(Math.round(prev-target.hp))
   prev=target.hp
 }
 assert.deepEqual(launch,[8,58,108,158,208,258])
 assert.deepEqual(damage,[235,353,470,588,705,705])
})
test('三个职业 90 秒实机模拟，检查所有单位与飞行物没有非数值属性',()=>{
 for(const hero of Object.keys(HEROES)){
   const g=new Game({hero,seed:37})
   for(let i=0;i<4500&&!g.result;i++){
     const a={}
     if(g.tick%10===0)for(const side of ['blue','red'])a[side]=policies[side==='blue'?'codex':'neon'](observe(g.state(),side))
     g.step(a)
     if(i%7===0)for(const u of [...g.units(),...g.shots,...g.zones])for(const [key,n] of Object.entries(u)){
       if(typeof n==='number')assert.ok(Number.isFinite(n),hero+' '+g.tick+' '+u.id+' '+key)
     }
   }
 }
})

test('英雄正好位于弹道中线，闪避方向按弹道法线成镜像',()=>{
 const g=new Game({hero:'mage'})
 const dodge=side=>{
  const me=g.hero(side),f=side==='blue'?1:-1
  g.shots=[{kind:'pierce',side:f===1?'red':'blue',x:me.x+2*f,z:me.z,dx:-f,dz:0,r:.58,remaining:4,hit:[]}]
  return sense(observe(g.state(),side)).danger
 }
 const a=dodge('blue'),b=dodge('red')
 assert.ok(a.risk&&b.risk)
 assert.ok(Math.abs(a.z-g.hero('blue').z)>1)
 assert.equal(a.x,-b.x);assert.equal(a.z,-b.z)
})
test('75 组正式和扩测对局逐次换边验证走位、目标、技能、计分及装备',()=>{
 for(const [k,n] of [['matches',15],['holdout',60]]){
  const path=fileURLToPath(new URL('../public/'+k+'/',import.meta.url))
  assert.equal(verifyPairs(path).pairs,n)
 }
})
