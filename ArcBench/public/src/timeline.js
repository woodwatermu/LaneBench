import {clamp,other} from './engine.js'
export const mix=(a,b,t)=>a+(b-a)*t
export const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)}
export const easeOut=t=>1-(1-clamp(t,0,1))**3
export function timeline(r,at=0){
 const move=!!r.a.move,fly=!!r.a.fly
 const warm=fly?1.06:move?.57:.24,fire=warm+.72
 const speed=clamp(1.28+Math.max(...r.shots.map(s=>s.time))*.14,1.28,1.88)
 const impacts=r.shots.map(p=>fire+p.time/speed)
 const last=Math.max(...impacts),first=Math.min(...impacts)
 const duration=last+(r.result?1.79:1.33)
 const side=r.before.side,pan=x=>clamp((x-640)/755,-.8,.8)
 const firePan=pan(r.launch.x),special=r.a.gun==='nova'
 const cues=[[.04,'latch',.85,1.06,firePan],[fire,special?'boom':'fire',special?1.08:1.15,special?1.02:1.2,firePan],
   [fire+.16,'flight',.4,1.44,0]]
 if(r.a.guard)cues.push([warm+.05,'shield',1.12,1.48,firePan])
 if(move)cues.push([.13,'flight',.5,.94,firePan])
 if(fly)cues.push([.13,'flight',1.1,.89,pan(r.before[side].x)],[.75,'shield',.89,1.78,firePan])
 if(r.metrics.pickup)cues.push([warm+.13,'latch',1.15,1.62,firePan])
 if(r.enemy.drop)cues.push([last+.42,'blast',.74,.78,pan(r.enemy.x)])
 for(const [i,p] of r.shots.entries())if(p.kind!=='miss'){
   const deep=special||r.result||r.a.gun==='drill'
   cues.push([impacts[i],deep?'boom':'blast',deep?.94:.85,deep?.88:1.03+.13*i,pan(p.x)])
 }
 if(r.enemy.blocked)cues.push([first+.025,'shield',1.15,1.83,pan(r.enemy.x)])
 if(r.result)cues.push([last+1.07,'win',1.17,1.02,0])
 const apex=Math.min(...r.shots.map(s=>Math.min(...s.path.map(k=>k[1]))))
 return {r,at,warm,fire,speed,side,enemy:other(side),impacts,first,last,duration,end:at+duration,cues:cues.sort((a,b)=>a[0]-b[0]),apex}
}
export function sequence(rounds){
 const list=[]
 let t=0
 for(const r of rounds){const entry=timeline(r,t);list.push(entry);t=entry.end}
 return {list,duration:t}
}
export function current(list,t){
 return list.find(r=>t<r.end)||list.at(-1)
}
export function point(path,when){
 const idx=Math.min(path.length-2,Math.max(0,Math.floor(when*40)))
 if(idx<0)return path[0]
 const from=path[idx],to=path[idx+1]
 const f=clamp((when-from[2])/(to[2]-from[2]),0,1)
 return [mix(from[0],to[0],f),mix(from[1],to[1],f)]
}
