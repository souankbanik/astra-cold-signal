import {
  AdditiveBlending, BufferAttribute, BufferGeometry, DataTexture, Group, LinearFilter, MeshStandardMaterial, Object3D,
  SkinnedMesh, Sphere, Sprite, SpriteMaterial, SRGBColorSpace, Vector3,
} from 'three'
import { makeRig, chestHeight, emitter, headHeight } from './rig.js'
import { animate } from './pose.js'
import {asset} from '../assets.js'
import {loadFile,pending} from '../loading.js'
import {requestTexture} from '../world/textures.js'
import { buildSuit } from './suit.js'
import { createContactShadow } from './contact.js'
import { markAtlas, teamFinish } from './team.js'

const geometry = [], distant = []

// Far suits and their thermal overlays share all original vertex data. The
// alternate draw list removes subpixel fasteners and bevels at long range.
export function suitIndices(buffer){
  const data=new DataView(buffer),sets=[]
  let offset=0
  for(let i=0;i<2;i++){
    const vertices=data.getUint32(offset,true),count=data.getUint32(offset+4,true)
    offset+=8
    sets.push({vertices,indices:new Uint16Array(buffer,offset,count)})
    offset+=count*2
  }
  return sets
}
function loadDetail(buffer){
  suitIndices(buffer).forEach(({vertices,indices},slot)=>{
    const source=geometry[slot]
    if(!source||source.attributes.position.count!==vertices)return
    const lod=new BufferGeometry()
    for(const [name,value] of Object.entries(source.attributes))lod.setAttribute(name,value)
    lod.setIndex(new BufferAttribute(indices,1))
    distant[slot]=lod
  })
}
const path = (import.meta.env?.BASE_URL || '/')+'opposition/korva-'
let maps, haloMap, shade,ready

// The offline visibility bake is optional. Geometry edits that change vertex
// counts keep the authored color values until the next bake is generated.
function shadeSuit(suit,slot) {
  if(!shade||!suit) return
  const count=new Uint32Array(shade,0,2)
  const colors=suit.attributes.color
  if(count[slot]!==colors.count) return
  const values=new Uint8Array(shade,8+(slot?count[0]:0),count[slot])
  for(let i=0;i<colors.count;i++) {
    const ao=.24+.76*values[i]/255
    colors.setXYZ(i,colors.getX(i)*ao,colors.getY(i)*ao,colors.getZ(i)*ao)
  }
  colors.needsUpdate=true
}

function sharedMaps() {
  if(maps) return maps
  // Both optimisations have complete geometry and colour fallbacks.
  const binary=name=>loadFile(asset(path+name+'.bin')).then(file=>file.arrayBuffer())
  binary('lod').then(loadDetail).catch(()=>{})
  binary('occlusion').then(buffer=>{
    shade=buffer
    geometry.forEach(shadeSuit)
  }).catch(()=>{})
  const jobs=[]
  const load = name => {
    const tex=requestTexture(path+name+'.webp',jobs,name==='base'?markAtlas:undefined)
    tex.anisotropy=4
    return tex
  }
  const map=load('base'), normalMap=load('detail'), surface=load('surface')
  ready=pending(Promise.all(jobs))
  map.colorSpace=SRGBColorSpace
  // Keep the light mask tiny and lossless. Each lens has a separate UV island.
  const mask=new Uint8Array(5*5*4)
  mask.fill(255,9*4,10*4)
  const emissiveMap=new DataTexture(mask,5,5)
  emissiveMap.needsUpdate=true
  maps={map,normalMap,metalnessMap:surface,roughnessMap:surface,emissiveMap}
  return maps
}
function makeHalo() {
  if(!haloMap) {
    const n=96, data=new Uint8Array(n*n*4)
    for(let y=0;y<n;y++) for(let x=0;x<n;x++) {
      const u=(x+.5)/n-.5,v=(y+.5)/n-.5
      const r=Math.hypot(u,v)
      const glow=Math.exp(-r*9)*.82 + Math.exp(-70*Math.abs(v)-9*Math.abs(u))
      data.set([255,255,255,Math.min(255,Math.round(glow*255))],(y*n+x)*4)
    }
    haloMap=new DataTexture(data,n,n)
    haloMap.magFilter=haloMap.minFilter=LinearFilter
    haloMap.needsUpdate=true
  }
  const sprite=new Sprite(new SpriteMaterial({
    map:haloMap, blending:AdditiveBlending, transparent:true, depthWrite:false, toneMapped:false,
  }))
  sprite.position.set(-.051,.126,.174)
  sprite.scale.set(.383,.232,1)
  return sprite
}

