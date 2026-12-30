// Rebuild the tape from the allowed game inputs. Never trust an imported
// identity, league flag, score, event log or hint about where to fetch data.
function requireTrue(condition){
 if(!condition)throw Error('战报内容不完整，或与裁判复算不符')
}
function seats(input){
 const {players}=input
 requireTrue(players&&Object.keys(players).length===2)
 const {blue,red}=players
 for(const name of [blue,red])requireTrue(typeof name==='string'&&name.trim()&&name.length<=40)
 return {blue,red}
}
function verify(input,tape){
 // Allow any object property order. Tapes are constructed from validated
 // inputs, so unknown properties in the imported file cannot be retained.
 function equal(a,b){
   if(a===b)return true
   if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false
   const keys=Object.keys(a)
   return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&equal(a[k],b[k]))
 }
 requireTrue(equal(tape,input))
 return tape
}
export function verifyLane(input,{laneBook,playLane}){
 const players=seats(input)
 const {hero:map,seed}=input.config||{}
 requireTrue(['warrior','mage','ranger'].includes(map)&&Number.isSafeInteger(seed)&&seed>0&&seed<=2147483647)
 requireTrue(typeof input.id==='string'&&/^[a-z0-9_-]{1,96}$/i.test(input.id))
 const tactics=Object.fromEntries(Object.keys(players).map(k=>[k,laneBook(input.tactics[k],map)]))
 const tape=playLane({map,seed,players,id:input.id},tactics)
 verify(input,tape)
 return {game:'lane',map,seed,players,result:tape.result,tape}
}

export function verifyArc(input,{replay,record,ARENAS},{turnEntry}){
 const players=seats(input)
 const {map,seed}=input
 requireTrue(input.version===3&&typeof map==='string'&&Object.hasOwn(ARENAS,map))
 requireTrue(Number.isSafeInteger(seed)&&Array.isArray(input.decisions)&&input.decisions.length<=24)
 const {rounds,final}=replay(input)
 requireTrue(!!final.result)
 const tape=record({map,seed},players,rounds.map(r=>r.a),final)
 tape.decisions=rounds.map((r,i)=>{
   const {ms,attempts}=input.decisions[i]
   return turnEntry(r,ms,attempts)
 })
 verify(input,tape)
 return {game:'arc',map,seed,players,result:final.result,tape}
}
