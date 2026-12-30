import {clamp,mix} from './core.js'

const profiles={
 cove:[2,16,7,4,8,1,14,5,3],
 mesa:[13,5,16,11,2,10,3,13,5],
 frost:[6,17,6,1,8,13,10,2,5]
}
const linear=t=>clamp(t,0,1)
const ease=t=>{const p=linear(t);return p*p*(3-2*p)}

// Districts occupy flat construction pads joined by winding hillsides.
// The two triangles of each metre tile are shared by physics and the renderer.
export function elevation(map,districts,size,seed){
 const pad=profiles[map],stride=size+1,heights=new Float32Array(stride*stride)
 const phase=(seed%191)*.053
 for(const d of districts)d.y=pad[d.id]
 for(let j=0;j<=size;j++)for(let i=0;i<=size;i++){
   const dx=i<80?0:1,dz=j<80?0:1,k=dx+dz*3
   const x=linear((i-29-51*dx-17)/17),z=linear((j-29-51*dz-17)/17)
   const sx=mix(x,ease(x),.28),sz=mix(z,ease(z),.28)
   const low=mix(pad[k],pad[k+1],sx),high=mix(pad[k+3],pad[k+4],sx)
   const base=mix(low,high,sz)
   const edge=linear((10-Math.min(i,j,size-i,size-j))/10)
   const blend=Math.max(4*x*(1-x),4*z*(1-z))
   const rise=1.16*Math.sin(i*.131+phase)*Math.cos(j*.16+phase)+.55*Math.cos((i+j)*.18)
   const y=mix(base+blend*rise,1+Math.abs(rise),edge*.43)
   heights[j*stride+i]=Math.max(.37,y)
 }
 const at=(x,z)=>{
   const u=clamp(x,0,size),v=clamp(z,0,size)
   const i=Math.min(u|0,size-1),j=Math.min(v|0,size-1),a=j*stride+i,fx=u-i,fz=v-j
   return heights[a]*(1-Math.max(fx,fz))+heights[a+stride+1]*Math.min(fx,fz)+
     (fx>=fz?heights[a+1]*(fx-fz):heights[a+stride]*(fz-fx))
 }
 // A ray is linear inside each triangle. Check precisely where it crosses
 // X, Z, or the shared diagonal x-z = integer, then solve the first root.
 function ray(o,d,end){
   const farY=o.y+d.y*end
   if(Math.min(o.y,farY)>20||end<=.0001)return Infinity
   const axis=(v,dir)=>{
     if(Math.abs(dir)<1e-8)return [Infinity,Infinity]
     const next=dir>0?Math.floor(v+1e-8)+1:Math.ceil(v-1e-8)-1
     return [(next-v)/dir,1/Math.abs(dir)]
   }
   let [x,ix]=axis(o.x,d.x),[z,iz]=axis(o.z,d.z),[b,ib]=axis(o.x-o.z,d.x-d.z)
   let time=0,above=o.y-at(o.x,o.z)
   if(above<=0)return .001
   while(time<end){
     const u=Math.min(x,z,b,end)
     const px=o.x+u*d.x,pz=o.z+u*d.z
     if(px<-.001||pz<-.001||px>size+.001||pz>size+.001)return Infinity
     const h=o.y+u*d.y-at(px,pz)
     if(h<0)return time+(u-time)*above/(above-h)
     if(x<=u+1e-8)x+=ix
     if(z<=u+1e-8)z+=iz
     if(b<=u+1e-8)b+=ib
     time=u;above=h
   }
   return Infinity
 }
 return {at,ray,heights}
}
