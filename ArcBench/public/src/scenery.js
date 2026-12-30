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
 return Promise.all(['foxpilot','pandapilot'].map(async key=>{
   const img=new Image();img.src=new URL('../art/'+key+'.webp?v=2',import.meta.url).href
   await img.decode();return [key,img]
 })).then(Object.fromEntries)
}

// Sky, turf, cliff. The colours vary with the original four maps, while the
// same profile and palette are used for 3D, old tapes and Canvas fallback.
export const biomes={
 bastion:{sky:['#1cb7fb','#86e5ff'],turf:['#c7f312','#9cdb08','#669a02'],rock:['#ff7673','#ef434e','#c02d40','#8d203b']},
 harbor:{sky:['#14c1f5','#b9f3ff'],turf:['#d3f825','#93d60d','#53a31b'],rock:['#ff965d','#ed5343','#c43241','#972744']},
 ridge:{sky:['#42a8ff','#b8edff'],turf:['#f4f336','#bcdc13','#69a408'],rock:['#ff8864','#f85954','#c43653','#9b2851']},
 rift:{sky:['#8273ed','#ffbdba'],turf:['#ffd449','#ff922b','#cc4227'],rock:['#fc7181','#d94263','#a22854','#77204b']}
}
export function sections(slab){
 const a=[]
 for(let x=0;x<=1280;){
   if(slab.ground[x]===GRAVE){x++;continue}
   const start=x
   while(x<=1280&&slab.ground[x]!==GRAVE)x++
   a.push([start,x-1])
 }
 return a
}
function cloud(c,x,y,size,far,aspect){
 c.save();c.translate(x,y);c.scale(size,size*aspect)
 c.beginPath()
 c.moveTo(-112,1)
 c.bezierCurveTo(-137,-18,-113,-40,-88,-37)
 c.bezierCurveTo(-83,-64,-45,-77,-25,-57)
 c.bezierCurveTo(5,-111,87,-95,85,-36)
 c.bezierCurveTo(122,-40,135,-4,105,1)
 c.bezierCurveTo(50,6,-73,6,-112,1);c.closePath()
 c.fillStyle=far?'#d2e9ff':'#fffbf1';c.fill();c.clip()
 c.fillStyle=far?'#abcdf9':'#ffe7d9'
 c.beginPath();c.moveTo(-123,0);c.lineTo(-26,-9)
 c.bezierCurveTo(-14,-37,3,-27,8,-32)
 c.bezierCurveTo(25,-62,80,-66,85,-35)
 c.bezierCurveTo(111,-43,126,-14,143,0)
 c.lineTo(135,31);c.lineTo(-127,35);c.fill()
 c.restore()
}

function mesa(c,x,y,w,near){
 const fog=c.createLinearGradient(0,y,0,692)
 fog.addColorStop(0,near?'#b883c3':'#b6abed')
 fog.addColorStop(.51,near?'#9785db':'#91b1ee')
 fog.addColorStop(1,'#8abcfc')
 c.save();c.translate(x,0)
 c.beginPath()
 c.moveTo(-w*.43,y);c.lineTo(w*.43,y)
 c.quadraticCurveTo(w*.51,y+4,w*.552,y+.42*w)
 c.lineTo(w*.622,y+w*.724);c.lineTo(w*1.026,y+w*.868);c.lineTo(w*1.799,747)
 c.lineTo(-1.631*w,747);c.lineTo(-.811*w,y+.559*w)
 c.lineTo(-.61*w,y+.483*w);c.lineTo(-.526*w,y+.078*w)
 c.closePath();c.fillStyle=fog;c.fill();c.clip()
 shape(c,[0,y,-w*.115,y+w*.771,-w*.634,755,-2*w,755,-2*w,y],'#ffffff1c')
 dot(c,0,y+.021*w,w*.468,near?'#cf97d2':'#cfc2fa',w*.071)
 c.restore()
}

export function sky(c,art,w,h,t,state){
 const {sky}=biomes[state.map]
 const grad=c.createLinearGradient(0,0,0,h)
 grad.addColorStop(0,sky[0]);grad.addColorStop(.747,sky[1]);grad.addColorStop(1,'#def7ff')
 c.fillStyle=grad;c.fillRect(0,0,w,h)
 c.save();c.scale(w/1280,h/640)
 const speed=12*Math.sin(t*.104),aspect=clamp(w/(2*h),.312,1.25)
 for(const [x,y,r] of [[-5,199,.657],[344,123,.948],[817,154,.738],[1189,196,.973]]){
   cloud(c,x+speed*r,y,r,false,aspect)
 }
 const rng=random(state.seed*3+19)
 for(let i=0;i<8;i++)mesa(c,-47+201*i,296+rng()*154,97+rng()*53,false)
 for(const [x,y,r] of [[15,277,144],[402,477,108],[889,478,116],[1288,314,146]])mesa(c,x,y,r,true)
 for(let i=0;i<9;i++)cloud(c,i*179-87+speed,658+39*aspect-31*rng(),1.55+rng()*.521,true,aspect)
 c.restore()
}
export function terrain(s,art,original){
 const canvas=document.createElement('canvas'),scale=2
 canvas.width=1280*scale;canvas.height=708*scale
 const c=canvas.getContext('2d')
 const {rock,turf}=biomes[s.map]
 c.scale(scale,scale);c.lineJoin='round';c.lineCap='round'
 for(let k=0;k<=(s.decks?.length??0);k++){
   const slab=layer(s,k),prior=layer(original,k),g=slab.ground
   for(const [lo,hi] of sections(slab)){
     c.save();c.beginPath()
     for(let x=lo;x<=hi;x++)c.lineTo(x,g[x])
     for(let x=hi;x>=lo;x--)c.lineTo(x,slab.floor[x])
     c.closePath();c.fillStyle=rock[3];c.fill();c.clip()
     for(let x=lo;x<=hi;x++){
       const shade=Math.min((x+11*k)%82,82-(x+11*k)%82)<3
       const h=slab.floor[x]-g[x]
       c.fillStyle=shade?rock[3]:rock[2];c.fillRect(x,g[x],1,h*.852)
       c.fillStyle=shade?rock[2]:rock[1];c.fillRect(x,g[x],1,h*.586)
       c.fillStyle=rock[0];c.fillRect(x,g[x],1,Math.min(h*.41,27))
       const rim=Math.min(h/36,1)*(15+6*Math.sin(x*.092)**2)
       for(let j=2;j>=0;j--){
         c.fillStyle=Math.abs(g[x]-prior.ground[x])>4?rock[j]:turf[j]
         c.fillRect(x,g[x],1,rim*[.4,.816,1][j])
       }
     }
     c.restore()
   }
 }
 return canvas
}
