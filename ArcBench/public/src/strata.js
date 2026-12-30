import * as T from '/vendor/three.module.min.js'
import {Sculpt,group} from '/src/sculpt.js'
import {GRAVE,layer,random,clamp} from './engine.js'

const hex=(n)=>new T.Color(n)
const gold=0xeab15d,sand=0xe4ce96,light=0xffebbe,bronze=0x886145,deep=0x283450
const stone=0x747f96,ash=0x566582
const biomes={
 harbor:[0x457e74,0x98ca62,0x679e44,0x186658,0xfdb85a],
 ridge:[0x647ba4,0xc8d967,0x659c39,0x2b7352,0xff9562],
 rift:[0x755a81,0xe7c765,0xb77542,0x963d40,0xf77e42],
 bastion:[0x8382a0,0xb9d85c,0x69a641,0x25655b,0xfead63]
}
// UVs are in world space. Removing one column leaves the masonry on its
// neighbours in place. Back, side, bevel and underside all have separate faces.
function stonework(){
 const tile=document.createElement('canvas')
 tile.width=tile.height=512
 const c=tile.getContext('2d'),rng=random(1747)
 c.fillStyle='#5d5f74';c.fillRect(0,0,512,512)
 for(let j=0;j<12;j++){
   const w=512/(j%4===0?6:5),h=512/12,y=j*h
   for(let i=-1;i<=512/w;i++){
     const x=(i+j%2*.5)*w,lum=150+Math.floor(rng()*58),b=5+rng()*6
     const shade=n=>'rgb('+[n-7,n,n+12].join(',')+')'
     c.fillStyle=shade(lum-34);c.beginPath();c.roundRect(x+1,y+1,w-2,h-2,b);c.fill()
     c.fillStyle=shade(lum+24);c.beginPath();c.roundRect(x+2,y+1,w-4,h-7,b);c.fill()
     c.fillStyle=shade(lum);c.beginPath();c.roundRect(x+3,y+4,w-6,h-10,b);c.fill()
     c.fillStyle=shade(lum-7);c.beginPath();c.moveTo(x+b,y+h-9);c.lineTo(x+w*.57,y+h*.43);c.lineTo(x+w-5,y+h-9);c.fill()
     if(rng()>.32){
       c.strokeStyle=shade(lum-36);c.lineWidth=1.7;c.beginPath()
       c.moveTo(x+b*3,y+2);c.lineTo(x+b*4,y+h*.24);c.lineTo(x+b*3.73,y+h*.38);c.stroke()
     }
   }
 }
 for(let i=0;i<5800;i++){
   c.fillStyle=i%2?'#eeddc621':'#2a40511a'
   c.fillRect(rng()*512,rng()*512,1+rng()*5,1+rng()*2)
 }
 const tx=new T.CanvasTexture(tile)
 tx.colorSpace=T.SRGBColorSpace;tx.wrapS=tx.wrapT=T.RepeatWrapping;tx.anisotropy=2
 return tx
}
function strip(){
 const p=[],uv=[],rgb=[],idx=[]
 function row(x,points){
   for(const [y,z,c,u,v] of points){
     p.push(x,-y,z);uv.push(u/228,v/228)
     rgb.push(c.r,c.g,c.b)
   }
 }
 function join(n){
   const start=p.length/3-2*n
   for(let j=0;j<n-1;j++){
     const a=start+j,b=a+n
     idx.push(a,a+1,b,a+1,b+1,b)
   }
 }
 function bake(root,material){
   const g=new T.BufferGeometry()
   for(const [k,v,n] of [['position',p,3],['uv',uv,2],['color',rgb,3]])g.setAttribute(k,new T.Float32BufferAttribute(v,n))
   g.setIndex(idx);g.computeVertexNormals()
   const m=new T.Mesh(g,material);m.receiveShadow=true;m.castShadow=true;root.add(m)
 }
 return {row,join,bake}
}
function bloom(s,x,y,z,rng,c){
 const k=.6+rng()*.69
 for(let i=-1;i<=1;i++){
   const w=2.6*k,h=(3+rng()*9)*k
   s.tri(i===0?c[1]:c[2],[x-w,y,z],[x+w,y+1,z+.2],[x+i*h*.54,y+h,z+1])
 }
 if(rng()<.22)s.orb(rng()<.5?light:c[4],x,y+6*k,z,2,2,2,[],0)
}
function pendant(s,x,y,z,c,scale){
 const a=scale
 s.box(deep,x,y,z,23*a,23*a,6,[0,0,.785])
 s.box(bronze,x,y,z+3,20*a,20*a,5,[0,0,.785])
 s.box(gold,x,y,z+5.4,17*a,17*a,3,[0,0,.785])
 s.box(deep,x,y,z+7,13.4*a,13.4*a,3,[0,0,.785])
 s.orb(c,x,y,z+9,5*a,8.7*a,3.1,[],0)
 for(const dir of [-1,1]){
   s.beam(gold,[x+dir*14*a,y,z+3],[x+dir*39*a,y+5*a,z+2],2.1,.4,5)
   s.beam(bronze,[x+dir*14*a,y-2*a,z+2],[x+dir*27*a,y-2.4*a,z+2],2,.1,5)
 }
}
function beacon(s,x,y,z,shade,scale=1){
 const h=scale,b=14*h
 s.cyl(ash,x,y+4*h,z,b,b*1.5,10*h,7)
 s.cyl(sand,x,y+10*h,z,b*.87,b,4*h,7)
 s.cyl(stone,x,y+22*h,z,b*.69,b*.78,21*h,7)
 s.cyl(gold,x,y+31*h,z,b,b*.8,4*h,7)
 s.cyl(deep,x,y+35*h,z,b*1.1,b,6*h,7)
 s.cyl(light,x,y+39*h,z,b*1.2,b*1.2,3*h,7)
 for(const dx of [-9,9])s.cyl(gold,x+dx*h,y+47*h,z,1,h*4,18*h,6,[0,0,-dx*.033])
 s.orb(shade,x,y+52*h,z,7*h,15*h,7*h,[0,0,.1],0)
 s.orb(0xffffff,x-2*h,y+54*h,z+4*h,2*h,7*h,3*h,[],0)
}
function tree(s,x,y,z,v,rng,c){
 s.beam(0x684939,[x,y,z],[x-v*3,y+28*v,z],4*v,2*v)
 for(let i=0;i<7;i++){
   const d=i*2.41,r=(i<4?14:9)*v,m=x+Math.cos(d)*r,n=y+v*(27+Math.sin(d)*9+i*2)
   s.beam(0x61433c,[x-v*2,y+13*v,z],[m,n,z],1.9*v,1*v)
   s.orb(i<3?c[3]:i<5?c[2]:c[1],m,n,z+Math.sin(d)*8,15*v,(10+5*rng())*v,15*v,[0,d,0],1)
 }
}
function sections(slab){
 const a=[]
 for(let x=0;x<=1280;){
   if(slab.ground[x]===GRAVE){x++;continue}
   const start=x
   while(x<=1280&&slab.ground[x]!==GRAVE)x++
   a.push([start,x-1])
 }
 return a
}
export function materials(){
 const common={vertexColors:true,side:T.DoubleSide}
 return {wall:new T.MeshLambertMaterial({...common,map:stonework()}),rim:new T.MeshLambertMaterial(common)}
}
export function terrain3d(state,original,material){
 const root=new T.Group(),wall=strip(),rim=strip(),decor=new Sculpt(),colors=biomes[state.map]
 const turf=hex(colors[1]),bush=hex(colors[2]),moss=hex(colors[3])
 const base=hex(colors[0]).multiplyScalar(1.53),dark=hex(0x3b4467),soil=hex(0xa77a55),edge=hex(0xffdf91),burn=hex(0x64394b)
 const pal=[0x8f9aad,0x74859c,0x52637d]
 for(let k=0;k<3;k++){
   const slab=layer(state,k),old=layer(original,k),y=slab.ground,f=slab.floor
   for(const [lo,hi] of sections(slab)){
     if(hi===lo)continue
     let x=lo
     for(;;){
       const ragged=Math.abs(y[x]-old.ground[x])>4||Math.abs(y[x]-y[Math.min(hi,x+2)])>6
       const span=Math.min(1,(f[x]-y[x])/26),r=2.3*Math.sin(x/11+k)+2*Math.cos(x/24)
       const top=y[x],toe=f[x],z=35+r,deepZ=k?-49:-66
       const mid=top+span*14,lightness=.86+.08*Math.cos(x/47)+.06*Math.sin(.12*x)
       const col=base.clone().multiplyScalar(lightness*(ragged?.76:1))
       const below=col.clone().lerp(dark,.62)
       rim.row(x,[
         [top+2,deepZ,ragged?burn:moss,x,0],[top-1,-23,ragged?soil:turf,x,0],
         [top,12,ragged?soil:bush,x,0],[top+3*span,z-4,ragged?burn:turf,x,0],
         [top+5*span,z+1,ragged?burn:bush,x,0],[top+(10+Math.sin(x*.31)*1.6)*span,z+2,ragged?soil:moss,x,0],
         [mid,z,ragged?burn:soil,x,0],[mid+2*span,z-2,ragged?burn:edge,x,0]])
       wall.row(x,[
        [mid+1.8*span,z-2,col,x,-mid],[mid+4*span,z-1,col,x,-mid-3],
        [mid+(toe-mid)*.62,z-3+r,below,x,-(mid+(toe-mid)*.62)],
        [toe-2*span,z-11,dark,x,-toe+3],[toe,z-26,dark,x,-toe],
        [toe-1,deepZ,dark,x,0],[top+2,deepZ,col,x,top-toe]])
       if(x!==lo){rim.join(8);wall.join(7)}
       if(x===hi)break
       x=Math.min(hi,x+(hi-x>4&&Math.abs(y[x]-y[x+3])<6?3:1))
     }
     for(const x of [lo,hi]){
       const a=[x,-y[x],-49],b=[x,-y[x],33],c=[x,-f[x],24],d=[x,-f[x],-49]
       decor.tri(ash,a,b,c);decor.tri(ash,a,c,d)
     }
     // Decorations use fixed per-column randomness so shrubs do not jump when a crater opens.
     for(let x=Math.ceil((lo+5)/6)*6;x<hi-5;x+=6){
       const rng=random(x*1987+k*641+state.seed*5),v=-y[x],height=f[x]-y[x]
       if(Math.abs(v+old.ground[x])>3||Math.abs(y[x+5]+v)>7||height<12)continue
       if(rng()<.63)bloom(decor,x,v,27,rng,colors)
       if(rng()<.38)bloom(decor,x,v,-30,rng,colors)
       if(rng()<.24){
         const w=4+6*rng()
         decor.orb(colors[rng()<.6?2:3],x,v-7,36,w*1.25,w*.6,w*.58,[.19,x,.12],0)
       }
       if(x%36===0&&rng()<.67){
         const extent=Math.min(height-12,8+36*rng())
         for(let i=0;i<extent;i+=5)decor.orb(i%3?colors[3]:colors[2],x+Math.sin(i*.3)*4,v-9-i,39,5-i/14,5.8-i/15,3,[0,0,Math.sin(i)*.5],0)
       }
       if(x%30===0&&height>=33&&Math.abs(f[x]-old.floor[x])<2){
         const m=5+7*rng()
         decor.orb(pal[x%7%3],x,-f[x]+m*.92,5,m,m*1.25,m,[0,x,0],0)
         if(rng()<.56)decor.orb(0x3daed5,x+7,-f[x]+3,10,3,9,4,[0,.4,-.19],0)
       }
     }
     if(hi-lo>77){
       const mid=Math.round((lo+hi)*.5),rng=random(mid+state.seed)
       if(f[mid]-y[mid]>45&&Math.abs(y[mid]-old.ground[mid])<4)pendant(decor,mid,-y[mid]-Math.min(46,(f[mid]-y[mid])*.53),36,mid<=640?0x56f1fa:0xff8065,Math.min(1,(f[mid]-y[mid])/83))
       if(hi-lo>170){
         for(const x of [lo+30,hi-34]){
           if(Math.abs(y[x]-old.ground[x])>4||Math.abs(y[x+6]-y[x-6])>11)continue
           if(k===0&&(x<110||x>1170)||k>0&&x<640&&x<230||k>0&&x>1050)beacon(decor,x,-y[x],-38,x<=640?0x60dcff:0xff654f,.83)
           else if(k===0||state.map!=='bastion')tree(decor,x,-y[x],-43,k?.54:.81,rng,colors)
         }
       }
     }
   }
 }
 wall.bake(root,material.wall);rim.bake(root,material.rim)
 decor.bake(root,'matte',false)
 return root
}
