import {
  BufferGeometry, BufferAttribute, Mesh, ShaderMaterial, Vector3,
  DoubleSide, DynamicDrawUsage
} from 'three'
import { sight } from '../game/collision.js'
import { sunDirection } from '../world/sky.js'

const lo=new Vector3(),hi=new Vector3(),sky=new Vector3()
const castX=-sunDirection.x/sunDirection.y,castZ=-sunDirection.z/sunDirection.y

// The outpost has baked shadows. A dynamic quad per prop projects two lobes,
// a soft contact stain and the moving silhouette of the tapered body.
export function shadowBatch(group,world,bodies) {
  const geo=new BufferGeometry()
  const attr=(name,n)=>{
    const a=new BufferAttribute(new Float32Array(n*4*bodies.length),n)
    a.setUsage(DynamicDrawUsage)
    geo.setAttribute(name,a)
    return a
  }
  const p=attr('position',3),stain=attr('ends',4),levels=attr('levels',4)
  const index=[]
  for(let i=0;i<bodies.length;i++){
    const j=i*4
    index.push(j,j+1,j+2,j,j+2,j+3)
  }
  geo.setIndex(index)
  const mat=new ShaderMaterial({
    transparent:true,depthWrite:false,side:DoubleSide,polygonOffset:true,polygonOffsetUnits:-1,polygonOffsetFactor:-1,
    vertexShader:`
      attribute vec4 ends, levels;
      varying vec4 lobes,params;
      varying vec2 pos;
      void main(){
        pos=position.xz;
        lobes=ends;
        params=levels;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec4 lobes,params;
      varying vec2 pos;
      float shade(vec2 a,vec2 b,float nearR,float farR,float ramp,float bias,float spread) {
        vec2 line=b-a;
        float t=clamp(dot(pos-a,line)/max(.000003,dot(line,line)),0.,1.);
        float radius=mix(nearR,farR,t);
        float distance=length(pos-a-t*line);
        return (1.-smoothstep(max(0.,radius-ramp),radius+spread,distance))*mix(bias,1.,t);
      }
      void main(){
        vec2 ray=vec2(${castX.toFixed(6)},${castZ.toFixed(6)});
        vec2 floorA=lobes.xy;
        vec2 floorB=lobes.zw;
        float radius=params.z;
        float endRadius=radius>.15?.031:.139;
        float blur=.021+.046*min(1.,params.x);
        float direct=shade(floorA+ray*params.x,floorB+ray*params.y,radius,endRadius,blur,1.,blur+.025);
        float ao=shade(floorA,floorB,radius*1.34,endRadius*1.37,.27,1.,.19);
        float dist=clamp(dot(pos-floorA,floorB-floorA)/max(.0001,dot(floorB-floorA,floorB-floorA)),0.,1.);
        ao*=exp(-6.*mix(params.x,params.y,dist));
        float alpha=.45*direct*params.w+.57*ao;
        gl_FragColor=vec4(.011,.026,.061,min(.77,alpha));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  const mesh=new Mesh(geo,mat)
  mesh.frustumCulled=false
  mesh.renderOrder=-1
  mesh.name='Kestrel / contact silhouettes'
  group.add(mesh)

  return (body,index)=>{
    const cone=body.kind==='cone'
    lo.set(0,cone?-.145:-.101,0).applyQuaternion(body.q).add(body.p)
    hi.set(0,cone?.497:.101,0).applyQuaternion(body.q).add(body.p)
    const minX=Math.min(lo.x,hi.x,lo.x+lo.y*castX,hi.x+hi.y*castX)-.51
    const minZ=Math.min(lo.z,hi.z,lo.z+lo.y*castZ,hi.z+hi.y*castZ)-.51
    const maxX=Math.max(lo.x,hi.x,lo.x+lo.y*castX,hi.x+hi.y*castX)+.51
    const maxZ=Math.max(lo.z,hi.z,lo.z+lo.y*castZ,hi.z+hi.y*castZ)+.51
    sky.copy(body.p).addScaledVector(sunDirection,34)
    const light=Number(sight(world,body.p,sky))
    for(let j=0;j<4;j++){
      const k=index*4+j
      p.setXYZ(k,j===1||j===2?maxX:minX,.006,j>1?maxZ:minZ)
      stain.setXYZW(k,lo.x,lo.z,hi.x,hi.z)
      levels.setXYZW(k,lo.y,hi.y,cone?.203:.138,light)
    }
    p.needsUpdate=stain.needsUpdate=levels.needsUpdate=true
  }
}
