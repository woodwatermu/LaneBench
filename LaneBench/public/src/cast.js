import * as T from '../vendor/three.module.min.js'
import {Sculpt,team,group,paint,pilot,shadow,cannon,ink,ivory,gold} from './sculpt.js'
import {clamp,forward} from './rules.js'

const pi=Math.PI,leather=0x562b43
const ageOf=(sim,at)=>sim-(at??-10)
const impulse=age=>age>=0&&age<.34?clamp((.34-age)/.286,0,1)**2:0
const turn=(current,target,step)=>current+Math.atan2(Math.sin(target-current),Math.cos(target-current))*step

export function turret(side){
  const root=group(),c=team(side),s=new Sculpt(),g=new Sculpt(),metal=paint()
  shadow(root,1.57,1.41)
  s.pod(0xd65729,0,.262,0,1.41,.502,undefined,1,24)
  for(let i=0;i<10;i++){
    const a=i*pi/5
    s.round(0xffab4c,Math.sin(a)*1.021,.338,Math.cos(a)*1.021,.852,.633,.836,.105,[0,a,0])
  }
  s.pod(0xffc670,0,.607,0,1.015,.12)
  s.pod(0x4d3766,0,.734,0,.959,.255)
  s.cyl(0x301f4a,0,.984,0,.712,.812,.384,18)
  s.bake(root)
  const neck=group(root,0,1.986,0)
  // The muzzle follows the simulated tower's aim, independent of the camera.
  g.round(c.mid,0,0,0,1.93,1.89,1.88,.339,undefined,3)
  g.pod(c.deep,0,.951,-.128,.464,.305)
  g.pod(c.mid,0,1.159,-.128,.412,.39)
  for(const k of [-1,1]){
    for(const p of [-1,1])g.round(ivory,.965*k,.052,p*.247,.086,.567,.29,.042)
  }
  const hull=g.bake(neck,metal,.049)
  const barrel=new Sculpt()
  cannon(barrel,0,0,0,.588,1.128)
  const gun=barrel.bake(neck,metal,.044)
  gun.rotation.y=-pi/2
  const ruins=group(root),r=new Sculpt()
  for(let i=0;i<6;i++){
    r.round(i%2?c.deep:0x685078,Math.cos(i*2.4)*.93,.795,Math.sin(i*2.4)*.864,.713,.49,.64,.103,[.23,i,.32])
  }
  r.bake(ruins)
  return {root,top:4.46,update(u,t,sim,snap,dt){
    root.rotation.y=0
    root.position.set(u.x,0,u.z)
    ruins.visible=!u.hp
    neck.visible=!!u.hp
    const recoil=impulse(ageOf(sim,u.attackAt))
    const aim=u.target?Math.atan2(u.dx,u.dz):forward(side)*1.233
    neck.rotation.y=turn(neck.rotation.y,aim,snap?1:1-Math.exp(-dt*14))
    neck.position.y=1.987+.041*Math.sin(t*2.8)-recoil*.09
    hull.rotation.x=-recoil*.09
    gun.position.z=.936-recoil*.298
    metal.uniforms.flash.value=impulse(ageOf(sim,u.hurtAt))*.5
  }}
}

function clockwork(root,side,kind,material){
  const blue=side==='blue',big=kind==='cannon',short=kind==='ranged',c=team(side)
  const car=group(root),s=new Sculpt(),k=new Sculpt(),key=group(car,0,1.211,-.159)
  if(blue)s.round(c.mid,0,.651,0,1.015,.87,.975,.194)
  else s.orb(c.mid,0,.652,0,.562,.517,.556)
  if(blue)s.round(0x272255,0,.68,.486,.768,.468,.12,.059)
  for(const d of [-1,1]){
    s.orb(0x412443,d*.356,.214,.183,.184,.215,.205,undefined,10)
    s.orb(0x412443,d*.32,.212,-.285,.174,.211,.179,undefined,10)
    s.round(ivory,d*.174,.687,.556,.192,.291,.055,.024,blue?undefined:[0,d*.336,d*.34])
    if(!blue)s.box(ink,d*.172,.811,.576,.331,.08,.044,[0,d*.317,d*.349])
    k.ring(gold,d*.154,.202,0,.125,.072,0,0,0,12)
  }
  if(big)cannon(s,0,.427,.388,.205,.551,side)
  if(short)s.pod(gold,0,1.096,-.059,.268,.111)
  s.bake(car,material,.039)
  k.cyl(gold,0,.014,0,.069,.083,.453,9)
  k.bake(key,material,.034)
  const factor=big?1.13:short?.728:.862
  root.scale.setScalar(factor)
  return {top:1.921,animate(u,t,sim){
    const bounce=Math.sin(t*14)*u.gait,hit=impulse(ageOf(sim,u.attackAt))
    car.position.y=.048*Math.abs(bounce)
    car.position.z=hit*(short?-.093:.126)
    car.rotation.z=.094*bounce
    car.rotation.x=-.417+hit*.238-u.recoil*.411
    key.rotation.z=.322*Math.sin(t*5)+.137*bounce
    key.rotation.y=-.281*forward(side)+.28*Math.sin(t*3.2)
  }}
}

