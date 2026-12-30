// Pure-function LaneBench 1v1 MOBA policy for warrior, mage, and ranger.
import { HEROES, ITEMS, LANE, WAVE, forward, priceFor, clamp, dist } from '../public/src/rules.js'

const TOWER_CLEARANCE = 1.75
const ENEMY_TOWER_BUFFER = 0.35
const ENEMY_SANCTUARY_LIMIT = LANE.fountain - LANE.sanctuary - 0.55
const OWN_SANCTUARY_EDGE = -LANE.fountain + LANE.sanctuary
const OWN_HEAL_X = OWN_SANCTUARY_EDGE - 0.15

const BUILD_PLANS = {
  warrior: [
    { need: 'edge', unless: ['fang', 'blade'] },
    { need: 'shoe', unless: ['boots'] },
    { goal: 'plate' },
    { goal: 'fang' },
    { goal: 'boots' },
    { goal: 'blade' },
    { goal: 'bow' },
    { need: 'coat', unless: [] },
  ],
  mage: [
    { need: 'mote', unless: ['book', 'orb'] },
    { need: 'shoe', unless: ['boots'] },
    { goal: 'veil' },
    { goal: 'book' },
    { goal: 'boots' },
    { goal: 'orb' },
    { goal: 'plate' },
    { goal: 'bow' },
  ],
  ranger: [
    { need: 'edge', unless: ['fang', 'bow', 'blade'] },
    { need: 'shoe', unless: ['boots'] },
    { goal: 'plate' },
    { goal: 'fang' },
    { goal: 'bow' },
    { goal: 'boots' },
    { goal: 'blade' },
    { need: 'coat', unless: [] },
  ],
}

const alive = u => !!u && u.hp > 0
const round3 = v => Math.round(v * 1000) / 1000
const pt = (x, z) => [round3(clamp(x, -LANE.x + 0.25, LANE.x - 0.25)), round3(clamp(z, -LANE.z + 0.25, LANE.z - 0.25))]

function toward(a, b, maxD) {
  const d = dist(a, b)
  if (d < 1e-6) return { x: a.x, z: a.z }
  const t = clamp(maxD / d, 0, 1)
  return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }
}

function lineDist(p, a, b) {
  const dx = b.x - a.x
  const dz = b.z - a.z
  const lenSq = dx * dx + dz * dz
  const t = lenSq < 1e-9 ? 0 : clamp(((p.x - a.x) * dx + (p.z - a.z) * dz) / lenSq, 0, 1)
  return Math.hypot(a.x + dx * t - p.x, a.z + dz * t - p.z)
}

function moveSpeed(u) {
  return (u.speed || 3.4) * (u.slow > 0 ? 0.56 : 1)
}

function predictPos(u, dt) {
  if (!u || u.root > 0 || !u.walking || dt <= 0) return { x: u.x, z: u.z }
  const spd = moveSpeed(u)
  return {
    x: clamp(u.x + u.dx * spd * dt, -LANE.x + 0.35, LANE.x - 0.35),
    z: clamp(u.z + u.dz * spd * dt, -LANE.z + 0.35, LANE.z - 0.35),
  }
}

function physMult(attacker, target) {
  const eff = Math.max(0, (target.armor || 0) - (attacker.pen || 0))
  return 200 / (200 + eff)
}

function magMult(attacker, target) {
  const eff = Math.max(0, (target.mr || 0) - (attacker.mpen || 0))
  return 200 / (200 + eff)
}

function canCast(hero, key, cdSlack = 0) {
  const spec = HEROES[hero.role][key]
  if (!spec) return false
  if (hero.level < spec.lv) return false
  if ((hero.cool?.[key] || 0) > cdSlack) return false
  if (hero.energy < spec.cost) return false
  const isDash = (hero.role === 'warrior' && key === 'q') || (hero.role === 'ranger' && key === 'e')
  if (isDash && hero.root > 0) return false
  return true
}

function skillDamage(attacker, target, key) {
  const role = attacker.role
  if (role === 'warrior') {
    const mult = physMult(attacker, target)
    if (key === 'q') return Math.round((70 + 1.05 * attacker.ad) * mult)
    if (key === 'e') return Math.round(0.8 * attacker.ad * mult)
    if (key === 'r') return Math.round((100 + 1.55 * attacker.ad + 0.22 * (target.maxHp - target.hp)) * mult)
  } else if (role === 'mage') {
    const mult = magMult(attacker, target)
    if (key === 'q') return Math.round((146 + 0.84 * attacker.ap) * mult)
    if (key === 'e') return Math.round((85 + 0.5 * attacker.ap) * mult)
    if (key === 'r') return Math.round((315 + 1.35 * attacker.ap) * mult)
  } else if (role === 'ranger') {
    const mult = physMult(attacker, target)
    if (key === 'q') return Math.round((65 + 1.1 * attacker.ad) * mult)
    if (key === 'r') return Math.round((118 + 1.9 * attacker.ad) * mult)
  }
  return 0
}

function aaDamage(attacker, target) {
  return Math.max(1, Math.round(attacker.ad * physMult(attacker, target)))
}

function potentialShield(hero, cdSlack = 0.2) {
  if (!canCast(hero, 'e', cdSlack)) return 0
  if (hero.role === 'warrior') return Math.round(160 + 0.08 * hero.maxHp)
  if (hero.role === 'ranger') return Math.round(90 + 0.45 * hero.ad)
  return 0
}

function estimateBurst(attacker, target, cdSlack = 0.25) {
  let dmg = aaDamage(attacker, target)
  let energy = attacker.energy
  const role = attacker.role
  const order = role === 'mage' ? ['r', 'q', 'e'] : role === 'warrior' ? ['q', 'e', 'r'] : ['r', 'q']
  for (const key of order) {
    const spec = HEROES[role][key]
    if (attacker.level >= spec.lv && (attacker.cool?.[key] || 0) <= cdSlack && energy >= spec.cost) {
      dmg += skillDamage(attacker, target, key)
      energy -= spec.cost
    }
  }
  if (role === 'ranger') dmg += aaDamage(attacker, target)
  if (role === 'warrior') dmg += Math.round(aaDamage(attacker, target) * 0.8)
  return dmg
}

