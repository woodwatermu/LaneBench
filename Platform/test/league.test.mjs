import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {fixtures,board,overall,disciplines,opponents} from '../web/league-stats.js'
import {matchesCsv,rankingCsv,standings,localSeason} from '../web/league-data.js'
import {convoyZ} from '../web/field/convoy.js'
import {table} from '../web/records.js'
import {schedule} from '../league/competition.mjs'
import {season,seasonReader,publish} from '../league/archive.mjs'
import {createApp} from '../../LaneBench/server.mjs'
import {dashboard} from '../../评测资料/本机展台.mjs'

const people=['甲','乙','丙'].map((name,i)=>({name,id:'model-'+i,effort:'high'}))
const roster=Object.fromEntries(people.map(p=>[p.id,p]))
const maps={arc:'bastion',lane:'mage',tide:'delta',deck:'sol',drop:'cove'}
function pair(game='deck',{a='甲',b='乙',map=maps[game],seed=1,win='甲',draw=false}={}){
 return ['a','b'].map((leg,i)=>{
   const players=i?{blue:b,red:a}:{blue:a,red:b}
   const result={winner:draw&&i?'draw':players.blue===win?'blue':'red',reason:'points',time:5}
   return {id:['s1',game,map,seed,leg].join('-'),game,map,seed,players,result}
 })
}

test('每个换边组必须同图同种子，双方各执蓝方一次',()=>{
 const [a,b]=pair()
 assert.deepEqual(fixtures([b,a]).accepted,[b,a])
 assert.equal(fixtures([a]).pending.length,1)
 assert.equal(fixtures([a,{...b,map:'dock'}]).pending.length,2)
 assert.equal(fixtures([a,{...b,seed:2}]).pending.length,2)
 assert.equal(fixtures([a,{...b,players:a.players}]).pending.length,2)
 assert.throws(()=>fixtures([a,a]))
 for(const m of [{players:{blue:'甲',red:'甲'}},{players:{blue:'甲 ',red:'甲'}},{players:{blue:'甲',red:''}},
  {result:null},{game:'unknown'},{result:{winner:'green'}}])assert.throws(()=>fixtures([{...a,...m}]))
})

test('参赛名单锁定后，换边次数与每张地图的种子数量与战果无关',()=>{
 const rules={lane:10,tide:6,deck:10}
 for(const [game,seeds] of Object.entries(rules)){
   const list=schedule(game,roster)
   assert.equal(list.length,seeds*3*3*2)
   assert.deepEqual(list,schedule(game,roster,['model-2','model-1','model-0']))
   assert.equal(new Set(list.map(m=>m.id)).size,list.length)
   assert.equal(new Set(list.map(m=>m.seed)).size,seeds*3)
   const subset=schedule(game,roster,['model-0','model-2'])
   assert.ok(subset.every(m=>list.find(a=>m.id===a.id)))
 }
})

test('所有选手轮换全部席位，生存得分按名次归一',()=>{
 const seats=schedule('drop',roster)
 assert.equal(seats.length,3*12*3)
 const list=seats.map(m=>({...m,result:{winner:'blue'},places:{blue:1,red:2,p3:3}}))
 assert.equal(fixtures(list).accepted.length,list.length)
 assert.equal(fixtures(list.slice(1)).pending.length,2)
 const bad=structuredClone(list)
 bad[0].places.red=1
 assert.equal(fixtures(bad).pending.length,3)
 const repeated=structuredClone(list)
 repeated[1].players=repeated[0].players
 assert.equal(fixtures(repeated).pending.length,3)
 const lines=board(list,'drop')
 assert.equal(lines.length,3)
 for(const row of lines){
   assert.equal(row.wins,36)
   assert.equal(row.rank,1)
   assert.equal(row.average,2)
   assert.equal(row.rate,0.5)
 }
 const single=board(list.slice(0,1),'drop')
 assert.deepEqual(single.map(x=>x.rate),[1,.5,0])
})

test('平局各得半分，按游戏和地图隔离，更多局数不增加综合权重',()=>{
 const first=pair('deck',{draw:true})
 const other=pair('deck',{map:'second',win:'乙'})
 const list=[...first,...other,...pair('arc')]
 const [a,b]=board(list,'deck','sol')
 assert.equal(a.rate,.75)
 assert.deepEqual([a.first,a.second,a.firstWins,a.secondWins],[1,1,1,0])
 assert.equal(b.rate,.25)
 assert.equal(board(list,'deck')[0].name,'乙')
 assert.equal(board(list,'arc')[0].name,'甲')
 const rows=disciplines.flatMap(g=>pair(g,{win:g==='lane'?'乙':'甲'}))
 for(const row of rows)if(row.game==='drop')row.places=row.players.blue==='甲'?{blue:1,red:2}:{blue:2,red:1}
 for(let seed=2;seed<24;seed++)rows.push(...pair('lane',{seed,win:'乙'}))
 const total=overall(rows,people.map(x=>x.name))
 assert.deepEqual(total.map(q=>[q.rate,q.rank]),[[.8,1],[.2,2],[null,null]])
 // The last active opponent has not entered. Show work in progress instead of a false champion.
 assert.ok(standings(rows,people,'all').every(r=>!r.rank))
 const absent=people.map(m=>({...m,unavailable:m.name==='丙'}))
 assert.equal(standings(rows,absent,'all')[0].name,'甲')
 assert.equal(standings(rows,absent,'all')[2].rate,null)
 const missing=rows.filter(m=>m.game!=='arc')
 assert.ok(overall(missing,['甲','乙']).every(r=>r.rate==null))
})

