import * as T from 'three'

// Collimate in screen space so the aiming mark still follows the gameplay
// ray while the housing moves. The presentation camera never zooms the world.
export function optics(parts) {
  const uniforms={ads:{value:0},aspect:{value:1},scope:{value:0},light:{value:0}}
  const material=new T.ShaderMaterial({
    uniforms, transparent:true, depthWrite:false,
    vertexShader:`
      varying vec2 local;
      varying vec4 clip;
      void main(){
        local=uv*2.-1.;
        clip=projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_Position=clip;
      }`,
    fragmentShader:`
      varying vec2 local;
      varying vec4 clip;
      uniform float ads,aspect,scope,light;
      float stroke(float d,float width){
        float aa=max(.0004,.66*fwidth(d));
        return 1.-smoothstep(width-aa,width+aa,abs(d));
      }
      void main(){
        vec2 ray=clip.xy/clip.w*vec2(aspect,1.);
        vec2 a=abs(ray);
        float dist=length(ray);
        float tilt=local.y-.46*local.x;
        float radius=mix(max(abs(local.x),abs(local.y)),length(local),scope);
        float rim=smoothstep(.55,1.04,radius);
        float flare=exp(-pow(abs(tilt-.74)*10.,2.));
        vec3 tint=mix(vec3(.018,.11,.18),vec3(.56,.194,.071),smoothstep(.08,1.08,tilt));
        float alpha=(.13+.42*rim+.14*flare)*(1.-.71*ads);
        tint+=flare*.14+vec3(.28,.78,1.)*light;
        float enabled=smoothstep(.55,.91,ads);
        float axis=min(a.x,a.y);
        float crossbar=stroke(axis,.0019)*smoothstep(.026,.034,dist);
        float thick=stroke(axis,.0049)*smoothstep(.181,.193,dist);
        float tick=abs(fract(max(a.x,a.y)*25.+.5)-.5)/25.;
        float hashes=stroke(tick,.00187)*step(axis,.011)*step(.034,dist);
        float grid=max(max(crossbar,thick),hashes)*scope;
        float pin=stroke(dist,.0048);
        float crown=stroke(dist-.045,.0025)*smoothstep(.005,.013,axis);
        float bracket=stroke(a.y-.009-abs(a.x-.053)*.31,.0025)*step(.021,a.x)*step(a.x,.068);
        float mark=max(pin,mix(max(bracket,crown),stroke(dist-.019,.0018)*.88,scope));
        float ink=max(grid,max(stroke(dist,.0087),stroke(dist-.045,.005)*(1.-scope)));
        tint=mix(tint,vec3(.001,.006,.008),ink*enabled);
        alpha=max(alpha,.85*enabled*ink);
        tint=mix(tint,mix(vec3(.03,2.8,1.82),vec3(2.8,.064,.003),scope),mark*enabled);
        gl_FragColor=vec4(tint,max(alpha,mark*enabled));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  const pane=new T.Mesh(new T.PlaneGeometry(7.32,5.55),material)
  const scope=new T.Mesh(new T.CircleGeometry(4.91,48),material)
  pane.position.set(0,6.8,.6)
  scope.position.set(0,6.8,7.52)
  // The world pass has already drawn the magnified image. Seal the exit
  // pupil in depth only, so the inside of the tube cannot obscure that image.
  const pupil=new T.Mesh(scope.geometry,new T.MeshBasicMaterial({colorWrite:false,depthWrite:true}))
  pupil.position.set(0,6.8,7.435)
  pupil.renderOrder=-200
  parts.rail.add(pupil)
  scope.renderOrder=pane.renderOrder=4
  parts.vex.add(pane)
  parts.rail.add(scope)
  return (id,aspect,ads,pulse)=>{
    pupil.visible=id===2&&ads>.42
    pupil.scale.setScalar(.972*T.MathUtils.smoothstep(ads,.39,.96))
    uniforms.aspect.value=aspect
    uniforms.ads.value=ads
    uniforms.light.value=pulse
    uniforms.scope.value=+(id===2)
  }
}