function chooseBuy(self) {
  const plan = BUILD_PLANS[self.role] || []
  for (const step of plan) {
    if (step.need) {
      if (self.items.includes(step.need)) continue
      if (step.unless && step.unless.some(u => self.items.includes(u))) continue
      if (priceFor(self, step.need).ok) return step.need
      return null
    }
    if (step.goal) {
      if (self.items.includes(step.goal)) continue
      if (priceFor(self, step.goal).ok) return step.goal
      const inv = self.items.slice()
      for (const part of ITEMS[step.goal].parts) {
        const idx = inv.indexOf(part)
        if (idx >= 0) {
          inv.splice(idx, 1)
        } else if (priceFor(self, part).ok) {
          return part
        }
      }
      return null
    }
  }
  return null
}

function isInsideEnemyTower(pos, enemyTower, buffer = ENEMY_TOWER_BUFFER) {
  return alive(enemyTower) && dist(pos, enemyTower) <= LANE.towerRange + buffer
}

function isInEnemySanctuary(pos, f) {
  return f * pos.x >= ENEMY_SANCTUARY_LIMIT
}

function isPointSafeFromZones(pos, enemyZones) {
  for (const z of enemyZones) {
    if (dist(pos, z) <= z.r + 0.14) return false
  }
  return true
}

function steerAroundTowers(self, dest, towers, f, allowEnemyTower, enemyTower) {
  let tx = clamp(dest.x, -LANE.x + 0.3, LANE.x - 0.3)
  let tz = clamp(dest.z, -LANE.z + 0.3, LANE.z - 0.3)

  if (f * tx > ENEMY_SANCTUARY_LIMIT) tx = f * ENEMY_SANCTUARY_LIMIT

  if (!allowEnemyTower && alive(enemyTower)) {
    const safeR = LANE.towerRange + ENEMY_TOWER_BUFFER
    const dDest = Math.hypot(tx - enemyTower.x, tz - enemyTower.z)
    if (dDest < safeR) {
      const dx = tx - enemyTower.x
      const dz = tz - enemyTower.z
      if (dDest < 0.05) {
        tx = enemyTower.x - f * safeR
      } else if (f * (tx - enemyTower.x) > -1.0) {
        const rx = enemyTower.x - f * Math.sqrt(Math.max(0.5, safeR * safeR - dz * dz))
        tx = clamp(rx, -LANE.x + 0.3, LANE.x - 0.3)
      } else {
        tx = enemyTower.x + (dx / dDest) * safeR
        tz = clamp(enemyTower.z + (dz / dDest) * safeR, -LANE.z + 0.3, LANE.z - 0.3)
      }
    }
  }

  const target = { x: tx, z: tz }
  for (const t of towers) {
    if (!alive(t)) continue
    if (dist(target, t) <= TOWER_CLEARANCE) continue
    if (lineDist(t, self, target) < TOWER_CLEARANCE) {
      const sideSign = Math.abs(self.z) >= 0.12
        ? Math.sign(self.z)
        : Math.abs(target.z) >= 0.12
          ? Math.sign(target.z)
          : 1
      const bypassZ = clamp(sideSign * 2.15, -LANE.z + 0.4, LANE.z - 0.4)
      const dirX = Math.sign(target.x - self.x) || f
      if (Math.abs(self.x - t.x) < 2.2 && Math.abs(self.z) < 1.95) {
        return { x: clamp(self.x + dirX * 1.15, -LANE.x + 0.3, LANE.x - 0.3), z: bypassZ }
      }
      return { x: clamp(t.x - dirX * 0.4, -LANE.x + 0.3, LANE.x - 0.3), z: bypassZ }
    }
  }
  return target
}

function findDodge(obs, self, enemy, enemyTower, enemyZones, enemyPierce, f, towerSafeForTank) {
  const spd = moveSpeed(self)
  const avoidTower = alive(enemyTower) && (!towerSafeForTank || self.aggro > 0.1 || enemyTower.target === self.id)

  // Urgent: escape enemy tower lock immediately.
  if (alive(enemyTower) && enemyTower.target === self.id && dist(self, enemyTower) <= LANE.towerRange + 0.4) {
    const awayX = self.x - enemyTower.x
    const awayZ = self.z - enemyTower.z
    const len = Math.hypot(awayX, awayZ) || 1
    const raw = {
      x: self.x + (awayX / len - f * 0.65) * 4.5,
      z: self.z + (awayZ / len) * 2.5,
    }
    const dashOut = dist(self, enemyTower) < LANE.towerRange - 0.8
    return { urgent: true, move: raw, needDash: dashOut, dashAim: raw, reason: 'tower' }
  }

  // Threat 1: Enemy delayed AoE zones (Mage E/R, Ranger R).
  let worstZone = null
  for (const z of enemyZones) {
    const d = dist(self, z)
    if (d <= z.r + 0.16) {
      if (!worstZone || z.delay < worstZone.delay) worstZone = z
    }
  }
  if (worstZone) {
    const needDist = Math.max(0, worstZone.r + 0.2 - dist(self, worstZone))
    const canWalkOut = self.root <= 0 && spd * Math.max(0.05, worstZone.delay - 0.04) >= needDist
    const bestDir = pickBestEscapeDir(self, worstZone, enemy, enemyTower, enemyZones, f, avoidTower, canWalkOut ? Math.max(needDist + 0.6, 2.2) : 3.2)
    return {
      urgent: true,
      move: bestDir,
      needDash: !canWalkOut,
      dashAim: bestDir,
      zone: worstZone,
      reason: 'zone',
    }
  }

  // Threat 2: Incoming enemy piercing skillshots (Mage Q, Ranger Q).
  let worstShot = null
  let worstT = Infinity
  for (const s of enemyPierce) {
    const rx = self.x - s.x
    const rz = self.z - s.z
    const proj = rx * s.dx + rz * s.dz
    if (proj < -0.3 || proj > s.remaining + 0.55) continue
    const px = -s.dz
    const pz = s.dx
    const perp = rx * px + rz * pz
    const hitW = s.r + self.radius + 0.18
    if (Math.abs(perp) < hitW) {
      const tHit = Math.max(0.04, proj / Math.max(1, s.speed))
      if (tHit < worstT) {
        worstT = tHit
        worstShot = { s, px, pz, perp, hitW, tHit }
      }
    }
  }
  if (worstShot) {
    const { s, px, pz, perp, hitW, tHit } = worstShot
    const cands = [1, -1].map(sign => {
      const need = sign * perp >= 0 ? hitW - Math.abs(perp) : hitW + Math.abs(perp)
      const dest = {
        x: self.x + px * sign * (need + 0.9),
        z: self.z + pz * sign * (need + 0.9),
      }
      let score = -need * 3
      if (Math.abs(dest.z) > LANE.z - 0.35 || Math.abs(dest.x) > LANE.x - 0.35) score -= 20
      if (avoidTower && isInsideEnemyTower(dest, enemyTower, 0.25)) score -= 30
      if (isInEnemySanctuary(dest, f)) score -= 40
      if (f * (dest.x - self.x) < 0) score += 0.4
      return { dest, need, score }
    })
    cands.sort((a, b) => b.score - a.score)
    const best = cands[0]
    const canWalkOut = self.root <= 0 && spd * Math.max(0.04, tHit - 0.04) >= best.need
    const lethalShot = s.dmg >= (self.hp + self.shield) * 0.85
    return {
      urgent: true,
      move: best.dest,
      needDash: !canWalkOut && (lethalShot || self.hp < self.maxHp * 0.4),
      dashAim: best.dest,
      reason: 'shot',
    }
  }

  return null
}