function tool(parent,role,c,material){
  const weapon=group(parent),s=new Sculpt()
  if(role==='mage'){
    s.pod(0x773fc3,0,.076,0,.085,1.663)
    s.pod(gold,0,.572,0,.136,.235)
    s.ring(gold,0,.886,0,.31,.084,0,pi/2,0)
    s.orb(c.core,0,.895,0,.239)
    for(const k of [-1,1])s.tuft(gold,[0,.693,.15*k],[0,.864,.499*k],[0,1.26,.431*k],.112)
  }else if(role==='ranger'){
    s.pod(0x58315a,0,0,0,.091,.68)
    for(const k of [-1,1]){
      s.tuft(gold,[0,0,0],[0,.538*k,.431],[0,.918*k,-.256],.135)
      s.orb(c.light,0,.777*k,-.052,.122)
      s.beam(ivory,[0,.882*k,-.217],[0,0,-.49],.02)
    }
    s.beam(ivory,[0,0,-.26],[0,0,.55],.04)
    s.cyl(c.core,0,0,.562,0,.155,.374,5,[pi/2,0,0])
  }else{
    s.pod(0x612d41,0,0,0,.087,.724)
    s.round(gold,0,.326,0,.23,.162,.795,.079)
    s.orb(c.mid,0,.341,0,.168)
    s.round(0x9fddfa,0,.851,0,.145,.948,.395,.052)
    s.round(ivory,0,.912,.122,.156,1.038,.133,.047)
    s.cyl(0xc1faff,0,1.393,0,0,.212,.441,5,undefined,.626)
  }
  s.bake(weapon,material,.031)
  return weapon
}

function champion(root,side,role,material){
  const c=team(side),dir=forward(side),mage=role==='mage',ranger=role==='ranger'
  const base=new Sculpt()
  base.cyl(c.light,0,.023,0,1.061,1.068,.018,36)
  base.cyl(c.mid,0,.034,0,.85,.85,.016,36)
  base.bake(root,'flat')
  const hips=group(root,0,.736,0),chest=group(hips),torso=new Sculpt()
  torso.orb(c.mid,0,.304,0,.566,.53,.453)
  torso.round(c.deep,0,.03,0,.772,.266,.605,.122)
  if(mage)torso.cyl(c.mid,0,.007,0,.337,.628,.568,16)
  torso.pod(ivory,0,.658,0,.508,.219,[-.125,0,0],.878)
  torso.round(gold,0,.467,.342,.189,.193,.133,.049,[0,0,.787])
  for(const k of [-1,1])torso.orb(c.deep,k*.322,.298,-.02,.204,.291,.284)
  torso.bake(chest,material,.034)
  const {head,lids}=pilot(chest,side,material,role)
  head.position.set(0,1.172,.019)
  head.scale.setScalar(1.127)
  const arms=[],legs=[]
  for(const k of [dir,-dir]){
    const leg=group(hips,.224*k,.056,0),boot=new Sculpt()
    boot.pod(c.deep,0,-.25,0,.203,.531)
    boot.round(leather,0,-.571,.061,.427,.336,.57,.135)
    boot.round(ink,0,-.69,.056,.435,.126,.591,.059)
    boot.bake(leg,material,.03)
    legs.push(leg)
    const arm=group(chest,.436*k,.437,0),a=new Sculpt()
    a.orb(c.mid,.1*k,-.031,.06,.238,.242,.236)
    a.beam(ivory,[.106*k,-.072,.043],[.248*k,-.213,.44],.169,.141)
    a.pod(leather,.242*k,-.203,.426,.216,.181,[pi/2,0,0])
    a.round(gold,.25*k,-.203,k===dir?.798:.642,.488,.508,k===dir?.647:.471,.176)
    a.orb(0xffaf02,.135*k,-.223,k===dir?.982:.754,.165,.114,.186)
    a.bake(arm,material,.033)
    arms.push(arm)
  }
  const hand=group(arms[0],dir*.253,-.187,.92)
  const weapon=tool(hand,role,c,material)
  const scarf=group(chest,0,.551,-.21)
  const tail=new Sculpt()
  for(const k of [-1,1]){
    tail.tuft(k===1?c.light:c.mid,[0,0,0],[k*.462,-.113,-.523],[k*.447,-.419,-1.151],.201,.68)
  }
  tail.bake(scarf,material,.026)
  return {top:mage?4.357:4.068,animate(u,t,sim,viewer){
    const swing=Math.sin(t*12.68)*u.gait
    const hit=impulse(ageOf(sim,Math.max(u.attackAt,u.castAt??-10)))
    const wind=u.windTarget?clamp((sim-u.windStart)/(u.windDuration||.15),0,1):0
    const pull=Math.sin(wind*pi),strike=Math.max(hit,clamp((wind-.64)/.36,0,1)**2)
    const dip=u.dash?Math.sin(u.dash.elapsed/u.dash.duration*pi):0
    const lean=viewer-root.rotation.y
    const yaw=Math.atan2(Math.sin(lean),Math.cos(lean))
    hips.position.y=.731+(mage?.154+.069*Math.sin(t*2.71):Math.abs(swing)*.099)+.036*Math.sin(t*3.1)-pull*.117-dip*.121
    hips.position.z=.113*strike-.125*pull
    hips.rotation.x=.135*strike-.176*u.recoil+.24*dip
    hips.rotation.z=.061*swing-.092*dir*pull+dir*dip*(ranger?.68:.188)
    chest.rotation.y=dir*(.193*pull-.23*strike)
    head.rotation.order='YXZ'
    head.rotation.y=clamp(yaw*.576,-.924,.924)-chest.rotation.y*.765
    head.rotation.x=-.618+.054*Math.sin(t*2.6)-.22*u.recoil-.081*strike
    head.rotation.z=dir*.073*pull
    lids.scale.y=clamp(Math.abs(Math.sin((t+(dir+2)*1.37)*1.09))*25,.091,1)
    scarf.rotation.x=.167*Math.sin(t*4.8)-.397*u.gait
    legs[0].rotation.x=-.461+.671*swing-.29*strike
    legs[1].rotation.x=.476-.69*swing+.45*strike
    arms[0].rotation.x=-.115+pull*.269-.152*strike+.11*swing
    arms[0].rotation.y=dir*(-.209+.451*pull-.393*strike)
    arms[1].rotation.x=.474-.488*swing+.367*strike-(u.recall?1.43:0)
    arms[1].rotation.y=-dir*.271
    weapon.rotation.y=-dir*.108
    weapon.rotation.x=mage?.493+.816*strike-.422*pull:ranger?.156+.265*strike:.93+1.17*strike-.794*pull
  }}
}

