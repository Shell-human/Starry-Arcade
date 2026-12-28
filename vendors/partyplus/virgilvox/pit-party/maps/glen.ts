import type { MapDef } from './types'

// A switchback through a balloon festival, with two short passing straights.
export const glen: MapDef = {
  id: 'glen', name: 'Copper Grove', blurb: 'Autumn chase',
  track: {
    control: [
      [-138, 0, -135], [-6, 0, -138], [85, 0, -148], [174, 0, -134],
      [206, 0, -82], [180, 0, -29], [120, 0, -31], [62, 0, -51],
      [20, 0, -22], [47, 0, 24], [126, 0, 32], [173, 0, 57],
      [194, 0, 113], [156, 0, 160], [84, 0, 150], [22, 0, 102],
      [-58, 0, 116], [-134, 0, 157], [-202, 0, 110], [-206, 0, 44],
      [-156, 0, 4], [-108, 0, -43], [-169, 0, -96],
    ],
    roadW: 13.8, barrier: 'corners', voidFall: false,
    samples: 1248,
    scatter: [
      {kind:'tree',count:155,collideR:1,scaleMin:.82,scaleMax:1.55,gapMin:6,bandMax:78},
      {kind:'rock',count:21,collideR:1.2,scaleMin:1,scaleMax:2,gapMin:4,bandMax:47},
    ],
  },
  theme: {
    sky: { stops: [[0, '#53799f'], [.46,'#a7c1cc'], [.85,'#ffdfa2'], [1,'#ffbb7a']] },
    fog: { color: 0xffc784, near: 92, far: 430 },
    hemi: [0xffeab7,0x804353,.95], sun: [0xffd9ad,.98,[155,155,-165]],
    road: 'glen', roadLit: true, ambient:'glen',
    swatch: 'linear-gradient(90deg,#754653,#e47a38,#ffdda1)',
  },
  backdrop:'glen',
}
