/**
 * Kart visual rig. The body geometry varies by cart style (a chunky hauler vs a
 * skinny dart), the paint comes from the character, the trim accent from the cart.
 * Returns a {@link KartVisual} the renderer mutates each frame from sim state.
 */
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import type { Object3D } from 'three'
import type { CharacterDef } from '../characters'
import { buildDriver } from './drivers'
import { flat, meshAt, toon } from './prim'
import type { KartVisual, Three } from './types'

interface BodyShape {
  w: number
  l: number
  h: number
  nose: number
  wheel: number
  spoiler: number
}

const BODY: Record<string, BodyShape> = {
  standard: { w: 1.5, l: 2.5, h: 0.42, nose: 0.7, wheel: 0.42, spoiler: 1.7 },
  cruiser: { w: 1.72, l: 2.9, h: 0.4, nose: 0.6, wheel: 0.46, spoiler: 1.95 },
  scooter: { w: 1.12, l: 2.1, h: 0.4, nose: 0.5, wheel: 0.36, spoiler: 1.05 },
  drifter: { w: 1.6, l: 2.5, h: 0.36, nose: 0.72, wheel: 0.44, spoiler: 2.05 },
  hauler: { w: 1.74, l: 2.7, h: 0.5, nose: 0.6, wheel: 0.5, spoiler: 1.5 },
  dart: { w: 1.28, l: 2.8, h: 0.36, nose: 1.05, wheel: 0.4, spoiler: 1.3 },
}

export interface BuildKartOpts {
  body: string
  paint: number
  accent: number
  model: string
  character: CharacterDef
}

