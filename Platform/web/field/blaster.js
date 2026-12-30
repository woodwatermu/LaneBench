// The same receiver, stock and muzzle silhouettes appear in the hand,
// on opponents and in the three-dimensional loot models.
import {gold,shade,tire,light,steel} from './gfx.js'
import {guns} from './weapons.js'
import {mix} from './core.js'
const pi=Math.PI,ink=0x241445,enamel=0xffba07,lemon=0xffdf18,white=0xfffeed
const sky=0x51d8ff,slate=0x948aba
export const coats=[0x2276fa,0xfd4857,0x05cc9a,0xffb50c,0x984afa,0x0bcce7,0xff5d9e,0xff7721,0x92d316,0xc4d4fb]
export const span=k=>k==='ember'?.238:k==='judge'?.311:guns[k].scope?.98:guns[k].pellets>1?.766:k==='mist'||k==='fox'?.48:k==='anchor'?.85:.719
export function blaster(s,k,c,close=false){
 const gun=guns[k],length=span(k),pistol=length<.36,smg=length===.48,mg=k==='anchor',shot=gun.pellets>1
 const scope=gun.scope||k==='prism',heavy=k==='eclipse'||mg
 const trim=({fox:0xfa6821,comet:0x81f4ff,pine:0x96ffbb,mist:0x29f7e4,prism:0x8ffaff})[k]||gold
 const n=close?16:8,bevel=close?2:1
 const box=(color,x,y,z,w,h,d,r,rot)=>s.round(color,x,y,z,w,h,d,r,rot,bevel)
 const tube=(color,z,r,h,y=.044)=>s.cyl(color,0,y,-z,r,r,h,n,[pi*.5,0,0])
 const cap=(color,z,r,h,y=.044)=>s.pod(color,0,y,-z,r,h,[pi*.5,0,0],1,n)
 const barrel=(end,bore,sleeve)=>{
   tube(steel,(length+end)*.5,bore*.7,length-end+.02)
   cap(gold,end+.014,bore*.98,.049)
   cap(slate,length-sleeve*.54,bore,sleeve)
   tube(shade,length-.009,bore*.88,.027)
   tube(ink,length-.007,bore*.66,.034)
   if(close)tube(0xbcacde,length-.029,bore*1.009,.018)
 }
 // Exaggerated trigger grip and a recessed, contrasting underside.
 box(ink,0,-.087,.03,.087,.187,.094,.025,[-.31,0,0])
 box(c,0,-.163,.055,.098,.046,.103,.014,[-.31,0,0])
 if(pistol){
   const r=k==='judge'?.098:.084
   box(shade,0,-.012,-.078,r+.021,.103,.246,.032)
   box(c,0,.044,-length*.365,r+.038,.123,length+.066,.036)
   box(k==='judge'?gold:0x58cdff,0,.079,.039,r+.048,.052,.06,.017)
   if(k==='judge'){
     s.pod(steel,0,.024,-.117,.064,.169,[0,0,pi/2],1,n)
     for(const e of [-1,1])s.cyl(trim,e*.087,.024,-.117,.039,.039,.012,n,[0,0,pi/2])
   }
   for(const i of [-1,1]){
     box(ink,i*.041,.116,.003,.036,.033,.048,.009)
     s.orb(white,i*.041,.122,.029,.007,.007,.004,[],0)
     if(close)for(let j=0;j<2;j++)box(white,i*(r*.5+.019),.047,-.031-j*.045,.005,.057,.024,.002,[-.19,0,0])
   }
   box(gold,0,.106,-length+.045,.018,.017,.032,.005)
   cap(shade,length-.009,.062,.095,.042);tube(ink,length+.039,.039,.012,.042)
   return
 }
 const front=gun.scope?.52:shot?.48:smg?.36:mg?.69:.56
 const depth=smg?.188:.264
 box(ink,0,.006,depth/2,.11,.113,depth,.034)
 box(c,0,.02,depth-.037,.121,.117,.186,.045)
 box(shade,0,-.007,depth+.048,.133,.174,.051,.023)
 // No tiny rails or screws. Each family gets a readable profile at range.
 box(ink,0,-.013,-.105,.146,.116,.392,.044)
 box(c,0,.03,-.122,.172,mg?.178:.155,.437,.05)
 box(c,0,.044,-(front+.2)/2,mg?.193:.141,mg?.162:.125,front-.154,.036)
 if(close){
   for(const d of [-1,1]){
     for(let j=0;j<2;j++)box(white,d*.086,.036,-.094-.066*j,.006,.072,.038,.002,[-.105,0,0])
     box(ink,d*.071,.058,-front+.086,.012,.044,.096,.005)
   }
   box(0x68adff,0,.039,.094,.109,.066,.018,.009)
 }
 box(gold,0,.1,-.017,.108,.053,.145,.02)
 if(scope){
   box(ink,0,.119,-.095,.098,.079,.175,.017)
   tube(ink,.064,.061,.378,.187)
   for(const z of [-.093,.229]){
     cap(shade,z,heavy?.088:.078,.114,.187)
     tube(trim,z+.011,heavy?.089:.079,.027,.187)
   }
   tube(ink,-.154,.069,.019,.187)
   tube(sky,-.165,.054,.009,.187)
   if(close)box(0xbaffff,-.016,.192,.171,.021,.075,.004,.002,[0,0,-.58])
   s.pod(steel,0,.254,-.064,.039,.041,[],1,n)
   if(k==='eclipse')for(const e of [-1,1])s.beam(shade,[e*.016,.008,-.482],[e*.11,-.105,-.309],.025)
 }else{
   // The window is empty around the optical axis, including at full zoom.
   box(ink,0,.119,-.109,.152,.027,.082,.011)
   for(const i of [-1,1]){
     box(ink,.063*i,.173,-.11,.024,.113,.071,.011,[0,0,.064*i])
     if(close)box(steel,.062*i,.17,-.077,.011,.075,.009,.004,[0,0,.064*i])
   }
   box(ink,0,.226,-.11,.143,.031,.071,.014)
   if(close){
     box(steel,0,.226,-.078,.097,.015,.008,.004)
     // Glass sits below the reticle. Its edge catches a cyan highlight.
     box(0x47d9fc,0,.135,-.117,.114,.011,.02,.005)
   }
 }
 if(shot){
   const r=k==='wave'?.074:.081
   tube(shade,.575,r,.38,.041);cap(steel,.726,r+.009,.112)
   tube(ink,.785,r*.86,.018)
   tube(steel,.477,.039,.47,-.05)
   if(k==='wave')box(gold,0,-.034,-.406,.143,.091,.22,.03)
   else tube(gold,.583,.087,.044)
 }else barrel(front,heavy?.079:smg?.056:gun.scope?.05:.064,k==='mist'?.17:heavy?.128:.112)
 if(mg||k==='bore'){
   s.pod(shade,0,-.11,-.201,.111,.238,[0,0,pi/2],1,n)
   for(const m of [-1,1])s.cyl(gold,m*.116,-.11,-.201,.062,.062,.016,n,[0,0,pi/2])
 }else if(!shot){
   const a=smg?.23:gun.scope?.132:.18
   box(shade,0,-.046-a*.47,-.191,.082,a+.032,.116,.013,[.21,0,0])
   box(trim,0,-.04-a,-.211,.084,.036,.12,.009,[.21,0,0])
 }
 if(k==='comet')tube(trim,.61,.055,.074)
 if(k==='fox')box(trim,0,.086,-.286,.124,.068,.104,.016)
 if(k==='pine')tube(trim,.565,.087,.05)
}
function gauntlet(s,start,hand,c){
 const at=t=>start.map((v,i)=>mix(v,hand[i],t))
 s.beam(c,start,at(.5),.131,.099,16)
 s.beam(ink,at(.44),at(.59),.11,.106,16)
 s.beam(enamel,at(.505),at(.84),.117,.094,16)
 s.beam(lemon,at(.572),at(.71),.117,.111,16)
 s.beam(0xa34e1b,at(.73),at(.814),.098,.096,16)
 s.beam(gold,at(.793),hand,.089,.077,16)
}
export function hands(s,k,c){
 const pistol=span(k)<.36
 const x=pistol?-.056:-.069,y=pistol?-.112:-.062,z=pistol?-.023:-Math.min(.4,span(k)*.58)
 gauntlet(s,[.246,-.292,.19],[.062,-.09,.037],c)
 s.orb(gold,.049,-.077,.045,.089,.089,.088,[-.34,0,.14],2)
 s.orb(lemon,.08,-.06,-.053,.027,.028,.081,[-.04,.3,0])
 gauntlet(s,[-.32,-.31,.062],[x-.027,y-.036,z+.038],c)
 s.orb(gold,x,y,z,.092,.081,.097,[-.23,.2,.42],2)
 for(let j=0;j<3;j++){
   const v=z-.053+j*.052
   s.round(j?gold:lemon,x+.065,y-.029,v,.181,.064,.054,.025,[0,.05,.2],2)
 }
 s.orb(lemon,x-.015,y+.057,z+.002,.049,.046,.101,[.17,.29,-.29],2)
}
