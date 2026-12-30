// Only uses the Node.js standard library. No remote inference or credentials. The full test suite starts loopback services.
import {readFileSync,readdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {spawnSync} from 'node:child_process'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {replay as replayArc} from './ArcBench/public/src/engine.js'
import {cards} from './Platform/web/field/catalog.js'
import {simulate} from './Platform/web/field/engine.js'
import {resultsCsv} from './Platform/web/scores.js'
import {turnEntry} from './ArcBench/public/src/turn.js'
import {Replay as LaneReplay} from './LaneBench/public/src/replay.js'
import {verifyPairs} from './LaneBench/bench/mirror.mjs'

const root=fileURLToPath(new URL('.',import.meta.url))
const quick=process.argv.includes('--quick')
const read=f=>readFileSync(join(root,f),'utf8'),json=f=>JSON.parse(read(f))
function verifyShowcase(){
 const dir='Platform/web/showcase/'
 const entries=json(dir+'index.json')
 const ids=new Set(entries.map(r=>r.id))
 assert.equal(ids.size,9)
 assert.equal(entries.length,9)
 const ref=entries.find(x=>x.id==='mage-223-A')
 const lane=json('LaneBench/public/matches/mage-223-A.json')
 assert.ok(new LaneReplay(lane).verify())
 assert.deepEqual(lane.players,ref.players)
 for(const k of ['time','winner','reason'])assert.equal(lane.result[k],ref.result[k])
 const records=[]
 let turns=0,first=0
 const wins={'Codex':0,'Gemini Neon':0,draw:0}
 for(const prefix of ['bastion-2007','harbor-421','ridge-437','rift-547']){
   for(const leg of ['A','B']){
     const id=prefix+'-'+leg,x=entries.find(row=>row.id===id)
     assert.equal(x?.game,'arc',id)
     const text=read(dir+id+'.json'),t=JSON.parse(text)
     assert.doesNotMatch(text,/endpoint|authorization|token|https?:|api[_-]?key|password|bearer/i)
     records.push({...x,tape:t})
     assert.equal(t.version,3)
     assert.equal(t.map+'-'+t.seed,prefix)
     assert.equal(t.map,x.map);assert.equal(t.seed,x.seed)
     assert.deepEqual(t.players,x.players)
     assert.equal(t.players.blue,leg==='A'?'Codex':'Gemini Neon')
     assert.equal(t.players.red,leg==='B'?'Codex':'Gemini Neon')
     assert.deepEqual(t.score.result,x.result)
     const {rounds,final}=replayArc(t)
     assert.deepEqual(final.result,x.result)
     assert.equal(rounds.length,t.decisions.length)
     assert.equal(rounds.length,x.result.turn)
     for(const [i,r] of rounds.entries()){
       const entry=t.decisions[i]
       assert.ok(!('node' in t.actions[i]))
       assert.ok(entry.bill.start===100&&entry.bill.left>=0)
       assert.deepEqual(entry,turnEntry(r,entry.ms,entry.attempts))
       turns++
     }
     wins[t.players[x.result.winner]||'draw']++
     if(x.result.winner==='blue')first++
   }
 }
 assert.equal(resultsCsv(records).replaceAll('\r\n','\n'),read('Platform/逐回合成绩.csv').replaceAll('\r\n','\n'),'八局成绩与导出 CSV 不一致')
 console.log('逐回合炮战 4 组换边、8 局、'+turns+' 次行动，物理与 AP 收支已复核。先手胜 '+first+' 局。',wins)
}
verifyShowcase()
function verifyFields(){
 const dir='Platform/web/showcase/'
 const entries=json(dir+'fields.json')
 assert.deepEqual(entries.map(x=>x.game).sort(),Object.keys(cards).sort())
 for(const x of entries){
   const text=read(dir+x.id+'.json'),tape=JSON.parse(text)
   assert.doesNotMatch(text,/endpoint|authorization|token|https?:|api[_-]?key|password|bearer/i)
   assert.equal(x.id,[tape.game,tape.map,tape.seed].join('-'))
   assert.equal(tape.game,x.game)
   assert.equal(tape.map,x.map)
   assert.equal(tape.seed,x.seed)
   assert.equal(Object.keys(tape.players).length,cards[x.game].maxSeats||2)
   assert.deepEqual(tape.players,x.players)
   assert.deepEqual(tape.result,x.result)
   assert.deepEqual(simulate(tape),tape)
   console.log(cards[x.game].name+' · '+tape.ticks+' 帧逻辑与 '+tape.events+' 个事件计数、各席成绩及胜负均已复核')
 }
}
verifyFields()
const payload=(name,variable)=>{
 const text=read('评测资料/'+name+'.js'),token='window.'+variable+'='
 const i=text.indexOf(token)
 assert.ok(i>=0,name+' 缺少数据')
 return JSON.parse(text.slice(i+token.length).trim().replace(/;$/,''))
}
const {books,group,data,usage}=payload('对局数据','ARENA')
assert.deepEqual(group,json('评测资料/分组统计.json'))
const series=payload('战局曲线','TIMES')
const tasks=payload('本机引擎','BOOK_TASKS')
const authors=['Codex','Gemini Neon'],keys=['codex','neon']
const sets=['matches','holdout']
const reasons={cs:'补刀',kills:'击杀',ko:'击破',fall:'坠落'}
const expected={LaneBench:[[30,30],[120,110]],ArcBench:[[60,45],[600,449]]}
let ng=0,commands=0,compared=0
for(const g of Object.keys(expected)){
 const lane=g==='LaneBench'
 const pub=g+'/public/'
 assert.equal(tasks[g],read(g+'/docs/参赛题.txt'))
 const used={codex:{},neon:{}}
 for(const who of keys)assert.deepEqual(books[g][who],json(pub+'strategies/'+who+'.json'))
 const csv=read('评测资料/'+(lane?'中路':'炮战')+'逐局成绩.csv').trim().split(/\r?\n/).slice(1)
 let cursor=0
 for(const [j,set] of sets.entries()){
  const folder=pub+set+'/',index=json(folder+'index.json'),rows=data[g][set],paths=series[g][set]
  const [total,coWins]=expected[g][j]
  assert.equal(index.length,total);assert.equal(rows.length,total);assert.equal(paths.length,total)
  assert.equal(new Set(index.map(a=>a.file)).size,total)
  const pair=[0,0,0]
  let blue=0,co=0
  for(const [i,item] of index.entries()){
   const row=rows[i],points=paths[i],last=points.at(-1)
   assert.equal(row.file,item.file);assert.equal(row.ref,i)
   assert.equal(row.shape,lane?item.hero:item.map)
   assert.equal(row.seed,item.seed)
   assert.equal(item.swapped,!!(i%2))
   assert.equal(row.swapped,item.swapped)
   assert.equal(item.file,row.shape+'-'+row.seed+'-'+(row.swapped?'B':'A')+'.json')
   const t=json(folder+item.file)
   assert.deepEqual(t.players,item.players)
   assert.equal(t.players.blue,authors[i%2]);assert.equal(t.players.red,authors[1-i%2])
   assert.deepEqual(t.score,item.score)
   const result=lane?t.result:t.score.result
   assert.equal(t.players[result.winner],row.winner)
   assert.equal(reasons[result.reason],row.reason)
   assert.equal(row.duration,lane?result.time:result.turn)
   assert.equal(row.duration,last[0])
   assert.ok(points.every((p,i)=>!i||p[0]>points[i-1][0]))
   assert.ok(csv[cursor].includes('"'+row.winner+'","'+row.reason+'"')&&csv[cursor++].includes(row.url))
   if(lane){
    assert.equal(t.version,'2.2.0');assert.equal(t.config.cs,100);assert.equal(t.config.kills,2)
    assert.equal(t.config.decision,10);assert.equal(t.config.hero,item.hero);assert.equal(t.config.seed,item.seed)
    assert.deepEqual(t.result,item.result);assert.equal(t.ticks,item.ticks)
   }else{
    assert.equal(t.version,2);assert.equal(t.seed,item.seed);assert.equal(t.map,item.map)
    for(const [j,a] of t.actions.entries()){
     const p=points[j]
     assert.equal(p[16],a.fly?.deck??-1)
     if(a.fly)assert.equal(p[17],a.fly.x)
    }
   }
   for(const [n,k] of keys.entries()){
    const idx=n^+item.swapped,side=idx===0?'blue':'red'
    const d=lane?t.score.find(u=>u.side===side):t.score[side]
    if(lane){
     assert.equal(row[k].cs,d.cs);assert.equal(last[1+n],d.cs)
     assert.equal(row[k].kills,d.kills);assert.equal(last[9+n],d.kills)
     assert.equal(row[k].gold,d.earned);assert.equal(last[3+n],d.earned)
     assert.equal(row[k].damage,d.damage)
     const minute=points.find(p=>p[0]===60)
     assert.equal(row[k].early,minute[1+n]);assert.equal(row[k].earlyGold,minute[3+n])
    }else{assert.equal(row[k].hp,d.hp);assert.equal(last[1+n],d.hp);assert.equal(row[k].fired,d.fired)
     for(const name of ['flights','pickups','descents'])assert.equal(row[k][name],d[name])}
    const counter=used[k][row.shape]??={}
    const orders=lane?t.frames.map(a=>a[idx+1]):t.actions.filter((x,j)=>j%2===idx)
    for(const a of orders){
     assert.ok(Number.isInteger(a.node))
     if(a.node>=0)counter[a.node]=(counter[a.node]||0)+1
    }
    commands+=orders.length
   }
   if(row.winner===authors[0])co++
   if(row.side==='blue')blue++
   if(i%2){
    assert.equal(row.shape,rows[i-1].shape);assert.equal(row.seed,rows[i-1].seed)
    pair[Number(row.winner===authors[0])+Number(rows[i-1].winner===authors[0])]++
   }
   ng++
  }
  const summary=group[g][set].all
  assert.equal(co,coWins);assert.equal(blue,summary.blue);assert.equal(summary.n,total)
  assert.equal(co,summary.win.Codex);assert.equal(total-co,summary.win[authors[1]]);assert.deepEqual(pair,summary.pair)
  if(lane)compared+=verifyPairs(join(root,folder)).comparisons
  console.log(g,set,total,'局 · Codex',co,'比',total-co,'Neon')
 }
 assert.deepEqual(used,usage[g]);assert.equal(cursor,csv.length)
}
assert.equal(ng,810);assert.equal(commands,588602);assert.equal(compared,291766)
const extra=json('ArcBench/public/challenge/index.json')
assert.equal(extra.length,20)
assert.equal(extra.filter(g=>g.players[g.score.result.winner]==='Codex').length,8)
for(const item of extra){
 const t=json('ArcBench/public/challenge/'+item.file)
 assert.equal(t.version,2);assert.equal(t.map,'bastion');assert.deepEqual(t.score,item.score)
}
console.log('双闸要塞挑战单独统计，20 局 · Codex 8 比 12 Neon')
console.log('四份行为书、赛题、分支计数、成绩、镜像与索引一致。归档含',commands,'次动作。')
if(!quick){
 const run=(dir,args)=>{
  const {error,status}=spawnSync(process.execPath,args,{cwd:join(root,dir),stdio:'inherit'})
  if(error)throw error
  if(status!==0)throw Error(dir+' 复验未通过')
 }
 run('Platform',['--test',...readdirSync(join(root,'Platform/test')).filter(k=>k.endsWith('.test.mjs')).map(k=>'test/'+k)])
 for(const g of Object.keys(expected)){
  run(g,['--test',...readdirSync(join(root,g,'test')).filter(k=>k.endsWith('.test.mjs')).map(k=>'test/'+k)])
  console.log('正在从头复算',g)
  run(g,['bench/reproduce.mjs'])
 }
 console.log('全量检查通过。逐回合实战可以从动作重放，旧版行为书的每次决策均可复现。')
}else console.log('快速检查通过。去掉 --quick 可重新运行引擎、解释行为书并逐步核对。')
