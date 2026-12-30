import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createApp} from '../../LaneBench/server.mjs'
import {dashboard} from '../../评测资料/本机展台.mjs'
import {eligible,pairs,standings,laneRows,archiveReplay} from '../web/benchmarks.js'
import {table} from '../web/records.js'

const load=file=>JSON.parse(readFileSync(new URL(file,import.meta.url)))
const row=(id,blue,red,winner)=>({
 id,game:'arc',seed:7,map:'ridge',players:{blue,red},result:{winner,reason:'ko',turn:3}
})

test('换边按选手统计，平局占分母，胜率相同则并列',()=>{
 const a=row('1','甲','乙','blue'),b=row('2','乙','甲','blue'),c=row('3','甲','乙','draw')
 b.previous='1'
 const list=[a,b,c]
 assert.equal(pairs(list),1)
 assert.equal(pairs([a,{...b,seed:8}]),0)
 assert.equal(pairs([a,{...b,map:'rift'}]),0)
 assert.equal(pairs([a,{...b,previous:null}]),0)
 const ranking=standings(list)
 assert.equal(ranking.length,2)
 for(const item of ranking){
  assert.equal(item.rank,1)
  assert.equal(item.wins,1)
  assert.equal(item.blueWins,1)
  assert.equal(item.redWins,0)
  assert.equal(item.losses,1)
  assert.equal(item.draws,1)
  assert.equal(item.rate,1/3)
 }
})

test('本机榜单排除演示、同名和未计分对局，回放列表按文本显示选手名',()=>{
 const x=row('x','<i>Nova</i>','constructor','blue')
 const rows=[x,{...x,training:true},row('2','A','A','red'),row('3','A','B',null)]
 assert.deepEqual(eligible(rows),[x])
 assert.equal(standings([x])[0].name,x.players.blue)
 assert.match(table([x]),/&lt;i&gt;Nova&lt;\/i&gt;/)
 assert.doesNotMatch(table([x]),/<i>Nova<\/i>/)
})

test('逐回合实战按地图配对，保留相同胜率和先手信息',()=>{
 const rows=eligible(load('../web/showcase/index.json').filter(x=>x.game==='arc'))
 assert.equal(pairs(rows),4)
 assert.equal(rows.length,8)
 const ranking=standings(rows)
 assert.deepEqual(ranking.map(r=>[r.rank,r.wins,r.games,r.blueWins,r.redWins]),[[1,4,8,4,0],[1,4,8,4,0]])
})

test('中路榜单逐组匹配归档，榜单回放只读取索引内的场次',async t=>{
 const app=createApp({archive:null,dashboard})
 const base=await app.listen()
 t.after(()=>app.close())
 const request=globalThis.fetch
 t.mock.method(globalThis,'fetch',path=>request(new URL(path,base)))
 const report=load('../../评测资料/分组统计.json').LaneBench
 for(const set of ['matches','holdout']){
  const rows=await laneRows(set)
  assert.equal(rows.length,report[set].all.n)
  assert.equal(pairs(rows),rows.length/2)
  for(const key of ['all','mage','warrior','ranger']){
   const cohort=eligible(rows.filter(r=>key==='all'||r.map===key))
   assert.deepEqual(Object.fromEntries(standings(cohort).map(x=>[x.name,x.wins])),report[set][key].win)
  }
  const r=await archiveReplay(rows[0].id)
  assert.equal(r.tape.config.seed,rows[0].seed)
  assert.equal(r.tape.config.hero,rows[0].map)
  assert.deepEqual(r.tape.players,rows[0].players)
  assert.deepEqual(r.tape.result,rows[0].result)
 }
 assert.equal(await archiveReplay('bastion-2007-A'),null)
 assert.equal(await archiveReplay('holdout-../mage-223-A'),null)
 await assert.rejects(archiveReplay('holdout-mage-0-A'),/没有这场/)
 await assert.rejects(laneRows('unknown'),/没有这个/)
})

test('官网所用的图标、封面、样式与页面模块可以从平台加载',async t=>{
 const app=createApp({archive:null,dashboard})
 const url=await app.listen()+'/bench/'
 t.after(()=>app.close())
 for(const file of ['index.html','style.css','arena.css','lobby.css','field/arena.css','card-arc.webp','card-lane.webp','tide.webp','deck.webp','drop.webp','mark.svg','champions.webp','cup.webp','bot-blue.webp','bot-red.webp','lane.webp','arc.webp','benchmarks.js','lobby.js','guide.js','rank.js']){
  const r=await fetch(url+file)
  assert.equal(r.status,200,file)
  assert.ok((await r.arrayBuffer()).byteLength>100,file)
 }
})

test('多人赛按所有独立席位计胜率，未参赛的局数不进入分母',()=>{
 const a={game:'drop',players:{blue:'甲',red:'乙',p3:'丙'},result:{winner:'p3'},id:'one'}
 const b={...a,players:{blue:'乙',red:'甲',p3:'丁'},result:{winner:'red'},id:'two',previous:a.id}
 const rows=eligible([a,b])
 assert.equal(rows.length,2)
 assert.equal(pairs(rows),0)
 assert.deepEqual(standings(rows).map(r=>[r.games,r.wins,r.rate,r.rank]),
  [[1,1,1,1],[2,1,.5,2],[2,0,0,3],[1,0,0,3]])
 assert.equal(standings(rows)[0].name,'丙')
 assert.deepEqual(eligible([{...a,players:{...a.players,p3:' 甲'}},{...b,result:{winner:'p4'}}]),[])
})

test('内置行为树、纯本地策略、练习和导入战报不进入模型榜单',()=>{
 const fields=load('../web/showcase/fields.json')
 assert.equal(fields.length,3)
 assert.deepEqual(eligible(fields),[])
 const sessions=fields.map(r=>({...r,builtIn:false}))
 assert.equal(eligible(sessions).length,3)
 for(const flag of ['localBooks','human','imported','training']){
  assert.deepEqual(eligible(sessions.map(r=>({...r,[flag]:true}))),[])
 }
})
