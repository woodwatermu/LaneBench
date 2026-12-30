import {standings} from '../web/league-data.js'
import {disciplines} from '../web/league-stats.js'

// The lobby needs only two scores and five links, never the full index.
// Use the same complete fixtures in the lobby and in the season review.
const picks={
 lane:'s1-lane-mage-4-1-4-a',
 arc:'s1-arc-6-7-00-a',
 tide:'s1-tide-delta-6-3-7-a',
 deck:'s1-deck-sol-3-3-4-a',
 drop:'s1-drop-frost-6-6'
}
export function highlights({id,models,rows}){
 const examples=disciplines.map(game=>{
   const m=rows.find(r=>r.id===picks[game])||rows.find(r=>r.game===game)
   return m?{...m,builtIn:true,league:true}:null
 }).filter(Boolean)
 const full=standings(rows,models,'all').filter(m=>m.rank)
 // A preview build may have only one complete discipline.
 const game=full.length?'all':disciplines.map(k=>[k,rows.filter(r=>r.game===k).length]).sort((a,b)=>b[1]-a[1])[0][0]
 const top=(full.length?full:standings(rows,models,game).filter(m=>m.rank)).slice(0,2)
 return {id,game,examples,leaders:top.map(({name,rank,played,rate})=>({name,rank,played,rate}))}
}
