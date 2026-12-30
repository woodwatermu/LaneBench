import * as T from '../vendor/three.module.min.js'
import { MotionBuffer,combatFx,zoneFx } from './combat.js'
import { buildWorld } from './world.js'
import { team,turret,makeUnit } from './sculpt.js'
import { HEROES,LANE,SIDES,clamp,forward } from './rules.js'

const TAU=Math.PI*2
const palette={blue:team('blue'),red:team('red')}
const textFont='Inter, -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif'
const vector=new T.Vector3()
function box(ctx,x,y,w,h,r,color){
  ctx.fillStyle=color
  ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill()
}
function txt(ctx,msg,x,y,size,color='#fff',weight=650,outline=0){
  ctx.font=weight+' '+size+'px '+textFont
  ctx.textAlign='center';ctx.textBaseline='middle'
  if(outline){ctx.lineJoin='round';ctx.lineWidth=outline;ctx.strokeStyle='#091321d9';ctx.strokeText(msg,x,y)}
  ctx.fillStyle=color;ctx.fillText(msg,x,y)
}
function path(ctx,points,color,width=1,close=false,fill=null){
  ctx.beginPath()
  for(const [x,y] of points)ctx.lineTo(x,y)
  if(close)ctx.closePath()
  if(fill){ctx.fillStyle=fill;ctx.fill()}
  if(color){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()}
}
function orb(ctx,x,y,c,size){
  const g=ctx.createRadialGradient(x,y,0,x,y,size)
  g.addColorStop(0,'white');g.addColorStop(.15,c);g.addColorStop(.44,c+'90');g.addColorStop(1,c+'00')
  ctx.fillStyle=g;ctx.fillRect(x-size,y-size,2*size,2*size)
}
function roundedHealth(ctx,x,y,w,h,color,fraction,segments=0){
  box(ctx,x-1,y-1,w+2,h+2,2,'#09151eec')
  const g=ctx.createLinearGradient(0,y,0,y+h)
  g.addColorStop(0,'#e1ffff');g.addColorStop(.25,color);g.addColorStop(1,color)
  box(ctx,x,y,w*clamp(fraction,0,1),h,1,g)
  if(segments>1){
    ctx.fillStyle='#02172675'
    for(let i=1;i<segments;i++)ctx.fillRect(x+w*i/segments,y,1,h)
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
    this.scene.background=new T.Color(0x254039)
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
      this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=T.PCFSoftShadowMap
      const hemi=new T.HemisphereLight(0xeaf6ff,0x9da4ab,1.7)
      this.scene.add(hemi)
      const sun=new T.DirectionalLight(0xfff0da,2.16)
      sun.position.set(-8,17,-6);sun.castShadow=true
      sun.shadow.mapSize.set(2048,2048)
      Object.assign(sun.shadow.camera,{left:-23,right:23,top:17,bottom:-17,near:.2,far:53})
      sun.shadow.bias=-.00043;sun.shadow.normalBias=.022
      this.scene.add(sun,sun.target)
      const rim=new T.DirectionalLight(0xc6e5ff,.59)
      rim.position.set(0,4,8);this.scene.add(rim)
      this.world=buildWorld(this.scene,this.renderer)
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
      const img=new Image();img.src='./art/'+name+'.webp';this.art[name]=img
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
        model.update(u,t,sim,this.snap,dt)
      }
      this.world(t)
      this.renderer.render(this.scene,this.camera)
    }else this.drawSprites(c,units,sim)
    this.snap=false
    this.drawTactics(c,units,s,sim)
    for(const shot of s.shots)this.drawShot(c,this.interp(shot,f),units)
    for(const e of s.events){combatFx(this,c,e,sim);this.drawEvent(c,e,sim)}
    this.effectTime=sim
    const labels=[]
    for(const u of units.filter(u=>u.hp&&u.kind!=='hero'))this.drawBar(c,u,s,labels)
    for(const u of units.filter(u=>u.hp&&u.kind==='hero'))this.drawBar(c,u,s,labels)
  }
  drawSprites(c,units,sim){
    const a=this.art
    c.fillStyle='#0b2931';c.fillRect(0,0,this.w,this.h)
    const [ox,oy]=this.screen(0,0),[xx,xy]=this.screen(1,0),[zx,zy]=this.screen(0,1)
    if(a.arena.naturalWidth){
      c.save();c.transform(xx-ox,xy-oy,zx-ox,zy-oy,ox,oy)
      c.drawImage(a.arena,-23.5,-10.4,47,21.67);c.restore()
    }
    for(const u of [...units].sort((a,b)=>this.screen(a.x,a.z)[1]-this.screen(b.x,b.z)[1])){
      if(!u.hp)continue
      const [x,y]=this.screen(u.x,u.z),h=u.kind==='hero',tower=u.kind==='tower'
      const size=this.unit*(h?2.51:tower?4.4:1.32), row=u.side==='blue'?0:1
      const col=h?(sim-Math.max(u.attackAt,u.castAt)<.26?2:u.walking?1:0):tower?0:u.kind==='melee'?1:2
      const img=h?a[u.role==='warrior'?'duelist':u.role]:a.guards
      if(!img.naturalWidth)continue
      c.save();c.translate(x,y)
      c.beginPath();c.ellipse(0,0,size*.27,size*.083,0,0,TAU);c.fillStyle='#00151a80';c.fill()
      c.scale(u.dx<0?-1:1,1)
      const cuts=img===a.duelist?[0,477,945,1536]:[0,512,1024,1536]
      c.drawImage(img,cuts[col],512*row,cuts[col+1]-cuts[col],512,-size*.51,-size*.93,size,size)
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
        const from=this.screen(tower.x,0,3.7),to=this.screen(h.x,h.z,1.18)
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
  drawBar(c,u,s,labels){
    const scale=clamp(this.unit/41,.62,1.18),pal=palette[u.side]
    const h=u.kind==='hero', tower=u.kind==='tower'
    const ht=this.is3d?(this.models.get(u.id)?.top||1.4):(h?3.8:tower?6.54:1.84)
    let [x,y]=this.screen(u.x,u.z,ht+(this.is3d&&h?.24:0))
    if(x<0||x>this.w||y>this.h+20)return
    x=Math.round(x)
    y=Math.round(y-(tower?10:h?12:4)*scale)
    if(!h&&!tower){
      const width=Math.round((u.kind==='cannon'?38:29)*scale)
      roundedHealth(c,x-width/2,y,width,3,pal.bar,u.hp/u.maxHp)
      return
    }
    if(tower){
      let w=Math.round(84*scale)
      const top=this.w>960?102:82
      if(y<top&&x<this.w*.88&&x>this.w*.12){
        const [bx,by]=this.screen(u.x,u.z)
        y=by+this.unit*1.26;x=bx
      }else y=Math.max(14,y)
      roundedHealth(c,x-w/2,y,w,6,pal.bar,u.hp/u.maxHp,6)
      const center=x-w/2-6
      path(c,[[center-6,y-3],[center,y-5],[center+6,y-3],[center+5,y+6],[center,y+10],[center-5,y+6]],'#e1ebef',1,true,pal.bar)
      return
    }
    const w=Math.round(85*scale),r=9*scale
    for(const [px,py] of labels)if(Math.abs(px-x)<w+21&&Math.abs(py-y)<33)y=py-38
    y=Math.max(35,y)
    labels.push([x,y])
    const a=Math.round(x-w/2),levelX=a+1
    box(c,a,y-1,w+10,13,3,'#08131fe8')
    const part=u.hp/u.maxHp
    let trail=this.hpTrail[u.side]
    if(!trail||trail.max!==u.maxHp||this.effectTime<trail.at||part>trail.part){
      trail=this.hpTrail[u.side]={max:u.maxHp,part,from:part,at:this.effectTime}
    }
    const progress=clamp((this.effectTime-trail.at-.11)/.37,0,1)
    const edge=trail.part+(trail.from-trail.part)*(1-progress)**2
    if(part<trail.part)Object.assign(trail,{part,from:edge,at:this.effectTime})
    roundedHealth(c,a+5,y+1,w+2,6,pal.bar,part,Math.round(u.maxHp/300))
    if(edge>part+.002)box(c,a+5+(w+2)*part,y+1,(w+2)*(edge-part),6,.5,progress<.28?'#fff2c7':'#ffae65')
    if(u.shield)box(c,a+7,y+1,Math.min(w*u.shield/u.maxHp,w),6,.5,'#fbfdff')
    box(c,a+6,y+9,w*u.energy/100,2,1,'#86dff9')
    c.beginPath();c.arc(levelX,y+5,r+1.5,0,TAU);c.fillStyle='#0d141d';c.fill()
    c.strokeStyle='#dfc893';c.lineWidth=1.25;c.stroke()
    txt(c,u.level,levelX,y+5,11.5*scale,'#ffefc7',750)
    let title=s.players?.[u.side]||u.side
    if(title.length>16)title=title.slice(0,15)+'…'
    if(u.recall)title='回城 '+u.recall.toFixed(1)+'s'
    else if(u.root)title='定身'
    txt(c,title,x,y-10*scale,Math.round(13*scale),u.root?'#eec9ff':'#fff',700,3)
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
      const start=p.kind==='tower'?3.66:p.kind==='hero'?1.45:.92
      h=end+(start-end)*f+Math.sin(f*Math.PI)*.34
      rad=p.kind==='tower'?17:p.kind==='hero'?9:6
    }else if(p.kind==='pierce'){rad=21;h=1.19}
    else return
    const [x,y]=this.screen(p.x,p.z,h)
    const tail=this.screen(p.x-dx*rad*.073,p.z-dz*rad*.073,h)
    const col=palette[p.side].css
    c.save();c.globalCompositeOperation='lighter'
    const grad=c.createLinearGradient(...tail,x,y)
    grad.addColorStop(0,col+'00');grad.addColorStop(1,col)
    path(c,[tail,[x,y]],grad,rad*.38)
    orb(c,x,y,col,rad*1.12)
    if(p.kind==='hero'||p.kind==='pierce'){
      const a=Math.atan2(y-tail[1],x-tail[0])
      const ranger=this.data.config.hero==='ranger'
      c.save();c.translate(x,y);c.rotate(a)
      const l=clamp(this.unit/48,.65,1.55)*(p.kind==='pierce'?1.51:1)
      c.scale(l,l)
      if(ranger){
        path(c,[[8,0],[-5,-5],[-3,-1],[-22,-1],[-28,-4],[-24,0],[-28,4],[-22,1],[-3,1],[-5,5]],col,.7,true,'#ffe9ab')
        path(c,[[-23,0],[-48,0]],'#ffcb6170',1.6)
      }else{
        c.rotate(p.id+this.t*7.3)
        path(c,[[0,-12],[3,-3],[9,0],[3,3],[0,12],[-3,3],[-9,0],[-3,-3]],'#ffe4ff',1.3,true,col)
        orb(c,0,0,'#d08dff',14)
      }
      c.restore()
    }
    if(p.kind==='pierce'){
      const a=Math.atan2(y-tail[1],x-tail[0])
      c.beginPath();c.arc(x-14*Math.cos(a),y-14*Math.sin(a),17,a-1.25,a+1.25)
      c.strokeStyle='white';c.lineWidth=2.6;c.stroke()
    }
    c.restore()
  }
  drawEvent(c,e,sim){
    const t=sim-e.time
    if(t<0||t>1.04||!Number.isFinite(e.x))return
    const col=palette[e.side]?.css||'#ffffff'
    const [x,y]=this.screen(e.x,e.z,1.04)
    c.save()
    c.globalAlpha=clamp((.96-t)*2,0,1)
    if(e.type==='hit'){
      if(t<.16){c.globalAlpha=1-t/.16;orb(c,x,y,'#fff6ba',14)}
      if(this.numbers&&e.shield&&t<.58&&e.kind==='hero'){
        c.globalAlpha=clamp((.58-t)*3.9,0,1)
        txt(c,'护盾 −'+Math.round(e.shield),x-12+21*t,y-43-56*t,13,'#b8f4ff',760,3)
      }
      if(this.numbers&&e.amount&&t<.68){
        c.globalAlpha=clamp((.68-t)*2.7,0,1)
        const emph=e.heavy||e.lethal
        const pop=1+Math.sin(Math.min(1,t/.15)*Math.PI)*.33
        const side=(e.id%2?1:-1)
        txt(c,(emph?'✦ ':'')+'−'+e.amount,x+side*(16+47*t),y-14-61*t,(emph?22:e.kind==='hero'?17:12)*pop,e.kind==='hero'?'#ffb37a':'#fff',800,3)
      }
    }else if(['cs','level','drop'].includes(e.type)){
      if(e.type!=='drop'||this.numbers&&e.gold)txt(c,e.type==='level'?'Lv.'+e.level:'+'+e.gold+'g',x,y-22-t*50,e.type==='drop'?11:16,e.type==='level'?'#fff9cc':'#ffdc76',740,3)
    }else if(e.type==='cast'||e.type==='slash'){
      if(t<.35&&!(e.hero||e.role==='warrior')){
        const f=t/.35,cast=e.type==='cast'
        const to=this.screen(e.tx,e.tz,1)
        c.globalAlpha=(1-f)*.89
        c.globalCompositeOperation='lighter'
        if(cast&&e.role==='warrior'&&e.key==='q'){
          path(c,[[x,y],to],col,16*(1-f))
          path(c,[[x,y],to],'#efffff',3*(1-f))
        }else if(!cast||e.role==='warrior'){
          const a=Math.atan2(to[1]-y,to[0]-x),r=(cast?2.13:e.hero?1.39:.81)*this.unit
          c.translate(x,y);c.scale(1,.78)
          c.beginPath()
          c.arc(0,0,r*(.6+.42*f),a-1.7+1.1*f,a-.12+1.8*f+(e.key==='e'?3.48:0))
          c.lineWidth=(1-f)*(cast?14:5);c.strokeStyle=col;c.stroke()
          c.lineWidth=1.9;c.strokeStyle='white';c.stroke()
        }else orb(c,x,y,col,46*(1-f))
      }
    }else if(['impact','tower','kill','execute','revive'].includes(e.type)){
      const r=e.r||1.7,f=t/.93
      c.globalCompositeOperation='lighter'
      c.globalAlpha=clamp(1-f,0,1)
      this.circle(c,e.x,e.z,r*(.52+.67*f),col,col+'25',3)
      if(e.type!=='impact'){
        const g=c.createLinearGradient(x,y-167,x,y);g.addColorStop(0,col+'00');g.addColorStop(1,col+'aa')
        c.fillStyle=g;c.fillRect(x-14,y-167,28,187)
      }
      for(let k=0;k<24;k++){
        const d=r*Math.sin(f*2)*((k%4+2)/5)
        const [a,b]=this.screen(e.x+Math.cos(k*2.4)*d,e.z+Math.sin(k*2.4)*d,.5+Math.sin(f*3.14)*(k%5)*.53)
        orb(c,a,b,col,4+(k%6))
      }
    }
    c.restore()
  }
}
