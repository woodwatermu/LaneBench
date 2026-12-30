import {Sculpt,group,tire,steel,shade,gold,amber,light,cyan} from './gfx.js'
import {coats} from './blaster.js'

const pi=Math.PI,ink=0x211036,visor=0x472455,cream=0xfffcf1
function lenses(s,x,y,z,r,blue){
 s.round(visor,x,y,z,.259,.176,.094,.047,[0,0,r])
 s.round(blue?0x347ce3:0x8755b8,x,y,z+.035,.195,.115,.056,.027,[0,0,r])
 s.round(0xd8faff,x-.018,y+.004,z+.064,.037,.103,.009,.004,[0,0,-.42])
}
// The two clockwork mascots carry their lobby silhouettes onto the field.
function mascot(s,i,c){
 if(i){
   s.orb(c,0,.006,0,.343,.331,.329,[],2)
   for(const e of [-1,1]){
     s.round(ink,.128*e,-.036,.298,.162,.174,.059,.029,[0,.32*e,.23*e])
     s.round(cream,.127*e,-.034,.324,.119,.134,.035,.018,[0,.32*e,.23*e])
     s.round(ink,e*.127,.052,.326,.252,.064,.06,.024,[0,.32*e,.47*e])
   }
 }else{
   s.round(c,0,.006,0,.646,.556,.542,.128,[],2)
   s.round(ink,0,-.02,.266,.51,.284,.076,.059)
   for(const e of [-1,1]){
     s.round(0xe7d7ff,e*.109,-.016,.309,.114,.168,.025,.021)
     s.round(cream,e*.109,.054,.324,.093,.021,.01,.005)
   }
 }
 s.pod(amber,0,.356,0,.039,.168,[],1,9)
 for(const e of [-1,1])s.ring(gold,.075*e,.474,0,.079,.036,0,0,0,12)
}
function face(s,i,c){
 if(i<2)return mascot(s,i,c)
 const pilot=i===6,fox=i===7||i===8
 const robot=i===3||i===5,tech=i===4
 const skin=pilot?0xff8a0a:tech?0xffb685:fox?0xffedc9:c
 if(robot){
   s.round(c,0,.018,0,.628,.53,.535,.152,[],2)
   s.round(ink,0,-.004,.245,.535,.297,.113,.052)
   for(const e of [-1,1]){
     s.round(cyan,e*.104,0,.301,.089,.163,.027,.012)
     s.pod(visor,e*.296,-.013,-.003,.114,.104,[0,0,pi/2],1,10)
   }
   s.cyl(ink,0,.31,0,.031,.036,.123,8)
   if(i===3)for(const e of [-1,1])s.ring(gold,e*.058,.395,0,.058,.025,0,0,0,10)
   else s.orb(gold,0,.389,0,.069)
   return
 }
 s.orb(skin,0,-.018,.013,.323,.287,.301,[],2)
 if(tech){
   const hair=0x02cfc1,bright=0x42edde
   s.orb(hair,0,.077,-.092,.342,.301,.278)
   for(const j of [-1,1]){
     s.orb(hair,j*.285,.037,.076,.08,.199,.116,[.14,0,j*.19])
     s.orb(hair,j*.185,.214,-.219,.167,.287,.11,[.66,0,-j*.65])
     s.orb(hair,j*.132,.136,.182,.192,.088,.083,[0,0,-.57*j])
     s.orb(skin,j*.311,-.076,.082,.06,.062,.047)
   }
   s.orb(bright,-.049,.273,-.035,.111,.249,.099,[.29,.09,.47])
   s.orb(gold,0,.21,-.003,.341,.076,.297,[.24,0,0])
   for(const j of [-1,1])lenses(s,j*.133,.202,.229,j*.14,true)
   s.orb(ink,0,-.146,.269,.067,.031,.021,[],0)
   s.round(cream,.181,-.139,.231,.068,.033,.019,.009,[0,.57,.58])
 }else if(pilot){
   for(let k=-1;k<=1;k++)s.orb(0xff387e,k*.108,.165,-.224,.074,.248,.081,[.91,0,-k*.75])
   s.orb(visor,0,.154,-.018,.351,.191,.319)
   s.round(ink,0,.167,.186,.569,.213,.177,.087,[.14,0,.05],2)
   s.round(0x774a9a,0,.173,.255,.491,.15,.094,.045,[.13,0,.05])
   for(const e of [-1,1])s.round(0xd5a7e8,e*.144,.178,.303,.057,.122,.009,.004,[0,0,-.5])
   s.orb(0xd64c12,0,-.113,.297,.098,.059,.08)
   s.orb(gold,0,-.078,.321,.114,.049,.113,[.12,0,0])
 }else{
   s.orb(c,0,.088,-.041,.34,.264,.302)
   for(const j of [-1,1]){
     if(i===8){
       s.orb(c,j*.195,.237,-.036,.104,.121,.105)
       s.orb(0xffde8b,j*.195,.253,.039,.058,.065,.047)
       s.orb(0x306346,j*.156,-.063,.207,.086,.128,.062,[0,0,j*.45])
     }else if(fox){
       s.cyl(c,j*.221,.254,-.032,.015,.142,.317,5,[.03,0,-j*.304],.69)
       s.orb(0xfe7e98,j*.227,.265,.024,.059,.099,.038,[0,0,-j*.28])
     }else if(i===2){
       s.orb(0x14c884,j*.196,.245,0,.129,.134,.122)
       s.orb(cream,j*.195,.262,.098,.079,.08,.046)
       s.orb(ink,j*.191,.265,.133,.048,.047,.027)
     }else s.orb(c,j*.154,.266,-.059,.09,.234,.101,[.49,0,-j*.31])
   }
   s.orb(cream,0,-.059,.167,.267,.173,.146)
   s.orb(ink,0,-.119,.307,.047,.032,.03)
 }
 for(const j of [-1,1]){
   s.orb(cream,j*.111,-.019,.27,.094,.094,.055,[],1)
   s.orb(ink,j*.092,-.022,.312,.037,.058,.023,[],1)
   s.orb(cream,j*.088-.009,.001,.336,.01,.012,.006,[],0)
   s.round(ink,j*.11,.041,.311,.171,.04,.046,.019,[0,j*.17,j*.41])
 }
}
function leg(parent,sign,c){
 const s=new Sculpt(),node=group(parent,.147*sign,0,0)
 s.beam(shade,[0,0,0],[0,-.37,.067],.158,.114,9)
 s.beam(ink,[0,-.33,.067],[0,-.644,0],.117,.103,9)
 s.round(c,0,-.332,.166,.204,.14,.093,.042)
 s.round(ink,0,-.332,.207,.085,.052,.018,.009)
 s.round(visor,0,-.624,.043,.259,.224,.39,.089)
 s.round(ink,0,-.713,.041,.263,.084,.404,.041)
 s.bake(node,'lit',true,.013)
 return node
}
export function runner(parent,i){
 const c=coats[i],hips=group(parent,0,.75,0),torso=group(hips)
 const s=new Sculpt(),head=group(torso,0,.816,.006)
 const shoulders=group(torso,0,.492)
 head.scale.setScalar(1.073)
 s.orb(c,0,.273,0,.354,.403,.278)
 s.pod(tire,0,.079,0,.351,.124,[],.808)
 s.round(gold,0,.079,.281,.165,.116,.035,.015)
 s.round(light,0,.311,.258,.052,.308,.049,.022)
 s.orb(i%2?cream:gold,0,.505,-.019,.353,.106,.311)
 s.round(shade,0,.333,-.208,.475,.49,.263,.111)
 s.round(c,0,.346,-.278,.457,.404,.234,.093)
 for(const e of [-1,1]){
   s.pod(gold,e*.178,.463,.205,.039,.038,[pi/2,0,0],1,9)
   s.round(cream,e*.058,.368,-.398,.068,.148,.015,.007)
 }
 s.bake(torso,'lit',true,.017)
 const h=new Sculpt()
 face(h,i,c)
 h.bake(head,'lit',true,.016)
 const legs=[leg(hips,-1,c),leg(hips,1,c)]
 const arms=new Sculpt()
 for(const e of [-1,1]){
   const elbow=[e*.33,-.224,.224],hand=[-.121,e===-1?-.041:-.073,e===-1?.527:.333]
   arms.beam(c,[.258*e,-.06,0],elbow,.138,.106,10)
   arms.orb(c,.31*e,-.073,.066,.156,.162,.158)
   arms.beam(ink,elbow,hand,.116,.092)
   arms.orb(i%2?0xc6334c:gold,...hand,.122,.118,.127,[],1)
 }
 arms.bake(shoulders,'lit',true,.012)
 return {hips,head,torso,shoulders,legs}
}
