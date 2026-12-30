import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {resultsCsv} from '../web/scores.js'

test('两类成绩用同一张表导出，字符串正确转义，隐藏凭证，标出来源',()=>{
 const load=name=>JSON.parse(readFileSync(new URL(name,import.meta.url)))
 const sides={blue:'=1+2',red:'选手 "B",2'}
 const t=load('../web/showcase/harbor-421-A.json')
 const l=load('../../LaneBench/public/matches/mage-223-A.json')
 const csv=resultsCsv([
   {id:'first',game:'arc',training:true,map:t.map,seed:t.seed,players:sides,result:t.score.result,tape:t,key:'private',endpoint:'hidden'},
   {id:'last',game:'lane',builtIn:true,map:'mage',seed:223,players:l.players,result:l.result,tape:l}
 ])
 assert.equal(csv.split('\r\n').length,4)
 assert.ok(csv.startsWith('\uFEFF'))
 assert.ok(csv.includes("\"'=1+2\""))
 assert.match(csv,/选手 ""B"",2/)
 assert.match(csv,/本机演示/)
 assert.match(csv,/示范存档/)
 assert.match(csv,/229\.16/)
 assert.doesNotMatch(csv,/private|hidden|undefined|null/)
})
