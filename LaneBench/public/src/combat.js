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
function bloom(c,x,y,r,color,alpha=1){
  const g=c.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,'#fff');g.addColorStop(.21,color+'cf');g.addColorStop(1,color+'00')
  const a=c.globalAlpha;c.globalAlpha*=alpha
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);c.globalAlpha=a
}
function arc(c,x,y,a,r,spread,start,life,color,ws){
  c.save();c.translate(x,y);c.scale(1,.76);c.rotate(a)
  const end=-spread*.6+spread*Math.min(1,start*4.1)
  const tail=end-spread*clamp((1-life)*2.44,.12,1)
  const grad=c.createLinearGradient(Math.cos(tail)*r,Math.sin(tail)*r,Math.cos(end)*r,Math.sin(end)*r)
  grad.addColorStop(0,color+'05');grad.addColorStop(.75,color+'e0');grad.addColorStop(1,'white')
  const angles=32
  c.beginPath()
  for(let i=0;i<=angles;i++){
    const k=i/angles,t=tail+(end-tail)*k,d=r+Math.sin(k*Math.PI)*ws*.28
    c.lineTo(d*Math.cos(t),d*Math.sin(t))
  }
  for(let i=angles;i>=0;i--){
    const k=i/angles,t=tail+(end-tail)*k,d=r-Math.sin(k*Math.PI)*ws
    c.lineTo(d*Math.cos(t),d*Math.sin(t))
  }
  c.closePath();c.fillStyle=grad;c.fill()
  c.beginPath();c.arc(0,0,r+ws*.14,tail,end);c.lineWidth=Math.max(1,ws*.11);c.strokeStyle='#fff7d9';c.stroke()
  bloom(c,r*Math.cos(end),r*Math.sin(end),ws*1.49,color)
  c.restore()
}
export function combatFx(view,c,e,sim){
  const age=sim-e.time,scale=view.unit
  if(age<0||age>.92||e.x===undefined)return
  const col=e.side?team(e.side).css:'#fff4a0'
  const [x,y]=view.screen(e.x,e.z,e.kind==='hero'?1.26:e.kind==='tower'?1.7:.88)
  c.save();c.globalCompositeOperation='lighter'
  if(e.type==='hit'&&age<.46){
    const isHero=e.kind==='hero',huge=e.heavy||e.lethal
    const p=age/(huge?.46:.32),volume=(huge?1.66:isHero?1.18:.78)*scale
    const angle=Math.atan2((e.dz||0)*.8-(e.dx||0)*.31,e.dx||1)
    const hue=e.shield?'#87caff':e.source==='tower'?'#ff7149':'#ffb845'
    if(p<.38){
      c.globalAlpha=clamp(1-p/.38,0,1)
      bloom(c,x,y,volume*.95,hue,.84)
      c.save();c.translate(x,y);c.rotate(angle+.72)
      for(let i=0;i<4;i++){
        c.rotate(Math.PI/2);c.beginPath();c.moveTo(-volume*.11,0);c.lineTo(0,volume*(i%2?.38:.77));c.lineTo(volume*.1,0)
        c.fillStyle='#fff3ba';c.fill()
      }
      c.restore()
    }
    c.globalAlpha=Math.max(0,1-p)**1.32
    for(let i=0;i<(huge?24:isHero?14:7);i++){
      const a=angle+(rand(e.id+i)-.5)*(i%3?TAU:2.4)
      const velocity=(.36+rand(e.id+i*.71)*1.18)*volume
      const d=(1-Math.exp(-p*4.35))*velocity
      const dx=Math.cos(a),dy=Math.sin(a)*.82
      const length=velocity*.21*(1-p),fall=p*p*volume*.42
      line(c,x+d*dx,y+d*dy+fall,x+(d-length)*dx,y+(d-length)*dy+fall,i%3?hue:'#fffad2',1.04+rand(i)*2.48)
    }
  }
  if((e.type==='slash'&&e.hero||e.type==='cast'&&e.role==='warrior')&&age<.4){
    const [tx,ty]=view.screen(e.tx,e.tz,1)
    const p=age/.4,a=Math.atan2(ty-y,tx-x)
    c.globalAlpha=Math.max(0,1-p)**1.6
    if(e.key==='q'){
      const speed=Math.min(1,age/.14),dx=(tx-x)*speed,dy=(ty-y)*speed
      for(let i=-1;i<=1;i++){
        const xx=x+i*scale*.23*Math.sin(a),yy=y-i*scale*.2*Math.cos(a)
        const bright=c.createLinearGradient(xx,yy,xx+dx,yy+dy)
        bright.addColorStop(0,col+'00');bright.addColorStop(1,i?col:'#fff')
        line(c,xx,yy,xx+dx,yy+dy,bright,i?3:scale*.15)
      }
      bloom(c,x+dx,y+dy,.77*scale,col)
    }else{
      const r=scale*(e.key==='r'?2.55:e.key==='e'?2.04:1.54)
      arc(c,x,y,a,r,2.43,p,p,col,r*.165)
      if(e.key==='e'||e.key==='r')arc(c,x,y,a+(e.key==='r'?.29:3.14),r*.8,2.91,p,p,'#fff1c7',r*.11)
    }
  }
  if(e.type==='impact'&&age<.66){
    const p=age/.66
    c.globalAlpha=(1-p)**1.58
    const radius=e.r*scale
    if(e.role==='mage'){
      bloom(c,x,y,radius*.93,'#a783ff')
      if(e.key==='r')line(c,x-20,y-radius*2.5,x,y,'#ceaeff',Math.max(2,(1-p)*radius*.24))
    }
    for(let i=0;i<19;i++){
      const a=TAU*i/19,dx=Math.cos(a)*radius,dz=Math.sin(a)*radius*.74
      const k=1-Math.exp(-6*p)
      line(c,x+dx*.65*k,y+dz*.65*k,x+dx*k,y+dz*k,col,1.5+(i%4))
    }
  }
  if(['kill','cs','drop'].includes(e.type)&&age<.55){
    const p=age/.55,count=e.type==='kill'?24:9,scale2=scale*(e.type==='kill'?1.56:.68)
    c.globalAlpha=(1-p)*.85
    for(let k=0;k<count;k++){
      const a=k/count*TAU,d=(p+.21)*scale2
      bloom(c,x+Math.cos(a)*d,y+Math.sin(a)*d*.67-p*scale2,5.56,e.type==='cs'?'#ffd071':col)
    }
  }
  c.restore()
}
export function zoneFx(view,c,z,sim){
  const p=clamp(1-z.delay/z.duration,0,1)
  const col=team(z.side).css
  const [x,y]=view.screen(z.x,z.z)
  const r=z.r*view.unit
  c.save();c.globalCompositeOperation='lighter'
  if(z.role==='ranger'){
    for(let k=0;k<11;k++){
      const u=clamp(p*1.4-(k%4)*.118,0,1),tx=x+r*Math.cos(k*2.4)*Math.sqrt((k+.1)/12),ty=y+.69*r*Math.sin(k*2.4)*Math.sqrt((k+.1)/12)
      const dx=(1-u)*r*.55,dy=(1-u)*r*2.91
      c.globalAlpha=u*.8
      line(c,tx-dx,ty-dy,tx-dx-11,ty-dy-52,col,2.1)
      bloom(c,tx-dx,ty-dy,8,'#ffdd94')
    }
  }else if(z.key==='r'){
    c.globalAlpha=p
    bloom(c,x-r*.41*(1-p),y-r*3.35*(1-p),r*.63,'#b78aff')
    line(c,x-r*.41*(1-p),y-r*3.35*(1-p),x-r*.41*(1-p)-r*.16,y-r*3.35*(1-p)-r*1.1,'#d4b6ff',r*.105)
  }else{
    c.translate(x,y);c.scale(1,.78);c.rotate(sim*2.4)
    c.globalAlpha=.84
    for(let k=0;k<6;k++){
      const a=k*TAU/6
      line(c,r*Math.sin(a),r*Math.cos(a),r*Math.sin(a+2.09),r*Math.cos(a+2.09),col,1.3)
    }
  }
  c.restore()
}