function pickBestEscapeDir(self, zone, enemy, enemyTower, enemyZones, f, avoidTower, stepDist) {
  let best = { x: self.x - f * stepDist, z: self.z }
  let bestScore = -1e9
  for (let i = 0; i < 16; i++) {
    const ang = (i * Math.PI * 2) / 16
    const cx = self.x + Math.cos(ang) * stepDist
    const cz = self.z + Math.sin(ang) * stepDist
    const clamped = {
      x: clamp(cx, -LANE.x + 0.35, LANE.x - 0.35),
      z: clamp(cz, -LANE.z + 0.35, LANE.z - 0.35),
    }
    const dZone = dist(clamped, zone)
    let score = dZone * 6
    if (dZone > zone.r + 0.2) score += 20
    if (!isPointSafeFromZones(clamped, enemyZones)) score -= 18
    if (avoidTower && isInsideEnemyTower(clamped, enemyTower, 0.2)) score -= 40
    if (isInEnemySanctuary(clamped, f)) score -= 50
    // Prefer retreating toward own side slightly so we don't accidentally int.
    score += -f * (clamped.x - self.x) * 0.8
    // Penalize hitting lane edges tightly.
    score -= Math.abs(clamped.z) * 0.25
    if (alive(enemy) && self.hp < self.maxHp * 0.45) {
      score += dist(clamped, enemy) * 0.5
    }
    if (score > bestScore) {
      bestScore = score
      best = clamped
    }
  }
  return best
}

function analyzeWave(obs, self, enemy, ownTower, enemyTower, f) {
  const allyMinions = []
  const enemyMinions = []
  for (const m of obs.minions) {
    if (!alive(m)) continue
    if (m.side === self.side) allyMinions.push(m)
    else enemyMinions.push(m)
  }

  let allyFrontX = null
  let allyZSum = 0
  let allyTowerTankCount = 0
  let allyTowerMaxHp = 0
  let allyTowerTotalHp = 0
  for (const m of allyMinions) {
    const fx = f * m.x
    if (allyFrontX === null || fx > allyFrontX) allyFrontX = fx
    allyZSum += m.z
    if (alive(enemyTower) && dist(m, enemyTower) <= LANE.towerRange - 0.1) {
      allyTowerTankCount++
      allyTowerTotalHp += m.hp
      if (m.hp > allyTowerMaxHp) allyTowerMaxHp = m.hp
    }
  }
  const allyAvgZ = allyMinions.length ? allyZSum / allyMinions.length : 0
  const towerSafeForTank = !alive(enemyTower) || (
    enemyTower.target !== self.id &&
    self.aggro <= 0.1 &&
    (allyTowerTankCount >= 2 || allyTowerMaxHp >= 310)
  )

  let enemyFrontX = null
  for (const m of enemyMinions) {
    const fx = f * m.x
    if (enemyFrontX === null || fx < enemyFrontX) enemyFrontX = fx
  }

  const missile = HEROES[self.role].missile
  const myAA = Math.round(self.ad)
  const spd = moveSpeed(self)

  const analyzed = enemyMinions.map(m => {
    const d = dist(self, m)
    const moveT = Math.max(0, (d - self.range) / Math.max(1, spd))
    const fireT = Math.max(self.cd, moveT)
    const flightT = missile > 0 ? Math.max(0, (Math.min(d, self.range) - m.radius * 0.48) / missile) : 0
    const hitT = fireT + flightT

    let inFlightBefore = 0
    let strictlyBefore = 0
    for (const s of obs.shots) {
      if (s.kind === 'pierce' || s.side !== self.side || s.target !== m.id) continue
      const sT = Math.max(0, (dist(s, m) - m.radius * 0.48) / Math.max(1, s.speed))
      if (sT <= hitT + 0.05) inFlightBefore += s.dmg
      if (sT < hitT - 0.04) strictlyBefore += s.dmg
    }

    let allyHitsBefore = 0
    let allyDmgNextSec = 0
    let targeters = 0
    for (const am of allyMinions) {
      if (am.target !== m.id) continue
      targeters++
      const amFlight = am.kind === 'melee' ? 0 : Math.max(0, (dist(am, m) - m.radius * 0.48) / 10)
      if (dist(am, m) <= am.range + 0.25) {
        if (am.cd + amFlight <= hitT + 0.05) allyHitsBefore += am.ad
        if (am.cd + amFlight <= hitT + self.period + 0.25) allyDmgNextSec += am.ad
      }
    }
    if (alive(ownTower) && ownTower.target === m.id) {
      const tFlight = Math.max(0, (dist(ownTower, m) - m.radius * 0.48) / 15)
      const tDmg = ownTower.ad * 0.77
      targeters += 2
      if (tFlight <= hitT + 0.06) allyHitsBefore += tDmg
      allyDmgNextSec += tDmg * 2
    }

    const predHp = m.hp - inFlightBefore - allyHitsBefore
    const predHpNext = m.hp - inFlightBefore - allyDmgNextSec
    const unsafeTower = !towerSafeForTank && alive(enemyTower) && dist(m, enemyTower) <= LANE.towerRange + ENEMY_TOWER_BUFFER - self.range * 0.9
    const value = m.kind === 'cannon' ? 3 : m.kind === 'ranged' ? 1.4 : 1.5

    return {
      m,
      d,
      hitT,
      predHp,
      predHpNext,
      strictlyBefore,
      targeters,
      unsafeTower,
      value,
      killableNow: predHp <= myAA && (m.hp - strictlyBefore > 0) && d <= self.range + 0.15,
      killableSoon: predHpNext <= myAA * 1.15 && (m.hp - strictlyBefore > 0),
      safeToShove: targeters === 0 || (predHpNext - myAA > myAA * 0.95),
    }
  })

  // Count enemy minions that would aggro us at current position, and ally minions near enemy.
  let enemyMinionsNearSelf = 0
  for (const m of enemyMinions) {
    if (dist(self, m) <= 4.1) enemyMinionsNearSelf++
  }
  let allyMinionsNearEnemy = 0
  if (alive(enemy)) {
    for (const m of allyMinions) {
      if (dist(enemy, m) <= 4.1) allyMinionsNearEnemy++
    }
  }

  return {
    allyMinions,
    enemyMinions,
    analyzed,
    allyFrontX,
    enemyFrontX,
    allyAvgZ,
    towerSafeForTank,
    allyTowerTankCount,
    allyTowerTotalHp,
    enemyMinionsNearSelf,
    allyMinionsNearEnemy,
  }
}