test('联赛 CSV 保留实际模型 ID，防止名称作为公式执行，导出不混入空席战绩',()=>{
 const models=[{...people[0],name:'=x"y'},people[1],{...people[2],unavailable:true}]
 const rows=pair('arc',{a:models[0].name,win:models[0].name})
 for(const text of [rankingCsv(rows,models,'arc'),matchesCsv(rows,models)]){
   assert.equal(text[0],'\uFEFF')
   assert.ok(text.includes('model-0'))
   assert.ok(text.includes(`"'=x""y"`))
 }
 assert.match(matchesCsv(rows,models),/后手/)
 assert.match(rankingCsv(rows,models,'arc'),/未参赛/)
 assert.ok(!matchesCsv(rows,models).includes('model-2'))
 assert.match(table([{...rows[0],league:true,builtIn:true}],true),/逐回合 · A/)
})

test('整条护航航线与原裁判位置逐帧一致',()=>{
 const samples=[]
 for(let start=1600;start<=12000;start+=1800){
   for(let step=0;step<=700;step++){
     samples.push(convoyZ(((start+step)/10-start/10)/70))
   }
 }
 assert.equal(samples.length,4206)
 assert.equal(createHash('sha256').update(JSON.stringify(samples)).digest('hex'),
  '3e3329212d9f916f6aef5566381d2fbd2798d88bee2a8be8e92aeb2c39dfc99f')
})

test('压缩档案可整批或随机读取，缺席者不能计分，索引与单局损坏均被发现',t=>{
 const folder=mkdtempSync(join(tmpdir(),'gamebench-league-'))
 t.after(()=>rmSync(folder,{recursive:true,force:true}))
 const input=pair().map(m=>({...m,load:()=>({...m,format:'gamebench'})}))
 const reader=seasonReader(folder)
 assert.equal(reader(),null)
 assert.throws(()=>publish(folder,people,input.slice(0,1)))
 assert.throws(()=>publish(folder,[{...people[0],unavailable:true},people[1]],input))
 const first=publish(folder,people,input)
 const a=reader()
 assert.equal(a.catalog.id,first.id)
 assert.equal(reader(),a)
 assert.equal(a.get('../index'),null)
 assert.equal(a.get('s1-deck-unknown'),null)
 const pack=join(folder,'deck.jsonl.gz')
 const original=readFileSync(pack)
 const parsed=gunzipSync(original).toString().trim().split('\n').map(x=>JSON.parse(x))
 assert.deepEqual(parsed,input.map(m=>m.load()))
 assert.deepEqual(a.get(input[1].id).tape,parsed[1])
 const published=publish(folder,people.slice(0,2),input)
 assert.notEqual(published.id,first.id)
 const b=reader()
 assert.equal(b.catalog.id,published.id)
 const broken=Buffer.from(original)
 broken[0]^=1
 writeFileSync(pack,broken)
 assert.throws(()=>b.get(input[0].id))
 assert.deepEqual(b.get(input[1].id).tape,parsed[1])
 const index=join(folder,'index.json')
 const altered=JSON.parse(readFileSync(index))
 altered.rows[0].result.winner='draw'
 writeFileSync(index,JSON.stringify(altered))
 assert.throws(()=>season(folder))
})

