// Replay keys include the test set so a repeated seed cannot open the wrong tape.
// Only an entry in the shipped index can be selected through an archive URL.
const laneSets=['holdout','matches']
const lanePattern=/^(holdout|matches)-(warrior|mage|ranger)-(\d+)-([AB])$/
export async function laneRows(set){
 if(!laneSets.includes(set))throw Error('没有这个中路赛组')
 const r=await fetch('/'+set+'/index.json')
 if(!r.ok)throw Error('中路评测索引无法读取')
 return laneIndex(set,await r.json())
}
export function laneIndex(set,rows){
 return rows.map(({hero,seed,players,result,file})=>({
  id:set+'-'+file.replace(/\.json$/,''),game:'lane',builtIn:true,map:hero,seed,players,result
 }))
}
export async function archiveReplay(id){
 const key=lanePattern.exec(id)
 if(!key)return null
 const [,set,hero,seed,leg]=key
 const row=(await laneRows(set)).find(x=>x.id===id)
 if(!row)throw Error('评测档案中没有这场对局')
 const r=await fetch('/'+set+'/'+hero+'-'+seed+'-'+leg+'.json')
 if(!r.ok)throw Error('无法加载对局文件')
 return {...row,tape:await r.json()}
}

// A seat swap is a second game. Aggregate by display name, never by colour.
// Local demo endpoints, ambiguous names and unfinished matches are not ranked.
export function eligible(rows){
 return rows.filter(r=>{
  if(r.training||r.human||r.localBooks||r.imported)return false
  if(r.builtIn&&r.game!=='lane'&&r.game!=='arc')return false
  const players=r.players||{},names=Object.values(players)
  if(!players.blue||!players.red||!names.every(n=>typeof n==='string'&&n.trim()))return false
  if(new Set(names.map(n=>n.trim())).size!==names.length)return false
  if(r.game!=='drop'&&names.length!==2)return false
  return r.result?.winner==='draw'||Object.hasOwn(players,r.result?.winner)
 })
}
export function standings(rows){
 const map=new Map()
 for(const {players,result} of rows){
  for(const [side,label] of Object.entries(players)){
   const name=label.trim()
   if(!map.has(name))map.set(name,{name,games:0,wins:0,draws:0,losses:0,blue:0,red:0,blueWins:0,redWins:0})
   const line=map.get(name)
   line.games++
   const duel=side==='blue'||side==='red'
   if(duel)line[side]++
   if(result.winner===side){
    line.wins++
    if(duel)line[side+'Wins']++
   }
   else if(result.winner==='draw')line.draws++
   else line.losses++
  }
 }
 const list=[...map.values()].map(line=>({...line,rate:line.wins/line.games}))
 list.sort((a,b)=>b.rate-a.rate||b.games-a.games||a.name.localeCompare(b.name,'zh-CN'))
 for(const [i,line] of list.entries()){
  line.rank=i>0&&list[i-1].rate===line.rate?list[i-1].rank:i+1
 }
 return list
}

export function pairs(rows){
 const byId=new Map(rows.map(x=>[x.id,x])),paired=new Set()
 for(const row of rows){
  if(row.game==='drop'||paired.has(row.id))continue
  const opposite=row.builtIn&&row.id.endsWith('-B')?row.id.slice(0,-1)+'A':row.previous
  const prev=byId.get(opposite)
  if(prev&&!paired.has(prev.id)&&prev.seed===row.seed&&prev.game===row.game&&prev.map===row.map&&
    prev.players.blue===row.players.red&&prev.players.red===row.players.blue){
   paired.add(row.id);paired.add(prev.id)
  }
 }
 return paired.size/2
}
