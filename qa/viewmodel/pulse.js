import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

// Bench model for the fixed tactical slot. Render once with the weapon probe.
export function renderPulse(renderer,environment){
  const scene=new T.Scene()
  scene.environment=environment
  scene.environmentIntensity=1.1
  const coat=(color,metalness=.43,roughness=.52)=>new T.MeshStandardMaterial({color,metalness,roughness})
  const orange=coat(0xef6417),edge=coat(0x444b4c,.78),rubber=coat(0x1b1f23,.11,.74)
  const glass=coat(0x09242d,.86,.18),bezel=coat(0x293238),metal=coat(0xabaaa6,.82)
  const led=new T.MeshBasicMaterial({color:0x6cdeee,toneMapped:false})
  const add=(mat,geo,x,y,z,angle=0)=>{
    const mesh=new T.Mesh(geo,mat)
    mesh.position.set(x,y,z)
    mesh.rotation.z=angle
    scene.add(mesh)
  }
  const box=(mat,w,h,d,...args)=>add(mat,new RoundedBoxGeometry(w,h,d,2,Math.min(.19,w/5,h/5,d/4)),...args)
  const dial=(mat,r,d,x,y,z,n=40)=>add(mat,new T.CylinderGeometry(r,r,d,n).rotateX(Math.PI/2),x,y,z)
  box(rubber,10,6,2.9,0,0,0)
  box(orange,10.1,5.7,2.35,0,0,.68)
  box(bezel,7.2,5.48,.65,0,0,1.66)
  box(edge,6.9,5.16,.4,0,0,1.89)
  box(glass,6.48,4.81,.24,0,0,2)
  for(const s of [-1,1]){
    box(orange,.78,6.2,3.75,s*4.12,0,.29)
    box(rubber,.37,5.81,3.62,s*4.26,0,.58)
    box(edge,.23,5.4,.43,s*4.25,0,2.23)
    box(orange,6.4,.44,3.63,0,s*2.89,.31)
    box(rubber,1.65,.53,1.69,0,s*2.94,1.03)
    for(const t of [-1,1]){
      box(orange,1.98,1.03,3.52,s*4.51,t*2.43,.37,-s*t*.78)
      box(rubber,1.14,.56,3.6,s*3.4,t*2.98,.36)
      dial(metal,.21,.25,s*4.26,t*2.08,2.43)
      dial(rubber,.126,.26,s*4.26,t*2.08,2.44,6)
      dial(metal,.095,.084,s*3.07,t*2.22,2.08)
      for(let i=0;i<4;i++)box(edge,.26,.063,.1,s*2.84,t*(1.43+i*.14),2.13)
    }
    for(let j=-3;j<=3;j++)box(rubber,.32,.27,3.41,s*5.05,j*.47,.08)
    box(edge,1.57,.19,.12,s*2.7,-2.77,2.11)
  }
  for(let i=0;i<3;i++)add(led,new T.TorusGeometry(.55+i*.54,.048,7,48,Math.PI*1.23),0,-.2,2.15,-.37)
  dial(led,.19,.05,0,-.18,2.16)
  box(led,.39,.13,.07,2.82,-1.94,2.15)
  const key=new T.DirectionalLight(0xffefd3,2.1)
  key.position.set(-3,6,4)
  const rim=new T.DirectionalLight(0xbbdcff,4)
  rim.position.set(3,5,-2)
  scene.add(key,rim)
  const cam=new T.OrthographicCamera(-6.4,6.4,4.4,-4.4,.1,100)
  cam.position.set(-5,4,24);cam.lookAt(0,0,0);cam.rotateZ(-.033)
  renderer.setSize(512,352)
  renderer.render(scene,cam)
  return renderer.domElement.toDataURL('image/webp',.95)
}
