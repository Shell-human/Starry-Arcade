/**
 * Build the 3D world for a baked track + map theme: the road ribbon, finish gate,
 * barriers (corner walls or edge rails), item boxes, the collidable props (rendered
 * at the EXACT sim obstacle positions, so the cactus you see is the one you hit),
 * and the theme backdrop. Returns handles the renderer animates (item boxes).
 */
import type { Group, InstancedMesh, Material, Object3D, Scene } from 'three'
import type { MapDef } from '../maps/types'
import type { BakedTrack } from '../sim/types'
import { flat, toon } from './prim'
import { makeRng } from '../sim/vec'
import { checkerTexture, hazardTexture, makeRoadTexture, gantry } from './textures'
import { buildIslet, buildGlen, buildKiln } from './scenery'
import type { Three } from './types'

export interface ItemBoxVisual {
  group: Group
  baseY: number
}

export interface WorldHandles {
  group: Group
  itemBoxes: ItemBoxVisual[]
  dispose(): void
}

export function buildWorld(T: Three, scene: Scene, baked: BakedTrack, map: MapDef): WorldHandles {
  const group = new T.Group()
  scene.add(group)

  buildRoad(T, group, baked, map)
  buildGate(T, group, baked, map)
  // Reflective track posts mark changing road width and the outside of bends.
  const count=Math.ceil(baked.n/30)*2
  const stems=new T.InstancedMesh(new T.CylinderGeometry(.08,.18,1.2,6),flat(T,0x242341),count)
  const lamps=new T.InstancedMesh(new T.CylinderGeometry(.12,.12,.36,6),flat(T,map.backdrop==='kiln'?0xfff4aa:0x50ffe5),count)
  const post=new T.Object3D()
  let row=0
  for(let i=0;i<baked.n;i+=30){
    const p=baked.samples[i]!
    for(const side of [-1,1]){
      const off=side*(baked.roadW*.5+.95)
      post.position.set(p.x+p.rx*off,p.y+.58,p.z+p.rz*off);post.updateMatrix()
      stems.setMatrixAt(row,post.matrix)
      post.position.y+=.55;post.updateMatrix();lamps.setMatrixAt(row++,post.matrix)
    }
  }
  group.add(stems,lamps)
  buildBarriers(T, group, baked, map)
  const itemBoxes = buildBoxes(T, group, baked)
  buildProps(T, group, baked)
  buildBackdrop(T, group, baked, map)

  return {
    group,
    itemBoxes,
    dispose() {
      scene.remove(group)
      group.traverse((o: Object3D) => {
        const m = o as unknown as { geometry?: { dispose(): void }; material?: Material | Material[] }
        if((o as InstancedMesh).isInstancedMesh)(o as InstancedMesh).dispose()
        m.geometry?.dispose()
        if (m.material) {
          const ms = Array.isArray(m.material) ? m.material : [m.material]
          for (const mat of ms) {
            const t = mat as unknown as { map?: { dispose(): void }; dispose(): void }
            t.map?.dispose()
            t.dispose()
          }
        }
      })
      group.clear()
    },
  }
}

