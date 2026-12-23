import * as T from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'

const vertexShader = /* glsl */`
varying vec2 vUv;
void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}
`

// Depth-aware contact occlusion, sampled in view space before the close-up
// model pass. Normals come from the shorter adjacent depth derivatives to avoid
// a black halo around foreground objects.
const ambient = /* glsl */`
varying vec2 vUv;
uniform sampler2D color, depth;
uniform vec2 px,frustum,planes;
uniform sampler2D weather,relief;
uniform mat4 camToWorld;
vec3 samplePoint(vec2 uv) {
  float z=texture2D(depth,uv).r;
  float d=planes.x*planes.y/(planes.y-z*(planes.y-planes.x));
  return vec3((uv*2.-1.)*d*frustum,-d);
}
vec3 shorter(vec3 a,vec3 b){return dot(a,a)<dot(b,b)?a:b;}
// Reproject a shallow reflected ray through visible geometry. A failed ray
// leaves the prefiltered probe contribution intact (no black screen edges).
vec3 melt(vec3 base, vec3 point, vec3 ground) {
  vec2 u=ground.xz*vec2(1.,-1.);
  vec2 coat=texture2D(weather,.5+u/64.).rg;
  vec4 local=texture2D(relief,u*.239);
  float wet=smoothstep(.48,.87,coat.g + .72*(local.a-.78))*(1.-smoothstep(.13,.57,coat.r));
  if(wet<.08)return base;
  vec2 ripple=(local.xy-.5)*.167;
  vec3 vNormal=transpose(mat3(camToWorld))*normalize(vec3(ripple.x,1.,-ripple.y));
  vec3 view=normalize(point);
  vec3 delta=reflect(view,vNormal);
  float fresnel=1.-clamp(-dot(view,vNormal),.0,1.);
  float prior=.09;
  for(int j=0;j<14;j++){
    float index=float(j);
    float stepT=.31+index*(.168+index*.087);
    vec3 probe=point+delta*stepT;
    if(probe.z>=-.15)break;
    vec2 uv=.5-probe.xy/(2.*probe.z*frustum);
    if(any(greaterThan(abs(uv-.5),vec2(.49))))break;
    vec3 hit=samplePoint(uv);
    float behind=hit.z-probe.z;
    if(behind>=0. && behind<2.85 && hit.z<point.z+.075){
      float stepMin=prior;
      for(int k=0;k<3;k++){
        float middle=(stepT+stepMin)*.5;
        probe=point+delta*middle;
        uv=.5-probe.xy/(2.*probe.z*frustum);
        if(samplePoint(uv).z>probe.z)stepT=middle;
        else stepMin=middle;
      }
      float w=wet*(.17+.385*fresnel*fresnel)*(1.-smoothstep(.33,.49,max(abs(uv.x-.5),abs(uv.y-.5))));
      vec2 off=px*vec2(1.26,2.11);
      vec3 ref=texture2D(color,uv).rgb*.5+(texture2D(color,uv+off).rgb+texture2D(color,uv-off).rgb)*.25;
      return mix(base,base*.43+min(ref,vec3(1.6))*vec3(.39,.41,.43),w);
    }
    prior=stepT;
  }
  return base;
}
void main(){
  vec3 c=texture2D(color,vUv).rgb;
  vec3 p=samplePoint(vUv);
  if(p.z > -68.){
    vec3 u=shorter(samplePoint(vUv+vec2(px.x,0.))-p,p-samplePoint(vUv-vec2(px.x,0.)));
    vec3 v=shorter(samplePoint(vUv+vec2(0.,px.y))-p,p-samplePoint(vUv-vec2(0.,px.y)));
    vec3 normal=normalize(cross(u,v));
    float rad=clamp(.55/(-p.z*frustum.y),4.*px.y,.097);
    float spin=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.28;
    vec2 dir=vec2(cos(spin),sin(spin));
    float occ=0.;
    for(int i=0;i<10;i++){
      float s=(float(i)+.8)/10.;
      vec2 offset=(1.25*px+vec2(frustum.y/frustum.x,1.)*rad*s*s)*dir;
      vec3 diff=samplePoint(vUv+offset)-p;
      float len2=dot(diff,diff);
      float ang=dot(normal,diff)*inversesqrt(.0001+len2);
      occ+=max(0.,ang-.115)/(1.+len2*3.7);
      dir=mat2(-.73737,-.67549,.67549,-.73737)*dir;
    }
    vec3 ground=(camToWorld*vec4(p,1.)).xyz;
    if(abs(ground.y)<.023 && p.z> -25.)c=melt(c,p,ground);
    c*=max(.55,1.-occ*.167*smoothstep(-68.,-25.,p.z));
  }
  gl_FragColor=vec4(c,1.);
}
`
const glow=/* glsl */`
varying vec2 vUv;
uniform sampler2D inputMap;
uniform vec2 offset;
uniform float threshold;
vec3 readPixel(vec2 uv) {
  vec3 c=texture2D(inputMap,uv).rgb;
  float l=dot(c,vec3(.299,.587,.114));
  return min(c,vec3(7.5))*smoothstep(threshold-.38,threshold+.48,l);
}
void main(){
  vec3 c=readPixel(vUv)*.248;
  c+=.242*(readPixel(vUv+offset*1.3)+readPixel(vUv-offset*1.3));
  c+=.1*(readPixel(vUv+offset*3.3)+readPixel(vUv-offset*3.3));
  c+=.034*(readPixel(vUv+offset*6.)+readPixel(vUv-offset*6.));
  gl_FragColor=vec4(c,1.);
}
`
const film=/* glsl */`
uniform sampler2D image, bloom;
uniform vec2 px;
uniform vec2 sunScreen,region;
uniform float t,aspect,damage,stress,glare,pulse,grain,scope;
varying vec2 vUv;
// The world may only occupy the lower-left portion of the target. Clamp
// the anti-aliasing taps to that region, including its last half texel.
vec3 sceneSample(vec2 p){return texture2D(image,min(p,region-.5*px)).rgb;}
float gray(vec3 a){return dot(a,vec3(.24,.64,.12));}
float noise(vec2 p){return fract(52.982*fract(.06711*p.x+.005837*p.y));}
void main(){
  vec2 uv=vUv*region;
  vec2 coord=vUv-.5;
  float dist2=dot(coord,coord);
  vec3 c=sceneSample(uv);
  #ifdef SMOOTH
    // Directional reconstruction across high-contrast geometry, preserving
    // fine marks and labels in flatter regions.
    vec3 n=sceneSample(uv+vec2(0.,px.y));
    vec3 w=sceneSample(uv-vec2(px.x,0.));
    vec3 e=sceneSample(uv+vec2(px.x,0.));
    vec3 s=sceneSample(uv-vec2(0.,px.y));
    float ln=gray(n),lw=gray(w),le=gray(e),ls=gray(s),lc=gray(c);
    float lo=min(min(ln,lw),min(le,ls)), hi=max(max(ln,lw),max(le,ls));
    float contrast=(max(lc,hi)-min(lc,lo))/(.1+hi+lc);
    vec2 dir=vec2(ln-ls,lw-le);
    dir=dir*px*.58/max(.001,max(abs(dir.x),abs(dir.y)));
    vec3 aa=(sceneSample(uv+dir)+sceneSample(uv-dir))*.5;
    vec3 sharpen=c+(c-(n+s+e+w)*.25)*.165;
    c=mix(clamp(sharpen,c*.85,c*1.15),mix(c,aa,.61),smoothstep(.135,.63,contrast));
  #endif
  #ifdef GLOW
    c+=texture2D(bloom,uv).rgb*.145;
  #endif
  // Lens ghosts are suppressed when the sun is behind the station.
  if (glare>.002){
    vec2 axis=sunScreen-.5;
    vec2 ratio=vec2(aspect,1.);
    vec2 v=(coord-axis)*ratio;
    float h=length(v);
    float b=.055/(.32+15.*h*h)+.067*exp(-abs(v.y)*63.-abs(v.x)*5.);
    float ghost=length((coord+.74*axis)*ratio);
    float g2=length((coord+.38*axis)*ratio);
    c+=glare*(vec3(.87,.57,.315)*b+vec3(.048,.105,.107)*
      (max(.0,1.-ghost*9.)*.28+.31*exp(-abs(g2-.041)*415.)));
  }
  c=max(c,vec3(.0));
  vec3 shadow=vec3(.88,.981,1.075);
  vec3 light=vec3(1.039,1.012,.984);
  c*=mix(shadow,light,smoothstep(.028,.52,gray(c)));
  c*=1.02-dist2*.72;
  c+=vec3(0.,.11,.17)*pulse;
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  vec3 outColor=gl_FragColor.rgb;
  // Peripheral falloff at eye relief, independent of the render scale.
  // Keep peripheral movement visible without a second camera pass.
  if(scope>0.){
    float outside=scope*smoothstep(.164,.25,length(coord*vec2(aspect,1.)));
    outColor=mix(outColor,vec3(gray(outColor)),.26*outside)*(1.-.29*outside);
  }
  outColor=mix(outColor,vec3(gray(outColor)),stress*.64);
  float grainSample=noise(gl_FragCoord.xy+fract(t*vec2(23.,7.))*54.);
  float v=smoothstep(.024,.47,dist2+grainSample*.009);
  float danger=clamp(damage*.92+stress*.62,0.,1.);
  outColor*=1.-v*danger*.74;
  outColor+=vec3(.46,.008,.003)*v*danger;
  outColor=outColor*vec3(1.009,1.,.994)+vec3(.0017,.0021,.0028);
  gl_FragColor=vec4(outColor,1.);
  #include <colorspace_fragment>
  gl_FragColor.rgb+=(grainSample-.5)*grain*.027;
}
`

