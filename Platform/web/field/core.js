export const clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
export const mix=(a,b,t)=>a+(b-a)*t
export const sqdist=(a,b)=>(a.x-b.x)**2+(a.z-b.z)**2
export const dist=(a,b)=>Math.sqrt(sqdist(a,b))
export const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
export const delta=(a,b)=>wrap(b-a)
export const aimAt=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z)
export const TAU=Math.PI*2
export const round=x=>Math.round(x*1000)/1000
export const idx=(i)=>['blue','red'][i]??'p'+(i+1)
export const sideKeys=n=>Array.from({length:n},(_,i)=>idx(i))
export const palette=['#55b6ff','#ff735f','#71e1a9','#ffd365','#c794ff','#62e6ed','#ff8ac6','#ec994e','#c4e75e','#c6d4f1']
export const other=k=>k==='blue'?'red':'blue'
export const closest=(p,list,test=()=>true)=>{
 let best=null,d=Infinity
 for(const it of list)if(test(it)){
   const k=sqdist(p,it)
   if(k<d){best=it;d=k}
 }
 return best
}
export function rng(seed){
 let k=seed>>>0
 return ()=>{
   k=(k+0x6d2b79f5)>>>0
   let t=k
   t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61)
   return ((t^t>>>14)>>>0)/4294967296
 }
}
export function base(config,plans,hz){
 const keys=Object.keys(plans)
 return {game:config.game,map:config.map,seed:config.seed,plans,keys,hz,dt:1/hz,rand:rng(config.seed),tick:0,time:0,events:[],result:null,logs:{},
   note(type,data={}){this.events.push({time:this.time,type,...data})},
   next(){this.time=++this.tick/hz},
   finish(winner,reason){this.result={winner,reason,time:this.time};this.note('finish',{winner,reason})}
 }
}
// Small navigation lattice. Reuse a reverse distance field for moving a
// formation to a shared goal. Edges cannot cut diagonally through corners.
export function grid(w,h,step,walk,edge=()=>true){
 const cols=Math.floor(w/step),rows=Math.floor(h/step),size=cols*rows
 const cells=Array.from({length:size},(_,i)=>({i,x:(i%cols+.5)*step,z:((i/cols|0)+.5)*step}))
 const free=new Uint8Array(cells.map(c=>+!!walk(c)))
 const at=(x,z)=>x<0||x>=w||z<0||z>=h?-1:Math.floor(z/step)*cols+Math.floor(x/step)
 const valid=(x,z)=>!!free[at(x,z)]
 const anchors=new Int32Array(size).fill(-1)
 const near=c=>{
   let here=at(c.x,c.z)
   if(free[here])return here
   if(anchors[here]>=0)return anchors[here]
   const sample=cells[here]||c
   let low=Infinity,best=-1
   for(let i=0;i<size;i++)if(free[i]){
     const d=sqdist(sample,cells[i])
     if(d<low||d===low&&Math.abs(cells[i].x-w/2)<Math.abs(cells[best].x-w/2)){best=i;low=d}
   }
   if(here>=0)anchors[here]=best
   return best
 }
 const links=cells.map(({i,x,z})=>{
   if(!free[i])return []
   const a=[]
   for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[-1,1],[1,-1]]){
     const u=x+dx*step,v=z+dz*step,j=at(u,v)
     if(free[j]&&valid(u,z)&&valid(x,v)&&edge(cells[i],cells[j]))a.push(j)
   }
   return a
 })
 const cache=new Map(),queue=new Int32Array(size)
 function field(t){
   if(cache.has(t))return cache.get(t)
   const d=new Uint16Array(size);d.fill(65535)
   if(t<0)return d
   d[t]=0;queue[0]=t
   let l=0,r=1
   while(l<r){
     const i=queue[l++],n=d[i]+1
     for(const j of links[i])if(d[j]===65535){d[j]=n;queue[r++]=j}
   }
   if(cache.size>=96)cache.delete(cache.keys().next().value)
   cache.set(t,d)
   return d
 }
 function towards(p,goal){
   const target=near(goal),from=at(p.x,p.z)
   if(from<0||!free[from])return cells[near(p)]||p
   if(from===target)return at(goal.x,goal.z)===target?goal:cells[target]
   const d=field(target)
   if(d[from]===65535)return p
   let best=Infinity,out=p
   for(const i of links[from]){
     if(d[i]>=d[from])continue
     const c=cells[i],score=sqdist(c,goal)+.08*sqdist(c,p)
     if(score<best){best=score;out=c}
   }
   return out
 }
 return {cols,rows,step,cells,free,valid,at,near,towards,field,links}
}
export function advance(p,goal,speed,dt,nav,accept){
 const next=nav?nav.towards(p,goal):goal
 const dx=next.x-p.x,dz=next.z-p.z,len=Math.hypot(dx,dz)
 if(len<1e-6)return
 const k=Math.min(1,speed*dt/len),x=p.x+dx*k,z=p.z+dz*k
 const ok=accept||nav?.valid
 if(!ok||ok(x,z)){p.x=x;p.z=z}
 else if(ok(x,p.z))p.x=x
 else if(ok(p.x,z))p.z=z
 return Math.atan2(dx,dz)
}
