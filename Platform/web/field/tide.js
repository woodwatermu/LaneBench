import {convoyZ} from './convoy.js'
import {base,clamp,closest,dist,sqdist,advance,idx,other,aimAt,round,delta} from './core.js'
import {archipelago,location,W,H,ROCK} from './coast.js'
import {buildings,troops,table,tideSpec,tech,unlockTime} from './arsenal.js'

const lanes=['construct','army','armor','navy','wing']
const zones=['blue','red']
const live=a=>a.hp>0
const price=k=>table[k].price
const pos=a=>({x:a.x,z:a.z})
const air=a=>a.d==='a'
const ship=a=>a.d==='s'
const structure=a=>a.d==='b'
export const skillInfo={repair:{name:'紧急修复',price:85,cd:5},scan:{name:'区域扫描',price:0,cd:17,needs:'radar'},
 drop:{name:'前线空投',price:320,cd:29,needs:'hangar'},storm:{name:'风暴打击',price:0,cd:46,needs:'silo'}}
export const prodChannel=k=>buildings[k]?'construct':k==='miner'?'armor':({barracks:'army',factory:'armor',dock:'navy',hangar:'wing'})[troops[k]?.needs]
export function obstacle(team,kind){
 const d=table[kind],q=prodChannel(kind)
 if(!d||kind==='hq')return '不可建造'
 if(team.backup)return '指挥部重建中'
 if(unlockTime[kind]>(team.clock||0))return '尚未解锁'
 if(team.queue[q])return '队列生产中'
 if(buildings[kind]&&team.counts[kind])return '已建成'
 if(!team.counts[d.needs])return '需要'+table[d.needs].name
 if(d.unlock&&!team.counts[d.unlock])return '需要'+table[d.unlock].name
 if(!buildings[kind]&&team.count+Object.entries(team.queue).filter(([k])=>k!=='construct').length>=38)return '已达兵力上限'
 if(team.cash<d.price)return '资金不足'
 return ''
}
export function unavailable(t,kind,time){
 const a=skillInfo[kind]
 if(!a)return '没有这项支援'
 if(a.needs&&!t.counts[a.needs])return '需要'+table[a.needs].name
 if(t.cd[kind]>time)return '冷却中'
 if(t.cash<a.price)return '资金不足'
 if(a.needs&&t.power<0)return '电力不足'
 if(kind==='repair'&&!t.injured)return '基地完好'
 return ''
}
export function tide(config,plans){
 const s=base(config,plans,tideSpec.hz),world=archipelago(s.map,s.seed)
 const stats={},forces={},units=[],hubs=world.hubs,ore=world.ore,missiles=[]
 let convoy=null
 const routes={},byId=new Map()
 let serial=0
 s.world=world;s.units=units;s.teams=forces;s.hubs=hubs
 for(const h of hubs){h.owner=null;h.progress=0}
 const nav=a=>ship(a)?world.sea:air(a)?null:world.ground
 function spawn(k,kind,p,fresh=false){
   const d=table[kind],isBase=!!buildings[kind]
   const cell=p||location(k,kind)
   const a={kind,d:isBase?'b':d.domain,side:k,id:++serial,x:cell.x,z:cell.z,hp:d.hp,max:d.hp,yaw:k==='blue'?Math.PI/2:-Math.PI/2,
     turret:k==='blue'?Math.PI/2:-Math.PI/2,cd:0,fire:-99,hit:-99,seen:new Set([k]),ammo:d.ammo??0,order:'advance',way:0,carry:0,rank:0,kills:0,spawn:s.time}
   const g=nav(a)
   if(!isBase&&g&&!g.valid(a.x,a.z))Object.assign(a,pos(g.cells[g.near(a)]))
   units.push(a);byId.set(a.id,a)
   if(fresh){
     stats[k][isBase?'built':'trained']++
     if(ship(a))stats[k].ships++
     if(air(a))stats[k].aircraft++
     s.note(isBase?'built':'trained',{side:k,kind,id:a.id,...pos(a)})
   }
   return a
 }
 function escort(k,kind,x,z){return spawn(k,kind,{x:k==='blue'?x:W-x,z})}
 for(const k of zones){
   routes[k]=Object.fromEntries(['middle','north','sea'].map(r=>[r,world.route(k,r)]))
   stats[k]={kills:0,lost:0,buildings:0,damage:0,earned:3000,ore:0,spent:0,control:0,trained:0,ships:0,aircraft:0,built:0,captures:0,casts:0,destroyed:0,bases:0,escorts:0,upgrades:0}
   forces[k]={side:k,cash:3000,clock:0,power:0,batch:0,backup:0,cover:0,dominance:0,upgrades:{},rp:0,queue:{},counts:{},members:[],defense:0,scan:0,cd:{storm:62},squad:'',score:0}
   for(const name of ['hq','reactor','barracks','refinery'])spawn(k,name)
   escort(k,'miner',10.5,16.5);escort(k,'rifle',21,23);escort(k,'rocket',20,24.5);escort(k,'scout',19.5,22.5)
 }
 function account(){
   for(const k of zones){
     const t=forces[k],own=t.members=units.filter(a=>a.side===k&&live(a))
     t.counts=Object.fromEntries(Object.keys(table).map(n=>[n,0]))
     t.power=t.count=t.fleet=t.planes=t.injured=t.land=0
     let value=0
     for(const a of own){
       value+=price(a.kind);t.counts[a.kind]++
       if(structure(a)){
         t.power+=table[a.kind].power
         if(a.hp<a.max)t.injured++
       }else{
         t.count++
         if(ship(a))t.fleet++
         else if(air(a))t.planes++
         else if(a.kind!=='miner')t.land++
       }
     }
     t.hq=own.find(a=>a.kind==='hq')||{...location(k,'hq'),hp:0}
     t.hp=t.hq?Math.ceil(t.hq.hp):0
     t.score=Math.round(t.hp+.18*stats[k].destroyed+stats[k].control+value*.12+stats[k].bases*1500+stats[k].escorts*720)
   }
 }
 function vision(){
   for(const k of zones){
     const t=forces[k],others=forces[other(k)].members
     t.visible=[]
     for(const a of others){
       const stealth=a.kind==='sub'&&s.time-a.fire>1.4
       const inRange=t.scan>s.time||t.members.some(b=>{
         const d=table[b.kind]
         const sight=stealth?d.sonar||3:b.kind==='radar'&&t.power>=0?27:b.kind==='scout'?17:Math.max(10,(d.range||8)+2)
         return sqdist(a,b)<=sight*sight
       })||!stealth&&hubs.some(h=>h.owner===k&&sqdist(a,h)<100)
       if(inRange||a.kind==='hq'&&!stealth&&s.time-a.hit<3){a.seen.add(k);t.visible.push(a)}
       else a.seen.delete(k)
     }
   }
 }
 function spend(k,n){forces[k].cash-=n;stats[k].spent+=n}
 function gain(k,n){forces[k].cash+=n;stats[k].earned+=n}
 function start(k,kind){
   const t=forces[k]
   if(!Object.hasOwn(table,kind)||obstacle(t,kind))return
   const d=table[kind],channel=prodChannel(kind)
   t.queue[channel]={kind,remaining:d.seconds}
   spend(k,d.price)
 }
 function cancel(k,channel){
   const team=forces[k],q=team.queue[channel]
   if(!q)return
   const cost=Math.floor(.8*price(q.kind))
   team.cash+=cost;stats[k].spent-=cost
   delete team.queue[channel]
 }
 function queue(k){
   const t=forces[k]
   if(t.backup)return
   for(const name of lanes){
     const q=t.queue[name]
     if(!q)continue
     const d=table[q.kind]
     if(!t.counts[d.needs]){cancel(k,name);continue}
     q.remaining-=s.dt*(t.upgrades.drills&&name!=='construct'?1.22:1)*(t.power<0&&!['reactor','reserve'].includes(q.kind)?.36:1)
     if(q.remaining>.0001)continue
     let p
     if(name!=='construct'){
       t.batch++;p=location(k,d.needs)
       p.x+=(k==='blue'?1:-1)*(1.7+(t.batch%4)*.32)
       p.z+=d.domain==='s'?1.75:(t.batch%5-2)*.55
     }
     const a=spawn(k,q.kind,p,true)
     if(q.kind==='silo')t.cd.storm=Math.max(t.cd.storm,s.time+12)
     if(name!=='construct'&&t.rally)a.dest=t.rally
     if(air(a)&&t.upgrades.hangars)a.ammo+=3
     delete t.queue[name]
   }
 }
 function support(k,kind){
   const t=forces[k]
   if(!Object.hasOwn(skillInfo,kind)||unavailable(t,kind,s.time))return
   const d=skillInfo[kind]
   let p=location(k,'hq')
   if(kind==='scan')t.scan=s.time+7
   if(kind==='repair'){
     const a=t.members.filter(a=>structure(a)&&a.hp<a.max).sort((a,b)=>a.hp/a.max-b.hp/b.max)[0]
     if(!a)return
     a.hp=Math.min(a.max,a.hp+230);p=pos(a)
   }
   if(kind==='drop'){
     if(t.count>35)return
     p={x:k==='blue'?40:48,z:world.mid}
     for(const [i,unit] of ['rifle','rocket','medic'].entries())spawn(k,unit,{x:p.x,z:p.z+i-1},true)
   }
   if(kind==='storm'){
     const targets=t.visible.filter(a=>!air(a))
     if(!targets.length)return
     const value=a=>targets.reduce((n,b)=>n+(sqdist(a,b)<30?b.kind==='hq'?5:1:0),0)
     p=pos([...targets].sort((a,b)=>value(b)-value(a))[0])
     missiles.push({side:k,source:null,storm:true,from:p,...p,due:s.time+2,damage:380,radius:6.2,mode:'storm',elevation:0})
   }
   spend(k,d.price);t.cd[kind]=s.time+d.cd;stats[k].casts++
   s.note('support',{side:k,kind,...p})
 }
 function context(t){
   const has=i=>+(hubs[i].owner===t.side),v=t.visible
   return {...t.counts,...Object.fromEntries(Object.keys(tech).map(n=>[n,+(t.upgrades[n]||0)])),phase:Math.min(4,1+Math.floor(s.time/300)),final:+(s.time>=900),convoy:+!!convoy,rp:t.rp,ahead:+(t.score>forces[other(t.side)].score),time:s.time,cash:Math.floor(t.cash),power:t.power,hp:Math.round(t.hp*100/buildings.hq.hp),foe:v.length,
    intruders:v.filter(a=>sqdist(a,t.hq)<17**2).length,enemyAir:v.filter(air).length,enemySea:v.filter(ship).length,
    injured:t.injured,count:t.count,land:t.land,fleet:t.fleet,planes:t.planes,holds:has(0)+has(1)+has(2),oil:has(0),center:has(1),rig:has(2),
    superReady:+!unavailable(t,'storm',s.time),life:100,near:99,home:0,isShip:0,isAir:0,isFoot:0,isArmor:0,level:0}
 }
 function decide(){
   for(const k of zones){
     const t=forces[k],plan=plans[k],log=s.logs[k]||={},ctx=context(t)
     if(!plan)continue
     if(s.tick%10===1){
       upgrade(t,plan.pick('research',ctx,log))
       for(const lane of ['construct','wing','navy','armor','army'])if(!t.queue[lane]){
         ctx.cash=Math.floor(t.cash)
         start(k,plan.pick(lane,ctx,log))
       }
       ctx.cash=Math.floor(t.cash)
       support(k,plan.pick('skill',ctx,log))
     }
     const row=t.members.filter(a=>!structure(a)&&a.kind!=='miner')
     for(const a of row){
       const foe=closest(a,t.visible)
       const u={...ctx,home:Math.round(dist(a,t.hq)),near:foe?Math.round(dist(a,foe)):99,
         life:Math.ceil(a.hp/a.max*100),isShip:+ship(a),isAir:+air(a),isFoot:+(a.d==='g'),isArmor:+(a.d==='v'),level:a.rank}
       const order=plan.pick('orders',u,a===row[0]?log:null)
       if(order!==a.order){a.way=0;a.order=order}
     }
     if(row[0])log.unit=row[0].id
   }
 }
 function human(input){
   const k='blue',t=forces[k]
   for(const op of input?.actions||[]){
     if(op.build)start(k,op.build)
     if(op.research)upgrade(t,op.research)
     if(op.skill)support(k,op.skill)
     if(op.cancel&&lanes.includes(op.cancel))cancel(k,op.cancel)
     const p=Number.isFinite(op.x)&&Number.isFinite(op.z)?{x:clamp(op.x,1,W-1),z:clamp(op.z,1,H-1)}:null
     if(op.rally)t.rally=p
     if(!op.ids)continue
     for(const a of t.members)if(!structure(a)&&a.kind!=='miner'&&op.ids.includes(a.id)){
       a.dest=p;a.way=0;a.focus=op.target||null
       a.order=op.order||'advance'
     }
     s.note('order',{side:k,kind:op.order||'move',...(p||{})})
   }
 }
 function walk(a,target,factor=1){
   if(!target)return
   const g=nav(a),prev=pos(a)
   const angle=advance(a,target,table[a.kind].speed*factor*((ship(a)||air(a))&&forces[a.side].upgrades.engine?1.19:1),s.dt,g)
   if(angle!=null)a.yaw=angle
   a.moved=sqdist(a,prev)>.00002
 }
 function harvest(a,t){
   const depot=t.members.find(b=>b.kind==='refinery')
   if(!depot)return
   if(a.carry>0){
     if(dist(a,depot)<3.35){
       a.carry=Math.round(a.carry*(t.upgrades.haul?1.25:1));gain(a.side,a.carry);stats[a.side].ore+=a.carry
       s.note('harvest',{side:a.side,amount:a.carry,...pos(a)})
       a.carry=0;a.loading=0
     }else walk(a,depot)
   }else{
     let deposit=ore[a.mine]
     if(!deposit||deposit.amount<=0){
       deposit=closest(a,ore,c=>c.amount>0)
       a.mine=deposit?.id
     }
     if(!deposit)return
     if(dist(a,deposit)<1.95){
       a.loading=(a.loading||0)+1
       if(a.loading>=14){a.carry=Math.min(163,deposit.amount);deposit.amount-=a.carry}
     }else walk(a,deposit)
   }
 }
 function command(a,t){
   const k=a.side,enemy=other(k),home=location(k,'hq'),goal=location(enemy,'hq')
   if(a.dest){
     const g=nav(a)
     const target=g?g.cells[g.near(a.dest)]:a.dest
     if(dist(a,target)<.86){a.dest=null;a.order='wait'}
     return target
   }
   if(a.order==='wait')return null
   if(a.order==='escort'&&convoy&&(ship(a)||air(a)))return convoy
   if(a.order==='retreat')return location(k,ship(a)?'dock':air(a)?'hangar':'barracks')
   if(a.order==='defend')return closest(home,t.visible,b=>dist(home,b)<18)||location(k,ship(a)?'dock':'coil')
   if(a.order==='occupy'){
     const zone=closest(a,hubs,h=>ship(a)===(h.type==='rig')&&h.owner!==k)
     if(zone)return zone
   }
   if(!ship(a)&&a.order==='raid')return closest(a,t.visible,b=>b.kind==='miner')||location(enemy,'refinery')
   if(air(a))return a.kind==='jet'?closest(a,t.visible,b=>air(b)||ship(b)||b.d==='v')||hubs[1]:goal
   const path=routes[k][ship(a)?'sea':a.order==='north'?'north':'middle']
   const sign=k==='blue'?1:-1
   while(a.way<path.length&&((a.x-path[a.way].x)*sign>1.2||dist(a,path[a.way])<3.5))a.way++
   if(a.way<path.length)return path[a.way]
   if(ship(a))return {x:goal.x,z:37.5}
   return goal
 }
 function target(a,t){
   const data=table[a.kind]
   if(!data.targets||structure(a)&&t.power<0&&a.kind!=='hq'||a.order==='retreat'||air(a)&&!a.ammo)return null
   let high=-Infinity,best=null
   for(const b of t.visible){
     if(!live(b)||!data.targets.includes(b.d)||a.kind==='sub'&&structure(b)&&b.kind!=='dock')continue
     const d=dist(a,b)
     if(d>data.range+table[b.kind].radius)continue
     if(a.kind==='cannon'&&d<2)continue
     const score=(a.focus===b.id?600:0)+(data.anti?.includes(b.d)?11:0)+(b.kind==='hq'?(a.order==='siege'?55:9):0)+
       (b.kind==='miner'&&a.order==='raid'?44:0)+(b.kind==='gate'?-14:0)+(!structure(b)?7:0)+5*(1-b.hp/b.max)-d
     if(score>high){high=score;best=b}
   }
   return best
 }
 function launch(a,b){
   const d=table[a.kind],kind=d.color
   const travel=Math.max(.1,dist(a,b)/d.shot)
   const from=pos(a),p=pos(b),homing=kind==='missile'||kind==='torpedo'||kind==='pulse'
   missiles.push({source:a.id,side:a.side,enemy:b.id,from,...p,due:s.time+travel,mode:kind,homing,
     radius:d.splash,damage:d.damage*(1+a.rank*.14),elevation:air(b)?3:0})
   a.cd=s.time+d.period*(1-.07*a.rank)
   a.fire=s.time
   if(air(a))a.ammo--
   s.note('fire',{...from,side:a.side,id:a.id,kind,end:p,target:b.id,fromY:air(a)?3.65:structure(a)?2.35:ship(a)?1.1:1.35,
     toY:air(b)?3.55:structure(b)?1.75:ship(b)?.7:.92,duration:travel})
 }
 function combat(a,t){
   const k=a.side,d=table[a.kind]
   a.moved=false
   if(a.kind==='miner'){harvest(a,t);return}
   if(air(a)&&(!a.ammo||a.resupply)){
     const hangar=t.members.find(b=>b.kind==='hangar')
     if(hangar){
       if(dist(a,hangar)>2.35)walk(a,hangar)
       else{
         a.resupply??=s.time+(t.upgrades.hangars?1.4:3.1)
         a.hp=Math.min(a.max,a.hp+1.8)
         if(s.time>=a.resupply){a.ammo=d.ammo+(t.upgrades.hangars?3:0);a.resupply=null;s.note('resupply',{side:k,kind:a.kind,...pos(a)})}
       }
       return
     }
     if(s.time>a.fire+12){a.ammo=d.ammo;a.resupply=null}
     else return
   }
   if(d.cargo&&!a.landed&&dist(a,location(other(k),'dock'))<9&&t.count<36){
     a.landed=true
     for(let j=0;j<3;j++)spawn(k,['rocket','rifle','medic'][j],{x:a.x+(j-1)*.95,z:34},true)
     s.note('land',{...pos(a),side:k})
   }
   if(d.repair){
     const hurt=closest(a,t.members,b=>!air(b)&&b.id!==a.id&&dist(a,b)<5&&b.hp<b.max)
     if(hurt){hurt.hp=Math.min(hurt.max,hurt.hp+d.repair*s.dt);a.repair=hurt.id}
     else a.repair=null
   }
   if(!structure(a)&&a.hp<a.max&&s.time-a.hit>2.5){
     const base=ship(a)?'dock':air(a)?'hangar':'hq'
     if(dist(a,location(k,base))<6&&t.counts[base]||t.counts.beacon&&dist(a,location(k,'beacon'))<13)
       a.hp=Math.min(a.max,a.hp+2.5)
   }
   const b=target(a,t)
   if(b){
     a.turret=aimAt(a,b)
     if(s.time>=a.cd)launch(a,b)
   }
   if(structure(a))return
   if(!b||a.dest||a.order==='siege'&&b.kind!=='hq'&&b.kind!=='gate'&&dist(a,location(other(k),'hq'))>d.range+1||d.cargo&&!a.landed){
     const p=command(a,t)
     if(p&&dist(a,p)>.68)walk(a,p,b?.78:1)
   }
   if(!b)a.turret=a.yaw
   if(b&&(a.d==='g'||air(a)))a.yaw=a.turret
 }
 function impacts(){
   for(let i=missiles.length-1;i>=0;i--){
     const m=missiles[i]
     if(m.due>s.time+.000001)continue
     missiles.splice(i,1)
     const t=forces[other(m.side)],enemy=byId.get(m.enemy),src=byId.get(m.source)
     const point=m.homing&&enemy?enemy:m
     let did=false
     for(const b of t.members){
       if(!live(b)||(!m.storm&&air(b)!==!!m.elevation))continue
       if(!m.radius&&m.enemy!==b.id)continue
       const gap=Math.max(0,dist(point,b)-table[b.kind].radius)
       if(gap>m.radius+.45)continue
       const covered=t.cover>s.time&&dist(b,location(b.side,'hq'))<17
       const mult=(covered?.24:1)*(structure(b)&&forces[m.side].upgrades.shells?1.32:1)*((ship(b)||b.d==='v')&&t.upgrades.plating?.82:1)*(src&&table[src.kind].anti?.includes(b.d)?1.38:1)*(m.enemy===b.id||m.storm?1:.68)
       const amount=Math.max(m.damage*.04,m.damage*mult*(1-.61*gap/(m.radius+.5))-table[b.kind].armor)
       stats[m.side].damage+=Math.min(b.hp,amount)
       b.hp-=amount;b.hit=s.time;did=true
       if(b.hp<=0){
         b.hp=0
         if(b.kind==='hq')stats[m.side].bases++
         stats[b.side].lost++;stats[m.side][structure(b)?'buildings':'kills']++;stats[m.side].destroyed+=price(b.kind)
         if(src)src.rank=Math.min(3,Math.floor(++src.kills/2))
         s.note('wreck',{kind:b.kind,id:b.id,side:b.side,by:m.side,...pos(b),big:structure(b),height:air(b)?3.5:1.1})
       }
     }
     if(did||m.radius)s.note('impact',{...pos(point),kind:m.mode,side:m.side,radius:m.radius,height:m.elevation})
   }
   for(let i=units.length-1;i>=0;i--)if(!live(units[i]))units.splice(i,1)
 }
 function separate(){
   for(const k of zones){
     const row=forces[k].members
     for(let i=0;i<row.length;i++){
       const a=row[i]
       if(structure(a))continue
       const g=nav(a)
       for(let j=i+1;j<row.length;j++){
         const b=row[j]
         if(structure(b)||air(a)!==air(b)||ship(a)!==ship(b))continue
         const min=(table[a.kind].radius+table[b.kind].radius)*1.15
         if(sqdist(a,b)>=min*min)continue
         const x=a.x-b.x||.005,z=a.z-b.z||.005
         const d=Math.sqrt(x*x+z*z),r=.35*(min-d)/d
         if(!g||g.valid(a.x+x*r,a.z+z*r)){a.x+=x*r;a.z+=z*r}
         if(!g||g.valid(b.x-x*r,b.z-z*r)){b.x-=x*r;b.z-=z*r}
       }
     }
   }
 }
 function capture(){
   for(const h of hubs){
     let n=0
     for(const a of units)if(!air(a)&&!structure(a)&&a.kind!=='miner'&&sqdist(h,a)<24)
       n+=(a.side==='blue'?1:-1)*(a.kind==='medic'?2:1)
     if(n){
       h.progress=clamp(h.progress+Math.sign(n)*(.022+.006*Math.min(3,Math.abs(n))),-1,1)
       const owner=h.progress===1?'blue':h.progress===-1?'red':h.progress<=0&&h.owner==='blue'||h.progress>=0&&h.owner==='red'?null:h.owner
       if(owner!==h.owner){
         h.owner=owner
         if(owner){stats[owner].captures++;s.note('capture',{side:owner,name:h.name,...pos(h)})}
       }
     }
     if(h.owner&&s.tick%10===0){
       stats[h.owner].control+=h.type==='signal'?6:3
       gain(h.owner,h.type==='signal'?6:15)
     }
   }
 }
 function upgrade(t,kind){
   if(t.upgrades[kind]||!Object.hasOwn(tech,kind)||!t.rp||!t.counts.lab||t.backup||t.power<0)return
   t.rp--;t.upgrades[kind]=true;stats[t.side].upgrades++
   s.note('research',{side:t.side,kind,...location(t.side,'lab')})
 }
 function operations(){
   const now=s.time
   if([300,600,900].includes(now))s.note('phase',{phase:1+now/300})
   if(now%210===0){
     for(const o of ore)o.amount=Math.min(22000,o.amount+(o.id<4?11600:15400))
     s.note('vein',{})
   }
   for(const k of zones){
     const t=forces[k]
     t.clock=now
     if([300,540,780].includes(now))t.rp++
     if(t.backup&&now>=t.backup){
       // An off-map command group can return before the blockade closes.
       const base=spawn(k,'hq',null,true)
       for(const name of ['refinery','reactor','barracks'])if(!t.counts[name])spawn(k,name,null,true)
       for(const [i,name] of ['tank','rocket','medic','miner','aa','rifle'].entries()){
         if(t.count+i>=38)break
         escort(k,name,10.5+i*1.05,22.5)
       }
       gain(k,1650);t.backup=0;t.cover=now+30
       s.note('return',{side:k,...pos(base)})
       account();vision()
     }
   }
   for(const k of zones){
     const t=forces[k]
     if(t.cover<=now||s.tick%16)continue
     // The returning command ship escorts its landing zone. Control of every
     // outpost and all positions outside this local perimeter are retained.
     const p=location(k,'hq')
     const targets=forces[other(k)].members.filter(a=>!structure(a)&&dist(p,a)<19)
     for(const unit of targets){
       const m={source:null,side:k,enemy:unit.id,from:p,...pos(unit),due:now+.62,mode:'missile',homing:true,
          radius:0,damage:128,elevation:air(unit)?3:0}
       missiles.push(m)
       s.note('fire',{...p,side:k,kind:'missile',end:pos(unit),target:unit.id,fromY:4.25,toY:air(unit)?3.5:1,duration:.62})
     }
   }
   if(now>=160&&(now-160)%180===0){
     const flip=(now-160)%360!==0
     convoy={x:flip?79:9,z:48.6,blue:0,red:0,start:now,flip}
     s.note('convoy',{...pos(convoy)})
   }
   if(convoy){
     const u=(now-convoy.start)/70
     convoy.x=convoy.flip?79-u*70:9+u*70
     convoy.z=convoyZ(u)
     if(s.tick%10===0)for(const k of zones){
       const n=forces[k].members.filter(a=>(ship(a)||air(a))&&sqdist(a,convoy)<7**2).length
       convoy[k]+=Math.min(3,n)
     }
     if(u>=1){
       const k=convoy.blue===convoy.red?'draw':convoy.blue>convoy.red?'blue':'red'
       if(k!=='draw'){stats[k].escorts++;gain(k,1100)}
       s.note('escort',{side:k,...pos(convoy),blue:convoy.blue,red:convoy.red})
       convoy=null
     }
   }
 }
 account();vision()
 s.step=input=>{
   if(s.result)return
   s.next();operations()
   if(s.tick%5===1){account();vision();decide()}
   if(!plans.blue)human(input)
   for(const k of zones){
     if(s.tick%10===0)gain(k,9+forces[k].counts.post*8)
     queue(k)
   }
   for(const k of zones)for(const a of forces[k].members)combat(a,forces[k])
   separate();impacts();capture()
   if(s.tick%5===0||zones.some(k=>!forces[k].backup&&!live(forces[k].hq))){
     account()
     for(const k of zones){
       const t=forces[k]
       if(!t.hp&&!t.backup&&s.time<900){
         t.backup=Math.min(s.time+27,900)
         for(const ch of lanes)cancel(k,ch)
         s.note('routed',{side:k,by:other(k),until:t.backup,...location(k,'hq')})
       }
     }
   }
   if(s.time>=900){
     const a=forces.blue,b=forces.red
     for(const k of zones)forces[k].dominance=hubs.every(h=>h.owner===k)?forces[k].dominance+1:0
     if(!live(a.hq)||!live(b.hq))s.finish(live(a.hq)?'blue':live(b.hq)?'red':'draw','base')
     else if(a.dominance>=750||b.dominance>=750)s.finish(a.dominance>=750?'blue':'red','control')
     else if(s.tick>=12000)s.finish(a.score===b.score?'draw':a.score>b.score?'blue':'red','points')
   }
 }
 const teamFrame=t=>({
  cash:Math.floor(t.cash),clock:s.time,backup:t.backup,cover:t.cover,dom:t.dominance/10,upgrades:{...t.upgrades},rp:t.rp,power:t.power,score:t.score,hp:t.hp,injured:t.injured,count:t.count,land:t.land,fleet:t.fleet,planes:t.planes,
  counts:t.counts,queue:Object.fromEntries(Object.entries(t.queue).map(([k,v])=>[k,{kind:v.kind,remaining:round(v.remaining)}])),
  scan:t.scan,cd:{...t.cd},log:{...s.logs[t.side]}
 })
 s.frame=()=>({
   time:s.time,convoy:convoy?{...convoy}:null,teams:{blue:teamFrame(forces.blue),red:teamFrame(forces.red)},
   hubs:hubs.map(h=>({owner:h.owner,progress:h.progress})),ore:ore.map(c=>c.amount),
   units:units.map(a=>({id:a.id,kind:a.kind,side:a.side,x:a.x,z:a.z,yaw:a.yaw,turret:a.turret,hp:Math.ceil(a.hp),order:a.order,
     repair:a.repair,rank:a.rank,moved:a.moved,visible:a.seen.size>1,fire:a.fire,hit:a.hit,ammo:a.ammo,carry:a.carry,spawn:a.spawn}))
 })
 s.score=()=>Object.fromEntries(zones.map(k=>[k,{...stats[k],damage:Math.round(stats[k].damage),hq:forces[k].hp,points:forces[k].score,alive:forces[k].count}]))
 return s
}
