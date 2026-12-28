/**
 * Procedural canvas textures for the road surfaces and skies. All generated at
 * load, no image assets. Ported + extended from the KERF prototype (added the neon
 * and ember road surfaces).
 */
import type { Texture } from 'three'
import type { SkyDef } from '../maps/types'
import type { Three } from './types'

function roadKiln(): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 256
  const g = c.getContext('2d')!
  g.fillStyle = '#3c3a51'
  g.fillRect(0,0,256,256)
  for(let i=0;i<660;i++){
    g.fillStyle = i%2 ? '#66647c80':'#20203780'
    g.fillRect(Math.random()*256,Math.random()*256,1+Math.random()*4,1)
  }
  for(let i=0;i<4;i++){
    g.fillStyle=i%2?'#ff663a':'#fff6cf'
    for(const y of [0,246])g.fillRect(i*64,y,64,10)
  }
  g.fillStyle='#ffcd55'
  for(const y of [13,240])g.fillRect(0,y,256,3)
  g.fillStyle='#fff6cf'
  g.fillRect(20,126,106,4)
  for(const y of [34,222]){
    g.strokeStyle='#ffc16b96'
    g.lineWidth=3
    g.beginPath();g.moveTo(98,y-6);g.lineTo(135,y);g.lineTo(98,y+6);g.stroke()
  }
  return c
}

// Industrial tracks use one high-contrast strip per road width. Keep
// shoulder accents and direction chevrons out of the racing line.
function industrialRoad(kind:'sprue'|'ember'|'neon'):HTMLCanvasElement {
  const c=document.createElement('canvas')
  c.width=256;c.height=512
  const g=c.getContext('2d')!
  const neon=kind==='neon',ember=kind==='ember'
  const lanes=neon?['#43f2ff','#fe649a']:ember?['#ff6833','#ff6833']:['#ffb93f','#ffb93f']
  const fill=(ink:string,x:number,y:number,w:number,h:number)=>{
    g.fillStyle=ink;g.fillRect(x,y,w,h)
  }
  fill(neon?'#33395e':ember?'#4e3845':'#45546a',0,0,256,512)
  for(let i=0;i<1420;i++)fill(i%2?'#1420314e':'#ced9ff24',Math.random()*256,Math.random()*512,1+Math.random()*4,2)
  for(const y of [138,374])fill('#1b1a2f24',0,y-24,256,48)
  if(kind==='sprue'){
    for(const x of [0,128]){
      fill('#17263995',x,0,2,512);fill('#99bad244',x+2,0,2,512)
      for(const y of [47,465])for(const dx of [10,108]){
        fill('#203040',x+dx,y,7,7);fill('#9bb7c7',x+dx+1,y+1,5,3)
      }
    }
  }
  for(let i=0;i<2;i++){
    g.save()
    if(i){g.translate(0,512);g.scale(1,-1)}
    if(neon){
      const glow=g.createLinearGradient(0,0,0,103)
      glow.addColorStop(0,lanes[i]+'9c');glow.addColorStop(1,lanes[i]+'00')
      g.fillStyle=glow;g.fillRect(0,0,256,103)
      for(let j=0;j<75;j++)fill(lanes[i]+'44',Math.random()*256,24+Math.random()*50,1,Math.random()*56)
    }
    if(ember){
      g.lineWidth=1.5;g.strokeStyle='#ff915789'
      for(let j=0;j<9;j++){
        let x=Math.random()*256,y=20+Math.random()*80
        g.beginPath();g.moveTo(x,y)
        for(let s=0;s<4;s++){x+=Math.random()*24-10;y+=Math.random()*15;g.lineTo(x,y)}
        g.stroke()
      }
    }
    fill(lanes[i]!,0,0,256,21)
    if(!neon)for(let j=0;j<4;j++){
      g.fillStyle=ember?'#fff4cc':'#26273e'
      g.beginPath();g.moveTo(j*64,0);g.lineTo(j*64+30,0)
      g.lineTo(j*64+42,21);g.lineTo(j*64+12,21);g.closePath();g.fill()
    }
    fill('#fbf7df',0,25,256,4)
    g.strokeStyle=lanes[i]+'b2';g.lineWidth=5
    for(const x of [72,97]){
      g.beginPath();g.moveTo(x,67);g.lineTo(x+16,85);g.lineTo(x,103);g.stroke()
    }
    g.restore()
  }
  fill(neon?'#ffdf76':'#fff2c6',30,252,104,8)
  return c
}