export function makeUnit(side,kind,role){
  const root=group(),hero=kind==='hero',material=paint()
  const body=hero?champion(root,side,role,material):clockwork(root,side,kind,material)
  shadow(root,hero?.816:.558,hero?.646:.421)
  const bubble=hero?new T.Mesh(new T.SphereGeometry(1.52,24,14),new T.MeshBasicMaterial({
    color:team(side).core,transparent:true,opacity:.102,depthWrite:false
  })):null
  if(bubble){bubble.position.y=1.34;root.add(bubble)}
  let first=true,gait=0
  const size=root.scale.x*(hero?.944:1)
  return {root,top:body.top*size,update(u,t,sim,snap,dt,viewer=0){
    const age=ageOf(sim,u.hurtAt),down=hero&&!u.hp&&age<.59
    root.visible=u.hp>0||down
    if(!root.visible)return
    const fall=down?clamp((age-.05)/.54,0,1):0
    root.scale.setScalar(size*(1-fall**3))
    root.rotation.z=-Math.sin(fall*1.8)*1.41
    if(bubble)bubble.visible=!down&&(u.shield>0||u.invuln>0)
    const cast=ageOf(sim,u.castAt)<.24&&u.castX!=null
    const hit=ageOf(sim,u.attackAt)<.19&&u.strikeX!=null
    const x=cast?u.castX:hit?u.strikeX:u.windTarget?u.windX:u.dx
    const z=cast?u.castZ:hit?u.strikeZ:u.windTarget?u.windZ:u.dz
    const aim=Math.atan2(x,z)
    const instant=first||snap||dt>.1
    const angle=aim-Math.sin(aim-viewer)*(hero?.262:1.08)
    root.rotation.y=turn(root.rotation.y,angle,instant?1:1-Math.exp(-dt*(hit||cast||u.windTarget?32:13)))
    const recoil=age>=0&&age<.24?Math.min(1,age*31)*Math.pow(1-age/.24,2)*(u.heavy?1.35:.79):0
    material.uniforms.flash.value=age>=0&&age<.122?clamp((.122-age)*9,0,.81)*(u.heavy?1:.72):0
    const push=recoil*.21+fall*.52
    root.position.set(u.x+(u.hurtX||0)*push,Math.sin(fall*pi)*.39,u.z+(u.hurtZ||0)*push)
    gait+=(Number(!!u.walking)-gait)*(instant?1:1-Math.exp(-dt*13))
    first=false
    body.animate({...u,gait,recoil},t+(u.slot||0)*.89,sim,viewer)
  }}
}
