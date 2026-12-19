import * as T from 'three'

export const sunDirection = new T.Vector3(-.62,.56,-.55).normalize()

export function addSun(scene, renderer, quality = 1) {
  const sun = new T.DirectionalLight(0xffdfb9, 3.45)
  sun.position.copy(sunDirection).multiplyScalar(72)
  sun.castShadow = true
  const s = sun.shadow
  const size = [1536,2048,3072,4096][quality]
  s.mapSize.set(size,size)
  Object.assign(s.camera,{left:-40,right:40,top:34,bottom:-28,near:8,far:145})
  s.camera.updateProjectionMatrix()
  s.normalBias = .027
  s.bias = -.00013
  s.radius = quality>1 ? 2.15 : 1.5
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  sun.shadow.autoUpdate = false
  sun.shadow.needsUpdate = true
  const hemi = new T.HemisphereLight(0xd7e8ff,0x93a5bd,1.42)
  scene.add(sun,hemi)
  scene.fog = new T.FogExp2(0xa7bdcb,.0089)
  scene.environmentIntensity = .47
  return sun
}

export function createSky(scene, textures) {
  const sky = new T.Mesh(new T.BoxGeometry(2,2,2), new T.ShaderMaterial({
    depthWrite:false,side:T.BackSide,
    uniforms:{
      storm:{value:0},front:{value:textures.north},rear:{value:textures.south},sun:{value:sunDirection},
    },
    vertexShader:/* glsl */`
      varying vec3 dir;
      void main(){
        dir=position;
        vec4 clip = projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        gl_Position=clip.xyww;
      }
    `,
    fragmentShader:/* glsl */`
      varying vec3 dir;
      uniform vec3 sun;
      uniform float storm;
      uniform sampler2D front,rear;
      void main(){
        if(storm>=.9999){
          gl_FragColor=vec4(.388,.508,.597,1.);
          return;
        }
        vec3 d=normalize(dir);
        float heading=atan(d.x,-d.z)/6.2831853;
        float alt=asin(clamp(d.y,-1.,1.));
        float a=heading+.015;
        float b=fract(a)-.5;
        float h=(alt-.108)/1.21;
        vec3 n=texture2D(front,vec2(.5+a*1.89,.444+h)).rgb;
        vec3 s=texture2D(rear,vec2(.5+b*1.89,.495+h)).rgb;
        vec3 m=mix(n,s,smoothstep(.246,.254,abs(fract(a+.5)-.5)));
        m=mix(m,vec3(.022,.085,.204),smoothstep(.52,1.04,alt));
        m=mix(m,vec3(.68,.78,.94),1.-smoothstep(-.45,-.03,alt));
        float ct=clamp(dot(d,sun),0.,1.);
        float sd=length(d-sun);
        float glare = .3*pow(ct,10.)+.42*pow(ct,88.)+3.2*pow(ct,680.)+13.*pow(ct,7600.);
        m = mix(m, vec3(.48,.64,.82), .173*(1.-smoothstep(.18,.59,alt)));
        m = mix(m,vec3(dot(m,vec3(.24,.62,.14))),.17*smoothstep(.04,.49,alt));
        // Sky is calibrated for the same linear/filmic pipe as the ground.
        m = (m*.99 + m*m*.68) * vec3(.98,1.,1.025);
        m += vec3(1.,.694,.382)*(glare+36.*(1.-smoothstep(.008,.0105,sd)));
        gl_FragColor=vec4(mix(m,vec3(.388,.508,.597),storm*.9999),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  }))
  sky.name='Kestrel • alpine skyline'
  sky.frustumCulled=false
  sky.renderOrder=510
  scene.add(sky)
  return sky
}

// Render a local probe once. Static surroundings, orange painted panels, sky and
// cold ground all show up in the specular reflections, also on the viewmodel.
export function bakeReflections(renderer,scene,point,quality) {
  if(!renderer.extensions.has('EXT_color_buffer_float')&&!renderer.extensions.has('EXT_color_buffer_half_float')) {
    return null
  }
  const size=quality>1?256:128
  const rt = new T.WebGLCubeRenderTarget(size,{type:T.HalfFloatType})
  const capture = new T.CubeCamera(.2,350,rt)
  capture.position.copy(point)
  capture.update(renderer,scene)
  const pmrem=new T.PMREMGenerator(renderer)
  const env=pmrem.fromCubemap(rt.texture)
  scene.environment=env.texture
  rt.dispose()
  pmrem.dispose()
  return env
}

export function snowField(scene,quality) {
  const base=[610,1400,2350,3000][quality], count=base+6200
  const g = new T.BufferGeometry(), data = new Float32Array(3*count)
  let n=1398
  for(let i=0;i<data.length;i++){n=Math.imul(n,16807)>>>0;data[i]=n/4294967296}
  g.setAttribute('position',new T.BufferAttribute(data,3))
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{wind:{value:0},storm:{value:0},t:{value:0},height:{value:720}},
    vertexShader: /* glsl */`
      uniform float t,height,wind,storm;
      varying float opacity;
      void main(){
        vec3 move = vec3(1.82+position.z*1.18,-.68-position.y*.63,.6);
        vec3 ext=vec3(38.,13.8,38.);
        vec3 p=position*ext+t*move;
        p.x+=wind*(.85+.28*position.y);
        p.x+=.72*sin(t*1.5+position.z*89.);
        p.z+=.5*cos(t*1.25+position.x*113.);
        vec3 rel=mod(p-cameraPosition,ext)-ext*.5;
        vec3 world=cameraPosition+rel;
        vec4 v = viewMatrix*vec4(world,1.);
        float f=length(rel);
        float s=.009+.017*fract(position.y*458.);
        opacity=(.23+.37*position.x)*smoothstep(.55,2.0,f)
               *(1.-smoothstep(13.,18.,f))*smoothstep(0.,.45,world.y);
        float gust=.5+.5*sin(p.z*1.31+position.y*2.+t*2.);
        opacity*=1.+storm*(.35+gust);
        gl_PointSize=clamp(s*height/max(1.,-v.z)*(1.+storm*2.6),1.1,5.+storm*12.);
        gl_Position=projectionMatrix*v;
      }
    `,
    fragmentShader:/* glsl */`
      varying float opacity;
      uniform float storm;
      void main() {
        vec2 off = gl_PointCoord-.5;
        off.y-=off.x*.35;off.y*=1.+storm*2.1;
        float alpha=(1.-smoothstep(.08,.51,length(off*vec2(.9,1.3))))*opacity;
        gl_FragColor=vec4(.85,.93,1.,alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
  const points=new T.Points(g,mat)
  points.frustumCulled=false
  scene.add(points)
  let last=0
  return (time,height,storm=0)=>{
    const u=mat.uniforms
    if(time<last)u.wind.value=0
    u.wind.value+=Math.max(0,time-last)*storm*(10+2*Math.sin(time*2))
    u.t.value=last=time;u.height.value=height;u.storm.value=storm
    g.setDrawRange(0,base+Math.round(storm*(count-base)))
  }
}
