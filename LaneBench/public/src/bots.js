// Transparent, deterministic local opponents. No name here denotes a language model.
import {HEROES,LANE,dist,forward,clamp,nextBuy} from './rules.js'
export function baseline(obs,style=obs.config[obs.side]){
  const {self:h,enemy:e,minions,towers,side}=obs
  const kit=HEROES[h.role], f=forward(side), a={}
  const buy=nextBuy(h)
  if(buy)a.buy=buy
  if(h.hp<=0||h.recall)return a
  const rush=style==='rush', farm=style==='farm', melee=h.role==='warrior', mage=h.role==='mage'
  const tower=towers.find(t=>t.side!==side), base=towers.find(t=>t.side===side)
  const threats=minions.filter(u=>u.side!==side).sort((u,v)=>dist(u,h)-dist(v,h))
  const troops=minions.filter(u=>u.side===side&&tower.hp>0&&dist(u,tower)<tower.range)
  const best=threats.filter(t=>dist(t,h)<h.range+.65).sort((a,b)=>a.hp-b.hp)[0]||threats[0]
  const d=e.hp>0?dist(e,h):Infinity, x=f*h.x, foe=f*e.x
  const danger=tower.hp>0&&(tower.target===h.id || dist(h,tower)<tower.range+.08&&!troops.length)
  const limit=tower.hp>0&&!troops.length?LANE.tower-tower.range-.38:LANE.fountain-LANE.sanctuary-.5
  const ratio=h.hp/h.maxHp
  const back=ratio<(rush?.14:farm?.53:.31)&&!(e.hp>0&&e.hp<h.ad*1.2&&d<h.range)
    ||(x<-LANE.tower&&ratio<.9)
  const hunt=!farm&&d<(rush?10:7.6)&&foe<limit+h.range-.3&&(rush||e.hp/e.maxHp<=ratio+.1)
  const safeLast=best&&best.hp<=h.ad&&dist(h,best)<=h.range+.3&&(!rush||d>h.range)
  const ready=k=>h.level>=kit[k].lv&&h.cool[k]<=.05&&h.energy>=kit[k].cost
  const cast=(k,p)=>{a.skill=k;a.aim=[p.x,p.z]}
  const predict=(target,t)=>({x:target.x+(target.walking?target.dx*target.speed*t:0),z:target.z+(target.walking?target.dz*target.speed*t:0)})
  let target=back||danger?null:hunt&&!safeLast?e:best
  let px=target?f*target.x-h.range+.48:troops.length?LANE.tower-h.range+.3:1.1
  let pz=target?.z??.4*f
  if(back){px=-LANE.fountain;pz=0}
  else if(danger){px=LANE.tower-tower.range-2;pz=-f}
  else if(!rush&&!melee&&d<h.range-.5&&h.cd>.25){px=x-1.45;pz=h.z}
  else if(farm&&d<h.range+1&&foe<=2){px=foe-h.range-1;pz=1.5*f}
  else if(tower.hp&&target===e)px=Math.min(px,LANE.tower-tower.range-(rush?-.32:.35))
  if(base.hp>0&&Math.abs(x+LANE.tower)<3.3&&(x+LANE.tower)*(px+LANE.tower)<0){
    px=-LANE.tower+Math.sign(px+LANE.tower);pz=Math.sign(h.z||f)*2
  }
  a.move=[f*clamp(px,-LANE.x,limit),pz]
  a.attack=safeLast&&!danger?best.id:(farm?'farm':'auto')
  if(danger&&troops.length&&!back)delete a.attack
  const mark=!farm&&d<=kit.q.range+1?e:best
  if(melee){
    if(ready('r')&&d<3.2&&e.hp/e.maxHp<.69)cast('r',e)
    else if(ready('e')&&(d<2.35||danger||threats.filter(u=>dist(u,h)<2.2).length>=2))cast('e',h)
    else if(ready('q')&&!h.root){
      if(back||danger)cast('q',{x:a.move[0],z:pz})
      else if(mark&&f*mark.x<=limit+.25&&dist(h,mark)<4.4&&(!farm||mark!==e))cast('q',mark)
    }
  }else {
    const peril=obs.zones.find(s=>s.side!==side&&dist(s,h)<s.r)
    if(!mage&&ready('e')&&(danger||peril||d<2.8||back)){
      cast('e',{x:h.x-2.3*f,z:Math.sign(-h.z||f)*2.3})
    }else if(mage&&ready('e')&&d<6.4)cast('e',predict(e,.18))
    else if(ready('r')&&d<kit.r.range+.25)cast('r',e.root?e:predict(e,.27))
    else if(ready('q')&&mark&&dist(h,mark)<kit.q.range)cast('q',predict(mark,.12))
    if(peril&&!rush)a.move=[h.x-1.4*f,Math.sign(h.z-peril.z||f)*3.85]
  }
  return a
}
