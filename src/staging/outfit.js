import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

const V=T.Vector3
function panel(fn,w=32,h=10){
  const g=new T.PlaneGeometry(1,1,w,h),p=g.attributes.position
  for(let i=0;i<p.count;i++)p.setXYZ(i,...fn(p.getX(i)*2,p.getY(i)*2))
  g.computeVertexNormals()
  return g
}
function emblem(){
  const c=document.createElement('canvas')
  c.width=256;c.height=172
  const ctx=c.getContext('2d')
  ctx.fillStyle='#181e20';ctx.fillRect(0,0,256,172)
  ctx.strokeStyle='#bbb7a9';ctx.lineWidth=3;ctx.setLineDash([6,3]);ctx.strokeRect(8,8,240,156)
  ctx.scale(1.6,1.6);ctx.translate(26,17)
  ctx.fillStyle='#e7e1d5'
  ctx.fill(new Path2D(document.querySelector('#logo path').getAttribute('d')))
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  return map
}

export function outfit(model,bones,materials){
  const surface=materials.twill.userData.surface
  function frost(m,amount,bleach,units=1){
    // Material-specific scalars are uniforms so accessories share a program.
    m.customProgramCacheKey=()=>'winter-weave'
    m.onBeforeCompile=gl=>{
      gl.uniforms.weave={value:surface}
      gl.uniforms.winter={value:new T.Vector3(amount,bleach,units)}
      gl.vertexShader='varying vec3 clothP; varying float settle; uniform vec3 winter;\n'+gl.vertexShader.replace('#include <project_vertex>',`
        #include <project_vertex>
        clothP=position*winter.z;
        settle=inverseTransformDirection(transformedNormal,viewMatrix).y;`)
      gl.fragmentShader='varying vec3 clothP; varying float settle; uniform vec3 winter; uniform sampler2D weave;\n'+gl.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 fiber=vec2(clothP.x+.32*clothP.y,clothP.z-.45*clothP.y);
        float pile=texture2D(weave,fiber*3.).r;
        float pattern=texture2D(weave,fiber*1.56).r;
        vec3 thread=texture2D(weave,fiber*5.4).rgb;
        float weaveLight=thread.g;
        diffuseColor.rgb*=clamp(.64+.74*weaveLight,.52,1.32);
        float gray=dot(diffuseColor.rgb,vec3(.3,.5,.2));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.968,.90)*pow(gray,.70)*1.44,winter.y);
        diffuseColor.rgb*=clamp(1.+(pile-.5)*1.12+(thread.r-.5)*.72,.46,1.42);
        float rime=smoothstep(.46,.675,pattern+.27*(pile-.5))*smoothstep(.24,.92,settle);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.69,.78,.82),rime*winter.x);
      `).replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor+(weaveLight-.5)*.39+.12*rime,.23,1.);
      `)
    }
    return m
  }
  model.traverse(o=>{
    if(!o.isMesh||!o.visible)return
    const m=o.material=o.material.clone()
    const cloth=['Object_107','Object_113'].includes(o.name)
    if(o.name==='Object_107'){
      // Expand around the bind-space sleeve axis. A position-only mapping
      // keeps UV seams closed even where adjacent panels have split normals.
      const geo=o.geometry,position=geo.attributes.position
      const metre=.0000009144,fade=T.MathUtils.smoothstep
      for(let i=0;i<position.count;i++){
        const x=Math.abs(position.getX(i))*metre,y=position.getY(i)*metre,z=position.getZ(i)*metre
        const sleeve=fade(x,.19,.28)*fade(y,1.064,1.135)*(1-fade(y,1.29,1.43))
        const fold=.0036*Math.sin(72*y-32*x+18*z)+.0022*Math.cos(147*y+51*z)
        const volume=sleeve*(.14+fold*13)*(.43+.57*fade(Math.abs(y-1.21),.035,.09))
        const radial=x-(.444-.47*(y-1.064)),depth=z-(.091-.34*(y-1.064))
        position.setXYZ(i,position.getX(i)+Math.sign(position.getX(i))*radial*volume/metre,position.getY(i)+radial*volume*.47/metre,position.getZ(i)+depth*volume/metre)
      }
      geo.computeVertexNormals()
    }
    if(m.name.includes('Head'))m.color.set(0x999da0)
    const glove=o.name==='Object_115'
    if(glove){
      m.color.set(0xaeb9c3)
      m.normalScale.multiplyScalar(1.32)
      m.roughness=.91
    }
    if(m.aoMap)m.aoMapIntensity=1.1
    frost(m,cloth?.93:glove?.23:.47,cloth?.68:glove?.26:.11,.0000009144)
  })
  const finish=(color,roughness=.72,metalness=.11)=>new T.MeshStandardMaterial({color,roughness,metalness})
  const shell=frost(finish(0x635f54),.97,.05),rim=finish(0x222622),strap=finish(0x393935)
  const rubber=finish(0x111618,.83,0),steel=finish(0x444948,.4,.74),accent=finish(0xf07429,.51,.56)
  frost(strap,.29,.02)
  frost(rim,.26,.04)
  frost(steel,.32,.02)
  const visor=finish(0xf4820d,.104,.94)
  visor.envMapIntensity=3.9
  visor.emissive.set(0x331601)
  visor.onBeforeCompile=shader=>{
    shader.fragmentShader=`
      float rib(float x){
        float w=max(.028,fwidth(x));
        return smoothstep(.056-w,.056+w,abs(fract(x+.5)-.5));
      }
    `+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 r=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
      float pane=smoothstep(.05,.06,r.x)*(1.-smoothstep(.86,.89,r.x))*smoothstep(-.8,-.76,r.y)*(1.-smoothstep(.29,.32,r.y));
      float spars=rib(r.x*4.+.27*r.y);
      pane*=.4+.45*cos(r.y*7.3)+.12*sin(27.*r.x+13.*r.y);
      outgoingLight*=.69;
      outgoingLight+=vec3(.74,.14,.002)*pane*spars*(.8+.25*r.y);
      float slant=r.x+.46*r.y;
      float snowline=smoothstep(-.51,-.44,r.y+.14*sin(21.*r.x)+.06*cos(33.*r.x));
      float opening=smoothstep(-.54,-.52,slant)*(1.-smoothstep(.26,.28,slant));
      float frame=rib(slant*4.6+.13);
      outgoingLight+=vec3(.87,.207,.008)*opening*frame*(.08+.56*snowline);
      outgoingLight+=vec3(2.6,1.15,.38)*smoothstep(.975,.999,dot(r,normalize(vec3(-.35,.1,.8))));
      outgoingLight+=vec3(.27,.08,.02)*pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
      #include <opaque_fragment>
    `)
  }
  const badge=finish(0xffffff);badge.map=emblem()
  const batches=new Map()
  let parent
  function add(m,g,x=0,y=0,z=0,rx=0,ry=0,rz=0){
    if(!batches.has(parent))batches.set(parent,new Map())
    const geos=batches.get(parent)
    if(!geos.has(m))geos.set(m,[])
    g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z)
    geos.get(m).push(g.index?g.toNonIndexed():g)
  }
  function box(m,w,h,d,x,y,z,...angles){
    const size=Math.min(w,h,d)
    const g=size<.007?new T.BoxGeometry(w,h,d):new RoundedBoxGeometry(w,h,d,1,Math.min(.005,size*.2))
    add(m,g,x,y,z,...angles)
  }
  const curve=(m,r,points)=>add(m,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new V(...p))),Math.max(8,points.length*(points.length>12?1:3)),r,6))
  parent=bones.Head
  // Helmet shell with a low rear skirt, webbing, lip and forward optics bracket.
  function cap(u,t){
    const a=Math.PI*u,b=(1.73-.33*Math.cos(a))*(1-t)*.5
    const wrap=Math.sin(b),pucker=.0027*Math.cos(16*a+2*b)+.0011*Math.sin(37*a-3*b)
    const r=1+wrap*(pucker+.0017*Math.cos(7*a+12*b))/.135
    return [.132*r*Math.sin(a)*wrap,.137+.137*r*Math.cos(b),-.015+.157*r*Math.cos(a)*wrap]
  }
  // Compress the outer cover toward the rim and around sewn panels.
  // Sample cloth normals in the cap's own continuous UV chart.
  shell.normalMap=materials.twill.normalMap
  shell.normalScale.setScalar(.72)
  const cover=panel(cap,80,32)
  const uv=cover.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*3,uv.getY(i)*1.2)
  add(shell,cover)
  // Broken wind crust, accumulated where it catches on the fabric cover.
  const snow=finish(0xd5e1e7,.97,0)
  let seed=1729
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  for(let i=0;i<76;i++){
    const u=random()*2-1,v=Math.pow(random(),.7)*1.56-.72
    for(let j=0;j<5;j++){
      const [x,y,z]=cap(u+random()*.05,v+random()*.13)
      if(y<.191)continue
      const size=.001+random()**3*.007
      add(snow,new T.DodecahedronGeometry(size).scale(1.26,.59,.94),x,y+.00045,z,random()*.6,random(),random())
    }
  }
  for(const u of [-.33,-.15,.15,.33]){
    const seam=Array.from({length:23},(_,i)=>cap(u,i/13-.97))
    curve(strap,.0017,seam)
    curve(shell,.00115,Array.from({length:23},(_,i)=>cap(u+.009,i/13-.97)))
  }
  curve(rubber,.007,Array.from({length:45},(_,i)=>cap(i/22-1,-1)))
  for(const s of [-1,1]){
    // Arched hook-and-loop fastener patches with bound edges.
    for(const [low,high,top] of [[.155,.329,-.15],[.35,.60,.09]]){
      const patch=(u,v)=>{
        const a=s*(low+high)/2+u*(high-low)/2
        const t=top+.19*v-.08*Math.cos(3.14*a)
        const [x,y,z]=cap(a,t)
        return [1.019*x,.137+(y-.137)*1.019,(z+.015)*1.019-.015]
      }
      add(strap,panel(patch,12,5))
      for(const v of [-1,1])curve(rim,.0016,Array.from({length:10},(_,i)=>patch(i/4.5-1,v)))
    }
    box(rim,.045,.08,.087,s*.116,.088,-.013,0,0,s*.1)
    box(strap,.044,.081,.075,s*.124,.097,-.01,.12,0,s*.1)
    box(rubber,.014,.05,.058,s*.147,.099,-.01,.13,0,s*.1)
    curve(steel,.0035,[[s*.147,.09,-.02],[s*.14,.15,-.025],[s*.126,.18,-.04],[s*.107,.214,-.048]])
    box(rim,.018,.037,.161,s*.114,.176,-.005,-.17,0,s*.28)
    for(let i=-3;i<=3;i++)box(steel,.023,.015,.012,s*.12,.177+.004*i,.021*i,-.17,0,s*.26)
    curve(strap,.005,[[s*.086,.177,.093],[s*.086,.215,.064],[s*.076,.245,.008],[s*.063,.256,-.05],[s*.057,.218,-.123]])
    box(steel,.026,.041,.016,s*.086,.196,.09,-.42,s*.65,s*.28)
    box(rubber,.022,.041,.096,s*.101,.113,.048,0,-s*.24)
    box(steel,.028,.033,.02,s*.103,.122,.062,0,-s*.28)
    for(const z of [-.045,.052])add(rubber,new T.CylinderGeometry(.006,.006,.008,8),s*.131,.175+z*.17,z,0,0,1.57)
  }
  // Edge fasteners and webbing keepers around the helmet rails.
  for(const s of [-1,1]){
    for(let j=0;j<3;j++){
      box(rubber,.006,.027,.006,s*.156,.10,-.03+.018*j,.12,0,s*.1)
      box(steel,.008,.013,.012,s*.132,.196,.025*j-.05,-.17,0,s*.2)
    }
    for(const z of [-.032,.015]){
      add(steel,new T.CylinderGeometry(.006,.006,.012,10),s*.152,.081,z,0,0,1.57)
      add(rubber,new T.CylinderGeometry(.003,.003,.013,6),s*.152,.081,z,0,0,1.57)
    }
    for(const u of [.086,.184,.28]){
      const [x,y,z]=cap(s*u,-.84)
      add(steel,new T.CylinderGeometry(.004,.004,.004,10).rotateX(1.57),x,y,z,-.34,s*u*3)
    }
  }
  box(rim,.061,.059,.025,0,.195,.132,-.28)
  box(steel,.042,.044,.028,0,.195,.144,-.28)
  box(rubber,.027,.025,.029,0,.195,.15,-.28)
  for(const y of [.179,.19,.201])box(steel,.033,.004,.009,0,y,.166,-.28)
  function shield(scale,z){
    return panel((u,v)=>{
      const a=u*1.25
      const height=.041*(1-.29*u*u)
      const nose=.026*Math.exp(-u*u*26)*Math.pow((1-v)*.5,2)
      return [.109*Math.sin(a)*(1+(scale-1)*.25),.111+scale*(v*height+nose+.008*u*u),.022+(.119+z-.007*v*v)*Math.cos(a)]
    },36,12)
  }
  add(rubber,shield(1.2,-.016))
  add(steel,shield(1.086,-.008))
  add(visor,shield(1,0))
  curve(rubber,.004,[[-.141,.095,.01],[-.131,.056,.06],[-.081,.028,.103],[-.046,.028,.107]])
  box(rubber,.037,.021,.022,-.046,.028,.107,0,-.25)
  parent=bones.Spine2
  // Raised weather collar follows the rib cage, separate from the helmet.
  const collar=frost(finish(0x848375),.76,.02)
  collar.side=T.DoubleSide
  const folds=(u,v)=>{
    const a=u*Math.PI
    const fold=.007*Math.cos(a*7+v)+.003*Math.sin(a*12+v*4)
    const loft=T.MathUtils.smoothstep(-Math.cos(a),-.42,.69)*(.5+.5*Math.sin(v))
    const r=.156+.028*loft+.022*Math.cos(v)+.009*Math.sin(3*v)+fold+.009*Math.sin(a*3+v*2)
    return [Math.sin(a)*r,.177+.096*loft+.053*Math.sin(v)-.049*Math.cos(a)+fold-.015*Math.exp(-a*a*6),.026+Math.cos(a)*r*.96]
  }
  add(collar,panel((u,v)=>folds(u,v*Math.PI),64,22))
  // Quilt the windward side of the hood and line the opening with fleece.
  const liner=frost(finish(0x393e3c,.98,0),.35,.05)
  liner.side=T.DoubleSide
  add(liner,panel((u,v)=>{
    const a=u*Math.PI,r=.128+.022*Math.cos(v*Math.PI)+.005*Math.cos(11*a+v*5)
    return [Math.sin(a)*r,.211+.041*Math.sin(v*Math.PI)-.049*Math.cos(a),.018+Math.cos(a)*r]
  },56,16))
  for(const side of [-1,1]){
    for(const t of [.42,.79]){
      curve(strap,.0014,Array.from({length:24},(_,i)=>folds(side*(.23+.74*i/23),t)))
    }
  }
  curve(strap,.004,Array.from({length:61},(_,i)=>folds(i/30-1,1.35)))
  // Doubled storm flap and drawcords, with visible seams.
  for(const s of [-1,1]){
    curve(strap,.005,[[s*.13,.193,.126],[s*.102,.178,.159],[s*.055,.165,.184],[s*.008,.112,.2]])
    curve(rim,.003,[[s*.15,.175,.106],[s*.116,.146,.153],[s*.067,.12,.194],[s*.02,.109,.205]])
    add(rim,new T.TorusGeometry(.009,.003,5,14),s*.064,.152,.19,-.16,s*.3)
    curve(rubber,.0036,[[s*.064,.152,.19],[s*.052,.137,.207],[s*.068,.115,.212],[s*.057,.079,.207]])
    box(rim,.019,.022,.015,s*.062,.086,.21,0,0,s*.29)
    for(let j=0;j<5;j++)box(steel,.005,.002,.004,s*.015,.077+.009*j,.212)
    // Load-bearing harness continues into the lower webbing.
    box(strap,.041,.152,.018,s*.114,-.031,.18,.05,0,-s*.08)
    box(rim,.048,.04,.018,s*.112,-.078,.195)
    box(steel,.044,.006,.005,s*.112,-.077,.206)
    for(let j=0;j<4;j++)box(rim,.018,.006,.004,s*.118,.011+j*.008,.193)
  }
  box(rubber,.026,.11,.028,0,.096,.2,-.18)
  box(accent,.006,.06,.017,0,.109,.211,-.2)
  for(const s of [-1,1]){
    // Compression straps roll over both shoulders, tapering at the neck.
    function harness(u,v){
      const t=v*.86+.82,w=.145-.025*Math.sin(t)
      return [s*w+u*.034,.046+.153*Math.cos(t),.019+.151*Math.sin(t)-.008*u*u]
    }
    add(rim,panel((u,v)=>harness(u,-v),6,16))
    for(const u of [-.83,.83])curve(strap,.0023,Array.from({length:13},(_,i)=>harness(u,i/6-1)))
    box(strap,.053,.19,.032,s*.123,.059,.171,-.23,0,s*.14)
    box(rubber,.06,.048,.027,s*.127,.103,.179,-.23,0,s*.14)
    for(const j of [-1,1])box(steel,.054,.005,.01,s*.127,.103+j*.016,.193,-.23,0,s*.14)
    box(strap,.039,.054,.016,s*.127,.103,.192,-.23,0,s*.14)
    box(steel,.054,.045,.023,s*.119,.058,.171,-.23,0,s*.14)
    box(rubber,.036,.029,.024,s*.119,.058,.173,-.23,0,s*.14)
  }
  box(rubber,.061,.092,.035,.159,.074,.149,-.1,.28,-.12)
  for(let i=0;i<6;i++)box(steel,.042,.004,.008,.165,.054+i*.009,.17,-.1,.28,-.12)
  curve(rubber,.004,[[.168,.112,.138],[.188,.165,.118],[.19,.238,.105]])
  curve(accent,.005,Array.from({length:24},(_,i)=>[.15-i*.003+.004*Math.cos(i*2),.026-i*.003,.169+.019*Math.sin(i/9)+.004*Math.sin(i*2)]))
  // Load-bearing harness and a clipped rescue hook on the waist belt.
  parent=bones.Hips
  // The lower band follows the pelvis. The vertical straps tuck behind
  // the moving plate carrier so its hem can slide when the torso twists.
  const band=(u,v)=>{
    const a=u*Math.PI
    const crease=.002*Math.cos(18*a+3*v)+.003*Math.sin(7*a-2*v)
    return [(.195+.009*v+crease)*Math.sin(a),.081+.057*v+.004*Math.sin(3*a),(.172+crease)*Math.cos(a)+.01]
  }
  add(strap,panel(band,56,8))
  for(const v of [-.83,-.15,.49]){
    add(rim,panel((s,t)=>band(s,v+.19*t).map((x,i)=>i===1?x:x*1.029),56,2))
  }
  for(let i=-5;i<=5;i++){
    const a=i*.268
    box(strap,.022,.098,.013,.195*Math.sin(a),.08,.011+.179*Math.cos(a),0,a)
  }
  // Compact zipped pouch and compression tape, welded into the belt batches.
  const pouch=new RoundedBoxGeometry(.158,.094,.064,2,.017)
  const pos=pouch.attributes.position
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
    pos.setXYZ(i,x+.002*Math.sin(y*126),y+.003*Math.cos(x*105+y*43),z-1.9*x*x+.002*Math.sin(110*x+46*y))
  }
  pouch.computeVertexNormals()
  add(strap,pouch,.021,.077,.185,.04,-.07,.025)
  const web=(u,v)=>[.022+.07*u,.063+.013*v+.001*Math.sin(6*u),.221-.01*u*u+.004*u+.001*Math.sin(7*u-v)]
  add(rim,panel(web,22,4))
  for(const v of [-.72,.72])curve(strap,.001,Array.from({length:12},(_,i)=>web(i/5.5-1,v)))
  for(const u of [-.94,-.44,.06,.56,.94]){
    const [x,y,z]=web(u,0)
    box(strap,.004,.026,.003,x,y,z,.04,-.07,.025)
  }
  curve(rubber,.0037,[[-.05,.079,.202],[-.037,.091,.211],[.019,.096,.218],[.062,.096,.217],[.089,.084,.21]])
  curve(rim,.0017,[[-.05,.052,.196],[-.047,.103,.201],[.023,.116,.209],[.089,.111,.209],[.095,.052,.202]])
  box(steel,.013,.012,.008,.069,.094,.223)
  curve(rubber,.0024,[[.069,.095,.226],[.067,.06,.228],[.073,.049,.228],[.079,.058,.228],[.069,.095,.226]])
  for(const x of [-.116,.125]){
    const a=x<0?-.37:.49
    box(rim,.042,.134,.022,x,.096,.18,0,a)
    for(const y of [.063,.078,.11])box(steel,.048,.005,.009,x,.002+y,.197,0,a)
    box(strap,.031,.08,.01,x,.104,.197,0,a)
    for(const f of [-1,1])box(steel,.005,.037,.009,x+f*.021,.094,.197-a*f*.021,0,a)
  }
  add(rim,panel((u,v)=>[.178*Math.sin(u*1.55),.006+.032*v,.156*Math.cos(u*1.55)]))
  box(rim,.275,.066,.029,0,.007,.149)
  box(steel,.075,.054,.023,0,.008,.162)
  box(rubber,.047,.039,.021,0,.008,.166)
  box(steel,.031,.025,.006,0,.008,.179)
  for(const s of [-1,1]){
    for(const y of [-.013,.029])add(rubber,new T.CylinderGeometry(.003,.003,.004,10),s*.03,y,.175,1.57)
    for(const x of [.063,.109,.142]){
      box(strap,.026,.081,.022,s*x,.008,.154,0,s*.15)
      box(steel,.028,.011,.012,s*x,-.008,.168)
    }
    box(strap,.039,.19,.018,s*.114,-.086,.136,.17,.2*s,-.22*s)
    box(steel,.046,.031,.021,s*.114,-.069,.147,.17,.2*s,-.22*s)
    box(rim,.031,.018,.024,s*.114,-.069,.148,.17,.2*s,-.22*s)
  }
  curve(accent,.006,[[-.092,.04,.178],[-.105,.035,.185],[-.128,-.032,.187],[-.114,-.051,.189],[-.084,-.051,.189],[-.068,-.022,.188],[-.068,.029,.181],[-.092,.04,.178]])
  add(steel,new T.CylinderGeometry(.008,.008,.048,12),-.117,-.002,.19,0,0,-.32)
  add(rubber,new T.CylinderGeometry(.009,.009,.019,12),-.121,-.013,.19,0,0,-.32)
  for(const y of [-.018,-.012,-.006])add(steel,new T.CylinderGeometry(.0096,.0096,.002,12),-.117+.32*y,y,.19,0,0,-.32)
  for(const group of batches.get(parent).values())for(const g of group)g.translate(0,-.043,.016)
  // Moulded knuckle shields sit on the back of each hand, leaving
  // the phalanges free to bend around the receiver and magazine.
  for(const side of ['Left','Right']){
    parent=bones[side+'Hand']
    // Depth and slope from bind-pose ray samples of the glove backs, in mm.
    const left=side==='Left'
    const heights=left?[22,30,30,16]:[25,30,29,20]
    const slopes=[-.46,-.08,.09,.58]
    for(const [i,digit] of ['Index','Middle','Ring','Pinky'].entries()){
      const p=bones[side+'Hand'+digit+'1'].position
      const at=(g,m,d)=>add(m,g,p.x*.89,p.y-.02,-.001*heights[i]+d,-.18,slopes[i]*(left?-1:1),-p.x*2)
      at(new T.SphereGeometry(1,10,7).scale(.012,.024,.011),rim,.002)
      at(new RoundedBoxGeometry(.017,.023,.008,1,.004),rubber,-.006)
    }
    add(rim,new RoundedBoxGeometry(.078,.024,.022,1,.009),0,.034,-.024,.04)
  }
  parent=bones.RightArm
  // Use bind-space coordinates to keep the patch on the sleeve through IK.
  model.updateMatrixWorld(true)
  const patch=new T.PlaneGeometry(.084,.056,4,4)
  const depth=[-5,3,-4,-6,-8,-4,4,-2,-5,-8,-3,5,-1,-3,-6,-3,7,0,-1,-5,-3,8,1,-1,-5]
  depth.forEach((z,i)=>patch.attributes.position.setZ(i,z/1000))
  patch.computeVertexNormals()
  patch.rotateY(-.66).rotateZ(-.26).translate(-.25,1.424,.02).applyMatrix4(parent.matrixWorld.clone().invert())
  add(badge,patch)
  const detail=[]
  for(const [bone,items] of batches)for(const [m,geos] of items){
    const mesh=new T.Mesh(mergeGeometries(geos),m)
    mesh.castShadow=![steel,badge,accent,snow].includes(m)
    mesh.receiveShadow=true
    bone.add(mesh)
    if(m===steel||m===badge||m===accent)detail.push(mesh)
  }
  return detail
}
