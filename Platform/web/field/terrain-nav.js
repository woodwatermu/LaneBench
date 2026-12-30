import {clamp,dist,sqdist,closest} from './core.js'
import {rect,inRect,walkable,rayBox,cast,impact} from './range.js'
import {storey} from './district.js'

// Index both solids and surfaces. Standing below a first-floor slab is a
// different navigation state from standing on it, even at the same X/Z.
export function prepareLandscape(w){
 const side=8,cols=Math.ceil(w.w/side),rows=Math.ceil(w.h/side)
 const bins=Array.from({length:cols*rows},()=>({physical:[],surfaces:[],rays:[],homes:[]}))
 const index=(x,z)=>clamp(x/side|0,0,cols-1)+cols*clamp(z/side|0,0,rows-1)
 const put=(a,kind,r=0)=>{
   let x0=clamp((a.x0-r)/side|0,0,cols-1),z0=clamp((a.z0-r)/side|0,0,rows-1)
   const x1=clamp((a.x1+r)/side|0,0,cols-1),z1=clamp((a.z1+r)/side|0,0,rows-1)
   for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++)bins[x+cols*z][kind].push(a)
 }
 w.rays=w.solid.concat(w.raised.filter(b=>b.ramp))
 for(const b of w.solid)put(b,'physical',b.kind==='glass'?2.7:.65)
 for(const b of w.rays)put(b,'rays')
 for(const h of w.homes)put(h,'homes')
 for(const b of w.raised)put(b,'surfaces')
 w.nearby=(x,z)=>bins[index(x,z)].physical
 w.siteAt=(x,z)=>{
   for(const b of bins[index(x,z)].homes)if(x>b.x0&&x<b.x1&&z>b.z0&&z<b.z1)return b
   return null
 }
 w.ground=(x,z,hint=-Infinity)=>{
   let y=w.terrain.at(x,z)
   for(const b of bins[index(x,z)].surfaces){
     if(x<b.x0||x>b.x1||z<b.z0||z>b.z1)continue
     const n=b.axis==='z'?(z-b.z0)/b.d:(x-b.x0)/b.w
     y=Math.max(y,b.y0+b.h*(b.ramp===1?n:b.ramp===-1?1-n:1))
   }
   const h=w.siteAt(x,z)
   if(h&&h.levels===2&&hint>=h.y0+storey-.365){
     for(const v of h.slabs)if(x>=v.x0&&x<=v.x1&&z>=v.z0&&z<=v.z1)return v.y1
   }
   return y
 }
 w.can=(x,z,y)=>walkable(w,x,z,w.ground(x,z,y),.405)
 w.cross=(a,b,margin=.353)=>{
   let y=w.ground(a.x,a.z,a.y)
   const dx=b.x-a.x,dz=b.z-a.z,n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.266))
   for(let j=1;j<=n;j++){
     const x=a.x+dx*j/n,z=a.z+dz*j/n,h=w.ground(x,z,y)
     if(Math.abs(y-h)>.381||!walkable(w,x,z,h,margin))return false
     y=h
   }
   return b.y==null||Math.abs(y-b.y)<.42
 }
 let stamp=0
 const query=[]
 w.rayObstacles=(p,d,L,mode='shot')=>{
   const x=p.x+d.x*L,z=p.z+d.z*L
   const u=clamp(Math.min(p.x,x)/side|0,0,cols-1),v=clamp(Math.max(p.x,x)/side|0,0,cols-1)
   const a=clamp(Math.min(p.z,z)/side|0,0,rows-1),b=clamp(Math.max(p.z,z)/side|0,0,rows-1)
   const x0=Math.min(p.x,x),x1=Math.max(p.x,x),z0=Math.min(p.z,z),z1=Math.max(p.z,z)
   const y0=Math.min(p.y,p.y+d.y*L),y1=Math.max(p.y,p.y+d.y*L)
   query.length=0;stamp++
   for(let i=u;i<=v;i++)for(let j=a;j<=b;j++)for(const it of bins[i+j*cols].rays){
     if(it.rayStamp===stamp||it.broken||mode==='vision'&&it.kind==='glass'||
       it.x0>x1||it.x1<x0||it.z0>z1||it.z1<z0||it.y0>y1||it.y1<y0)continue
     it.rayStamp=stamp;query.push(it)
   }
   return query
 }
 w.trace=(o,d,max=160)=>{
   const hit=cast(w.rayObstacles(o,d,max),o,d,max)
   const t=w.terrain.ray(o,d,hit.t)
   return t<hit.t?{hit:{kind:'terrain'},point:impact(o,d,t),t}:hit
 }
 w.grid=layers(w)
 return w
}

