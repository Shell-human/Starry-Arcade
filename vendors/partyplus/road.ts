/** Canvas chase view. All poses, item states and collisions come from the
 * authoritative race. This projection adds no steering or vehicle logic. */
import { chase, projector, type Chase } from './virgilvox/pit-party/engine/chase'
import type { BakedTrack, TrackSample, Kart, Obstacle } from './virgilvox/pit-party/sim/types'
import type { Race } from './virgilvox/pit-party/sim/race'
import type { PaneView } from './virgilvox/pit-party/engine/scene'

type Context = CanvasRenderingContext2D
type Project = ReturnType<typeof projector>
type Point = ReturnType<Project>
type Pace = Pick<Kart, 'x'|'y'|'z'|'heading'>
type Shape = Pick<Kart,'id'|'paint'> & { body?:string }
const palettes = {
  // zenith, horizon, hills, ground, road, edge
  kiln: ['#452956','#ffc489','#ac593e','#d98750','#413542','#f96f3a'],
  glen: ['#5182bd','#ffeaa4','#a94136','#c17a39','#493238','#ff7848'],
  islet:['#101742','#82dff4','#49618e','#157881','#384965','#61fdd6'],
  neon: ['#192044','#d779b9','#443879','#563973','#33395e','#31f6fb'],
  ember:['#481f44','#ff8145','#903840','#9a4544','#4e3845','#ff7248'],
  sprue:['#33365e','#ffaf69','#673a4f','#895661','#45546a','#ffb555'],
  prism:['#100d34','#553473','#271848','#1d1639','#363469','#ee8ff9'],
}
const tau = 2*Math.PI
const ink = '#11172b'
const hex = (n:number) => '#'+n.toString(16).padStart(6,'0')
const seed = (x:number)=>Math.abs(Math.sin(x*197.31)*1e4%1)
function poly(c:Context, color:string, pts:Point[], seal=false) {
  if (pts.every(p=>p.depth<.35)) return
  c.fillStyle=color
  c.beginPath()
  for (const p of pts) c.lineTo(p.x,p.y)
  c.closePath()
  c.fill()
  if (seal) { c.lineWidth=.92; c.strokeStyle=color;c.stroke() }
}
function dot(c:Context, x:number, y:number, r:number, v:number, color:string) {
  c.beginPath()
  c.fillStyle=color
  c.ellipse(x,y,r,v,0,0,tau)
  c.fill()
}
function horizon(c:Context,w:number,h:number,p:Chase,map:string,colors:string[]) {
  const [sky,light,hill,floor]=colors
  const line=h*(.5-Math.tan(p.pitch)/(2*Math.tan(p.fov*Math.PI/360)))
  const bg=c.createLinearGradient(0,0,0,line)
  bg.addColorStop(0,sky); bg.addColorStop(1,light)
  c.fillStyle=bg; c.fillRect(0,0,w,line+1)
  const wrap=(x:number)=>((x%1)+1)%1
  for(let i=0;i<55;i++){
    const x=wrap(seed(i)+p.yaw/tau)*w
    dot(c,x,line*seed(i+305),1.1,1.1,'#fff9')
  }
  const sun=(wrap(.42+p.yaw/tau)*1.28-.14)*w
  dot(c,sun,.55*line,.24*line,.24*line,light+'48')
  dot(c,sun,.55*line,.17*line,.17*line,'#fff6d4')
  // Wrapped silhouettes scroll with yaw instead of flickering at +/- pi.
  for(let j=0;j<2;j++){
    c.fillStyle=hill+(j?'':'75')
    const width=w/12
    for(let i=0;i<24;i++){
      const x=w*(wrap(i/24+p.yaw/tau)*1.2-.1)
      const top=line*(.93-seed(i+j*50)*(j?.3:.51))
      if(map==='neon'||map==='sprue'){
        c.fillRect(x,top,width*.7,line-top+1)
        c.fillStyle='#ffc38385';c.fillRect(x+width*.14,top+line*.025,width*.35,1.2)
        c.fillStyle=hill+(j?'':'75')
      }else{
        c.beginPath()
        c.moveTo(x-width,line+1);c.lineTo(x-width*.27,top)
        c.lineTo(x+width*.23,top+line*.035);c.lineTo(x+width,line+1)
        c.closePath();c.fill()
      }
    }
  }
  const ground=c.createLinearGradient(0,line,0,h)
  ground.addColorStop(0,floor);ground.addColorStop(1,sky)
  c.fillStyle=ground;c.fillRect(0,line,w,h-line)
}

