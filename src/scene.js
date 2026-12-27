import { WebGLRenderer, PerspectiveCamera, Scene, Mesh, Group, SphereGeometry, MathUtils } from 'three'
import { orbitGeometry } from './geometry.js'
import { makeShape } from './shapes.js'
import { crystal } from './material.js'
import { works } from './data.js'

const {sin,cos,min,max,PI} = Math
const {damp,lerp,clamp} = MathUtils

export const satellites = [
    [-.79,.65,.082,-.4], [1.084,.50,.045,-.6], [.99,-.53,.125,.3],
    [-1.16,-.37,.038,-.5], [.3,1.08,.021,0],[-.54,-.84,.032,.18],
  ]
export function mount(canvas, state) {
  const renderer = new WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'})
  const gl=renderer.getContext()
  const debug=gl.getExtension('WEBGL_debug_renderer_info')
  const exporting=import.meta.env.DEV && location.search.includes('render')
  const lite=!exporting && debug && /SwiftShader|llvmpipe|Software Renderer/i.test(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL))
  const poster=document.querySelector('#poster')
  const camera = new PerspectiveCamera(35,1,.1,80)
  camera.position.z=6
  const scene = new Scene()
  const group = new Group()
  scene.add(group)
  const models = works.map(({tint,accent,size},i)=>{
    const mesh = new Mesh(i?makeShape(i):orbitGeometry(80,lite), crystal(i,tint,accent))
    mesh.scale.setScalar(size)
    return mesh
  })
  let current=0
  group.add(models[current])
  const sphere = new SphereGeometry(1,64,48)
  const balls = satellites.map(([x,y,r,z],i)=>{
    const mesh=new Mesh(sphere,crystal(-1,works[0].tint,works[0].accent))
    mesh.scale.setScalar(r)
    scene.add(mesh)
    return {x,y,z,mesh,i}
  })

  let W,H,unit,baseX,baseY,dirty=true
  function resize(){
    W=innerWidth;H=innerHeight
    renderer.setPixelRatio(min(devicePixelRatio,2,Math.sqrt((lite?780000:2950000)/(W*H))))
    renderer.setSize(W,H,false)
    dirty=true
    const box=document.querySelector('#tracks')
    unit=box.offsetWidth/2
    baseX=box.offsetLeft+unit
    baseY=box.offsetTop+unit
    camera.aspect=W/H
    camera.fov=360/PI*Math.atan(H/(12*unit))
  }
  resize()
  window.addEventListener('resize',resize)
  let t=0,last=0,px=0,py=0,rx=0,ry=0,zoom=1,inspection=0
  const tracks = document.querySelector('#tracks')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let transition=1, direction=1
  function draw(now){
    requestAnimationFrame(draw)
    if(document.hidden)return
    if(lite){
      if(state.rx===0 && state.ry===0){
        canvas.style.opacity=0
        poster.hidden=false
        dirty=true
        return
      }
      if(!dirty && state.rx===rx && state.ry===ry && state.zoom===zoom && state.inspect===!!inspection && current===state.index)return
      dirty=false
    }
    if(reduced.matches && now-last<33)return
    const dt=min(.4,(now-last)/1000)
    last=now
    if(!reduced.matches && !state.dragging)t+=dt
    px=damp(px,state.x,4,dt)
    py=damp(py,state.y,4,dt)
    rx=damp(rx,state.rx,13,dt)
    ry=damp(ry,state.ry,13,dt)
    inspection=damp(inspection,state.inspect?1:0,6,dt)
    zoom=damp(zoom,state.zoom,7,dt)
    if(state.index!==current){
      direction=state.direction
      group.remove(models[current])
      current=state.index
      group.add(models[current])
      transition=reduced.matches?1:0
    }
    if(lite){
      rx=state.rx;ry=state.ry
      zoom=state.zoom;inspection=Number(state.inspect)
      transition=1
    }
    transition=min(1,transition+dt*1.15)
    const p=(1-transition)**3
    const offsetX=px*.036 + sin(t*.6)*.008
    const offsetY=py*.028 + sin(t*.84)*.021
    camera.setViewOffset(W,H, W/2-baseX-offsetX*unit,H/2-baseY+offsetY*unit,W,H)
    tracks.style.transform='translate3d('+(-px*11)+'px,'+(py*9)+'px,0) rotate('+(sin(t*.19)*3)+'deg)'
    group.position.set(direction*p*.43,0,-p*3.4)
    group.scale.setScalar(state.play?.46:1)
    group.rotation.set(rx+sin(t*.46)*.11+py*.13,ry+(state.play?t*.48:sin(t*.36)*.17)+px*.17+direction*p*1.7,cos(t*.41)*.05)
    for(const {x,y,z,mesh,i} of balls){
      mesh.visible=!state.play
      const speed=t*(.26+i*.026)+i*2
      mesh.position.set(x+sin(speed)*.043+px*(.11+z*.25),y+cos(speed)*.056+py*(.11+z*.25),z)
      mesh.scale.setScalar(mesh.userData.radius??=mesh.scale.x)
      mesh.scale.multiplyScalar(1-.94*inspection)
      mesh.material.uniforms.tint.value.lerp({x:works[current].tint[0],y:works[current].tint[1],z:works[current].tint[2]},min(1,dt*4))
      mesh.material.uniforms.accent.value.lerp({x:works[current].accent[0],y:works[current].accent[1],z:works[current].accent[2]},min(1,dt*4))
    }
    renderer.render(scene,camera)
    canvas.style.opacity=1
    poster.hidden=true
  }
  // Export transparent views for thumbnails and devices without WebGL.
  if(exporting){
    window.renderObject=i=>{
      renderer.setPixelRatio(1)
      renderer.setSize(1280,1280,false)
      camera.aspect=1
      camera.fov=360/PI*Math.atan(1.16/6)
      camera.updateProjectionMatrix()
      scene.clear()
      scene.add(i===4?new Mesh(sphere,balls[0].mesh.material):models[i])
      renderer.render(scene,camera)
      return canvas.toDataURL('image/webp',.94)
    }
  }else requestAnimationFrame(draw)
}
