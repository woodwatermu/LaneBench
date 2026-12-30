import {GRAVE,GUNS,sign,clamp,random,evaluate,costReason,other,origin,face} from './engine.js'
import {terrain,sky,scenery,glow,dot,line,shape,artReady,TAU} from './scenery.js'
import {smooth,mix,easeOut,point} from './timeline.js'

import {supplies,selectLand,warp} from './flight.js'
import {cacheAt} from './islands.js'

const team=side=>side==='blue'?'#3abfff':'#ff5846'
const DEG=Math.PI/180
function outlined(c,text,x,y,size,color='#fff',stroke='#162944',width=4){
 c.save()
 c.font='1000 '+size+'px "Arial Black","PingFang SC",sans-serif';c.textAlign='center';c.textBaseline='middle'
 c.lineWidth=width;c.lineJoin='round';c.strokeStyle=stroke;c.strokeText(text,x,y);c.fillStyle=color;c.fillText(text,x,y)
 c.restore()
}
function bubble(c,x,y,t){
 const g=c.createRadialGradient(x,y-3,18,x,y-4,62)
 g.addColorStop(0,'#90eeff0a');g.addColorStop(.82,'#5eefff33');g.addColorStop(1,'#94f9ffaa')
 c.save();c.translate(x,y-4)
 c.beginPath();c.arc(0,0,60,0,TAU);c.strokeStyle='#32adfb';c.lineWidth=3.2;c.stroke()
 c.translate(-x,-y+4);dot(c,x,y-4,60,g)
 c.translate(x,y-4);c.rotate(.17*Math.sin(t*2))
 c.strokeStyle='#d1fcff';c.lineWidth=3
 for(let i=0;i<5;i++){c.beginPath();c.arc(0,0,57,i*1.256,i*1.256+.85);c.stroke()}
 c.rotate(t*.7)
 c.strokeStyle='#aeecffb8';c.lineWidth=1.8
 for(let i=0;i<7;i++){
  c.rotate(TAU/7);c.beginPath()
  for(let n=0;n<7;n++)c.lineTo(Math.sin(n*TAU/6)*9,43+Math.cos(n*TAU/6)*9)
  c.stroke()
 }
 c.restore()
}
function cannon(c,side,angle,recoil,power,lit){
 c.save()
 const d=sign(side)
 c.translate(22*d,-23);c.scale(d,1);c.rotate(-angle*DEG)
 const ink='#482d36'
 const barrel=c.createLinearGradient(0,-10,0,11)
 ;['#ffd464','#fff3af','#e59537','#955025','#ffc97a'].forEach((v,i)=>barrel.addColorStop(i/4,v))
 const away=12*recoil
 c.translate(-away,0)
 shape(c,[-5,-9,43,-8,43,8,-5,9],barrel,ink,2)
 shape(c,[10,-10,23,-9,23,9,10,10],side==='blue'?'#2881d9':'#e94927',ink,1.8)
 line(c,12,-6,21,-6,'#fff7bb',2.8)
 shape(c,[33,-10,45,-12,47,11,33,9],barrel,ink,2.1)
 dot(c,45,0,4.4,ink,10);dot(c,45,-1,2.1,'#172739',7)
 if(lit>0)glow(c,47,0,4+9*lit+power*.13,'#ffba28',lit)
 c.translate(away,0)
 dot(c,0,0,11,ink);dot(c,0,0,9,barrel);dot(c,0,0,4,ink)
 c.restore()
}
function pilot(c,art,side,props,t,world){
 if(world)world.riders[side].update(props,t)
 const {x,y,angle,selected,hover,recoil,jump,hurt,burn,guard,power,lit,drop,shake,alpha=1}=props
 if(y>690)return
 const d=sign(side),a=side==='blue'?art.foxpilot:art.pandapilot
 const bob=1.65*Math.sin(t*3+2*d)
 c.save();c.globalAlpha*=alpha
 if(!drop&&!world){
   dot(c,x,y+2,43-jump*13,'#382b3680',7)
   dot(c,x,y,33-jump*6,'#382b3652',5)
 }
 c.translate(x-(props.facing||d)*5*recoil+shake,y-jump*46)
 if(props.facing&&props.facing!==d)c.scale(-1,1)
 c.rotate(-recoil*d*.074+hurt*d*.168+drop*d*1.9)
 if(burn){
   for(let i=0;i<4;i++){
    const x=14*i-22
    glow(c,x,-17,11+i%2*8,'#ff9c2d')
    dot(c,x,-24-Math.sin(i+t*5)*10,9,'#54456466',14)
   }
 }
 if(guard)bubble(c,0,-41,t)
 if(jump>.001){
   for(let i=0;i<3;i++){
     const h=jump*(19+7*Math.sin(t*47+i))
     shape(c,[i*16-23,-7,i*16-17,h+6,i*16-9,-7],'#ffa928')
     shape(c,[i*16-20,-7,i*16-17,h*.7,i*16-12,-7],'#fff7ae')
   }
 }
 const h=92+bob-recoil*6-hurt*4
 if(!world){
   c.drawImage(a,-46,1-h,92,h)
   cannon(c,side,angle,recoil,power,lit)
 }
 if(hurt>0){c.save();c.globalCompositeOperation='lighter';glow(c,0,-46,52,'#ffac50',hurt*.76);c.restore()}
 if(selected&&hover&&!drop){
   c.save();c.translate(0,-112+Math.sin(t*4.2)*4)
   shape(c,[-14,-8,0,-3,14,-8,0,9],team(side),'#fff',3)
   c.restore()
 }
 c.restore()
}
function missile(c,p,age,gun,index){
 if(age<0||age>p.time)return
 const [x,y]=point(p.path,age)
 const [ax,ay]=point(p.path,Math.max(age-.036,0))
 const dir=Math.atan2(y-ay,x-ax),hue=GUNS[gun].color
 c.save()
 for(let i=1;i<=27;i++){
   const d=i/27,when=age-d*.56
   if(when<0)break
   const [a,b]=point(p.path,when)
   const r=(1-d)*5+1.3
   c.globalAlpha=(1-d)*.77
   dot(c,a,b+Math.sin(i*.78+index)*d*8,r,i>9?'#fffaf8':hue)
   if(i%3===0)dot(c,a+3,b+Math.cos(i+age*9)*d*13,2,'#ffda55')
 }
 c.globalAlpha=1
 c.translate(x,y);c.rotate(dir)
 if(gun==='split')c.scale(.77,.77)
 if(gun==='nova')c.scale(1.34,1.34)
 glow(c,0,0,26,hue,.86)
 shape(c,[-8,-5,-37-Math.sin(age*53)*8,0,-8,6],'#ff6c32')
 shape(c,[-8,-4,-29,0,-8,4],'#fff599')
 shape(c,[-9,-6,5,-6,14,0,5,6,-9,6],hue,'#2c253d',2.2)
 line(c,-6,0,5,0,'#fff5d9',3)
 if(gun==='drill')shape(c,[3,-8,21,0,3,8],'#cad7ef','#243858',1.8)
 c.restore()
}
function flare(c,x,y,size,direction,age,seed){
 const p=age/.21
 if(p<0||p>=1)return
 c.save();c.translate(x,y);c.rotate(direction)
 const r=size*(1-p*.45)
 c.globalAlpha=1-p*p
 shape(c,[0,0,16,-.67*r,14,-.22*r,.92*r,-.56*r,.59*r,-.13*r,1.41*r,.02*r,.57*r,.16*r,.78*r,.51*r,16,r*.3,19,r*.68],'#ff8d1c','#922d36',1.8)
 glow(c,15,0,r*.81,'#ffe62a')
 shape(c,[0,0,.24*r,-r*.23,.78*r,0,.23*r,r*.25],'#fff8b3')
 const rng=random(seed)
 for(let i=0;i<12;i++){
   const a=rng()*2.8-1.4,d=(p+.2)*r*(.62+rng()*.92)
   line(c,d*Math.cos(a),d*Math.sin(a),d*1.23*Math.cos(a),d*1.23*Math.sin(a),'#fff6cf',1+rng()*2.4)
 }
 c.restore()
}
function explosion(c,p,age,gun,seed){
 if(age<0||age>1.24||p.kind==='miss')return
 const q=age/1.24,size=GUNS[gun].r*.9*(gun==='split'?.76:1)
 const hue=GUNS[gun].color
 const rng=random(seed)
 c.save();c.translate(p.x,p.y)
 const b=1-Math.exp(-age*14.7)
 if(q<.58){
   const r=size*(.31+b)
   c.save();c.globalAlpha=(1-q/.58)**1.9
   c.strokeStyle='#fffbe2';c.lineWidth=7*(1-q/.58);c.beginPath();c.arc(0,0,r,0,TAU);c.stroke()
   c.strokeStyle=hue;c.lineWidth=11*(1-q/.58);c.beginPath();c.arc(0,0,r*.89,0,TAU);c.stroke()
   c.restore()
 }
 for(let i=0;i<13;i++){
   const a=i*TAU/13+lapse(i),u=rng()
   const r=size*(.21+u*.55)*b,dx=Math.cos(a)*r,dy=Math.sin(a)*r-q*72
   const radius=size*(.22+rng()*.14)*(1-q)*b
   c.globalAlpha=clamp(1-q*1.08,0,1)*.84
   dot(c,dx,dy,radius+3,'#552f3b',radius+3)
   dot(c,dx,dy,radius,q<.19?'#e65622':'#866166')
   dot(c,dx-1,dy-radius*.3,radius*.76,q<.15?'#ffb52b':'#baa39a')
 }
 if(age<.53){
   const pts=[]
   c.globalAlpha=Math.max(0,1-(age/.53)**1.35)
   for(let j=0;j<28;j++){
     const a=TAU*j/28,r=size*(j%2?.47:1.06+rng()*.28)*b*(1-q*1.9)
     pts.push(Math.cos(a)*r,Math.sin(a)*r)
   }
   shape(c,pts,hue,'#eb4b22',3.5)
   for(let i=0;i<8;i++){
    const a=i*TAU/8,r=size*b*.43
    dot(c,Math.cos(a)*r,Math.sin(a)*r,r*.6,'#ffbf28')
   }
   glow(c,0,0,(1.35-q)*size,'#ffdd33',.99)
   dot(c,0,-size*.14,size*clamp(.66-age*1.24,0,1),'#fff9cf')
 }
 for(let i=0;i<52;i++){
   const a=rng()*TAU,r=size*(.7+rng()*2.05),l=rng()*9
   const x=Math.cos(a)*r*(1-Math.exp(-age*4.8)),y=Math.sin(a)*r*.84*(1-Math.exp(-age*4.8))-age*137+age*age*326
   c.globalAlpha=clamp(1-q*1.12,0,1)
   c.save();c.translate(x,y);c.rotate(a+age*(9+i%5))
   if(i%3===0)shape(c,[-l*.7,-l,l,.12*l,l*.3,l,-l,.42*l],i%2?'#b75d38':'#875549','#4d373b',1.1)
   else line(c,0,0,l*.21,l*1.7+1,i%4?'#ffb126':'#fff6b8',2.5)
   c.restore()
 }
 c.restore()
}
function lapse(i){return Math.sin(3.57*i)*.2}
function notice(c,r,who,t){
 if(t<0||t>1.47)return
 const v=who==='enemy'?r.enemy:r.own
 const x=v.x,base=who==='enemy'?r.before[other(r.before.side)].y:r.launch.y
 if(!v.lost&&!v.blocked&&who==='own')return
 const falling=v.y===GRAVE
 const y=base-111-52*easeOut(t*.79),a=clamp((1.45-t)*3.25,0,1)
 c.save();c.globalAlpha=a;c.translate(x,y)
 const s=1+.36*Math.exp(-t*7.4)*Math.sin(t*24)
 c.scale(s,s)
 if(falling)outlined(c,'坠 落',0,-4,32,'#ffcf41','#65283b',7)
 else if(v.lost)outlined(c,'−'+v.lost,0,0,v.lost>205?46:38,v.lost>205?'#ffbe39':'#fff3cc','#722331',6)
 else if(!v.blocked)outlined(c,'未命中',0,0,22,'#fff','#275274',5)
 if(v.blocked)outlined(c,'护盾 −'+v.blocked,0,29,18,'#aafaff','#174065',4)
 else if(v.fall>0&&!falling)outlined(c,(v.drop?'击落 · ':'落差伤害 ')+v.fall,0,29,16,'#ffeb96','#633030',4)
 c.restore()
}
function guide(c,s,a,t,full){
 const bad=costReason(s,a)
 if(bad)return
 const shot=evaluate(s,a,true)
 for(const p of shot.shots){
   let length=0
   for(let i=1;i<p.path.length;i++)length+=Math.hypot(p.path[i][0]-p.path[i-1][0],p.path[i][1]-p.path[i-1][1])
   const count=clamp(Math.round(length*(full?1:.48)/15),1,62)
   for(let i=0;i<count;i++){
     const f=(i+(t*1.5)%1)/count
     const [x,y]=point(p.path,p.time*f*(full?1:.48))
     const alpha=Math.max(0,1-f**3),d=3.44-f*1.54
     c.globalAlpha=alpha*.98
     dot(c,x,y,d+1.35,'#2775acd6');dot(c,x,y,d,'#fffbe7')
   }
   c.globalAlpha=1
   if(full&&p.kind!=='miss'){
    c.strokeStyle='#ffffffb3';c.lineWidth=1.8;c.setLineDash([5,4]);c.beginPath();c.arc(p.x,p.y,GUNS[a.gun].r,0,TAU);c.stroke();c.setLineDash([])
    dot(c,p.x,p.y,5,team(s.side))
   }
 }
}
export class Field{
 constructor(canvas){
  this.canvas=canvas;this.c=canvas.getContext('2d',{alpha:true})
  this.maps=new WeakMap();this.feedback=true;this.preview=false
  this.resize()
  // Setting canvas.width clears its backing store. Defer until we are
  // drawing so a resize between animation frames never exposes a black frame.
  this.observer=new ResizeObserver(()=>{this.needsResize=true})
  this.observer.observe(canvas)
  this.ready=artReady().then(async art=>{
    this.art=art
    try{
      const {Tableau}=await import('./tableau.js')
      if(!this.disposed)this.world=new Tableau(canvas,art)
    }catch(e){canvas.dataset.renderer='2d';console.warn('3D 场景不可用，切换至二维模式',e)}
  })
 }
 resize(){
   const {width,height}=this.canvas.getBoundingClientRect()
   const d=Math.min(2,devicePixelRatio||1)
   this.needsResize=false
   this.w=width;this.h=height
   const w=Math.round(width*d),h=Math.round(height*d)
   if(this.canvas.width!==w)this.canvas.width=w
   if(this.canvas.height!==h)this.canvas.height=h
   this.c.setTransform(d,0,0,d,0,0);this.c.imageSmoothingQuality="high"
 }
 dispose(){this.disposed=true;this.observer.disconnect();this.world?.dispose()}
 reset(s){
   this.legacy=s.version===1
   if(this.world){
     this.world.sky.style.display=this.world.canvas.style.display=this.legacy?'none':'block'
     this.canvas.dataset.renderer=this.legacy?'2d':'webgl2'
     if(!this.legacy)this.world.reset(s)
   }
   this.original=s;this.maps=new Map();this.cancelPick()
 }
 cancelPick(){
   this.selecting=false;this.hover=null;this.warpStart=null;this.canvas.classList.remove('selecting')
 }
 mount(s){
   if(this.world&&!this.legacy&&!this.world.lost)return this.world.mount(s)
   if(!this.maps.has(s.ground)){
     if(this.maps.size>=4)this.maps.delete(this.maps.keys().next().value)
     this.maps.set(s.ground,terrain(s,this.art,this.original))
   }
   return this.maps.get(s.ground)
 }
 coords(clientX,clientY){
   const r=this.canvas.getBoundingClientRect()
   return [(clientX-r.left-this.offX)/this.scale,(clientY-r.top-this.offY)/this.scale]
 }
 render(s,at,entry,plan,guideEnabled,ambient){
   if(this.needsResize)this.resize()
   if(!this.art||!this.w||!this.h)return
   const c=this.c,w=this.w,h=this.h,t=ambient,r=entry?.r
   const age=entry?at-entry.at:0
   const flight=entry?(age-entry.fire)*entry.speed:0
   const passed=!!entry&&age>=entry.last,impact=entry?age-entry.last:-100
   const local=r?.before||s,land=passed?r.after:local
   const active=local.side,a=r?.a||plan
   const world=this.world&&!this.legacy&&!this.world.lost?this.world:null
   const zoomOut=!world&&entry?clamp((92-entry.apex)/780,0,.45)*Math.min(smooth((age-entry.warm+.15)/.79),1-smooth((impact+.28)/.81)):0
   const zoom=1-zoomOut
   const each=entry?entry.impacts.map(k=>age-k):[]
   const delta=this.feedback?each.reduce((k,q)=>k+(q>=0?Math.cos(q*119)*Math.exp(-q*13):0),0):0
   const shake=delta*(a.gun==='nova'||a.gun==='drill'?8:5)
   const jolt=this.feedback&&flight>=0&&entry?Math.exp(-flight*16)*(r.launch.d??sign(active))*5:0
   const small=w/h<1.1,thin=h<343
   const scale=Math.min(w/1266,h/(thin?565:587))*zoom
   this.scale=scale
   this.offX=(w-1280*scale)*.5+(world?0:shake-jolt)
   this.offY=h*(small?.54:.535)-295*scale+zoomOut*(h*.16)+(world?0:shake*.61)
   if(world)c.clearRect(0,0,w,h)
   else sky(c,this.art,w,h,t,local)
   c.save();c.translate(this.offX,this.offY);c.scale(scale,scale)
   c.lineJoin='round';c.lineCap='round'
   if(!world){
     scenery(c,this.art,land,t)
     c.drawImage(this.mount(land),0,0,1280,708)
   }
   const canPlace=a&&(r||!costReason(local,a)||a.fly)
   const pos=r?.launch||(canPlace?origin(local,a):local[active])
   const fly=!!a?.fly,warpAge=fly?(r?age:this.warpStart==null?2:ambient-this.warpStart):0
   const moved=fly&&warpAge>.51
   const dest=fly?pos:local[active]
   const pickup=cacheAt(local,pos.deck,pos.x)
   if(this.selecting)selectLand(c,local,this.hover,t)
   const ignored=(moved||(!fly&&r&&age>entry.warm))?pickup?.id:null
   if(world)world.begin(this,land,t,ignored)
   else supplies(c,land,t,ignored)
   if(fly)warp(c,local[active],dest,warpAge,active==='blue')
   const arrived=fly?warpAge-.77:r&&a.move?age-entry.warm:-2
   if(pickup&&arrived>=0&&arrived<1.21){
     c.save();c.globalAlpha=clamp((1.21-arrived)*3,0,1)
     const heal=Math.min(90,1000-local[active].hp)
     outlined(c,(heal?'生命 +'+heal+'   ':'')+(local.version===3?'行动点 +'+(r?.bill?.refund??15):'能量 +18'),pos.x,pos.y-98-32*easeOut(arrived),20,'#9bffb3','#063346',5)
     c.restore()
   }
   const facing=moved?pos.d:face(local)
   for(const side of ['blue','red']){
     const p=local[side],selected=side===active
     const dx=selected&&canPlace&&!fly?pos.x-p.x:0
     const jump=r&&dx?smooth((age-.08)/.52):1
     let x=p.x+dx*jump,y=dx?mix(p.y,pos.y,jump):p.y
     if(selected&&moved){x=pos.x;y=pos.y}
     if(!r&&dx){
       dot(c,p.x,p.y-1,40,'#1d305775',5)
       line(c,p.x,p.y-2,x,y-2,team(side),2)
     }
     const hit=passed&&r.after[side].hp<p.hp
     const falling=passed&&r.after[side].fallen
     const descent=passed&&r.after[side].y-y>89
     const drop=falling?clamp((impact-.05)/.81,0,1):0
     const recoil=selected&&r&&flight>=0?Math.exp(-flight*8):0
     const hurt=hit?Math.exp(-impact*7):0
     const moveAngle=r?smooth((age-entry.warm+.21)/.61):1
     const angle=selected?mix(35,a.angle,moveAngle):35
     if(passed){
       const k=clamp((impact-.06)/.53,0,1)
       y=mix(y,r.after[side].y,falling?drop*drop:descent?k*k:easeOut(impact/.56))
       if(descent&&!falling&&impact>.59)y-=Math.sin(clamp((impact-.59)/.24,0,1)*Math.PI)*10
     }
     if(hit&&!falling)y-=14*Math.sin(clamp(impact/.54,0,1)*Math.PI)
     const shield=selected?a.guard&&(!r||age>=entry.warm):!!p.shield&&!passed
     const light=r&&selected&&age<entry.fire?clamp((age-entry.warm)/.67,0,1):0
     const body=selected&&fly?(moved?smooth((warpAge-.54)/.23):1-smooth((warpAge-.12)/.22)):1
     pilot(c,this.art,side,{x,y,angle,selected,facing:selected?facing:-facing,hover:!r||age<entry.fire,guard:shield,burn:land[side].hp<320&&!falling,
       recoil,jump:Math.sin(jump*Math.PI),hurt,power:a.power,lit:light,drop,shake:Math.sin(impact*53)*hurt*9,alpha:body*(1-drop**3)},t,world)
   }
   if(world)world.present()
   if(!r&&guideEnabled&&!this.selecting&&(!fly||warpAge>.77))guide(c,local,a,t,this.preview)
   if(r){
     const m=r.shots[Math.floor(r.shots.length/2)]
     flare(c,m.path[0][0],m.path[0][1],49,(r.launch.d??sign(active))>0?-a.angle*DEG:Math.PI+a.angle*DEG,age-entry.fire,s.seed+local.turn)
     for(let i=0;i<r.shots.length;i++){
       const p=r.shots[i]
       missile(c,p,flight,a.gun,i)
       if(world&&flight>=0&&flight<=p.time){
         const [x,y]=point(p.path,flight),edge=(38-this.offY)/scale
         if(y<edge){
           const cx=clamp(x,60,1220)
           shape(c,[cx-9,edge+10,cx,edge-4,cx+9,edge+10],GUNS[a.gun].color,'#fff',1.5)
           outlined(c,'↑ '+Math.ceil(edge-y),cx,edge+32,15,'#fff','#203456',4)
         }
       }
       explosion(c,p,each[i],a.gun,local.seed+local.turn*71+i*211)
     }
     if(r.metrics.breach>0&&!r.enemy.lost&&impact>=0&&impact<1.2){
       c.save();c.globalAlpha=clamp((1.2-impact)*3,0,1)
       outlined(c,'破顶 −'+r.metrics.breach,m.x,m.y-38-easeOut(impact)*38,22,'#aafff8','#113950',5)
       c.restore()
     }else notice(c,r,'enemy',impact)
     notice(c,r,'own',impact)
   }
   c.restore()
 }
}