function buildRoad(T: Three, group: Group, baked: BakedTrack, map: MapDef): void {
  const tex = makeRoadTexture(T, map.theme.road)
  tex.wrapS = T.RepeatWrapping
  const { samples, n, roadW } = baked
  const pos: number[] = []
  const uv: number[] = []
  const idx: number[] = []
  for (let i = 0; i <= n; i++) {
    const ii = i % n
    const p = samples[ii]!
    pos.push(p.x - p.rx * (roadW / 2), p.y + 0.02, p.z - p.rz * (roadW / 2))
    pos.push(p.x + p.rx * (roadW / 2), p.y + 0.02, p.z + p.rz * (roadW / 2))
    uv.push(i * 0.22, 0, i * 0.22, 1)
  }
  for (let i = 0; i < n; i++) {
    const a = i * 2
    idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  const mat = map.theme.roadLit
    ? new T.MeshLambertMaterial({ map: tex })
    : new T.MeshBasicMaterial({ map: tex })
  group.add(new T.Mesh(geo, mat))
  if (baked.voidFall) {
    const under = new T.Mesh(geo.clone(), new T.MeshBasicMaterial({ color: 0x2a1a4e, side: T.BackSide }))
    under.position.y = -0.08
    group.add(under)
  }
}

function buildGate(T: Three, group: Group, baked: BakedTrack, map:MapDef): void {
  const fi = baked.finishIndex
  const p = baked.samples[fi]!
  const roadW = baked.roadW
  const line = new T.Mesh(new T.PlaneGeometry(roadW, 3.4), new T.MeshBasicMaterial({ map: checkerTexture(T) }))
  line.rotation.x = -Math.PI / 2
  line.position.set(p.x, p.y + 0.04, p.z)
  line.rotation.z = Math.atan2(p.dx, p.dz)
  group.add(line)
  const postGeo = new T.CylinderGeometry(0.36, 0.55, 8.1, 9)
  const postMat = toon(T, 0x1a1722)
  for (const side of [-1, 1]) {
    const m = new T.Mesh(postGeo, postMat)
    m.position.set(p.x + p.rx * side * (roadW / 2 + 1), p.y + 4.05, p.z + p.rz * side * (roadW / 2 + 1))
    group.add(m)
    const lamp = new T.Mesh(new T.CylinderGeometry(.51,.55,1.7,10),flat(T,0xffd46f))
    lamp.position.copy(m.position);lamp.position.y=p.y+2.4;group.add(lamp)
  }
  const dark=toon(T,0x1f2943)
  const sign=flat(T,0xffffff,{map:gantry(T,map.backdrop==='islet'?'#5cf6e6':'#ffbc50')})
  const banner = new T.Mesh(
    new T.BoxGeometry(roadW + 4, 2.6, 0.8),
    [dark,dark,dark,dark,sign,sign],
  )
  banner.position.set(p.x, p.y + 7.7, p.z)
  banner.rotation.y = Math.atan2(p.dx, p.dz)
  group.add(banner)
}

function buildBarriers(T: Three, group: Group, baked: BakedTrack, map: MapDef): void {
  const mode = map.track.barrier
  if (mode === 'none') return
  const { samples, n, roadW, barrier } = baked
  const dummy = new T.Object3D()
  if (mode === 'rails') {
    const segs: number[] = []
    for (let i = 0; i < n; i += 6) if (barrier[i]) segs.push(i)
    const railWidth = baked.length / n * 6.16
    const railG = new T.BoxGeometry(railWidth, 1.4, 0.6)
    const railM = new T.MeshLambertMaterial({ color: 0x464567, emissive: map.backdrop==='neon'?0x251644:0x522827 })
    const im = new T.InstancedMesh(railG, railM, segs.length * 2)
    const stripG = new T.BoxGeometry(railWidth, 0.18, 0.66)
    const im2 = new T.InstancedMesh(stripG, flat(T, map.backdrop==='neon'?0x49dcff:0xff9b2e), segs.length * 2)
    let c = 0
    for (const i of segs) {
      const p = samples[i]!
      const ry = Math.atan2(p.dx, p.dz) + Math.PI / 2
      for (const side of [1, -1]) {
        dummy.position.set(p.x + p.rx * side * (roadW / 2 + 2.1), p.y + 0.7, p.z + p.rz * side * (roadW / 2 + 2.1))
        dummy.rotation.set(0, ry, 0)
        dummy.scale.set(1, 1, 1)
        dummy.updateMatrix()
        im.setMatrixAt(c, dummy.matrix)
        dummy.position.y = p.y + 1.45
        dummy.updateMatrix()
        im2.setMatrixAt(c, dummy.matrix)
        c++
      }
    }
    im.count = im2.count = c
    group.add(im, im2)
    return
  }
  // corners: hazard wall segments where the mask is set, on the flagged side.
  const tex = hazardTexture(T, 64, 16)
  tex.wrapS = T.RepeatWrapping
  tex.repeat.set(3, 1)
  const mat = new T.MeshLambertMaterial({ map: tex })
  const seg: Array<{ i: number; side: number }> = []
  for (let i = 0; i < n; i += 6) {
    if (barrier[i]! & 1) seg.push({ i, side: 1 })
    if (barrier[i]! & 2) seg.push({ i, side: -1 })
  }
  const geo = new T.BoxGeometry(baked.length/n*6.5, 1.5, 0.7)
  const im = new T.InstancedMesh(geo, mat, seg.length)
  let c = 0
  for (const { i, side } of seg) {
    const p = samples[i]!
    dummy.position.set(p.x + p.rx * side * (roadW / 2 + 2.2), p.y + 0.75, p.z + p.rz * side * (roadW / 2 + 2.2))
    dummy.rotation.set(0, Math.atan2(p.dx, p.dz) + Math.PI / 2, 0)
    dummy.scale.set(1, 1, 1)
    dummy.updateMatrix()
    im.setMatrixAt(c++, dummy.matrix)
  }
  im.count = c
  group.add(im)
}

function buildBoxes(T: Three, group: Group, baked: BakedTrack): ItemBoxVisual[] {
  const core = new T.BoxGeometry(1.5, 1.5, 1.5)
  // a real "?" on every face so the box reads as a pickup at a glance
  const qc = document.createElement('canvas')
  qc.width = qc.height = 64
  const qg = qc.getContext('2d')
  if (qg) {
    qg.fillStyle = '#ffd23f'
    qg.fillRect(0, 0, 64, 64)
    qg.fillStyle = '#14121a'
    qg.font = '900 44px system-ui, sans-serif'
    qg.textAlign = 'center'
    qg.textBaseline = 'middle'
    qg.fillText('?', 32, 36)
  }
  const qTex = new T.CanvasTexture(qc)
  qTex.colorSpace = T.SRGBColorSpace
  const mat = new T.MeshLambertMaterial({ map: qTex, emissive: 0x6b4f00, transparent: true, opacity: 0.94 })
  const edge = flat(T, 0x14121a)
  const out: ItemBoxVisual[] = []
  for (const b of baked.itemBoxes) {
    const g = new T.Group()
    g.add(new T.Mesh(core, mat))
    const top = new T.Mesh(new T.BoxGeometry(1.7, 0.18, 1.7), edge)
    top.position.y = 0.85
    g.add(top)
    const bot = new T.Mesh(new T.BoxGeometry(1.7, 0.18, 1.7), edge)
    bot.position.y = -0.85
    g.add(bot)
    g.position.set(b.x, b.y, b.z)
    group.add(g)
    out.push({ group: g, baseY: b.y })
  }
  return out
}

/** Render each collidable obstacle as its prop, grouped by kind into instanced meshes. */
function buildProps(T: Three, group: Group, baked: BakedTrack): void {
  const byKind = new Map<string, typeof baked.obstacles>()
  for (const o of baked.obstacles) {
    const arr = byKind.get(o.kind) ?? []
    arr.push(o)
    byKind.set(o.kind, arr)
  }
  const dummy = new T.Object3D()
  for (const [kind, list] of byKind) {
    const built = propMesh(T, kind, list.length)
    let c = 0
    for (const o of list) {
      // city blocks read better axis-aligned; everything else scatters freely
      const rot = kind === 'building' ? Math.round(o.rot / (Math.PI / 2)) * (Math.PI / 2) : o.rot
      // buildings vary HEIGHT more than footprint (footprint must match collision)
      const sy = kind === 'building' ? o.scale * (0.8 + ((o.rot * 7) % 1) * 1.6) : o.scale
      dummy.position.set(o.x, o.y + built.lift * sy, o.z)
      dummy.rotation.set(0, rot, 0)
      dummy.scale.set(o.scale, sy, o.scale)
      dummy.updateMatrix()
      for (const im of built.meshes) im.setMatrixAt(c, dummy.matrix)
      if(kind==='tree'){
        const tones=[0xdd4823,0xea8426,0xfcbc39,0xa33025,0xc55522]
        built.meshes[1]!.setColorAt(c,new T.Color(tones[c%tones.length]))
        built.meshes[2]!.setColorAt(c,new T.Color(tones[(c+1)%tones.length]))
      }
      c++
    }
    for (const im of built.meshes) {
      im.count = list.length
      group.add(im)
    }
  }
}

function propMesh(
  T: Three,
  kind: string,
  count: number,
): { meshes: InstancedMesh[]; lift: number } {
  if(kind==='tree'){
    const trunk=new T.InstancedMesh(new T.CylinderGeometry(.35,.66,5,8),toon(T,0x542c27),count)
    const leaves=new T.InstancedMesh(new T.DodecahedronGeometry(3.5),toon(T,0xffffff),count)
    leaves.geometry.scale(1,1.25,1).translate(0,4,0)
    const low=new T.InstancedMesh(new T.IcosahedronGeometry(2.6,0),toon(T,0xffffff),count)
    low.geometry.translate(2,2.8,0)
    const shadow=new T.InstancedMesh(new T.CircleGeometry(3.8,12),flat(T,0x4b2019,{transparent:true,opacity:.28,depthWrite:false}),count)
    shadow.geometry.rotateX(-Math.PI*.5).translate(.4,-2.45,-.6)
    return {meshes:[trunk,leaves,low,shadow],lift:2.45}
  }
  if (kind === 'rock') {
    const im = new T.InstancedMesh(new T.IcosahedronGeometry(1.1, 0), toon(T, 0x8a5a4a), count)
    return { meshes: [im], lift: 0.5 }
  }
  if (kind === 'cone') {
    const body = new T.InstancedMesh(new T.ConeGeometry(0.7, 1.7, 10), toon(T, 0xff7b2e), count)
    const band = new T.InstancedMesh(new T.CylinderGeometry(0.55, 0.62, 0.3, 10), flat(T, 0xf3eee2), count)
    return { meshes: [body, band], lift: 0.85 }
  }
  if (kind === 'barrel') {
    const body = new T.InstancedMesh(new T.CylinderGeometry(1, 1, 2.2, 12), toon(T, 0x3a3342), count)
    const ring = new T.InstancedMesh(new T.CylinderGeometry(1.05, 1.05, 0.2, 12), flat(T, 0xff9b2e), count)
    return { meshes: [body, ring], lift: 1.1 }
  }
  if (kind === 'building') {
    // a kerbside tower block: footprint sized to the collision circle (box side
    // 1.5r keeps the corners inside it), tall dark body + two glowing window strips
    const body = new T.InstancedMesh(new T.BoxGeometry(10.5, 26, 10.5), windows(T,true), count)
    const winA = new T.InstancedMesh(new T.BoxGeometry(1.8, 22, 10.9), flat(T, 0x4ec3e0), count)
    const winB = new T.InstancedMesh(new T.BoxGeometry(10.9, 22, 1.8), flat(T, 0xff5d8f), count)
    const crown = new T.InstancedMesh(new T.BoxGeometry(11.3, 0.9, 11.3), flat(T, 0x9484ff), count)
    crown.geometry.translate(0, 13.5, 0)
    winA.geometry.translate(-2.6, -1, 0)
    winB.geometry.translate(0, -1, 2.6)
    return { meshes: [body, winA, winB, crown], lift: 13 }
  }
  if (kind === 'lamp') {
    const pole = new T.InstancedMesh(new T.CylinderGeometry(0.09, 0.13, 6.4, 6), toon(T, 0x241e30), count)
    const head = new T.InstancedMesh(new T.SphereGeometry(0.42, 8, 6), flat(T, 0xffd9a0, { fog: false }), count)
    head.geometry.translate(0, 3.4, 0)
    return { meshes: [pole, head], lift: 3.2 }
  }
  const cactus=(h:number,r:number,x:number,y:number,rot=0)=>
    new T.InstancedMesh(new T.CapsuleGeometry(r,h,3,7).rotateZ(rot).translate(x,y,0),toon(T,0x50985d),count)
  const shadow=new T.InstancedMesh(new T.CircleGeometry(1,12),flat(T,0x632d32,{transparent:true,opacity:.35,depthWrite:false}),count)
  shadow.geometry.scale(1.85,.72,1).rotateX(-Math.PI*.5).translate(.63,-2.3,0)
  const fruit=new T.InstancedMesh(new T.DodecahedronGeometry(.25).scale(.89,1.32,.88).translate(-1.05,1.56,0),toon(T,0xff4052),count)
  return { meshes: [cactus(3.65,.53,0,0),cactus(.83,.31,-.69,-.59,1.57),
    cactus(.73,.32,.73,.05,1.57),cactus(1.53,.32,-1.05,.205),cactus(1.35,.32,1.08,.77),fruit,shadow], lift: 2.3 }
}

// Backdrops (visual-only distant scenery)
function buildBackdrop(T: Three, group: Group, baked: BakedTrack, map: MapDef): void {
  switch (map.backdrop) {
    case 'islet':
      return buildIslet(T,group)
    case 'glen':
      return buildGlen(T,group)
    case 'kiln':
      return buildKiln(T, group)
    case 'sprue':
      return backdropSprue(T, group)
    case 'prism':
      return backdropPrism(T, group, baked)
    case 'neon':
      return backdropNeon(T, group, baked)
    case 'ember':
      return backdropEmber(T, group)
  }
}

function windows(T:Three,city:boolean):Material {
  const canvas=document.createElement('canvas')
  canvas.width=256;canvas.height=256
  const g=canvas.getContext('2d')!,rand=makeRng(city?'city':'plant')
  g.fillStyle=city?'#473979':'#5b485f'
  g.fillRect(0,0,256,256)
  for(let y=9;y<248;y+=city?18:34)for(let x=5;x<248;x+=city?26:19){
    const lit=rand()>.52
    g.fillStyle=lit?(city?rand()>.5?'#72d4ee':'#a387ef':'#ffba62'):city?'#282957':'#3d3448'
    g.fillRect(x,y,city?16:14,city?8:17)
  }
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  return toon(T,0xffffff,{map,emissiveMap:map,emissive:0x9b98ad})
}

function ground(T:Three,group:Group,kind:'sprue'|'neon'|'ember'):void {
  const c=document.createElement('canvas')
  c.width=512;c.height=512
  const g=c.getContext('2d')!,rand=makeRng(kind+'-floor')
  g.fillStyle={sprue:'#895661',neon:'#563973',ember:'#9a4544'}[kind]
  g.fillRect(0,0,512,512)
  for(let i=0;i<2900;i++){
    g.fillStyle=rand()<.5?'#ffc8ae18':'#1d14271a'
    g.fillRect(rand()*512,rand()*512,rand()*6,rand()*4)
  }
  if(kind==='ember'){
    // Small basalt plates, held below the contrast of the road markings.
    for(let i=0;i<95;i++){
      const x=rand()*512,y=rand()*512
      g.fillStyle=i%2?'#47153030':'#ff997623'
      g.beginPath();g.moveTo(x,y)
      g.lineTo(x+30*rand(),y-20*rand());g.lineTo(x+45*rand(),y+8*rand())
      g.lineTo(x+18*rand(),y+9*rand());g.closePath();g.fill()
    }
  }else{
    for(let i=0;i<2;i++){
      for(let j=0;j<512;j+=kind==='neon'?128:256){
        g.fillStyle='#27163259';g.fillRect(j,0,4,512)
        g.fillStyle=kind==='neon'?'#a3bcff70':'#ffc09153';g.fillRect(j+4,0,2,512)
      }
      g.translate(512,0);g.rotate(Math.PI/2)
    }
  }
  const canvas=new T.CanvasTexture(c)
  canvas.colorSpace=T.SRGBColorSpace
  canvas.wrapS=canvas.wrapT=T.RepeatWrapping
  canvas.repeat.set(54,54)
  canvas.anisotropy=4
  const mesh=new T.Mesh(new T.PlaneGeometry(1120,1120),flat(T,0xffffff,{map:canvas}))
  mesh.rotation.x=-Math.PI/2
  mesh.position.y=-.05
  group.add(mesh)
}

function backdropSprue(T: Three, group: Group): void {
  ground(T, group, 'sprue')
  const rand=makeRng('smelter')
  const n=30, obj=new T.Object3D()
  const stacks=new T.InstancedMesh(new T.CylinderGeometry(.78,1,1,9),toon(T,0x5a4b65),n)
  const bands=new T.InstancedMesh(new T.CylinderGeometry(1,1,1,9),flat(T,0xffbe58),n*2)
  const sheds=new T.InstancedMesh(new T.BoxGeometry(1,1,1),windows(T,false),n)
  const steam=new T.InstancedMesh(new T.DodecahedronGeometry(1),flat(T,0xffd0bd,{transparent:true,opacity:.37,depthWrite:false}),n*3)
  for(let i=0;i<n;i++){
    const ang=(i+rand()*.35)*Math.PI*2/n
    const rad=302+rand()*80,h=23+rand()*43,r=3+rand()*3
    const x=Math.cos(ang)*rad,z=Math.sin(ang)*rad
    obj.position.set(x,h/2,z);obj.scale.set(r,h,r);obj.updateMatrix()
    stacks.setMatrixAt(i,obj.matrix)
    for(let b=0;b<2;b++){
      obj.position.set(x,h*(.97-b*.11),z);obj.scale.set(.87*r,h*.043,.87*r);obj.updateMatrix()
      bands.setMatrixAt(i*2+b,obj.matrix)
    }
    for(let j=0;j<3;j++){
      const d=r*(.9+j*.66)
      obj.position.set(x+j*d*.57,h+r*(1+j*1.57),z);obj.scale.set(d*1.3,d*.85,d);obj.updateMatrix()
      steam.setMatrixAt(i*3+j,obj.matrix)
    }
    const level=12+rand()*27
    obj.position.set(x*1.08,level/2,z*1.08)
    obj.scale.set(22+rand()*46,level,30+rand()*42);obj.updateMatrix()
    sheds.setMatrixAt(i,obj.matrix)
  }
  group.add(stacks,bands,sheds,steam)
}

function backdropPrism(T: Three, group: Group, baked: BakedTrack): void {
  const dummy = new T.Object3D()
  const tints = [0xff5d8f, 0x4ec3e0, 0xb48ae0, 0xffd23f, 0x5fe08a]
  const cryG = new T.OctahedronGeometry(1, 0)
  for (let t = 0; t < tints.length; t++) {
    const im = new T.InstancedMesh(cryG, flat(T, tints[t]!, { transparent: true, opacity: 0.85 }), 14)
    let cc = 0
    let guard = 0
    while (cc < 14 && guard++ < 300) {
      const x = (Math.random() * 2 - 1) * 460
      const z = (Math.random() * 2 - 1) * 460
      const y = -70 + Math.random() * 150
      if (Math.abs(y - baked.midY) < 26) continue
      const s = 1.5 + Math.random() * 5
      dummy.position.set(x, y, z)
      dummy.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3)
      dummy.scale.set(s, s * 1.7, s)
      dummy.updateMatrix()
      im.setMatrixAt(cc++, dummy.matrix)
    }
    im.count = cc
    group.add(im)
  }
  const planet = new T.Mesh(new T.SphereGeometry(58, 18, 14), flat(T, 0x6a4f9e))
  planet.position.set(-420, 60, -360)
  group.add(planet)
  const ring = new T.Mesh(
    new T.RingGeometry(74, 108, 40),
    flat(T, 0xffd23f, { transparent: true, opacity: 0.5, side: T.DoubleSide }),
  )
  ring.position.copy(planet.position)
  ring.rotation.x = Math.PI / 2.6
  ring.rotation.y = 0.4
  group.add(ring)
  const moon = new T.Mesh(new T.SphereGeometry(18, 12, 9), flat(T, 0xe8e3d6))
  moon.position.set(380, 120, 300)
  group.add(moon)
}