test('榜单页面只读取索引和已登记回放，支持压缩、缓存和换边记录',async t=>{
 const batch=season()
 const app=createApp({archive:null,dashboard})
 const url=await app.listen()+'/bench/'
 t.after(()=>app.close())
 for(const asset of ['league.js','league-live.js','league-stats.js','league-data.js','league.css','field/convoy.js']){
   const response=await fetch(url+asset)
   assert.equal(response.status,200)
   await response.arrayBuffer()
 }
 const pulse=await fetch(url+'showcase/league-live.json')
 assert.equal((await pulse.json()).id,batch.catalog.id)
 const index=url+'league/index.json'
 const response=await fetch(index,{headers:{'accept-encoding':'gzip'}})
 assert.equal(response.headers.get('content-encoding'),'gzip')
 assert.deepEqual(await response.json(),batch.catalog)
 const tag=response.headers.get('etag')
 assert.ok(tag)
 assert.equal((await fetch(index,{headers:{'if-none-match':tag}})).status,304)
 const identity=await fetch(index,{method:'HEAD',headers:{'accept-encoding':'gzip;q=0'}})
 assert.equal(identity.headers.get('content-encoding'),null)
 assert.equal((await identity.text()).length,0)
 for(const game of disciplines){
   const sample=batch.catalog.rows.find(r=>r.game===game)
   assert.ok(sample,game)
   const record=await (await fetch(url+'league/'+sample.id+'.json')).json()
   assert.deepEqual(record,batch.get(sample.id))
   assert.equal(record.builtIn,true)
   assert.match(table([record],true),/\?example=s1-/)
 }
 for(const path of ['league/s1-deck-absent.json','league/deck.jsonl.gz','league/data/index.json','league/verify.mjs']){
   assert.equal((await fetch(url+path)).status,404,path)
 }
})

test('每位对手的直接交锋与项目排名相符，生存赛只比较两人的名次',()=>{
 const battles=[...pair('tide',{draw:true}),...pair('tide',{b:'丙',win:'丙',seed:11})]
 const rivals=opponents(battles,'甲','tide')
 assert.deepEqual(rivals.map(x=>[x.name,x.wins,x.draws,x.losses,x.rate]),[['乙',1,1,0,.75],['丙',0,0,2,0]])
 assert.equal(board(battles,'tide').find(m=>m.name==='甲').rate,(rivals[0].rate+rivals[1].rate)/2)
 const survival=schedule('drop',roster).slice(0,3).map(m=>{
   const places=Object.fromEntries(Object.entries(m.players).map(([s,n])=>[s,{'甲':1,'乙':2,'丙':3}[n]]))
   return {...m,places,result:{winner:Object.keys(places).find(k=>places[k]===1)}}
 })
 const ffa=opponents(survival,'乙','drop')
 assert.deepEqual(ffa.map(x=>[x.name,x.played,x.rate]),[['丙',3,1],['甲',3,0]])
 assert.equal(board(survival,'drop').find(m=>m.name==='乙').rate,.5)
 const partial=opponents([...battles,...survival],'甲')
 assert.ok(partial.every(x=>x.rate==null))
 const all=opponents([...battles,...survival,...pair('lane'),...pair('arc'),...pair('deck')],'甲')
 assert.equal(all.find(x=>x.name==='乙').rate,.95)
})

test('赛季大厅只带两行成绩及五个精选场次，固定题面与提交记录一致',async()=>{
 const {highlights}=await import('../league/preview.mjs')
 const {strategyPrompt,liveSchedule,turnPrompts}=await import('../league/season-one.mjs')
 const batch=season()
 const {models}=batch.catalog
 const snapshot=highlights(batch.catalog)
 assert.equal(snapshot.examples.length,5)
 assert.equal(new Set(snapshot.examples.map(r=>r.game)).size,5)
 assert.equal(snapshot.leaders.length,2)
 assert.ok(Buffer.byteLength(JSON.stringify(snapshot))<4096)
 assert.ok(snapshot.examples.every(r=>r.league&&!r.tape&&r.id.startsWith('s1-')))
 const schedule=liveSchedule(models)
 assert.equal(schedule.length,30)
 assert.equal(new Set(schedule.map(m=>m.id)).size,30)
 assert.ok(schedule.every(m=>!Object.values(m.players).includes('MiniMax M4')))
 const data=JSON.parse(readFileSync(new URL('../league/data/requests.json',import.meta.url)))
 const sha=text=>createHash('sha256').update(text).digest('hex')
 for(const row of data.strategies)assert.equal(sha(strategyPrompt(row.game,row.hero)),row.originalInputSha256)
 const sample=snapshot.examples.find(x=>x.game==='arc')
 const selected=data.turns.filter(r=>r.id===sample.id)
 assert.deepEqual(turnPrompts(batch.get(sample.id).tape).map(sha),selected.map(r=>r.originalInputSha256))
})

test('中路和炮战导入从原始策略或操作复算，拒绝篡改的战果和身份',async()=>{
 const {verifyArc,verifyLane}=await import('../web/field/duel-import.js')
 const lane=await import('../../LaneBench/public/src/duel.js')
 const engine=await import('../../ArcBench/public/src/engine.js')
 const turn=await import('../../ArcBench/public/src/turn.js')
 const batch=season()
 for(const game of ['lane','arc']){
   const {id}=batch.catalog.rows.find(row=>row.game===game)
   const {tape}=batch.get(id)
   const verify=game==='arc'?input=>verifyArc(input,engine,turn):input=>verifyLane(input,lane)
   const restored=verify(tape)
   assert.equal(restored.game,game)
   assert.deepEqual(JSON.parse(JSON.stringify(restored.tape)),tape)
   const bad=structuredClone(tape)
   ;(bad.result||bad.score.result).winner='forged'
   assert.throws(()=>verify(bad))
   assert.throws(()=>verify({...tape,league:'invalid'}))
   assert.throws(()=>verify({...tape,players:{...tape.players,extra:'其他席位'}}))
   const altered=structuredClone(tape)
   if(game==='lane')altered.frames[0][0]++
   else altered.decisions[0].bill.total++
   assert.throws(()=>verify(altered))
 }
})

