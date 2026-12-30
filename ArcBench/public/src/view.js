import {GRAVE,GUNS,sign,clamp,random,evaluate,costReason,other,origin,face} from './engine.js'
import {terrain,sky,glow,dot,line,shape,artReady,TAU} from './scenery.js'
import {smooth,mix,easeOut,point} from './timeline.js'

import {supplies,selectLand,warp} from './flight.js'
import {cacheAt} from './islands.js'

const ink='#1a0a32'
const team=side=>side==='blue'?'#2379ff':'#ff4054'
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
 const d=sign(side),blue=side==='blue'
 c.translate(22*d,-23);c.scale(d,1);c.rotate(-angle*DEG)
 c.translate(-13*recoil,0)
 const barrel=c.createLinearGradient(0,-13,0,13)
 const shades=blue?['#d6bdf0','#a491d0','#68528d']:['#ff7462','#e33450','#a8223d']
 shades.forEach((v,i)=>barrel.addColorStop(i/2,v))
 c.fillStyle=barrel;c.strokeStyle=ink;c.lineWidth=3.25
 c.beginPath();c.roundRect(-5,-12,49,24,6);c.fill();c.stroke()
 dot(c,42,0,8.15,ink,14.021)
 dot(c,42,0,6.49,shades[0],12.333)
 dot(c,43,0,4.213,ink,9.661)
 if(lit>0)glow(c,47,0,4+9*lit+power*.13,'#ffba28',lit)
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
 const h=105+bob-recoil*5-hurt*4
 if(!world){
   c.drawImage(a,-56,5-h,112,h)
   cannon(c,side,angle,recoil,power,lit)
 }
 if(hurt>0){c.save();c.globalCompositeOperation='lighter';glow(c,0,-46,52,'#ffac50',hurt*.76);c.restore()}
 c.restore()
 if(!drop&&alpha>.44){
   c.save();c.translate(x,y-jump*46-98)
   c.fillStyle=ink;c.beginPath();c.roundRect(-32,-6.5,64,13,5.71);c.fill()
   const width=58*clamp(props.hp/1000,0,1)
   c.fillStyle=side==='blue'?'#32f22e':'#ff4356';c.beginPath();c.roundRect(-29,-3.5,width,7,3.22);c.fill()
   c.fillStyle='#ffffff42';c.beginPath();c.roundRect(-29,-3.5,width,3.23,2.13);c.fill()
   if(selected&&hover){
     const xx=37+Math.sin(t*4.12)*2.22
     c.scale(-props.facing,1)
     shape(c,[xx,-.46,xx+10,-7,xx+10,7],'#ffdf23',ink,2.61)
   }
   c.restore()
 }
}

export function shell(c,gun,side){
 const blue=side==='blue'
 const body=gun==='split'?'#9846f2':gun==='drill'?'#00cad4':team(side)
 const shine=gun==='split'?'#cca3fc':blue?'#8be8ff':'#ffaa96'
 if(gun==='nova'){
   for(let i=0;i<6;i++){
     c.rotate(TAU/6)
     shape(c,[-6,-10,-1,-18,4,-9],'#ff9b06',ink,1.899)
   }
   dot(c,0,0,15,ink);dot(c,0,0,12.73,'#ff3e2c')
   dot(c,0,0,8.416,'#ffb613');dot(c,-1,-1,5.57,'#fff7a5')
   dot(c,-7,-8,2.37,'#fff')
   return
 }
 c.lineJoin='round';c.lineWidth=2.8;c.strokeStyle=ink
 c.fillStyle=body;c.beginPath();c.roundRect(-17,-10.4,29,20.8,6);c.fill();c.stroke()
 c.fillStyle=shine;c.beginPath();c.roundRect(-12.5,-7.4,16.52,4.26,2.08);c.fill()
 if(gun==='drill'){
   shape(c,[2,-11,24,0,2,11],'#b7bdea',ink,2.397)
   for(let i=0;i<3;i++)line(c,6+5*i,7-2*i,9+5*i,-6+i*2,'#665586',2.54)
 }else{
   c.fillStyle='#ffd30b';c.strokeStyle=ink;c.lineWidth=2.49
   c.beginPath();c.moveTo(4,-10.359);c.quadraticCurveTo(19,-6.825,19,0)
   c.quadraticCurveTo(19,6.825,4,10.359);c.quadraticCurveTo(-.748,0,4,-10.359);c.fill();c.stroke()
   dot(c,9,-3.55,3.92,'#fff697',1.83,.41)
 }
}

