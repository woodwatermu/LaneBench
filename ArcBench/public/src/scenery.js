import {layer,random,clamp,GRAVE} from './engine.js'
export const TAU=Math.PI*2
export function line(c,x,y,a,b,color,width){
 c.lineWidth=width;c.strokeStyle=color;c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.stroke()
}
export function dot(c,x,y,r,fill,ry=r,angle=0){
 c.fillStyle=fill;c.beginPath();c.ellipse(x,y,Math.max(0,r),Math.max(0,ry),angle,0,TAU);c.fill()
}
export function shape(c,vertices,fill,stroke,width=1.5){
 c.beginPath()
 for(let i=0;i<vertices.length;i+=2)c.lineTo(vertices[i],vertices[i+1])
 c.closePath();c.fillStyle=fill;c.fill()
 if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke()}
}
export function glow(c,x,y,r,color,alpha=1){
 if(r<.001)return
 const g=c.createRadialGradient(x,y,0,x,y,r)
 g.addColorStop(0,'#fffde5');g.addColorStop(.3,color);g.addColorStop(1,color+'00')
 const a=c.globalAlpha;c.globalAlpha*=alpha;c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);c.globalAlpha=a
}
export function artReady(){
 return Promise.all(['aether','cliff','windmill','foxpilot','pandapilot','arsenal'].map(async key=>{
   const img=new Image();img.src=new URL('../art/'+key+'.webp',import.meta.url).href
   await img.decode();return [key,img]
 })).then(Object.fromEntries)
}
function patch(c,x,y,size,rng){
 const cols=['#427a42','#5a912b','#92be2d','#bdda47','#faa344']
 c.save();c.translate(x,y);c.scale(size,size)
 dot(c,0,-4,23,'#417840',6)
 for(let i=0;i<17;i++){
   const k=rng()*2-1,dx=k*19,dy=-(1-Math.abs(k))*(5+rng()*14)-2
   dot(c,dx,dy,6+rng()*4,cols[1+(i%3)],3+rng()*4,k*1.13)
 }
 for(let i=0;i<6;i++){
  const dx=rng()*32-16,dy=rng()*-13-5
  if(i%2)dot(c,dx,dy,2.7,'#f57e4c')
  else dot(c,dx,dy,2.9,'#fff5be')
  dot(c,dx+.5,dy-.4,1,'#ffbc36')
 }
 c.restore()
}
function sprig(c,x,y,rng){
 const l=8+rng()*28
 c.lineWidth=1.2;c.strokeStyle='#255441';c.beginPath();c.moveTo(x,y)
 for(let i=0;i<l;i+=3)c.lineTo(x+Math.sin(i*.2)*2,y+i)
 c.stroke()
 for(let j=4;j<l;j+=5){
  const d=(j%2?1:-1)
  dot(c,x+Math.sin(j*.2)*2+d*2.8,y+j,2.8,'#48862f',6.4,-d*.69)
 }
}
function island(c,s,start,end,art,rng,original,tier=0){
 const {ground:g,floor:h}=s
 c.save()
 c.beginPath()
 for(let x=start;x<=end;x++)c.lineTo(x,g[x])
 for(let x=end;x>=start;x--)c.lineTo(x,h[x])
 c.closePath()
 c.fillStyle='#915042';c.fill();c.strokeStyle='#613735';c.lineWidth=4;c.stroke();c.clip()
 const iw=760
 for(let ix=0;ix<1280;ix+=iw){
  c.save();if(ix){c.translate(ix*2+iw,0);c.scale(-1,1)}
  c.drawImage(art.cliff,ix,168,iw,523);c.restore()
 }
 if(s.map==='bastion'){
   const ink='#282b51',stones=['#644d6a','#715977','#876c88','#665a79','#73698d']
   const strong=k=>Math.abs(Math.min(k,1280-k)-335)<71
   for(let j=0;j<19;j++){
     const y=183+j*22
     for(let i=-1;i<31;i++){
       const x=44*i+(j%2?22:0)
       if(x<start-43||x>end||(!tier&&!strong(x+20)))continue
       const p=(j*13+(i+1)*7)%5
       c.globalAlpha=.76
       c.fillStyle=ink;c.fillRect(x,y,44,22)
       c.fillStyle=stones[p];c.beginPath();c.roundRect(x+1,y+1,41,19,3);c.fill()
       line(c,x+5,y+3,x+38,y+3,'#c1acbe89',2.5)
       if(p===2)line(c,x+8,y+13,x+20,y+13,'#483b62b8',3.2)
     }
   }
   c.globalAlpha=1
   if(!tier)for(const x of [336,944]){
     shape(c,[x-20,282,x+20,282,x+20,357,x,377,x-20,357],x<640?'#2585b0':'#ae4753','#553050',4)
     shape(c,[x,308,x+11,325,x,345,x-11,325],'#fecc5c','#ffe196',3)
     line(c,x-25,282,x+25,282,'#ffce72',6)
   }
 }
 if(tier){
   c.fillStyle=tier===2?'#65245c68':'#31536546'
   c.fillRect(start,120,end-start+1,500)
 }
 c.lineJoin='round'
 function rim(y,lineWidth,color,lower=false){
  c.beginPath();for(let x=start;x<=end;x++)c.lineTo(x,(lower?h:g)[x]+y)
  c.lineWidth=lineWidth;c.strokeStyle=color;c.stroke()
 }
 rim(0,44,'#36204253',true);rim(0,14,'#38203b65',true)
 rim(1,54,'#4d253471');rim(1,41,tier===2?'#9d526e88':'#a9603888');rim(.5,20,tier===2?'#ffba62':'#f8964f')
 for(let x=start+2;x<end;x+=5+Math.round(rng()*10)){
   if(g[x]-original[x]>4)continue
   const h=3+rng()*13,w=5+rng()*8
   dot(c,x,g[x]+10,w+1,'#532f32a6',h+5)
   dot(c,x,g[x]+10,w,'#6f8625',h+2)
   dot(c,x,g[x]+8,w,'#9bbd31',h)
 }
 c.restore()
 const plains=tier===2?['#3e574c','#138777','#4dca90','#dbff98']:s.map==='rift'?['#4f6e29','#8ead21','#c5d637','#ffec78']:['#485f26','#77a522','#b3d834','#e3f766']
 for(let x=start;x<=end;x++){
   if(g[x]-original[x]>4){
     if(x%3===0)dot(c,x,g[x]+1,2.45,'#793b39',2)
     continue
   }
   if(x%2===0){
     const y=g[x],r=3+rng()*2.6
     dot(c,x,y+5,r,plains[0],7);dot(c,x,y+3,r,plains[1],6);dot(c,x,y+1,r,plains[2],4)
     dot(c,x,y-1.8,r,plains[3],1.4)
     if(rng()<.3)shape(c,[x-2,y+1,x+1,y-3-rng()*9,x+2.8,y+2],plains[Math.floor(rng()*3)+1])
   }
   if(rng()<.022&&x-start>8&&end-x>8)sprig(c,x,g[x]+8,rng)
 }
 for(let x=start+14;x<end-15;x+=Math.round(30+rng()*55)){
   if(g[x]-original[x]<5&&rng()<.62)patch(c,x,g[x]-1,.45+rng()*.55,rng)
 }
 for(let i=0;i<Math.floor((end-start)/41);i++){
   const x=Math.round(start+rng()*(end-start)),y=h[x],r=rng()*10+4
   if(tier&&i%3===0){
    shape(c,[x-r,y-9,x+r*.9,y-11,x+r*.5,y+1.5,x-r*.26,y+7+rng()*11],'#52abc8','#473a56',1.5)
    shape(c,[x-r*.8,y-8,x+r*.7,y-9,x-r*.26,y+5],'#b8f5fe')
   }else shape(c,[x-r,y-6,x+r*.8,y-9,x+r*.5,y+1.5,x-r*.43,y+5+rng()*9],'#78413e','#572f37',1)
 }
}
export function terrain(s,art,original){
 const canvas=document.createElement('canvas'),scale=1.5
 canvas.width=1280*scale;canvas.height=708*scale
 const c=canvas.getContext('2d')
 c.scale(scale,scale);c.lineJoin='round';c.lineCap='round'
 for(let k=0;k<=(s.decks?.length??0);k++){
  let start=-1
  const v=layer(s,k)
  for(let i=0;i<=1281;i++){
   if(i<=1280&&v.ground[i]!==GRAVE){if(start===-1)start=i}
   else if(start!==-1){
    if(i-start>0)island(c,{map:s.map,ground:v.ground,floor:v.floor},start,i-1,art,random(s.seed+start+97*k),layer(original,k).ground,k)
    start=-1
   }
  }
 }
 return canvas
}
export function sky(c,art,w,h,t,s){
 const img=art.aether
 const ratio=img.naturalWidth/img.naturalHeight
 const iw=Math.max(w,h*ratio)*1.018,ih=iw/ratio
 c.drawImage(img,(w-iw)*.53+Math.sin(.11*t)*w*.006,(h-ih)*.53,iw,ih)
 if(s.map==='rift'){c.fillStyle='#ffc56929';c.fillRect(0,0,w,h)}
 if(s.map==='bastion'){
   const sunset=c.createLinearGradient(0,0,0,h)
   sunset.addColorStop(0,'#332064ad');sunset.addColorStop(.63,'#fd926746');sunset.addColorStop(1,'#52285063')
   c.fillStyle=sunset;c.fillRect(0,0,w,h)
   glow(c,w*.74,h*.29,w*.112,'#ffcb80',.73)
   dot(c,w*.74,h*.29,w*.02,'#fff7c7')
 }
 if(s.map==='ridge'){c.fillStyle='#376bdc18';c.fillRect(0,0,w,h)}
 const a=w/1400
 c.save();c.lineCap='round'
 for(let i=0;i<8;i++){
   const x=((i*281+t*11)%(w+180))-90,y=h*(.23+(i*5%11)/49)+Math.sin(i+t)*3
   const m=a*(i%3+2)
   c.strokeStyle='#38557593';c.lineWidth=a*1.3;c.beginPath()
   const alt=m*(.6+.54*Math.sin(t*4.1+i*3))
   c.moveTo(x-m*1.8,y-alt);c.quadraticCurveTo(x-m*.55,y-alt,x,y+1)
   c.quadraticCurveTo(x+m*.58,y-alt,x+m*1.8,y-alt);c.stroke()
 }
 for(let i=0;i<33;i++){
   const ux=((i*.647339+t*(.006+.005*s.wind)*(1+(i%3)*.15))%1+1)%1
   const x=ux*w,y=h*(.16+i%13*.052)+Math.sin(t+i)*5
   c.globalAlpha=.36+.15*Math.sin(t*2+i)
   if(i%3)dot(c,x,y,(2.2+i%4)*a,'#ffffce',a*1.6,t*2+i)
   else line(c,x,y,x+s.wind*7,y,'#fff9db',a*1.35)
 }
 c.restore()
}
export function scenery(c,art,s,t){
 let x=640,w=s.map==='ridge'?106:s.map==='rift'?115:132
 if(s.map==='bastion'){
   c.save()
   for(let j=0;j<15;j++){
    const x=12+j*89,y=392+53*Math.sin(j*7.8)+34*Math.cos(j*1.37),rad=24+j%3*5
    c.globalAlpha=.3
    c.fillStyle='#524776';c.fillRect(x-rad,y,rad*2,940-y)
    c.fillRect(x-rad-4,y-15,rad*2+8,18)
    shape(c,[x-rad-12,y-11,x,y-71,x+rad+12,y-11],'#574273')
    for(let k=0;k<4;k++)for(let n=-1;n<2;n++){
      c.fillStyle=(k+n+j)%3?'#332f57':'#ffdb87';c.fillRect(x+n*14-3,y+10+k*36,6,13)
    }
   }
   c.restore()
 }else if(s.version===2){
   c.save()
   c.globalAlpha=s.map==='ridge'?.7:.4
   const spots=s.map==='ridge'?[[585,400,148],[711,391,91]]:s.map==='harbor'?[[460,485,108],[828,462,82]]:[[334,475,94],[1004,536,145]]
   for(const [px,py,ww] of spots){
    const hh=ww*art.windmill.naturalHeight/art.windmill.naturalWidth
    c.drawImage(art.windmill,px-ww*.5,py-hh,ww,hh)
   }
   c.restore()
 }else if(s.ground[x]<565&&s.ground[x]>170&&s.floor[x]-s.ground[x]>65){
   c.save();c.globalAlpha=.92
   const h=w*art.windmill.naturalHeight/art.windmill.naturalWidth
   c.drawImage(art.windmill,x-w*.5,s.ground[x]-h+5,w,h)
   c.restore()
 }
 for(const [x,d] of [[74,1],[1206,-1]]){
  const y=s.ground[x]
  if(y>=GRAVE||['blue','red'].some(k=>Math.abs(s[k].x-x)<64&&s[k].deck===0))continue
  c.save();c.lineCap='round'
  line(c,x,y+3,x,y-79,'#57384a',4);line(c,x-1,y-4,x-1,y-75,'#f5bc62',2);dot(c,x,y-79,4.5,'#fcca57')
  c.translate(x,y-74);c.scale(d,1)
  const dz=3.9*Math.sin(t*4+x)
  shape(c,[0,0,19,-1,43,dz,34,10+dz,43,22+dz,20,21,0,23],d===1?'#218dee':'#f7593e','#543e47',1.6)
  shape(c,[6,11,15,4,24,10+dz*.4,15,17],'#fff0ac')
  c.restore()
 }
}