function quad(fragmentShader, values, defines={}){
  const uniforms=Object.fromEntries(Object.entries(values).map(([k,v])=>[k,{value:v}]))
  const material=new T.ShaderMaterial({uniforms,defines,vertexShader,fragmentShader,depthTest:false,depthWrite:false})
  const fsq=new FullScreenQuad(material)
  return {uniforms,
    compile:r=>{
      const preview=new T.Mesh(new T.BufferGeometry(),material)
      return r.compileAsync(preview,new T.OrthographicCamera())
    },
    render:r=>fsq.render(r),dispose(){material.dispose();fsq.dispose()}}
}
export class Grade {
  constructor(renderer,level,terrain) {
    this.renderer=renderer
    this.px=new T.Vector2(1/1200,1/700)
    this.level=level
    const floatOK=renderer.extensions.has('EXT_color_buffer_float')||renderer.extensions.has('EXT_color_buffer_half_float')
    this.type = floatOK?T.HalfFloatType:T.UnsignedByteType
    this.world=new T.WebGLRenderTarget(2,2,{type:this.type})
    if(level>1){
      this.world.depthTexture=new T.DepthTexture(2,2,T.UnsignedIntType)
      this.world.samples=level===3?2:0
      this.layer=new T.WebGLRenderTarget(2,2,{type:this.type})
      this.occlusion=quad(ambient,{depth:this.world.depthTexture,color:this.world.texture,px:this.px,
        planes:new T.Vector2(),frustum:new T.Vector2(),camToWorld:new T.Matrix4(),
        weather:terrain.weather,relief:terrain.stoneNRH})
    }else this.layer=this.world
    if(level>0){
      this.bright=new T.WebGLRenderTarget(2,2,{type:this.type,depthBuffer:false})
      this.bloom=this.bright.clone()
      this.glow=quad(glow,{inputMap:null,offset:new T.Vector2(),threshold:1})
    }
    this.out=quad(film,{
      image:this.layer.texture,bloom:this.bloom?.texture,px:this.px,t:0,aspect:1,damage:0,
      sunScreen:new T.Vector2(),region:new T.Vector2(1,1),glare:0,pulse:0,stress:0,grain:1,scope:0,
    },{SMOOTH:1,...(level>0?{GLOW:1}:{})})
  }
  compile(){
    // Link the full-screen passes alongside the scene, including the
    // output colour conversion that only runs on the default framebuffer.
    const r=this.renderer,programs=[]
    if(this.occlusion)programs.push(this.occlusion.compile(r))
    if(this.glow)programs.push(this.glow.compile(r))
    r.setRenderTarget(null)
    programs.push(this.out.compile(r))
    return Promise.all(programs)
  }
  // At the lowest quality step only the scene pass changes resolution.
  // Keep the canvas, textures and depth attachment allocated through a dip.
  setScale(scale) {
    const {width:w,height:h}=this.world
    const factor=this.level===0?scale:1
    this.width=Math.max(2,2*Math.round(w*factor*.5))
    this.height=Math.max(2,2*Math.round(h*factor*.5))
    this.world.viewport.set(0,0,this.width,this.height)
    this.out.uniforms.region.value.set(this.width/w,this.height/h)
  }
  resize(w,h,scale=1) {
    this.world.setSize(w,h)
    if(this.layer!==this.world)this.layer.setSize(w,h)
    this.setScale(scale)
    this.px.set(1/w,1/h)
    this.out.uniforms.aspect.value=w/h
    if(this.glow){
      this.bright.setSize(Math.ceil(w/4),Math.ceil(h/4))
      this.bloom.setSize(Math.ceil(w/4),Math.ceil(h/4))
    }
  }
  render(scene,camera,vm,fx) {
    const r=this.renderer
    r.info.reset()
    r.autoClear=false
    r.setRenderTarget(this.world)
    r.clear()
    r.render(scene,camera)
    if(this.occlusion){
      const u=this.occlusion.uniforms
      u.camToWorld.value.copy(camera.matrixWorld)
      u.planes.value.set(camera.near,camera.far)
      u.frustum.value.set(1/camera.projectionMatrix.elements[0],1/camera.projectionMatrix.elements[5])
      r.setRenderTarget(this.layer)
      r.clear()
      this.occlusion.render(r)
    }
    if(vm){
      r.clearDepth()
      r.render(vm.scene,vm.camera)
    }
    if(this.glow) {
      const u=this.glow.uniforms
      u.inputMap.value=this.layer.texture
      u.offset.value.set(1/this.bright.width,0)
      u.threshold.value=.95
      r.setRenderTarget(this.bright)
      this.glow.render(r)
      u.inputMap.value=this.bright.texture
      u.offset.value.set(0,1/this.bloom.height)
      u.threshold.value=-1
      r.setRenderTarget(this.bloom)
      this.glow.render(r)
    }
    const u=this.out.uniforms
    u.t.value=fx.time
    u.sunScreen.value.copy(fx.sun)
    u.glare.value=fx.glare
    u.damage.value=fx.damage
    u.stress.value=fx.stress
    u.scope.value=fx.scope??0
    u.grain.value=fx.grain
    u.pulse.value=fx.pulse
    r.setRenderTarget(null)
    this.out.render(r)
    r.autoClear=true
  }
  dispose(){
    this.world.dispose()
    if(this.layer!==this.world)this.layer.dispose()
    this.bright?.dispose();this.bloom?.dispose()
    this.occlusion?.dispose();this.glow?.dispose();this.out.dispose()
  }
}