function bestPiercingAim(self, targets, range, radius, damage, enemy, enemyLeadPos) {
  let best = null
  let bestScore = 0
  const candidates = []
  if (enemyLeadPos) candidates.push(enemyLeadPos)
  for (const t of targets) candidates.push({ x: t.x, z: t.z })

  for (const cand of candidates) {
    if (dist(self, cand) > range + 0.5) continue
    const end = toward(self, cand, range)
    let score = 0
    let hitEnemy = false
    let kills = 0
    if (enemy && enemyLeadPos && lineDist(enemyLeadPos, self, end) <= radius + enemy.radius) {
      hitEnemy = true
      score += 18
    }
    for (const t of targets) {
      if (lineDist(t, self, end) <= radius + t.radius) {
        const isKill = t.hp <= damage
        if (isKill) {
          kills++
          score += t.kind === 'cannon' ? 24 : 11
        } else {
          score += 2.2
        }
      }
    }
    if (score > bestScore) {
      bestScore = score
      best = { aim: cand, score, hitEnemy, kills }
    }
  }
  return best
}

function chooseWarriorAction(obs, self, enemy, wave, ownTower, enemyTower, f, combat) {
  const act = {}
  const enemyAlive = alive(enemy) && enemy.invuln <= 0
  const dEnemy = enemyAlive ? dist(self, enemy) : Infinity

  // 1. Warrior R: lethal execute or strong all-in finisher.
  if (enemyAlive && canCast(self, 'r') && dEnemy <= 3.15) {
    const rDmg = skillDamage(self, enemy, 'r')
    const rLethal = rDmg >= enemy.hp + enemy.shield
    const inAllIn = combat.shouldAllIn && enemy.hp <= enemy.maxHp * 0.58
    const lastStand = self.hp <= self.maxHp * 0.26 && enemy.hp <= enemy.maxHp * 0.7
    if (rLethal || inAllIn || lastStand) {
      const aimPos = predictPos(enemy, 0.05)
      if (!isInsideEnemyTower(self, enemyTower, 0.15) || rLethal) {
        act.skill = 'r'
        act.aim = pt(aimPos.x, aimPos.z)
        return act
      }
    }
  }

  // 2. Warrior E: shield + slow in melee trade, or emergency shield when low/taking burst.
  if (canCast(self, 'e')) {
    const inTrade = enemyAlive && dEnemy <= 2.3 && (!isInsideEnemyTower(self, enemyTower, 0.2) || combat.lethalOnEnemy)
    const emergencyShield = combat.incomingZoneHit && self.hp < self.maxHp * 0.7
    const multiCs = !enemyAlive || dEnemy > 5.0
      ? wave.analyzed.filter(x => x.d <= 2.35 && x.predHp <= Math.round(self.ad * 0.8) && x.m.hp - x.strictlyBefore > 0).length >= 2
      : false
    if (inTrade || emergencyShield || multiCs) {
      act.skill = 'e'
      act.aim = enemyAlive ? pt(enemy.x, enemy.z) : pt(self.x + f, self.z)
      return act
    }
  }

  // 3. Warrior Q: engage / chase / lethal / safe cannon CS.
  if (canCast(self, 'q')) {
    if (enemyAlive && dEnemy <= 4.55 && dEnemy >= 1.1) {
      const qDmg = skillDamage(self, enemy, 'q')
      const qLethal = qDmg >= enemy.hp + enemy.shield
      const wantEngage = combat.lethalOnEnemy || (combat.shouldTrade && (canCast(self, 'e', 0.25) || self.shield > 0 || combat.shouldAllIn))
      if (qLethal || wantEngage) {
        const pred = predictPos(enemy, 0.08)
        // Aim to land on our side of enemy if close, or directly onto them if farther.
        const land = dist(self, pred) <= 3.8 ? pred : toward(self, pred, 3.8)
        const hitsQ = lineDist(pred, self, land) <= 0.83 + enemy.radius
        const landSafe = (!isInsideEnemyTower(land, enemyTower, 0.25) || (qLethal && !combat.enemyMatchPoint)) && !isInEnemySanctuary(land, f)
        if (hitsQ && landSafe) {
          act.skill = 'q'
          act.aim = pt(land.x, land.z)
          return act
        }
      }
    }
    // Use Q to secure an otherwise-unattainable cannon or 2+ dying minions when safe.
    if (self.energy >= 45 && (!enemyAlive || dEnemy > 5.2 || combat.ahead)) {
      const qRaw = Math.round(70 + 1.05 * self.ad)
      const qTargets = wave.analyzed.filter(x =>
        x.d <= 4.2 && x.d > self.range && x.predHp <= qRaw && x.m.hp - x.strictlyBefore > 0 && !x.unsafeTower
      )
      const urgentCannon = qTargets.find(x => x.m.kind === 'cannon')
      if (urgentCannon || qTargets.length >= 2) {
        const pick = urgentCannon || qTargets[0]
        const land = toward(self, pick.m, Math.min(3.8, pick.d))
        if (!isInsideEnemyTower(land, enemyTower, 0.3) && !isInEnemySanctuary(land, f)) {
          act.skill = 'q'
          act.aim = pt(land.x, land.z)
          return act
        }
      }
    }
  }

  return act
}

