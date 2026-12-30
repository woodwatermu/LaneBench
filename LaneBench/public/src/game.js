import { SIDES, HZ, HEROES, ITEMS, LANE, WAVE, VERSION, xpNext, updateStats, forward, opposite, priceFor, clamp, dist, validateOptions } from './rules.js'

const DT=1/HZ
const dec=v=>Math.max(0,Math.round((v-DT)*1000)/1000)
const round=v=>Math.sign(v)*Math.round(Math.abs(v)*1e6)/1e6
const legal=(id,table)=>typeof id==='string' && Object.hasOwn(table,id)
const alive=u=>u&&u.hp>0
const point=p=>({x:p[0],z:p[1]})
function toward(a,b,d) {
  const t=clamp(d/(dist(a,b)||1),0,1)
  return {x:round(a.x+(b.x-a.x)*t),z:round(a.z+(b.z-a.z)*t)}
}
function direction(a,b) {
  const n=dist(a,b)
  return n<1e-6?{x:forward(a.side),z:0}:{x:(b.x-a.x)/n,z:(b.z-a.z)/n}
}
function lineDist(p,a,b) {
  const x=b.x-a.x, z=b.z-a.z
  const t=clamp(((p.x-a.x)*x+(p.z-a.z)*z)/(x*x+z*z||1),0,1)
  return Math.hypot(a.x+x*t-p.x,a.z+z*t-p.z)
}
function bound(p) {
  p.x=round(clamp(p.x,-LANE.x,LANE.x))
  p.z=round(clamp(p.z,-LANE.z,LANE.z))
  return p
}
export function cleanAction(a) {
  if (!a || Array.isArray(a) || typeof a!=='object') throw Error('动作需要是对象')
  const out={}
  for(const k of ['move','aim']) if (a[k]!=null) {
    const p=a[k]
    if(!Array.isArray(p)||p.length!==2||!p.every(n=>Number.isFinite(n)&&Math.abs(n)<=1e4)) throw Error(k+' 需要 [x, z] 坐标')
    out[k]=p.map(round)
  }
  if(a.attack!=null){
    if(typeof a.attack!=='string'||!/^(auto|farm|(?:red|blue)(?:-tower|-\d{1,7}-[0-3])?)$/.test(a.attack)) throw Error('无效攻击目标')
    out.attack=a.attack
  }
  if(a.skill!=null) {
    if(!['q','e','r'].includes(a.skill)) throw Error('技能应为 q、e 或 r')
    out.skill=a.skill
  }
  for(const k of ['buy','sell']) if(a[k]!=null){
    if(!legal(a[k],ITEMS)) throw Error('装备不存在')
    out[k]=a[k]
  }
  if(Number.isInteger(a.node)&&a.node>=-1&&a.node<=29)out.node=a.node
  if(a.recall===true) out.recall=true
  return out
}
function unit(id,kind,side,x,z,hp,radius) {
  return {id,kind,side,x,z,hp,maxHp:hp,radius,cd:0,root:0,slow:0,armor:0,mr:0,shield:0,
    dx:forward(side),dz:0,walking:false,attackAt:-10,windStart:-10,windDuration:0,windTarget:null,hurtAt:-10,hurtX:0,hurtZ:0,attackSeq:0,target:null,aggro:0}
}
function createHero(side,role) {
  const h={...unit(side,'hero',side,-forward(side)*6.55,-forward(side)*.8,HEROES[role].hp,.47),
    role,level:1,xp:0,energy:100,items:[],gold:LANE.startGold,earned:LANE.startGold,
    kills:0,deaths:0,cs:0,csNearby:0,damage:0,towerDamage:0,received:0,
    respawn:0,recall:0,buff:0,shieldTime:0,cool:{q:0,e:0,r:0},lastHitBy:null,lastHitAt:-10,
    lastSkill:null,castAt:-10,invuln:0,dash:null}
  updateStats(h)
  return h
}
const snapshot=(u)=>({...u,...(u.dash?{dash:{...u.dash,hit:[...u.dash.hit]}}:{}),...(u.kind==='hero'?{items:[...u.items],cool:{...u.cool}}:{})})
export function observe(state,side) {
  return {version:VERSION,side,config:state.config,tick:state.tick,time:state.time,wave:state.wave,
    nextWave:state.nextWave,self:state.heroes.find(u=>u.side===side),enemy:state.heroes.find(u=>u.side!==side),
    towers:state.towers,minions:state.minions,shots:state.shots,zones:state.zones,result:state.result}
}
export class Game {
  constructor(config={}) {
    this.config=validateOptions(config)
    this.tick=0
    this.time=0
    this.wave=0
    this.seed=this.config.seed
    this.heroes=SIDES.map(s=>createHero(s,this.config.hero))
    this.towers=SIDES.map(side=>({
      ...unit(side+'-tower','tower',side,-forward(side)*LANE.tower,0,LANE.towerHP,1.12),
      ad:LANE.towerHit,range:LANE.towerRange,period:LANE.towerInterval,heat:0,protected:true,speed:0
    }))
    this.minions=[]
    this.shots=[]
    this.zones=[]
    this.events=[]
    this.log=[]
    this.serial=0
    this.pending=[]
    this.actions={blue:{},red:{}}
    this.result=null
    this.spawnWave()
  }
  rand(){
    this.seed=(Math.imul(1664525,this.seed)+1013904223)>>>0
    return this.seed/4294967296
  }
  emit(type,payload={},save=false) {
    const e={id:++this.serial,time:this.time,type,...payload}
    this.events.push(e)
    if(save) this.log.push(e)
  }
  hero(s){return this.heroes[s==='blue'?0:1]}
  tower(s){return this.towers[s==='blue'?0:1]}
  troops(){return [...this.heroes,...this.minions]}
  units(){return [...this.heroes,...this.towers,...this.minions]}
  enemies(s){return this.troops().filter(u=>u.side!==s&&alive(u))}
  state(){
    return {version:VERSION,config:{...this.config},tick:this.tick,time:this.time,wave:this.wave,
      nextWave:round(this.wave*LANE.waveSec-this.time),heroes:this.heroes.map(snapshot),towers:this.towers.map(snapshot),
      minions:this.minions.map(snapshot),shots:this.shots.map(s=>({...s,hit:s.hit?.slice()})),
      zones:this.zones.map(u=>({...u})),result:this.result?{...this.result}:null,
      events:this.events.slice(),log:this.log.slice(-40)}
  }
  spawnWave(){
    const n=++this.wave
    const kinds=['melee','melee','ranged']
    if(n%3===0) kinds.push('cannon')
    const offset=round((this.rand()-.5)*.45)
    for(const side of SIDES){
      const f=forward(side)
      for(let i=0;i<kinds.length;i++){
        const kind=kinds[i],t=WAVE[kind]
        const x=-(n===1?2.65:14.3)-[0,.09,1.6,2.85][i]
        const z=[-.93,.91,0,.2][i]+offset
        const growth=1+Math.min(n-1,35)*.028
        const m={...unit(side+'-'+n+'-'+i,kind,side,round(f*x),round(f*z),Math.round(t.hp*growth),t.radius),
          laneZ:round(f*z),ad:Math.round(t.ad*growth),speed:t.speed,range:t.range,period:t.period,slot:i}
        this.minions.push(m)
      }
    }
    this.emit('wave',{n,cannon:kinds.length===4},true)
  }
  shop(h,a) {
    if(a.sell && h.items.includes(a.sell)){
      const gold=Math.floor(ITEMS[a.sell].cost*LANE.sellRate)
      h.items.splice(h.items.indexOf(a.sell),1)
      h.gold+=gold
      updateStats(h)
      this.emit('sell',{side:h.side,item:a.sell,gold},true)
    }
    if(a.buy){
      const {ok,cost,inv}=priceFor(h,a.buy)
      if(!ok) return
      h.items=inv.concat(a.buy)
      h.gold-=cost
      updateStats(h)
      this.emit('buy',{side:h.side,item:a.buy,gold:cost},true)
    }
  }
  income(h,amount,xp){
    h.gold+=amount
    h.earned+=amount
    h.xp+=xp
    while(h.level<LANE.maxLevel && h.xp>=xpNext(h.level)){
      h.xp-=xpNext(h.level)
      h.level++
      updateStats(h)
      this.emit('level',{side:h.side,x:h.x,z:h.z,level:h.level},true)
    }
    if(h.level>=LANE.maxLevel) h.xp=0
  }
  returnHome(h,respawn) {
    h.x=-forward(h.side)*LANE.fountain
    h.z=0
    h.invuln=respawn?1.8:0
    h.walking=false
    h.target=h.windTarget=h.dash=null
    h.root=h.slow=h.buff=h.shield=h.shieldTime=h.aggro=h.recall=h.respawn=0
    if(respawn){h.hp=h.maxHp; h.energy=100}
    this.emit(respawn?'revive':'home',{side:h.side,x:h.x,z:h.z},true)
  }
  timers(u){
    for(const k of ['cd','root','slow','aggro']) if(u[k]) u[k]=dec(u[k])
    u.walking=false
    if(u.kind!=='hero')return
    for(const k of ['invuln','buff','shieldTime']) if(u[k]) u[k]=dec(u[k])
    for(const k of ['q','e','r']) u.cool[k]=dec(u.cool[k])
    if(!u.shieldTime) u.shield=0
    if(this.tick%HZ===0) this.income(u,LANE.passive,0)
    if(u.respawn){
      u.respawn=dec(u.respawn)
      if(!u.respawn) this.returnHome(u,true)
      return
    }
    if(u.recall){
      u.recall=dec(u.recall)
      if(!u.recall)this.returnHome(u,false)
    }
    const home=forward(u.side)*u.x<=-LANE.fountain+LANE.sanctuary
    const regen=home?.35*u.maxHp:(this.time-u.lastHitAt>4.5?u.maxHp*.009:0)
    u.hp=round(Math.min(u.maxHp,u.hp+regen*DT))
    u.energy=round(Math.min(100,u.energy+(home?55:u.regen)*DT))
  }
  face(u,p){
    if(dist(u,p)>.02) {const d=direction(u,p);u.dx=d.x;u.dz=d.z}
  }
  move(u,p) {
    if(!p||u.root||dist(u,p)<.02)return
    const dest=bound(toward(u,p,u.speed*DT*(u.slow?.56:1)))
    this.face(u,dest)
    u.walking=dist(u,dest)>.001
    Object.assign(u,dest)
  }
  // Position corrections are accumulated before applying them to keep the contest symmetric.
  separate(){
    const list=this.troops().filter(alive)
    for(let pass=0;pass<2;pass++){
      const corrections=list.map(()=>({x:0,z:0}))
      for(let i=0;i<list.length;i++){
        const a=list[i],c=corrections[i]
        for(const t of this.towers){
          if(!alive(t))continue
          const len=dist(a,t), diff=t.radius+a.radius*.72-len
          if(diff<=0)continue
          if(len<.001){c.z+=diff*forward(a.side);continue}
          // Non-hero units are steered around the central tower plinth.
          c.x+=(a.x-t.x)/len*diff
          c.z+=(a.z-t.z)/len*diff
          if(a.kind!=='hero'&&a.side===t.side&&Math.abs(a.z)<1.2)c.z+=Math.sign(a.z||forward(a.side))*.05
        }
        for(let j=i+1;j<list.length;j++){
          const b=list[j], dx=a.x-b.x, dz=a.z-b.z
          const desired=(a.radius+b.radius)*.92
          if(Math.abs(dx)>=desired||Math.abs(dz)>=desired)continue
          const len=Math.hypot(dx,dz)
          if(len>=desired)continue
          const step=.5*(desired-len)
          const x=len<1e-6?-forward(a.side)*step:dx/len*step, z=len<1e-6?0:dz/len*step
          c.x+=x; c.z+=z
          corrections[j].x-=x;corrections[j].z-=z
        }
      }
      list.forEach((a,i)=>{a.x+=corrections[i].x;a.z+=corrections[i].z;bound(a)})
    }
  }
  hurt(src,u,dmg,type='physical',effect={}){
    if(!alive(u)||u.side===src.side||u.invuln>0)return
    let armor=type==='magic'?u.mr-(src.mpen||0):type==='true'?0:u.armor-(src.pen||0)
    if(u.kind==='tower'){
      // Backdoor protection and a separate temporary opening shield.
      if(u.protected)dmg*=.25
      if(this.time<LANE.firstShield)dmg*=.65
    }
    const amount=Math.max(1,Math.round(dmg*200/(200+Math.max(0,armor))))
    this.pending.push({src,u,amount,...effect})
  }
  // A spell is resolved using the post-movement board shared by both sides.
  cast(h,key,aim,from){
    const role=h.role,skill=HEROES[role][key],d=direction(from,aim)
    h.dx=d.x;h.dz=d.z
    h.energy=round(h.energy-skill.cost)
    h.cool[key]=round(skill.cd*(1-h.cdr))
    h.lastSkill=key;h.castAt=this.time;h.castX=d.x;h.castZ=d.z
    const to=toward(from,aim,skill.range)
    const base={side:h.side,role,key,x:from.x,z:from.z,tx:to.x,tz:to.z,dx:d.x,dz:d.z}
    this.emit('cast',base)
    const foes=this.enemies(h.side)
    if(role==='warrior'){
      if(key==='q'){
        // Move along the blade path and test contacts as the charge advances.
        this.dashContact(h)
      }else if(key==='e'){
        h.shield=Math.round(160+.08*h.maxHp);h.shieldTime=2
        for(const t of foes)if(dist(h,t)<=skill.range)this.hurt(h,t,h.ad*.8,'physical',{slow:1})
      }else{
        for(const t of foes){
          const v=direction(h,t)
          if(dist(h,t)<=skill.range && v.x*d.x+v.z*d.z>=-.08)this.hurt(h,t,100+1.55*h.ad+.22*(t.maxHp-t.hp),'physical',{heavy:true})
        }
      }
      return
    }
    if(key==='q'){
      const mage=role==='mage'
      this.shots.push({...base,id:++this.serial,src:h.id,kind:'pierce',speed:mage?12:20,remaining:skill.range,
        dmg:mage?146+.84*h.ap:65+1.1*h.ad,type:mage?'magic':'physical',r:mage?.58:.35,hit:[]})
      if(!mage)h.buff=2.6
    }else if(key==='e'&&role==='ranger'){
      h.shield=Math.round(90+.45*h.ad);h.shieldTime=1.5
    }else{
      const arrow=role==='ranger',root=key==='e'
      const delay=arrow?.45:root?.35:.7
      this.zones.push({...base,id:++this.serial,x:to.x,z:to.z,r:arrow?2.6:root?1.65:2.4,delay,duration:delay,
        dmg:arrow?118+1.9*h.ad:root?85+.5*h.ap:315+1.35*h.ap,type:arrow?'physical':'magic',
        slow:arrow?2:root?0:1.5,root:root?1.15:0})
    }
  }
  beginDash(h,aim,range){
    const end=bound(toward(h,aim,range))
    const duration=h.role==='warrior'?.16:.14
    h.dash={x:h.x,z:h.z,toX:end.x,toZ:end.z,duration,elapsed:0,hit:[]}
    this.face(h,end)
    this.dashStep(h)
  }
  dashStep(h){
    const d=h.dash
    if(!d)return
    d.elapsed=round(d.elapsed+DT)
    d.lastX=h.x;d.lastZ=h.z
    const f=1-Math.pow(1-clamp(d.elapsed/d.duration,0,1),1.6)
    h.x=round(d.x+(d.toX-d.x)*f)
    h.z=round(d.z+(d.toZ-d.z)*f)
  }
  dashContact(h){
    const d=h.dash
    if(!d)return
    if(h.role==='warrior'){
      const prev={x:d.lastX,z:d.lastZ}
      for(const t of this.enemies(h.side))if(!d.hit.includes(t.id)&&lineDist(t,prev,h)<=.83+t.radius){
        d.hit.push(t.id)
        this.hurt(h,t,70+h.ad*1.05,'physical',{heavy:true})
      }
    }
    if(d.elapsed>=d.duration)h.dash=null
  }
  releaseAttacks(){
    const units=this.units()
    const byId=new Map(units.map(u=>[u.id,u]))
    for(const u of units){
      if(!u.windTarget||this.time+.00001<u.windStart+u.windDuration)continue
      const target=byId.get(u.windTarget)
      u.windTarget=null
      if(!alive(u)||!alive(target))continue
      if(u.kind==='tower'&&(u.target!==target.id||dist(u,target)>u.range))continue
      if(u.kind!=='tower'&&dist(u,target)>u.range+(target.kind==='tower'?1.52:1.05))continue
      this.fire(u,target)
    }
  }
  attack(u,t){
    if(!alive(t)) return
    u.target=t.id
    if(u.cd||dist(u,t)>u.range+(t.kind==='tower'&&u.range<2?.54:0))return
    if(u.windTarget)return
    this.face(u,t)
    if(!Number.isFinite(u.period)||u.period<=0)throw Error('单位缺少有效的攻击间隔 '+u.id)
    u.cd=round(u.period/(u.buff?1.45:1))
    u.windX=u.dx;u.windZ=u.dz
    u.windStart=this.time
    u.windDuration=u.kind==='tower'?.14:u.kind==='hero'?({warrior:.14,mage:.18,ranger:.1})[u.role]:.12
    u.windTarget=t.id
  }
  fire(u,t){
    this.face(u,t)
    u.attackAt=this.time
    u.attackSeq++
    u.strikeX=u.dx;u.strikeZ=u.dz
    let speed=u.kind==='hero'?HEROES[u.role].missile:u.kind==='melee'?0:u.kind==='tower'?15:10
    let dmg=u.ad
    if(u.kind==='tower'){
      if(t.kind==='hero'){
        dmg*=Math.min(LANE.towerCap,1+LANE.towerRamp*u.heat)
        u.heat=Math.min(4,u.heat+1)
      }else {u.heat=0;dmg*=.77}
    }
    if(t.kind==='tower') dmg*=u.kind==='cannon'?1.8:1
    const type=u.kind==='tower'?'true':'physical'
    if(!speed){
      this.hurt(u,t,dmg,type,{basic:true})
      this.emit('slash',{side:u.side,x:u.x,z:u.z,tx:t.x,tz:t.z,hero:u.kind==='hero'})
    }else{
      this.shots.push({id:++this.serial,kind:u.kind,side:u.side,src:u.id,target:t.id,
        x:u.x,z:u.z,ox:u.x,oz:u.z,speed,dmg,type,heat:u.heat||0})
    }
  }
  advanceEffects(){
    const all=new Map(this.units().map(u=>[u.id,u]))
    this.shots=this.shots.filter(p=>{
      const src=all.get(p.src)||{side:p.side,id:p.src,kind:p.kind}
      if(p.kind==='pierce'){
        const step=Math.min(p.remaining,p.speed*DT)
        const to={x:p.x+p.dx*step,z:p.z+p.dz*step}
        for(const u of this.enemies(p.side)){
          if(p.hit.includes(u.id)||lineDist(u,p,to)>p.r+u.radius)continue
          p.hit.push(u.id)
          this.hurt(src,u,p.dmg,p.type)
        }
        p.x=to.x;p.z=to.z;p.remaining-=step
        return p.remaining>.001
      }
      const target=all.get(p.target)
      if(!alive(target))return false
      const d=dist(p,target)
      if(d<=p.speed*DT+target.radius*.48){
        this.hurt(src,target,p.dmg,p.type,{basic:true})
        return false
      }
      Object.assign(p,toward(p,target,p.speed*DT))
      return true
    })
    this.zones=this.zones.filter(z=>{
      z.delay=dec(z.delay)
      if(z.delay)return true
      this.emit('impact',{side:z.side,x:z.x,z:z.z,r:z.r,role:z.role,key:z.key})
      for(const u of this.enemies(z.side)) if(dist(u,z)<=z.r)
        this.hurt(this.hero(z.side),u,z.dmg,z.type,{root:z.root,slow:z.slow,heavy:z.key==='r'})
      return false
    })
  }
  heroTarget(h,key) {
    if(!key)return null
    const foes=[...this.enemies(h.side),this.tower(opposite(h.side))].filter(t=>alive(t)&&dist(h,t)<=h.range+(t.kind==='tower'&&h.range<2?.54:0))
    if(key!=='auto'&&key!=='farm')return foes.find(t=>t.id===key)
    const enemy=foes.find(t=>t.kind==='hero')
    const troop=foes.filter(t=>WAVE[t.kind]).sort((a,b)=>a.hp-b.hp||dist(a,h)-dist(b,h))[0]
    return (key==='auto'?enemy||troop:troop||enemy)||foes.find(t=>t.kind==='tower')
  }
  towerAI(t) {
    const near=this.enemies(t.side).filter(u=>dist(t,u)<=t.range)
    const minions=near.filter(u=>u.kind!=='hero')
    t.protected=!minions.length
    const target=near.find(u=>u.kind==='hero'&&u.aggro>0)||near.find(u=>u.id===t.target)
      ||minions.sort((a,b)=>dist(t,a)-dist(t,b))[0]||near[0]
    if(target?.id!==t.target){
      t.heat=0
      t.target=target?.id??null
      if(target?.kind==='hero')this.emit('lock',{side:t.side,x:target.x,z:target.z})
    }
    if(target)this.attack(t,target)
  }
  minionTarget(m){
    const e=this.hero(opposite(m.side)), t=this.tower(e.side)
    if(e.aggro>0&&alive(e)&&dist(m,e)<3.9)return e
    const near=this.minions.filter(u=>u.side!==m.side&&alive(u)&&dist(m,u)<=4.85)
    const locked=near.find(u=>m.target===u.id)
    if(locked&&dist(m,locked)<=m.range+.12)return locked
    const closest=near.sort((a,b)=>dist(m,a)-dist(m,b))[0]
    if(closest)return closest
    if(alive(t)&&dist(m,t)<5.2)return t
    if(alive(e)&&dist(m,e)<4.1)return e
    return null
  }
  resolve(){
    // Sum simultaneous hits. A hero dropping a minion to zero on the same tick
    // as allied soldiers gets last-hit priority, regardless of iteration order.
    const buckets=new Map()
    for(const p of this.pending){
      if(!buckets.has(p.u))buckets.set(p.u,[])
      buckets.get(p.u).push(p)
    }
    const deaths=[], lifesteal=[]
    for(const [u,hits] of buckets){
      const total=hits.reduce((s,p)=>s+p.amount,0)
      const absorb=Math.min(u.shield,total)
      u.shield-=absorb
      const actual=Math.min(total-absorb,u.hp)
      const heroHits=hits.filter(p=>p.src.kind==='hero')
      const heroDamage=heroHits.reduce((s,p)=>s+p.amount,0)
      const best=heroHits[0]||hits[0]
      const src=best.src
      for(const hit of hits){
        u.root=Math.max(u.root,hit.root||0)
        u.slow=Math.max(u.slow,hit.slow||0)
        if(hit.basic&&hit.src.vamp&&u.kind!=='tower')lifesteal.push([hit.src,actual*hit.amount/total*hit.src.vamp])
      }
      if(u.kind==='hero'){
        u.lastHitAt=this.time
        u.received+=Math.round(actual)
        u.recall=0
        if(heroDamage){
          u.lastHitBy=src.side
          u.hitByHeroAt=this.time
          src.aggro=2.1
          src.damage+=Math.round(actual*heroDamage/total)
        }
      }
      if(u.kind==='tower'&&heroDamage)src.towerDamage+=Math.round(actual*heroDamage/total)
      const heavy=hits.some(hit=>hit.heavy||hit.src.kind==='tower')
      if(heroDamage||u.kind==='hero'){
        const vec=Number.isFinite(src.x)?direction(src,u):{x:forward(src.side),z:0}
        u.hurtAt=this.time;u.hurtX=vec.x;u.hurtZ=vec.z
        u.heavy=heavy
      }
      u.hp=round(Math.max(0,u.hp-total+absorb))
      if(heroDamage||u.kind==='hero'||u.kind==='tower')
        this.emit('hit',{unit:u.id,kind:u.kind,side:u.side,x:u.x,z:u.z,amount:Math.round(actual),shield:absorb,heavy,hero:!!heroDamage,source:src.kind,dx:u.hurtX,dz:u.hurtZ,lethal:u.hp<=0})
      if(u.hp<=0)deaths.push({u,src})
    }
    for(const [h,n] of lifesteal)if(alive(h))h.hp=Math.min(h.maxHp,round(h.hp+n))
    for(const {u,src} of deaths){
      const h=this.hero(src.side)
      const pos={side:src.side,x:u.x,z:u.z,unit:u.id}
      if(u.kind==='hero'){
        u.deaths++
        u.dash=null;u.windTarget=null
        u.respawn=LANE.respawnSec;u.recall=0;u.walking=false;u.target=null
        const credit=src.kind==='hero'||(u.lastHitBy===src.side&&this.time-u.hitByHeroAt<=4)
        if(credit){
          h.kills++
          this.income(h,LANE.killGold,95)
        }
        this.emit(credit?'kill':'execute',{...pos,killer:src.kind,gold:credit?LANE.killGold:0},true)
        u.lastHitBy=null
      }else if(u.kind==='tower'){
        this.income(h,LANE.towerGold,70)
        u.target=null
        this.emit('tower',{...pos,gold:LANE.towerGold},true)
      }else{
        const last=src.kind==='hero'
        const paid=last||(alive(h)&&dist(h,u)<=LANE.xpRange)
        const spec=WAVE[u.kind],amount=paid?Math.round(spec.gold*(last?1.5:1)):0
        if(last)h.cs++
        if(paid){h.csNearby++;this.income(h,amount,spec.xp)}
        this.emit(last?'cs':'drop',{...pos,kind:u.kind,gold:amount})
      }
    }
    this.pending.length=0
    this.minions=this.minions.filter(alive)
    for(const u of this.units())if(u.target&&!alive(this.units().find(t=>t.id===u.target)))u.target=null
  }
  checkResult(){
    const c=this.config
    const winners=this.heroes.filter(h=>h.kills>=c.kills||h.cs>=c.cs)
    if(!winners.length)return
    const winner=winners.length===2?'draw':winners[0].side
    const reason=winner==='draw'?'simultaneous':winners[0].kills>=c.kills?'kills':'cs'
    this.result={winner,reason,time:this.time,tick:this.tick}
    this.emit('finish',this.result,true)
  }
  // Passing actions updates the held movement/attack intent only for those sides.
  // Cast, store and recall commands are edge-triggered and never auto-repeat.
  step(newActions={}){
    if(this.result)return this.result
    const inputs={}
    for(const s of SIDES)if(Object.hasOwn(newActions,s))inputs[s]=cleanAction(newActions[s])
    this.tick++
    this.time=this.tick/HZ
    this.events=this.events.filter(e=>this.time-e.time<=1.2)
    if(this.tick%(LANE.waveSec*HZ)===0)this.spawnWave()
    for(const u of this.units())this.timers(u)
    const plans=[],dashers=[]
    for(const h of this.heroes){
      const a=inputs[h.side]||{}
      if(inputs[h.side])this.actions[h.side]={move:a.move,attack:a.attack}
      const hold=this.actions[h.side]
      if(inputs[h.side])h.node=a.node??null
      this.shop(h,a)
      if(!alive(h))continue
      if(h.dash){
        this.dashStep(h)
        dashers.push(h)
        continue
      }
      if(a.recall&&!h.recall){
        h.recall=LANE.recallSec
        this.actions[h.side]={}
        h.target=h.windTarget=null
        continue
      }
      if(h.recall){
        if(hold.move||hold.attack||a.skill)h.recall=0
        else continue
      }
      const key=a.skill,t=HEROES[h.role][key]
      const dash=(h.role==='warrior'&&key==='q')||(h.role==='ranger'&&key==='e')
      if(t&&h.level>=t.lv&&!h.cool[key]&&h.energy>=t.cost&&(!dash||!h.root)){
        const from={x:h.x,z:h.z,side:h.side}
        const aim=a.aim?point(a.aim):{x:h.x+h.dx*t.range,z:h.z+h.dz*t.range}
        plans.push({h,key,aim,from})
        if(dash)this.beginDash(h,aim,t.range)
        else this.move(h,hold.move?point(hold.move):null)
      }else this.move(h,hold.move?point(hold.move):null)
      if(hold.attack||t)h.invuln=0
    }
    const intents=this.minions.map(m=>{const t=this.minionTarget(m);return [m,t,t&&{x:t.x,z:t.z}]})
    const reached=[]
    for(const [m,t,spot] of intents){
      m.target=t?.id||null
      if(t){
        const reach=t.kind==='tower'?m.range+.54:m.range
        if(dist(m,spot)>reach)this.move(m,spot)
      }else{
        const f=forward(m.side)
        const p={x:f*LANE.x,z:m.laneZ}
        const approach=m.x*f+LANE.tower
        if(approach>-3.8&&approach<1.7&&alive(this.tower(m.side))){
          p.x=m.x+f*1.4;p.z=(m.laneZ<0?-1:1)*1.8
        }
        this.move(m,p)
        if(m.x*f>=LANE.x-.1)reached.push(m.id)
      }
    }
    if(reached.length)this.minions=this.minions.filter(u=>!reached.includes(u.id))
    this.separate()
    for(const t of this.towers)if(alive(t))this.towerAI(t)
    for(const h of dashers)this.dashContact(h)
    for(const {h,key,aim,from} of plans)this.cast(h,key,aim,from)
    for(const h of this.heroes){
      if(!alive(h)||h.recall)continue
      const t=this.heroTarget(h,this.actions[h.side].attack)
      h.target=t?.id||null
      if(t)this.attack(h,t)
      // Entering the opposing spring cannot be used to camp a respawn.
      if(forward(h.side)*h.x>=LANE.fountain-LANE.sanctuary&&this.tick%(HZ/2)===0)
        this.hurt({kind:'spring',side:opposite(h.side)},h,h.maxHp*.42,'true')
    }
    for(const [m,t] of intents)if(t)this.attack(m,t)
    this.releaseAttacks()
    this.advanceEffects()
    this.resolve()
    this.checkResult()
    return this.result
  }
}