test('个人综合榜只统计已完成接口对局，缺项待完赛，猎场按真实席位名次计分',()=>{
 const rows=disciplines.map((game,i)=>({
   id:'abcdef'+i,game,players:{blue:' 甲 ',red:'乙'},result:{winner:i===0?'draw':'blue'}
 }))
 const last=rows.at(-1)
 last.players.p3='丙'
 last.summary={score:{blue:{place:1},red:{place:3},p3:{place:2}}}
 const ignored=['human','localBooks','training','imported','builtIn'].map(flag=>({...rows[1],[flag]:true}))
 ignored.push({...rows[1],players:{blue:'甲',red:' 甲 '}},{...last,summary:null})
 const history=localSeason([...rows,...ignored])
 assert.equal(history.excluded,ignored.length)
 assert.equal(history.rows.length,5)
 assert.equal(history.models.length,3)
 assert.equal(history.models[0].name,'甲')
 assert.ok(history.models.every(m=>!m.id.includes(m.name)))
 const ranked=standings(history.rows,history.models,'all')
 assert.deepEqual(ranked.map(m=>[m.rank,m.rate,m.played]),[[1,.9,5],[2,.1,5],[null,null,1]])
 assert.equal(ranked[2].cells[4].rate,.5)
 for(const csv of [rankingCsv(history.rows,history.models,'all'),matchesCsv(history.rows,history.models)]){
   assert.ok(csv.includes('显示名称'))
   assert.doesNotMatch(csv,/思考档位|seat-|模型 ID/)
 }
})

test('炮战进度分开显示已结算、已成组和仍在决策的对局，不计入待换边的胜局',async()=>{
 const {livePanel}=await import('../web/league-live.js')
 const batch={id:'t1',models:[{name:'A'},{name:'B <玩家>'},{name:'缺席',unavailable:true}],rows:[]}
 const waiting=[{map:'harbor',turn:4,blue:'B <玩家>',red:'A',side:'red',since:2000,hp:[519,602],other:'B <玩家>'}]
 const data={id:'t1',done:1,total:2,posted:0,waiting}
 const html=livePanel(batch,data,68000)
 assert.match(html,/已结束 1 \/ 2 局/)
 assert.match(html,/0 局已计分 · 1 局待换边核验/)
 assert.match(html,/1 分 06 秒/)
 assert.match(html,/A 正在决策/)
 assert.match(html,/B &lt;玩家&gt; 获胜/)
 assert.doesNotMatch(html,/<玩家>/)
 for(const patch of [{posted:1},{id:'old'},{total:4},{done:3},{done:2},{waiting:[]}]){
   assert.equal(livePanel(batch,{...data,...patch}),'')
 }
 assert.doesNotMatch(livePanel(batch,{...data,waiting:[{...waiting[0],since:'<b>'}]}),/data-began/)
 assert.match(livePanel(batch,{...data,waiting:[],done:2}),/正在核验回放/)
 assert.deepEqual(batch.rows,[])
})

test('首季全部场次、模型记录、策略和炮战账单均可离线核验',async()=>{
 const {inspect}=await import('../league/audit.mjs')
 const batch=season()
 const data=JSON.parse(readFileSync(new URL('../league/data/requests.json',import.meta.url)))
 const {size,total,books,turns,attempts,recomputed}=inspect(batch,data,{quick:true})
 assert.deepEqual(size,{lane:900,arc:30,tide:540,deck:900,drop:216})
 assert.equal(batch.catalog.rows.length,2586)
 assert.equal(books.size,36)
 assert.equal(turns,data.turns.length)
 assert.ok(attempts>=turns)
 assert.equal(recomputed,42)
 const active=total.filter(m=>m.rank)
 assert.equal(active.length,6)
 assert.ok(active.every(m=>m.played===1006&&m.count===5))
 assert.deepEqual(total.filter(m=>m.rank==null).map(m=>[m.name,m.rate,m.played]),[['MiniMax M4',null,0]])
 assert.deepEqual(standings(batch.catalog.rows,batch.catalog.models,'all'),total)
 const damaged=structuredClone(data)
 // The verifier rejects an otherwise plausible record for a different player.
 damaged.turns[0].model='unregistered'
 assert.throws(()=>inspect(batch,damaged,{quick:true}))
})