function chooseMageAction(obs, self, enemy, wave, ownTower, enemyTower, f, combat) {
  const act = {}
  const enemyAlive = alive(enemy) && enemy.invuln <= 0
  const dEnemy = enemyAlive ? dist(self, enemy) : Infinity
  const safeFromTowerAggro = !isInsideEnemyTower(self, enemyTower, 0.2)

  // 1. Mage R: guaranteed on rooted/recalling enemy, or lethal / heavily slowed.
  if (enemyAlive && canCast(self, 'r') && dEnemy <= 7.0 && (safeFromTowerAggro || combat.lethalOnEnemy)) {
    const rDmg = skillDamage(self, enemy, 'r')
    const rLethal = rDmg >= enemy.hp + enemy.shield
    if (enemy.root >= 0.62) {
      act.skill = 'r'
      act.aim = pt(enemy.x, enemy.z)
      return act
    }
    if (enemy.recall >= 0.72) {
      act.skill = 'r'
      act.aim = pt(enemy.x, enemy.z)
      return act
    }
    if (dEnemy <= 6.45 && (rLethal || (enemy.slow >= 0.65 && enemy.hp <= enemy.maxHp * 0.78))) {
      const aimPos = predictPos(enemy, enemy.slow > 0 ? 0.5 : 0.42)
      if (dist(self, aimPos) <= 7.0) {
        act.skill = 'r'
        act.aim = pt(aimPos.x, aimPos.z)
        return act
      }
    }
  }

  // 2. Mage E: root setup for R/Q, poke, or self-peel.
  if (enemyAlive && canCast(self, 'e') && dEnemy <= 6.5 && (safeFromTowerAggro || combat.lethalOnEnemy)) {
    const lead = enemy.root > 0 ? 0 : enemy.recall > 0.35 ? 0 : 0.26
    const aimPos = predictPos(enemy, lead)
    if (dist(self, aimPos) <= 6.45) {
      const comboReady = (self.level >= 4 && canCast(self, 'r', 0.45) && self.energy >= 60) || canCast(self, 'q', 0.45)
      const selfPeel = dEnemy <= 4.3
      const recallCancel = enemy.recall > 0.35
      if (comboReady || selfPeel || recallCancel || combat.lethalOnEnemy || self.energy >= 52) {
        act.skill = 'e'
        act.aim = pt(aimPos.x, aimPos.z)
        return act
      }
    }
  }

  // 3. Mage Q: high-value piercing poke + waveclear/CS.
  if (canCast(self, 'q')) {
    const qRaw = Math.round(146 + 0.84 * self.ap)
    const reserveEnergy = (self.level >= 4 && enemyAlive && (self.cool.r <= 1.2) && dEnemy <= 8.5) ? 40 : 20
    const canPoke = enemyAlive && dEnemy <= 7.4 && (safeFromTowerAggro || combat.lethalOnEnemy)
    const enemyLead = canPoke ? predictPos(enemy, enemy.root > 0 ? 0 : Math.min(0.42, (dEnemy / 12) * 0.85)) : null
    const best = bestPiercingAim(self, wave.enemyMinions, 7.6, 0.58, qRaw, canPoke ? enemy : null, enemyLead)
    if (best) {
      const mustHit = best.hitEnemy && (enemy.root > 0 || combat.lethalOnEnemy || enemy.recall > 0.2 || self.energy >= reserveEnergy)
      const goodFarm = best.kills >= 2 || (best.kills >= 1 && best.score >= 22) || (!enemyAlive && best.score >= 12)
      const pokeAndFarm = best.hitEnemy && best.score >= 20 && self.energy >= 32
      if (mustHit || pokeAndFarm || (goodFarm && self.energy >= reserveEnergy)) {
        act.skill = 'q'
        act.aim = pt(best.aim.x, best.aim.z)
        return act
      }
    }
  }

  return act
}

function chooseRangerAction(obs, self, enemy, wave, ownTower, enemyTower, f, combat) {
  const act = {}
  const enemyAlive = alive(enemy) && enemy.invuln <= 0
  const dEnemy = enemyAlive ? dist(self, enemy) : Infinity
  const safeFromTowerAggro = !isInsideEnemyTower(self, enemyTower, 0.2)

  // 1. Ranger R: undodgeable when enemy E is down, or lethal / slow setup.
  if (enemyAlive && canCast(self, 'r') && dEnemy <= 7.2 && (safeFromTowerAggro || combat.lethalOnEnemy)) {
    const rDmg = skillDamage(self, enemy, 'r')
    const rLethal = rDmg >= enemy.hp + enemy.shield
    const enemyEDown = (enemy.cool?.e || 0) > 0.45 || enemy.energy < 16 || enemy.root > 0.4 || enemy.recall > 0.45
    if (enemyEDown || rLethal || (combat.shouldAllIn && dEnemy <= 6.2)) {
      const lead = enemy.root > 0 || enemy.recall > 0.45 ? 0 : 0.36
      const aimPos = predictPos(enemy, lead)
      if (dist(self, aimPos) <= 7.4) {
        act.skill = 'r'
        act.aim = pt(aimPos.x, aimPos.z)
        return act
      }
    }
  }

  // 2. Ranger Q: fast piercing shot + 45% attack speed steroid.
  if (canCast(self, 'q')) {
    const qRaw = Math.round(65 + 1.1 * self.ad)
    const canPoke = enemyAlive && dEnemy <= 7.5 && (safeFromTowerAggro || combat.lethalOnEnemy)
    const enemyLead = canPoke ? predictPos(enemy, enemy.root > 0 ? 0 : Math.min(0.28, (dEnemy / 20) * 0.85)) : null
    const best = bestPiercingAim(self, wave.enemyMinions, 7.8, 0.35, qRaw, canPoke ? enemy : null, enemyLead)
    const reserve = (self.level >= 4 && enemyAlive && self.cool.r <= 1.0 && dEnemy <= 8.0) ? 32 : 18
    if (best) {
      const inDuel = canPoke && dEnemy <= self.range + 0.4 && self.buff <= 0.25
      const goodPoke = best.hitEnemy && (combat.lethalOnEnemy || inDuel || self.energy >= reserve)
      const goodFarm = best.kills >= 2 || (best.kills >= 1 && best.score >= 22) || (!enemyAlive && self.buff <= 0.2 && wave.enemyMinions.length >= 2)
      if (goodPoke || (goodFarm && self.energy >= reserve)) {
        act.skill = 'q'
        act.aim = pt(best.aim.x, best.aim.z)
        return act
      }
    }
  }

  // 3. Ranger E: save for dodging enemy R when enemy is lv4+ and has R up; otherwise shield-duel / chase lethal / escape.
  if (enemyAlive && canCast(self, 'e')) {
    const enemyRThreat = enemy.level >= 4 && (enemy.cool?.r || 0) <= 2.2 && enemy.energy >= 26
    if (combat.wantRetreat && dEnemy <= 5.6 && self.hp < self.maxHp * 0.4) {
      const dashPos = { x: self.x - f * 3.1, z: clamp(self.z * 0.6, -3.4, 3.4) }
      act.skill = 'e'
      act.aim = pt(dashPos.x, dashPos.z)
      return act
    }
    if (!enemyRThreat && combat.shouldAllIn && dEnemy <= self.range + 0.3 && self.shield <= 0 && self.hp < self.maxHp * 0.88) {
      // Strafe-dash to stay in AA range while getting shield and staying out of enemy tower.
      const signZ = self.z > 0.5 ? -1 : 1
      const cand = { x: self.x - f * 0.6, z: clamp(self.z + signZ * 2.4, -3.5, 3.5) }
      if (!isInsideEnemyTower(cand, enemyTower, 0.3) && !isInEnemySanctuary(cand, f) && dist(cand, enemy) <= self.range) {
        act.skill = 'e'
        act.aim = pt(cand.x, cand.z)
        return act
      }
    }
    if (combat.lethalOnEnemy && dEnemy > self.range && dEnemy <= self.range + 2.8 && (!enemyRThreat || enemy.hp <= aaDamage(self, enemy) * 2)) {
      const land = toward(self, enemy, Math.min(3.1, dEnemy - self.range + 0.5))
      if ((!isInsideEnemyTower(land, enemyTower, 0.3) || !combat.enemyMatchPoint) && !isInEnemySanctuary(land, f)) {
        act.skill = 'e'
        act.aim = pt(land.x, land.z)
        return act
      }
    }
  }

  return act
}

