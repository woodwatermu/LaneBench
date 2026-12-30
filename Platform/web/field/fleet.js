import {Sculpt,T,group,poly,crate,dark,shade,steel,light,gold,amber,cyan,glass,tire,tint} from './gfx.js'
import {table,buildings} from './arsenal.js'
const H=Math.PI/2,white=0xf4efdc,wood=0xa3784b
const vertical=(s,x,y,z,r,h,c=shade)=>s.cyl(c,x,y+h/2,z,r,r*1.12,h,8)
function block(s,c,x,y,z,w,h,d,roof){
 poly(s,x,y+h*.5,z,w,h,d,c,.2,.95)
 poly(s,x,y+h,z,w+.13,.18,d+.13,roof,.25,.96)
 s.box(shade,x,y+h*.43,z+d*.493,.67*w,.66*h,.075)
 for(let i=-1;i<=1;i++)s.box(0x88cedb,x+i*.2*w,y+h*.72,z+d*.5,w*.15,.12,.08)
}
function mast(s,x,y,z,accent,h=1.6){
 s.cyl(steel,x,y+h*.47,z,.036,.13,h,6)
 s.box(accent,x,y+h*.78,z,.23,.1,.23)
 s.orb(0xffac55,x,y+h,z,.108,.104,.108,[0,0,0],0)
}
function stair(s,x,y,z,w){
 for(let i=0;i<3;i++)s.box(steel,x,y-i*.1,z+.18*i,w,.11,.24)
}
function helipad(s,x,h,z,c,r){
 s.cyl(shade,x,h,z,r,r*1.12,.12,12)
 s.ring(c,x,h+.065,z,r*.81,.047)
 for(const dx of [-1,1])s.box(light,x+r*dx*.285,h+.075,z,.16,.026,r)
 s.box(light,x,h+.075,z,r*.6,.025,.15)
}
function radar(s,h,metal){
 s.cyl(metal,0,h+.32,0,.14,.2,.7,6)
 s.beam(light,[-.68,h+.53,0],[.6,h+1.46,0],.32,.32)
 s.cyl(white,0,h+1.1,0,1.06,.45,.4,12,[0,0,-.64])
 s.cyl(steel,.15,h+1.28,0,.95,.97,.06,12,[0,0,-.64])
 s.beam(dark,[0,h+1.08,0],[.6,h+1.91,0],.055)
 s.orb(amber,.6,h+1.91,0,.16,.16,.16,[],0)
}
function fort(s,head,kind,color,deep,h){
 s.cyl(steel,0,.48,0,1.13,1.36,.94,8)
 s.cyl(dark,0,1.03,0,.95,.98,.25,8)
 s.cyl(color,0,1.2,0,.9,.95,.13,8)
 poly(head,0,1.52,0,1.72,.62,1.3,deep)
 head.box(color,0,1.82,0,1.35,.18,.96)
 for(let q of [-1,1]){
  head.box(dark,.53*q,1.57,.85,.42,.44,1.09,[-.16,0,0])
  const rise=kind==='flak'?.98:.31
  const w=kind==='flak'?.085:.148
  head.beam(steel,[.53*q,1.58,1],[.53*q,1.58+rise,2.03],w,w)
  head.beam(gold,[.53*q,1.57+rise,2],[.53*q,1.64+rise,2.21],w*1.24)
 }
}
function facility(s,head,k,c,b,a){
 const tall=k==='hq',mini=['flak','coil','shore','battery'].includes(k),size=tall?5:mini?2.72:3.94
 if(k==='dock'){
   for(const q of [-1,1]){
     s.box(shade,q*2,.32,.3,.72,.66,5.9)
     for(let j=0;j<11;j++)s.box(steel,q*2,.7,-2.4+j*.54,.79,.13,.48)
     for(const z of [-2.2,1.2,3.1]){
       vertical(s,q*2,0,z,.23,1.1,dark)
       s.cyl(gold,q*2,1.08,z,.24,.24,.14,7)
     }
   }
   block(s,light,0,.35,-2,4.6,1.22,1.85,c)
   for(const q of [-1,1]){
    const x=q*1.88
    s.box(b,x,2.21,0,.39,3.1,.51)
    s.beam(c,[x,1.05,-1.3],[x,3.48,0],.1,.14)
    s.beam(gold,[x,1.05,1.58],[x,3.48,0],.1,.13)
   }
   s.box(gold,0,3.7,0,4.82,.48,.54)
   for(let j=0;j<6;j++)s.box(dark,-1.84+j*.5,3.7,.285,.18,.46,.028,[0,0,.33])
   s.box(c,1.31,3.56,0,.75,.8,.88)
   s.box(glass,1.31,3.63,.45,.58,.43,.08)
   s.cyl(tire,1.12,2.57,0,.046,.042,1.49,6)
   s.box(amber,1.12,1.84,0,.23,.23,.23)
   return
 }
 poly(s,0,.2,0,size+.3,.28,size+.24,shade,.25,1)
 poly(s,0,.381,0,size+.18,.14,size+.12,0x9ba39e,.24,1)
 for(const i of [-1,1])s.box(c,i*(size*.5-.11),.47,.1,.13,.03,size*.74)
 if(mini){fort(s,head,k,c,b,1);return}
 if(tall){
   poly(s,0,.95,0,4.64,1.2,4.32,light,.32,.87)
   poly(s,0,1.62,0,4.34,.22,4.21,b,.24,.95)
   block(s,c,0,1.67,-.21,3.17,1.16,2.8,light)
   poly(s,0,2.92,-.2,2.86,.45,2.59,glass,.43,.95)
   poly(s,0,3.24,-.18,3.04,.23,2.82,c)
   s.box(white,0,3.383,-.18,1.16,.055,.96,[0,.785,0])
   s.box(c,0,3.417,-.18,.67,.055,.6,[0,.785,0])
   s.box(b,0,.86,2.09,1.54,1,.19)
   s.box(cyan,0,1.23,2.195,1.28,.072,.02)
   for(const x of [-1.87,1.87]){
     s.box(c,x,1.3,.02,.7,1.75,3.07)
     s.box(b,x,1.98,.2,.59,.47,1.35);mast(s,x,2.06,-.75,a,1.55)
   }
   s.cyl(dark,1.05,4.06,-.9,.04,.06,2.66,6)
   head.box(c,1.74,4.93,-.9,1.38,.77,.09,[0,.1,-.06])
   head.box(white,1.61,4.91,-.79,.37,.36,.04,[0,0,.78])
   stair(s,0,.38,2.48,2.04)
 }else if(k==='reactor'||k==='reserve'){
   block(s,b,0,.42,.8,3.31,.94,1.63,c)
   for(const x of [-.84,.84]){
    s.cyl(light,x,1.39,-.46,.54,.91,2,8)
    s.cyl(c,x,2.61,-.46,.73,.54,.86,8)
    s.cyl(steel,x,3.06,-.46,.77,.77,.17,8)
    s.cyl(a,x,3.17,-.46,.59,.56,.075,8)
    s.cyl(dark,x,3.22,-.46,.45,.44,.07,8)
    s.cyl(gold,x,1.7,-.46,.66,.72,.23,8)
    s.beam(steel,[x,1.45,.03],[x,1.27,1.56],.181)
   }
 }else if(k==='refinery'){
   block(s,light,-.77,.43,-.34,2.21,1.36,2.84,b)
   for(const z of [-1.03,.66]){
    vertical(s,1,.4,z,.68,1.88,c);vertical(s,1,2.28,z,.71,.17,steel);vertical(s,1,2.44,z,.55,.15,gold)
   }
   for(const x of [-1.32,-.49]){
    vertical(s,x,1.7,-.85,.28,1.82,steel);vertical(s,x,2.87,-.85,.3,.28,amber);vertical(s,x,3.53,-.85,.31,.11,dark)
   }
   s.box(gold,-.76,1.32,.13,1.34,.12,3.24,[.47,0,0])
   for(let j=0;j<6;j++)s.box(dark,-.76,.96+j*.14,1.27-j*.28,1.35,.13,.105,[.47,0,0])
 }else if(k==='factory'||k==='barracks'||k==='lab'||k==='beacon'){
   block(s,light,0,.46,-.28,3.67,1.55,2.94,c)
   if(k==='barracks'){
    s.cyl(c,0,2.05,-.27,1.58,1.58,3.74,8,[0,0,H],.52)
    for(const x of [-1.27,1.27])s.cyl(b,x,2.05,-.27,1.61,1.61,.17,8,[0,0,H],.55)
   }else if(k==='lab'){
     s.cyl(b,0,2.27,-.33,1.32,1.42,.35,10)
     s.orb(a,0,2.5,-.33,1.25,1,1.25,[],1);mast(s,1.42,2.2,.45,c,1.84)
   }else if(k==='beacon'){
     s.box(white,0,2.21,0,1.71,.12,.51);s.box(white,0,2.21,0,.51,.12,1.71)
     for(const q of [-1,1])s.box(0x72dfa5,q*1.54,1.3,1.17,.36,1.6,.25)
   }else{
     for(const q of [-1,1]){vertical(s,1.28*q,1.8,-1,.29,1.4,shade);vertical(s,1.28*q,2.95,-1,.31,.15,gold)}
     for(let j=0;j<4;j++)s.box(b,0,2.24,j*.45-.93,2,.38,.36,[-.4,0,0])
   }
   for(const x of [-1.4,1.4])s.box(c,x,1.16,1.12,.69,1.48,.67)
   stair(s,0,.38,1.52,2.4)
 }else if(k==='hangar'){
   helipad(s,0,.6,.51,light,1.63)
   block(s,c,0,.44,-1.37,3.59,1.54,1.18,b)
   mast(s,-1.33,1.97,-1.06,gold)
   s.box(glass,1,2.21,-1.35,1.19,.59,1.06)
   s.box(light,1,2.54,-1.35,1.36,.17,1.23)
 }else if(k==='radar'){
   poly(s,0,1.1,0,3.44,1.58,3.32,b,.49,.69)
   vertical(s,0,1.72,0,1.32,.32,c);radar(head,2,shade)
 }else if(k==='silo'){
   for(const q of [-1,1]){
    vertical(s,q*1.39,.46,0,.36,2.86,b)
    vertical(s,q*1.39,3.29,0,.41,.18,c)
   }
   vertical(s,0,.45,0,1.1,1.14,steel)
   s.cyl(c,0,2.34,0,.58,1.05,1.7,8)
   s.orb(cyan,0,3.7,0,.76,.86,.76,[],1)
   head.ring(a,0,3.7,0,1.03,.063,.57,.23,.77,16)
   head.ring(gold,0,3.7,0,1.22,.08,-.58,.27,.55,16)
 }else if(k==='gate'){
   for(const i of [-1,0,1])s.box(i?steel:b,i*1.3,.99,0,1.16,1.27,2)
   s.box(gold,0,1.65,0,3.72,.14,1.75)
 }else{
   for(let i=0;i<3;i++)crate(s,i-1,.44,.7,.94,c)
   block(s,b,0,.46,-.76,3.56,1.09,1.27,c)
 }
}
function barrels(head,count,length,color,base=1.18){
 for(let i=0;i<count;i++){
   const x=(i-(count-1)*.5)*.46
   const h=base,z=length
   head.beam(color,[x,h,.34],[x,h+.07,z],.137,.084,7)
   head.box(dark,x,h+.07,z,.23,.22,.4)
 }
}
function tracks(s,x,side){
 s.box(tire,x,.47,0,.49,.82,2.76)
 s.box(side,x,.92,0,.56,.16,2.84)
 for(let i=0;i<5;i++)s.cyl(steel,x+Math.sign(x)*.22,.45,i*.547-1.085,.22,.22,.17,6,[0,0,H])
}
function vehicle(s,head,k,c,b,lit){
 const big=k==='titan',haul=k==='miner'
 if(!haul&&(k==='tank'||big||k==='cannon')){
   for(const j of [-1,1])tracks(s,j*.865,b)
 }else for(const j of [-1,1])for(const z of [-.95,.91]){
   s.cyl(tire,j*.851,.43,z,.41,.41,.42,8,[0,0,H])
   s.cyl(steel,j*1.075,.43,z,.21,.21,.075,8,[0,0,H])
 }
 poly(s,0,.81,0,1.94,.76,2.8,c,.32,.92)
 for(const x of [-.65,.65])s.box(0xffed94,x,.81,1.37,.33,.23,.14)
 if(haul){
   s.box(b,0,1.45,.82,1.69,.86,1.02)
   s.box(glass,0,1.67,.89,1.74,.36,1)
   s.box(c,0,1.96,.83,1.81,.21,1.13)
   for(const x of [-.91,.91])s.box(gold,x,1.48,-.61,.15,.76,1.91,[-.15,0,0])
   s.box(shade,0,1.26,-.68,1.85,.26,1.85)
   for(let i=-1;i<=1;i++)head.orb(i?gold:0xfde677,i*.5,1.61,-.67,.4,.53,.64,[.12,.16,0],0)
   return
 }
 const color=k==='cannon'?light:c
 poly(head,0,1.38,-.15,1.54,.75,1.66,b,.47,.8)
 poly(head,0,1.74,-.19,1.18,.22,1.37,color,.35,.91)
 head.box(lit,0,1.65,.58,.57,.13,.1)
 if(k==='aa'){
   for(const x of [-.61,.61]){
     head.box(shade,x,1.9,.25,.5,.48,1.8,[-.52,0,0])
     head.box(amber,x,2.34,1.05,.38,.37,.18,[-.52,0,0])
   }
 }else if(k==='cannon'){
    head.beam(dark,[0,1.57,.08],[0,2.3,2.42],.22,.17)
    head.box(gold,0,2.28,2.39,.45,.41,.54,[-.28,0,0])
 }else barrels(head,big?2:1,k==='scout'?1.58:2.33,steel,1.48)
 if(k!=='aa')head.cyl(steel,-.18,1.91,-.28,.33,.37,.15,8)
}
function boat(s,head,k,c,b,a){
 const long=k==='cruiser',sub=k==='sub',l=long?5.6:k==='cutter'?3.63:4.42
 if(sub){
   s.orb(shade,0,.14,0,.76,.65,2.41,[],1)
   s.box(c,0,.9,-.49,.55,.69,.88)
   s.cyl(tire,0,1.4,-.62,.07,.07,.67,5);s.box(gold,0,1.75,-.56,.21,.15,.33)
   s.box(b,0,.34,-1.22,2.1,.16,.69);return
 }
 poly(s,0,.37,0,1.68,.76,l,shade,.62,1.18,.11)
 poly(s,0,.69,.06,1.83,.22,l*1.03,b,.72,1.04)
 poly(s,0,.85,.09,1.76,.14,l,light,.66,1)
 poly(s,0,1.18,-.24,1.31,.71,1.64,c,.29,.85)
 poly(s,0,1.67,-.2,1.37,.35,1.18,glass,.28)
 poly(s,0,1.91,-.27,1.31,.15,1.24,c,.26)
 mast(s,.2,1.95,-.48,a,1.18)
 for(const x of [-.5,.5])s.cyl(steel,x,1.31,-1.05,.19,.23,.95,6)
 if(k==='barge'){
   for(const q of [-1,1])crate(s,q*.33,.95,1.21,.63,gold)
 }else{
   head.cyl(b,0,1.03,0,.47,.55,.38,8)
   barrels(head,long?2:1,long?1.54:1,shade,1.18)
   if(long)helipad(s,0,.98,-1.93,c,.68)
 }
}
function aircraft(s,rotor,k,c,b,a){
 const heli=k==='heli',big=k==='bomber'
 if(heli){
   s.orb(c,0,.52,0,.69,.61,1.38,[],1)
   s.orb(glass,0,.6,.84,.63,.5,.76,[],1)
   s.beam(b,[0,.5,-.61],[0,.78,-2.36],.47,.14)
   s.box(c,0,1,-2.24,.13,.82,.47,[.24,0,0])
   s.box(a,0,.71,-2.09,1.2,.11,.31)
   s.cyl(steel,0,1.2,0,.12,.13,.37,6)
   for(const q of [-1,1]){
     s.box(dark,q*.62,-.2,0,.1,.1,1.94)
     s.box(shade,q*.71,.26,0,.84,.21,.53)
     s.cyl(tire,q*.91,.18,.24,.19,.19,.82,6,[H,0,0])
   }
   for(let i=0;i<2;i++)rotor.box(tire,0,1.42,0,4.7,.07,.13,[0,i*H,.005])
   rotor.cyl(gold,0,1.48,0,.19,.21,.18,8)
 }else{
   s.orb(c,0,.34,0,.48,.45,1.99,[],1)
   s.cyl(light,0,.29,1.58,.015,.38,1.31,7,[H,0,0])
   s.orb(glass,0,.67,.29,.34,.32,.79,[],1)
   for(const q of [-1,1]){
     s.box(c,q*1.04,.32,-.53,big?3.16:2.63,.19,big?1.55:.94,[0,.54*q,0])
     s.box(b,q*.54,.88,-1.31,.13,.96,.79,[.46,0,-q*.37])
     s.cyl(steel,q*.58,.23,-.9,.25,.27,1.68,8,[H,0,0])
     s.cyl(amber,q*.58,.23,-1.8,.19,.19,.15,7,[H,0,0])
     s.cyl(white,q*1.56,.19,-.48,.14,.11,1.21,6,[H,0,0])
   }
 }
}
function infantry(s,head,k,c,b,a){
 for(let i of [-1,1]){
   s.box(dark,.21*i,.31,i*.15,.29,.62,.38)
   s.box(c,.46*i,.9,.06,.23,.47,.4,[-.52,0,0])
 }
 s.box(b,0,.8,0,.74,.66,.5)
 s.box(c,0,.93,.13,.63,.51,.48)
 s.box(glass,0,1.36,.05,.64,.53,.62)
 s.box(a,0,1.4,.375,.5,.14,.05)
 s.cyl(c,0,1.62,0,.32,.51,.32,7)
 if(k==='medic'){
   s.box(white,0,1.04,-.41,.85,.73,.41)
   for(const p of [0,H])s.box(0xd6423d,0,1.05,-.62,.57,.15,.12,[0,0,p])
 }else{
   const a=k==='rocket'
   s.box(a?steel:dark,.33,1.07,.53,a?.34:.17,a?.32:.22,k==='ranger'?1.67:1.34)
   if(a)s.box(gold,.33,1.09,1.11,.39,.39,.21)
 }
}
export function model(k,side){
 const root=group(),s=new Sculpt(),t=new Sculpt(),joint=group(root),team=tint(side),d=table[k]
 if(buildings[k])facility(s,t,k,...team)
 else if(d.domain==='v')vehicle(s,t,k,...team)
 else if(d.domain==='g')infantry(s,t,k,...team)
 else if(d.domain==='s')boat(s,t,k,...team)
 else aircraft(s,t,k,...team)
 if(d.domain==='s')joint.position.z=k==='cruiser'?1.54:1.19
 if(t.p.length)t.bake(joint,'matte')
 s.bake(root,'matte')
 root.scale.setScalar(d.domain==='g'?.74:d.domain==='v'?.81:d.domain==='a'?.86:1)
 return root
}
