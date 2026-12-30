import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createApp} from '../../LaneBench/server.mjs'
import {dashboard} from '../../评测资料/本机展台.mjs'
import {portrait,loadout,unitBadge} from '../web/field/badges.js'
import {merch} from '../web/field/weapons.js'
import {table} from '../web/field/arsenal.js'
import {cards} from '../web/field/catalog.js'

test('选手、军械库和生产栏中的每个模型都有独立图标',()=>{
 for(const [render,keys] of [
   [portrait,Array.from({length:cards.drop.maxSeats},(_,i)=>i)],
   [loadout,Object.keys(merch)],
   [unitBadge,Object.keys(table)]
 ]){
   const icons=keys.map(render)
   assert.equal(new Set(icons).size,keys.length)
   for(const icon of icons){
     const pos=icon.match(/background-position:([\d.]+)% ([\d.]+)%/)
     assert.ok(pos&&pos.slice(1).every(v=>Number(v)>=0&&Number(v)<=100))
     assert.match(icon,/aria-hidden="true"/)
   }
 }
 assert.equal(portrait(-1),'')
 assert.equal(portrait(cards.drop.maxSeats),'')
 assert.equal(loadout('unknown'),'')
 assert.equal(unitBadge('wait'),'')
})

test('经对战台的静态路由可直接加载三款游戏场景插画和透明图集',async t=>{
 const app=createApp({archive:null,dashboard})
 t.after(()=>app.close())
 const base=await app.listen()+'/bench/'
 for(const file of ['field/deck-stage','field/drop-stage','field/tide-stage','field/faces','field/kit','field/forces']){
   const r=await fetch(base+file+'.webp')
   assert.equal(r.status,200,file)
   assert.equal(r.headers.get('content-type'),'image/webp')
   const header=Buffer.from(await r.arrayBuffer())
   assert.equal(header.toString('ascii',0,4),'RIFF')
   assert.equal(header.toString('ascii',8,12),'WEBP')
   assert.equal(header.readUInt32LE(4)+8,header.length)
 }
})
