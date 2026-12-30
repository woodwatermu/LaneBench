// Rules shared by the simulation, browser, replays and policy clients.
// Distances are in metres. Time values are in seconds unless marked as ticks.
export const VERSION = '2.2.0'
export const HZ = 50
export const SIDES = ['blue','red']
export const opposite = side => side === 'blue' ? 'red' : 'blue'
export const forward = side => side === 'blue' ? 1 : -1
export const clamp = (v,min,max) => Math.max(min,Math.min(max,v))
export const dist = (a,b) => Math.hypot(a.x-b.x,a.z-b.z)
export const LANE = {
  x:18, z:4, fountain:16.4, sanctuary:2.55, tower:11.5, towerHP:4400, towerRange:5.6,
  towerHit:235, towerRamp:0.5, towerCap:3, towerInterval:1, firstShield:75,
  waveSec:12, xpRange:7.5, respawnSec:6, recallSec:3, maxLevel:12, startGold:300,
  passive:3, killGold:180, towerGold:230, maxItems:6, sellRate:0.65
}
export const DEFAULTS = { hero:'warrior', seed:37, kills:2, cs:100, blue:'codex', red:'neon', speed:1, decision:10 }
export const MODES = {codex:'Codex',neon:'Gemini Neon',rush:'强攻 AI', steady:'稳健 AI', farm:'补刀 AI', human:'手动操作', external:'外部 Agent'}
export const WAVE = {
  melee: {name:'盾卫',hp:435, ad:32, range:1.07, period:1.1, speed:2.45, gold:36, xp:34, radius:.39},
  ranged:{name:'咒术兵',hp:300, ad:42, range:3.3, period:1.3, speed:2.45, gold:30, xp:32, radius:.32},
  cannon:{name:'弩车',hp:680, ad:62, range:3.9, period:1.5, speed:2.45, gold:64, xp:54, radius:.5}
}
const skill = (name,cd,cost,range,desc,lv=1) => ({name,cd,cost,range,desc,lv})
export const HEROES = {
  warrior:{
    name:'凌锋', role:'战士', style:'近战 · 突进收割', hint:'用疾风斩穿过兵线，开盾换血，敌人残血时用断岳收割。',
    hp:1850, hpGrowth:113, ad:112, adGrowth:6, ap:0, armor:56, mr:31, range:1.9, period:.84, speed:3.85, missile:0,
    q:skill('疾风斩',4.5,16,3.8,'向指定点突进，沿途造成 70 + 105% 物攻的物理伤害。'),
    e:skill('御刃',7,20,2.4,'获得持续 2 秒的 160 + 8% 最大生命护盾，横扫附近敌人，造成 80% 物攻物伤并减速 1 秒。'),
    r:skill('断岳',15,32,3.3,'向前方扇形区域重斩，造成 100 + 155% 物攻 + 22% 目标已损生命的物伤。',4)
  },
  mage:{
    name:'星漪', role:'法师', style:'远程 · 控场爆发',hint:'用月蚀定住目标，再预判位置施放星坠。星流可以穿透整列小兵。',
    hp:1410, hpGrowth:90, ad:79, adGrowth:4, ap:60, armor:24, mr:37, range:4.5, period:1.06, speed:3.38, missile:14,
    q:skill('星流',3.5,20,7.6,'发出穿透星流，命中造成 146 + 84% 法强的法术伤害。'),
    e:skill('月蚀',7,22,6.4,'在指定地点延迟 0.35 秒引爆，半径 1.65 米。造成 85 + 50% 法强的法伤，定身 1.15 秒。'),
    r:skill('星坠',15,38,7,'召唤陨星，0.7 秒后对半径 2.4 米内敌人造成 315 + 135% 法强的法伤和 1.5 秒减速。',4)
  },
  ranger:{
    name:'翎羽', role:'射手',style:'远程 · 走射压制',hint:'保持普攻距离，追羽加速射击，利用掠影横移避开技能。',
    hp:1480, hpGrowth:89, ad:102, adGrowth:6, ap:0, armor:30, mr:26, range:5.05, period:.76, speed:3.58, missile:21,
    q:skill('追羽',5,18,7.8,'朝目标方向射出穿透箭，造成 65 + 110% 物攻的物理伤害，攻速提高 45%，持续 2.6 秒。'),
    e:skill('掠影',6.5,16,3.1,'向指定点翻滚，获得 90 + 45% 物攻护盾，持续 1.5 秒。'),
    r:skill('落翎阵',14,32,7.4,'0.45 秒后箭雨落地，半径 2.6 米。造成 118 + 190% 物攻的物伤并减速 2 秒。',4)
  }
}
// All combat modifiers are additive before caps. Component prices are credited in full.
const item=(name,cost,stats,parts=[])=>({name,cost,stats,parts})
export const ITEMS = {
  edge:item('铁刃',260,{ad:19}),
  mote:item('星砂',260,{ap:32}),
  glove:item('轻弩',240,{haste:.14}),
  coat:item('护胄',260,{armor:33}),
  heart:item('赤玉',280,{hp:220}),
  shoe:item('疾行靴',230,{speed:.38}),
  scroll:item('潮汐卷',250,{cdr:.08,regen:1.8}),
  cloak:item('霞衣',260,{mr:33}),
  blade:item('裂空刃',1160,{ad:72,pen:21},['edge','edge']),
  orb:item('星界法珠',1190,{ap:136,mpen:25},['mote','mote']),
  bow:item('追风弓',1030,{ad:36,haste:.44},['glove','edge']),
  plate:item('山岳重甲',1080,{hp:440,armor:95},['coat','heart']),
  fang:item('饮虹',1180,{ad:55,vamp:.19},['edge','heart']),
  boots:item('流光之靴',760,{speed:.7,cdr:.10},['shoe','scroll']),
  book:item('潮生秘典',1000,{ap:82,cdr:.18,regen:3},['mote','scroll']),
  veil:item('镜月法袍',1080,{hp:460,mr:93},['cloak','heart'])
}
export const STATS={ad:'物攻',ap:'法强',hp:'生命',armor:'护甲',mr:'法抗',haste:'攻速',speed:'移速',cdr:'冷却缩减',regen:'每秒回能',vamp:'普攻吸血',pen:'物穿',mpen:'法穿'}
export const pctStats=['haste','cdr','vamp']
export function statText(id) {
  return Object.entries(ITEMS[id].stats).map(([k,v])=> (pctStats.includes(k)?'+'+Math.round(v*100)+'%':'+'+v)+' '+STATS[k]).join('  ·  ')
}
export function priceFor(hero,id) {
  const inv=hero.items.slice(), it=ITEMS[id]
  if(!Object.hasOwn(ITEMS,id)) return {cost:Infinity,ok:false}
  let cost=it.cost
  for (const part of it.parts) {
    const pos=inv.indexOf(part)
    if(pos<0) continue
    inv.splice(pos,1)
    cost-=ITEMS[part].cost
  }
  const unique = (it.parts.length && inv.includes(id)) || (['shoe','boots'].includes(id) && inv.some(k=>k==='boots'||k==='shoe'))
  return {cost,inv,ok:!unique && inv.length<LANE.maxItems && hero.gold>=cost,
    reason:unique?'已有该装备':inv.length>=LANE.maxItems?'装备栏已满':hero.gold<cost?'还差 '+(cost-hero.gold)+' 金币':''}
}
export function nextBuy(hero) {
  const goals={
    warrior:['blade','boots','fang','plate','bow','veil'],
    mage:['book','boots','orb','veil','plate','bow'],
    ranger:['bow','boots','fang','blade','plate','veil']
  }[hero.role]
  for(const id of goals){
    if(hero.items.includes(id)) continue
    if(priceFor(hero,id).ok) return id
    const inv=hero.items.slice()
    for(const part of ITEMS[id].parts){
      const index=inv.indexOf(part)
      if(index>=0) inv.splice(index,1)
      else if(priceFor(hero,part).ok) return part
    }
    return null
  }
  return null
}
export const xpNext = lv => lv>=LANE.maxLevel?0:90+22*(lv-1)
export function updateStats(h) {
  const t=HEROES[h.role], n=h.level-1
  const base={maxHp:t.hp+n*t.hpGrowth, ad:t.ad+n*t.adGrowth,ap:t.ap+(t.ap?8*n:0), armor:t.armor+4*n, mr:t.mr+2*n,
    pen:0,mpen:0,range:t.range,speed:t.speed,haste:n*.017,regen:7.3,cdr:0,vamp:0}
  for(const id of h.items) for(const [key,val] of Object.entries(ITEMS[id].stats)) base[key==='hp'?'maxHp':key]+=val
  base.cdr=Math.min(.4,base.cdr)
  base.period=t.period/(1+base.haste)
  if(h.hp>0) h.hp=clamp(h.hp+(base.maxHp-h.maxHp),1,base.maxHp)
  Object.assign(h,base)
}
export function validateOptions(raw={}) {
  if (!raw || typeof raw!=='object') throw Error('配置应为对象')
  const c={...DEFAULTS}
  for (const k of Object.keys(c)) if(Object.hasOwn(raw,k)) c[k]=raw[k]
  const isKey=(obj,k)=>typeof k==='string' && Object.hasOwn(obj,k)
  if(!isKey(HEROES,c.hero)||!isKey(MODES,c.blue)||!isKey(MODES,c.red)) throw Error('英雄或控制方式无效')
  if(c.blue==='human'&&c.red==='human') throw Error('单个浏览器只能手动控制一方')
  if(![1,2,4,8,16].includes(c.speed)||![5,10,25,50].includes(c.decision)) throw Error('倍速或决策周期无效')
  for(const [k,max] of [['cs',500],['kills',100],['seed',2147483647]]) if(!Number.isSafeInteger(c[k])||c[k]<1||c[k]>max) throw Error(k+' 需要是 1 至 '+max+' 的整数')
  return c
}
