// Declarative priority selector. Conditions are parsed as data (no dynamic code).
import { HEROES,ITEMS,LANE,WAVE,forward,clamp,dist,priceFor } from './rules.js'
const bools='enemy home enemyHome atTower q e r aa lowAmmo lethal threatened dodging rooted enemyRoot enemyShield shield aggro minions last canFarm qLast siege tower diveRisk locked tanked canTower behind ahead'.split(' ')
const numeric='hp enemyHp life enemyLife energy enemyEnergy shieldHP d reach ad ap speed level enemyLevel cd qCD eCD rCD enemyQ enemyE enemyR enemyAA enemyRespawn enemyRootSec x z ex ez towerDist farmDist farmHP enemyCount allyCount pack cs enemyCS kills enemyKills csLead goldLead time wave nextWave'.split(' ')
const choices={move:'hold home retreat guard center lane farm kite chase strafe dodge push',attack:'auto farm enemy last minion tower none',skill:'q e r',aim:'enemy minion pack move self home dodge'}
const op={'<':(a,b)=>a<b,'>':(a,b)=>a>b,'>=':(a,b)=>a>=b,'<=':(a,b)=>a<=b,'==':(a,b)=>a===b,'!=':(a,b)=>a!==b}
export function compileCondition(test){
  const source=String(test).replaceAll(' ','')
  const name=source.replace(/^!/,'')
  if(bools.includes(name))return vars=>source[0]==='!'?!vars[name]:!!vars[name]
  const m=/^([a-zA-Z]+)([<>]=?|==|!=)([a-zA-Z]+|-?\d*\.?\d+)$/.exec(source)
  if(!m||!numeric.includes(m[1])||!(numeric.includes(m[3])||Number.isFinite(Number(m[3]))))throw Error('未知条件 '+test)
  return vars=>op[m[2]](vars[m[1]],numeric.includes(m[3])?vars[m[3]]:Number(m[3]))
}
function checkRule(node){
  if(!node||typeof node.label!=='string'||!Array.isArray(node.when)||node.when.length>18)throw Error('节点格式错误')
  if(!node.when.every(q=>typeof q==='string'))throw Error('条件必须是字符串')
  const keys=['when','label','gap','offset','lead','recall','dive',...Object.keys(choices)]
  for(const k of Object.keys(node)){
    if(!keys.includes(k))throw Error(node.label+' 不能执行 '+k)
    if(choices[k]&&(typeof node[k]!=='string'||!choices[k].split(' ').includes(node[k])))throw Error(node.label+' 未知动作 '+k+'='+node[k])
    if(['gap','offset','lead'].includes(k)&&!Number.isFinite(node[k]))throw Error(node.label+' 无效数值')
    if(['dive','recall'].includes(k)&&typeof node[k]!=='boolean')throw Error(node.label+' 参数必须为布尔值')
  }
  for(const [k,lo,hi] of [['gap',0,9],['lead',0,1],['offset',-3,3]])if(node[k]!==undefined&&(node[k]<lo||node[k]>hi))throw Error(node.label+' '+k+' 超出范围')
  const tests=node.when.map(compileCondition)
  return v=>tests.every(test=>test(v))
}
export function compileBook(book,onlyHero){
  if(onlyHero!==undefined&&!Object.hasOwn(HEROES,onlyHero))throw Error('指定的职业不存在')
  if(book?.version!==2||typeof book.title!=='string'||!book.title.trim()||!Array.isArray(book.doctrine)||!book.doctrine.every(n=>typeof n==='string')||!book.roles)throw Error('请使用第 2 版行为书')
  const tree={}
  for(const role of onlyHero?[onlyHero]:Object.keys(HEROES)){
    const {rules,build}=book.roles[role]||{}
    if(!Array.isArray(build)||build.length!==6||new Set(build).size!==6||!build.every(id=>typeof id==='string'&&Object.hasOwn(ITEMS,id)&&ITEMS[id].parts.length))throw Error(role+' 出装路线无效')
    if(!Array.isArray(rules)||rules.length>30||!rules.length||!Array.isArray(rules.at(-1)?.when)||rules.at(-1).when.length)throw Error(role+' 规则没有兜底或超过 30 个节点')
    tree[role]=rules.map(checkRule)
  }
  return obs=>{
    const h=obs.self,node=book.roles[h.role]
    const buy=purchase(h,node.build)
    const out=buy?{buy}:{}
    if(h.hp<=0||h.recall)return {...out,node:-1}
    const context=sense(obs)
    const index=tree[h.role].findIndex(matches=>matches(context.vars))
    Object.assign(out,choose(node.rules[index],obs,context),{node:index})
    return out
  }
}
function purchase(h,goals){
  const goal=goals.find(id=>!h.items.includes(id))
  if(!goal)return
  if(priceFor(h,goal).ok)return goal
  const left=h.items.slice()
  for(const id of ITEMS[goal].parts){
    const i=left.indexOf(id)
    if(i!==-1)left.splice(i,1)
    else if(priceFor(h,id).ok)return id
  }
}
const kit=h=>HEROES[h.role]
const attackDelay=h=>h.role==='warrior'?.14:h.role==='ranger'?.1:.18
const possible=(h,k)=>h.level>=kit(h)[k].lv&&h.cool[k]<=.02&&h.energy>=kit(h)[k].cost&&!h.dash&&
  !(h.root&&((h.role==='warrior'&&k==='q')||(h.role==='ranger'&&k==='e')))