function anchor(parent,name,x,y,z) {
  const node=new Object3D()
  node.name=name
  node.position.set(x,y,z)
  parent.add(node)
  return node
}

/**
 * A foot-origin field suit, facing local +Z. Set root.position and
 * root.rotation.y externally. The move and alert values are eased 0..1.
 * Phase and vertical aim are radians. Shot and hit count up in seconds;
 * death is negative while alive. Stun is remaining seconds, shade is 0..1.
 * Move, crouch, slide, sprint, ads and reload are 0..1. Jump ranges from
 * -1 on landing to +1 on ascent. Pass grounded to keep airborne shadows low.
 * Friendly is relative to the viewer, independent of team membership.
 */
export function createSentinel(variant=0,friendly=false) {
  const heavy=variant===1, slot=heavy?1:0
  const {bones,skeleton,rest}=makeRig(heavy)
  const root=new Group()
  root.name=heavy?'ASTRA H-09':'ASTRA S-06'
  if(!geometry[slot]) {
    geometry[slot]=buildSuit(rest,heavy)
    shadeSuit(geometry[slot],slot)
  }
  const suit=geometry[slot]
  const material=new MeshStandardMaterial({
    ...(typeof document==='undefined'?{}:sharedMaps()),
    vertexColors:true, roughness:.99, metalness:.91, emissive:0xff0212,
  })
  const mesh=new SkinnedMesh(suit,material)
  mesh.name=root.name+' • suit'
  mesh.add(bones.hips)
  mesh.bind(skeleton)
  mesh.castShadow=false
  mesh.receiveShadow=true
  // Includes the extent of a fully collapsed pose. Avoid skinning every vertex
  // on the CPU whenever a new actor enters the view frustum.
  mesh.boundingSphere=new Sphere(new Vector3(0,.81,-.22),1.65)
  root.add(mesh)
  const head=anchor(bones.neck,'sensor',0,headHeight,.028)
  const chest=anchor(bones.spine,'chest',0,chestHeight,.005)
  const muzzle=anchor(bones.focus,'emitter',...emitter)
  const halo=makeHalo()
  const team=teamFinish(material,halo,friendly)
  const opposite=halo.clone()
  opposite.position.x*=-1
  bones.neck.add(halo,opposite)
  const shadow=createContactShadow(root)
  let stun=0

  function update(dt=0,state={}) {
    const strength=Math.max(0,Math.min(1,(state.stun||0)*5))
    stun+=Math.min(1,dt*28)*(strength-stun)
    animate(bones,heavy,state,stun,shadow.points)
    shadow.mesh.visible=!state.hiddenInFog
    if(shadow.mesh.visible)shadow.update(dt,state)
    const death=state.death??-1
    const life=death<0?1:Math.max(0,1-death*3.8)
    const pulse=.86+.14*Math.sin((state.time??0)*4.35)+.24*(state.alert??0)
    const flare=1.1*Math.exp(-18*(state.shot??99))
    const flicker=1-stun*(.87+.1*Math.sin((state.time??0)*68))
    team.state.y=state.bot===false?0:1
    team.state.z=Math.min(1,Math.max(0,(state.shield??0)*2.7))*life*(.81+.19*Math.sin((state.time||0)*12.3))
    material.emissiveIntensity=(1.5*pulse+flare)*life*flicker*(1-.28*team.state.x)
    halo.material.opacity=(pulse+.4*flare)*life*flicker*(1.-.29*team.state.x)
    halo.visible=opposite.visible=life>.002
  }
  function detail(pixels) {
    // Hysteresis prevents flicker as the player straddles the LOD boundary.
    mesh.geometry=distant[slot]&&pixels<(mesh.geometry===suit?103:121)?distant[slot]:suit
    return mesh.geometry
  }
  function dispose() {
    root.removeFromParent()
    skeleton.dispose()
    material.dispose()
    halo.material.dispose()
    shadow.dispose()
  }
  update(0)
  return {root,update,detail,muzzle,head,chest,mesh,ready,dispose,setFriendly:team.setFriendly,
    get friendly(){return !!team.state.x}}
}
