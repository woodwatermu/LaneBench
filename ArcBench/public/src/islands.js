// Positions are pixels, measured down from the sky. A column can have up to
// three separated solid intervals. Each interval has its own erodible underside.
export const WIDTH=1280,GRAVE=716,LAYERS=3
export const clamp=(n,a,b)=>Math.max(a,Math.min(b,n))
export const levelNames=['下层','中层','高台']
export const FLIGHT_COST=24 // Archived v2 energy price
export const AP=Object.freeze({max:100,fly:40,guard:25,cache:15,shell:30,drill:45,split:60,nova:85})
export const MIN_GAP=110
export const TACTICS={summit:'高台',cover:'掩体下',flank:'绕后',cache:'补给点',forward:'前沿',escape:'远端',base:'厚岩',ledge:'侧翼高台'}
export function random(seed){
 let v=seed>>>0
 return ()=>{v=(v+0x6d2b79f5)|0;let a=Math.imul(v^(v>>>15),1|v);a^=a+Math.imul(a^(a>>>7),61|a);return ((a^a>>>14)>>>0)/4294967296}
}
export const layer=(s,k=0)=>k?s.decks?.[k-1]:s
export const surface=(s,k,x)=>layer(s,k)?.ground[x]??GRAVE
export const thickness=(s,k,x)=>{
 const base=layer(s,k)
 return base?Math.max(0,base.floor[x]-base.ground[x]):0
}
const blank=()=>({ground:Array(WIDTH+1).fill(GRAVE),floor:Array(WIDTH+1).fill(0)})
export function generate(map,seed){
 const rand=random(seed*7+['harbor','ridge','rift','bastion'].indexOf(map)*654791)
 const x0=Math.round(174+rand()*41),phase=rand()*6.28,tide=Math.round(rand()*14)-7
 const strata=[blank(),blank(),blank()]
 const gap=Math.round(rand()*24),density=Math.round(rand()*42)
 // Build the left half once and reflect it, including the contour noise.
 function bank(k,left,right,y,h,form=()=>0){
  const a=strata[k],mid=right===640
  for(let x=left;x<=right;x++){
   const d=mid?x-left:Math.min(x-left,right-x)
   const edge=clamp(d/(k===0?61:36),0,1)
   const wave=5*Math.sin(x/31+phase+k)+3*Math.cos(x/14+phase)+4*Math.sin(x/49-phase)
   const top=Math.round(y+tide*.64+wave+form(x)+9*(1-edge)**2)
   const taper=1-(1-edge)**1.6
   const base=Math.round(top+(h+Math.sin(x*.071)*4+3*Math.sin(x/4)+4*Math.cos(x*.425))*(.22+.78*taper))
   for(const j of [x,WIDTH-x]){
    a.ground[j]=top
    // A protected starting shelf must survive a single, accurately aimed drill,
    // including a shot into its flank. Outer ledges still taper to fragile tips.
    const buttress=k===0?Math.max(0,1-(Math.abs(x-x0)/127)**2):0
    let core=0
    if(k===0){
      if(map==='bastion')core=Math.round(136*clamp((153-x)/55,0,1)*clamp((x-22)/37,0,1))
      else core=Math.round((map==='rift'?64:94)*buttress+(map==='ridge'?10+density:map==='harbor'?22+density:68)*taper)
    }
    a.floor[j]=Math.min(k?557:674,Math.max(top+8,base+core))
   }
  }
 }
 const resources=[]
 const pod=(deck,x)=>{for(const j of x===640?[x]:[x,WIDTH-x])resources.push({deck,x:j,y:strata[deck].ground[j],id:resources.length,used:false})}
 if(map==='harbor'){
   // Protected docks, an open-water crossing and a high central battery.
   bank(0,26,452-gap,455,126,x=>-6*Math.exp(-(((x-350)/68)**2)))
   bank(0,480+gap,640,461,126,x=>-102*Math.exp(-(((640-x)/67)**2)))
   bank(1,80+gap,304+gap,266,63,x=>-7*Math.cos((x-181)/48))
   bank(1,344+gap,476+gap,294,43,x=>-8*Math.sin((x-338)/47))
   bank(2,529-gap,640,212,74,x=>-.07*(x-529))
   pod(1,413+gap);pod(2,640)
 }else if(map==='ridge'){
   // Partly sheltered start, deep valley below the twin outcrops.
   bank(0,24,640,452,118,x=>-(98+gap)*Math.exp(-(((x-363-gap)/59)**2))+21*Math.sin((x-350)/136))
   bank(1,79,245+gap,249,65,x=>8*Math.sin(x/56))
   bank(1,496+gap,640,304,58,x=>-15*Math.cos((640-x)/56))
   bank(2,281+gap,454+gap,199,53,x=>6*Math.cos((x-332)/39))
   pod(2,363+gap);pod(1,640)
 }else if(map==='bastion'){
   // Two tall gates almost meet the overhangs. A shot fired from the
   // starting well cannot traverse the entire map until a gate breaks.
   const gate=337+Math.round(gap*.45)
   bank(0,22,404,466,126,x=>-(218+gap)*Math.exp(-(((x-gate)/53)**4))-37*Math.exp(-(((x-83)/52)**2)))
   bank(0,542+gap,640,489,119,x=>-24*Math.sin((x-546)/67))
   bank(1,77+gap,334,216,103,x=>-12*Math.sin(x/43))
   bank(1,442-gap,564-gap,351,49,x=>-10*Math.cos(x/27))
   bank(2,537-gap,640,198,77,x=>-6*Math.cos(x/34))
   pod(1,504-gap);pod(2,640)
 }else{
   // Two shattered bridges. A lost ledge over the strait has no safety net.
   bank(0,36,290+gap,449,114,x=>12*Math.cos((x-189)/70))
   bank(0,466+gap,640,471,133,x=>-7*Math.sin(x/34))
   bank(1,271+gap,445+gap,295,50,x=>12*Math.cos(x/69))
   bank(1,546+gap,640,351,43,x=>-.08*(x-565))
   bank(2,91,239+gap,218,89,x=>-5*Math.cos(x/29))
   bank(2,445+gap,576+gap,199,59,x=>.13*(x-504))
   pod(1,356+gap);pod(2,506+gap)
 }
 // Leave headroom even at the uneven lips of adjacent ledges.
 for(let k=1;k<LAYERS;k++)for(let x=0;x<=WIDTH;x++){
  const d=strata[k]
  if(!d.floor[x])continue
  const gateJoint=map==='bastion'&&k===1&&Math.min(x,1280-x)<=334
  for(let m=0;m<k;m++)d.floor[x]=Math.min(d.floor[x],strata[m].ground[x]-(gateJoint?0:101))
  if(d.floor[x]-d.ground[x]<4){d.floor[x]=0;d.ground[x]=GRAVE}
 }
 return {x0,...strata[0],decks:strata.slice(1),caches:resources}
}
export function coverAt(s,k,x){
 let n=0
 for(let j=k+1;j<LAYERS;j++)n+=thickness(s,j,x)
 return n
}
export function cacheAt(s,k,x){
 return s.caches?.find(q=>!q.used&&q.deck===k&&Math.abs(x-q.x)<=32&&Math.abs(surface(s,k,q.x)-q.y)<8)
}
export function supported(s,k,x){
 const deck=layer(s,k)
 if(!deck||x<46||x>1234||deck.ground[x]===GRAVE)return false
 const y=deck.ground[x]
 // A flat enough wheelbase and room for the chassis below any overhang.
 for(const n of [x-15,x,x+15]){
  if(Math.abs(deck.ground[n]-y)>25||deck.floor[n]-deck.ground[n]<9)return false
  for(let j=k+1;j<LAYERS;j++){
    const upper=layer(s,j)
    if(upper.floor[n]&&y-upper.floor[n]<94)return false
  }
 }
 return true
}
const opponent=s=>s[s.side==='blue'?'red':'blue']
export function destinationError(s,pos){
 if(!pos||!Number.isInteger(pos.x)||!Number.isInteger(pos.deck)||pos.deck<0||pos.deck>=LAYERS)return '请先选择落点'
 const me=s[s.side],foe=opponent(s)
 if(me.lock>0)return '飞行冷却中，下次行动恢复'
 if(s.version===3&&me.ap<AP.fly)return '飞行需要 40 行动点'
 if(s.version!==3&&me.energy<FLIGHT_COST)return '飞行需要 24 点能量'
 if(!supported(s,pos.deck,pos.x))return '这里没有足够的落脚空间'
 if(Math.abs(foe.x-pos.x)<MIN_GAP)return '落点距对手至少 110 像素'
 if(pos.deck===me.deck&&Math.abs(pos.x-me.x)<26)return '请选择另一个位置'
 return ''
}
export function nearestLanding(s,px,py){
 if(!Number.isFinite(px+py))return null
 let best=null,dist=Infinity
 for(let k=0;k<LAYERS;k++){
  const x=clamp(Math.round(px),0,1280)
  for(let j=Math.max(0,x-20);j<=Math.min(1280,x+20);j++){
   const y=surface(s,k,j)
   if(y===GRAVE||py<y-95||py>y+47)continue
   const u=Math.abs(py-y+12)+Math.abs(j-px)*2.4
   if(u>=dist)continue
   const error=destinationError(s,{deck:k,x:j})
   const value=u+(error?50:0)
   if(value<dist){dist=value;best={x:j,y,deck:k,error}}
  }
 }
 return best
}
export function flightSites(s){
 const me=s[s.side],foe=opponent(s)
 if(s.result||me.lock||(s.version===3?me.ap<AP.fly:me.energy<FLIGHT_COST))return {}
 const options=[],dir=Math.sign(foe.x-me.x)
 const visited=new Set()
 function add(k,x){
  const id=k*2000+x
  if(visited.has(id)||destinationError(s,{deck:k,x}))return
  visited.add(id)
  const y=surface(s,k,x),gap=Math.abs(x-foe.x),front=(x-foe.x)*dir<0
  options.push({x,y,deck:k,gap,front,pickup:!!cacheAt(s,k,x),cover:coverAt(s,k,x),rock:thickness(s,k,x)})
 }
 for(const cache of s.caches)if(!cache.used)add(cache.deck,cache.x)
 // Enumeration order is relative to the current enemy. Equal scores mirror.
 for(let k=0;k<LAYERS;k++)for(let u=64;u<=1216;u+=24)add(k,dir>0?u:WIDTH-u)
 const sites={}
 const pick=(label,score)=>{
   let chosen=null,max=-Infinity
   for(const p of options){
     const v=score(p)
     if(v>max){chosen=p;max=v}
   }
   if(chosen)sites[label]={x:chosen.x,deck:chosen.deck}
 }
 const quality=p=>p.rock*.35+(p.pickup?16:0)
 pick('summit',p=>p.deck===2?quality(p)-Math.abs(p.gap-371)*.101-p.y*.24:-Infinity)
 pick('cover',p=>p.cover>=20?quality(p)+p.cover*.8-Math.abs(p.gap-558)*.059:-Infinity)
 pick('flank',p=>!p.front?quality(p)-p.gap*.194-p.cover*.21:-Infinity)
 pick('cache',p=>p.pickup?quality(p)-Math.abs(p.gap-340)*.096-p.y*.077:-Infinity)
 pick('forward',p=>p.front&&p.gap<480?quality(p)-Math.abs(p.gap-184)*.26-Math.abs(foe.y-p.y)*.15:-Infinity)
 pick('escape',p=>p.gap*.115+quality(p)+p.cover*.32)
 pick('base',p=>p.deck===0?p.rock+p.cover*.15-Math.abs(p.gap-418)*.083:-Infinity)
 pick('ledge',p=>p.deck>0&&p.x!==640?quality(p)-Math.abs(foe.y-p.y)*.21-Math.abs(p.gap-247)*.15:-Infinity)
 return sites
}
