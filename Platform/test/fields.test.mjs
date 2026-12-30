import {test} from 'node:test'
import assert from 'node:assert/strict'
import {cards,demoTree,instructions,treeFor} from '../web/field/catalog.js'
import {dist,sideKeys} from '../web/field/core.js'
import {createGame,simulate,film,sample,seal} from '../web/field/engine.js'
import {buildings,troops} from '../web/field/arsenal.js'
import {guns} from '../web/field/weapons.js'
import {reserve,safeSpot} from '../web/field/reserve.js'
import {toward,travel,lineClear} from '../web/field/range.js'
import {verifyExport} from '../web/field/verify.js'
import {canReach} from '../web/field/loot.js'
import {storey} from '../web/field/district.js'

function fixture(game,n=2){
 const {def:map,seed}=cards[game]
 const players={},tactics={}
 for(const [i,k] of sideKeys(n).entries()){
   const book=demoTree(game,i)
   players[k]=book.title
   tactics[k]=book
 }
 return {game,map,seed,players,tactics}
}

test('各游戏的规则示例可以编译，只接受白名单条件、动作和末尾兜底',()=>{
 for(const [game,card] of Object.entries(cards)){
   const raw=JSON.parse(instructions(game).split('\n').at(-1))
   treeFor(game,raw)
   for(let i=0;i<(card.maxSeats||2);i++)treeFor(game,demoTree(game,i))
   const list=Object.values(raw.branches)[0]
   const key=Object.keys(raw.branches)[0],log={}
   list[0].when=['time>=2','time<=5']
   const plan=treeFor(game,raw)
   plan.pick(key,{time:3},log)
   assert.equal(log[key].index,0)
   assert.deepEqual(log[key].seen,{time:3})
   plan.pick(key,{time:6},log)
   assert.equal(log[key].index,1)
   for(const when of [['foo>1'],['time=1'],['time<1 || true'],['constructor==1'],Array(9).fill('time>0'),[]]){
     list[0].when=when
     assert.throws(()=>treeFor(game,raw))
   }
   list[0].when=['time>1']
   list[0].do='constructor'
   assert.throws(()=>treeFor(game,raw))
 }
 for(const n of [0,1,11])assert.throws(()=>createGame(fixture('drop',n)))
 assert.throws(()=>createGame(fixture('deck',3)))
 assert.throws(()=>createGame({...fixture('tide'),map:'__proto__'}))
})

test('海陆空都有产出，护航与研究在终局前发生，胜负限定在 15–20 分钟',()=>{
 assert.ok(Object.keys(buildings).length>=18&&Object.keys(troops).length>=18)
 for(const map of Object.keys(cards.tide.map)){
   const s=createGame({...fixture('tide'),map})
   while(!s.result&&s.tick<12000)s.step()
   assert.ok(s.result.time>=900&&s.result.time<=1200)
   assert.ok(['base','control','points'].includes(s.result.reason))
   assert.ok(s.events.some(e=>e.type==='escort'&&e.time<900))
   for(const u of Object.values(s.score())){
     assert.ok(u.built>0&&u.ore>0&&u.trained>u.ships+u.aircraft)
     assert.ok(u.ships>0&&u.aircraft>0&&u.upgrades>0)
   }
 }
})

test('甲板交锋限额购买、反悔和提前准备可用，输入记录可复算',()=>{
 const input={...fixture('deck'),human:true},s=createGame(input)
 const p=s.actors[0],commands=[]
 function step(action){
   commands.push([s.tick+1,action])
   s.step(action)
 }
 step({buy:'eclipse'})
 assert.equal(p.cash,900)
 step({buy:'judge'})
 assert.equal(p.cash,900-guns.judge.price)
 step({buy:'vest'})
 assert.equal(p.armor,0)
 step({undo:true})
 assert.equal(p.cash,900)
 assert.equal(p.gun,'ember')
 step({buy:'vest',ready:true})
 assert.equal(p.armor,55)
 assert.equal(s.stage(),'live')
 while(!s.result&&s.time<900)s.step()
 const tape=seal(s,input.players,commands)
 assert.deepEqual(verifyExport(tape),tape)
 assert.throws(()=>verifyExport({...tape,events:tape.events+1}))
 assert.throws(()=>verifyExport({...tape,endpoint:'untrusted'}))
 assert.throws(()=>verifyExport({...tape,inputs:[[1,{buy:'invalid'}]]}))
 assert.throws(()=>verifyExport({...tape,inputs:[[1,{yaw:Infinity}]]}))
})

test('每回合的资金守恒，阵亡丢枪，存活继承，最多 9 回合',()=>{
 for(const map of Object.keys(cards.deck.map)){
   const s=createGame({...fixture('deck'),map}),last={}
   while(!s.result&&s.time<500)s.step()
   assert.equal(s.result.reason,'series')
   assert.ok(s.history.length>=5&&s.history.length<=9)
   const fights=s.events.filter(e=>e.type==='fight')
   for(const [i,row] of s.history.entries())for(const bill of fights[i].bills){
     const r=row.rewards[bill.side],previous=last[bill.side]
     assert.equal(r.opening,previous?.closing??900)
     assert.equal(bill.saved,!!(previous?.carry&&previous.gun!=='ember'))
     assert.equal(r.spent+r.available,r.opening)
     assert.equal(r.available+r.earned,r.closing)
     assert.ok(r.available>=0&&r.closing<=9500)
     assert.equal(r.carry,r.hp>0)
     last[bill.side]=r
   }
 }
})

