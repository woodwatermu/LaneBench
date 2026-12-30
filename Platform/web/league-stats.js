export const disciplines=['lane','arc','tide','deck','drop']

// Only complete matched fixtures enter a public season. A failed API call
// is neither a loss nor permission to use a built-in opponent instead.
export function fixtures(rows){
 const groups=new Map(),ids=new Set()
 for(const row of rows){
   const {game,players,result,seed,map,id}=row
   const names=Object.values(players)
   if(!disciplines.includes(game)||!id||ids.has(id)||!players.blue||!players.red||
      !Number.isSafeInteger(seed)||seed<1||typeof map!=='string'||!map||
      names.length<2||names.length>10||names.some(n=>typeof n!=='string'||!n||n.trim()!==n)||new Set(names).size!==names.length||
      !result||(!Object.hasOwn(players,result.winner)&&result.winner!=='draw'))throw Error('联赛场次无效 '+id)
   ids.add(id)
   const key=JSON.stringify([game,map,seed,[...names].sort()])
   if(!groups.has(key))groups.set(key,[])
   groups.get(key).push(row)
 }
 const accepted=[],pending=[]
 for(const block of groups.values()){
   const first=block[0],keys=Object.keys(first.players)
   let complete
   if(first.game==='drop'){
     const order=keys.map((_,i)=>i+1)
     complete=block.length===keys.length&&keys.every(k=>new Set(block.map(x=>x.players[k])).size===keys.length)&&
       block.every(x=>keys.every(k=>x.players[k])&&x.places?.[x.result.winner]===1&&
         keys.map(k=>x.places[k]).sort((a,b)=>a-b).every((value,i)=>value===order[i]))
   }else{
     complete=keys.length===2&&block.length===2&&first.players.blue===block[1].players.red&&first.players.red===block[1].players.blue
   }
   ;(complete?accepted:pending).push(...block)
 }
 return {accepted,pending}
}

function rank(lines){
 const list=lines.sort((a,b)=>b.rate-a.rate||b.played-a.played||a.name.localeCompare(b.name,'en'))
 for(let i=0;i<list.length;i++){
   list[i].rank=i&&Math.abs(list[i].rate-list[i-1].rate)<1e-10?list[i-1].rank:i+1
 }
 return list
}
export function board(rows,game,map='all'){
 const result=new Map()
 for(const row of rows){
   if(row.game!==game||map!=='all'&&map!==row.map)continue
   const n=Object.keys(row.players).length
   for(const [side,name] of Object.entries(row.players)){
     if(!result.has(name))result.set(name,{name,played:0,wins:0,draws:0,losses:0,first:0,second:0,firstWins:0,secondWins:0,placement:0,points:0})
     const entry=result.get(name),win=row.result.winner===side,tie=row.result.winner==='draw'
     entry.played++
     if(win)entry.wins++
     else if(tie)entry.draws++
     else entry.losses++
     if(game==='drop'){
       const place=row.places[side]
       entry.placement+=place
       entry.points+=(n-place)/(n-1)
     }else{
       const seat=side==='blue'?'first':'second'
       entry[seat]++
       if(win)entry[seat+'Wins']++
       entry.points+=win?1:tie?0.5:0
     }
   }
 }
 return rank([...result.values()].map(x=>({...x,rate:x.points/x.played,average:x.placement/x.played})))
}

// A model without results in all five games is listed as pending. The
// thousands of low-latency matches must not outweigh live artillery turns.
export function overall(rows,names){
 const perGame=disciplines.map(k=>new Map(board(rows,k).map(x=>[x.name,x])))
 const active=[],pending=[]
 for(const name of names){
   const cells=perGame.map(table=>table.get(name)??null)
   const played=cells.reduce((count,c)=>count+(c?.played||0),0)
   const count=cells.filter(Boolean).length
   const entry={name,cells,played,count}
   if(count===disciplines.length)active.push({...entry,rate:cells.reduce((n,c)=>n+c.rate,0)/disciplines.length})
   else pending.push({...entry,rate:null,rank:null})
 }
 return [...rank(active),...pending.sort((a,b)=>b.count-a.count||a.name.localeCompare(b.name,'en'))]
}

// A head-to-head view gives each opponent an equal vote. A survival match
// contributes one comparison per rival, never one extra match to the table.
export function opponents(rows,name,game='all'){
 const byOpponent=new Map()
 for(const row of rows){
   if(game!=='all'&&row.game!==game)continue
   const seats=Object.entries(row.players)
   const self=seats.find(([,n])=>n===name)?.[0]
   if(!self)continue
   for(const [side,opponent] of seats){
     if(self===side)continue
     if(!byOpponent.has(opponent))byOpponent.set(opponent,{name:opponent,played:0,points:0,wins:0,draws:0,games:{}})
     const entry=byOpponent.get(opponent)
     const group=entry.games[row.game]??={played:0,points:0}
     const won=row.game==='drop'?row.places[self]<row.places[side]:row.result.winner===self
     const draw=row.result.winner==='draw'
     const points=won?1:draw?0.5:0
     if(won)entry.wins++
     if(draw)entry.draws++
     entry.played++;group.played++
     entry.points+=points;group.points+=points
   }
 }
 return [...byOpponent.values()].map(r=>{
   const cells=disciplines.map(g=>r.games[g]?r.games[g].points/r.games[g].played:null)
   const total=cells.some(x=>x==null)?null:cells.reduce((a,b)=>a+b,0)/cells.length
   return {...r,cells,rate:game==='all'?total:r.points/r.played,losses:r.played-r.wins-r.draws}
 }).sort((a,b)=>(b.rate??-1)-(a.rate??-1)||a.name.localeCompare(b.name,'en'))
}
