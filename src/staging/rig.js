import * as T from 'three'
import { createIdleClip } from './motion.js'

const V=T.Vector3,Q=T.Quaternion
const point=obj=>obj.getWorldPosition(new V())
const rotation=obj=>obj.getWorldQuaternion(new Q())
function basis(x,y){
  x.normalize()
  const z=x.clone().cross(y).normalize()
  return new Q().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y.crossVectors(z,x),z))
}

// Ribbed knit under a stitched outer wrist strap. One draw per cuff.
function cuff(arm,hand) {
  const profile = [
    [47,-54,0x262421], [57,-48,0x524f46], [57,-44,0x827b6f], [56,-42,0x292b2a],
    [57,-40,0x272929], [57,-36,0x52504c], [57,-35,0x968b73], [57,-34,0x3c3a37],
    [56,-19,0x393a38], [56,-17,0x868276], [56,-16,0x2f302d], [55,-12,0x141617],
    [51,-10,0x232728], [50,-6,0x43413c], [50,-4,0x282829], [49,0,0x4b4840],
    [48,2,0x292827], [47,6,0x45443c], [46,8,0x282827], [45,12,0x363630],
    [43,14,0x1a1b1c], [39,17,0x363630], [37,25,0x252525], [34,33,0x151819], [14,34,0x151819],
  ]
  const geo=new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r*.001,y*.001)),32)
  const colors=[],pos=geo.attributes.position
  for(let i=0;i<pos.count;i++){
    const j=i%profile.length, theta=Math.floor(i/profile.length)*Math.PI/16
    const color=new T.Color(profile[j][2])
    color.multiplyScalar(.94+.06*Math.cos(theta*14))
    colors.push(...color.toArray())
    pos.setX(i,pos.getX(i)*(.95+.03*Math.cos(theta*5)))
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.computeVertexNormals()
  const sleeve=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.82}))
  sleeve.castShadow=sleeve.receiveShadow=true
  sleeve.position.copy(hand.position)
  arm.add(sleeve)
}