test('三张猎场的房屋可从两侧进出，楼梯连接高低层，山脊有真实遮挡',()=>{
 for(const map of Object.keys(cards.drop.map)){
   const w=reserve(map,8201),g=w.grid,f=g.field(g.near({x:80,z:80}))
   assert.ok(!f.includes(65535))
   assert.ok(w.homes.length>=20&&w.homes.filter(h=>h.loft).length>=10)
   assert.ok(w.panes.length>=200)
   assert.ok(Math.max(...w.terrain.heights)-Math.min(...w.terrain.heights)>12)
   assert.equal(new Set(w.items.filter(u=>u.gun).map(u=>u.gun)).size,Object.keys(guns).length)
   for(const h of w.homes)for(const rev of [0,1]){
     const p={...h.exits[rev],onGround:true,stride:0}
     for(const goal of [h.center,h.loft,h.exits[1-rev]].filter(Boolean)){
       const target=safeSpot(w,goal)
       const reached=()=>dist(target,p)<=.85&&Math.abs(target.y-p.y)<=1
       for(let j=0;j<400&&!reached();j++){
         const d=toward(w,p,target)
         travel(w,p,d.x,d.z,1/30,{speed:4.7})
       }
       assert.ok(reached(),map+' 房屋 '+h.index+' 目标高度 '+target.y)
     }
   }
   const h=w.homes.find(h=>h.loft)
   assert.equal(lineClear(w,h.center,h.loft),false)
   assert.equal(w.trace({...h.center,y:h.y0+1.5},{x:0,y:1,z:0},storey).hit.kind,'slab')
   assert.equal(w.ground(h.loft.x,h.loft.z,h.y0),h.y0)
   assert.equal(w.ground(h.loft.x,h.loft.z,h.loft.y),h.loft.y)
   if(map==='cove'){
     const origin={x:29,y:6,z:29},ray={x:1,y:0,z:0}
     const t=w.terrain.ray(origin,ray,100)
     assert.ok(t>15&&t<40)
     assert.ok(Math.abs(w.terrain.at(origin.x+t,origin.z)-6)<.001)
   }
 }
})

test('玻璃透视但阻挡第一发子弹和拾取，破窗后同一条射线可以命中',()=>{
 const input={...fixture('drop'),human:true}
 for(const [key,action] of Object.entries({pick:'skip',movement:'anchor',trigger:'hold',utility:'save'})){
   input.tactics.red.branches[key]=[{when:[],do:action}]
 }
 const s=createGame(input),[p,q]=s.actors,w=s.world
 while(s.stage()==='glide')s.step()
 const h=w.homes.find(h=>h.loft)
 const pane=h.windows.find(u=>u.orient==='z'&&u.sign===-1&&u.level===0&&u.x>h.x)
 Object.assign(p,{x:pane.x,z:pane.z-1.02,y:h.y0,yaw:0,pitch:0})
 Object.assign(q,{x:pane.x,z:pane.z+1.28,y:h.y0,yaw:Math.PI})
 const item={x:pane.x,y:h.y0,z:pane.z+1.42}
 assert.equal(lineClear(w,p,q),true)
 assert.equal(canReach(w,p,item),false)
 const before=s.frame()
 const shot={fire:true,yaw:0,pitch:-.32}
 s.step(shot)
 assert.equal(s.stats.blue.windows,1)
 assert.equal(q.hp,100)
 assert.deepEqual(before.glass,[])
 assert.deepEqual(s.frame().glass,[pane.pane])
 assert.equal(canReach(w,p,item),true)
 // The reach ray for something right below the window still hits the sill.
 assert.equal(canReach(w,p,{...item,z:pane.z+.35}),false)
 for(let i=0;i<11;i++)s.step()
 s.step(shot)
 assert.equal(s.stats.blue.windows,1)
 assert.ok(q.hp<100)
 assert.equal(s.stats.blue.hits,1)
})

test('十人独立空降、换枪、登楼、破窗、淘汰与安全区均可复现',async()=>{
 const input=fixture('drop',10),tape=simulate(input),replay=await film(tape)
 assert.ok(Object.keys(guns).length>=10)
 assert.equal(Object.keys(tape.score).length,10)
 assert.deepEqual(replay.tape,tape)
 const {frames,events,world:w}=replay
 assert.equal(frames[0].actors.length,10)
 assert.equal(new Set(frames[0].actors.map(p=>p.landing.x+','+p.landing.z)).size,10)
 assert.ok(frames.at(-1).alive<=1)
 assert.equal(tape.score[tape.result.winner].place,1)
 for(const type of ['land','pickup','upstairs','inside','glass','down','zone','cache']){
   assert.ok(events.some(e=>e.type===type),type)
 }
 const first=events.find(e=>e.type==='glass')
 assert.ok(!sample(replay,first.time-.2)[0].glass.includes(first.pane))
 assert.ok(sample(replay,first.time+.2)[0].glass.includes(first.pane))
 assert.ok(Object.values(tape.score).some(a=>a.weaponChanges>0))
 let last=w.zone(0)
 for(let i=1;i<=166;i++){
   const zone=w.zone(i)
   assert.ok(zone.r<=last.r&&dist(zone,last)+zone.r<=last.r+.0001)
   last=zone
 }
 assert.equal(last.r,0)
 assert.throws(()=>simulate({...tape,score:{}}))
})
