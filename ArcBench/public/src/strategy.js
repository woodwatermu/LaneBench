import {TACTICS,levelNames} from './islands.js'
import {facts,costReason,evaluate,GUNS,flightSites} from './engine.js'
export const BUDGET=4800
const vars='turn hp enemyHp energy enemyEnergy shield distance height wind rock enemyRock lead canFly enemyCanFly deck enemyDeck cover enemyCover loot exposed'.split(' ')
export const keys='win loss draw damage selfDamage blocked guard left charged dig ownRock advance altitude gap miss angle power fly flank shelter pickup heal breach drop risky'.split(' ')
const cmp={'<':(x,y)=>x<y,'<=':(x,y)=>x<=y,'>':(x,y)=>x>y,'>=':(x,y)=>x>=y,'==':(x,y)=>x===y,'!=':(x,y)=>x!==y}
function assert(ok,msg){if(!ok)throw Error('行为书无效 · '+msg)}
function condition(value){
 const m=typeof value==='string'&&/^([a-zA-Z]+)(<=|>=|==|!=|<|>)([a-zA-Z]+|-?\d*\.?\d+)$/.exec(value.replaceAll(' ',''))
 assert(m&&vars.includes(m[1])&&(vars.includes(m[3])||Number.isFinite(Number(m[3]))),'条件 '+value)
 return v=>cmp[m[2]](v[m[1]],vars.includes(m[3])?v[m[3]]:Number(m[3]))
}
function checkWeights(value){
 assert(value&&typeof value==='object'&&!Array.isArray(value),'权重组')
 for(const [k,n] of Object.entries(value)){
  assert(keys.includes(k)&&Number.isFinite(n)&&Math.abs(n)<=1e6,'权重 '+k)
 }
}
function selection(v,min,max){
 return Array.isArray(v)&&v.length>=min&&v.length<=max
}
function range(v,a,b){
 return selection(v,2,2)&&v.every(Number.isInteger)&&v[0]>=a&&v[0]<=v[1]&&v[1]<=b
}
function distinct(v,n){return selection(v,1,n)&&new Set(v).size===v.length}
function rule(book,r,i){
 assert(r&&typeof r.label==='string'&&r.label.trim()&&selection(r.when,0,8),'节点 '+(i+1))
 assert(Object.keys(r).every(k=>['label','when','packages','moves','flights','angle','power','bias'].includes(k)),r.label+' 含无效字段')
 const when=r.when.map(condition)
 assert(distinct(r.packages,8)&&r.packages.every(p=>/^(shell|drill|split|nova)(\+guard)?$/.test(p)),r.label+' 武器')
 const flights=r.flights??[]
 assert(selection(flights,0,8)&&new Set(flights).size===flights.length&&flights.every(n=>typeof n==='string'&&Object.hasOwn(TACTICS,n)),r.label+' 飞行目标')
 assert(!flights.length||book.version===2,r.label+' 飞行请使用第 2 版行为书')
 assert(selection(r.moves,flights.length?0:1,7)&&new Set(r.moves).size===r.moves.length&&r.moves.every(m=>Number.isInteger(m)&&Math.abs(m)<=88),r.label+' 位移')
 assert(range(r.angle,8,82)&&range(r.power,16,100),r.label+' 角度或力度')
 if(r.bias!==undefined)checkWeights(r.bias)
 if(i===book.rules.length-1)assert(!r.when.length&&r.moves.includes(0)&&r.packages.includes('shell'),'末条必须能兜底')
 const w=keys.map(k=>[k,(book.weights[k]||0)+(r.bias?.[k]||0)]).filter(e=>e[1])
 const choices=[]
 for(const p of r.packages)for(const move of r.moves)choices.push({gun:p.split('+')[0],guard:p.endsWith('+guard'),move,node:i,angle:r.angle[0],power:r.power[0]})
 const air=flights.flatMap(site=>r.packages.map(p=>({site,gun:p.split('+')[0],guard:p.endsWith('+guard')})))
 return {test:v=>when.every(f=>f(v)),air,choices,w,label:r.label,angle:r.angle,power:r.power}
}
// This low-discrepancy sequence is independent of seat, map and author.
// Use the same candidate coordinates for every weapon/movement package.
function halton(index,base){
 let n=index,radix=1,x=0
 while(n>0){radix/=base;x+=radix*(n%base);n=Math.floor(n/base)}
 return x
}
const pair=Array.from({length:BUDGET},(_,i)=>[halton(i+1,2),halton(i+1,3)])
const imap=(x,[low,high])=>low+Math.floor(x*(high-low+1))
export function compile(book){
 assert([1,2].includes(book?.version)&&typeof book.title==='string'&&book.title.trim(),'标题或版本')
 assert(selection(book.doctrine,2,5)&&book.doctrine.every(t=>typeof t==='string'),'战术说明')
 assert(selection(book.rules,5,18),'规则条数')
 checkWeights(book.weights)
 const rules=book.rules.map((v,i)=>rule(book,v,i))
 return function decide(state){
  if(state.result)throw Error('本局已结束')
  const v=facts(state)
  let sites
  for(const r of rules){
    if(!r.test(v))continue
    const opts=r.choices.filter(a=>!costReason(state,a))
    if(r.air.length&&v.canFly){
     sites??=flightSites(state)
     const seen=new Set()
     for(const {site,gun,guard} of r.air){
       const fly=sites[site]
       if(!fly)continue
       const key=[fly.x,fly.deck,gun,+guard].join('/')
       if(seen.has(key))continue
       seen.add(key)
       const a={gun,guard,fly,move:0,angle:r.angle[0],power:r.power[0],node:rules.indexOf(r)}
       if(!costReason(state,a))opts.push(a)
     }
    }
    if(!opts.length)continue
    let best=-Infinity,chosen=null
    for(let i=0;i<BUDGET;i++){
      const [u,w]=pair[Math.floor(i/opts.length)]
      const a=opts[i%opts.length]
      a.angle=imap(u,r.angle);a.power=imap(w,r.power)
      const value=evaluate(state,a)
      let score=0
      for(const [k,weight] of r.w)score+=weight*value[k]
      if(score>best){best=score;chosen={...a}}
    }
    return chosen
  }
  throw Error('没有可执行的分支')
 }
}
export function describe(a){
 return [GUNS[a.gun].name+(a.guard?' + 盾':''),a.fly?'飞往'+levelNames[a.fly.deck]+' '+a.fly.x:a.move>0?'前进 '+a.move:a.move<0?'后撤 '+(-a.move):'原地',a.angle+'°',a.power+' 力'].join(' · ')
}
