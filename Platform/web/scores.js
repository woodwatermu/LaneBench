import {metrics,isField} from './field/catalog.js'
import {games,reason,sides,sideName} from './ui.js'

const labels=['请求次数','响应毫秒','剩余生命','造成伤害','英雄击杀','补刀','金币','飞行','拾取补给','消耗AP']
const quote=value=>{
 const s=String(value??'').replaceAll('"','""')
 // Spreadsheet apps can interpret user-selected names as formulas, even in a quoted cell.
 return '"'+(/^[\s\uFEFF]*[=+\-@]/u.test(s)?"'":'')+s+'"'
}
export const encodeCsv=rows=>'\uFEFF'+rows.map(row=>row.map(quote).join(',')).join('\r\n')+'\r\n'
const source=r=>r.imported?'导入战报':r.human?'自由练习':r.localBooks?'本地行为树':r.training?'本机演示':r.builtIn?'示范存档':'接口对局'
function seatsCsv(entries){
 const header=['对局','来源','游戏','职业或地图','种子','参赛人数','席号','选手','控制方式','名次','胜方','结束原因','时长秒','存活秒','淘汰','伤害',
   '拾取','换枪','治疗','空投','进屋','登楼','破窗','高处淘汰','风暴伤害','移动米','命中率 %','剩余生命','回合胜数','战区积分','补刀','飞行','请求次数','响应毫秒']
 const data=entries.flatMap(r=>{
   const {game:g,players,tape:t,result}=r
   const keys=Object.keys(players),victor=players[result.winner]
   return keys.map((k,i)=>{
     const p=g==='lane'?t.score.find(q=>q.side===k):t.score[k]
     const stats=r.stats?.[k]
     const place=p.place??(result.winner===k||!victor?1:2)
     const mode=r.human&&!i?'手动':r.imported?'已存行为树':stats?.local||r.localBooks||r.human?'本地行为树':r.builtIn?'示范存档':'接口'
     return [r.id,source(r),games[g].name,games[g].map[r.map],r.seed,keys.length,i+1,players[k],mode,place,victor||'平局',
       reason[result.reason],result.time,p.survival,p.kills,p.dealt??p.damage,p.pickups,p.weaponChanges,p.heals,p.air,p.houses,p.upstairs,p.windows,p.highKills,p.storm,p.travel,
       p.accuracy,p.hp,p.wins,p.points,p.cs,p.flights,stats?.requests,stats?.ms]
   })
 })
 return encodeCsv([header,...data])
}
export function resultsCsv(entries){
 if(entries.some(r=>games[r.game].maxSeats))return seatsCsv(entries)
 const fields=Object.keys(metrics).filter(k=>entries.some(r=>r.game===k))
 const extra=fields.flatMap(g=>sides.flatMap(k=>metrics[g].map(([id,label])=>({g,k,id,name:games[g].name+sideName(k)+label}))))
 const header=['对局','来源','游戏','职业或地图','种子','蓝方','红方','胜方位置','胜方','原因','回合数','游戏时长秒',
   ...sides.flatMap(k=>labels.map(x=>sideName(k)+x)),...extra.map(x=>x.name)]
 const data=entries.map(r=>{
   const {tape:t,game:g,players,result}=r
   const stats=k=>{
     const arc=g==='arc'
     const row=arc||isField(g)?t.score[k]:t.score.find(p=>p.side===k)
     const turns=t.decisions?.filter(p=>p.side===k)
     const sum=f=>turns?.reduce((n,p)=>n+f(p),0)
     return [r.stats?.[k]?.requests??sum(p=>p.attempts),r.stats?.[k]?.ms??sum(p=>p.ms),
       arc?row.hp:null,arc?row.dealt:row.damage,row.kills,row.cs,row.earned,row.flights,row.pickups,sum(p=>p.bill.total)]
   }
   const victor=players[result.winner]
   return [r.id,source(r),games[g].name,games[g].map[r.map],r.seed,players.blue,players.red,
     victor?sideName(result.winner):'平局',victor||'',reason[result.reason],result.turn,result.time,...sides.flatMap(stats),...extra.map(x=>x.g===g?t.score[x.k][x.id]:'')]
 })
 return encodeCsv([header,...data])
}
export function downloadCsv(entries){
 const data=resultsCsv(entries)
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([data],{type:'text/csv;charset=utf-8'}))
 a.download='GameBench-'+new Date().toISOString().slice(0,10)+'.csv'
 a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),4000)
}
