import {clamp} from './rules.js'
import {team} from './sculpt.js'

// A short presentation buffer separates wall-clock transport jitter from animation.
// No prediction changes a decision, collision, cooldown or hit.
export class MotionBuffer{
  constructor(){this.buf=[];this.sim=0;this.last=0;this.slow=0}
  push(state,reset){
    const tail=this.buf.at(-1)
    if(reset||!tail||state.phase!=='running'||state.speed!==tail.speed||state.phase!==tail.phase){
      this.buf=[state];this.sim=state.time;this.last=state.time-.001;this.slow=0
      return
    }
    if(state.time===tail.time)this.buf[this.buf.length-1]=state
    else this.buf.push(state)
    if(this.buf.length>12)this.buf.shift()
  }
  sample(dt,onImpact){
    const newest=this.buf.at(-1),speed=newest.speed||1
    const interactive=speed===1&&(newest.config?.blue==='human'||newest.config?.red==='human')
    const delay=newest.replay ? .026 : interactive ? .034 : .062
    if(newest.phase==='running'&&this.buf.length>1){
      const drift=(newest.time-this.sim)/speed-delay
      const rate=clamp(1+drift*3.5,.87,1.17)
      this.sim=Math.min(newest.time,Math.max(this.buf[0].time,this.sim+dt*speed*rate*(this.slow>0?.29:1)))
      this.slow-=dt
      if(newest.time-this.sim>.29*speed)this.sim=newest.time-delay*speed
    }else if(newest.phase!=='running')this.sim=newest.time
    while(this.buf.length>2&&this.buf[1].time<=this.sim)this.buf.shift()
    const from=this.buf[0],to=this.buf[1]||from
    const delta=(to.time-from.time)||.001
    const f=clamp((this.sim-from.time)/delta,0,1)
    if(this.sim>this.last){
      for(const e of to.events)if(e.time>this.last&&e.time<=this.sim){
        if(e.type==='hit'&&e.kind==='hero'&&e.heavy&&speed===1)this.slow=.038
        if(onImpact)onImpact(e)
      }
      this.last=this.sim
    }
    return {from,to,f,sim:this.sim}
  }
}
export function soundCue(e){
  const variant=((e.id||0)%5)*.034
  if(e.type==='launch')return e.role==='ranger'?['arrow',.55,1.41+variant]:['spell',.48,1.58+variant]
  if(e.type==='hit'&&e.kind==='hero'){
    return e.heavy||e.lethal?['heavy',.86,1.07+variant]:['impact',.65,1.1+variant]
  }
  if(e.type==='hit'&&e.hero)return ['impact',.24,1.39+variant]
  if(e.type==='slash'&&e.hero)return ['slash',.81,.91+variant]
  if(e.type==='cast'){
    if(e.role==='warrior')return ['slash',.92,e.key==='r'?.58:.77+variant]
    if(e.role==='ranger')return ['arrow',1.13,.95+variant]
    return ['spell',1.45,.84+variant]
  }
  if(e.type==='impact')return [e.key==='r'?'heavy':'spell',e.key==='r'?.58:1.26,1.34+variant]
  if(e.type==='cs')return ['crystal',1.42,1.63+variant]
  if(e.type==='tower'||e.type==='kill')return ['heavy',.87,.89]
  if(e.type==='finish')return ['crystal',2.57,.91]
  if(e.type==='level'||e.type==='go')return ['crystal',2.28,1.07]
  return null
}
export class CombatAudio{
  constructor(){this.enabled=false;this.buffer={};this.last={}}
  async enable(on){
    if(!on){this.enabled=false;return this.context?.suspend()}
    const ctx=this.context??=new AudioContext({latencyHint:'interactive'})
    await ctx.resume()
    if(!this.mix){
      this.mix=ctx.createDynamicsCompressor()
      this.mix.threshold.value=-12;this.mix.knee.value=10;this.mix.ratio.value=4
      this.mix.attack.value=.0015;this.mix.release.value=.11
      this.mix.connect(ctx.destination)
    }
    const load=this.loading??=Promise.all(['slash','impact','arrow','crystal','spell','heavy'].map(async key=>{
      const r=await fetch('/sfx/'+key+'.wav')
      this.buffer[key]=await ctx.decodeAudioData(await r.arrayBuffer())
    }))
    await load
    this.enabled=true
  }
  event(e){
    if(!this.enabled)return
    const cue=soundCue(e)
    if(!cue)return
    const [id,gain,rate]=cue,ctx=this.context,t=ctx.currentTime
    if(t-(this.last[id]??-1)<(id==='heavy'?.21:.064))return
    this.last[id]=t
    const s=ctx.createBufferSource(),g=ctx.createGain(),pan=ctx.createStereoPanner()
    s.buffer=this.buffer[id];s.playbackRate.value=rate
    g.gain.value=gain*.65
    pan.pan.value=clamp((e.x||0)*.05,-.65,.65)
    s.connect(g);g.connect(pan);pan.connect(this.mix);s.start()
  }
}