function roadPrism(): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 64
  const g = c.getContext('2d')!
  const bands = ['#ff5d8f', '#ff9b2e', '#ffd23f', '#5fe08a', '#4ec3e0', '#b48ae0']
  const bh = 64 / bands.length
  bands.forEach((col, i) => {
    g.fillStyle = col
    g.fillRect(0, i * bh, 128, bh + 1)
  })
  g.fillStyle = 'rgba(11,10,15,.25)'
  for (let i = 1; i < bands.length; i++) g.fillRect(0, i * bh - 1, 128, 2)
  g.fillStyle = '#f7f3e8'
  g.fillRect(0, 0, 128, 3)
  g.fillRect(0, 61, 128, 3)
  g.fillStyle = 'rgba(255,255,255,.5)'
  for (let i = 0; i < 40; i++) g.fillRect((Math.random() * 128) | 0, (Math.random() * 64) | 0, 1, 1)
  return c
}

function festivalRoad(deck:boolean): HTMLCanvasElement {
  const c=document.createElement('canvas')
  c.width=512;c.height=512
  const g=c.getContext('2d')!
  const fill=(ink:string,x:number,y:number,w:number,h:number)=>{
    g.fillStyle=ink;g.fillRect(x,y,w,h)
  }
  fill(deck?'#303b59':'#504048',0,0,512,512)
  if (deck) {
    for(let i=0;i<8;i++){
      fill(i%2?'#485777':'#465472',i*64+1,0,62,512)
      for(let j=0;j<95;j++)fill(j%2?'#162f4840':'#6e90bc55',i*64+4+Math.random()*56,Math.random()*512,1,Math.random()*65)
      for(const y of [47,465]){fill('#212e4b',i*64+25,y,8,7);fill('#8eb0c9',i*64+27,y,4,2)}
    }
  }else{
    for(let i=0;i<2600;i++)fill(i%2?'#1c1b2f48':'#f7b88629',Math.random()*512,Math.random()*512,Math.random()*5,Math.random()*3)
    for(const y of [140,360])fill('#1b182115',0,y-25,512,50)
  }
  for(const edge of [0,1]){
    g.save()
    if(edge){g.translate(0,512);g.scale(1,-1)}
    for(let j=0;j<6;j++)fill(j%2?'#fff3c4':deck?'#43cacb':'#df592d',j*86,0,86,22)
    fill('#162139',0,22,512,5)
    fill(deck?'#82fdeb':'#ffd06d',0,29,512,4)
    g.strokeStyle=deck?'#86f4efa8':'#ffc16599'
    g.lineCap='round';g.lineWidth=6
    for(let j=0;j<2;j++){
      const x=191+j*39
      g.beginPath();g.moveTo(x,58);g.lineTo(x+25,75);g.lineTo(x,92);g.stroke()
    }
    g.restore()
  }
  for(let i=0;i<2;i++)fill(deck?'#f7e9a9':'#fff1c6',i*256+20,253,118,7)
  return c
}

const ROAD: Record<string, () => HTMLCanvasElement> = {
  islet: () => festivalRoad(true),
  glen: () => festivalRoad(false),
  kiln: roadKiln,
  sprue: () => industrialRoad('sprue'),
  prism: roadPrism,
  neon: () => industrialRoad('neon'),
  ember: () => industrialRoad('ember'),
}

export function makeRoadTexture(T: Three, kind: string): Texture {
  const fn = ROAD[kind] ?? roadKiln
  const tex = new T.CanvasTexture(fn())
  tex.anisotropy = 4
  tex.wrapS = T.RepeatWrapping
  tex.colorSpace = T.SRGBColorSpace
  return tex
}