function missile(c,p,age,gun,index,side){
 if(age<0||age>p.time)return
 const [x,y]=point(p.path,age)
 const [ax,ay]=point(p.path,Math.max(age-.036,0))
 const dir=Math.atan2(y-ay,x-ax)
 c.save()
 let last=[x,y]
 for(let i=1;i<72;i++){
   const when=age-i*.028
   if(when<0)break
   const [a,b]=point(p.path,when)
   if(Math.hypot(a-last[0],b-last[1])<16)continue
   c.globalAlpha=1-i/78
   dot(c,a,b,(gun==='split'?3.2:4.866)*(1-i*.008),'#fffdf5')
   last=[a,b]
 }
 c.globalAlpha=1;c.translate(x,y);c.rotate(dir)
 const size=gun==='split'?.674:gun==='nova'?1.176:.971
 c.scale(size,size)
 const trail=44+4*Math.sin(age*47.8+index)
 shape(c,[-11,-9,-trail,-12,-28,-5,-trail-5,0,-26,4,-trail,12,-11,9],'#e1fcff')
 shape(c,[-11,-6,-trail+1,0,-11,6],'#fff')
 shell(c,gun,side)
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
 if(age<0||age>.962||p.kind==='miss')return
 const t=age/.962,size=GUNS[gun].r*(gun==='split'?.633:.883)
 const rng=random(seed),expand=1-Math.exp(-age*18)
 c.save();c.translate(p.x,p.y)
 if(age<.414){
   const r=size*(.22+expand)*(1-t*.94)
   c.globalAlpha=clamp(1.766-4.28*age,0,1)
   const spikes=Array.from({length:18},(_,i)=>i%2?.554:.948+rng()*.54)
   for(const [scale,color] of [[1,gun==='drill'?'#18e9fa':'#ffdb0e'],[.728,'#fff8ae'],[.482,'#fffefd']]){
     const pts=[]
     for(let i=0;i<spikes.length;i++){
       const a=TAU*i/spikes.length,d=spikes[i]*r*scale
       pts.push(Math.cos(a)*d,Math.sin(a)*d)
     }
     shape(c,pts,color)
   }
 }
 for(let i=0;i<7;i++){
   const a=i*TAU/7,d=size*(.206+rng()*.373)*expand
   const x=Math.cos(a)*d,y=Math.sin(a)*d*.581-t*51
   const radius=size*(.193+rng()*.194)*(1-t)*expand
   c.globalAlpha=clamp((1-t)*1.573,0,1)
   dot(c,x,y,radius,'#c87560')
   dot(c,x,y-radius*.288,radius*.89,'#ffcf95')
   dot(c,x-radius*.152,y-radius*.454,radius*.769,'#fff2d2')
 }
 for(let i=0;i<11;i++){
   const a=rng()*TAU,size2=size*(.684+rng()),l=rng()*6.25+2
   const x=Math.cos(a)*size2*expand,y=Math.sin(a)*size2*.78*expand-age*108+age*age*259
   c.globalAlpha=clamp(1.21-t*1.577,0,1)
   c.save();c.translate(x,y);c.rotate(a+age*(8+i%5))
   if(i%3===0)shape(c,[-l,-l,l,0,l*.33,l,-l,.42*l],'#ed5252','#a92541',1.51)
   else shape(c,[-l*.461,0,0,-l*2.255,l*.461,0,0,l*.453],i%2?'#ffdc19':'#fffbe3')
   c.restore()
 }
 c.restore()
}
function notice(c,r,who,t){
 if(t<0||t>1.47)return
 const v=who==='enemy'?r.enemy:r.own
 const x=v.x,base=who==='enemy'?r.before[other(r.before.side)].y:r.launch.y
 if(!v.lost&&!v.blocked&&who==='own')return
 const falling=v.y===GRAVE
 const y=base-137-41*easeOut(t*.79),a=clamp((1.45-t)*3.25,0,1)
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
     const alpha=Math.max(0,1-f**3),d=4.37-f*1.81
     c.globalAlpha=alpha*.98
     dot(c,x,y,d+.94,'#2763b185');dot(c,x,y,d,'#fffbe7')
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
     pilot(c,this.art,side,{x,y,angle,selected,hp:land[side].hp,facing:selected?facing:-facing,hover:!r||age<entry.fire,guard:shield,burn:land[side].hp<320&&!falling,
       recoil,jump:Math.sin(jump*Math.PI),hurt,power:a.power,lit:light,drop,shake:Math.sin(impact*53)*hurt*9,alpha:body*(1-drop**3)},t,world)
   }
   if(world)world.present()
   if(!r&&guideEnabled&&!this.selecting&&(!fly||warpAge>.77))guide(c,local,a,t,this.preview)
   if(r){
     const m=r.shots[Math.floor(r.shots.length/2)]
     flare(c,m.path[0][0],m.path[0][1],49,(r.launch.d??sign(active))>0?-a.angle*DEG:Math.PI+a.angle*DEG,age-entry.fire,s.seed+local.turn)
     for(let i=0;i<r.shots.length;i++){
       const p=r.shots[i]
       missile(c,p,flight,a.gun,i,active)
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