const TAU=2*Math.PI
function rand(id){const a=Math.sin(id*4713.312)*13853.299;return a-Math.floor(a)}
function line(c,x,y,x2,y2,color,w){
  c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.stroke()
}
function burst(c,x,y,r,angle,color,count=5){
  c.save()
  c.translate(x,y);c.rotate(angle)
  c.beginPath()
  for(let i=0;i<count*2;i++){
    const theta=Math.PI*i/count,d=i%2?r*.354:r*(1-.236*(i%3))
    c.lineTo(Math.cos(theta)*d,Math.sin(theta)*d)
  }
  c.closePath();c.fillStyle=color;c.fill()
  c.restore()
}

export function dust(c,x,y,r){
  c.fillStyle='#ba4c3b77'
  c.beginPath();c.ellipse(x+.18*r,y+.31*r,r*1.29,r*.416,0,0,TAU);c.fill()
  for(const [dx,dy,k] of [[-.625,0,.547],[0,-.458,.869],[.719,-.06,.505]]){
    const xx=x+dx*r,yy=y+dy*r
    c.fillStyle='#ffd8ab';c.beginPath();c.arc(xx,yy,r*k,0,TAU);c.fill()
    c.fillStyle='#fff1cf';c.beginPath();c.arc(xx-r*k*.078,yy-r*k*.19,r*k*.821,0,TAU);c.fill()
  }
}

// A single stroke per simulated projectile. The tip is the current position,
// including for a piercing shot that has already passed through an enemy.
export function bolt(c,x,y,angle,size,color,arrow=false){
  c.save();c.translate(x,y);c.rotate(angle);c.scale(size,size)
  c.shadowColor=color;c.shadowBlur=Math.min(12,size*.84)
  c.fillStyle=color;c.beginPath()
  c.moveTo(-3.47,0)
  c.quadraticCurveTo(-1.48,-.951,-.066,-.958)
  c.bezierCurveTo(1.45,-.865,1.42,.865,-.066,.958)
  c.quadraticCurveTo(-1.48,.951,-3.47,0);c.fill()
  c.shadowBlur=0;c.fillStyle='#fffef8';c.beginPath()
  if(arrow){
    c.moveTo(.821,0);c.lineTo(-.58,-.561);c.lineTo(-.413,-.145)
    c.lineTo(-2.766,0);c.lineTo(-.413,.145);c.lineTo(-.58,.561)
  }else c.ellipse(.081,0,.732,.591,0,0,TAU)
  c.fill();c.restore()
}

function slash(c,r,angle,t,color){
  c.save();c.rotate(angle+(t-.32)*.691);c.scale(r,r*.851)
  for(const [size,fill] of [[1,color],[.939,'#fffef7']]){
    c.save();c.scale(size,size);c.fillStyle=fill;c.beginPath()
    c.moveTo(.093,-.924)
    c.quadraticCurveTo(.777,-.774,1.06,.02)
    c.quadraticCurveTo(.833,.698,.052,.97)
    c.quadraticCurveTo(.326,.721,.417,.522)
    c.lineTo(.181,.543)
    c.quadraticCurveTo(.883,.079,.179,-.536)
    c.lineTo(.449,-.503);c.quadraticCurveTo(.36,-.683,.093,-.924)
    c.fill();c.restore()
  }
  c.restore()
}

