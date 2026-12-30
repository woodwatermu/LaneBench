// Small procedural mesh kit. Static sub-parts are baked into a single colored
// mesh per animated joint so the articulated units stay inexpensive to draw.
import * as T from '../vendor/three.module.min.js'
export const team=side=>side==='blue'?
  {deep:0x0e3189,mid:0x216afc,light:0x52dfff,core:0xd6ffff,css:'#61d5ff',bar:'#278ffe'}:
  {deep:0x98153b,mid:0xf23750,light:0xff7769,core:0xffebc1,css:'#ff8181',bar:'#f44a5e'}
const gold=0xf5c366, bright=0xffecad, bronze=0x9f6324, dark=0x16263d, steel=0x667e93, silver=0xe3eff4
const up=new T.Vector3(0,1,0), geoCache=new Map()
const paint=new T.MeshStandardMaterial({vertexColors:true,roughness:.68,metalness:.13,side:T.DoubleSide})
const glow=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
const matte=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
export const group=(parent,x=0,y=0,z=0)=>{
  const g=new T.Group()
  g.position.set(x,y,z)
  if(parent)parent.add(g)
  return g
}
function geo(key,factory){
  if(!geoCache.has(key)){
    const g=factory()
    geoCache.set(key,g.index?g.toNonIndexed():g)
  }
  return geoCache.get(key)
}
const cube=geo('box',()=>new T.BoxGeometry(1,1,1))
const v=new T.Vector3(),m=new T.Matrix4(),nm=new T.Matrix3(),pos=new T.Vector3(),sz=new T.Vector3(),q=new T.Quaternion(),euler=new T.Euler(),color=new T.Color()
export class Sculpt {
  constructor(){this.p=[];this.n=[];this.c=[]}
  add(g,c,x,y,z,w,h,d,rot=[0,0,0]){
    if(Array.isArray(rot))q.setFromEuler(euler.set(rot[0]||0,rot[1]||0,rot[2]||0))
    else q.copy(rot)
    m.compose(pos.set(x,y,z),q,sz.set(w,h,d))
    nm.getNormalMatrix(m)
    color.set(c)
    const p=g.attributes.position,n=g.attributes.normal
    for(let i=0;i<p.count;i++){
      v.fromBufferAttribute(p,i).applyMatrix4(m)
      this.p.push(v.x,v.y,v.z)
      v.fromBufferAttribute(n,i).applyNormalMatrix(nm)
      this.n.push(v.x,v.y,v.z)
      this.c.push(color.r,color.g,color.b)
    }
    return this
  }
  box(c,x,y,z,w,h,d,r){return this.add(cube,c,x,y,z,w,h,d,r)}
  cyl(c,x,y,z,rt,rb,h,count=10,r=[0,0,0],depth=1){
    const ratio=+(rt/rb).toFixed(3)
    return this.add(geo('c'+count+':'+ratio,()=>new T.CylinderGeometry(ratio,1,1,count)),c,x,y,z,rb,h,rb*depth,r)
  }
  orb(c,x,y,z,a,b=a,d=a,r=[0,0,0],detail=1){
    return this.add(geo('o'+detail,()=>new T.IcosahedronGeometry(1,detail)),c,x,y,z,a,b,d,r)
  }
  ring(c,x,y,z,a,b,rx=Math.PI*.5,ry=0,rz=0,n=20){
    const r=+(b/a).toFixed(3)
    return this.add(geo('r'+n+':'+r,()=>new T.TorusGeometry(1,r,5,n)),c,x,y,z,a,a,a,[rx,ry,rz])
  }
  beam(c,a,b,r,t=r,count=7){
    const start=new T.Vector3(...a),end=new T.Vector3(...b),mid=start.clone().lerp(end,.5)
    const rot=new T.Quaternion().setFromUnitVectors(up,end.clone().sub(start).normalize())
    return this.cyl(c,mid.x,mid.y,mid.z,t,r,start.distanceTo(end),count,rot)
  }
  tri(c,a,b,d){
    const n=new T.Triangle(new T.Vector3(...a),new T.Vector3(...b),new T.Vector3(...d)).getNormal(v)
    this.p.push(...a,...b,...d);color.set(c)
    for(let i=0;i<3;i++){this.n.push(n.x,n.y,n.z);this.c.push(color.r,color.g,color.b)}
    return this
  }
  bake(parent,style='lit',shadow=true){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.p,3))
    g.setAttribute('normal',new T.Float32BufferAttribute(this.n,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.c,3))
    const out=new T.Mesh(g,style==='glow'?glow:style==='matte'?matte:paint)
    out.castShadow=shadow&&style!=='glow'
    out.receiveShadow=style!=='glow'
    parent.add(out)
    return out
  }
}
let halo,shade
function fxTexture(shadow=false){
  if(shadow?shade:halo)return shadow?shade:halo
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128
  const ctx=canvas.getContext('2d'),g=ctx.createRadialGradient(64,64,0,64,64,64)
  for(const [p,a] of (shadow?[[0,.82],[.43,.65],[.8,.18],[1,0]]:[[0,1],[.06,.91],[.22,.52],[.5,.19],[.8,.04],[1,0]]))g.addColorStop(p,'rgba(255,255,255,'+a+')')
  ctx.fillStyle=g;ctx.fillRect(0,0,128,128)
  const t=new T.CanvasTexture(canvas)
  if(shadow)shade=t;else halo=t
  return t
}
export function flare(parent,c,x,y,z,size,opacity=.78){
  const sprite=new T.Sprite(new T.SpriteMaterial({map:fxTexture(),color:c,opacity,transparent:true,blending:T.AdditiveBlending,depthWrite:false}))
  sprite.position.set(x,y,z);sprite.scale.set(size,size,1);parent.add(sprite)
  return sprite
}
const shadowGeo=new T.PlaneGeometry(1,1)
const shadowMat=()=>new T.MeshBasicMaterial({color:0x0b1324,transparent:true,opacity:.72,depthWrite:false,map:fxTexture(true)})
let shadowMaterial
export function shadow(parent,r,zr=r){
  const s=new T.Mesh(shadowGeo,shadowMaterial??=shadowMat())
  s.rotation.x=-Math.PI*.5;s.scale.set(r*2,zr*2,1);s.position.y=.035
  parent.add(s);return s
}
export function turret(side){
  const root=group(),c=team(side),s=new Sculpt()
  shadow(root,2.35)
  const levels=[
    [0,.16,1.54,1.45,0x3d535f],[.16,.15,1.46,1.31,0x91adac],[.31,.09,1.35,1.29,gold],
    [.4,.24,1.28,1.13,0x505f6d],[.64,.09,1.17,1.13,bronze],[.73,.10,1.18,1.11,bright],
    [.83,1.05,1.04,.77,dark],[1.88,.19,.82,1.02,steel],[2.07,.12,1.05,1.05,gold],
    [2.19,.15,.99,.88,c.mid],[2.34,.23,.96,.72,steel],[2.57,.08,.8,.8,gold],
    [2.65,.18,.73,.49,c.deep],[2.83,.08,.55,.55,bright]]
  for(const [y,h,a,b,col] of levels)s.cyl(col,0,y+h/2,0,b,a,h,8,[0,Math.PI/8,0])
  for(let i=0;i<8;i++){
    const a=(i+.5)*Math.PI/4,x=Math.sin(a),z=Math.cos(a),r=[0,a,0]
    const vec=(d,h)=>[x*d,h,z*d]
    s.box(0x718c99,x*1.22,.43,z*1.22,.83,.33,.14,r)
    s.box(gold,x*1.29,.47,z*1.29,.18,.19,.045,[0,a,Math.PI/4])
    s.box(c.mid,x*.91,1.34,z*.91,.34,.91,.16,[-.19,a,0])
    s.beam(gold,vec(1.03,.83),vec(.83,1.94),.058,.047,5)
    if(i%2===0){
      s.beam(0xb2c7d1,vec(1.13,.46),vec(1.06,2.08),.31,.24,5)
      s.beam(0x3f5172,vec(1.07,2),vec(1.29,2.87),.23,.17,5)
      s.beam(gold,vec(1.31,2.28),vec(1.43,3.53),.18,0,5)
      s.beam(bright,vec(1.25,2.27),vec(.84,2.67),.14,.08,5)
      s.orb(c.light,x*1.22,2.1,z*1.22,.16,.3,.16,r,0)
    }else{
      s.beam(gold,vec(.88,2.3),vec(1.15,2.88),.17,0,5)
      s.orb(c.mid,x*1.02,1.43,z*1.02,.2,.42,.2,r,0)
    }
  }
  const plinth=s.bake(root)
  const core=group(root,0,3.68,0),cr=new Sculpt()
  cr.cyl(c.mid,0,.38,0,0,.64,1.03,6)
  cr.cyl(c.deep,0,-.48,0,.64,.14,.7,6)
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3,x=.636*Math.sin(a),z=.636*Math.cos(a)
    cr.beam(c.light,[x,-.13,z],[0,.9,0],.043,.015,4)
    cr.beam(c.light,[x,-.13,z],[0,-.97,0],.041,.008,4)
    if(i%2===0)cr.beam(c.core,[x*.85,.08,z*.85],[x*.88,.44,z*.88],.022,.018)
  }
  cr.bake(core)
  const energy=new Sculpt().ring(c.light,0,2.22,0,1.027,.043).ring(c.light,0,2.9,0,.4,.072)
  energy.bake(root,'glow')
  new Sculpt().ring(gold,0,0,0,.83,.04,1.02,0,.4).bake(core)
  const glow=flare(core,c.mid,0,0,0,4.1,.85)
  flare(core,c.light,0,.64,0,1.2)
  const ruins=group(root),r=new Sculpt()
  r.cyl(0x394658,0,.12,0,1.38,1.47,.24,8)
  for(let i=0;i<13;i++)r.orb(i%3?steel:dark,Math.cos(i*2.4)*1.2,.2,Math.sin(i*2.4)*1.17,.39,.19+(i%4)*.1,.36,[.32,i,0],0)
  r.bake(ruins)
  ruins.visible=false
  return {root,top:4.8,update(u,t){
    root.position.set(u.x,0,u.z)
    ruins.visible=!u.hp
    plinth.visible=core.visible=!ruins.visible
    root.children[3].visible=!!u.hp
    core.position.y=3.63+Math.sin(t*2.6)*.09
    core.rotation.y=t*.65+u.heat*.24*t
    glow.material.opacity=.77+.18*Math.sin(t*2.8)
  }}
}
function cloth(s,c,x,w,y,z,len){
  for(let i=0;i<7;i++){
    const a=i/7,b=(i+1)/7
    const at=(n,t)=>[x+(n-.5)*w*(1+t*.72),y-len*t*(.95-.11*Math.cos(n*6.28)),z-len*(.6*t+.13*Math.sin(n*6.28)*t+.24*Math.sin(t*3))]
    for(let j=0;j<3;j++){
      const u=j/3,v=(j+1)/3,col=(i===0||i===6)?gold:(i%3===0?c.deep:c.mid)
      s.tri(col,at(a,u),at(a,v),at(b,v)).tri(col,at(a,u),at(b,v),at(b,u))
    }
    s.tri(gold,at(a,.955),at(a,1),at(b,1))
  }
}
function sword(h,c){
  h.box(dark,0,.01,0,.13,.52,.13).cyl(gold,0,.21,0,.15,.1,.13,6)
  h.box(gold,0,.31,0,.75,.13,.22)
  for(const i of [-1,1]){
    h.beam(bright,[.27*i,.3,0],[.46*i,.56,0],.095,0,5)
    const a=[0,.34,.11*i],b=[-.19,.52,0],e=[.19,.52,0],d=[0,1.96,0]
    h.tri(0xa7deef,a,b,d).tri(silver,a,e,d)
    h.tri(c.mid,[0,.4,.12*i],[-.1,.49,.069*i],[0,1.78,.024*i])
  }
  h.orb(c.light,0,.31,0,.14,.19,.17,[],0)
}
function bow(h,c){
  for(const i of [-1,1]){
    h.beam(gold,[0,0,0],[0,i*.55,.18],.105,.087)
    h.beam(bright,[0,i*.54,.18],[0,i*1.08,-.15],.085,.042)
    h.beam(c.light,[0,i*1.08,-.15],[0,0,-.42],.016,.016,4)
    h.beam(c.mid,[0,i*.41,.14],[0,i*.88,.39],.12,0,4)
  }
  h.beam(gold,[0,0,-.42],[0,0,.72],.025)
  h.beam(silver,[0,0,.58],[0,0,.94],.1,0,5)
}
function staff(h,c){
  h.cyl(gold,0,.24,0,.063,.057,2.16,8)
  h.ring(bright,0,1.25,0,.35,.065,0)
  for(const i of [-1,1])h.beam(gold,[0,.77,0],[.54*i,1.59,0],.106,0,4)
  h.orb(c.light,0,1.3,0,.235,.35,.22,[],0)
}
function face(s,hair,c,role){
  s.orb(0xf5c098,0,.035,.06,.384,.43,.354)
  s.orb(hair,0,.15,-.078,.418,.448,.397)
  for(const k of [-1,1]){
    s.orb(0x292937,k*.14,.035,.389,.042,.068,.027)
    s.box(0x382a32,k*.14,.13,.391,.15,.031,.028,[0,0,k*.18])
    s.beam(hair,[k*.31,.32,.104],[k*.42,-.23,.182],.165,0,6)
    s.beam(gold,[k*.26,.23,.26],[k*.55,.43,-.07],.071,0,4)
    if(role==='ranger')s.beam(0xf0ac85,[k*.298,.01,.018],[k*.573,.188,-.14],.1,0)
  }
  for(let i=0;i<10;i++){
    const a=i*Math.PI/5, x=Math.cos(a),z=Math.sin(a)
    s.beam(hair,[x*.21,.37,z*.21-.06],[x*.46,.27+(i%3)*.102,z*.38-.265],.179,0,5)
  }
  s.beam(hair,[-.05,.39,.25],[-.24,.03,.424],.162,0,6)
  if(role==='mage'){
    s.ring(gold,0,.24,0,.428,.04)
    s.orb(c.light,0,.26,.396,.09,.18,.1,[],0)
    for(let k of [-1,1])s.beam(gold,[0,.21,.435],[k*.41,.71,.16],.085,0,5)
  }
}
function champion(root,side,role){
  const c=team(side),mage=role==='mage',ranger=role==='ranger'
  const hair=mage?0xd1b1ff:ranger?0x9d4126:0xf2f6ff
  const pivot=group(root,0,.99,0)
  const torso=group(pivot),s=new Sculpt()
  s.cyl(dark,0,.24,0,.39,.257,.66,8,[0,.28,0],.73)
  s.cyl(c.mid,0,.32,0,.407,.306,.34,8,[0,.28,0],.74)
  s.cyl(gold,0,.076,0,.335,.331,.12,8,[0,.28,0],.83)
  s.orb(c.light,0,.4,.28,.124,.152,.09,[],0)
  s.ring(c.mid,0,.59,0,.282,.121)
  s.orb(gold,0,.074,.29,.124,.105,.064,[],0)
  for(const k of [-1,1]){
    s.beam(silver,[k*.04,.35,.265],[k*.397,.53,.098],.08,.119,5)
    s.orb(c.deep,k*.408,.51,0,.248,.201,.29)
    s.orb(gold,k*.427,.576,0,.255,.15,.294)
    s.orb(silver,k*.42,.643,0,.226,.12,.26)
    s.beam(c.mid,[k*.405,.658,-.02],[k*.675,.752,-.32],.146,0,5)
    s.beam(gold,[k*.245,.033,0],[k*.402,-.44,-.134],.115,.15,5)
  }
  if(mage){
    s.cyl(c.mid,0,-.38,0,.29,.612,.91,9)
    s.cyl(gold,0,-.788,0,.58,.625,.08,9)
    s.cyl(0xebe1fc,0,-.854,0,.606,.7,.1,9)
  }
  s.bake(torso)
  const head=group(torso,0,.981,0),faceMesh=new Sculpt()
  face(faceMesh,hair,c,role)
  faceMesh.bake(head)
  const tail=group(head,0,.26,-.36),ponytail=new Sculpt()
  ponytail.orb(gold,0,.04,-.005,.139)
  ponytail.beam(hair,[0,.07,-.02],[0,.204,-.378],.117,.21)
  for(let k of [-1,0,1])ponytail.beam(hair,[0,.205,-.38],[k*.21,-.26+k*.193,-.89+k*.14],.181,.016)
  ponytail.bake(tail)
  const cape=group(torso,0,.57,-.18),clothMesh=new Sculpt()
  cloth(clothMesh,c,0,ranger?.65:.77,0,0,mage?1.53:1.24)
  clothMesh.bake(cape)
  const legs=[],arms=[]
  for(const k of [-1,1]){
    const leg=group(pivot,.18*k,-.037,0),l=new Sculpt()
    l.beam(dark,[0,0,0],[k*.093,-.478,.073],.168,.143)
    l.beam(steel,[k*.093,-.405,.073],[k*.139,-.809,0],.15,.105)
    l.orb(gold,k*.099,-.437,.163,.133,.143,.1,[],0)
    l.orb(dark,k*.139,-.817,.079,.148,.131,.245)
    l.bake(leg);legs.push(leg)
    const arm=group(torso,.425*k,.495,0),a=new Sculpt()
    a.beam(c.deep,[0,0,0],[k*.106,-.388,.045],.136,.123)
    a.beam(silver,[k*.106,-.388,.045],[k*.08,-.48,.403],.137,.1)
    a.beam(gold,[k*.08,-.459,.284],[k*.08,-.48,.387],.143,.125)
    a.orb(dark,k*.083,-.49,.414,.14)
    a.bake(arm);arms.push(arm)
  }
  const hand=group(arms[0],-.08,-.48,.422),weapon=new Sculpt()
  if(ranger)bow(weapon,c)
  else if(mage)staff(weapon,c)
  else sword(weapon,c)
  weapon.bake(hand)
  if(mage)flare(hand,c.light,0,1.3,0,1.38,.88)
  else if(!ranger)flare(hand,c.light,0,1.7,0,.855,.62)
  const circle=new Sculpt()
  circle.ring(c.light,0,.065,0,.825,.026,Math.PI/2,0,0,48)
  circle.ring(c.mid,0,.06,0,.871,.013,Math.PI/2,0,0,48)
  circle.bake(root,'glow',false)
  return {top:mage?2.92:2.77,animate(u,t,sim){
    const step=t*12.5, swing=(u.gait||0)*Math.sin(step)
    const age=sim-Math.max(u.attackAt,u.castAt)
    const contact=age>=0&&age<.052
    const recovery=age>=.052&&age<.35?Math.pow(1-(age-.052)/.298,1.65):0
    const strike=contact?1:recovery
    const wind=u.windTarget?Math.min(1,Math.max(0,(sim-u.windStart)/u.windDuration)):0
    const load=wind<.58?Math.sin(wind/.58*1.571):-Math.pow((wind-.58)/.42,1.8)*1.93+1
    const pull=Math.min(1,Math.max(0,load)),attack=Math.max(strike,-load)
    const dip=u.dash?Math.sin(u.dash.elapsed/u.dash.duration*Math.PI):0
    const heavy=u.lastSkill==='r'&&sim-u.castAt<.42
    const prep=u.recall?1:0
    pivot.position.z=.275*attack-.18*pull
    pivot.rotation.x=.13*attack-.1*pull-u.recoil*.34+.44*dip
    pivot.rotation.z=.04*swing+u.recoil*.12-.13*pull+(ranger&&dip?.72*dip:0)
    pivot.position.y=.992+(mage?.155+.066*Math.sin(t*2.1):Math.abs(swing)*.12)+.023*Math.sin(t*3.2)-.13*pull-.18*dip
    torso.rotation.x=.048+u.gait*.148+attack*(heavy?.37:.18)-prep*.19
    torso.rotation.y=-.18+attack*(mage?.43:ranger?.3:1.05)-pull*(ranger?.45:.77)
    head.rotation.y=.15-attack*.52+pull*.51
    tail.rotation.x=(u.gait*.31+dip*.49)+Math.sin(3*t)*.17
    tail.rotation.y=Math.sin(4*t)*.17
    cape.rotation.x=(.04+u.gait*.4+dip*.52)+Math.sin(3*t)*.085
    cape.rotation.y=.12*Math.sin(t*3.5)
    legs[0].rotation.x=.23+.72*swing+.44*attack
    legs[1].rotation.x=-.27-.72*swing-.38*attack
    arms[0].rotation.x=-(ranger?.92:.25)-attack*(ranger?.11:.86)+pull*(ranger?-.15:-.36)-.33*swing-prep*.63
    arms[1].rotation.x=-(ranger?.72:.24)+.4*swing+attack*.25-prep*.6+.38*pull
    arms[1].rotation.y=ranger?-.89-pull*.57:-.2+.22*pull
    hand.rotation.x=mage?.5+attack*1.06-pull*.42:ranger?.91+attack*.15:1.34+attack*1.41-pull*1.2
    hand.rotation.z=ranger?0:mage?.24:.57-attack*.91+.6*pull
    hand.rotation.y=ranger?0:-.4-pull*.52
  }}
}
function minion(root,side,kind) {
  const c=team(side),s=new Sculpt(),body=group(root)
  const ranged=kind==='ranged', cannon=kind==='cannon'
  if(cannon){
    s.box(dark,0,.38,0,.71,.36,1.154)
    s.box(c.mid,0,.56,0,.786,.14,1.219)
    s.beam(gold,[0,.756,-.39],[0,.948,.81],.13,.18,8)
    s.beam(steel,[0,.94,.64],[0,.963,.83],.21,.19,8)
    s.orb(c.light,0,.965,.845,.13)
    for(const k of [-1,1]){
      for(const z of [-.38,.38]){
        s.cyl(0x443348,k*.42,.29,z,.29,.29,.17,8,[0,0,Math.PI/2])
        s.cyl(gold,k*.511,.29,z,.188,.188,.04,8,[0,0,Math.PI/2])
      }
      s.beam(c.mid,[0,.787,-.42],[k*.54,1.04,.41],.115,.086)
      s.beam(silver,[k*.54,1.04,.41],[0,.76,-.36],.034)
    }
  }else{
    for(const k of [-1,1]){
      s.orb(dark,.141*k,.12,.032,.139,.128,.193)
      s.orb(c.mid,k*.256,.519,0,.164,.174,.205)
    }
    s.cyl(c.deep,0,.345,0,.209,.285,.424,7)
    s.cyl(gold,0,.235,0,.26,.283,.059,8)
    s.orb(c.mid,0,.766,.032,.393,.37,.346)
    s.orb(0x132235,0,.73,.257,.296,.224,.144)
    for(const k of [-1,1])s.orb(c.light,k*.102,.787,.395,.04,.06,.033)
    if(ranged){
      s.cyl(c.mid,0,1.046,-.116,0,.407,.618,8,[-.618,0,0])
      s.ring(gold,0,.818,.265,.285,.033,.2)
      s.beam(bronze,[-.38,.25,.18],[-.41,1.034,.429],.051)
      s.orb(c.light,-.41,1.08,.431,.128)
    }else{
      s.cyl(silver,0,.894,.024,.207,.405,.284,8)
      s.cyl(gold,0,.804,.024,.391,.408,.074,8)
      s.beam(c.mid,[0,1.014,.036],[0,1.268,-.182],.104,.182,6)
      s.beam(c.mid,[0,1.266,-.182],[0,1.127,-.49],.179,.04,6)
      s.cyl(gold,.242,.55,.41,.307,.307,.092,8,[1.5,0,0])
      s.cyl(c.mid,.242,.557,.465,.252,.252,.071,8,[1.5,0,0])
      s.orb(bright,.246,.561,.512,.083)
      s.beam(silver,[-.38,.441,.233],[-.438,1.051,.729],.109,0,4)
      s.box(gold,-.389,.558,.287,.29,.082,.084)
    }
  }
  s.bake(body,'matte')
  return {top:cannon?1.32:1.43,animate(u,t,sim){
    const p=sim-u.attackAt
    const hit=p<0||p>.28?0:Math.pow(1-p/.28,1.45)
    body.position.y=u.walking&&!cannon?Math.abs(Math.sin(t*10))*.115:0
    body.rotation.z=u.walking&&!cannon?.08*Math.sin(t*10):0
    body.rotation.x=.29*hit-.42*u.recoil-(u.windTarget?.14:0)
    body.position.z=.19*hit-.14*u.recoil
  }}
}
export function makeUnit(side,kind,role){
  const root=group()
  shadow(root,kind==='hero'?1.13:.68,kind==='hero'?.9:.54)
  const model=kind==='hero'?champion(root,side,role):minion(root,side,kind)
  root.scale.setScalar(kind==='hero'?1.1:.925)
  let first=true,gait=0
  const armor=(kind==='hero'?paint:matte).clone()
  root.traverse(obj=>{if(obj.material===paint||obj.material===matte)obj.material=armor})
  const sh=kind==='hero'?new T.Mesh(new T.IcosahedronGeometry(1.49,2),new T.MeshBasicMaterial({color:team(side).light,transparent:true,opacity:.16,depthWrite:false})):null
  if(sh){sh.position.y=1.21;root.add(sh)}
  return {root,top:model.top*root.scale.x,update(u,t,sim,snap,dt){
    const age=sim-(u.hurtAt??-10),cast=sim-u.castAt,hit=sim-u.attackAt
    const down=kind==='hero'&&!u.hp&&age<.59
    root.visible=u.hp>0||down
    if(!root.visible)return
    const fall=down?Math.min(1,Math.max(0,(age-.05)/.54)):0
    root.scale.setScalar((kind==='hero'?1.1:.925)*(1-fall**3))
    root.rotation.z=-Math.sin(fall*1.8)*1.41
    if(sh)sh.visible=!down&&(u.shield>0||u.invuln>0)
    const lockCast=cast>=0&&cast<.24&&u.castX!=null
    const lockHit=hit>=0&&hit<.19&&u.strikeX!=null
    const x=lockCast?u.castX:lockHit?u.strikeX:u.windTarget?u.windX:u.dx
    const z=lockCast?u.castZ:lockHit?u.strikeZ:u.windTarget?u.windZ:u.dz
    const a=Math.atan2(x,z),gap=a-root.rotation.y
    const instant=first||snap||dt>.1
    root.rotation.y+=Math.atan2(Math.sin(gap),Math.cos(gap))*(instant?1:1-Math.exp(-dt*(lockHit||lockCast||u.windTarget?32:13)))
    const recoil=age>=0&&age<.24?Math.min(1,age*31)*Math.pow(1-age/.24,2)*(u.heavy?1.35:.79):0
    armor.emissive.setRGB(1,.61,.29)
    armor.emissiveIntensity=age>=0&&age<.122?Math.min(1.2,(.122-age)*11)*(u.heavy?1:.78):0
    const push=recoil*.21+fall*.52
    root.position.set(u.x+(u.hurtX||0)*push,Math.sin(fall*3.14)*.39,u.z+(u.hurtZ||0)*push)
    gait+=(Number(u.walking)-gait)*(instant?1:1-Math.exp(-dt*13))
    first=false
    model.animate({...u,gait,recoil},t+(u.slot||0)*.89,sim)
  }}
}