/** A readable in-world gantry. Both sides share a decal with raised type. */
export function gantry(T:Three, color:string):Texture {
  const c=document.createElement('canvas')
  c.width=1024;c.height=140
  const g=c.getContext('2d')!
  const paint=g.createLinearGradient(0,0,0,140)
  paint.addColorStop(0,'#353f69');paint.addColorStop(.52,'#192940');paint.addColorStop(1,'#0f1629')
  g.fillStyle=paint;g.fillRect(0,0,1024,140)
  g.fillStyle=color;g.fillRect(0,0,1024,7);g.fillRect(0,134,1024,6)
  for(const x of [16,838]){
    for(let i=0;i<6;i++)for(let j=0;j<4;j++){
      g.fillStyle=(i+j)%2?color:'#413248'
      g.fillRect(x+i*28,15+j*28,28,28)
    }
  }
  g.font='italic 1000 85px system-ui, sans-serif'
  g.textAlign='center';g.textBaseline='middle'
  g.fillStyle='#0b1023';g.fillText('星 夜 竞 速',512,81)
  g.fillStyle='#fff3c6';g.fillText('星 夜 竞 速',512,73)
  const t=new T.CanvasTexture(c)
  t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t
}

export function makeSky(T: Three, def: SkyDef): Texture {
  if (def === 'stars') return starSky(T)
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 512
  const g = c.getContext('2d')!
  const grd = g.createLinearGradient(0, 0, 0, 242)
  for (const [pos, col] of def.stops) grd.addColorStop(pos, col)
  g.fillStyle = grd
  g.fillRect(0,0,1024,512)
  for(let i=0;i<115;i++){
    g.fillStyle=i%3 ? '#ffd7c678':'#f2f0ffb0'
    g.fillRect(Math.random()*1024,Math.random()*137, i%4?1:2,1)
  }
  for(let i=0;i<18;i++){
    g.fillStyle='#ffe4e61a'
    const x=Math.random()*1140-120,y=65+Math.random()*130
    g.beginPath();g.moveTo(x,y);g.lineTo(x+32,y-4);g.lineTo(x+180,y+3);g.lineTo(x+38,y+3);g.fill()
  }
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  return tex
}

function starSky(T: Three): Texture {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 512
  const g = c.getContext('2d')!
  const grd = g.createLinearGradient(0, 0, 0, 512)
  grd.addColorStop(0, '#05030f')
  grd.addColorStop(0.6, '#120a2e')
  grd.addColorStop(1, '#251243')
  g.fillStyle = grd
  g.fillRect(0, 0, 1024, 512)
  for (let i = 0; i < 420; i++) {
    const x = Math.random() * 1024
    const y = Math.random() * 470
    const s = Math.random() < 0.12 ? 2 : 1
    g.fillStyle = `rgba(255,255,255,${(0.3 + Math.random() * 0.7).toFixed(2)})`
    g.fillRect(x, y, s, s)
  }
  const tints = ['#9be8ff', '#ff5d8f', '#ffd23f']
  for (let i = 0; i < 26; i++) {
    g.fillStyle = tints[i % 3]!
    g.fillRect(Math.random() * 1024, Math.random() * 440, 2, 2)
  }
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  return tex
}

/** Black/white checker for the finish-line strip. */
export function checkerTexture(T: Three): Texture {
  const c = document.createElement('canvas')
  c.width = 64
  c.height = 16
  const g = c.getContext('2d')!
  for (let x = 0; x < 8; x++)
    for (let y = 0; y < 2; y++) {
      g.fillStyle = (x + y) % 2 ? '#14121a' : '#efe9da'
      g.fillRect(x * 8, y * 8, 8, 8)
    }
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  return tex
}

/** Hazard chevron stripe for the gate banner + corner walls. */
export function hazardTexture(T: Three, w = 128, h = 32): Texture {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')!
  g.fillStyle = '#ffd23f'
  g.fillRect(0, 0, w, h)
  g.fillStyle = '#0b0a0f'
  for (let x = -h; x < w + h; x += h) {
    g.beginPath()
    g.moveTo(x, h)
    g.lineTo(x + h / 2, 0)
    g.lineTo(x + h, 0)
    g.lineTo(x + h / 2, h)
    g.fill()
  }
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  return tex
}