export function buildKart(T: Three, parent: Object3D, opts: BuildKartOpts): KartVisual {
  const b: BodyShape = BODY[opts.body] ?? BODY.standard!
  const root = new T.Group()
  const rig = new T.Group()
  root.add(rig)

  const paint = new T.MeshPhongMaterial({color:opts.paint,shininess:23,specular:0x5d6676})
  const dark = new T.MeshPhongMaterial({color:0x262636,shininess:33,specular:0x485881})
  const accent = new T.MeshPhongMaterial({color:opts.accent,shininess:19,specular:0x586887})
  const alloy = new T.MeshPhongMaterial({color:0xc3cfe0,shininess:34})
  const box=(x:number,y:number,z:number,r=.08)=>new RoundedBoxGeometry(x,y,z,1,r)
  const bright=flat(T,0xffefbe)
  meshAt(T, box(b.w, b.h+.07, b.l,.12), paint, 0, 0.5, 0, rig)
  const nose = meshAt(T, box(b.w*.74,.3,b.nose),paint,0,.46,b.l*.6,rig)
  nose.rotation.x=.12
  meshAt(T, box(b.w+.04,.14,b.l*.44), dark,0,.74,-.1,rig)
  meshAt(T,box(b.spoiler,.115,.47,.04),accent,0,1.11,-b.l*.52,rig).rotation.x=.11
  meshAt(T,box(b.spoiler-.04,.045,.09,.016),paint,0,1.165,-b.l*.52-.17,rig)
  meshAt(T,box(.36,.15,.52,.025),paint,0,1.11,-b.l*.52,rig).rotation.x=.11
  meshAt(T,box(.13,.16,.54,.015),bright,0,1.11,-b.l*.52,rig).rotation.x=.11
  meshAt(T,box(.34,.082,.48),bright,0,.648,b.l*.64,rig).rotation.x=.12
  const pipeGeo=new T.CylinderGeometry(.108,.11,.42,16)
  const lamp=new T.MeshBasicMaterial({color:0xff4446})
  const lamps=flat(T,0xffc490)
  const tube=flat(T,0x151526)
  // Recessed brake strip, exposed exhaust tips and wing struts.
  meshAt(T,box(b.w*.98,.19,.18,.055),dark,0,.675,-b.l*.497,rig)
  for(const side of [-1,1]){
    const sx=side*b.w
    meshAt(T,box(.075,.42,.23,.03),dark,sx*.265,.87,-b.l*.47,rig).rotation.x=-.28
    meshAt(T,box(b.w*.333,.115,.075,.032),lamp,sx*.279,.684,-b.l*.5-.085,rig)
    meshAt(T,box(.096,.046,.085,.015),lamps,sx*.383,.69,-b.l*.5-.09,rig)
    meshAt(T,box(.088,.255,.52,.035),paint,side*b.spoiler*.5,1.12,-b.l*.52,rig).rotation.x=.13
    const exhaust=meshAt(T,pipeGeo,alloy,sx*.29,.42,-b.l*.52,rig)
    exhaust.rotation.x=Math.PI/2
    meshAt(T,new T.CylinderGeometry(.076,.076,.434,16),tube,sx*.29,.42,-b.l*.52,rig).rotation.x=Math.PI/2
    meshAt(T,box(.16,.34,b.l*.41,.055),accent,sx*.487,.51,0,rig)
    meshAt(T,box(.23,.12,.16,.058),bright,sx*.29,.56,b.l*.505,rig)
  }
  meshAt(T,box(b.w*.86,.11,.14,.023),dark,0,.265,-b.l*.517,rig)
  meshAt(T,box(.35,.178,.04,.012),bright,0,.465,-b.l*.505,rig)
  meshAt(T,box(.225,.06,.047,.01),dark,0,.465,-b.l*.509,rig)

  const wheelGeo = new T.CylinderGeometry(b.wheel, b.wheel, 0.355, 20)
  const tread=document.createElement('canvas')
  tread.width=tread.height=128
  const t=tread.getContext('2d')!
  t.fillStyle='#262639';t.fillRect(0,0,128,128)
  t.strokeStyle='#12121e';t.lineWidth=5
  for(const line of [32,96]){t.beginPath();t.moveTo(0,line);t.lineTo(128,line);t.stroke()}
  for(let i=-1;i<8;i++){
    t.strokeStyle='#47465e';t.lineWidth=3
    t.beginPath();t.moveTo(i*16,4);t.lineTo(i*16+8,38);t.lineTo(i*16+8,90);t.lineTo(i*16,124);t.stroke()
  }
  const treadMap=new T.CanvasTexture(tread);treadMap.colorSpace=T.SRGBColorSpace
  const wheelMat=toon(T,0xffffff,{map:treadMap})
  const hubMat = flat(T, opts.accent)
  const wheels: Object3D[] = []
  const fronts: Object3D[] = []
  const wx = b.w * 0.57
  const wz = b.l * 0.37
  for (const [x, z, front] of [
    [-wx, wz, true],
    [wx, wz, true],
    [-wx, -wz, false],
    [wx, -wz, false],
  ] as Array<[number, number, boolean]>) {
    const pivot = new T.Group()
    pivot.position.set(x, b.wheel, z)
    rig.add(pivot)
    const w = new T.Mesh(wheelGeo, wheelMat)
    w.rotation.z = Math.PI / 2
    pivot.add(w)
    const hub = new T.Mesh(new T.CylinderGeometry(.245,.245,.37,12), hubMat)
    hub.rotation.z = Math.PI / 2
    pivot.add(hub)
    const cap=meshAt(T,new T.CylinderGeometry(.15,.15,.39,8),alloy,0,0,0,pivot)
    cap.rotation.z=Math.PI/2
    wheels.push(w, hub)
    if (front) fronts.push(pivot)
  }

  // driver
  const driver = buildDriver(T, opts.model, opts.character)
  driver.position.set(0, 0.62, -0.25)
  driver.scale.setScalar(0.95)
  rig.add(driver)

  // boost flame
  const flame = new T.Mesh(
    new T.ConeGeometry(0.3, 1.1, 8),
    new T.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.9 }),
  )
  flame.rotation.x = -Math.PI / 2
  flame.position.set(0, 0.55, -b.l * 0.78)
  flame.visible = false
  rig.add(flame)
  const flameCore = new T.Mesh(new T.ConeGeometry(0.16, 0.8, 8), new T.MeshBasicMaterial({ color: 0xfff4cf }))
  flameCore.rotation.x = -Math.PI / 2
  flameCore.position.set(0, 0.55, -b.l * 0.74)
  flameCore.visible = false
  rig.add(flameCore)

  // invuln shield
  const bubble = new T.Mesh(
    new T.SphereGeometry(2, 12, 9),
    new T.MeshBasicMaterial({ color: 0x9be8ff, transparent: true, opacity: 0.16, depthWrite: false }),
  )
  bubble.position.y = 0.9
  bubble.visible = false
  rig.add(bubble)

  // blob shadow (does not spin/lean)
  const blob = new T.Mesh(
    new T.CircleGeometry(1.74,32),
    new T.ShaderMaterial({transparent:true,depthWrite:false,
      vertexShader: 'varying vec2 coord; void main(){coord=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'varying vec2 coord;void main(){float a=1.-smoothstep(.19,.5,length(coord));gl_FragColor=vec4(.035,.04,.1,a*.68);}' }),
  )
  blob.rotation.x = -Math.PI / 2
  blob.position.y = .058
  blob.scale.set(.94,1.24,1)
  root.add(blob)

  parent.add(root)
  return { root, rig, wheels, fronts, driver, flame, flameCore, bubble, lamp }
}
