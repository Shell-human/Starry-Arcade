/** Single-model garage. Draw once on change or drag, never idle on an RAF. */
import * as T from 'three'
import { buildKart } from './kart'
import type { ResolvedKart } from '../roster'

function free(group:T.Object3D) {
  group.traverse((obj:any)=>{
    obj.geometry?.dispose()
    if(obj.material) for(const mat of Array.isArray(obj.material)?obj.material:[obj.material]){
      mat.map?.dispose()
      mat.dispose()
    }
  })
}
export class Stand {
  private camera=new T.PerspectiveCamera(29,1.5,.1,40)
  private scene=new T.Scene()
  private racer?:T.Group
  private key=''
  private yaw=.67
  private renderer:T.WebGLRenderer
  private id:number|null=null
  private start=0
  private x=0
  constructor(){
    const canvas=document.createElement('canvas')
    const context=canvas.getContext('webgl2',{alpha:true,antialias:true})
    if(!context)throw new Error('使用静态车库预览')
    const r=this.renderer=new T.WebGLRenderer({canvas,context,antialias:true,alpha:true})
    this.scene.add(new T.HemisphereLight(0xf2fcff,0xd5bdff,1.88))
    const sun=new T.DirectionalLight(0xffebcd,2.4)
    sun.position.set(-5,9,3)
    const rim=new T.DirectionalLight(0x9fc6ff,1.52)
    rim.position.set(2,0,-1)
    this.scene.add(sun,rim)
    const cv=r.domElement
    cv.setAttribute('aria-label','拖动车辆可旋转查看')
    cv.addEventListener('pointerdown',ev=>{
      if(this.id!=null)return
      this.id=ev.pointerId
      this.x=ev.clientX
      this.start=this.yaw
      cv.setPointerCapture(ev.pointerId)
    })
    cv.addEventListener('pointermove',ev=>{
      if(ev.pointerId!==this.id)return
      this.yaw=this.start+(ev.clientX-this.x)*Math.PI*2/Math.max(1,cv.clientWidth)
      this.draw()
    })
    cv.addEventListener('lostpointercapture',()=>{this.id=null})
    this.camera.position.set(0,3.61,7.32)
    this.camera.lookAt(0,.82,0)
  }
  mount(el:HTMLElement,spec:ResolvedKart):void{
    const id=spec.character.id+'-'+spec.cart.id
    if(id!==this.key){
      if(this.racer){free(this.racer);this.scene.remove(this.racer)}
      this.key=id
      this.racer=buildKart(T,this.scene,spec).root
    }
    el.replaceChildren(this.renderer.domElement)
    this.draw()
  }
  draw(){
    if(!this.racer)return
    const cv=this.renderer.domElement
    if(!cv.isConnected)return
    const w=cv.clientWidth,h=cv.clientHeight
    if(!w||!h)return
    const ratio=Math.min(2,devicePixelRatio)
    if(cv.width!==Math.floor(w*ratio)||cv.height!==Math.floor(h*ratio)){
      this.renderer.setSize(w*ratio,h*ratio,false)
      this.camera.aspect=w/h
      this.camera.updateProjectionMatrix()
    }
    this.racer.rotation.y=this.yaw
    this.renderer.render(this.scene,this.camera)
  }
  dispose(){
    free(this.scene)
    this.renderer.dispose()
    this.renderer.forceContextLoss()
  }
}