function prop(c:Context, o:Obstacle, a:Point){
  const r=Math.max(.42,o.r)
  c.save();c.translate(a.x,a.y);c.scale(a.scale*r,a.scale*r)
  dot(c,.23,0,1.19,.29,'#150f2e55')
  const rect=(x:number,y:number,w:number,h:number,color:string)=>{
    c.fillStyle=color;c.fillRect(x,y,w,h)
  }
  switch(o.kind){
    case 'lamp': case 'building':
      rect(-.89,-6,1.78,6,ink);rect(-.58,-5.8,.22,5,'#72f6fd')
      rect(.11,-4.4,.4,2,'#ff99c0')
      break
    case 'tree':
      rect(-.15,-2.3,.36,2.3,'#532b32')
      dot(c,0,-2.4,1.23,1.31,'#9c3526')
      dot(c,-.17,-2.74,1.09,1.13,seed(o.x)>.5?'#ee8c36':'#d95525')
      dot(c,-.5,-3.13,.46,.48,'#ffd98080')
      break
    case 'cactus':
      rect(-.31,-3.2,.62,3.2,'#177363')
      rect(-.75,-1.6,.7,.32,'#177363');rect(-.9,-2.24,.3,.95,'#198057')
      rect(.23,-2,.68,.3,'#177363');rect(.6,-2.39,.3,.69,'#198057')
      rect(-.23,-3.05,.15,2.68,'#82c055')
      break
    case 'cone': case 'barrel':
      rect(-.85,-1.5,1.7,1.5,'#ff774f');rect(-.85,-1.17,1.7,.35,'#fff1d4')
      rect(-1,-.23,2,.28,ink); break
    default:
      dot(c,0,-.52,1,.73,'#694345');dot(c,-.14,-.84,.72,.5,'#a76445')
  }
  c.restore()
}

const models:Record<string,number[]> = {
  standard:[1.5,2.5,1.7],cruiser:[1.72,2.9,1.95],scooter:[1.12,2.1,1.05],
  drifter:[1.6,2.5,2.05],hauler:[1.74,2.7,1.5],dart:[1.28,2.8,1.3],
}
function kart(c:Context, project:Project, car:Pace, shape:Shape, ghost=false) {
  const k=car as Kart & {braking?:boolean}
  const [width,len,wing]=models[shape.body||'standard']||models.standard!
  const col=ghost?'#88fff5':hex(shape.paint), bright='#ffefdb'
  const yaw=k.heading+(k.drifting?k.driftDir*.11:0)+(k.spinT>0?(1-k.spinT/.95)*tau*2*k.spinDir:0)
  const fx=Math.sin(yaw),fz=Math.cos(yaw)
  const at=(x:number,y:number,z:number)=>project(k.x-x*fz+z*fx,k.y+y,k.z+x*fx+z*fz)
  const centre=at(0,0,0)
  if(centre.depth<1.2)return
  c.save()
  if(ghost)c.globalAlpha=.55
  const box=(x:number,y:number,z:number,a:number,b:number,d:number,color:string)=>{
    const p=at(x-a/2,y+b,z-d/2),q=at(x+a/2,y+b,z-d/2)
    const r=at(x+a/2,y+b,z+d/2),s=at(x-a/2,y+b,z+d/2)
    const base=(u:number,v:number)=>at(x+a*u/2,y,z+d*v/2)
    const face=(v:Point[])=>{poly(c,color,v);poly(c,'#10132c40',v)}
    if(p.depth+s.depth<q.depth+r.depth)face([p,s,base(-1,1),base(-1,-1)])
    else face([q,r,base(1,1),base(1,-1)])
    if(p.depth+q.depth<r.depth+s.depth)face([p,q,base(1,-1),base(-1,-1)])
    else face([r,s,base(-1,1),base(1,1)])
    poly(c,color,[p,q,r,s])
  }
  const disc=(x:number,y:number,z:number,r:number,color:string)=>{
    const pt=at(x,y,z)
    dot(c,pt.x,pt.y,r*pt.scale,r*pt.scale,color)
  }
  dot(c,centre.x,centre.y,centre.scale*1.31,centre.scale*.77,'#080d2370')
  if(k.boostT>0){
    for(const sign of [-1,1]){
      const x=sign*width*.29
      poly(c,'#ff9857',[at(x-.17,.5,-len*.48),at(x+.17,.5,-len*.48),at(x,.4,-len*.98)])
      poly(c,'#ffffbe',[at(x-.12,.53,-len*.48),at(x+.12,.53,-len*.48),at(x,.4,-len*.84)])
    }
  }
  for(const side of [-1,1])for(const end of [1,-1]){
    const x=width*side*.56,z=len*end*.36
    box(x,.03,z,.39,.75,.69,ink)
    box(x,.78,z,.29,.012,.52,'#37394f')
  }
  box(0,.21,0,width,.5,len,col)
  box(0,.33,len*.57,width*.68,.32,.71,col)
  box(0,.66,len*.57,.24,.02,.69,bright)
  box(0,.71,-.11,width*.91,.095,len*.45,ink)
  box(0,.68,-.21,.62,.67,.51,col)
  disc(0,1.56,-.2,.45,ink)
  disc(0,1.6,-.2,.41,bright)
  disc(.02,1.61,-.23,.35,col)
  disc(-.13,1.78,-.23,.105,'#ffffff9c')
  for(const sign of [-1,1]){
    box(sign*.42,.69,-len*.43,.085,.4,.14,ink)
    box(width*sign*.28,.55,-len*.51,.48,.13,.11,k.braking?'#fffddb':'#ff4a59')
    box(sign*wing*.5,1.01,-len*.5,.09,.26,.51,col)
    disc(width*sign*.29,.36,-len*.56,.117,'#b3c3df')
    disc(width*sign*.29,.36,-len*.56,.083,ink)
  }
  box(0,1.03,-len*.5,wing,.12,.44,ink)
  box(0,1.15,-len*.5,.36,.025,.44,col)
  box(0,1.18,-len*.5,.14,.025,.44,bright)
  if(k.invulnT>0)disc(0,.81,0,1.77,'#8df4ff3b')
  c.restore()
}

