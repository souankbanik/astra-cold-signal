import * as T from 'three'

const project = /* glsl */`
  varying vec2 p;
  varying vec4 clip;
  void main() {
    p = position.xy;
    clip = projectionMatrix * modelViewMatrix * vec4(position, 1.);
    gl_Position = clip;
  }
`

export function prism(body, grain) {
  const pane = new T.Shape([
    [3.65,-1.8],[3.56,1.52],[3.03,2.31],[2.23,2.74],
    [-2.23,2.74],[-3.03,2.31],[-3.56,1.52],[-3.65,-1.8],
    [-3,-2.46],[-2.63,-2.62],[2.63,-2.62],[3,-2.46],
  ].map(([x, y]) => new T.Vector2(x, y)))
  const uniforms = {
    ads: { value: 0 }, grain: { value: grain }, aspect: { value: 1 },
    angle: { value: new T.Vector2() }, flash: { value: 0 },
  }
  const glass = new T.Mesh(new T.ShapeGeometry(pane), new T.ShaderMaterial({
    name: 'ARC / electrochromic pane', uniforms,
    transparent: true, depthWrite: false, vertexShader: project,
    fragmentShader: /* glsl */`
      uniform float ads, aspect, flash;
      uniform sampler2D grain;
      uniform vec2 angle;
      varying vec2 p;
      varying vec4 clip;
      void main() {
        vec2 t = p / vec2(3.1,2.22);
        vec2 sight = clip.xy / clip.w * vec2(aspect,1.);
        vec2 a = abs(t);
        float edge = smoothstep(.67,1.18,pow(pow(a.x,4.)+pow(a.y,4.),.25));
        float shear = t.y + .35*t.x + angle.y - .28*angle.x;
        float glint = exp(-pow(abs(shear-.887)*7.48,2.));
        float sheen = .5+.5*cos(5.*shear+.4);
        vec3 cold = vec3(.014,.092,.149);
        vec3 hot = vec3(.67,.21,.042);
        vec3 tint = mix(cold, hot, smoothstep(.026,1.14,shear)*(.7+.3*sheen));
        vec3 spectrum = .56 + .44*cos((shear + .3 * t.x)*9. + vec3(0.,2.1,4.2));
        tint += spectrum * (.009 + edge*.1 + glint*.081);
        float grit = texture2D(grain,p*.088+.456).b;
        float scuff = smoothstep(.61,.98,grit);
        tint += .067*sheen + .21*glint + .062*grit + .48*scuff;
        tint += vec3(.18,.58,.7)*flash;
        float alpha = (.125+.41*edge+.11*glint+.16*sheen+.1*grit+.39*scuff) * (1.-.62*ads);
        // The dot is collimated. It stays on the world ray when the housing recoils.
        float d = length(sight);
        float aa = max(.00035,fwidth(d)*.6);
        float dotMark = 1.-smoothstep(.00457-aa,.00457+aa,d);
        float ring = 1.-smoothstep(.00142-aa,.00142+aa,abs(d-.028));
        float cut = smoothstep(.004,.007,min(abs(sight.x),abs(sight.y)));
        float outline = max(1.-smoothstep(.0063,.009,d), (1.-smoothstep(.0023,.0046,abs(d-.028)))*cut);
        float blend = smoothstep(.57,.94,ads);
        float bead = max(dotMark,ring*cut*.89)*blend;
        vec3 dotColor = vec3(1.86,.031,.002);
        tint = mix(tint,vec3(.009,.005,.002),outline*blend);
        alpha = max(alpha,outline*blend*.48);
        tint = mix(tint,dotColor,bead);
        tint += dotColor*.13*exp(-d*144.)*ads;
        alpha = max(alpha,bead);
        gl_FragColor = vec4(tint,min(1.,alpha));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  }))
  glass.position.set(0, 6.8, .97)
  glass.renderOrder = 4
  body.add(glass)
  return uniforms
}

export function pulseFX(scene, muzzle) {
  const intensity = { value: 0 }
  const flash = new T.Mesh(new T.PlaneGeometry(32, 32), new T.ShaderMaterial({
    name: 'ARC / ion flare',
    uniforms: { strength: intensity, turn: { value: 0 } },
    transparent: true, blending: T.AdditiveBlending, depthWrite: false,
    vertexShader: project,
    fragmentShader: /* glsl */`
      uniform float strength, turn;
      varying vec2 p;
      void main() {
        vec2 t = p / 16.;
        float a = atan(t.y,t.x);
        float d = length(t);
        float f = pow(max(0.,cos(a*7.+turn+sin(a*18.+turn)*.66)),14.);
        float e = pow(max(0.,cos(a*12.-turn+sin(a*11.)*.33)),6.);
        float halo = exp(-d*7.);
        float spike = f * exp(-d*5.4) + e * exp(-d*7.);
        float flare = exp(-abs(t.y-.066*t.x)*168.)*exp(-abs(t.x)*3.4);
        vec3 color = vec3(.20,.72,1.)*(halo+spike*1.85) + vec3(.49,.9,1.)*flare;
        color += vec3(.93,1.,1.)*pow(halo,3.)*8.;
        gl_FragColor = vec4(color*strength*2.,(1.-smoothstep(.09,.9,d))*strength);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  }))
  const lamp = new T.PointLight(0x77e8ff, 0, 58, 1.5)
  scene.add(flash, lamp)
  return (pulse, phase, ads) => {
    flash.visible = pulse > .005
    lamp.intensity = 480 * pulse * (1 - .7 * ads)
    if (!flash.visible) return
    intensity.value = pulse * (1 - .84 * ads)
    flash.material.uniforms.turn.value = phase
    muzzle.getWorldPosition(flash.position)
    flash.position.z -= 2
    flash.scale.setScalar((.783 + .295 * pulse) * (1 - .52 * ads))
    lamp.position.copy(flash.position)
    lamp.position.y += 4
  }
}