export default function decide(obs) {
  if (!obs || obs.result) return {}
  const self = obs.self
  if (!self) return {}

  const buy = chooseBuy(self)
  if (!alive(self) || self.respawn > 0) {
    return buy ? { buy } : {}
  }

  const f = forward(obs.side)
  const enemy = obs.enemy
  const enemyAlive = alive(enemy) && enemy.respawn <= 0
  const ownTower = obs.towers.find(t => t.side === obs.side)
  const enemyTower = obs.towers.find(t => t.side !== obs.side)

  const enemyZones = obs.zones.filter(z => z.side !== obs.side)
  const enemyPierce = obs.shots.filter(s => s.kind === 'pierce' && s.side !== obs.side)

  const wave = analyzeWave(obs, self, enemy, ownTower, enemyTower, f)
  const dodge = findDodge(obs, self, enemy, enemyTower, enemyZones, enemyPierce, f, wave.towerSafeForTank)

  const enemyMatchPoint = enemy && enemy.kills >= (obs.config?.kills || 2) - 1
  const selfCsClose = self.cs >= (obs.config?.cs || 100) - 6

  // If currently channeling recall, keep channeling unless threatened.
  if (self.recall > 0) {
    const threatClose = enemyAlive && dist(self, enemy) <= 7.8
    const minionClose = wave.enemyMinions.some(m => dist(self, m) <= m.range + 1.2)
    if (!dodge && !threatClose && !minionClose) {
      return buy ? { buy } : {}
    }
  }

  // Evaluate combat matchup and kill/death thresholds.
  const myBurst = enemyAlive && enemy.invuln <= 0 ? estimateBurst(self, enemy, 0.25) : 0
  const enemyBurst = enemyAlive ? estimateBurst(enemy, self, 0.25) : 0
  const myEffHp = self.hp + self.shield + potentialShield(self, 0.25)
  const enemyEffHp = enemyAlive ? enemy.hp + enemy.shield + potentialShield(enemy, 0.25) : Infinity

  const lethalOnEnemy = enemyAlive && enemy.invuln <= 0 && myBurst >= enemy.hp + enemy.shield && !selfCsClose
  const enemyLethalOnSelf = enemyAlive && enemyBurst * 1.12 >= self.hp + self.shield
  const hpRatio = self.hp / self.maxHp
  const enemyHpRatio = enemyAlive ? enemy.hp / enemy.maxHp : 0

  const myCombatScore = myEffHp * (myBurst / Math.max(1, enemyEffHp)) - wave.enemyMinionsNearSelf * 180
  const enemyCombatScore = enemyAlive
    ? enemyEffHp * (enemyBurst / Math.max(1, myEffHp)) - wave.allyMinionsNearEnemy * 180
    : -1e9
  const ahead = !enemyAlive || myCombatScore >= enemyCombatScore * 1.08

  const lvDisadvantage = enemyAlive && enemy.level >= 4 && self.level < 4
  const retreatHpThresh = (enemyMatchPoint ? 0.34 : 0.27) + (lvDisadvantage ? 0.08 : 0)
  const inSanctuary = f * self.x <= OWN_SANCTUARY_EDGE + 0.05

  const shouldStayHeal = inSanctuary && (hpRatio < 0.96 || self.energy < 80)
  const freeResetWindow = !enemyAlive && (hpRatio < 0.48 || (hpRatio < 0.62 && enemy && enemy.respawn <= 2.6))
  const wantHeal = shouldStayHeal ||
    hpRatio < retreatHpThresh ||
    (enemyLethalOnSelf && hpRatio < 0.45 && !lethalOnEnemy) ||
    freeResetWindow

  const shouldAllIn = enemyAlive && enemy.invuln <= 0 && !wantHeal && !selfCsClose && (
    lethalOnEnemy ||
    (myCombatScore > enemyCombatScore * 1.25 && hpRatio > 0.35 && (self.level >= 4 || !lvDisadvantage))
  )
  const shouldTrade = enemyAlive && enemy.invuln <= 0 && !wantHeal && !lvDisadvantage && (
    shouldAllIn ||
    (ahead && wave.enemyMinionsNearSelf <= wave.allyMinionsNearEnemy + 2 && hpRatio > 0.42)
  )

  const combat = {
    myBurst,
    enemyBurst,
    lethalOnEnemy,
    enemyLethalOnSelf,
    ahead,
    shouldAllIn,
    shouldTrade,
    wantRetreat: wantHeal || (enemyLethalOnSelf && !lethalOnEnemy),
    enemyMatchPoint,
    incomingZoneHit: !!(dodge && dodge.reason === 'zone' && dodge.needDash),
  }

  const action = {}
  if (buy) action.buy = buy

  // Handle healing / base trip first (unless dodging or securing a guaranteed safe kill).
  if (wantHeal && !lethalOnEnemy) {
    if (dodge) {
      if (dodge.needDash && canCast(self, self.role === 'ranger' ? 'e' : self.role === 'warrior' ? 'q' : '')) {
        action.skill = self.role === 'ranger' ? 'e' : 'q'
        action.aim = pt(dodge.dashAim.x, dodge.dashAim.z)
      }
      const steered = steerAroundTowers(self, dodge.move, obs.towers, f, false, enemyTower)
      action.move = pt(steered.x, steered.z)
      return action
    }

    if (inSanctuary) {
      // Hold inside sanctuary edge until healed.
      action.move = pt(f * OWN_HEAL_X, 0)
      return action
    }

    // Recall only if deep on enemy side AND completely safe; otherwise walking to sanctuary is faster & uninterruptible.
    const deepEnemySide = f * self.x > 1.8
    const safeToRecall = (!enemyAlive || dist(self, enemy) > 8.8) &&
      !wave.enemyMinions.some(m => dist(self, m) <= m.range + 2.2) &&
      !isInsideEnemyTower(self, enemyTower, 0.5)
    if (deepEnemySide && safeToRecall) {
      action.recall = true
      return action
    }

    // Walk swiftly to own sanctuary edge; use dash if enemy is chasing closely!
    const homeDest = { x: f * OWN_HEAL_X, z: 0 }
    const steered = steerAroundTowers(self, homeDest, obs.towers, f, false, enemyTower)
    action.move = pt(steered.x, steered.z)
    if (enemyAlive && dist(self, enemy) <= 5.5) {
      if (self.role === 'ranger' && canCast(self, 'e')) {
        action.skill = 'e'
        action.aim = pt(steered.x, steered.z)
      } else if (self.role === 'warrior' && canCast(self, 'q') && dist(self, enemy) <= 4.0) {
        action.skill = 'q'
        action.aim = pt(steered.x, steered.z)
      } else if (self.role === 'mage' && canCast(self, 'e') && dist(self, enemy) <= 6.2) {
        const pe = predictPos(enemy, 0.25)
        action.skill = 'e'
        action.aim = pt(pe.x, pe.z)
      }
    }
    return action
  }

  // Decide skill usage: dodge-dash takes priority over offensive skills.
  if (dodge && dodge.needDash) {
    if (self.role === 'ranger' && canCast(self, 'e')) {
      action.skill = 'e'
      action.aim = pt(dodge.dashAim.x, dodge.dashAim.z)
    } else if (self.role === 'warrior' && canCast(self, 'q')) {
      // If dodging a zone and we can Q-dash onto enemy outside the zone, punish them!
      let qAim = dodge.dashAim
      if (enemyAlive && dodge.zone && dist(self, enemy) <= 4.3 && dist(enemy, dodge.zone) > dodge.zone.r + 0.25 && !isInsideEnemyTower(enemy, enemyTower, 0.25)) {
        qAim = enemy
      }
      action.skill = 'q'
      action.aim = pt(qAim.x, qAim.z)
    } else if (self.role === 'warrior' && canCast(self, 'e') && dodge.reason === 'zone' && dodge.zone.delay <= 0.3) {
      action.skill = 'e'
      action.aim = enemyAlive ? pt(enemy.x, enemy.z) : pt(self.x + f, self.z)
    }
  }

  if (!action.skill) {
    const roleSkill = self.role === 'warrior'
      ? chooseWarriorAction(obs, self, enemy, wave, ownTower, enemyTower, f, combat)
      : self.role === 'mage'
        ? chooseMageAction(obs, self, enemy, wave, ownTower, enemyTower, f, combat)
        : chooseRangerAction(obs, self, enemy, wave, ownTower, enemyTower, f, combat)
    if (roleSkill.skill) {
      action.skill = roleSkill.skill
      action.aim = roleSkill.aim
    }
  }

  // Select auto-attack target: strict last-hit discipline + lethal/trade hero attacks + safe tower hits.
  const dEnemy = enemyAlive ? dist(self, enemy) : Infinity
  const safeHeroAA = enemyAlive && enemy.invuln <= 0 && dEnemy <= self.range + 0.05 &&
    (!isInsideEnemyTower(self, enemyTower, 0.2) || lethalOnEnemy)

  const killableMinions = wave.analyzed
    .filter(x => x.killableNow && !x.unsafeTower)
    .sort((a, b) => (b.m.kind === 'cannon' ? 1 : 0) - (a.m.kind === 'cannon' ? 1 : 0) || a.predHp - b.predHp || a.d - b.d)

  const soonMinions = wave.analyzed
    .filter(x => x.killableSoon && !x.unsafeTower)
    .sort((a, b) => (b.m.kind === 'cannon' ? 1 : 0) - (a.m.kind === 'cannon' ? 1 : 0) || a.predHp - b.predHp || a.d - b.d)

  const shoveMinions = wave.analyzed
    .filter(x => x.d <= self.range + 0.1 && x.safeToShove && !x.unsafeTower)
    .sort((a, b) => (b.m.kind === 'cannon' ? 1 : 0) - (a.m.kind === 'cannon' ? 1 : 0) || a.m.hp - b.m.hp)

  const towerReach = self.range + (self.range < 2 ? 0.54 : 0)
  const canHitEnemyTower = alive(enemyTower) && !enemyTower.protected && wave.towerSafeForTank &&
    dist(self, enemyTower) <= towerReach + 0.05

  let desiredAttackTarget = null
  if (lethalOnEnemy && safeHeroAA) {
    action.attack = enemy.id
    desiredAttackTarget = enemy
  } else if (killableMinions.length > 0 && !(shouldAllIn && safeHeroAA && dEnemy <= 3.0)) {
    action.attack = killableMinions[0].m.id
    desiredAttackTarget = killableMinions[0].m
  } else if (safeHeroAA && (shouldAllIn || shouldTrade || self.role !== 'warrior' || dEnemy <= self.range)) {
    // Poke/trade hero only if we won't drop into bad minion aggro early game.
    const minionSafePoke = wave.enemyMinionsNearSelf <= 2 || self.role === 'warrior' || shouldAllIn || enemyHpRatio < 0.55 || self.level >= 5
    if (minionSafePoke && soonMinions.length === 0) {
      action.attack = enemy.id
      desiredAttackTarget = enemy
    } else if (shouldAllIn || dEnemy <= 3.2) {
      action.attack = enemy.id
      desiredAttackTarget = enemy
    }
  }

  if (!action.attack && canHitEnemyTower && (!enemyAlive || dEnemy > 5.5)) {
    action.attack = enemyTower.id
    desiredAttackTarget = enemyTower
  } else if (!action.attack && shoveMinions.length > 0 && soonMinions.length === 0) {
    // Only shave healthy minions (never put them into the allied-minion steal zone).
    action.attack = shoveMinions[0].m.id
    desiredAttackTarget = shoveMinions[0].m
  }

  // Decide movement.
  if (dodge) {
    const steered = steerAroundTowers(self, dodge.move, obs.towers, f, false, enemyTower)
    action.move = pt(steered.x, steered.z)
    return action
  }

  // If AA is firing within this 4-tick window and we're near max range of our target, hold/close into range.
  const aaReadySoon = self.cd <= 0.2
  if (desiredAttackTarget && aaReadySoon) {
    const reqRange = desiredAttackTarget.kind === 'tower' ? towerReach : self.range
    const dT = dist(self, desiredAttackTarget)
    if (dT > reqRange - 0.12) {
      const stepIn = toward(self, desiredAttackTarget, Math.max(0.3, dT - reqRange + 0.35))
      const allowTower = desiredAttackTarget.kind === 'tower' && wave.towerSafeForTank
      const steered = steerAroundTowers(self, stepIn, obs.towers, f, allowTower, enemyTower)
      action.move = pt(steered.x, steered.z)
      return action
    }
  }

  // Priority 1: Commit chase on lethal or winning all-in.
  if (enemyAlive && enemy.invuln <= 0 && (lethalOnEnemy || shouldAllIn)) {
    const idealRange = self.role === 'warrior' ? 1.15 : self.role === 'ranger' ? 4.55 : 4.2
    let targetPos
    if (dEnemy > idealRange) {
      targetPos = predictPos(enemy, 0.15)
    } else if (self.role !== 'warrior' && dEnemy < idealRange - 0.7 && self.cd > 0.18) {
      // Kite backward while AA is on CD.
      const away = { x: self.x - (enemy.x - self.x), z: self.z - (enemy.z - self.z) }
      targetPos = toward(self, away, 2.0)
    } else {
      // Slight lateral orb-walk.
      const strafeZ = clamp((self.z >= 0 ? -1 : 1) * 1.4, -3.4, 3.4)
      targetPos = { x: self.x + (enemy.x - self.x) * 0.25, z: strafeZ }
    }
    const allowTower = lethalOnEnemy && !enemyMatchPoint
    const steered = steerAroundTowers(self, targetPos, obs.towers, f, allowTower, enemyTower)
    action.move = pt(steered.x, steered.z)
    return action
  }

  // Priority 2: Move into position for an upcoming last-hit.
  if (soonMinions.length > 0) {
    const nextCs = soonMinions[0]
    const desiredDist = Math.max(0.8, self.range - 0.45)
    if (nextCs.d > desiredDist) {
      const stand = toward(nextCs.m, { x: nextCs.m.x - f * 2, z: self.z }, desiredDist)
      const steered = steerAroundTowers(self, stand, obs.towers, f, wave.towerSafeForTank, enemyTower)
      action.move = pt(steered.x, steered.z)
      return action
    }
  }

  // Priority 3: Siege enemy tower when wave is tanking safely and enemy isn't contesting closely.
  if (alive(enemyTower) && wave.towerSafeForTank && (!enemyAlive || dEnemy > 5.8) && wave.enemyMinions.length === 0) {
    const siegeX = enemyTower.x - f * Math.max(1.6, towerReach - 0.35)
    const siegePos = { x: siegeX, z: clamp(self.z, -1.6, 1.6) }
    const steered = steerAroundTowers(self, siegePos, obs.towers, f, true, enemyTower)
    action.move = pt(steered.x, steered.z)
    return action
  }

  // Priority 4: Smart lane spacing & off-axis positioning.
  let anchorFx = 0
  if (wave.allyFrontX !== null && wave.enemyFrontX !== null) {
    anchorFx = Math.min(wave.allyFrontX, wave.enemyFrontX) - (self.role === 'warrior' ? 1.55 : self.role === 'mage' ? 3.55 : 3.85)
  } else if (wave.enemyFrontX !== null) {
    anchorFx = wave.enemyFrontX - (self.role === 'warrior' ? 2.2 : 4.2)
  } else if (wave.allyFrontX !== null) {
    anchorFx = Math.min(wave.allyFrontX - 1.2, 4.6)
  } else {
    anchorFx = -1.2
  }

  // Respect enemy range if behind / level 3 vs 4 / CDs down; pressure if ahead.
  if (enemyAlive) {
    const enemyFx = f * enemy.x
    if (lvDisadvantage || (!ahead && hpRatio < 0.6)) {
      const safeDist = self.role === 'warrior' ? 5.2 : 6.7
      anchorFx = Math.min(anchorFx, enemyFx - safeDist)
    } else if (shouldTrade && self.role === 'ranger' && self.cd <= 0.25) {
      anchorFx = Math.max(anchorFx, Math.min(enemyFx - 4.75, 5.2))
    } else if (shouldTrade && self.role === 'mage' && (canCast(self, 'q', 0.25) || canCast(self, 'e', 0.25))) {
      anchorFx = Math.max(anchorFx, Math.min(enemyFx - 5.9, 5.2))
    } else if (shouldTrade && self.role === 'warrior' && canCast(self, 'q', 0.25) && canCast(self, 'e', 0.25)) {
      anchorFx = Math.max(anchorFx, Math.min(enemyFx - 3.6, 5.0))
    }
  }

  // Never walk needlessly near enemy tower when minions aren't tanking it.
  if (alive(enemyTower) && !wave.towerSafeForTank) {
    anchorFx = Math.min(anchorFx, LANE.tower - LANE.towerRange - 0.65)
  }
  anchorFx = clamp(anchorFx, -LANE.tower + 1.0, ENEMY_SANCTUARY_LIMIT - 0.5)

  // Stand off-axis from allied minions so enemy piercing Q can't hit both us and the wave.
  let anchorZ = wave.allyAvgZ >= 0 ? -1.85 : 1.85
  if (self.role === 'warrior') {
    anchorZ = clamp(wave.allyAvgZ + (wave.allyAvgZ >= 0 ? -1.1 : 1.1), -2.4, 2.4)
  } else if (enemyAlive && (enemy.cool?.q || 0) <= 0.4) {
    // Deterministic gentle strafe to complicate enemy skillshot prediction.
    const phase = Math.floor(obs.tick / 16) % 2 === 0 ? 1 : -1
    anchorZ = clamp(anchorZ + phase * 0.55, -3.2, 3.2)
  }

  // If kiting between ranged AAs while enemy is within danger range, step slightly back.
  if (self.role !== 'warrior' && enemyAlive && self.cd > 0.2 && dEnemy < self.range - 0.35 && !shouldAllIn) {
    anchorFx = Math.min(anchorFx, f * self.x - 1.1)
  }

  const moveTarget = steerAroundTowers(self, { x: f * anchorFx, z: anchorZ }, obs.towers, f, wave.towerSafeForTank, enemyTower)
  action.move = pt(moveTarget.x, moveTarget.z)
  return action
}
