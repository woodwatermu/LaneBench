import {games,reason,sides,sideName} from './ui.js'

const labels=['请求次数','响应毫秒','剩余生命','造成伤害','英雄击杀','补刀','金币','飞行','拾取补给','消耗AP']
const quote=value=>{
 const s=String(value??'').replaceAll('"','""')
 // Spreadsheet apps can interpret user-selected names as formulas, even in a quoted cell.
 return '"'+(/^[\s\uFEFF]*[=+\-@]/u.test(s)?"'":'')+s+'"'
}
export function resultsCsv(entries){
 const header=['对局','来源','游戏','职业或地图','种子','蓝方','红方','胜方位置','胜方','原因','回合数','游戏时长秒',
   ...sides.flatMap(k=>labels.map(x=>sideName(k)+x))]
 const data=entries.map(r=>{
   const {tape:t,game:g,players,result}=r
   const stats=k=>{
     const arc=g==='arc'
     const row=arc?t.score[k]:t.score.find(p=>p.side===k)
     const turns=t.decisions?.filter(p=>p.side===k)
     const sum=f=>turns?.reduce((n,p)=>n+f(p),0)
     return [r.stats?.[k]?.requests??sum(p=>p.attempts),r.stats?.[k]?.ms??sum(p=>p.ms),
       arc?row.hp:null,arc?row.dealt:row.damage,row.kills,row.cs,row.earned,row.flights,row.pickups,sum(p=>p.bill.total)]
   }
   const victor=players[result.winner]
   return [r.id,r.training?'本机演示':r.builtIn?'示范存档':'接口对局',games[g].name,games[g].map[r.map],r.seed,players.blue,players.red,
     victor?sideName(result.winner):'平局',victor||'',reason[result.reason],result.turn,result.time,...sides.flatMap(stats)]
 })
 return '\uFEFF'+[header,...data].map(row=>row.map(quote).join(',')).join('\r\n')+'\r\n'
}
export function downloadCsv(entries){
 const data=resultsCsv(entries)
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([data],{type:'text/csv;charset=utf-8'}))
 a.download='GameBench-'+new Date().toISOString().slice(0,10)+'.csv'
 a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),4000)
}
