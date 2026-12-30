import {Sculpt,T,group,poly,crate,dark,shade,steel,light,gold,amber,cyan,glass,tire,tint} from './gfx.js'
import {table,buildings} from './arsenal.js'
const H=Math.PI/2,white=0xfffcf0,wood=0xb65940
const vertical=(s,x,y,z,r,h,c=shade)=>s.cyl(c,x,y+h/2,z,r,r*1.12,h,8)
function block(s,c,x,y,z,w,h,d,roof){
 s.round(c,x,y+h*.5,z,w,h,d,.251)
 s.round(roof,x,y+h,z,w+.145,.38,d+.181,.169)
 s.round(shade,x,y+h*.366,z+d*.495,.58*w,.756*h,.161,.073)
 for(const i of [-1,1])s.round(0xffe597,x+i*.132*w,y+h*.717,z+d*.5,w*.18,h*.297,.217,.071)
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
 const tilt=[0,0,-.81]
 s.pod(metal,0,h+.31,0,.355,.86)
 s.pod(0x8c83c2,-.21,h+1.02,0,1.34,.632,tilt,1,14)
 s.cyl(white,.009,h+1.246,0,1.35,1.36,.156,18,tilt)
 s.cyl(0xafa6eb,.087,h+1.328,0,1.106,1.113,.116,18,tilt)
 s.beam(shade,[-.09,h+1.21,0],[.89,h+2.067,0],.125,.103,9)
 s.orb(0xe3dbff,.935,h+2.113,0,.252,.248,.253)
}
function fort(s,head,kind,color,deep,h){
 s.cyl(steel,0,.48,0,1.13,1.36,.94,8)
 s.cyl(dark,0,1.03,0,.95,.98,.25,8)
 s.cyl(color,0,1.2,0,.9,.95,.13,8)
 head.round(color,0,1.578,0,1.888,.834,1.483,.331)
 head.round(deep,0,1.997,0,.748,.134,.615,.062)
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
     s.round(wood,q*2,.34,.3,.923,.67,5.934,.19)
     for(let j=0;j<7;j++)s.box(0xffb46e,q*2,.704,-2.216+j*.845,.935,.151,.804)
     for(const z of [-2.2,1.2,3.1]){
       vertical(s,q*2,0,z,.308,1.08,wood)
       s.pod(gold,q*2,1.097,z,.305,.2,[],1,8)
     }
   }
   block(s,light,0,.353,-2,4.622,1.22,1.867,c)
   s.round(c,-1.83,1.223,.143,1.262,1.399,1.66,.261)
   s.round(glass,-1.83,1.792,.143,1.188,.678,1.38,.193)
   s.round(gold,-1.83,2.641,.087,.776,1.463,.937,.212)
   s.beam(amber,[-1.83,1.38,-1.23],[-1.83,3.287,.064],.174,.181,9)
   s.round(gold,.011,3.423,.118,4.832,.693,.699,.217,[0,0,.18])
   s.pod(amber,-1.814,3.105,.21,.57,1.061,[H,0,0])
   s.cyl(gold,-1.814,3.105,.748,.411,.425,.121,12,[H,0,0])
   for(const q of [-1,1])s.cyl(shade,1.649+q*.137,2.777,.112,.057,.057,1.847,8)
   s.round(gold,1.649,1.872,.112,.68,.74,.625,.117)
   s.ring(dark,1.649,1.362,.112,.263,.093,0,0,0,12)
   return
 }
 s.round(0x824a6c,0,.201,0,size+.278,.338,size+.218,.168)
 s.round(0xffd09a,0,.378,0,size+.196,.191,size+.131,.094)
 if(mini){fort(s,head,k,c,b,1);return}
 if(tall){
   s.round(light,0,.95,0,4.64,1.2,4.32,.385)
   s.round(b,0,1.62,0,4.56,.413,4.325,.19)
   block(s,c,0,1.67,-.21,3.17,1.16,2.8,light)
   poly(s,0,2.92,-.2,2.86,.45,2.59,glass,.43,.95)
   s.round(c,0,3.19,-.18,3.28,.39,2.989,.19)
   s.box(white,0,3.416,-.18,1.16,.055,.96,[0,.785,0])
   s.box(c,0,3.459,-.18,.67,.055,.6,[0,.785,0])
   s.box(b,0,.86,2.09,1.54,1,.19)
   s.box(cyan,0,1.23,2.195,1.28,.072,.02)
   for(const x of [-1.87,1.87]){
     s.round(c,x,1.3,.02,.78,1.75,3.07,.352)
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
   // A barrel-vaulted hangar and a short runway share the original lot.
   s.round(b,0,1.127,-.352,3.762,1.433,2.411,.318)
   s.pod(c,0,1.622,-.362,1.878,2.614,[H,0,0],.79,18)
   for(const z of [-.764,.186])s.cyl(b,0,1.622,z,1.905,1.905,.098,18,[H,0,0],.79)
   s.round(white,0,1.454,.948,3.319,2.144,.311,.152)
   s.round(0x37264b,0,1.251,1.084,2.631,1.674,.195,.087)
   s.round(steel,0,.452,1.645,2.741,.183,1.11,.083)
   for(const q of [-1,1])s.box(gold,q*1.021,.552,1.638,.096,.024,.958)
 }else if(k==='radar'){
   s.pod(c,0,1.179,0,1.814,1.672,[],1,14)
   s.pod(b,0,1.852,0,1.824,.347,[],1,14)
   s.pod(steel,0,2.102,0,1.169,.373,[],1,14)
   for(const q of [-1,1]){
     s.round(0xffdc96,1.79*q,1.19,0,.112,.501,.505,.043)
     s.round(0xffdc96,1.21*q,1.19,1.323,.496,.501,.125,.05,[0,q*.72,0])
   }
   s.round(white,0,.995,1.781,.948,1.216,.293,.14)
   s.box(shade,0,.85,1.916,.61,.928,.11)
   radar(head,2.227,shade)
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
   const x=(i-(count-1)*.5)*.474,z=length,w=count>1?.174:.213
   head.cyl(steel,x,base,z*.526,w,w*1.127,z*.99,10,[H,0,0])
   head.pod(0xafa4d6,x,base,z,w*1.264,.518,[H,0,0],1,10)
   head.cyl(tire,x,base,z+.262,w*.81,w*.89,.036,10,[H,0,0])
 }
}
function tracks(s,x,side){
 s.round(tire,x,.442,0,.546,.836,2.828,.268)
 s.round(side,x,.915,0,.617,.204,2.788,.094)
 for(let i=-1;i<=1;i++)s.cyl(steel,x+Math.sign(x)*.237,.435,.866*i,.307,.307,.156,10,[0,0,H])
}
function vehicle(s,head,k,c,b,lit){
 const big=k==='titan',haul=k==='miner'
 if(!haul&&(k==='tank'||big||k==='cannon')){
   for(const j of [-1,1])tracks(s,j*.865,b)
 }else for(const j of [-1,1])for(const z of [-.95,.91]){
   s.cyl(tire,j*.851,.43,z,.41,.41,.42,8,[0,0,H])
   s.cyl(steel,j*1.075,.43,z,.21,.21,.075,8,[0,0,H])
 }
 s.round(c,0,.85,0,2.015,.831,2.814,.347)
 for(const x of [-.65,.65])s.box(0xffed94,x,.81,1.37,.33,.23,.14)
 if(haul){
   s.round(b,0,1.45,.82,1.77,.89,1.076,.239)
   s.round(glass,0,1.67,.89,1.758,.36,1.05,.141)
   s.round(c,0,1.96,.83,1.836,.283,1.227,.133)
   for(const x of [-.91,.91])s.box(gold,x,1.48,-.61,.15,.76,1.91,[-.15,0,0])
   s.box(shade,0,1.26,-.68,1.85,.26,1.85)
   for(let i=-1;i<=1;i++)head.orb(i?gold:0xfde677,i*.5,1.61,-.67,.4,.53,.64,[.12,.16,0],0)
   return
 }
 const color=k==='cannon'?light:c
 head.pod(b,0,1.253,-.068,.839,.314)
 head.round(color,0,1.548,-.116,1.676,.924,1.702,.387,[],2)
 head.box(lit,0,1.65,.58,.57,.13,.1)
 if(k==='aa'){
   for(const x of [-.61,.61]){
     head.round(shade,x,1.9,.25,.5,.48,1.8,.155,[-.52,0,0])
     head.box(amber,x,2.34,1.05,.38,.37,.18,[-.52,0,0])
   }
 }else if(k==='cannon'){
    head.beam(dark,[0,1.59,.08],[0,2.34,2.513],.296,.228)
    head.box(gold,0,2.28,2.39,.45,.41,.54,[-.28,0,0])
 }else barrels(head,big?2:1,k==='scout'?1.58:2.33,steel,1.48)
 if(k!=='aa')head.pod(b,-.17,2.016,-.287,.344,.243)
}
function boat(s,head,k,c,b,a){
 const long=k==='cruiser',sub=k==='sub',l=long?5.6:k==='cutter'?3.63:4.42
 if(sub){
   s.orb(shade,0,.14,0,.76,.65,2.41,[],1)
   s.box(c,0,.9,-.49,.55,.69,.88)
   s.cyl(tire,0,1.4,-.62,.07,.07,.67,5);s.box(gold,0,1.75,-.56,.21,.15,.33)
   s.box(b,0,.34,-1.22,2.1,.16,.69);return
 }
 // The low hull leaves room for the moving turret and its wake.
 poly(s,0,.443,0,1.894,.896,l,b,.739,1.204,.158)
 poly(s,0,.788,.089,2.132,.266,l*1.054,c,.794,1)
 poly(s,0,.894,.105,1.921,.171,l*.97,light,.786,1)
 s.round(c,0,1.276,-.187,1.563,.755,1.718,.264)
 s.round(glass,0,1.722,-.217,1.404,.458,1.336,.194)
 s.round(c,0,2.018,-.216,1.571,.243,1.499,.11)
 s.pod(steel,0,2.433,-.267,.155,.87)
 s.round(steel,0,2.74,-.267,.742,.227,.284,.105)
 for(const x of [-.449,.449])s.pod(b,x,1.364,-1.083,.274,.994,[],1,9)
 if(k==='barge'){
   for(const q of [-1,1])crate(s,q*.33,.95,1.21,.63,gold)
 }else{
   head.pod(shade,0,1.107,0,.584,.534)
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
   s.orb(c,0,.34,0,.643,.594,2.104,[],1)
   s.orb(gold,0,.34,1.696,.404,.389,.539)
   s.orb(0x91caff,0,.756,.296,.42,.363,.786,[],1)
   for(const q of [-1,1]){
     s.round(c,q*1.136,.325,-.264,big?3.25:2.754,.324,big?1.69:1.184,.159,[0,.398*q,0])
     s.round(b,q*.54,.88,-1.31,.249,.989,.832,.117,[.46,0,-q*.37])
     s.cyl(steel,q*.58,.23,-.9,.25,.27,1.68,8,[H,0,0])
     s.cyl(amber,q*.58,.23,-1.8,.19,.19,.15,7,[H,0,0])
     s.pod(white,q*1.631,.212,-.388,.18,1.316,[H,0,0],1,9)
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
 s.round(glass,0,1.368,.05,.786,.59,.711,.201)
 s.box(a,0,1.4,.409,.578,.156,.055)
 s.orb(c,0,1.667,0,.562,.404,.556)
 s.round(c,0,1.565,.308,.787,.168,.528,.076)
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
 const rim=buildings[k]?.032:d.domain==='g'?.049:.057
 if(t.p.length)t.bake(joint,'lit',true,rim)
 s.bake(root,'lit',true,rim)
 root.scale.setScalar(d.domain==='g'?.74:d.domain==='v'?.81:d.domain==='a'?.86:1)
 return root
}