// A metre lattice with extra nodes for upstairs rooms. Sharing a lazily
// computed reverse distance field keeps repeated group navigation cheap.
function layers(w){
 const width=w.w,depth=w.h,n=width*depth
 const cells=[],indices=new Int32Array(n).fill(-1),hi=new Int32Array(n).fill(-1)
 const at=(x,z)=>x<0||z<0||x>=width||z>=depth?-1:(x|0)+(z|0)*width
 const add=(x,z,y,k,arr)=>{
   if(!walkable(w,x,z,y,.38))return
   arr[k]=cells.length
   cells.push({i:cells.length,x,z,y})
 }
 for(let k=0;k<n;k++){
   const x=(k%width)+.5,z=(k/width|0)+.5,y=w.ground(x,z)
   add(x,z,y,k,indices)
   const h=w.siteAt(x,z)
   if(h?.levels===2){
     const v=w.ground(x,z,Infinity)
     if(v-y>2.1)add(x,z,v,k,hi)
   }
 }
 const links=cells.map(()=>[])
 for(const c of cells){
   for(const k of [at(c.x-1,c.z),at(c.x,c.z-1),at(c.x-1,c.z-1),at(c.x+1,c.z-1)]){
     if(k===-1)continue
     for(const target of [indices[k],hi[k]]){
       if(target===-1)continue
       const b=cells[target]
       if(Math.abs(b.y-c.y)>1.83||!w.cross(c,b,.371))continue
       links[c.i].push(target);links[target].push(c.i)
     }
   }
 }
 const cache=new Map(),queue=new Int32Array(cells.length)
 const field=i=>{
   if(cache.has(i))return cache.get(i)
   const values=new Uint16Array(cells.length).fill(65535)
   if(i===-1)return values
   queue[0]=i;values[i]=0
   let front=0,end=1
   while(front<end){
     const j=queue[front++],v=values[j]+1
     for(const k of links[j])if(values[k]===65535){values[k]=v;queue[end++]=k}
   }
   if(cache.size>=64)cache.delete(cache.keys().next().value)
   cache.set(i,values)
   return values
 }
 const near=(p,outside=false)=>{
   const x=clamp(p.x,0,width-.001),z=clamp(p.z,0,depth-.001),y=p.y??w.ground(x,z)
   let best=-1,value=Infinity
   for(let r=0;r<18;r++){
     for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++){
       if(Math.max(Math.abs(i),Math.abs(j))<r)continue
       const k=at(x+i,z+j)
       if(k===-1)continue
       for(const u of [indices[k],hi[k]]){
         if(u===-1||!links[u].length)continue
         const c=cells[u]
         if(outside&&w.siteAt(c.x,c.z))continue
         const score=(c.x-x)**2+(c.z-z)**2+(c.y-y)**2*1.4
         if(score<value){value=score;best=u}
       }
     }
     if(best!==-1&&value<(r+.61)**2)break
   }
   return best
 }
 const towards=(p,goal)=>{
   const target=near(goal)
   if(target===-1)return p
   const end=cells[target]
   if(sqdist(p,end)<6.21&&w.cross(p,end))return end
   const costs=field(target)
   let value=Infinity,best=p
   for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
     const k=at(p.x+i,p.z+j)
     if(k===-1)continue
     for(const v of [indices[k],hi[k]]){
       if(v===-1||costs[v]===65535)continue
       const q=cells[v]
       if(Math.abs(q.y-p.y)>3.62)continue
       const d=Math.hypot(p.x-q.x,p.z-q.z)
       if(d<.12)continue
       const estimate=costs[v]+.42*d+.13*dist(q,end)
       if(estimate>=value||!w.cross(p,q,.35))continue
       value=estimate;best=q
     }
   }
   return best
 }
 return {cells,links,near,field,towards,step:1,multi:true}
}
