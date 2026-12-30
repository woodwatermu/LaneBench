import * as T from '../vendor/three.module.min.js'
import { MotionBuffer,combatFx,zoneFx,dust,bolt } from './combat.js'
import { buildWorld } from './world.js'
import { team } from './sculpt.js'
import { turret,makeUnit } from './cast.js'
import { HEROES,LANE,SIDES,clamp,forward } from './rules.js'

const TAU=Math.PI*2
const palette={blue:team('blue'),red:team('red')}
const textFont='"Avenir Next", Inter, -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif'
const vector=new T.Vector3()
function box(ctx,x,y,w,h,r,color){
  ctx.fillStyle=color
  ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill()
}
function txt(ctx,msg,x,y,size,color='#fff',weight=650,outline=0){
  ctx.font=weight+' '+size+'px '+textFont
  ctx.textAlign='center';ctx.textBaseline='middle'
  if(outline){ctx.lineJoin='round';ctx.lineWidth=outline;ctx.strokeStyle='#1a0a32';ctx.strokeText(msg,x,y)}
  ctx.fillStyle=color;ctx.fillText(msg,x,y)
}
function path(ctx,points,color,width=1,close=false,fill=null){
  ctx.beginPath()
  for(const [x,y] of points)ctx.lineTo(x,y)
  if(close)ctx.closePath()
  if(fill){ctx.fillStyle=fill;ctx.fill()}
  if(color){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()}
}
function roundedHealth(ctx,x,y,w,h,color,fraction,edge=fraction){
  const border=Math.min(3.3,Math.max(1.7,h*.29)),r=h*.42
  box(ctx,x-border,y-border,w+2*border,h+2*border,r+border,'#1a0a32')
  box(ctx,x,y,w,h,r,'#392451')
  const width=w*clamp(fraction,0,1)
  if(edge>fraction)box(ctx,x,y,w*clamp(edge,0,1),h,r,'#ffe2aa')
  if(width>0){
    box(ctx,x,y,width,h,r,color)
    box(ctx,x,y,width,h*.44,r*.8,'#ffffff30')
  }
}
export class BattleView{
  constructor(container){
    this.motion=new MotionBuffer()
    this.el=container
    this.shake=0;this.feedback=true
    this.lastLaunch={};this.hpTrail={};this.finale=null
    this.rangeModels=[]
    this.canvas=container.querySelector('#field')
    this.hud=container.querySelector('#overlay')
    this.ctx=this.hud.getContext('2d')
    this.scene=new T.Scene()
    this.scene.background=new T.Color(0xff9968)
    this.camera=new T.OrthographicCamera(-16,16,8,-8,.1,130)
    this.cameraMode='wide'
    this.focus={x:0,z:0}
    this.yaw=.391;this.pitch=.916;this.zoom=1
    this.models=new Map();this.pool=new Map()
    this.ranges=true;this.numbers=true
    this.pointer=null;this.destination=null;this.selectedSkill=null
    this.snap=true
    try{
      const context=this.canvas.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'high-performance'})
      if(!context)throw Error('WebGL 2 不可用')
      this.renderer=new T.WebGLRenderer({canvas:this.canvas,context,antialias:true,alpha:false})
      this.world=buildWorld(this.scene)
      for(const side of SIDES){
        const color=palette[side].bar,r=LANE.towerRange
        const fields=[]
        for(const [inner,outer,a] of [[0,r-.13,.047],[r-.135,r-.099,.23],[r-.045,r,.78]]){
          const ring=new T.Mesh(new T.RingGeometry(inner,outer,120),new T.MeshBasicMaterial({color,transparent:true,opacity:a,side:T.DoubleSide,depthWrite:false}))
          ring.rotation.x=-Math.PI/2;ring.position.set(-forward(side)*LANE.tower,.054,0)
          this.scene.add(ring);fields.push({ring,a})
        }
        this.rangeModels.push({side,fields})
      }
      this.canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();this.lost=true;this.initFallback()})
      this.canvas.addEventListener('webglcontextrestored',()=>{this.lost=false})
    }catch(err){
      console.warn('2D 兼容模式',err.message)
      this.renderer=null
      this.initFallback()
    }
    this.resize()
    this.watchSize=new ResizeObserver(()=>this.resize())
    this.watchSize.observe(container)
    this.hud.addEventListener('wheel',e=>{
      e.preventDefault()
      this.zoom=clamp(this.zoom*Math.exp(-e.deltaY*.0015),.73,2.05)
    },{passive:false})
  }
  initFallback(){
    this.art={}
    for(const name of ['arena','duelist','mage','ranger','guards']){
      const img=new Image();img.src='./art/'+name+'.webp?v=2';this.art[name]=img
    }
  }
  get is3d(){return !!this.renderer&&!this.lost}
  setCamera(mode){this.cameraMode=mode;this.zoom=1}
  resize(){
    const w=this.el.clientWidth,h=this.el.clientHeight
    this.w=Math.max(w,1);this.h=Math.max(h,1)
    this.pixel=Math.min(window.devicePixelRatio||1,2)
    this.hud.width=Math.round(w*this.pixel);this.hud.height=Math.round(h*this.pixel)
    if(this.renderer){
      this.renderer.setPixelRatio(Math.min(1.4,this.pixel))
      this.renderer.setSize(w,h,false)
    }
    this.ctx.setTransform(this.pixel,0,0,this.pixel,0,0)
    this.snap=true
  }
  screen(x,z,y=0){
    vector.set(x,y,z).project(this.camera)
    return [(vector.x+1)*.5*this.w,(1-vector.y)*.5*this.h]
  }
  ground(clientX,clientY){
    const rect=this.hud.getBoundingClientRect(),cam=this.camera
    const ray=new T.Raycaster()
    ray.setFromCamera({x:(clientX-rect.left)/rect.width*2-1,y:1-(clientY-rect.top)/rect.height*2},cam)
    const p=ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),0),vector)
    return [p.x,p.z]
  }
  cameraUpdate(units,dt){
    const follow=units.find(u=>u.id===this.cameraMode)
    const center=this.cameraMode==='fight'
    const alive=units.filter(u=>u.kind==='hero'&&(u.hp>0||this.finale!==null&&this.finale<1.25))
    const x=follow?follow.x:center&&alive.length?alive.reduce((s,u)=>s+u.x,0)/alive.length:0
    const z=follow?follow.z:0
    const a=this.snap?1:1-Math.exp(-dt*6)
    this.focus.x+=(x-this.focus.x)*a;this.focus.z+=(z-this.focus.z)*a
    const ratio=this.w/this.h
    const mobile=ratio<1.09
    const separation=alive.length>1?Math.abs(alive[0].x-alive[1].x):8
    const engaged=center?clamp(separation+10.1,17.4,34):0
    const wideWidth=Math.max(32,ratio*14.68)
    const isMobileWide=mobile&&!center&&!follow
    const targetAngle=mobile?1.08:clamp(.45-(ratio-1.74)*.137,.285,.452)
    this.yaw+=(targetAngle-this.yaw)*a
    const goal=follow?Math.max(mobile?9.2:15,ratio*9):center?(mobile?Math.max(10.5,engaged*.635):Math.max(engaged,ratio*9.72)):(isMobileWide?Math.max(18.1,ratio*33.1):wideWidth)
    this.fw=this.fw?this.fw+(goal/this.zoom-this.fw)*a:goal/this.zoom
    this.fh=this.fw/ratio
    this.unit=this.w/this.fw
    const cam=this.camera
    Object.assign(cam,{left:-this.fw/2,right:this.fw/2,top:this.fh/2,bottom:-this.fh/2})
    const horizontal=38*Math.cos(this.pitch),py=38*Math.sin(this.pitch)
    const dx=this.shake*Math.sin(this.t*103),dz=this.shake*Math.cos(this.t*82)
    this.shake*=Math.exp(-dt*19)
    const at=new T.Vector3(this.focus.x+dx,follow||center?1.71:mobile?1.11:2.01,this.focus.z+dz)
    cam.position.copy(at).add(new T.Vector3(-Math.sin(this.yaw)*horizontal,py,Math.cos(this.yaw)*horizontal))
    cam.lookAt(at);cam.updateProjectionMatrix();cam.updateMatrixWorld()
  }
  show(state,silent=false){
    const jump=!this.data||this.data.id!==state.id||state.tick<this.data.tick||state.tick-this.data.tick>22||this.data.config.hero!==state.config.hero
    const prior=this.motion.last
    const finishing=state.phase==='ended'&&state.result&&this.data?.phase==='running'&&!jump&&!silent
    if(jump||silent||state.phase!=='ended'||!state.result)this.finale=null
    this.motion.push(state,jump)
    if(finishing){
      this.finale=0
      this.motion.last=prior
    }
    if(jump||silent){this.lastLaunch={};this.hpTrail={}}
    if(jump){this.snap=true;this.clickMark=null;this.shake=0;this.destination=null}
    this.data=state
    this.human=SIDES.find(s=>state.config[s]==='human'&&!state.replay)
  }
  interp(u,f){
    const a=this.previous?.get(u.id)
    if(!a||f>=1||!a.hp&&u.kind==='hero'||Math.abs(a.x-u.x)>6)return u
    return {...u,x:a.x+(u.x-a.x)*f,z:a.z+(u.z-a.z)*f}
  }
  render(now){
    if(!this.data||this.w<10||this.h<10)return
    const dt=clamp((now-(this.last||now))/1000,.001,.08)
    this.last=now
    const c=this.ctx
    c.clearRect(0,0,this.w,this.h)
    const {from,to:s,sim:sampleTime,f}=this.motion.sample(dt,e=>{
      if(this.feedback&&e.type==='hit'&&e.kind==='hero'&&this.data.speed<=4)
        this.shake=Math.max(this.shake,e.lethal?.136:e.heavy?.089:e.amount>=130?.042:0)
      this.onEffect?.(e)
    })
    if(this.finale!==null)this.finale=Math.min(1.6,this.finale+dt)
    const sim=sampleTime+(this.finale===null?0:this.finale-.16*(1-Math.exp(-this.finale*4.5)))
    if(this.before!==from){
      this.before=from
      this.previous=new Map([...from.heroes,...from.minions,...from.shots].map(u=>[u.id,u]))
    }
    this.t=(this.t||0)+dt*(s.phase==='paused'||s.phase==='ended'?0:1)
    const t=this.t
    const units=[...s.towers,...s.heroes,...s.minions].map(u=>this.interp(u,f))
    this.cameraUpdate(units,dt)
    for(const hero of s.heroes){
      const age=sim-hero.attackAt
      if(hero.role!=='warrior'&&hero.hp&&age>=0&&age<.14&&hero.attackAt!==this.lastLaunch[hero.side]){
        this.lastLaunch[hero.side]=hero.attackAt
        if(s.phase==='running'&&!this.snap)this.onEffect?.({type:'launch',role:hero.role,id:hero.attackSeq,x:hero.x})
      }
    }
    if(this.is3d){
      for(const {side,fields} of this.rangeModels){
        const tower=s.towers.find(u=>u.side===side),hot=tower.target==='blue'||tower.target==='red'
        for(const {ring,a} of fields){
          ring.visible=!!tower.hp&&(this.ranges||hot)
          ring.material.opacity=hot?Math.min(1,a*2.4):a
        }
      }
      for(const [id,m] of this.models){
        const u=units.find(u=>u.id===id)
        if(u&&(u.role||u.kind)===m.classId)continue
        this.scene.remove(m.root)
        this.models.delete(id)
        if(!this.pool.has(m.type))this.pool.set(m.type,[])
        this.pool.get(m.type).push(m)
      }
      for(const u of units){
        let model=this.models.get(u.id)
        if(!model){
          const type=u.side+(u.role||u.kind)
          model=this.pool.get(type)?.pop()||(u.kind==='tower'?turret(u.side):makeUnit(u.side,u.kind,u.role))
          model.type=type;model.classId=u.role||u.kind
          this.scene.add(model.root)
          this.models.set(u.id,model)
          model.root.rotation.y=Math.atan2(u.dx,u.dz)
        }
        model.update(u,t,sim,this.snap,dt,-this.yaw)
      }
      this.world(t)
      this.renderer.render(this.scene,this.camera)
    }else this.drawSprites(c,units,sim)
    this.snap=false
    this.drawTactics(c,units,s,sim)
    if(this.feedback)for(const u of units){
      if(!u.walking||!u.hp)continue
      const p=(sim*3.35+(u.slot||0)*.561)%1
      const offset=(u.kind==='hero'?1:.52)+p*.719
      const [x,y]=this.screen(u.x-u.dx*offset,u.z-u.dz*offset)
      c.globalAlpha=(1-p)*.987
      dust(c,x,y,(u.kind==='hero'?.29:.171)*this.unit*(.72+.35*p))
    }
    c.globalAlpha=1
    for(const shot of s.shots)this.drawShot(c,this.interp(shot,f),units)
    for(const e of s.events){combatFx(this,c,e,sim);this.drawEvent(c,e,sim)}
    this.effectTime=sim
    const heroes=units.filter(u=>u.hp&&u.kind==='hero')
    const faces=heroes.map(h=>this.screen(h.x,h.z,2.02))
    for(const u of units)if(u.hp&&u.kind!=='hero')this.drawBar(c,u,null,faces)
    for(const u of heroes)this.drawBar(c,u,heroes.find(h=>h!==u))
  }
  drawSprites(c,units,sim){
    const a=this.art
    c.fillStyle='#ff9968';c.fillRect(0,0,this.w,this.h)
    const [ox,oy]=this.screen(0,0),[xx,xy]=this.screen(1,0),[zx,zy]=this.screen(0,1)
    if(a.arena.naturalWidth){
      c.save();c.transform(xx-ox,xy-oy,zx-ox,zy-oy,ox,oy)
      c.drawImage(a.arena,-34,-16,68,32);c.restore()
    }
    for(const u of [...units].sort((a,b)=>this.screen(a.x,a.z)[1]-this.screen(b.x,b.z)[1])){
      if(!u.hp)continue
      const [x,y]=this.screen(u.x,u.z),h=u.kind==='hero',tower=u.kind==='tower'
      const size=this.unit*(h||tower?5.15:3.1),row=u.side==='blue'?0:1
      const col=h?(sim-Math.max(u.attackAt,u.castAt??-10)<.26?2:u.walking?1:0):
        tower?0:u.kind==='melee'?1:u.kind==='cannon'?3:2
      const img=h?a[u.role==='warrior'?'duelist':u.role]:a.guards
      if(!img.naturalWidth)continue
      const frame=img.naturalHeight/2
      c.save();c.translate(x,y)
      if(u.dx*forward(u.side)<0)c.scale(-1,1)
      c.drawImage(img,frame*col,frame*row,frame,frame,-size*.5,-size*.722,size,size)
      c.restore()
    }
  }
  circle(c,x,z,r,stroke,fill,width=1,portion=1,y=.065){
    const [a,b]=this.screen(x,z,y)
    c.beginPath();c.ellipse(a,b,r*this.unit,r*this.unit*Math.sin(this.pitch),0,-Math.PI/2,TAU*portion-Math.PI/2)
    if(fill){c.fillStyle=fill;c.fill()}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
  }
  drawTactics(c,units,s,sim){
    c.save()
    for(const tower of s.towers){
      if(!tower.hp)continue
      const pal=palette[tower.side]
      const h=units.find(u=>u.id===tower.target)
      const alert=h?.kind==='hero'
      if(!this.is3d&&(this.ranges||alert)){
        const [x,y]=this.screen(tower.x,0),r=tower.range*this.unit
        c.save()
        const g=c.createRadialGradient(x,y,r*.44,x,y,r)
        g.addColorStop(0,pal.bar+'00');g.addColorStop(1,pal.bar+(alert?'55':'19'))
        this.circle(c,tower.x,0,tower.range,pal.css+(alert?'fa':'aa'),g,alert?2:1.15)
        c.setLineDash([3,10])
        this.circle(c,tower.x,0,tower.range-.12,pal.css+'aa',null,1)
        c.restore()
      }
      if(alert){
        const from=this.screen(tower.x,0,1.98),to=this.screen(h.x,h.z,1.18)
        path(c,[from,to],pal.css+'aa',1.35)
        this.circle(c,h.x,h.z,1.06,pal.css,null,1.5)
      }
    }
    for(const z of s.zones){
      zoneFx(this,c,z,sim)
      const col=palette[z.side].css
      this.circle(c,z.x,z.z,z.r,col,col+'38',1.35)
      this.circle(c,z.x,z.z,z.r-.07,'#fff8c9',null,3,1-z.delay/z.duration)
    }
    if(this.clickMark&&this.t-this.clickMark.t<.68){
      const m=this.clickMark,a=(this.t-m.t)/.68
      c.globalAlpha=1-a;this.circle(c,m.x,m.z,.16+.49*a,'#eaffba','#cfff861c',2)
      c.globalAlpha=1
    }
    for(const h of units.filter(u=>u.kind==='hero'&&u.hp)){
      if(h.recall){
        const col=palette[h.side].css
        this.circle(c,h.x,h.z,1.27,col,col+'22',2,1-h.recall/LANE.recallSec)
      }
      if(h.root)this.circle(c,h.x,h.z,.7,'#eecafa','#c596ff33',3,1,.54)
      if(h.side===this.human&&this.pointer){
        const k=this.selectedSkill,skill=HEROES[h.role][k]
        const rad=skill?skill.range:h.range
        c.setLineDash([4,5])
        this.circle(c,h.x,h.z,rad,'#e7f8ff80',null,1);c.setLineDash([])
        if(skill){
          const p=this.pointer,dx=p[0]-h.x,dz=p[1]-h.z
          const t=Math.min(1,rad/(Math.hypot(dx,dz)||1))
          const x=h.x+dx*t,z=h.z+dz*t
          path(c,[this.screen(h.x,h.z),this.screen(x,z)],'#fff3ad',2)
          this.circle(c,x,z,k==='r'?2.4:.42,'#fff3ad','#ffdf5d33')
        }
      }
    }
    c.restore()
  }
  drawBar(c,u,other,faces){
    const hero=u.kind==='hero',tower=u.kind==='tower',part=u.hp/u.maxHp
    const scale=clamp(this.unit/50,.686,1.228)
    const ht=this.models.get(u.id)?.top||(hero?(u.role==='mage'?4.06:3.794):tower?4.46:1.82)
    let [x,y]=this.screen(u.x,u.z,ht)
    if(x<0||x>this.w||y>this.h+20)return
    const color=hero&&u.side==='blue'?'#26ee30':palette[u.side].bar
    if(!hero){
      const width=(tower?80:u.kind==='cannon'?38:30)*scale
      if(tower&&y<(this.w>960?102:82)&&x<this.w*.88&&x>this.w*.12){
        const [bx,by]=this.screen(u.x,u.z)
        x=bx;y=by+this.unit*1.26
      }
      y=Math.max(10,y-(tower?12:16)*scale)
      // Keep a nearby minion's health strip off the hero's face.
      if(!tower&&faces.some(([hx,hy])=>Math.abs(hx-x)<this.unit*.717+width/2&&Math.abs(hy-y)<this.unit*.788)){
        y=this.screen(u.x,u.z)[1]+this.unit*.512
      }
      roundedHealth(c,x-width/2,y,width,(tower?7.6:3.36)*scale,color,part)
      if(tower){
        c.save();c.translate(x-width/2-3*scale,y+4*scale);c.scale(scale,scale)
        path(c,[[-7,-6],[0,-8],[7,-6],[6,3],[0,8],[-6,3]],'#1a0a32',2.4,true,'#fff4bc')
        path(c,[[-4,-4],[0,-5],[4,-4],[3,2],[0,5],[-3,2]],null,0,true,color)
        c.restore()
      }
      return
    }
    const w=Math.round(89*scale),h=Math.round(10*scale)
    // Let health bars pull apart horizontally during a melee engagement.
    if(other){
      const [ox,oy]=this.screen(other.x,other.z,ht)
      const sign=ox===x?-forward(u.side):Math.sign(x-ox)
      x+=sign*Math.max(0,w+25*scale-Math.abs(ox-x))*.5*clamp((63*scale-Math.abs(y-oy))/(22*scale),0,1)
    }
    x=Math.round(clamp(x,w/2+14,this.w-w/2-14))
    y=Math.round(Math.max(y-21*scale,Math.min(this.h*.251,114)))
    let trail=this.hpTrail[u.side]
    if(!trail||trail.max!==u.maxHp||this.effectTime<trail.at||part>trail.part){
      trail=this.hpTrail[u.side]={max:u.maxHp,part,from:part,at:this.effectTime}
    }
    const progress=clamp((this.effectTime-trail.at-.11)/.37,0,1)
    const edge=trail.part+(trail.from-trail.part)*(1-progress)**2
    if(part<trail.part)Object.assign(trail,{part,from:edge,at:this.effectTime})
    const left=x-w/2,r=10.7*scale
    box(c,left-2,y,w+4,h+8*scale,5*scale,'#1a0a32')
    roundedHealth(c,left,y,w,h,color,part,edge)
    if(u.shield)box(c,left,y,Math.min(w*u.shield/u.maxHp,w),h,2,'#fffefa')
    box(c,left+2,y+h+2*scale,(w-4)*u.energy/100,2.8*scale,2,'#5feafa')
    const levelX=u.side==='blue'?left-4*scale:left+w+4*scale
    c.beginPath();c.arc(levelX,y+h*.69,r,0,TAU);c.fillStyle='#1a0a32';c.fill()
    txt(c,u.level,levelX,y+h*.757,13*scale,'#ffdf55',900)
    let title=this.data.players?.[u.side]||u.side
    if(title.length>16)title=title.slice(0,15)+'…'
    if(u.recall)title='回城 '+u.recall.toFixed(1)+'s'
    else if(u.root)title='定身'
    c.save()
    c.font='900 16px '+textFont
    const titleSize=Math.min(16,16*107/c.measureText(title).width)
    txt(c,title,x,y-11.6*scale,Math.max(10,titleSize*scale),u.root?'#ffdc76':'#fff',900,4.1*scale)
    c.restore()
  }
  drawShot(c,p,units){
    let h=1,dx=p.dx,dz=p.dz,rad=7
    const target=units.find(u=>u.id===p.target)
    if(target){
      const r=Math.hypot(target.x-p.x,target.z-p.z)||1
      dx=(target.x-p.x)/r;dz=(target.z-p.z)/r
      const d0=Math.hypot(p.ox-target.x,p.oz-target.z)||1
      const f=clamp(r/d0,0,1)
      const end=target.kind==='tower'?2:target.kind==='hero'?1.38:.69
      const start=p.kind==='tower'?2.04:p.kind==='hero'?1.45:.92
      h=end+(start-end)*f+Math.sin(f*Math.PI)*.34
      rad=p.kind==='tower'?17:p.kind==='hero'?9:6
    }else if(p.kind==='pierce'){rad=21;h=1.19}
    else return
    const [x,y]=this.screen(p.x,p.z,h)
    const tail=this.screen(p.x-dx*rad*.073,p.z-dz*rad*.073,h)
    const size=clamp(this.unit/50,.711,1.586)*(p.kind==='pierce'?14:rad)
    const arrow=this.data.config.hero==='ranger'&&(p.kind==='hero'||p.kind==='pierce')
    bolt(c,x,y,Math.atan2(y-tail[1],x-tail[0]),size,palette[p.side].css,arrow)
  }
  drawEvent(c,e,sim){
    const t=sim-e.time
    if(t<0||t>1.04||!Number.isFinite(e.x))return
    const [x,y]=this.screen(e.x,e.z,1.04)
    c.save()
    c.globalAlpha=clamp((.96-t)*2,0,1)
    if(e.type==='hit'){
      if(this.numbers&&e.shield&&t<.58&&e.kind==='hero'){
        c.globalAlpha=clamp((.58-t)*3.9,0,1)
        txt(c,'护盾 −'+Math.round(e.shield),x-forward(e.side)*this.unit*(.932+t),y-16-51*t,13,'#b8f4ff',900,4)
      }
      if(this.numbers&&e.amount&&t<.68){
        c.globalAlpha=clamp((.68-t)*2.7,0,1)
        const emph=e.heavy||e.lethal
        const pop=1+Math.sin(Math.min(1,t/.15)*Math.PI)*.33
        const side=e.kind==='hero'?forward(e.side):e.id%2?1:-1
        txt(c,(emph?'✦ ':'')+'−'+e.amount,x+side*(this.unit*.76+47*t),y-14-61*t,(emph?22:e.kind==='hero'?17:12)*pop,e.kind==='hero'?'#ffbe74':'#fff',900,4)
      }
    }else if(['cs','level','drop'].includes(e.type)){
      if(e.type!=='drop'||this.numbers&&e.gold)txt(c,e.type==='level'?'Lv.'+e.level:'+'+e.gold+'g',x,y-22-t*50,e.type==='drop'?11:16,e.type==='level'?'#fff9cc':'#ffe54d',900,4)
    }
    c.restore()
  }
}
