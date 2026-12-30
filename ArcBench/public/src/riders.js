// Articulated miniature cannon carts. Axles, turret, pilot, eyelids and tail
// have independent joints. All positions are in the same units as the referee.
import * as T from '/vendor/three.module.min.js'
import {Sculpt,group,shadow,flare,team} from '/src/sculpt.js'
const PI=Math.PI, turn=[PI/2,0,0], axis=[0,0,-PI/2]
const ink=0x182037,tire=0x282941,tread=0x42475b,gold=0xf0ad3c,bright=0xffdf87,
 brass=0xb36824,dark=0x552d27,ivory=0xfff5cd,cream=0xffeed4
function axle(parent,x,z,c){
 const wheel=group(parent,x,11,z),s=new Sculpt()
 s.cyl(ink,0,0,0,11.5,11.5,10,16,turn)
 for(let i=0;i<12;i++){
   const a=PI*i/6
   s.box(tread,Math.cos(a)*11.3,Math.sin(a)*11.3,0,2.8,4.7,10.9,[0,0,a])
 }
 const front=Math.sign(z)
 s.cyl(brass,0,0,front*5,8,8.4,1.9,16,turn)
 s.cyl(c.deep,0,0,front*6,6.2,6.2,1.9,12,turn)
 for(let j=0;j<5;j++){
   const a=j*2*PI/5
   s.box(bright,Math.cos(a)*4.9,Math.sin(a)*4.9,front*7,3,1.5,1.3,[0,0,a])
 }
 s.cyl(gold,0,0,front*7,3.7,3.7,2.4,8,turn)
 s.cyl(ivory,0,0,front*8.3,2,2,1.7,6,turn)
 s.bake(wheel)
 return wheel
}
function tank(parent,c){
 const s=new Sculpt()
 s.box(ink,-1,15,0,56,12,31)
 s.orb(c.deep,-2,25,0,36,22,22)
 s.cyl(c.mid,-1,31,0,31,34,13,12,[0,.1,0],.66)
 s.cyl(brass,-1,37.5,0,32.5,32,4.6,12,[0,.1,0],.69)
 s.cyl(bright,-1,40.1,0,32.6,32.6,2,12,[0,.1,0],.69)
 s.cyl(ink,-1,41,0,29,29,1.8,12,[0,.1,0],.67)
 for(const d of [-1,1]){
   for(const x of [-25,-16,15,24])s.orb(gold,x,30,17.7*d,1.65,1.65,1.65)
   for(let i=0;i<3;i++)s.box(brass,-26-i,24+i*2.7,12*d,9,1.1,2,[0,.52,0])
   for(let i=0;i<3;i++)s.box(i?gold:bright,-7,28+i*2,21*d,10+i*3,1.9,2,[0,0,-.31])
   s.orb(brass,2,28,d*22,7,7,2)
   s.orb(c.light,2,28,d*23,4.8,4.8,2)
   s.orb(0xfffcef,1,29.7,d*24,2,2,1)
 }
 s.beam(brass,[-26,22,-8],[-35,44,-8],4.6,4,10)
 s.cyl(gold,-35,43,-8,5,5,4,8,[0,0,.38])
 s.bake(parent)
}
function makeHead(parent,blue,c){
 const base=group(parent,-2,61,1)
 // Look part way towards the audience, while the gun stays on the firing plane.
 base.rotation.y=.7
 const fur=blue?0xe0edff:0xce491c,shade=blue?0xabb9e6:0x8e2e1c,mark=blue?0x525288:0x702624
 const face=new Sculpt(),eyes=new Sculpt()
 face.orb(fur,0,0,0,21,18.5,18,[0,0,0],2)
 face.orb(blue?0xeef5ff:0xffab60,0,-4,3,21,13,16)
 for(const d of [-1,1]){
   if(blue){
     face.cyl(shade,d*16,13,-2,1.1,10.8,27,6,[.06,0,-d*.32],.79)
     face.cyl(0xfff5fa,d*16,13,2,1,9,24,6,[.06,0,-d*.32],.67)
     face.cyl(0xf19da9,d*16,13,4.6,.5,5,17,5,[.05,0,-d*.32],.5)
   }else{
     face.orb(cream,d*15,12,-2,8.9,9.3,6)
     face.orb(dark,d*15,12,1.8,6.5,7,4)
     face.orb(mark,d*9,-3.3,12.4,8.9,9,4.6,[0,0,-d*.34])
     face.orb(cream,d*9.5,4,14.4,5.7,2.4,3.2,[0,0,d*.2])
   }
   face.orb(cream,d*13,-8.1,10.6,8,4.9,5,[0,0,.36*d])
   face.cyl(cream,d*19,-7,6,.8,6,11,6,[0,0,-d*1.35])
   face.orb(cream,d*4.2,-7.3,16.3,6.4,5,4)
   eyes.orb(ink,d*8.8,-1.6,16.3,3.2,4.4,2.3)
   eyes.orb(blue?0x13a9db:0xff9321,d*8.8,-2.8,17.3,2,2.8,1.7)
   eyes.orb(0x111830,d*8.6,-1,18,1.6,2.7,1.25)
   eyes.orb(0xffffff,d*8.6-.6,.28,19.25,.94,1.15,.77)
   eyes.beam(mark,[d*5.5,2,18],[d*12.8,4.2,15],1.15,.81,6)
 }
 face.orb(ink,0,-6.3,20,2.7,1.8,1.5)
 face.orb(ink,0,-10,17,2.4,1,.88)
 face.orb(0x3a2a40,0,10,-3,19,12,17)
 face.cyl(dark,0,10,0,20,21,5,16)
 face.cyl(brass,0,11,0,20.7,20.7,1.7,16)
 for(const d of [-1,1]){
   const rot=[PI/2-.45,d*.29,0]
   face.cyl(brass,d*8,11.6,13.9,8.7,8.7,5,16,rot)
   face.cyl(bright,d*8,12,14.6,8.4,8.4,5,16,rot)
   face.orb(blue?0x159ec7:0xe95723,d*8,13.2,16,6.9,5.7,4.8,[-.34,d*.29,0])
   face.orb(blue?0xbaffff:0xffde7e,d*8-1.4,14.7,20.1,1.35,3,.73,[-.37,d*.29,-.6])
 }
 face.bake(base)
 const lids=group(base)
 eyes.bake(lids)
 return {base,lids}
}
function rider(parent,blue,c){
 const s=new Sculpt(),scarf=blue?0x00d1dc:0xff382c
 const kit=group(parent,-3,0,0)
 s.orb(c.deep,-3,44,1,17,12,12)
 s.cyl(scarf,-3,47,1,16.5,15,6.9,12,[0,0,-.093])
 s.cyl(c.light,-3,48.9,1,17,17,.88,17,[0,0,-.093])
 for(const d of [-1,1]){
   s.beam(c.mid,[-3,43,d*10],[10,41,d*16],5.8,5)
   s.orb(gold,7,42,d*16,4.5,5.4,6)
   s.orb(blue?0xfafaff:0x572b23,12,42,d*17,6,4.9,5)
 }
 s.bake(kit)
 const head=makeHead(kit,blue,c)
 const cloth=group(kit,-15,49,-3),r=new Sculpt()
 r.beam(scarf,[0,0,0],[-13,6,0],4.7,4.2)
 r.beam(scarf,[-13,6,0],[-29,5,1],4.3,3.4)
 r.beam(scarf,[-29,5,1],[-42,11,-1],3.4,.12)
 r.beam(blue?0x0195ae:0xb50f2c,[-5,1,-1],[-32,-4,1],4,.09)
 r.bake(cloth)
 const tail=group(kit,-28,28,-6),f=new Sculpt()
 for(let i=0;i<6;i++){
   const a=i/5,rad=4+5*Math.sin(a*2.9)
   f.orb(blue?(i<3?0xb4c5ef:0xfffbf4):i%2?0x92311b:0xff984c,-a*21,a*a*22,0,rad*.89,rad,rad*.9)
 }
 f.bake(tail)
 return {kit,...head,cloth,tail}
}
function barrel(parent,c){
 const pivot=group(parent,22,24,6)
 const sleeve=new Sculpt()
 sleeve.cyl(ink,0,0,0,13,13,18,14,turn)
 sleeve.cyl(brass,0,0,9.1,11.2,11.2,4,14,turn)
 sleeve.cyl(gold,0,0,11.1,9.4,9.4,3,14,turn)
 sleeve.cyl(c.mid,0,0,13,6.9,6.9,3,12,turn)
 sleeve.cyl(c.core,0,0,15,3.4,3.4,1.4,6,turn)
 sleeve.bake(pivot)
 const gun=group(pivot),g=new Sculpt()
 const bands=[[6,14,12,10,brass],[11,6,12,12,bright],[22,19,9,10,c.deep],[23,12,9.4,9,c.mid],
 [17,2,10.2,10.2,gold],[28,4,10.8,10.8,bright],[34,8,10.1,10.1,brass],
 [39,11,13.7,12.4,gold],[37,4,14.2,14.2,bright],[44,3,14.3,14.3,brass],
 [45.6,1.1,10.8,10.8,tire],[46,.8,9.4,9.4,ink]]
 for(const [x,len,a,b,col] of bands)g.cyl(col,x,0,0,a,b,len,16,axis)
 for(let i=0;i<8;i++){
   const a=i*PI/4
   g.orb(brass,41,13.1*Math.cos(a),13.1*Math.sin(a),1.6)
 }
 g.bake(gun)
 const fire=flare(gun,0xffce6a,48,0,5,45,0)
 return {gun,pivot,fire}
}
export function vehicle(parent,side){
 const blue=side==='blue',c=team(side)
 const root=group(parent),body=group(root),chassis=group(body)
 tank(chassis,c)
 const wheels=[-1,1].flatMap(d=>[-19,17].map(x=>axle(body,x,17*d,c)))
 const {kit,base,lids,cloth,tail}=rider(chassis,blue,c)
 const {gun,pivot,fire}=barrel(chassis,c)
 const contact=shadow(root,44,24)
 contact.position.y=1.1
 const shine=flare(chassis,0xff8941,0,35,34,126,0)
 const original=base.rotation.y
 return {root,update(p,t){
   root.visible=p.alpha>.025&&p.y<710
   if(!root.visible)return
   const d=p.facing,osc=t*3+(blue?0:3)
   root.position.set(p.x,-p.y,0)
   const size=Math.max(.02,p.alpha)
   body.scale.set(d*size,size,size)
   contact.visible=p.jump<.35&&!p.drop&&size>.5
   body.position.set(-d*5*p.recoil+p.shake,p.jump*46+1.2,0)
   body.rotation.z=d*(p.recoil*.088-p.hurt*.18-p.drop*2.1)
   chassis.position.y=Math.sin(osc)*.5-1.6*p.recoil
   chassis.rotation.z=Math.sin(osc)*.01
   for(const wheel of wheels)wheel.rotation.z=-d*p.x*.072+p.drop*7
   kit.position.y=Math.sin(osc)*1.1-p.recoil*3
   base.rotation.y=original+.12*Math.sin(t*1.5)+(p.selected?.08:0)
   base.rotation.x=.015+.045*Math.sin(t*3.7)-p.recoil*.31
   lids.scale.y=Math.min(1,Math.abs(Math.sin(osc*.27))*28+.03)
   cloth.rotation.z=.16*Math.sin(t*5.6+.35)
   tail.rotation.z=.23*Math.sin(osc)
   pivot.rotation.z=p.angle*PI/180
   gun.position.x=-13*p.recoil
   fire.material.opacity=.83*p.lit;shine.material.opacity=p.hurt
 }}
}
