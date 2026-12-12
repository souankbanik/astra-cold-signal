import {
  AdditiveBlending, BufferGeometry, Color, Float32BufferAttribute, Mesh,
  NormalBlending, ShaderMaterial
} from 'three'

// Camera-facing quads instead of points so large vapour puffs keep their
// world-space diameter even on devices with a low gl_PointSize limit.
function billboards(parent, entries, uniforms, steam) {
  const geo = new BufferGeometry()
  const pos=[], uvs=[], params=[], colors=[], indices=[]
  for (const {p, color, size, alpha, pulse, phase=0} of entries) {
    const i=pos.length/3
    const c = new Color(color)
    for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]) {
      pos.push(p.x,p.y,p.z)
      uvs.push(u,v)
      params.push(size,alpha,pulse?1:0,phase)
      colors.push(c.r,c.g,c.b)
    }
    indices.push(i,i+1,i+2,i,i+2,i+3)
  }
  geo.setIndex(indices)
  geo.setAttribute('position', new Float32BufferAttribute(pos,3))
  geo.setAttribute('uv', new Float32BufferAttribute(uvs,2))
  geo.setAttribute('params', new Float32BufferAttribute(params,4))
  geo.setAttribute('tint', new Float32BufferAttribute(colors,3))
  const material=new ShaderMaterial({
    uniforms, transparent:true, depthWrite:false,
    blending: steam?NormalBlending:AdditiveBlending,
    defines: steam ? { VAPOUR:1 } : {},
    vertexShader: `
      uniform float time, pulse;
      attribute vec4 params;
      attribute vec3 tint;
      varying vec4 shade;
      varying vec2 point;
      varying float age;
      void main(){
        vec3 p = position;
        float scale=params.x, alpha=params.y;
        point = uv;
        age=0.;
        #ifdef VAPOUR
          float seed=params.w;
          age=fract(seed+time*.226);
          p.y+= age*(3.4+scale*.73);
          p.x+= age*age*7.55 + age*.55*sin(13.*seed+time*1.75);
          p.z+= age*1.4 + age*.51*cos(14.*seed);
          scale *= .40 + pow(age,.8)*3.4;
          alpha *= smoothstep(0.,.11,age)*(1.-smoothstep(.13,.98,age));
        #else
          alpha *= mix(1., pulse, params.z);
        #endif
        vec4 eye = viewMatrix*vec4(p,1.);
        eye.xy += uv * scale * .5;
        #ifndef VAPOUR
          eye.z += .046;
        #endif
        shade=vec4(tint,alpha*smoothstep(.19,.72,-eye.z));
        gl_Position=projectionMatrix*eye;
      }
    `,
    fragmentShader: `
      uniform float time;
      uniform sampler2D grain;
      varying vec4 shade;
      varying vec2 point;
      varying float age;
      void main(){
        float r=dot(point,point);
        if (r>1.) discard;
        #ifdef VAPOUR
          float a=.45*time+age*2.3;
          vec2 q=mat2(cos(a),-sin(a),sin(a),cos(a))*point;
          vec2 u=q*.32+vec2(age,.85*time*.071);
          float cloud = texture2D(grain,u).r;
          float fleck = texture2D(grain,u*.43+vec2(-time*.039,.37)).r;
          float fade = smoothstep(.0,.73,(1.-r)*(1.-r)*(cloud+fleck-.82));
          gl_FragColor=vec4(shade.rgb*(.7+.32*cloud),shade.a*fade);
        #else
          float fade=.53*exp(-r*5.) + .47*exp(-r*28.);
          gl_FragColor=vec4(shade.rgb,shade.a*fade);
        #endif
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  })
  const mesh = new Mesh(geo,material)
  mesh.frustumCulled=false
  mesh.renderOrder=steam?3:4
  mesh.name=steam?'Kestrel / cooling vent vapour':'Kestrel / spill lights'
  parent.add(mesh)
}

export function atmosphere(group, shop) {
  const uniforms = {
    time:{value:0}, pulse:{value:1}, grain:{value:shop.materials.alloy.map}
  }
  const clouds=[]
  for (const {p,size} of shop.vents) {
    for (let i=0;i<16;i++) {
      clouds.push({
        p, size, alpha:.242, pulse:false, phase:i/16+shop.random()*.035,
        color:i%3===0?0xffefe1:0xe3edf5
      })
    }
  }
  billboards(group,clouds,uniforms,true)
  billboards(group,shop.lights,uniforms,false)
  const material = shop.materials.beacon
  return function update(dt,time) {
    const t = Number.isFinite(time) ? time : uniforms.time.value+dt
    const blink = .09+.91*Math.pow(.5+.5*Math.cos(t*3.32),9)
    uniforms.time.value=t
    uniforms.pulse.value=blink
    material.color.setScalar(.055+.945*blink)
  }
}
