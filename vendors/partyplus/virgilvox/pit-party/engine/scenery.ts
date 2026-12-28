/** Additional local circuits. All solids here are beyond the playable track.
 * Repeated shapes share one instance buffer per geometry. No texture downloads. */
import type { BufferGeometry, Group } from 'three'
import type { Three } from './types'
import { flat, toon } from './prim'
import { makeRng } from '../sim/vec'

type Instance = [number, number, number, number, number, number, number, number?]
function inst(T:Three, group:Group, geo:BufferGeometry, rows:Instance[], solid=false) {
  const out=new T.InstancedMesh(geo,solid?flat(T,0xffffff):toon(T,0xffffff),rows.length)
  const o=new T.Object3D()
  rows.forEach(([x,y,z,w,h,d,color,rot],i)=>{
    o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.y=rot||0;o.updateMatrix()
    out.setMatrixAt(i,o.matrix)
    out.setColorAt(i,new T.Color(color))
  })
  group.add(out)
  return out
}

function clouds(T:Three,g:Group,ink:number){
  const rng=makeRng('clouds')
  const dots:Instance[]=[]
  for(let i=0;i<18;i++){
    const a=Math.PI*2*(i+.5)/18,r=244+rng()*65
    const h=46+rng()*69
    const x=Math.cos(a)*r,z=Math.sin(a)*r
    for(let j=-2;j<=2;j++){
      dots.push([x+Math.sin(a)*j*11,h-3*Math.abs(j),z-Math.cos(a)*j*11,12+rng()*11,
        5+3*(2-Math.abs(j)),11,ink,a])
    }
  }
  inst(T,g,new T.IcosahedronGeometry(1,1),dots,true)
}

