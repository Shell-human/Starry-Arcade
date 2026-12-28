import type { MapDef } from './types'

// Moonwater, a wide coastal circuit with a horseshoe bay. No blind crossings.
export const islet: MapDef = {
  id: 'islet', name: 'Moonwater', blurb: 'Lighthouse run',
  track: {
    control: [
      [-118, 0, -131], [-6, 0, -131], [110, 0, -131], [173, 0, -109],
      [199, 0, -53], [163, 0, 2], [160, 0, 68], [90, 0, 135],
      [24, 0, 124], [-2, 0, 61], [-52, 0, 53], [-113, 0, 95],
      [-173, 0, 88], [-204, 0, 33], [-191, 0, -43], [-170, 0, -100],
    ],
    roadW: 16,
    voidFall: true,
    barrier: 'none',
    itemBoxRows: [
      { t: .11, lanes: [-.32, 0, .32] },
      { t: .28, lanes: [-.32, 0, .32] },
      { t: .47, lanes: [-.32, 0, .32] },
      { t: .65, lanes: [-.32, 0, .32] },
      { t: .84, lanes: [-.32, 0, .32] },
    ],
  },
  theme: {
    sky: { stops: [[0, '#151846'], [.36, '#294f99'], [.76, '#368eaf'], [1, '#f9cac1']] },
    fog: { color: 0x94c7df, near: 93, far: 490 },
    hemi: [0x8ae7ff, 0x5d63a5, .82], sun: [0xffefc5, 1.06, [45, 100, -140]],
    road: 'islet', roadLit: true, ambient: 'islet',
    swatch: 'linear-gradient(90deg,#253465,#34b1b5,#ffcdc7)',
  },
  backdrop: 'islet',
}