const qDmg=h=>h.role==='warrior'?70+h.ad*1.05:h.role==='ranger'?65+h.ad*1.1:146+.84*h.ap
function burst(h,t,d){
  const phys=200/(200+Math.max(0,t.armor-h.pen)),mag=200/(200+Math.max(0,t.mr-h.mpen))
  let total=d<=h.range&&h.cd<=.2?h.ad*phys:0
  const can=k=>possible(h,k)&&d<=kit(h)[k].range
  if(can('q'))total+=qDmg(h)*(h.role==='mage'?mag:phys)
  if(can('e'))total+=h.role==='mage'?(85+.5*h.ap)*mag:h.role==='warrior'?.8*h.ad*phys:0
  if(can('r'))total+=h.role==='mage'?(315+1.35*h.ap)*mag:h.role==='ranger'?(118+1.9*h.ad)*phys:(100+1.55*h.ad+.22*(t.maxHp-t.hp))*phys
  return total
}
function lastHit(obs,h,m,allies){
  const d=dist(m,h)
  const fly=kit(h).missile?(d-m.radius*.48)/kit(h).missile:0
  const delay=Math.max(h.cd,(d-h.range)/h.speed,0)+attackDelay(h)+Math.max(fly,0)
  let hp=m.hp
  for(const s of obs.shots)if(s.target===m.id&&dist(s,m)/s.speed<=delay)hp-=s.dmg
  for(const a of allies){
    if(a.windTarget===m.id&&a.windDuration-obs.time+a.windStart+(a.kind==='melee'?0:dist(a,m)/10)<=delay)hp-=a.ad
    else if(a.kind==='melee'&&a.target===m.id&&a.cd+.12<delay&&dist(a,m)<a.range+.1)hp-=a.ad
  }
  const last=hp>0&&hp<=h.ad&&d<h.range+h.speed*.21&&h.cd<=.22
  return {m,d,hp,last,score:(last?1000:0)+(hp<=0?-1400:0)+(d<h.range+.1?85:0)+WAVE[m.kind].gold-hp*.09-d*19}
}
function evasion(obs,h,f){
  const shots=obs.shots.filter(p=>p.kind==='pierce'&&p.side!==h.side&&!p.hit?.includes(h.id))
  const zones=obs.zones.filter(p=>p.side!==h.side)
  let risk=false,x=h.x,z=h.z
  for(const p of zones){
    const d=dist(h,p)
    if(d>p.r+.15)continue
    const k=(p.r+.54)/(d||1)
    x=p.x+(h.x-p.x)*k;z=p.z+(h.z-p.z)*k
    if(d<.01||Math.abs(z)>LANE.z){x=p.x-f*(p.r+.6);z=h.z}
    risk=true
  }
  for(const p of shots){
    const rx=h.x-p.x,rz=h.z-p.z,along=rx*p.dx+rz*p.dz,perp=rz*p.dx-rx*p.dz
    if(along<-.35||along>Math.min(p.remaining+.45,6)||Math.abs(perp)>p.r+h.radius+.18)continue
    // The perpendicular already rotates with the projectile. A centre-line
    // tie must use the same local normal for both seats, independent of side.
    let s=Math.sign(perp)||1
    if(Math.abs(h.z+p.dx*2*s)>LANE.z)s*=-1
    x=h.x-p.dz*2.95*s;z=h.z+p.dx*2.95*s
    risk=true
  }
  return {x,z,risk}
}
export function sense(obs){
  const {self:h,enemy:t,towers,minions}=obs
  const f=forward(h.side),x=f*h.x,z=f*h.z,ex=f*t.x,ez=f*t.z
  const tower=towers.find(u=>u.side!==h.side),own=towers.find(u=>u.side===h.side)
  const enemy=t.hp>0&&!t.invuln,d=enemy?dist(h,t):99
  const foes=minions.filter(m=>m.side!==h.side),allies=minions.filter(m=>m.side===h.side)
  const best=foes.map(m=>lastHit(obs,h,m,allies)).sort((a,b)=>b.score-a.score)[0]
  const enemyCount=foes.filter(m=>dist(m,h)<4).length,allyCount=allies.filter(m=>dist(m,h)<4).length
  const tanked=tower.hp>0&&allies.some(m=>dist(m,tower)<=tower.range)
  const towerDist=dist(tower,h),locked=tower.hp>0&&tower.target===h.id
  const danger=evasion(obs,h,f)
  const goldLead=h.earned-t.earned
  const vars={
    enemy,home:x<=-LANE.fountain+LANE.sanctuary,enemyHome:ex>=LANE.fountain-LANE.sanctuary,atTower:own.hp>0&&dist(h,own)<own.range,
    q:possible(h,'q'),e:possible(h,'e'),r:possible(h,'r'),aa:h.cd<=.2,lowAmmo:h.energy<30,
    lethal:enemy&&burst(h,t,d)>=t.hp+t.shield,threatened:enemy&&burst(t,h,d)>=h.hp+h.shield,
    dodging:danger.risk,rooted:!!h.root,enemyRoot:!!t.root,enemyShield:!!t.shield,shield:!!h.shield,aggro:!!h.aggro,
    minions:foes.length>0,last:!!best?.last,canFarm:foes.some(m=>dist(h,m)<=h.range),qLast:!!best&&best.hp>0&&best.hp<=qDmg(h)&&best.d<kit(h).q.range+.5,
    siege:best?.m.kind==='cannon',tower:tower.hp>0,diveRisk:locked||tower.hp>0&&!tanked&&towerDist<tower.range+.3,locked,tanked,
    canTower:tower.hp>0&&towerDist<=h.range+(h.range<2?.54:0),behind:h.level<t.level||goldLead<=-400,ahead:h.level>t.level||goldLead>=400,
    hp:h.hp/h.maxHp,enemyHp:t.hp/t.maxHp,life:h.hp+h.shield,enemyLife:t.hp+t.shield,energy:h.energy,enemyEnergy:t.energy,shieldHP:h.shield,
    d,reach:h.range,ad:h.ad,ap:h.ap,speed:h.speed,level:h.level,enemyLevel:t.level,cd:h.cd,qCD:h.cool.q,eCD:h.cool.e,rCD:h.cool.r,
    enemyQ:t.cool.q,enemyE:t.cool.e,enemyR:t.cool.r,enemyAA:t.cd,enemyRespawn:t.respawn,enemyRootSec:t.root,x,z,ex,ez,
    towerDist,farmDist:best?.d??99,farmHP:Math.max(0,best?.hp??9999),enemyCount,allyCount,pack:foes.filter(m=>dist(m,h)<=2.4).length,
    cs:h.cs,enemyCS:t.cs,kills:h.kills,enemyKills:t.kills,csLead:h.cs-t.cs,goldLead,time:obs.time,wave:obs.wave,nextWave:obs.nextWave
  }
  return {vars,f,danger,best:best?.m,foes,allies,tower,own}
}
function choose(rule,obs,context){
  const {vars:v,f,danger,best,foes,allies,tower,own}=context
  const {self:h,enemy:t}=obs
  if(rule.recall)return {recall:true}
  const out={},move=rule.move||'hold'
  const gap=clamp(rule.gap??(move==='chase'?1:move==='lane'?1.6:h.range-.4),0,9)
  const step=clamp(rule.offset||0,-3,3)
  const safe=rule.dive||move==='push'&&v.tanked
  const limit=tower.hp&&!safe?LANE.tower-LANE.towerRange-.21:LANE.fountain-LANE.sanctuary-.38
  const clip=(x,z)=>[f*clamp(f*x,-LANE.x,limit),clamp(z,-LANE.z,LANE.z)]
  const wave=()=>{
    const front=Math.max(-4,...allies.map(m=>f*m.x))
    return {x:f*clamp(front-gap,-5,4.7),z:h.z*.32}
  }
  let dest
  if(move==='retreat')dest={x:h.x-3.6*f,z:h.z}
  else if(move==='home')dest={x:-f*LANE.fountain,z:0}
  else if(move==='guard')dest={x:-f*(LANE.tower+1.6),z:0}
  else if(move==='center')dest={x:0,z:0}
  else if(move==='farm'&&best)dest={x:best.x-f*gap,z:best.z}
  else if(['chase','kite','strafe'].includes(move)&&v.enemy){
    const shift=move==='kite'&&h.cd>.28?.86:0
    const sway=move==='strafe'?Math.sin(obs.time*3.65)*1.22*f:0
    dest={x:t.x-f*(gap+shift),z:t.z+sway}
  }else if(move==='push'&&v.tower)dest={x:tower.x-gap*f,z:0}
  else if(move==='dodge'&&danger.risk)dest=danger
  else if(move!=='hold')dest=wave()
  if(dest){
    let [x,z]=clip(dest.x,dest.z+step*f)
    for(const w of [own,tower]){
      const wx=f*w.x
      if(w.hp<=0||Math.abs(v.x-wx)>3.6||(v.x-wx)*(f*x-wx)>0)continue
      if(Math.abs(h.z)<1.7&&Math.abs(z)<2.4){
        z=Math.sign(h.z||step*f||f)*2.2
        x=w.x+Math.sign(x-w.x)*.86
      }
    }
    out.move=[x,z]
  }
  const targets={auto:'auto',farm:'farm',enemy:v.enemy?t.id:null,last:v.last?best?.id:null,minion:best?.id,tower:v.tower?tower.id:null}
  if(targets[rule.attack])out.attack=targets[rule.attack]
  if(rule.skill&&v[rule.skill]){
    let p
    const aim=rule.aim||'enemy'
    if(aim==='home')p={x:-f*LANE.fountain,z:0}
    if(aim==='move'&&out.move)p={x:out.move[0],z:out.move[1]}
    if(aim==='dodge')p=danger
    if(aim==='self')p=h
    if(aim==='minion')p=best
    if(aim==='pack'){
      const count=m=>foes.filter(u=>dist(u,m)<1.71).length
      p=[...foes].sort((a,b)=>count(b)-count(a)||dist(h,a)-dist(h,b))[0]
    }
    if(!p)p=v.enemy?t:best||h
    let lead=rule.lead
    if(lead===undefined)lead=rule.skill==='r'?(h.role==='mage'?.42:h.role==='ranger'?.24:0):
      rule.skill==='e'&&h.role==='mage'?.18:rule.skill==='q'&&h.role!=='warrior'?dist(h,p)/(h.role==='mage'?20:32):0
    const adv=p.walking&&!p.root?clamp(lead,0,1)*p.speed*(p.slow?.56:1):0
    const x=p.x+(p.dx||0)*adv,z=p.z+(p.dz||0)*adv
    out.skill=rule.skill
    out.aim=(h.role==='warrior'&&rule.skill==='q'||h.role==='ranger'&&rule.skill==='e')?clip(x,z):[x,z]
  }
  return out
}
