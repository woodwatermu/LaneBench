import {dist,clamp,closest} from './core.js'
import {arm,guns,tools} from './weapons.js'
import {point} from './combat.js'
import {lineClear} from './range.js'

const preferences={
 rifle:['pine','dusk','comet','prism'],rush:['fox','mist','comet'],scope:['owl','eclipse','prism'],
 close:['wave','bore','fox'],heavy:['anchor','bore']
}
export const lootName=item=>[item.gun&&guns[item.gun].name,item.armor&&'护甲 '+item.armor,
 item.kits&&'医疗包 ×'+item.kits,item.utility&&tools[item.utility].name,item.ammoPack&&'备弹'].filter(Boolean).join(' · ')
const stow=p=>({gun:p.gun,ammo:p.ammo,reserve:p.reserve})
const change=(p,item)=>{
 const {flashed,fire}=p
 arm(p,item.gun,item.ammo,item.reserve)
 p.flashed=flashed;p.fire=fire;p.cool=.21;p.recoil=0
}
const score=(p,id)=>guns[id].price+(preferences[p.pick]?.includes(id)?2180:0)
const takeGun=(p,u)=>{
 if(!u.gun||p.gun===u.gun||p.spare?.gun===u.gun||p.pick==='items')return false
 if(!p.spare||!p.spare.ammo&&!p.spare.reserve||!p.ammo&&!p.reserve)return true
 return score(p,u.gun)>Math.min(score(p,p.gun),score(p,p.spare.gun))+95
}
const space=(p,u)=>u.gun===p.gun&&p.reserve<guns[p.gun].reserve||p.spare&&u.gun===p.spare.gun&&p.spare.reserve<guns[u.gun].reserve
const near=(p,u)=>dist(p,u)<=2.6&&Math.abs(p.y-u.y)<1.44
// You can see loot through a pane, but cannot reach it until the pane breaks.
// Use the same solid geometry for the interaction prompt and for pickup.
export function canReach(world,p,u){
 if(!near(p,u))return false
 const src={x:p.x,y:p.y+1.21,z:p.z}
 const dir={x:u.x-p.x,y:u.y+.68-src.y,z:u.z-p.z}
 return !world.trace(src,dir,1).hit
}
const visible=(s,p,u,d)=>d<=38&&Math.abs(u.y-p.y)<4.4&&lineClear(s.world,p,u,s.smoke,p.y+1.45,u.y+.88)
const has=value=>value?.gun||value?.kits||value?.utility||value?.ammoPack||value?.armor
const replace=(s,item,remainder)=>{
 const next=s.items.slice(),i=next.indexOf(item)
 if(i<0)return
 if(has(remainder))next[i]=remainder
 else next.splice(i,1)
 s.items=next
}
export function chooseLoot(s,p){
 const allowGun=p.pick!=='items'
 let best=null,min=Infinity,supply=null,air=Infinity
 for(const u of s.items){
   const n=dist(p,u)
   if(u.kind==='air'&&n<air){air=n;supply=u}
   if(n>38||p.ignore?.get(u.id)>s.time||p.pick==='skip')continue
   if(dist(u,s.zone)>s.zone.r+2&&n>3.5)continue
   const gun=allowGun&&takeGun(p,u)
   const value=(gun?6+clamp((score(p,u.gun)-score(p,p.gun))/440,0,12):0)+
     (u.kits&&p.kits<3?7:0)+(u.armor>p.armor?12:0)+(!p.utility&&u.utility?4:0)+
     (space(p,u)||u.ammoPack&&p.reserve<guns[p.gun].reserve?3:0)
   if(!value)continue
   const rank=n-value*.42
   if(rank>=min||!visible(s,p,u,n))continue
   min=rank;best=u
 }
 p.found=best;p.air=supply
 return {supplies:+!!best,lootRange:best?Math.round(dist(p,best)):999,upgrade:+!!(best&&takeGun(p,best)),
   nearby:+!!(best&&canReach(s.world,p,best)),airdrop:+!!supply,airRange:supply?Math.round(air):999}
}
export function lootStats(){
 return {pickups:0,weaponChanges:0,ammoPacks:0,air:0,heals:0,storm:0,travel:0}
}
export function collect(s,p,manual=false){
 if(p.heal||s.time<p.collectAt||p.pick==='skip'&&!manual)return
 const u=manual?closest(p,s.items,it=>canReach(s.world,p,it)):p.found
 if(!u||!s.items.includes(u)||!canReach(s.world,p,u))return
 const st=s.stats[p.side],left={...u},added={}
 let equipped=false
 if(u.gun&&space(p,u)){
   const gun=p.gun===u.gun?p:p.spare
   const k=Math.min(guns[u.gun].reserve-gun.reserve,u.ammo+u.reserve)
   gun.reserve+=k;added.ammoPack=1;st.ammoPacks++
   delete left.gun;delete left.ammo;delete left.reserve
 }else if(u.gun&&(manual&&p.gun!==u.gun||takeGun(p,u))){
   const old=stow(p)
   if(!p.spare||!p.spare.ammo&&!p.spare.reserve||score(p,old.gun)>=score(p,p.spare.gun))p.spare=old
   if(p.spare.gun===u.gun)p.spare=old
   if(!manual&&score(p,u.gun)<score(p,p.gun)&&p.ammo+p.reserve){
     p.spare=stow(u)
   }else{
     change(p,u);equipped=true;st.weaponChanges++
   }
   added.gun=u.gun;delete left.gun;delete left.ammo;delete left.reserve
 }
 if(u.ammoPack&&p.reserve<guns[p.gun].reserve){
   p.reserve=Math.min(guns[p.gun].reserve,p.reserve+guns[p.gun].clip*2)
   added.ammoPack=1;st.ammoPacks++;delete left.ammoPack
 }
 if(u.armor>p.armor){added.armor=p.armor=u.armor;delete left.armor}
 if(u.kits&&p.kits<3){
   const amount=Math.min(3-p.kits,u.kits)
   added.kits=amount;left.kits-=amount;p.kits+=amount
 }
 if(u.utility&&!p.utility){p.utility=added.utility=u.utility;delete left.utility}
 if(!has(added))return
 p.ignore.set(u.id,s.time+7)
 if(u.kind==='air'){st.air++;left.kind='supply'}
 replace(s,u,left)
 p.found=null;p.collectAt=s.time+.37;st.pickups++
 s.note('pickup',{side:p.side,...point(u),item:added,equipped,source:u.kind})
}
export function inventory(s,p,request){
 const st=s.stats[p.side]
 if(p.heal){
   if(p.hit>p.heal-2.4||p.sprint){p.heal=0;p.useAt=s.time+.35}
   else if(p.heal<=s.time){
     p.kits--;p.heal=0;p.hp=Math.min(100,p.hp+55);p.useAt=s.time+.35;st.heals++
     s.note('heal',{side:p.side,hp:p.hp,...point(p)})
   }
 }
 if(p.heal||s.time<p.useAt)return
 if(request==='heal'&&p.kits>0&&p.hp<100&&!p.sprint){
   p.heal=s.time+2.4;p.loading=0;p.zoom=false
 }else if(request==='swap'&&p.spare&&p.spare.ammo+p.spare.reserve>0){
   const q=p.spare;p.spare=stow(p);change(p,q)
   p.useAt=s.time+.84;st.weaponChanges++
   s.note('swap',{side:p.side,gun:p.gun,...point(p)})
 }
}
export function dropCrate(s,p){
 const u={id:s.serial++,...point(p),kind:'fallen',...stow(p),kits:p.kits,armor:p.armor,utility:p.utility}
 if(!u.ammo&&!u.reserve)delete u.gun
 if(has(u))s.items=s.items.concat(u)
}