function backdropNeon(T: Three, group: Group, baked: BakedTrack): void {
  ground(T, group, 'neon')
  const towerM = windows(T,true)
  const winM = flat(T, 0x4ec3e0)
  const win2M = flat(T, 0xff5d8f)
  for (let i = 0; i < 30; i++) {
    const ang = (i / 30) * Math.PI * 2 + Math.random() * 0.3
    const rad = 300 + Math.random() * 180
    const h = 60 + Math.random() * 160
    const w = 24 + Math.random() * 34
    const tower = new T.Mesh(new T.BoxGeometry(w, h, w), towerM)
    tower.position.set(Math.cos(ang) * rad, h / 2 - 4, Math.sin(ang) * rad)
    group.add(tower)
    // a glowing window strip
    const strip = new T.Mesh(new T.BoxGeometry(w * 0.2, h * 0.8, 0.6), i % 2 ? winM : win2M)
    strip.position.set(tower.position.x, tower.position.y, tower.position.z + (w / 2 + 0.4) * Math.sign(Math.cos(ang) || 1))
    group.add(strip)
  }
  // overhead sign gantries spanning the street every so often (visual only, the
  // crossbar rides high above kart height)
  const postG = new T.CylinderGeometry(0.3, 0.36, 9, 8)
  const postM = toon(T, 0x241e30)
  const barG = new T.BoxGeometry(baked.roadW + 6, 1.3, 0.5)
  const tints = [0x4ec3e0, 0xff5d8f, 0xffd23f]
  for (let g = 0; g < 6; g++) {
    const i = Math.round((g / 6) * baked.n + 70) % baked.n
    const p = baked.samples[i]!
    const ry = Math.atan2(p.dx, p.dz)
    for (const side of [-1, 1]) {
      const post = new T.Mesh(postG, postM)
      post.position.set(p.x + p.rx * side * (baked.roadW / 2 + 2.6), p.y + 4.5, p.z + p.rz * side * (baked.roadW / 2 + 2.6))
      group.add(post)
    }
    const bar = new T.Mesh(barG, flat(T, tints[g % 3]!, { fog: false }))
    bar.position.set(p.x, p.y + 8.6, p.z)
    bar.rotation.y = ry
    group.add(bar)
  }
}

