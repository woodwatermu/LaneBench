import {Sculpt,group,paint,pilot,shadow,cannon,team,ink,ivory,gold} from '/src/sculpt.js'

const PI=Math.PI,front=[PI/2,0,0]
function treads(body,c,material){
  const track=new Sculpt()
  track.round(ink,0,13.9,0,94,27.8,33,13.11,undefined,3)
  track.round(0x4b315f,0,13.7,15,89,23.8,6,2.995)
  track.round(c.mid,0,26,0,91,15.1,33,7.45)
  track.round(ink,0,19.1,16.3,86,4.8,2.2,1.09)
  track.bake(body,material,1.89)
  return [-26,0,26].map(x=>{
    const wheel=group(body,x,12.69,19)
    const rim=new Sculpt()
    rim.pod(0x9c83be,0,0,0,10.11,6.8,front)
    rim.pod(0x776090,0,0,3.41,6.46,.88,front)
    rim.orb(0xc8bada,-3,4.37,3.87,1.61,1.25,.68)
    rim.bake(wheel,material,1.31)
    return wheel
  })
}

function carriage(chassis,side,c,material){
  const s=new Sculpt()
  s.round(c.mid,-3,38,0,73.4,23.92,32,6.11,undefined,3)
  s.round(c.deep,-4,29.5,0,73,5,32.85,2.44)
  s.round(ink,-6,49,0,56,5,25,2.49)
  if(side==='blue'){
    for(const i of [-1,1])s.round(ivory,-11+6.73*i,39.41,16.24,9.3,11.88,1.52,.731)
  }else s.round(ivory,-11,39.44,16.25,18.3,10.26,1.56,.769)
  s.bake(chassis,material,1.95)

  const seat=group(chassis,-9,63,-1)
  const {head,lids}=pilot(seat,side,material)
  head.scale.setScalar(26.2)
  head.rotation.order='YXZ'
  const driver=new Sculpt()
  driver.orb(c.mid,-2,-13,0,20,11.63,12)
  driver.orb(gold,-15,-11.097,9,7.94,7.69,7.22)
  driver.orb(gold,11,-11.28,9,7.31,7.36,7.99)
  driver.bake(seat,material,1.34)
  return {seat,head,lids}
}

export function vehicle(parent,side){
  const c=team(side),material=paint()
  const root=group(parent),body=group(root),chassis=group(body)
  const wheels=treads(body,c,material)
  const {seat,head,lids}=carriage(chassis,side,c,material)
  // A slight turn reveals the bore. Compensate for the foreshortening and
  // elevation so the lip projects onto the referee's 45 px muzzle vector.
  const pivot=group(body,22,30.15,19)
  const barrel=group(pivot)
  barrel.rotation.y=-.319
  cannon(new Sculpt(),0,0,0,12.087,44.5,side).bake(barrel,material,1.98)
  const contact=shadow(root,47,23)
  contact.position.set(0,1.21,8)
  return {root,barrel,update(p,t){
    root.visible=p.alpha>.025&&p.y<710
    if(!root.visible)return
    const d=p.facing,osc=t*3+(side==='blue'?0:3)
    root.position.set(p.x,-p.y,0)
    const size=Math.max(.02,p.alpha)
    body.scale.set(d*size,size,size)
    contact.visible=p.jump<.35&&!p.drop&&size>.5
    body.position.set(-d*5*p.recoil+p.shake,p.jump*46+1.261,0)
    body.rotation.z=d*(p.recoil*.088-p.hurt*.18-p.drop*2.1)
    chassis.position.y=Math.sin(osc)*.476-1.42*p.recoil
    for(const wheel of wheels)wheel.rotation.z=-d*p.x*.072+p.drop*7
    seat.position.y=62.76+Math.sin(osc)*1.11-p.recoil*3.12
    head.rotation.y=.691+.086*Math.sin(t*1.52)+(p.selected?.083:0)
    head.rotation.x=-.148+.044*Math.sin(t*3.7)-p.recoil*.255
    lids.scale.y=Math.min(1,Math.abs(Math.sin(osc*.267+.247))*28+.041)
    pivot.rotation.z=p.angle*PI/180
    barrel.position.x=-13*p.recoil
    material.uniforms.flash.value=.64*p.hurt+.077*p.lit
  }}
}
