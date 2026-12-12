import {
  AdditiveBlending, BufferGeometry, Float32BufferAttribute, Color, Mesh,
  ShaderMaterial, NormalBlending, DoubleSide, CylinderGeometry, PlaneGeometry,
  InstancedMesh, Matrix4, RingGeometry
} from 'three'

function puff(parent,lights,uniforms,steam) {
  const geo=new BufferGeometry()
  const coords=[],colors=[],size=[],uv=[],idx=[]
  for(const {p,c,size:d,alpha,blink=0,phase=0} of lights){
    const n=coords.length/3,tint=new Color(c)
    for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]) {
      coords.push(p.x,p.y,p.z)
      colors.push(tint.r,tint.g,tint.b,alpha)
      size.push(d,blink,phase)
      uv.push(u,v)
    }
    idx.push(n,n+1,n+2,n,n+2,n+3)
  }
  geo.setAttribute('position',new Float32BufferAttribute(coords,3))
  geo.setAttribute('tint',new Float32BufferAttribute(colors,4))
  geo.setAttribute('effect',new Float32BufferAttribute(size,3))
  geo.setAttribute('uv',new Float32BufferAttribute(uv,2))
  geo.setIndex(idx)
  const material=new ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,blending:steam?NormalBlending:AdditiveBlending,
    defines:steam?{DOWNWASH:1}:{},
    vertexShader:/* glsl */`
      uniform float clock,drift,force,flicker,lift;
      attribute vec3 effect;
      attribute vec4 tint;
      varying vec2 point;
      varying vec4 shade;
      varying float age;
      void main(){
        point=uv;
        vec3 p=position;
        float alpha=tint.w;
        float size=effect.x;
        float seed=effect.z;
        age=0.;
        #ifdef DOWNWASH
          age=fract(clock*.61+seed);
          float spread=age*age;
          if(effect.y>1.5){
            age=fract(clock*(.74+seed*.49)+seed*32.871);
            float angle=seed*23.5+age*.274;
            float radius=1.6+age*4.81;
            p=vec3(sin(angle)*radius,-lift+.212+age*age*(.26+1.27*seed),cos(angle)*radius);
            alpha*=force;
          }else if(effect.y<.5){
            float ring=seed*37.+age*1.12;
            p.x+=cos(ring)*(.21+age*1.35);
            p.y-=age*5.65+age*age*.8;
            p.z+=sin(ring)*(.42+age*1.21)-age*drift;
            size*=.55+age*1.22;
            alpha*=.93-.1*force;
          }else{
            float angle=seed*54.+age*1.2;
            float radius=1.72+age*4.14;
            p=vec3(sin(angle)*radius,-lift+.287+spread*1.07,cos(angle)*radius);
            size*=.71+age*1.22;
            alpha*=force;
          }
          alpha*=smoothstep(0.,.18,age)*(1.-smoothstep(.27,1.,age));
        #else
          alpha*=mix(1.,flicker,effect.y);
        #endif
        vec4 v=modelViewMatrix*vec4(p,1.);
        vec2 corner=point;
        #ifdef DOWNWASH
          if(effect.y>1.5){
            float spin=seed*23.5+age*.274;
            vec3 move=mat3(modelViewMatrix)*vec3(sin(spin),age*.4,cos(spin));
            vec2 tangent=move.xy/max(length(move.xy),.002);
            corner=tangent*point.x+vec2(-tangent.y,tangent.x)*point.y*.13;
          }
        #endif
        v.xy+=corner*size*.5;
        v.z+=.035;
        float fade=smoothstep(.24,1.52,-v.z)*(1.-smoothstep(61.,136.,-v.z));
        shade=vec4(tint.rgb,alpha*fade);
        gl_Position=projectionMatrix*v;
      }
    `,
    fragmentShader:/* glsl */`
      varying vec2 point;
      varying vec4 shade;
      varying float age;
      uniform float clock;
      uniform sampler2D grain;
      void main(){
        float r=dot(point,point);
        if(r>1.)discard;
        #ifdef DOWNWASH
          float phase=clock*.36+age*1.7;
          vec2 q=mat2(cos(phase),sin(phase),-sin(phase),cos(phase))*point;
          vec2 tex=q*.29+vec2(age*.18,clock*.11);
          float fine=texture2D(grain,tex).r;
          float macro=texture2D(grain,tex*.43).r;
          float vapour=smoothstep(.0,.86,(1.-r)*(1.-r)*(fine+macro-.87));
          gl_FragColor=vec4(shade.rgb*(.71+.28*fine),shade.a*vapour);
        #else
          float glow=.42*exp(-6.3*r)+.58*exp(-48.*r)+.36*exp(-12.*abs(point.x)-78.*abs(point.y));
          gl_FragColor=vec4(shade.rgb,shade.a*glow);
        #endif
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  })
  const mesh=new Mesh(geo,material)
  mesh.name=steam?'Mistral / ice crystal downwash':'Mistral / beacons'
  mesh.renderOrder=steam?6:8
  mesh.frustumCulled=false
  parent.add(mesh)
  return mesh
}

export function dynamics(root,lights,grain) {
  const uniforms={
    clock:{value:0},drift:{value:0},force:{value:0},lift:{value:13},
    flicker:{value:0},grain:{value:grain}
  }
  puff(root,lights,uniforms,false)
  const clouds=[]
  for(const side of [-1,1])for(let i=0;i<14;i++){
    const phase=(i+.42+.43*side)/14
    clouds.push({p:{x:3.07*side,y:.074,z:-.17},c:0xe1f2ff,size:1.92,
      alpha:.119,phase})
  }
  for(let i=0;i<28;i++){
    clouds.push({p:{x:0,y:0,z:0},c:0xdceaf7,size:2.73,alpha:.245,
      blink:1,phase:i/28})
  }
  for(let i=0;i<89;i++){
    clouds.push({p:{x:0,y:0,z:0},c:0xfffceb,size:.113+.118*((i*.627)%1),alpha:.77,
      blink:2,phase:i/89})
  }
  puff(root,clouds,uniforms,true)
  // Rotor blades are real moving surfaces. A second translucent layer averages
  // the blade tips over the exposure, reducing strobing on a slow display.
  const sweep=new InstancedMesh(new RingGeometry(.213,1.056,40),
    new ShaderMaterial({
      uniforms,transparent:true,depthWrite:false,side:DoubleSide,
      vertexShader:/* glsl */`
        varying vec2 disk;
        void main(){
          disk=position.xy;
          gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
        }
      `,
      fragmentShader:/* glsl */`
        varying vec2 disk;
        uniform float clock;
        void main(){
          float r=length(disk);
          float a=atan(disk.x,disk.y);
          float tip=smoothstep(.962,1.,r);
          float rotation=sin(9.*a+r*2.6+clock*108.);
          float thin=cos(r*28.+4.5)*.027;
          vec3 blade=mix(vec3(.024,.033,.043),vec3(.37,.214,.072),tip);
          gl_FragColor=vec4(blade,.499+rotation*.112+thin);
        }
      `
    }),2)
  sweep.material.forceSinglePass=true
  const mx=new Matrix4().makeRotationX(-Math.PI/2)
  sweep.setMatrixAt(0,mx.setPosition(-3.064,.38,-.194))
  sweep.setMatrixAt(1,mx.setPosition(3.064,.38,-.194))
  sweep.name='Mistral / shutter blur'
  sweep.renderOrder=2
  root.add(sweep)
  // A faint mist cone is anchored at the belly rather than a dynamic spotlight.
  // The projected footprint stays independent of the ship's roll at ground level.
  const cone=new Mesh(new CylinderGeometry(.14,2.39,1,28,1,true),
    new ShaderMaterial({
      transparent:true,blending:AdditiveBlending,side:DoubleSide,depthWrite:false,uniforms,
      vertexShader:/* glsl */`
        varying vec2 coords;
        varying vec3 sight,n;
        void main(){
          vec4 vp=modelViewMatrix*vec4(position,1.);
          coords=uv;sight=vp.xyz;
          n=normalMatrix*normal;
          gl_Position=projectionMatrix*vp;
        }
      `,
      fragmentShader:/* glsl */`
        varying vec2 coords;
        varying vec3 sight,n;
        uniform sampler2D grain;
        uniform float clock,force;
        void main(){
          float g=texture2D(grain,vec2(coords.x*4.,coords.y*3.+clock*.19)).r;
          float edge=clamp(abs(dot(normalize(sight),normalize(n))),0.,1.);
          float section=smoothstep(.0,.86,edge);
          float a=mix(.015,.086,pow(coords.y,2.))*(.37+g*.85)*force*section;
          a*=smoothstep(.1,1.7,length(sight));
          gl_FragColor=vec4(.56,.96,.89,a);
        }
      `
    }))
  cone.name='Mistral / illuminated haze'
  cone.renderOrder=5
  cone.material.forceSinglePass=true
  const pool=new Mesh(new PlaneGeometry(5.33,5.33),
    new ShaderMaterial({
      transparent:true,blending:AdditiveBlending,depthWrite:false,uniforms,
      vertexShader:/* glsl */`
        varying vec2 coord;
        void main(){coord=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
      `,
      fragmentShader:/* glsl */`
        varying vec2 coord;
        uniform float force;
        void main(){
          float intensity=1.-smoothstep(.015,1.,length(coord));
          gl_FragColor=vec4(.32,.93,.86,.44*intensity*force);
        }
      `
    }))
  pool.name='Mistral / retrieval beam'
  pool.rotation.x=-Math.PI/2
  pool.renderOrder=7
  root.add(cone,pool)
  const shadow=new Mesh(new PlaneGeometry(12.8,12.8),new ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{strength:{value:0}},
    vertexShader:/* glsl */`
      varying vec2 p;
      void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
    fragmentShader:/* glsl */`
      varying vec2 p;
      uniform float strength;
      void main(){
        float body=length(vec2(p.x/1.31,p.y/4.37));
        float motor=length(vec2(abs(p.x)-2.94,p.y+.17))/1.65;
        float shade=max(1.-smoothstep(.29,1.35,body),1.-smoothstep(.22,1.61,motor));
        gl_FragColor=vec4(.022,.042,.071,strength*shade);
      }
    `
  }))
  shadow.name='Mistral / moving umbra'
  root.add(shadow)
  return function update(time,insertion,speed,fluence){
    const h=root.position.y
    uniforms.clock.value=time
    uniforms.drift.value=speed
    uniforms.force.value=fluence
    uniforms.lift.value=h
    uniforms.flicker.value=.027+.98*Math.pow(.5+.5*Math.cos(time*7.83),11)
    shadow.visible=insertion&&time<3.39
    if(shadow.visible){
      shadow.material.uniforms.strength.value=.42*Math.min(1,3.39-time)
      shadow.quaternion.copy(root.quaternion).invert()
      shadow.position.set(h*1.107,-h+.016,h*.982).applyQuaternion(shadow.quaternion)
      shadow.rotateY(root.rotation.y)
      shadow.rotateX(-Math.PI/2)
    }
    pool.visible=cone.visible=!insertion&&fluence>.001
    if(cone.visible) {
      cone.quaternion.copy(root.quaternion).invert()
      cone.scale.set(1,h-1.322,1)
      cone.position.set(0,-(h+1.322)*.5,0).applyQuaternion(cone.quaternion)
      pool.position.set(0,-h+.024,0).applyQuaternion(cone.quaternion)
      pool.quaternion.copy(cone.quaternion)
      pool.rotateX(-Math.PI/2)
    }
  }
}
