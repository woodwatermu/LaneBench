// Codex's benchmark entrant. Pure policy: no clock, process state or hidden inputs.
// All coordinates are world coordinates. "f" mirrors both axes when switching ends.
import { HEROES, HZ, ITEMS, LANE, WAVE, clamp, dist, forward, priceFor } from '../public/src/rules.js'

const builds = {
  warrior: ['blade', 'plate', 'fang', 'boots', 'bow', 'veil'],
  ranger: ['bow', 'plate', 'fang', 'blade', 'boots', 'veil'],
  mage: ['book', 'veil', 'orb', 'boots', 'plate', 'bow']
}

function purchase(me) {
  const goal = builds[me.role].find(id => !me.items.includes(id))
  if (!goal) return
  if (priceFor(me, goal).ok) return goal
  const parts = me.items.slice()
  for (const part of ITEMS[goal].parts) {
    const i = parts.indexOf(part)
    if (i >= 0) parts.splice(i, 1)
    else if (priceFor(me, part).ok) return part
  }
}

const xy = p => [p.x, p.z]
const ratio = h => (h.hp + h.shield) / h.maxHp
const factor = (def, pen) => 200 / (200 + Math.max(0, def - pen))
function predict(h, t) {
  const d = !h.walking || h.root ? 0 : t * h.speed * (h.slow ? .56 : 1)
  return {
    x:clamp(h.x + (h.dx ?? 0)*d, -LANE.x, LANE.x),
    z:clamp(h.z + (h.dz ?? 0)*d, -LANE.z, LANE.z)
  }
}

// Estimate HP when a shot would arrive, so an arrow does not follow a lethal
// allied projectile. Count melee allies only if already at striking distance.
function estimate(u, seconds, obs) {
  let hp = u.hp
  for (const s of obs.shots) {
    if (s.target === u.id && dist(s, u) / s.speed <= seconds) hp -= s.dmg
  }
  for (const m of obs.minions) {
    if (m.kind === 'melee' && m.target === u.id && dist(m, u) <= m.range && m.cd < seconds) hp -= m.ad
  }
  return hp
}

function farming(obs, me, foes, dt) {
  const missile = HEROES[me.role].missile
  const options = []
  for (const u of foes) {
    const distance = dist(me,u)
    const eta = Math.max(me.cd, (distance - me.range) / me.speed, 0) + (missile ? Math.min(distance,me.range) / missile : 0)
    const hp = estimate(u, eta, obs)
    if (hp <= 0) continue
    const secure = hp <= me.ad && distance <= me.range + dt * me.speed
    const score = (secure ? 1000 : 0) + WAVE[u.kind].gold - 35 * Math.max(0, distance - me.range) - hp * .12
    options.push({u, score, secure, distance})
  }
  return options.sort((a,b) => b.score - a.score)[0]
}

// Try directions in mirrored order. For an incoming piercing shot, test closest
// approach in relative velocity space. Delayed area spells are tested on impact.
function dodge(obs, me, dest, limit, dash) {
  const zones = obs.zones.filter(s => s.side !== me.side && dist(s,me) < s.r + 3)
  const shots = obs.shots.filter(s => s.side !== me.side && s.kind === 'pierce' && !s.hit?.includes(me.id))
  if (!zones.length && !shots.length) return dest
  const f = forward(me.side)
  const speed = me.speed * (me.slow ? .56 : 1)
  let best = dest, least = Infinity
  for (let k = -1; k < 16; k++) {
    const p = k < 0 ? dest : {
      x:f * clamp(f*me.x + 3.4 * Math.cos(Math.PI*k/8), -LANE.x, limit),
      z:f * clamp(f*me.z + 3.4 * Math.sin(Math.PI*k/8), -LANE.z, LANE.z)
    }
    const rate = speed / Math.max(.01,dist(me,p))
    const vx = (p.x-me.x)*rate, vz = (p.z-me.z)*rate
    let cost = dist(p,dest)
    for (const s of zones) {
      const t = dash ? 1 : Math.min(1, Math.max(s.delay-me.root,0)*rate)
      const gap = Math.hypot(me.x + (p.x-me.x)*t - s.x, me.z + (p.z-me.z)*t - s.z) - s.r
      if (gap < .16) cost += 100 + 15 * (.16-gap)
    }
    for (const s of shots) {
      const x = (dash ? p : me).x - s.x, z = (dash ? p : me).z - s.z
      const dx = vx - s.dx*s.speed, dz = vz - s.dz*s.speed
      const time = clamp(-(x*dx+z*dz)/(dx*dx+dz*dz), 0, s.remaining/s.speed)
      if (Math.hypot(x+dx*time,z+dz*time) < s.r + me.radius + .05) cost += 35
    }
    if (cost < least) { best = p; least = cost }
  }
  return best
}