export function combatFx(view,c,e,sim){
  const age=sim-e.time,scale=view.unit
  if(age<0||age>.88||!Number.isFinite(e.x))return
  const color=e.side?team(e.side).css:'#ffee6a'
  const [x,y]=view.screen(e.x,e.z,e.kind==='hero'?1.166:e.kind==='tower'?1.769:.873)
  c.save()
  if(e.type==='hit'&&age<.305){
    const p=age/.305,big=e.lethal||e.heavy
    const r=scale*(big?.965:e.kind==='hero'?.638:.437)
    const hue=e.shield?'#8fffff':'#ffe533'
    c.globalAlpha=clamp((1-p)*1.526,0,1)
    if(p<.591){
      burst(c,x,y,r*(1-p),.726,hue,6)
      burst(c,x,y,r*.561*(1-p),.162,'#fffbee')
    }
    for(let k=0;k<(big?7:4);k++){
      const a=k*2.42+rand(e.id+k)*.417,d=r*(.604+p*.855)
      burst(c,x+d*Math.cos(a),y+d*Math.sin(a),r*(.481-.307*p),a,k%2?hue:'#fff8bd',3)
    }
  }else if((e.type==='slash'||e.type==='cast'&&e.role==='warrior')&&age<.327){
    const [tx,ty]=view.screen(e.tx,e.tz,1)
    const p=age/.327,a=Math.atan2(ty-y,tx-x)
    c.globalAlpha=clamp((1-p)*1.436,0,1)
    if(e.key==='q'){
      const u=Math.min(1,age/.14),dx=(tx-x)*u,dy=(ty-y)*u
      for(let i=-1;i<=1;i++){
        const xx=x+i*scale*.27*Math.sin(a),yy=y-i*scale*.221*Math.cos(a)
        line(c,xx+dx*p,yy+dy*p,xx+dx,yy+dy,i?color:'#fff9db',scale*(i?.086:.157)*(1-p))
      }
      burst(c,x+dx,y+dy,scale*.517,a,color)
    }else{
      c.translate(x,y)
      const r=scale*(e.key==='r'?2.56:e.key==='e'?2.073:e.hero?1.51:.766)*(.88+.29*p)
      slash(c,r,a,p,color)
      if(e.key==='e')slash(c,r,a+Math.PI,p,color)
    }
  }else if(e.type==='impact'&&age<.529){
    const p=age/.529,r=e.r*scale
    c.globalAlpha=clamp((1-p)*1.283,0,1)
    if(e.role==='mage'&&e.key==='r'){
      line(c,x-20,y-r*2.5,x,y,color,r*.179*(1-p))
      line(c,x-20,y-r*2.5,x,y,'#ffffeb',r*.09*(1-p))
    }
    for(let i=0;i<8;i++){
      const a=TAU*i/8,k=r*(.61+.53*p)
      burst(c,x+Math.cos(a)*k,y+Math.sin(a)*k*Math.sin(view.pitch),r*.203*(1-p),a,i%2?color:'#fff7c6',4)
    }
  }else if(['kill','execute','cs','drop','tower','revive'].includes(e.type)&&age<.682){
    const p=age/.682,small=e.type==='cs'||e.type==='drop'
    const d=scale*(small?.731:1.76)
    c.globalAlpha=clamp((1-p)*1.9,0,1)
    for(let k=0;k<(small?4:8);k++){
      const a=k*2.399,r=(p+.129)*d
      const tx=x+Math.cos(a)*r,ty=y+Math.sin(a)*r*.653-p*d
      if(k%2)burst(c,tx,ty,d*(1-p)*.251,a,small?'#fff03a':color,4)
      else dust(c,tx,ty,d*(1-p)*.319)
    }
  }
  c.restore()
}

export function zoneFx(view,c,z,sim){
  const p=clamp(1-z.delay/z.duration,0,1)
  const color=team(z.side).css,[x,y]=view.screen(z.x,z.z)
  const r=z.r*view.unit
  c.save()
  if(z.role==='ranger'){
    for(let k=0;k<8;k++){
      const u=clamp(p*1.37-(k%4)*.109,0,1),tx=x+r*Math.cos(k*2.4)*Math.sqrt((k+.1)/9),ty=y+Math.sin(view.pitch)*r*Math.sin(k*2.4)*Math.sqrt((k+.1)/9)
      c.globalAlpha=u*.859
      bolt(c,tx-(1-u)*r*.517,ty-(1-u)*r*2.89,1.39,view.unit*.159,color,true)
    }
  }else if(z.key==='r'){
    c.globalAlpha=p
    bolt(c,x-r*.41*(1-p),y-r*3.35*(1-p),1.455,r*.252,color)
  }else{
    c.translate(x,y);c.scale(1,Math.sin(view.pitch));c.rotate(sim*2.4)
    c.globalAlpha=.83
    for(let k=0;k<4;k++){
      const a=k*TAU/4
      burst(c,r*Math.sin(a),r*Math.cos(a),r*.216,a,color,4)
    }
  }
  c.restore()
}