export function buildIslet(T:Three,g:Group){
  const rng=makeRng('salt-air')
  const water=new T.Mesh(new T.PlaneGeometry(1720,1720),new T.ShaderMaterial({
    uniforms:{ seconds:{value:0} },
    vertexShader:`varying vec2 loc;
      void main(){
        vec4 w=modelMatrix*vec4(position,1.);
        loc=w.xz;
        gl_Position=projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader:`varying vec2 loc;uniform float seconds;
      void main(){
        vec2 p=loc;
        float t=seconds;
        float far=smoothstep(40.,370.,length(p-cameraPosition.xz));
        float tide=sin(p.x*.105+p.y*.062+t*.42)*.04+sin(p.y*.22-t*.72)*.03;
        vec3 water=mix(vec3(.014,.12,.255),vec3(.015,.46,.48),.6+tide);
        float wave=sin(p.y*1.55+sin(p.x*.3+t)+t*.86);
        float r=sin(p.x*1.29+p.y*.2-t*.75);
        float f=sin(p.y*2.65-p.x*.15+t*.85);
        water+=vec3(.22,.43,.36)*smoothstep(1.25,1.7,wave*.85+r*.5+f*.57);
        gl_FragColor=vec4(mix(water,vec3(.49,.64,.76),far),1.);
        #include <colorspace_fragment>
      }`,
  }))
  water.rotation.x=-Math.PI/2;water.position.y=-3.1
  water.onBeforeRender=()=>{water.material.uniforms.seconds.value=performance.now()/1000%6144}
  g.add(water)
  clouds(T,g,0xfff6ee)
  const islands:Instance[]=[],rocks:Instance[]=[],cones:Instance[]=[],lamps:Instance[]=[]
  const layers:Instance[]=[],poles:Instance[]=[],sails:Instance[]=[],ships:Instance[]=[]
  // Bell towers sit on separate basalt islands on both sides of the bridge.
  for(const [x,z,sz] of [[-76,-19,.84],[79,49,1.05],[244,-38,1.32],[-266,34,.89],[-39,205,1.22],[113,-207,.84]]){
    islands.push([x,-3,z,22*sz,9*sz,16*sz,0x37607a])
    islands.push([x,-.4,z,18*sz,7*sz,13*sz,0x59a690])
    for(let i=0;i<13;i++){
      const a=2*Math.PI*i/13,r=(12+rng()*7)*sz
      rocks.push([x+Math.cos(a)*r,-2,z+Math.sin(a)*r,4+rng()*3,4+rng()*3,4,0x4e6382,a])
    }
    for(let i=0;i<5;i++){
      layers.push([x,(7.5+4*i)*sz,z,(4.2-i*.25)*sz,4.01*sz,(4.2-i*.25)*sz,i%2?0xe95553:0xffedc7])
    }
    layers.push([x,25.6*sz,z,4.4*sz,1.45*sz,4.4*sz,0x243851])
    lamps.push([x,28*sz,z,2.55*sz,2.85*sz,2.55*sz,0xfff49e])
    for(let j=0;j<6;j++){
      const a=j*Math.PI/3
      poles.push([x+Math.cos(a)*2.44*sz,28*sz,z+Math.sin(a)*2.44*sz,.24*sz,4*sz,.24*sz,0x364562])
    }
    cones.push([x,31.1*sz,z,4.4*sz,4*sz,4.4*sz,0xef5c44])
    poles.push([x,34*sz,z,.24*sz,4*sz,.24*sz,0x32253a])
    lamps.push([x,36*sz,z,.43*sz,.52*sz,.43*sz,0xffcdc4])
  }
  for(let i=0;i<24;i++){
    const a=i*Math.PI/12,r=235+rng()*80,x=Math.sin(a)*r,z=Math.cos(a)*r
    if(i%3===1){
      islands.push([x,-9,z,53,28+rng()*40,29,0x364678,a])
    }else{
      ships.push([x,-2.2,z,8,2.3,3,0xff7665,a])
      poles.push([x,7,z,.23,17,.23,0x353d62,a])
      sails.push([x+3*Math.cos(a),7,z-3*Math.sin(a),1,1,1,0xfff7d2,a])
    }
  }
  inst(T,g,new T.IcosahedronGeometry(1,1),islands)
  inst(T,g,new T.DodecahedronGeometry(1,0),rocks)
  inst(T,g,new T.CylinderGeometry(.94,1,1,14),layers)
  inst(T,g,new T.CylinderGeometry(1,1,1,12),lamps,true)
  inst(T,g,new T.BoxGeometry(1,1,1),poles)
  inst(T,g,new T.ConeGeometry(1,1,10),cones)
  const shape=new T.BufferGeometry()
  shape.setAttribute('position',new T.Float32BufferAttribute([-2.6,-7,0,4,-7,0,-2.6,8,0,-2.6,-7,0,-2.6,8,0,4,-7,0],3))
  inst(T,g,shape,sails,true)
  inst(T,g,new T.CylinderGeometry(1,.66,1,8),ships)
  const moon=new T.Mesh(new T.SphereGeometry(29,28,18),flat(T,0xfff7d3,{fog:false}))
  moon.position.set(296,65,-128);g.add(moon)
}

export function buildGlen(T:Three,g:Group){
  const rng=makeRng('harvest-air')
  const base=new T.Mesh(new T.CircleGeometry(780,64),toon(T,0xbb7040))
  base.rotation.x=-Math.PI/2;base.position.y=-.05;g.add(base)
  clouds(T,g,0xfff0c3)
  const land:Instance[]=[],gold:Instance[]=[],baskets:Instance[]=[],balloons:Instance[]=[],bands:Instance[]=[]
  for(let i=0;i<32;i++){
    const a=i*Math.PI/16,r=(i%2===1?320:285)+rng()*22
    const color=[0x77435a,0x9b5456,0xa54632,0x773b5c][i%4]!
    const h=40+rng()*70
    land.push([Math.cos(a)*r,-10,Math.sin(a)*r,64,h,51,color,a])
    gold.push([Math.cos(a)*r,-5,Math.sin(a)*r,65,h*.82,50,0xd27838,a])
  }
  for(let i=0;i<14;i++){
    const a=i*2.4,r=85+rng()*166,x=Math.cos(a)*r,z=Math.sin(a)*r,h=35+rng()*49,sc=.55+rng()*.7
    const ink=[0xdb2944,0x356ea5,0xe35420,0x2b9287,0xffad29][i%5]!
    balloons.push([x,h,z,9*sc,11*sc,9*sc,ink,a])
    bands.push([x,h+.15,z,9.18*sc,3.5*sc,9.18*sc,0xffd48b,a])
    baskets.push([x,h-13*sc,z,4.2*sc,3*sc,4.2*sc,0x563136,a])
    baskets.push([x,h-10*sc,z,2.7*sc,4*sc,2.7*sc,0xff9c36,a])
  }
  inst(T,g,new T.IcosahedronGeometry(1,1),land)
  inst(T,g,new T.IcosahedronGeometry(1,1),gold)
  inst(T,g,new T.SphereGeometry(1,14,10),balloons)
  inst(T,g,new T.CylinderGeometry(.985,1,1,14),bands)
  inst(T,g,new T.BoxGeometry(1,1,1),baskets)
}


/** Sandstone stacks. This ring stays clear of the playable centre and uses
 * one draw call per rock profile regardless of the number of mesas. */
export function buildKiln(T:Three,g:Group){
  const rng=makeRng('desert-rim')
  const floor=new T.Mesh(new T.CircleGeometry(645,64),toon(T,0xd99565))
  floor.rotation.x=-Math.PI/2;floor.position.y=-.05;g.add(floor)
  const sun = new T.Mesh(new T.CircleGeometry(49,40),flat(T,0xffdda1,{fog:false}))
  sun.position.set(472,64,-415);sun.lookAt(0,56,0);g.add(sun)
  const bands:Instance[]=[],dust:Instance[]=[],rills:Instance[]=[],scud:Instance[]=[]
  const ink=[0x873d35,0xb4533a,0xea8c4a,0x993e3d,0xee975b,0xa34a43]
  const stack=(x:number,z:number,w:number,h:number,angle:number)=>{
    let bottom=-2
    const strata=[.48,.21,.038,.175,.05,.065]
    for(let i=0;i<strata.length;i++){
      const layer=h*strata[i]!,r=w*([1,.79,.75,.61,.65,.61][i]!)
      bands.push([x,bottom+layer*.5,z,r,layer+1,r*.84,ink[i]!,angle])
      bottom+=layer
    }
  }
  for(let i=0;i<20;i++){
    const angle=i*Math.PI/10+rng()*.14,r=355+rng()*105
    const x=Math.cos(angle)*r,z=Math.sin(angle)*r
    const w=38+rng()*58,h=34+rng()*86
    stack(x,z,w,h,rng()*Math.PI)
    stack(x+Math.sin(angle)*w,z-Math.cos(angle)*w,w*.42,h*(.37+rng()*.45),rng()*4)
    if(i%2===0){
      for(let j=-2;j<=2;j++)scud.push([x+Math.sin(angle)*28*j,85+Math.cos(i*2)*31-2*j*j,
        z-Math.cos(angle)*28*j,36-j*j*4,(12-j*j)*.6,23,0xffad8b,angle])
    }
    for(let j=0;j<12;j++){
      const a=rng()*Math.PI*2,d=rng()*62
      dust.push([x+Math.cos(a)*d,1,z+Math.sin(a)*d,6+rng()*11,8+rng()*12,6+rng()*11,j%3?0xc06343:0xf19459,a])
    }
  }
  for(let i=0;i<430;i++){
    const x=rng()*595-297,z=rng()*454-227
    // Flat tawny markings below y=0 never obscure roadside sprites or tarmac.
    rills.push([x,-.041,z,.5+rng()*6,1,.1+rng()*.89,[0xcf8657,0xe8a066,0xd48f5a][i%3]!,rng()*.9])
  }
  inst(T,g,new T.CircleGeometry(1,7).rotateX(-Math.PI/2),rills)
  inst(T,g,new T.CylinderGeometry(.89,1.14,1,8),bands)
  inst(T,g,new T.IcosahedronGeometry(1,0),dust)
  inst(T,g,new T.DodecahedronGeometry(1,0),scud,true)
}
