import {cacheAt,clamp,coverAt,destinationError,GRAVE,levelNames,surface,thickness} from './islands.js'
import {line,shape,glow,dot,TAU} from './scenery.js'
import {smooth,mix} from './timeline.js'

export function landingInfo(s,p){
 if(!p)return '点击发光平台选择落点'
 if(p.error)return p.error
 const opponent=s[s.side==='blue'?'red':'blue']
 const item=cacheAt(s,p.deck,p.x)
 const danger=p.deck>0&&s.ground[p.x]===GRAVE
 const heal=Math.min(90,1000-s[s.side].hp)
 const place=item?'补给 '+(heal?'+'+heal+' 生命 / ':'')+(s.version===3?'+15 AP':'+18 能量'):coverAt(s,p.deck,p.x)?'上方有掩体':'距敌 '+Math.abs(p.x-opponent.x)
 return levelNames[p.deck]+' · '+place+' · '+(danger?'下方悬空':'岩厚 '+thickness(s,p.deck,p.x))
}

export function supplies(c,s,t,ignore){
 for(const p of s.caches??[]){
   if(p.used||p.id===ignore)continue
   const {x,y}=p
   c.save()
   c.translate(x,y)
   dot(c,0,-2,16,'#133d4585',4)
   c.translate(0,-25+3*Math.cos(t*3.6+x))
   glow(c,0,0,40,'#9bffd4',.56)
   c.lineWidth=3;c.strokeStyle='#143856'
   c.fillStyle='#1f9186'
   c.beginPath();c.roundRect(-16,-13,32,27,6);c.fill();c.stroke()
   c.fillStyle='#5bedb3';c.beginPath();c.roundRect(-14,-12,28,21,5);c.fill()
   line(c,-14,-6,14,-6,'#c7ffe4',2.8)
   dot(c,0,-1,10,'#058671')
   line(c,-5,-1,5,-1,'#fff',4);line(c,0,-6,0,4,'#fff',4)
   shape(c,[0,-30,5,-23,0,-17,-5,-23],'#ffe570','#9a5223',1.5)
   c.restore()
 }
}

// Cache only the spans for the current state. The pulse and the cursor change every frame.
const spans=new WeakMap()
function landingSpans(s){
 if(spans.has(s))return spans.get(s)
 const path=new Path2D()
 for(let deck=0;deck<3;deck++){
   let drawing=false,lastY=0
   for(let x=46;x<=1234;x++){
     if(destinationError(s,{x,deck})){drawing=false;continue}
     const y=surface(s,deck,x)-2
     if(!drawing||Math.abs(y-lastY)>24)path.moveTo(x,y)
     else path.lineTo(x,y)
     drawing=true;lastY=y
   }
 }
 spans.set(s,path)
 return path
}

function ring(c,x,y,size,light,phase){
 c.save();c.translate(x,y);c.scale(size,size*.32)
 c.beginPath();c.arc(0,0,45,0,TAU);c.lineWidth=11;c.strokeStyle='#10385690';c.stroke()
 c.lineWidth=6;c.strokeStyle=light;c.stroke()
 c.lineWidth=4;c.strokeStyle='white'
 for(let i=0;i<3;i++){c.beginPath();c.arc(0,0,56,i*TAU/3+phase,i*TAU/3+phase+1.32);c.stroke()}
 c.restore()
}

export function selectLand(c,s,p,t){
 c.save()
 c.fillStyle='#001d45a0';c.fillRect(-3000,-2000,8000,6000)
 const path=landingSpans(s)
 c.shadowColor='#11eae1';c.shadowBlur=13
 c.strokeStyle='#36ffdb';c.lineWidth=9+1.5*Math.sin(t*5);c.stroke(path)
 c.shadowBlur=0;c.lineWidth=3.2;c.strokeStyle='#eafffb';c.stroke(path)
 c.restore()
 if(!p)return
 const {x,y}=p
 if(p.error){
  line(c,x-14,y-40,x+14,y-12,'#ff6955',7);line(c,x+14,y-40,x-14,y-12,'#ff6955',7);return
 }
 const me=s[s.side]
 c.save()
 c.beginPath();c.moveTo(me.x,me.y-35)
 c.quadraticCurveTo((me.x+x)*.5,Math.min(y,me.y)-136,x,y-20)
 c.strokeStyle='#0b295fa1';c.lineWidth=5;c.stroke()
 c.strokeStyle='#ffea8f';c.lineWidth=3
 c.setLineDash([8,11]);c.lineDashOffset=-t*52;c.stroke()
 c.restore()
 glow(c,x,y-37,78,'#1bfdd8',.5)
 ring(c,x,y-3,1.1,'#ffe067',t*3.5)
 const yy=y-103+Math.sin(t*4)*4
 shape(c,[x-18,yy-9,x,yy-2,x+18,yy-9,x,yy+11],'#ffbe32','white',3)
 for(const d of [-1,1])shape(c,[x+16*d,yy-4,x+32*d,yy-10,x+20*d,yy+1],'#ffe576','white',1.5)
}

export function warp(c,p,q,age,forward){
 if(age<0||age>1.12)return
 const hue=forward?'#44eaff':'#ffe371'
 const alpha=Math.min(smooth(age/.12),1-smooth((age-.78)/.34))
 c.save()
 c.globalAlpha=alpha
 const t=smooth((age-.18)/.56),dy=57+Math.abs(p.x-q.x)*.047
 const point=u=>[mix(p.x,q.x,u),mix(p.y,q.y,u)-40-4*u*(1-u)*dy]
 if(age>.17&&age<.89){
  for(let i=18;i>=0;i--){
   const u=clamp(t-i*.021,0,1)
   const [x,y]=point(u)
   c.globalAlpha=alpha*(1-i/19)*Math.min(1,(.89-age)*8)
   dot(c,x,y,4+10*(1-i/19),hue)
   if(i%2===0)dot(c,x,y+Math.cos(i*7+age*16)*17,3.2,'#fff')
  }
  const [x,y]=point(t);glow(c,x,y,42,hue);dot(c,x,y,8,'white')
 }
 for(let j=0;j<2;j++){
  const {x,y}=j?q:p
  const u=j?(age-.45)/.67:age/.54
  if(u<=0||u>=1)continue
  const pulse=Math.sin(Math.PI*u)
  c.globalAlpha=Math.min(1,pulse*2)
  ring(c,x,y-3,.52+.67*pulse,hue,u*7)
  const h=j?1-u:u
  ring(c,x,y-96*h,.85*pulse+.1,'#fff',-u*5)
  glow(c,x,y-45,78,hue,pulse*.86)
  for(let i=0;i<12;i++){
    const dx=Math.sin(i*44+x)*49,yy=y-14-((h*110+i*11)%112)
    line(c,x+dx,yy,x+dx,yy+14*pulse,i%2?'#f9ffff':hue,2.4)
  }
 }
 c.restore()
}
