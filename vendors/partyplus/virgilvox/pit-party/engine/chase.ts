import type { Kart } from '../sim/types'

type Subject = Pick<Kart,'x'|'y'|'z'|'heading'|'speed'|'falling'|'boostT'> & { teleport?: boolean }
export interface Chase {
  x: number; y: number; z: number
  yaw: number; fx: number; fz: number
  pitch: number; sin: number; cos: number
  fov: number; dist: number; falling: boolean
}

/**
 * A trailing camera shared by the 3D renderer and the Canvas projection.
 * Keep the driver centred in the lower third in every pane. Lag just enough
 * to see the nose point into the turn. Never pan sideways to "lead" the car,
 * and never borrow a heading from the track, velocity or a different pane.
 */
export function chase(k: Subject, last: Chase | undefined, dt: number, aspect: number, reduced: boolean): Chase {
  if (last && !k.teleport && k.falling) {
    // Stay on the ledge instead of following a spinning kart into the void.
    last.falling = true
    return last
  }
  const portrait = Math.max(0, Math.min(1, (1.03 - aspect) * 1.8))
  const speed = Math.min(1.2, Math.abs(k.speed) / 34)
  const dist = 6.95 + speed * 1.05 + portrait * 1.25
  const height = 3.85 + speed * .66 + portrait * .6
  let yaw = k.heading
  const target = 61 + portrait * 6 + (k.boostT > 0 && !reduced ? 7 : 0)
  let fov = target
  if (last && !last.falling && !k.teleport) {
    const d = k.heading - last.yaw
    const delta = Math.atan2(Math.sin(d), Math.cos(d))
    // Preserve heading wrap at +/- pi. Sudden jumps indicate a respawn
    // or re-entering a split that has not rendered for a while.
    if (Math.abs(delta) < .7) {
      const lag = delta * Math.exp(-dt * (reduced ? 23 : 12))
      yaw -= Math.max(-.14, Math.min(.14, lag))
    }
    fov = target + (last.fov - target) * Math.exp(-dt * 8)
  }
  const fx = Math.sin(yaw), fz = Math.cos(yaw)
  const pitch = Math.atan2(height - .75, dist) - Math.atan(.374 * Math.tan(fov * Math.PI / 360))
  return { yaw, fx, fz, pitch, sin:Math.sin(pitch), cos:Math.cos(pitch), fov, dist,
    x:k.x - fx * dist, y:k.y + height, z:k.z - fz * dist, falling:k.falling }
}

/** Same right-handed optical transform as PerspectiveCamera.lookAt. */
export function projector(p: Chase, width: number, height: number) {
  const focal = height / (2 * Math.tan(p.fov * Math.PI / 360))
  return (x: number, y: number, z: number) => {
    const dx = x - p.x, dy = y - p.y, dz = z - p.z
    const along = dx * p.fx + dz * p.fz
    const depth = along * p.cos - dy * p.sin
    const scale = focal / Math.max(.35, depth)
    return { x:width / 2 + (dz * p.fx - dx * p.fz) * scale,
      y:height / 2 - (dy * p.cos + along * p.sin) * scale, depth, scale }
  }
}
