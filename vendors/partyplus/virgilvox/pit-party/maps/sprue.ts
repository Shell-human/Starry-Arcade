import type { MapDef } from './types'

/**
 * SPRUE FOUNDRY - a walled stadium circuit over the melt: two long straights, a
 * crisp chicane on the right and one wide hairpin at the top-left. Continuous edge
 * rails (with periodic gaps) keep you on the plate; stray barrels are solid.
 */
export const sprue: MapDef = {
  id: 'sprue',
  name: 'SPRUE FOUNDRY',
  blurb: 'walled circuit over the melt',
  track: {
    control: [
      // pit straight, eastbound
      [-160, 0, -135],
      [-40, 0, -145],
      [85, 0, -145],
      // right side up with a chicane
      [165, 0, -115],
      [185, 0, -45],
      [140, 0, 5],
      [185, 0, 60],
      [160, 0, 120],
      // back straight, westbound
      [60, 0, 145],
      [-50, 0, 145],
      // wide hairpin around the slag pot
      [-115, 0, 175],
      [-180, 0, 140],
      [-150, 0, 75],
      // home through a fast left kink
      [-200, 0, 0],
      [-185, 0, -80],
    ],
    roadW: 12.5,
    voidFall: false,
    barrier: 'rails',
    scatter: [
      { kind: 'barrel', count: 14, collideR: 1.3, scaleMin: 0.9, scaleMax: 1.5, gapMin: 4, bandMax: 36 },
    ],
  },
  theme: {
    sky: { stops: [[0, '#33365e'], [0.49, '#ba6671'], [0.74, '#ffaf69'], [1, '#ffdd91']] },
    fog: { color: 0xec8b64, near: 52, far: 460 },
    hemi: [0xffe1c7, 0x797699, 1.02],
    sun: [0xffbb82, 1.15, [120, 140, -180]],
    road: 'sprue',
    roadLit: false,
    ambient: 'sprue',
    swatch: 'linear-gradient(90deg,#0a0709,#4a1d14,#ff9b2e)',
  },
  backdrop: 'sprue',
}
