import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { createSentinel } from '../../src/opposition/index.js'
import { loadTerrain, makeGround } from '../../src/world/terrain.js'
import { createSky, bakeReflections } from '../../src/world/sky.js'

const scene=new THREE.Scene()
const camera=new THREE.PerspectiveCamera(34,innerWidth/innerHeight,.015,200)
const renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
renderer.setSize(innerWidth,innerHeight)
renderer.shadowMap.enabled=true
renderer.shadowMap.type=THREE.PCFShadowMap
renderer.toneMapping=THREE.ACESFilmicToneMapping
renderer.toneMappingExposure=1.02
document.body.appendChild(renderer.domElement)
const controls=new OrbitControls(camera,renderer.domElement)
const mat=new THREE.MeshStandardMaterial({color:0x929ea7,roughness:.88})
const plane=new THREE.Mesh(new THREE.PlaneGeometry(180,180),mat)
plane.rotation.x=-Math.PI/2
plane.receiveShadow=true
scene.add(plane)
scene.background=new THREE.Color(0x97b1c9)
scene.fog=new THREE.FogExp2(0xb4c9d7,.015)
const sun=new THREE.DirectionalLight(0xffdfb9,3.45)
sun.position.set(-6.2,5.6,-5.5)
sun.castShadow=true
sun.shadow.mapSize.set(1024,1024)
Object.assign(sun.shadow.camera,{near:.1,far:30,left:-3,right:3,top:3,bottom:-3})
sun.shadow.normalBias=.006
sun.shadow.bias=-.00015
scene.add(sun,new THREE.HemisphereLight(0xd7e8ff,0x93a5bd,1.4))
const field=id=>document.getElementById(id)
const params=new URLSearchParams(location.search)
const automatic=params.has('auto')
const world=params.has('world')
if(world) {
  const textures=await loadTerrain()
  createSky(scene,textures)
  makeGround(scene,textures)
  plane.visible=false
  scene.environmentIntensity=.47
  bakeReflections(renderer,scene,new THREE.Vector3(0,2,0),0)
}
if(automatic) field('bar').style.display='none'
const list=[]
const v=new THREE.Vector3()
let config={},last=0,playing=false,loaded=false,frameId
function render() {
  if(!loaded) return
  renderer.render(scene,camera)
  field('stats').textContent=renderer.info.render.triangles+' tris • '+renderer.info.render.calls+' calls'
}
function pose(t) {
  const name=config.pose
  for(let i=0;i<list.length;i++) {
    const actor=list[i]
    actor.update(.04,{
      alert:name==='idle'?0:1, time:t, phase:t*Math.PI*2,
      move:['run','strafe'].includes(name)?1:0, forward:name==='run'?1:0, strafe:name==='strafe'?1:0,
      hit:name==='impact'?t:99, death:name==='collapse'?t:-1, shot:config.shot??99,
      aim:config.aim||0,...config.state,
    })
  }
  render()
}
function configure(opts={}) {
  config={mode:'pair',pose:'alert',yaw:0,time:0,elite:false,...opts}
  const {mode,yaw,time,elite}=config
  field('mode').value=mode
  field('pose').value=config.pose
  field('time').value=time
  field('elite').checked=elite
  list.forEach(a=>a.dispose())
  list.length=0
  const count=mode==='range'?4:mode==='pair'?2:1
  for(let i=0;i<count;i++) {
    const a=createSentinel(count===1?Number(elite):i%2)
    a.root.position.x=(i-(count-1)*.5)*(mode==='range'?1.6:1.07)
    if(mode==='range') a.root.position.z=-i*i
    a.root.rotation.y=yaw+(config.turn?.[i]||0)
    scene.add(a.root)
    list.push(a)
  }
  camera.fov=config.fov??(mode==='range'?68:34)
  const [height,distance,eye,z] = ({
    pair:[.913,3.35,1.29,0], detail:[1.508,1.28,1.61,.035],
    range:[1.4,5,1.62,0], single:[.908,3.28,1.23,0], fallen:[.19,1.92,2.26,-.565],
  })[mode]
  camera.position.fromArray(config.camera||[0,eye,distance])
  controls.target.fromArray(config.target||[0,height,z])
  controls.update()
  camera.updateProjectionMatrix()
  if(config.sun) sun.position.fromArray(config.sun)
  else sun.position.set(-6.2,5.6,-5.5)
  renderer.toneMappingExposure=config.exposure??1.02
  scene.background.set(config.bg||0x97b1c9)
  mat.color.set(config.floor||0x929ea7)
  plane.visible=!world&&!config.transparent
  pose(time)
  return list.map(a=>[a.head,a.chest,a.muzzle].map(p=>p.getWorldPosition(v).toArray()))
}
controls.addEventListener('change',render)
field('mode').onchange=()=>configure({...config,mode:field('mode').value})
field('pose').onchange=()=>configure({...config,pose:field('pose').value})
field('elite').onchange=()=>configure({...config,elite:field('elite').checked})
field('time').oninput=()=>pose(+field('time').value)
function tick(now) {
  if(!playing) return
  const t=(now-last)/1000%2
  field('time').value=t
  pose(t)
  frameId=requestAnimationFrame(tick)
}
field('play').onclick=()=>{
  playing=!playing
  if(playing) {last=performance.now(); tick(last)}
  else cancelAnimationFrame(frameId)
  field('play').textContent=playing?'Stop':'Play'
}
window.onresize=()=>{
  renderer.setSize(innerWidth,innerHeight)
  camera.aspect=innerWidth/innerHeight
  camera.updateProjectionMatrix()
  render()
}
window.qa={configure,pose,list,renderer,scene,camera}
THREE.DefaultLoadingManager.onLoad=()=>{
  loaded=true
  render()
  window.ready=true
}
configure()