// Finger targets follow the outside of the stock and barrel in the gun's
// local frame. Keep phalanx lengths, inherit rest twist, and index the
// trigger finger along the side of the receiver.
function fingers(bones,side,hand){
  const chains=[]
  const unit=hand.getWorldScale(new V()).x
  function curl(name,path,magazine,cassette){
    const chain=[]
    for(let i=1;i<=3;i++){
      const joint=bones[side+'Hand'+name+i]
      const tip=bones[side+'Hand'+name+(i+1)]
      if(!joint||!tip)return
      chain.push({joint,rest:joint.quaternion.clone(),tip:tip.position.clone().multiplyScalar(unit),goal:new V(...path[i-1]),magazine:magazine&&new V(...magazine[i-1]),cassette:cassette&&new V(...cassette[i-1])})
    }
    // Offset the opening of the support fingers during the reach. Both
    // endpoints stay fixed so the fingers close on the authored contacts.
    const lead={Index:.12,Middle:.03,Ring:-.06,Pinky:-.13,Thumb:.09}[name]
    chains.push({chain,lead})
  }
  if(side==='Right'){
    curl('Index',[[.1,4,-4],[.1,6.6,-7.2],[-.4,8.4,-10.3]])
    curl('Thumb',[[-9,3.6,3.1],[-9.6,3.8,.2],[-9.7,3.5,-2.2]])
    for(const [digit,y] of [['Middle',0],['Ring',-2.2],['Pinky',-4.25]]){
      curl(digit,[[-.4,y,-3.9],[-3,y,-5.8],[-6.5,y,-5.5]])
    }
  }else{
    for(const [digit,z,fan,bend] of [['Index',-2.45,-.67,.47],['Middle',0,-.09,0],['Ring',2.23,.27,-.39],['Pinky',4.38,.7,-1.1]]){
      curl(digit,[[2.1,2.5+bend*.5,z],[2.1,6.1+bend,z+fan],[.93,8.9+bend,z+fan*1.5]],
        [[1.15,2.8,z],[.82,6.3+bend,z+fan*.4],[.63,9.4+bend,z+fan*.75]])
    }
    curl('Thumb',[[-10.4,4.7,-5.1],[-10.2,7.9,-3.5],[-10,8.3,-.5]],
      [[-8.6,4.2,-4],[-8.25,7.2,-2.7],[-8,9.7,-.5]],
      [[-10.5,3.5,-4.8],[-11.1,6,-2.8],[-11,7.2,0]])
  }
  return (palm,wrist,target,gunQ,scale,reach,pull,arc)=>{
    const base=new Q(),world=new Q(),dir=new V(),from=new V(),to=new V(),delta=new Q()
    const open=Math.sin(Math.PI*reach)
    for(const {chain,lead} of chains){
      const phase=reach+open*lead
      const spread=(1.15+lead*2)*Math.sin(Math.PI*phase)+(arc?1.4*pull:0)
      base.copy(palm)
      from.copy(chain[0].joint.position).multiplyScalar(unit).applyQuaternion(base).add(wrist)
      for(const {joint,rest,tip,goal,magazine,cassette} of chain){
        world.multiplyQuaternions(base,rest)
        dir.copy(tip).applyQuaternion(world).normalize()
        to.copy(goal)
        if(reach>0){
          const pose=arc?cassette:magazine
          if(pose)to.lerp(pose,phase)
          to.x+=(cassette?-1:1)*spread
        }
        to.multiplyScalar(scale).applyQuaternion(gunQ).add(target).sub(from).normalize()
        delta.setFromUnitVectors(dir,to)
        world.premultiply(delta)
        joint.quaternion.copy(base).invert().multiply(world)
        base.copy(world)
        from.addScaledVector(to,tip.length())
      }
    }
  }
}
// Solve to the middle knuckle, keeping forearm and palm on a single
// bounded arc. The elbow pole favors the authored low-ready silhouette.
function arm(bones,side){
  const hand=bones[side+'Hand'],upper=bones[side+'Arm'],lower=bones[side+'ForeArm']
  const v1=point(lower).sub(point(upper)),v2=point(hand).sub(point(lower))
  const a=v1.length(),b=v2.length(),right=side==='Right'
  const bind=[upper,lower,hand].map(rotation)
  const finger=name=>point(bones[side+'Hand'+name+'1'])
  const knuckle=finger('Middle').sub(point(hand)),length=knuckle.length()
  const palm=basis(knuckle,finger('Index').sub(finger('Pinky'))).invert()
  cuff(lower,hand)
  const shape=fingers(bones,side,hand)
  const pole=new V(right?.59:1.1,-1,right?.26:-.11)
  const direction=right?new V(0,.18,-1):new V(1,.38,0)
  const top=right?new V(0,1,0):new V(0,0,-1)
  // Keep the angle at the wrist below 25 degrees, including inspection.
  const flex=right?.4:.42
  const span=Math.sqrt(b*b+length*length+2*b*length*Math.cos(flex))
  const cone=Math.asin(b*Math.sin(flex)/span)
  v1.normalize();v2.normalize()
  function aim(part,rest,from,to,q){
    const delta=new Q().setFromUnitVectors(rest,to.clone().sub(from).normalize())
    part.quaternion.copy(rotation(part.parent).invert()).multiply(delta).multiply(q)
  }
  return (gun,local,reach=0,pull=0,arc=false)=>{
    const target=gun.localToWorld(local),start=point(upper)
    const axis=target.clone().sub(start),distance=T.MathUtils.clamp(axis.length(),.025,a+span-.001)
    axis.normalize()
    const rotationGun=rotation(gun)
    const desired=direction.clone().applyQuaternion(rotationGun).normalize()
    const projection=(distance*distance+a*a-span*span)/(2*distance)
    const bend=pole.clone().addScaledVector(desired,-.78)
    bend.addScaledVector(axis,-axis.dot(bend)).normalize()
    const joint=start.clone().addScaledVector(axis,projection).addScaledVector(bend,Math.sqrt(Math.max(0,a*a-projection*projection)))
    const line=target.clone().sub(joint).normalize()
    const toPalm=desired.clone().addScaledVector(line,-line.dot(desired)).normalize()
    const forward=line.multiplyScalar(Math.cos(cone)).addScaledVector(toPalm,Math.sin(cone))
    const wrist=target.clone().addScaledVector(forward,-length)
    aim(upper,v1,start,joint,bind[0])
    aim(lower,v2,joint,wrist,bind[1])
    const orientation=basis(forward,top.clone().applyQuaternion(rotationGun))
    orientation.multiply(palm).multiply(bind[2])
    hand.quaternion.copy(rotation(lower).invert()).multiply(orientation)
    shape(orientation,wrist,target,rotationGun,gun.scale.x,reach,pull,arc)
  }
}
export function rig(model){
  model.position.set(-.176,0,.043)
  const bones={},proxy=new T.Group(),channels=[]
  model.traverse(o=>{
    if(o.isBone)bones[o.name.replace('mixamorig','').split('_')[0]]=o
    if(o.isMesh){
      o.visible=!['GreenCap','HeadphonesT'].includes(o.material.name)
      o.frustumCulled=false
      o.castShadow=o.receiveShadow=true
    }
  })
  for(const name of ['Head','Spine','RightShoulder','LeftShoulder']){
    const driver=new T.Object3D(),bone=bones[name]
    driver.name=name
    channels.push({driver,bone,rest:bone.quaternion.clone(),origin:bone.position.clone()})
    proxy.add(driver)
  }
  const mixer=new T.AnimationMixer(proxy)
  const takes=[0,1,2].map(i=>mixer.clipAction(createIdleClip(i)))
  const grip=arm(bones,'Right'),support=arm(bones,'Left')
  let action
  function select(id){
    if(takes[id]===action)return
    const old=action
    action=takes[id].reset()
    action.time=Math.random()*action.getClip().duration
    if(old){old.fadeOut(.48);action.fadeIn(.48)}
    action.play()
  }
  function pose(dt,breath,glance,nod,yaw,lean){
    mixer.update(dt)
    for(const {bone,rest,driver,origin} of channels){
      bone.quaternion.copy(rest).premultiply(driver.quaternion)
      bone.position.copy(origin).add(driver.position)
      if(bone===bones.Head){
        bone.rotateY(yaw+.535-.06*glance)
        bone.rotateX(.365+.33*glance+.16*nod)
        bone.rotateZ(.145)
      }else if(bone===bones.Spine){
        bone.rotateZ(lean)
        bone.rotateX(.038-.021*breath)
      }else bone.position.y+=.005*breath
    }
  }
  function hold(gun,id,adjust,reach=0,pull=0){
    grip(gun,new V(5.15,-10.8,5.35))
    const palm=new V(4.2,-11.2,[-25,-23,-28][id]+adjust)
    if(reach>0){
      // Cup the cell from underneath. On the ARC the thumb follows the
      // side cassette while the other fingers brace the stationary shroud.
      const cell=id===0?new V(3.7-1.4*pull,-11,-15):new V(3.6,-14.55-3.1*pull,id===1?-11.6:-12.1)
      palm.lerp(cell,reach)
      palm.y-=3.8*Math.sin(reach*Math.PI)
    }
    support(gun,palm,reach,pull,id===0)
  }
  return {bones,select,pose,hold}
}