function backdropEmber(T: Three, group: Group): void {
  ground(T, group, 'ember')
  const dummy = new T.Object3D()
  const poolG = new T.CircleGeometry(1, 18)
  const pools = new T.InstancedMesh(poolG, flat(T, 0xff5a1e), 18)
  let pc = 0
  let guard = 0
  while (pc < 18 && guard++ < 400) {
    const x = (Math.random() * 2 - 1) * 360
    const z = (Math.random() * 2 - 1) * 360
    const s = 5 + Math.random() * 12
    // The racing surface is at y=.02. Keep lava below the road surface.
    dummy.position.set(x, -.02, z)
    dummy.rotation.set(-Math.PI / 2, 0, 0)
    dummy.scale.setScalar(s)
    dummy.updateMatrix()
    pools.setMatrixAt(pc++, dummy.matrix)
  }
  pools.count = pc
  group.add(pools)
  const volcM = toon(T, 0x713343)
  const lava = flat(T, 0xffac43)
  const rand=makeRng('volcano')
  for (let i=0;i<16;i++) {
    const ang=(i+rand()*.6)*Math.PI*2/16
    const rad=374+rand()*57, h=31+rand()*95
    const x=Math.cos(ang)*rad,z=Math.sin(ang)*rad
    const m=new T.Mesh(new T.CylinderGeometry(h*.117,h*(.72+rand()*.6),h,10),volcM)
    m.position.set(x,h/2-2,z)
    const rim=new T.Mesh(new T.CylinderGeometry(h*.105,h*.182,h*.086,10),lava)
    rim.position.set(x,h*.973-2,z)
    group.add(m,rim)
  }
}
