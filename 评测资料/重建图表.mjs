// Rebuild the two score files, group tables, per-book counts, match index,
// and each sampled decision's original observations from public match tapes.
import {readFileSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {Replay} from '../LaneBench/public/src/replay.js'
import {HEROES,ITEMS} from '../LaneBench/public/src/rules.js'
import {observe} from '../LaneBench/public/src/game.js'
import {sense,compileCondition} from '../LaneBench/public/src/strategy.js'
import {GUNS,MAPS,ARENAS,replay,facts} from '../ArcBench/public/src/engine.js'
import assert from 'node:assert/strict'
process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const commit=process.argv.includes('--write')
const input=name=>JSON.parse(readFileSync(name))
const staging=new Map()
const save=(name,body)=>staging.set('评测资料/'+name,body)
function scoresFromGames(){
const read=f=>JSON.parse(readFileSync(f))
const csv=(file,rows)=>save(file+'.csv','\ufeff'+rows.map(r=>r.map(x=>'"'+String(x??'').replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n')
const aNames=['Codex','Gemini Neon']
const actors=['codex','neon']
const game=['LaneBench','ArcBench']
const result={},usage={},details={},stats={}
for(const key of game){
 const lane=key==='LaneBench',base=key+'/public/'
 stats[key]={}
 details[key]={}
 const map=lane?Object.fromEntries(Object.entries(HEROES).map(([k,v])=>[k,v.role])):MAPS
 const header=['赛组',lane?'职业':'地图','种子','局次','蓝方'+(lane?'':'先手'),'红方','胜者','胜因',lane?'游戏秒数':'回合数']
 for(const name of aNames)for(const metric of lane?['击杀','补刀','累计金币','英雄伤害','60秒补刀','60秒经济','最终出装']:['剩余生命','累计伤害','命中轮次','行动回合','开盾次数','地裂弹次数','短跳次数','飞行次数','补给次数','自身掉层次数','绕后次数','破顶次数'])header.push(name+' '+metric)
 header.push('本机回放')
 const table=[header]
 const count={}
 for(const [set,label] of lane?[['matches','行为书正式赛'],['holdout','扩测']]:[['matches','正式赛'],['holdout','扩测']]){
  const rows=read(base+set+'/index.json'),actual=[]
  for(const item of rows){
   const t=read(base+set+'/'+item.file)
   const r=lane?t.result:t.score.result,reason=({cs:'补刀',kills:'击杀',ko:'击破',fall:'坠落',hp:'生命',draw:'平局'})[r.reason]
   const winner=t.players[r.winner]||'平局'
   const shape=lane?item.hero:item.map
   const row=[label,map[shape],item.seed,item.swapped?'B':'A',t.players.blue,t.players.red,winner,reason,lane?r.time:r.turn]
   const url='http://127.0.0.1:'+(lane?'4180':'4181')+'/?match='+item.file+(set==='matches'?'':'&set='+(set==='holdout'?'holdout':'v1'))
   const m={file:item.file,shape,winner,reason,side:r.winner,duration:lane?r.time:r.turn,seed:item.seed,swapped:item.swapped,url}
   let sample
   const shots=lane?null:replay(t).rounds
   if(lane){const playback=new Replay(t);sample=playback.seek(Math.min(t.ticks,60*playback.hz)).heroes}
   for(const [i,name] of aNames.entries()){
    const side=t.players.blue===name?'blue':'red'
    const decision=lane?t.frames.map(f=>f[side==='blue'?1:2]).filter(Boolean):t.actions.filter((a,k)=>k%2===(side==='blue'?0:1))
    const bins=((count[actors[i]]??={})[shape]??={})
    if(set!=='matches-v1')for(const d of decision){if(d.node>=0)bins[d.node]=(bins[d.node]||0)+1}
    if(lane){
      const v=t.score.find(p=>p.side===side),o=sample.find(p=>p.side===side)
      row.push(v.kills,v.cs,v.earned,v.damage,o.cs,o.earned,v.items.map(k=>ITEMS[k].name).join('/'))
      m[actors[i]]={cs:v.cs,kills:v.kills,gold:v.earned,damage:v.damage,early:o.cs,earlyGold:o.earned}
    }else{
      const v=t.score[side],guard=decision.filter(d=>d.guard).length,drill=decision.filter(d=>d.gun==='drill').length,move=decision.filter(d=>d.move).length
      const {flights,pickups,descents}=v,own=shots.filter(p=>p.before.side===side)
      const flanks=own.filter(p=>p.metrics.flank).length,breaches=own.filter(p=>p.metrics.breach>0).length
      row.push(v.hp,v.dealt,v.hits,v.fired,guard,drill,move,flights,pickups,descents,flanks,breaches)
      m[actors[i]]={flights,pickups,descents,flanks,breaches,hp:v.hp,dealt:v.dealt,hits:v.hits,fired:v.fired,guard,drill,move,split:decision.filter(d=>d.gun==='split').length,nova:decision.filter(d=>d.gun==='nova').length}
    }
   }
   row.push(url)
   table.push(row);actual.push(m)
  }
  const groups={}
  for(const role of ['all',...Object.keys(map)]){
   const v=actual.filter(e=>role==='all'||e.shape===role)
   const sum=(f)=>v.reduce((n,m)=>n+f(m),0)
   const dict=(field,keys)=>Object.fromEntries(keys.map(k=>[k,sum(m=>+(m[field]===k))]))
   const total={n:v.length,win:dict('winner',aNames),blue:sum(m=>+(m.side==='blue')),reason:dict('reason',lane?['补刀','击杀']:['击破','坠落']),avgTime:+(sum(m=>m.duration)/v.length).toFixed(2)}
   for(const k of actors)total[k]=Object.fromEntries(Object.keys(v[0][k]).map(q=>[q,lane?+(sum(m=>m[k][q])/v.length).toFixed(2):sum(m=>m[k][q])]))
   total.pair=[0,0,0]
   for(let i=0;i<v.length;i+=2){
    if(v[i].shape!==v[i+1].shape||v[i].seed!==v[i+1].seed)throw Error('pair failure')
    total.pair[v.slice(i,i+2).filter(e=>e.winner==='Codex').length]++
   }
   groups[role]=total
  }
  stats[key][set]=groups
  details[key][set]=actual
 }
 csv(lane?'中路逐局成绩':'炮战逐局成绩',table)
 usage[key]=count
}
save('分组统计.json',JSON.stringify(stats,null,2))
return {data:details,group:stats,usage}
}
const {data,group,usage}=scoresFromGames()
const books={}
const comps=['codex','neon']
const scores={}
const keys=new Map()
const valuesFor=(rule,state,lane)=>{
 if(!rule||!rule.when.length)return []
 if(!keys.has(rule))keys.set(rule,{
   names:[...new Set(rule.when.flatMap(t=>t.match(/[a-zA-Z]+/g)||[]))],
   tests:lane?rule.when.map(compileCondition):[]
 })
 const {names,tests}=keys.get(rule)
 const v=lane?sense(state).vars:facts(state)
 for(const test of tests)assert.ok(test(v),rule.label)
 return names.map(k=>{
   const n=v[k]
   if(typeof n==='boolean')return +n
   assert.ok(Number.isFinite(n),k)
   return +n.toFixed(6)
 })
}
for(const [id,game] of Object.entries(data)){
 const root=id+'/public/'
 const lane=id==='LaneBench'
 const p=books[id]={}
 for(const who of comps){
  const manual=input(root+'strategies/'+who+'.json')
  p[who]=manual
 }
 const segments=scores[id]={}
 for(const [set,rows] of Object.entries(game)){
  const picks=segments[set]=[]
  let total=0
  for(const r of rows){
   const t=input(root+set+'/'+r.file)
   const co=r.swapped?'red':'blue',ne=r.swapped?'blue':'red'
   assert.equal(t.players[co],'Codex')
   assert.equal(t.players[ne],'Gemini Neon')
   const stages=[]
   if(lane){
    const play=new Replay(t)
    assert.equal(t.version,'2.2.0')
    const g=play.game
    let c=0,b=0,k=0,pre=null
    const frame=()=>{
      const C=g.hero(co),N=g.hero(ne)
      const ratio=u=>Math.max(0,Math.round(100*u.hp/u.maxHp))
      const factors=(who,h)=>h.node>=0&&pre?valuesFor(p[who].roles[r.shape].rules[h.node],observe(pre,h.side),true):[]
      return [g.time,C.cs,N.cs,C.earned,N.earned,ratio(C),ratio(N),C.node??-1,N.node??-1,C.kills,N.kills,C.level,N.level,C.castAt===g.time?C.lastSkill:null,N.castAt===g.time?N.lastSkill:null,factors('codex',C),factors('neon',N)]
    }
    stages.push(frame())
    while(!g.result){
     if(g.tick%g.config.decision===0)pre=g.state()
     if(!play.next())break
     const a=g.hero(co),e=g.hero(ne)
     if(g.tick%50===0||g.result||a.castAt===g.time||e.castAt===g.time||a.cs!==c||e.cs!==b||a.kills+e.kills!==k){
      stages.push(frame());c=a.cs;b=e.cs;k=a.kills+e.kills
     }
    }
    assert.equal(stages.at(-1)[0],r.duration)
    assert.equal(c,r.codex.cs)
    assert.equal(b,r.neon.cs)
    assert.equal(k,r.codex.kills+r.neon.kills)
    r.build=[co,ne].map(side=>t.score.find(q=>q.side===side).items.map(x=>ITEMS[x].name))
   }else{
    const q=replay(t)
    for(const {a,before,after,metrics,launch} of q.rounds){
     stages.push([before.turn,after[co].hp,after[ne].hp,before.side===co?0:1,a.node,a.gun,a.angle,a.power,+a.guard,a.move,metrics.dig,metrics.damage,before.wind,metrics.selfDamage,metrics.blocked,valuesFor(p[before.side===co?'codex':'neon'].rules[a.node],before,false),a.fly?.deck??-1,launch.x,metrics.pickup,metrics.breach,metrics.drop,metrics.flank,metrics.heal])
    }
    assert.equal(stages.at(-1)[1],r.codex.hp);assert.equal(stages.at(-1)[2],r.neon.hp)
    assert.equal(stages.length,r.duration)
   }
   total+=stages.length
   r.ref=picks.length
   picks.push(stages)
  }
  console.log(id,set,rows.length,total)
 }
}

const enc=v=>JSON.stringify(v).replaceAll('<','\\u003c')
save('对局数据.js','/* 由比赛动作回放生成，供对战台离线查看。 */\nwindow.ARENA='+enc({data,group,books,usage,HEROES,ITEMS,MAPS:ARENAS,GUNS})+';\n')
save('战局曲线.js','/* 中路逐秒、补刀、施法与击杀时点，炮战每一发结算。 */\nwindow.TIMES='+enc(scores)+';\n')

for(const [file,text] of staging){
 if(commit)writeFileSync(file,text)
 else if(readFileSync(file,'utf8')!==text)throw Error(file+' 与动作记录重算的结果不符')
 console.log(commit?'已重建':'一致',file)
}
