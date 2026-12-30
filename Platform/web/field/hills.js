import {Sculpt,shade,steel} from './gfx.js'
import {clamp,mix} from './core.js'
const white=0xffefb7
function strip(g,w,a,b,width,height,color){
 const dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz),x=-dz/d*width*.5,z=dx/d*width*.5
 const n=Math.ceil(d/.5)
 const point=(i,j)=>{
   const u=a.x+dx*i/n+x*j,v=a.z+dz*i/n+z*j
   return [u,w.terrain.at(u,v)+height,v]
 }
 for(let i=0;i<n;i++){
   const a=point(i,1),b=point(i,-1),c=point(i+1,-1),d=point(i+1,1)
   g.tri(color,a,d,c).tri(color,a,c,b)
 }
}
export function hills(scene,w,bio,r){
 // Merge only coplanar cells on flat plateaus. Slopes keep both of the
 // original collision triangles. Nearby groups can be culled per camera.
 const land=Array.from({length:16},()=>new Sculpt()),border=new Sculpt(),signs=new Sculpt()
 let run
 const finish=()=>{
   if(!run)return
   const {tile,color,a,b,c,d}=run
   tile.tri(color,a,c,b).tri(color,a,d,c)
   run=null
 }
 const field=w.terrain
 const next=(x,z)=>[x,field.at(x,z),z]
 function band(a,b){
   const c=[b[0],-2.1,b[2]],d=[a[0],-2.1,a[2]]
   const color=bio.rock[(r()*3)|0]
   border.tri(color,a,b,c).tri(color,a,c,d)
 }
 for(let i=0;i<w.w;i++)for(let j=0;j<w.h;j++){
   const a=next(i,j),b=next(i+1,j),c=next(i+1,j+1),d=next(i,j+1)
   const slope=Math.max(Math.abs(a[1]-c[1]),Math.abs(b[1]-d[1]))
   const k=Math.floor((1+Math.sin(i*.084)+Math.cos(j*.113))*.5+1.5)
   const road=w.roads.some(([u,v])=>
    i+.5>=u.x-3.5&&i+.5<=v.x+3.5&&j+.5>=u.z-3.5&&j+.5<=v.z+3.5)
   const verge=!road&&w.roads.some(([u,v])=>
     i+.5>=u.x-4.3&&i+.5<=v.x+4.3&&j+.5>=u.z-4.3&&j+.5<=v.z+4.3)
   const col=road?bio.road:verge||Math.min(i,j,w.w-i,w.h-j)<3?bio.sand:
      slope>1.02?bio.rock[1]:bio.ground[k+(a[1]>12?1:0)]
   const tile=land[(i/40|0)+4*(j/40|0)]
   const flat=a[1]===b[1]&&a[1]===c[1]&&a[1]===d[1]
   if(flat&&run&&run.tile===tile&&run.color===col&&j>0){
     run.c=c;run.d=d
   }else{
     finish()
     if(flat)run={a,b,c,d,color:col,tile}
     else tile.tri(col,a,c,b).tri(col,a,d,c)
   }
   if(i===0)band(a,d);if(j===0)band(a,b)
   if(i+1===w.w)band(b,c);if(j+1===w.h)band(c,d)
 }
 finish()
 for(const [a,b]of w.roads){
   const along=(t,k)=>a[k]+(b[k]-a[k])*t/51
   const at=t=>({x:along(t,'x'),z:along(t,'z')})
   for(let i=5;i<45;i+=5)strip(signs,w,at(i),at(i+2.6),.154,.038,white)
   for(const dir of [-1,1]){
     const off=p=>({x:p.x+(a.x===b.x?dir*3.42:0),z:p.z+(a.z===b.z?dir*3.42:0)})
     strip(signs,w,off(at(4)),off(at(47)),.072,.04,0xe1e3d2)
     for(let i=10;i<46;i+=9){
       const p=off(at(i)),y=field.at(p.x,p.z)
       signs.box(0x273349,p.x,y+.376,p.z,.147,.817,.147)
       signs.box(white,p.x,y+.743,p.z,.153,.265,.153)
     }
   }
 }
 for(const plot of w.districts){
   const {x,z,y}=plot
   for(const k of [-1,1]){
     for(let i=0;i<6;i++)signs.box(white,x-2.31+i*.92,y+.034,z+k*3.31,.416,.008,1.26)
     const a=x+k*4,b=z-3.31
     signs.cyl(0x405572,a,y+2.15,b,.084,.115,4.3,7)
     signs.beam(shade,[a,y+4.24,b],[a,y+4.67,b+1.22],.074)
     signs.box(shade,a,y+4.73,b+1.52,.32,.21,.81)
     signs.box(0xffebb6,a,y+4.61,b+1.55,.31,.057,.698)
   }
 }
 // A common slope normal across adjoining triangles removes diagonal
 // facets. Positions still match the collision field vertex for vertex.
 const normals=new Map()
 for(const tile of land){
   for(let i=0;i<tile.p.length;i+=3){
     const x=tile.p[i],z=tile.p[i+2],id=x*(w.h+1)+z
     if(!normals.has(id)){
       const dx=field.at(x-1,z)-field.at(x+1,z),dz=field.at(x,z-1)-field.at(x,z+1)
       const scale=1/Math.hypot(dx,2,dz)
       normals.set(id,[dx*scale,2*scale,dz*scale])
     }
     const n=normals.get(id)
     tile.normals[i]=n[0];tile.normals[i+1]=n[1];tile.normals[i+2]=n[2]
   }
   tile.bake(scene,'matte',false)
 }
 border.bake(scene,'matte',false);signs.bake(scene,'matte',false)
}
export function rise(s,y,render){
 const before=s.p.length
 render()
 for(let i=before+1;i<s.p.length;i+=3)s.p[i]+=y
}
