/**
 * CPU brains. Pure-pursuit path tracking (research: chase a look-ahead point that
 * scales with speed, never a fixed waypoint) plus the patented Mario Kart
 * rubber-band model (a per-CPU target place; boost when behind it, ease off when
 * ahead) tuned to read as fair, not blatant.
 */
import { type ItemWorld, useItem } from './items'
import type { AiState, BakedTrack, Kart, RaceEvent } from './types'
import { clamp, headingOf, wrapAngle } from './vec'
import { parked } from './types'

export function makeAi(targetPlace: number, rng: () => number): AiState {
  return {
    lane: (rng() * 2 - 1) * 2.6,
    laneT: 3 + rng() * 4,
    skill: 0.86 + rng() * 0.2,
    itemT: 2 + rng() * 3,
    targetPlace,
    topMul: 1,
    stuckT: 0,
    lastCpSeen: -1,
  }
}

/** Decide one CPU kart's input for this frame. Mutates `k.input` + `k.ai`. */
export function aiThink(
  track: BakedTrack,
  k: Kart,
  karts: Kart[],
  racing: boolean,
  dt: number,
  rng: () => number,
  pro = false,
): void {
  const a = k.ai
  if (!a) return
  const { samples, n } = track

  a.laneT -= dt
  if (a.laneT <= 0) {
    // never aim off the road: the swing is bounded by the actual road width,
    // tighter still on a void course where a slip means falling
    const maxLane = Math.max(1.2, track.roadW / 2 - 3.4) * (track.voidFall ? 0.6 : 1)
    a.lane = (rng() * 2 - 1) * maxLane
    a.laneT = 3 + rng() * 5
  }

  // ---- pure-pursuit: aim at a point ahead, look-ahead grows with speed ------
  const look = pro ? Math.max(4,Math.round((8.2+Math.abs(k.speed)*.39)*n/track.length)) : Math.round(12 + Math.abs(k.speed) * 0.55)
  const ti = (k.idx + look) % n
  const tm = samples[ti]!
  let targetLane = pro ? clamp(a.lane*.67,-2.35,2.35) : a.lane
  // Give a driver who has not launched room to start. Only CPU karts use
  // this line choice. A stationary kart stays at its actual grid position.
  for (const other of karts) {
    if (other.finished || other.falling || !parked(other)) continue
    const gap = ((other.idx - k.idx + n) % n) * track.length / n
    if (gap > 25) continue
    const base = samples[other.idx]!
    const lateral = (other.x - base.x) * base.rx + (other.z - base.z) * base.rz
    if (Math.abs(lateral - targetLane) > 3.2) continue
    const edge = track.roadW / 2 - 2
    targetLane = clamp(lateral + (lateral >= 0 ? -3.2 : 3.2), -edge, edge)
  }
  const tx = tm.x + tm.rx * targetLane
  const tz = tm.z + tm.rz * targetLane
  const want = Math.atan2(tx - k.x, tz - k.z)
  const err = wrapAngle(want - k.heading)

  k.input.steer = clamp(err * 2.4 * a.skill, -1, 1)

  // ---- corner anticipation: read how much the road bends ahead and slow IN
  // ADVANCE (reacting to steering error alone meant arriving too hot, grinding
  // walls at crawl speed for half the lap)
  const cur = samples[k.idx]!
  const far = samples[(k.idx + Math.round(look * 2.1)) % n]!
  const bend = Math.abs(wrapAngle(headingOf(far.dx, far.dz) - headingOf(cur.dx, cur.dz)))
  if (pro) {
    // Read turn radius in metres and accelerate before the exit. No extra
    // horsepower or changes to pickup odds.
    k.input.steer=clamp(err*(2.1+.12*a.skill)/k.stats.handling,-1,1)
    const safe=clamp(38-13*Math.max(0,bend-.5),20,38)
    k.input.gas=racing&&k.speed<safe?1:0
    k.input.brake=k.speed>safe+4||Math.abs(err)>1.21&&k.speed>17?1:0
    k.input.drift=0
    a.topMul=1
    return
  }
  const care = track.voidFall ? 4 : 0
  let gas = racing ? 1 : 0
  let brake = 0
  if (bend > 0.55 && k.speed > 27 - care) gas = 0
  if (bend > 1.0 && k.speed > 21 - care) brake = 1
  if (Math.abs(err) > 1.1 && k.speed > 18) brake = 1
  k.input.gas = gas
  k.input.brake = brake
  // Drift the sharp bends to bank mini-turbos like a human would.
  if (!k.input.drift && Math.abs(err) > 0.52 && k.speed > 15) k.input.drift = 1
  else if (k.input.drift && Math.abs(err) < 0.22) k.input.drift = 0

  // ---- rubber-band (patent): nudge top speed toward the target place --------
  let lead = -Infinity
  for (const o of karts) if (o.progress > lead) lead = o.progress
  const gap = Math.max(0, lead - k.progress)
  let mul = 1 + clamp(gap / (track.length * 1.2), 0, 1) * 0.18
  if (k.rank > a.targetPlace) mul *= 1.04
  else if (k.rank < a.targetPlace) mul *= 0.97
  a.topMul = clamp(mul, 0.9, 1.22)
}

/** Decide whether a CPU should fire its held item this frame. */
export function aiUseItem(
  world: ItemWorld,
  k: Kart,
  dt: number,
  rng: () => number,
  events: RaceEvent[],
): void {
  const a = k.ai
  if (!a || !k.item) return
  a.itemT -= dt
  if (a.itemT > 0) return
  let fire = false
  if (k.item === 'boost' || k.item === 'triple') {
    // Use a boost on a straight (where it's worth the most).
    fire = Math.abs(k.input.steer) < 0.3
  } else if (k.item === 'wrench') {
    for (const o of world.karts) {
      if (o === k) continue
      const d = Math.hypot(o.x - k.x, o.z - k.z)
      if (d < 30 && o.progress > k.progress) {
        fire = true
        break
      }
    }
  } else {
    // slick (drop behind) / volt (zap the field): just use it.
    fire = true
  }
  if (fire) {
    useItem(world, k, events)
    a.itemT = 2.5 + rng() * 3.5
  } else {
    a.itemT = 0.4
  }
}