export class RoadView {
  private cameras=new Map<string,Chase>()
  private shapes:Map<string,Shape>
  constructor(private t:BakedTrack,private map:keyof typeof palettes,specs:Shape[]){
    this.shapes=new Map(specs.map(s=>[s.id,s]))
  }
  draw(canvas:HTMLCanvasElement,race:Race,views:PaneView[],echo:Pace|null,dt:number,reduced:boolean) {
    const c=canvas.getContext('2d'), w=canvas.width,h=canvas.height
    if(!c)return
    for(const id of this.cameras.keys())if(!views.some(v=>v.kartId===id))this.cameras.delete(id)
    for(const {kartId,rect:a} of views){
      const k=race.getKart(kartId)!, rw=w*a.w, rh=h*a.h
      const p=chase(k,this.cameras.get(kartId),dt,rw/rh,reduced)
      this.cameras.set(kartId,p)
      c.save()
      c.translate(a.x*w,(1-a.y-a.h)*h)
      c.beginPath();c.rect(0,0,rw,rh);c.clip()
      this.pane(c,rw,rh,p,race,k,echo)
      c.restore()
    }
  }
  private pane(c:Context,w:number,h:number,p:Chase,race:Race,k:Kart,echo:Pace|null) {
    const t=this.t, colors=palettes[this.map], road=colors[4],edge=colors[5]
    const project=projector(p,w,h)
    horizon(c,w,h,p,this.map,colors)
    const world:Array<{depth:number,draw:()=>void}>=[]
    const place=(o:{x:number,y:number,z:number},fn:(a:Point)=>void)=>{
      const a=project(o.x,o.y,o.z)
      if(a.depth<2||a.depth>180||a.x<-6*a.scale||a.x>w+6*a.scale||a.y>h+2*a.scale)return
      world.push({depth:a.depth,draw:()=>fn(a)})
    }
    const lane=t.roadW/2, span=Math.ceil(196*t.n/t.length)
    const sample=(s:TrackSample,lat:number,y=0)=>project(s.x+s.rx*lat,s.y+y,s.z+s.rz*lat)
    const sections:Array<{i:number,depth:number}>=[]
    for(let j=-span;j<=span;j++){
      const i=(k.idx+j+t.n)%t.n, s=t.samples[i]!
      const a=sample(s,0)
      if(a.depth < -lane-3 || a.depth>169 || Math.abs(a.x-w/2)>w/2+(lane+6)*a.scale)continue
      sections.push({i,depth:a.depth})
    }
    sections.sort((a,b)=>b.depth-a.depth)
    for(const {i,depth} of sections){
      const s=t.samples[i]!,u=t.samples[(i+1)%t.n]!
      const strip=(x:number,y:number,color:string,seal=false)=>{
        poly(c,color,[sample(s,x),sample(u,x),sample(u,y),sample(s,y)],seal)
      }
      strip(-lane,lane,road,true)
      if(depth>105)continue
      if(i<2){
        for(let l=0;l<14;l++)strip((l-7)*lane/7,(l-6)*lane/7,(i+l)%2?'#fff5d9':ink,true)
      }else if(i%5<2)strip(-.091,.091,'#ffedbc')
      const stripe=i%4<2?edge:'#fff7e4'
      for(const side of [-1,1]){
        const x=side*lane
        strip(x,x+side*.52,stripe,true)
        strip(x-side*.29,x-side*.17,edge)
        if(i%7===0&&depth>2&&depth<68){
          const mid=side*(lane-1.3)
          poly(c,edge+'88',[sample(s,mid-.39),sample(u,mid),sample(s,mid+.39),sample(s,mid)])
        }
        const rails=t.barrier[i]!&(side>0?1:2),y=x+side*1.9
        if(rails) {
          world.push({depth,draw:()=>{
            poly(c,ink,[sample(s,y),sample(s,y,.96),sample(u,y,.96),sample(u,y)],true)
            poly(c,stripe,[sample(s,y,.51),sample(s,y,.76),sample(u,y,.76),sample(u,y,.51)],true)
          }})
        } else if(i%9===0 && !t.voidFall && depth>2) {
          const pt=sample(s,y)
          world.push({depth,draw:()=>{
            c.fillStyle=ink;c.fillRect(pt.x,pt.y-pt.scale,.11*pt.scale,pt.scale)
            c.fillStyle='#fff4b9';c.fillRect(pt.x,pt.y-pt.scale,.12*pt.scale,.25*pt.scale)
          }})
        }
      }
    }
    for(const o of t.obstacles)place(o,a=>{
      // Do not let an obstacle behind the driver eclipse the cockpit.
      if(a.depth>p.dist-1||Math.abs(a.x-w/2)>a.scale*(o.r+1.8))prop(c,o,a)
    })
    for(const b of race.boxes)if(b.active)place(b,a=>{
      c.save(); c.translate(a.x,a.y-.73*a.scale); c.scale(a.scale,a.scale)
      c.rotate(Math.PI/4);c.fillStyle='#ffb848';c.strokeStyle='#ffef9d';c.lineWidth=.14
      c.fillRect(-.65,-.65,1.3,1.3);c.strokeRect(-.65,-.65,1.3,1.3)
      c.rotate(-Math.PI/4);c.textAlign='center';c.fillStyle='#452038'
      c.font='bold 1.26px sans-serif';c.fillText('?',0,.42);c.restore()
    })
    for(const o of race.slicks)place(o,a=>{
      dot(c,a.x,a.y,a.scale,a.scale*.42,ink)
      dot(c,a.x-a.scale*.39,a.y,a.scale*.28,a.scale*.14,'#7192ac')
    })
    for(const o of race.projectiles)place(o,a=>{
      dot(c,a.x,a.y,a.scale*.75,a.scale*.75,'#fa3e62')
      dot(c,a.x,a.y,a.scale*.34,a.scale*.34,'#fff4a3')
    })
    for(const other of race.karts)if(other!==k)place(other,a=>{
      if(a.depth>p.dist-1||Math.abs(a.x-w/2)>2*a.scale)kart(c,project,other,this.shapes.get(other.id)!)
    })
    if(echo)place(echo,()=>kart(c,project,echo,this.shapes.get(k.id)!,true))
    world.sort((a,b)=>b.depth-a.depth)
    for(const o of world)o.draw()
    kart(c,project,k,this.shapes.get(k.id)!)
  }
}
