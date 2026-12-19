import {
  DataTexture, LinearFilter, Mesh, MeshBasicMaterial, PlaneGeometry, RGFormat, Vector3,
} from 'three'

// One moving shadow projected onto the flat apron. A soft union of rig
// capsules avoids re-rendering the map shadow atlas as the patrol animates.
const N=80
const plane=new PlaneGeometry()
const { min,max,abs }=Math
const shapes=[
  // hips, shoulders, head, focus
  [0,1,.174],[1,2,.202],[2,3,.111],[3,3,.155],[4,5,.068],
]
for(const i of [6,13]) {
  shapes.push(
    [2,i,.115],[i,i+1,.098],[i+1,i+2,.072],
    [i+3,i+4,.116],[i+4,i+5,.086],[i+5,i+6,.074],
  )
}
const floor=[
  [0,1,.195],[1,2,.232],[2,3,.178],[3,3,.138],[4,5,.089],
  [6,7,.111],[7,8,.099],[9,10,.145],[10,11,.108],[11,12,.104],
  [13,14,.111],[14,15,.099],[16,17,.145],[17,18,.108],[18,19,.104],
]

export function createContactShadow(root) {
  const points=Array.from({length:20},()=>new Vector3())
  const x=new Float32Array(20), z=new Float32Array(20)
  // MeshBasicMaterial uses the green channel for its opacity map.
  const data=new Uint8Array(N*N*2)
  const alphaMap=new DataTexture(data,N,N,RGFormat)
  alphaMap.magFilter=alphaMap.minFilter=LinearFilter
  const material=new MeshBasicMaterial({
    color:0x0e1d36, transparent:true, alphaMap, depthWrite:false,
    polygonOffset:true, polygonOffsetFactor:-1, polygonOffsetUnits:-1,
  })
  const mesh=new Mesh(plane,material)
  mesh.name='ASTRA • projected contact'
  mesh.rotation.x=-Math.PI/2
  mesh.renderOrder=-1
  mesh.raycast=()=>{}
  root.add(mesh)

  let left=0,near=0,pixel=0
  function paint(ax,az,bx,bz,radius,blur,opacity) {
    const dx=bx-ax,dz=bz-az
    const inv=1/max(.00001,dx*dx+dz*dz)
    const ext=radius+blur
    const x0=max(0,Math.floor((min(ax,bx)-ext-left)/pixel))
    const x1=min(N,Math.ceil((max(ax,bx)+ext-left)/pixel))
    const z0=max(0,Math.floor((min(az,bz)-ext-near)/pixel))
    const z1=min(N,Math.ceil((max(az,bz)+ext-near)/pixel))
    const start=max(0,radius-blur)**2
    const span=1/(ext*ext-start)
    for(let i=z0;i<z1;i++) {
      const v=near+(i+.5)*pixel-az
      let ptr=((N-1-i)*N+x0)*2+1
      for(let j=x0;j<x1;j++,ptr+=2) {
        const u=left+(j+.5)*pixel-ax
        const t=max(0,min(1,(dx*u+dz*v)*inv))
        const d=(u-dx*t)**2+(v-dz*t)**2
        if(d>ext*ext) continue
        const f=max(0,(d-start)*span)
        const value=opacity*(1-f*f*(3-2*f))
        if(value>data[ptr]) data[ptr]=value
      }
    }
  }

  let spent=1, oldYaw=0, oldLight=0, oldHeight=0, frozen=false
  function update(dt,state) {
    const yaw=root.rotation.y
    // A jump moves the body, not the surface under it. When already standing
    // on low cover the support is instead level with the soles.
    const altitude=Math.max(0,root.position.y)
    const support=state.grounded===false?0:altitude
    const height=altitude-support
    mesh.position.y=.003-height
    const direct=max(0,min(1,1-(state.shade||0)))
    const rest=(state.death??-1)>1.52
    spent+=dt
    const stable=abs(oldYaw-yaw)<.018 && abs(oldLight-direct)<.04 && abs(oldHeight-height)<.03
    if(stable && (spent<(state.small?.08:.032) || (rest&&frozen))) return
    oldYaw=yaw
    oldHeight=height
    oldLight=direct
    spent=0
    frozen=rest
    const c=Math.cos(yaw),s=Math.sin(yaw)
    const sx=(.62*c-.55*s)/.56, sz=(.62*s+.55*c)/.56
    let x0=8,x1=-8,z0=8,z1=-8
    for(let i=0;i<points.length;i++) {
      const p=points[i]
      x[i]=p.x+(p.y+height)*sx
      z[i]=p.z+(p.y+height)*sz
      x0=min(x0,p.x,x[i]); x1=max(x1,p.x,x[i])
      z0=min(z0,p.z,z[i]); z1=max(z1,p.z,z[i])
    }
    const size=max(x1-x0,z1-z0)+.89
    mesh.scale.set(size,size,1)
    mesh.position.set((x0+x1)*.5,.003-height,(z0+z1)*.5)
    left=mesh.position.x-.5*size
    near=mesh.position.z-.5*size
    pixel=size/N
    data.fill(0)
    if(direct>.003) {
      for(const [i,j,r] of shapes) {
        const h=(points[i].y+points[j].y)*.5+height
        paint(x[i],z[i],x[j],z[j],r,.026+.038*h,122*direct/(1+.19*height))
      }
    }
    for(const [i,j,r] of floor) {
      const a=points[i],b=points[j],h=max(0,(a.y+b.y)*.5-r+height)
      if(h>.44) continue
      paint(a.x,a.z,b.x,b.z,r,.08+.4*h,174*Math.exp(-h*8))
    }
    alphaMap.needsUpdate=true
  }
  function dispose() {
    alphaMap.dispose()
    material.dispose()
  }
  return { points,update,dispose,mesh }
}
