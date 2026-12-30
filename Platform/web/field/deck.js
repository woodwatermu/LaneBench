import {base,dist} from './core.js'
import {carrier} from './freight.js'
import {deckSpec} from './deck-rules.js'
import {combatant,observation,think,sense,aim,walkAI,walkHuman,applyHits,rhythm,fire,projectiles,scoreAgent,agentFrame} from './combat.js'
import {guns,merch,arm,equip} from './weapons.js'
const clone=p=>({gun:p.gun,cash:p.cash,armor:p.armor,utility:p.utility})
const sideOrder=['blue','red']
export const bonus=streak=>Math.min(2700,900+450*streak)
export function deck(input,plans){
 const s=base(input,plans,deckSpec.hz)
 const world=s.world=carrier(input.map,input.seed)
 s.actors=[];s.stats={};s.contacts=[];s.smoke=[];s.thrown=[]
 s.round=0;s.history=[];s.liveTime=0
 let stage='',switchTime=0,buySeconds=0,starter=0
 const scores=s.stats
 for(const [i,k]of sideOrder.entries()){
   s.actors.push(Object.assign(combatant(k,i),{cash:900}))
   scores[k]={...scoreAgent(),wins:0,captures:0,streak:0,spent:0,earned:900,lostValue:0}
 }
 const human=!plans.blue
 const inputState=p=>{
   const st=scores[p.side],q=s.actors[1-p.slot],n=dist(p,world.objective)
   return {...observation(s,p),round:s.round,wins:st.wins,losses:scores[q.side].wins,streak:st.streak,cash:p.cash,worth:guns[p.gun].price,
     lastWin:+(s.history.at(-1)?.winner===p.side),capturing:+(n<world.objective.r&&s.liveTime>=14),beacon:+(s.liveTime>=14),distance:Math.round(n),
     progress:Math.floor(p.progress/1.5),enemyProgress:Math.floor(q.progress/1.5)}
 }
 function buy(p,gun){
   if(['keep','skip'].includes(gun)||!Object.hasOwn(merch,gun))return false
   if(guns[gun]&&p.order.some(n=>guns[n])||merch[gun].armor&&p.order.some(n=>merch[n].armor))return false
   if(!equip(p,gun))return false
   p.order.push(gun)
   return true
 }
 function startRound(){
   s.round++;stage='buy';starter=s.tick;s.liveTime=0;s.contacts=[];s.smoke=[];s.thrown=[];s.logs={}
   buySeconds=human?45:4
   switchTime=s.tick+buySeconds*s.hz
   for(const p of s.actors){
     const k=p.side,dead=!p.hp,spawn=(p.slot+s.round-1)%2
     if(dead){p.armor=0;p.utility=null;p.gun='ember'}
     arm(p,p.gun)
     Object.assign(p,{...world.spawn[spawn],spawn,hp:100,y:0,vy:0,yaw:spawn?-Math.PI/2:Math.PI/2,pitch:0,
      onGround:true,stride:0,moving:false,zoom:false,crouch:false,sprint:false,kick:0,recoil:0,hitTarget:-20,hit:-20,down:-1,
      flashed:0,burstAt:0,memory:null,lastSeen:-99,seen:null,heardUntil:0,route:0,lastMove:'',spottedAt:-10,throwAt:-5,
      progress:0,damage:0,order:[],opening:clone(p)})
     p.saved=p.gun!=='ember'
     if(!plans[k]){
       p.yaw=spawn?-.69:.69
       continue
     }
     const log=s.logs[k]={}
     for(const name of ['buy','protect','pack'])buy(p,plans[k].pick(name,inputState(p),log))
   }
   s.note('shop',{round:s.round})
 }
 function begin(){
   for(const a of s.actors){
     const st=scores[a.side]
     st.spent+=a.opening.cash-a.cash
   }
   stage='live';starter=s.tick;switchTime=s.tick+45*s.hz
   s.note('fight',{round:s.round,bills:s.actors.map(a=>({side:a.side,before:a.opening.cash,after:a.cash,gun:a.gun,armor:a.armor,saved:a.saved,order:a.order.slice()}))})
 }
 function finishRound(winner,reason){
   const rewards={}
   for(const a of s.actors){
     const st=scores[a.side],won=winner===a.side,before=a.cash
     if(won){st.wins++;st.streak=0;if(reason==='signal')st.captures++}
     else if(winner!=='draw')st.streak++
     const reward=winner==='draw'?1500:won?2100+(!s.actors[1-a.slot].hp&&a.hp?300:0):bonus(st.streak)
     a.cash=Math.min(9500,a.cash+reward)
     if(a.hp===0)st.lostValue+=guns[a.gun].price
     st.earned+=a.cash-before
     rewards[a.side]={opening:a.opening.cash,spent:a.opening.cash-before,available:before,earned:a.cash-before,closing:a.cash,
       carry:a.hp>0,gun:a.gun,hp:a.hp,armor:a.armor,order:a.order.slice(),damage:a.damage}
   }
   stage='result';switchTime=s.tick+2.8*s.hz
   const row={round:s.round,winner,reason,rewards,time:s.time,started:starter/s.hz}
   s.history.push(row);s.note('round',row)
 }
 function shop(input){
   const p=s.actors[0]
   if(human&&input){
     if(input.undo){
       const open=p.opening
       arm(p,open.gun);Object.assign(p,open);p.order=[]
     }
     if(input.buy)buy(p,input.buy)
   }
   if(s.tick>=switchTime||human&&input?.ready)begin()
 }
 function waypoint(p){
   const state=p.movement
   if(state!==p.lastMove){p.route=0;p.lastMove=state}
   if(['push','dodge','evade','anchor'].includes(state)&&p.memory?.until>=s.time)return p.memory
   if(state==='back'&&!p.seen)return world.spawn[p.spawn]
   const road=world.routes[state],d=p.spawn===0?1:-1
   if(road)while(p.route<road.length){
     const src=road[p.route],next=p.spawn?{x:world.w-src.x,z:src.z}:src
     if(dist(p,next)<1.28||(p.x-next.x)*d>1){p.route++;continue}
     return next
   }
   return world.objective
 }
 function play(input){
   s.liveTime=(s.tick-starter)/s.hz
   for(const p of s.actors){rhythm(s,p);sense(s,p)}
   for(const p of s.actors){
     const k=p.side
     if(!plans[k]){walkHuman(s,p,input);continue}
     if((s.tick-starter)%6===1){
       think(s,p,['movement','trigger'],inputState(p))
       p.useTool=plans[k].pick('utility',inputState(p),s.logs[k])
     }
     const goal=waypoint(p)
     aim(s,p,goal,p.trigger);walkAI(s,p,goal,p.movement)
   }
   const [a,b]=s.actors,d=dist(a,b)
   if(d<.72){
     const f=(.74-d)/2,x=(a.x-b.x)/(d||1)||1,z=(a.z-b.z)/(d||1)
     for(const [p,m] of [[a,1],[b,-1]])if(world.can(p.x+x*m*f,p.z+z*m*f)){p.x+=x*m*f;p.z+=z*m*f}
   }
   for(const p of s.actors)fire(s,p,!plans[p.side],input)
   projectiles(s);applyHits(s)
   if(!a.hp||!b.hp){finishRound(a.hp?'blue':b.hp?'red':'draw','frag');return}
   if(s.liveTime>=14){
     const inside=s.actors.filter(p=>dist(p,world.objective)<=world.objective.r)
     for(const p of s.actors){
       if(inside.length===1&&inside[0]===p)p.progress++
       else if(!inside.includes(p))p.progress=Math.max(0,p.progress-1)
       if(p.progress>=150){finishRound(p.side,'signal');return}
     }
   }
   if(s.tick>=switchTime){
     const decide=a.progress-b.progress||a.damage-b.damage||Math.round((dist(b,world.objective)-dist(a,world.objective))*10)
     finishRound(decide===0?'draw':decide>0?'blue':'red','priority')
   }
 }
 startRound()
 s.step=input=>{
   if(s.result)return
   s.next()
   if(stage==='buy')shop(input)
   else if(stage==='live')play(input)
   else if(s.tick>=switchTime){
     const x=scores.blue.wins,y=scores.red.wins
     if(Math.max(x,y)>=5||s.round>=9){s.finish(x===y?'draw':x>y?'blue':'red','series');return}
     startRound()
   }
 }
 s.score=()=>Object.fromEntries(s.actors.map(a=>[a.side,{...scores[a.side],cash:a.cash,accuracy:Math.round(100*scores[a.side].hits/Math.max(1,scores[a.side].shots))}]))
 s.stage=()=>stage
 s.frame=()=>({time:s.time,stage,round:s.round,clock:Math.max(0,(switchTime-s.tick)/s.hz),liveTime:s.liveTime,
   last:stage==='result'?s.history.at(-1):null,
   actors:s.actors.map(p=>({...agentFrame(p),wins:scores[p.side].wins,progress:p.progress/150,order:p.order.slice(),
     opening:p.opening.cash,saved:p.saved,log:{...s.logs[p.side]}})),
   thrown:s.thrown.slice(),smoke:s.smoke.slice()})
 return s
}
