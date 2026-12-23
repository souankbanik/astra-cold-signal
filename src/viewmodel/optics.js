import * as T from 'three'
import {reflexOutline,vexEye} from './vex.js'

export function reflexGlass(material){
  const {width,height,radius,depth}=vexEye
  const outline=reflexOutline(width,radius).map(([x,y])=>new T.Vector2(x,y))
  const geometry=new T.ShapeGeometry(new T.Shape(outline))
  const uv=geometry.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setXY(i,.5+.5*uv.getX(i)/width,.5+.5*uv.getY(i)/radius)
  const pane=new T.Mesh(geometry,material)
  pane.name='VEX / lens'
  pane.position.set(0,height,depth)
  return pane
}

// Collimate in screen space so the aiming mark still follows the gameplay
// ray while the housing moves. The presentation camera never zooms the world.
export const frostlineEye={height:8.957,depth:10.98,radius:3.116}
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
        alpha*=1.-.45*scope*ads;
        tint+=flare*.14+vec3(.28,.78,1.)*light;
        float enabled=smoothstep(.55,.91,ads);
        float pixel=max(fwidth(ray.x),fwidth(ray.y));
        float axis=min(a.x,a.y);
        float hair=max(.00135,pixel*.46);
        float crossbar=stroke(axis,hair)*smoothstep(.018,.024,dist);
        float post=stroke(axis,max(.0051,pixel*.94))*smoothstep(.174,.195,dist);
        float tick=max(a.x,a.y)/.042;
        float major=1.-mod(floor(tick+.5),2.);
        float hashes=stroke((fract(tick+.5)-.5)*.042,hair)*step(axis,.009+.007*major)*step(.031,dist);
        float grid=max(max(crossbar,post),hashes)*scope;
        // Preserve a crisp aiming point even below 500p. The open centre
        // keeps the target visible behind the short windage marks.
        float dotRadius=mix(max(.0051,.93*pixel),max(.00355,.84*pixel),scope);
        float pin=stroke(dist,dotRadius);
        // Fine illuminated point with short horizontal witnesses. The gap
        // leaves the target visible even at a low internal resolution.
        float wings=smoothstep(.023,.026,a.x)*(1.-smoothstep(.044,.048,a.x))*(1.-scope);
        float mark=max(pin,wings*stroke(a.y,.0024));
        float ink=max(grid,max(stroke(dist,max(mix(.0087,.0067,scope),dotRadius+.87*pixel)),wings*stroke(a.y,.0049)));
        tint=mix(tint,vec3(.001,.006,.008),ink*enabled);
        alpha=max(alpha,.85*enabled*ink);
        tint=mix(tint,mix(vec3(4.3,.15,.016),vec3(2.8,.064,.003),scope),mark*enabled);
        gl_FragColor=vec4(tint,max(alpha,mark*enabled));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  const pane=reflexGlass(material)
  const scope=new T.Mesh(new T.CircleGeometry(frostlineEye.radius,48),material)
  scope.position.set(0,frostlineEye.height,frostlineEye.depth)
  // The world pass has already drawn the magnified image. Seal the exit
  // pupil in depth only, so the inside of the tube cannot obscure that image.
  const pupil=new T.Mesh(scope.geometry,new T.MeshBasicMaterial({colorWrite:false,depthWrite:true}))
  pupil.position.set(0,frostlineEye.height,frostlineEye.depth-.06)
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