export default function decide(obs) {
  const {self:me, enemy:them, side} = obs
  const f = forward(side), role = me.role, kit = HEROES[role]
  const warrior = role === 'warrior', mage = role === 'mage'
  const tower = obs.towers.find(t => t.side !== side)
  const own = obs.towers.find(t => t.side === side)
  const dt = obs.config.decision / HZ
  const buy = purchase(me), action = buy ? {buy} : {}
  if (me.hp <= 0 || me.recall > 0) return action
  const can = k => me.cool[k] <= .05 && me.energy >= kit[k].cost && me.level >= kit[k].lv
  const cast = (skill, target) => Object.assign(action,{skill,aim:xy(target)})
  const limit = tower.hp > 0 ? LANE.tower - tower.range - .33 : LANE.fountain - LANE.sanctuary - .6
  const safe = (x,z) => ({x:f*clamp(f*x,-LANE.x,limit), z:clamp(z,-LANE.z,LANE.z)})
  const pos = f * me.x, enemyPos = f * them.x
  const d = them.hp > 0 && !them.invuln ? dist(me,them) : Infinity
  const foes = obs.minions.filter(u => u.side !== side && u.hp > 0)
  const farm = farming(obs, me, foes, dt)
  const aa = factor(them.armor,me.pen), ap = factor(them.mr,me.mpen)
  const qDamage = mage ? 146 + .84*me.ap : warrior ? 70 + 1.05*me.ad : 65 + 1.1*me.ad
  const rDamage = mage ? (315+1.35*me.ap)*ap : warrior ?
    (100+1.55*me.ad+.22*(them.maxHp-them.hp))*aa : (118+1.9*me.ad)*aa
  const burst = (d <= kit.q.range && can('q') ? qDamage * (mage ? ap : aa) : 0)
    + (can('r') && d < kit.r.range ? rDamage : 0) + (d < me.range+.2 && me.cd < .25 ? aa*me.ad : 0)
  const lethal = burst >= them.hp + them.shield && them.hp > 0
  const low = ratio(me) < .34 || (ratio(me) < .52 && ratio(me)+.21 < ratio(them))
  const retreat = (low && !lethal) || (pos < -LANE.tower && ratio(me) < .93)
    || (pos < -5 && ratio(me) < .53 && d > me.range)
  const defend = tower.target === me.id || pos > limit+.08
  const engage = !retreat && d < 9 && enemyPos < limit+me.range-.2
    && (lethal || ratio(me)+.15 >= ratio(them) || enemyPos < -3)
  const priority = farm?.secure && !lethal && (d > me.range || ratio(them) > .32)
  const nearest = farm?.u
  const sideStep = f * (Math.floor(obs.time*1.3)%2 ? 1 : -1)
  let dest
  if (retreat) {
    dest = {x:-f * LANE.fountain,z:0}
    if (pos > -10 && d > 9 && !foes.some(m => dist(m,me)<5) && pos > -3) {
      return {...action,recall:true}
    }
  } else if (engage && !priority && (warrior || !nearest || d < kit.range + 1.25)) {
    const gap = warrior ? 1.15 : me.cd > dt+.08 ? me.range+.35 : me.range-.55
    dest = safe(them.x - f*gap, them.z + sideStep * (warrior ? .27 : 1.1))
  } else if (nearest) {
    dest = safe(nearest.x - f*(me.range-.55), nearest.z)
  } else {
    dest = safe(f * (them.hp > 0 ? Math.min(enemyPos - me.range,1.8) : limit), -.75*f)
  }
  if (defend && !retreat) dest = safe(f*(limit-1.6), me.z)
  // Pass around the raised platform on the way to and from the fountain.
  if (own.hp > 0 && Math.abs(pos + LANE.tower)<3.5 && (me.x-own.x)*(dest.x-own.x) <= 0) {
    dest = {x:own.x + Math.sign(dest.x-own.x)*.8, z:Math.sign(me.z||f)*2.25}
  }
  const unsafeZone = obs.zones.some(s => s.side !== side && dist(s,me)<s.r+.35)
  const roll = role === 'ranger' && can('e') && !me.root &&
    (unsafeZone || (d < 5.35 && (them.buff || them.cd < .3 || retreat || me.hp < .6*me.maxHp)))
  if (roll && !unsafeZone && !retreat) dest = safe(them.x-f*4.35,me.z > them.z ? them.z+2 : them.z-2)
  dest = dodge(obs,me,dest,limit,roll)
  action.move = xy(dest)
  if (priority) action.attack = nearest.id
  else if (d <= me.range+me.speed*dt && !defend) action.attack = them.id
  else if (nearest && farm.distance <= me.range+me.speed*dt) action.attack = nearest.id

  if (warrior) {
    if (can('r') && d < 3.18 && (lethal || ratio(them) <= .47)) return cast('r',them)
    if (can('e') && (d < 2.31 || (defend && !me.shield))) return cast('e',me)
    if (can('q') && !me.root) {
      if (retreat || defend) return cast('q',dest)
      if (engage && d < 4.65 && enemyPos <= limit + 1 && (!them.shield || lethal)) {
        action.attack = them.id
        return cast('q',safe(them.x - f*.22,them.z))
      }
      if (d > 7 && nearest && nearest.hp <= qDamage && farm.distance < 4.5 && f*nearest.x <= limit)
        return cast('q',nearest)
    }
    if (can('e') && d > 7 && foes.filter(u => dist(me,u)<2.3).length>=2) return cast('e',me)
    return action
  }
  if (roll) return cast('e',dest)
  if (mage && can('e') && d < 6.65 && !them.root) return cast('e', predict(them,.16))
  // Wait for the snare before committing an expensive area spell.
  if (mage && can('r') && obs.zones.some(s=>s.side===side && s.root && dist(s,them)<=s.r)
    && me.energy < kit.q.cost + kit.r.cost) return action
  if (can('r') && d < kit.r.range && (!mage || them.root>.55 || them.slow || me.cool.e>1 || lethal)) {
    return cast('r',predict(them, mage ? .36 : .21))
  }
  if (can('q') && d < kit.q.range-.12) {
    return cast('q',predict(them, d/(mage?24:40)))
  }
  if (can('q') && d > 8 && nearest && farm.distance < kit.q.range && me.energy > 40) {
    if (nearest.hp <= qDamage || foes.length >= 2) return cast('q',nearest)
  }
  return action
}
