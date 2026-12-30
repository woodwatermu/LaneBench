import {disciplines,fixtures,board,overall} from './league-stats.js'
import {games,reason} from './ui.js'
import {encodeCsv} from './scores.js'

export async function readLeague(){
 const res=await fetch('./league/index.json',{cache:'no-cache'})
 if(!res.ok)throw Error('无法载入模型联赛')
 const batch=await res.json()
 const {models,rows}=batch
 const names=new Set(models.map(m=>m.name))
 if(batch.version!==1||names.size!==models.length||fixtures(rows).pending.length||
    rows.some(x=>!games[x.game].map[x.map]||Object.values(x.players).some(n=>!names.has(n))))throw Error('赛季数据不完整')
 return batch
}
export const percent=rate=>rate==null?'—':(100*rate).toFixed(2)+'%'
export function standings(rows,models,game){
 const names=models.map(m=>m.name)
 if(game==='all'){
   const table=overall(rows,names)
   const pool=models.filter(m=>!m.unavailable)
   // During a rolling publication, one mirrored pair isn't a complete
   // round robin. Wait for equal opponent coverage before awarding a rank.
   const complete=disciplines.every(id=>{
     const field=board(rows,id)
     if(field.length!==pool.length||!field.every(r=>r.played===field[0].played))return false
     if(id==='drop')return rows.filter(m=>m.game===id).every(m=>Object.keys(m.players).length===pool.length)
     const pairs=new Map()
     for(const row of rows)if(row.game===id){
       const pair=JSON.stringify(Object.values(row.players).sort())
       pairs.set(pair,(pairs.get(pair)||0)+1)
     }
     return pairs.size===pool.length*(pool.length-1)/2&&new Set(pairs.values()).size===1
   })
   if(complete)return table
   return table.map(r=>({...r,rate:null,rank:null})).sort((a,b)=>b.count-a.count||a.name.localeCompare(b.name,'en'))
 }
 const results=board(rows,game)
 return [...results,...names.filter(n=>!results.some(r=>r.name===n)).map(name=>({name,played:0,rank:null,rate:null}))]
}
export function rankingCsv(rows,models,game){
 const ffa=game==='drop',total=game==='all'
 const labels=total?disciplines.map(g=>games[g].name+'得分率'):
   ffa?['第一名次数','平均名次','吃鸡率']:['胜','平','负','蓝方胜局','蓝方场次','红方胜局','红方场次']
 const header=['排名','模型','模型 ID','思考档位','状态','项目','参赛场次',total?'综合得分率':'得分率',...labels]
 const body=standings(rows,models,game).map(r=>{
   const m=models.find(m=>m.name===r.name)
   const state=m.unavailable?'未参赛':r.rank?'已排名':'待完赛'
   const extra=total?r.cells.map(c=>percent(c?.rate)):!r.played?labels.map(()=>''):
    ffa?[r.wins,r.average.toFixed(3),percent(r.wins/r.played)]:[r.wins,r.draws,r.losses,r.firstWins,r.first,r.secondWins,r.second]
   return [r.rank,r.name,m.id,m.effort,state,total?'综合':games[game].name,r.played,percent(r.rate),...extra]
 })
 return encodeCsv([header,...body])
}
export function matchesCsv(rows,models){
 const byName=new Map(models.map(m=>[m.name,m]))
 const header=['对局 ID','游戏','地图或职业','种子','席位','模型','模型 ID','思考档位','参赛人数','名次','胜方','结束原因','时长秒','回合数','本局得分']
 const body=rows.flatMap(r=>{
   const {players,result,places}=r
   const size=Object.keys(players).length
   return Object.entries(players).map(([seat,name],i)=>{
     const model=byName.get(name),draw=result.winner==='draw',won=result.winner===seat
     const place=places?.[seat]??(won?1:draw?'平':2)
     const score=places?(size-place)/(size-1):won?1:draw?0.5:0
     const label=places?i+1:r.game==='arc'?(seat==='blue'?'先手':'后手'):(seat==='blue'?'蓝方':'红方')
     return [r.id,games[r.game].name,games[r.game].map[r.map],r.seed,label,name,model.id,model.effort,size,place,
       players[result.winner]||'平局',reason[result.reason]||result.reason,result.time,result.turn,Number(score.toFixed(8))]
   })
 })
 return encodeCsv([header,...body])
}
export function saveCsv(data,name){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([data],{type:'text/csv;charset=utf-8'}))
 a.download='GameBench-S1-'+name+'.csv'
 a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),4000)
}
