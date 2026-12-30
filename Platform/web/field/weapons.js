// All values belong to the arena simulator. They are tuned in game units.
const make=(name,type,price,damage,period,clip,reload,optimal,spread,kick,speed,zoom,color,more={})=>({
 name,type,price,damage,period,clip,reload,optimal,spread,kick,speed,zoom,color,
 pellets:1,reserve:clip*3,head:1.72,pierce:.25,...more
})
export const guns={
 ember:make('火花 P','手枪',0,23,.285,13,1.26,16,.012,.019,1,1.14,0xb6c9dd),
 judge:make('铜雀','重手枪',570,46,.435,7,1.66,24,.009,.041,.98,1.22,0xf5ac57,{head:2,pierce:.45}),
 mist:make('雾貂','冲锋枪',1180,17,.079,30,1.67,13,.021,.011,1.08,1.18,0x87dcbe),
 fox:make('赤狐','冲锋枪',1520,21,.088,25,1.65,16,.017,.013,1.03,1.24,0xf2694d),
 wave:make('涌潮','霰射枪',1420,15,.74,7,2.3,8,.073,.055,.97,1.15,0x77b6f4,{pellets:9,head:1.28}),
 bore:make('摧城','连发霰射枪',2200,12,.38,10,2.58,9,.079,.036,.92,1.16,0xe3905c,{pellets:8,head:1.3}),
 pine:make('青松','步枪',2050,25,.135,28,1.96,24,.012,.015,.96,1.41,0x69b7a5),
 dusk:make('暮光','突击步枪',2670,32,.11,26,2.2,29,.01,.021,.91,1.5,0xff7140,{pierce:.36}),
 prism:make('棱镜','精确步枪',3130,39,.175,19,1.89,36,.006,.019,.88,1.97,0x55d5ea,{pierce:.4}),
 comet:make('彗星','连发步枪',2830,24,.076,30,2.13,26,.009,.013,.94,1.47,0xae91ef,{burst:3}),
 anchor:make('重锚','支援机枪',3520,28,.084,68,3.48,31,.018,.017,.77,1.31,0xf5c254,{pierce:.37}),
 owl:make('夜枭','侦察狙击枪',3240,73,.82,8,2.45,43,.003,.062,.94,2.5,0x8bbfee,{pierce:.53,scope:true}),
 eclipse:make('日蚀','重狙击枪',4380,112,1.27,5,3.03,53,.002,.089,.79,3.4,0xffad48,{pierce:.7,scope:true,head:1.9})
}
export const armory=Object.entries(guns)
export const tools={
 vest:{name:'轻型护甲',price:390,armor:55},plate:{name:'重型护甲',price:760,armor:100},
 smoke:{name:'烟幕罐',price:190},flash:{name:'闪光球',price:260},frag:{name:'冲击弹',price:380}
}
export const merch={...guns,...tools}
export const gunNames=Object.fromEntries(armory.map(([k,v])=>[k,v.name]))
export const gunTable=armory.map(([k,g])=>[k,g.name,g.type,g.price,g.damage,g.pellets,g.period,g.clip,g.reload,g.optimal,g.zoom].join('/')).join(' ')
export function arm(p,k,ammo,reserve){
 const g=guns[k]
 Object.assign(p,{gun:k,ammo:ammo??g.clip,reserve:reserve??g.reserve,cool:0,loading:0,kick:0,burst:0,flashed:0,zoom:false,fire:-10})
}
export function equip(p,k){
 const item=merch[k]
 if(!Object.hasOwn(merch,k)||p.cash<item.price)return false
 if(guns[k]){
   if(k===p.gun)return false
   arm(p,k)
 }else if(item.armor){
   if(p.armor>=item.armor)return false
   p.armor=item.armor
 }else{
   if(p.utility)return false
   p.utility=k
 }
 p.cash-=item.price
 return true
}
export function scatter(g,distance,zoom,moving,crouched,kick){
 const base=g.scope&&!zoom?.044:g.spread
 const focus=g.pellets>1?.89:.56
 return base*(zoom?focus:1)*(crouched?.74:1)+
   (moving?(.013+(g.scope?.037:0))*(zoom?.72:1):0)+kick*.52
}
export function wound(g,distance,zone){
 const falloff=Math.max(g.pellets>1?.18:.52,1-Math.max(0,distance-g.optimal)/(g.optimal*1.65))
 return Math.round(g.damage*falloff*(zone==='head'?g.head:zone==='leg'?.77:1))
}
export function absorb(p,amount,pierce=0){
 const block=Math.min(p.armor,Math.round(amount*.51*(1-pierce)))
 p.armor-=block
 const damage=Math.min(p.hp,Math.max(0,amount-block))
 p.hp-=damage
 return {damage,block}
}
