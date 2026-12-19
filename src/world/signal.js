import * as T from 'three'
import {objective,RADIUS,stormStrength} from '../game/signal.js'
import {clamp} from '../game/math.js'

// Use the actual animated suit for the visor pass. Reuse the geometry and
// skeleton, so a scan tracks crouching, recoil and occluded limbs exactly.
export function thermalLayer(actor){
  const mat=new T.ShaderMaterial({
    depthTest:false,depthWrite:false,transparent:true,
    uniforms:{power:{value:0}},
    vertexShader:`
      #include <common>
      #include <skinning_pars_vertex>
      varying float rim;
      varying float altitude;
      void main(){
        #include <beginnormal_vertex>
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        #include <begin_vertex>
        #include <skinning_vertex>
        vec4 view=modelViewMatrix*vec4(transformed,1.);
        rim=1.-abs(dot(normalize(normalMatrix*objectNormal),normalize(-view.xyz)));
        altitude=transformed.y;
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader:`
      varying float rim,altitude;
      uniform float power;
      void main(){
        float hot=smoothstep(.24,.98,rim)+.26*smoothstep(.9,1.75,altitude);
        float stripe=.85+.15*sin(gl_FragCoord.y*1.57);
        gl_FragColor=vec4(vec3(1.7,.11,.006)+hot*vec3(1.6,.62,.035),power*stripe*(.59+.3*hot));
      }`
  })
  const mesh=new T.SkinnedMesh(actor.mesh.geometry,mat)
  mesh.bind(actor.mesh.skeleton,actor.mesh.bindMatrix)
  mesh.boundingSphere=actor.mesh.boundingSphere
  mesh.visible=false
  mesh.renderOrder=700
  actor.root.add(mesh)
  return mesh
}

function field(geometry,fragment){
  return new T.Mesh(geometry,new T.ShaderMaterial({
    uniforms:{time:{value:0},fade:{value:0}},transparent:true,depthWrite:false,
    side:T.DoubleSide,forceSinglePass:true,blending:T.AdditiveBlending,
    vertexShader:`varying vec2 vUv;
      void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 vUv;uniform float time,fade;
      void main(){${fragment}}`
  }))
}

export class SignalField{
  constructor(scene,sky){
    this.scene=scene
    this.sky=sky
    this.beacon=new T.Group()
    const beam=field(new T.CylinderGeometry(.38,.25,15,24,1,true),`
      float bands=.55+.45*cos(vUv.x*75.4);
      float ping=pow(1.-fract(vUv.y-time*.58),9.);
      gl_FragColor=vec4(.05,1.3,1.85,(.22+.35*bands+ping)*pow(1.-vUv.y,1.6));`)
    beam.position.y=7.5
    const circle=field(new T.CylinderGeometry(RADIUS,RADIUS,.64,80,1,true),`
      float marks=step(.81,fract(vUv.x*56.))*step(vUv.y,.35);
      float alpha=pow(1.-vUv.y,4.)*(.42+.2*sin(time*4.))+.65*marks;
      gl_FragColor=vec4(.03,1.3,1.7,alpha);`)
    circle.position.y=.32
    const base=new T.Mesh(new T.RingGeometry(RADIUS-.09,RADIUS,80),new T.MeshBasicMaterial({
      color:0x54faff,transparent:true,opacity:.92,depthWrite:false,fog:false,side:T.DoubleSide
    }))
    base.rotation.x=-Math.PI/2;base.position.y=.048
    this.beacon.add(beam,circle,base)
    this.beacon.visible=false
    // A world-space cylinder intersects walls as well as the ground.
    this.wave=field(new T.CylinderGeometry(1,1,8,96,1,true),`
      float lines=pow(max(0.,cos(vUv.y*220.)),12.);
      gl_FragColor=vec4(.035,1.17,1.75,fade*(.19+lines*.26)*(1.-smoothstep(.14,.5,abs(vUv.y-.5))));`)
    this.wave.visible=false
    scene.add(this.beacon,this.wave)
  }
  update(sim){
    const t=sim.time, storm=stormStrength(sim)
    this.scene.fog.density=.0089+storm*.091
    this.sky.material.uniforms.storm.value=storm
    const site=objective(sim)
    this.beacon.visible=!!site
    if(site){
      this.beacon.position.set(site.x,0,site.z)
      for(const mesh of this.beacon.children)if(mesh.material.uniforms)mesh.material.uniforms.time.value=t
    }
    for(const e of sim.events)if(e.type==='pulse')this.wave.position.copy(e.point)
    const age=t-sim.pulseTime
    this.wave.visible=age>=0&&age<1.55
    if(this.wave.visible){
      this.wave.scale.set(1+age*46,1,1+age*46)
      this.wave.material.uniforms.fade.value=clamp((1.55-age)*2)
    }
    return storm
  }
}
