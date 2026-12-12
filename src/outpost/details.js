import { PI, tone, vec } from './geometry.js'

export const black = 0x141b22, rubber = 0x222931, steel = 0x52606b, zinc = 0xa0a9ad
export const navy = 0x344452, chalk = 0xece8dc, panel = 0xb6b9b5, rust = 0xb34c24
export const orange = 0xe85c1e, caution = 0xffaa20, ice = 0xdceeff
export const powder = tone(0xf0f5ff, 1.98)
export const concrete = tone(0xe2ebf7, 1.27)
export const wall = (g, w, d, side) => g.at(0,0,0,side*PI/2).at(0,0,(side%2?w:d)/2)

// Contact falloff ring, used in addition to direct shadows. The inner edge is
// hidden a little way inside the solid so the AO continues around its corners.
export function contact(g, w, d, radius = .6, strength = .68) {
  const ring = (r, i) => [[-w/2-r,-d/2-r],[w/2+r,-d/2-r],[w/2+r,d/2+r],[-w/2-r,d/2+r]][i]
  const p = (i,r) => { const [x,z] = ring(r,i); return [x,.011,z] }
  const steps = [-.06, radius * .13, radius * .42, radius]
  const alpha = [strength,strength*.61,strength*.2,0]
  for (let i=0; i<4; i++) {
    const j = (i+1)%4
    for (let s=1; s<steps.length; s++) {
      const r = steps[s-1], t = steps[s], a = alpha[s-1], b = alpha[s]
      g.face([p(i,r),p(j,r),p(j,t),p(i,t)],0x0b1626,'shadow',[a,a,b,b])
    }
  }
}

// Windswept, scalloped accumulation. Shape varies in plan as well as height.
export function drift(g, width, depth, height, steps = 12) {
  const batch = g.batch('snow'), origin = batch.count
  const phase = g.random()*PI*2
  const rows = 5
  const grid = []
  for (let i=0; i<=steps; i++) {
    const t = i/steps
    const falloff = Math.pow(Math.sin(Math.PI*t),.47)
    const size = falloff * (.82 + .18*Math.sin(10*t+phase) + .25*g.random())
    grid.push([])
    for (let j=0; j<=rows; j++) {
      const u = j/rows, cx = (t-.5)*width + (g.random()-.5)*width/steps*.46
      const cy = -.048 + height*size*(1-u*u)*(.89 + .26*g.random())
      const cz = -.20 + (depth*size+.26) * u * (.86 + .21*g.random())
      grid[i].push(g.pt(cx,cy,cz))
    }
  }
  for (let i=0; i<=steps; i++) for(let j=0; j<=rows; j++) {
    const n = vec().subVectors(grid[i][Math.min(j+1,rows)],grid[i][Math.max(j-1,0)])
      .cross(vec().subVectors(grid[Math.min(i+1,steps)][j],grid[Math.max(i-1,0)][j])).normalize()
    const k = origin+i*(rows+1)+j
    batch.vertex(grid[i][j],n,powder,j===0?.72:j===rows?.76:.98)
    if (i<steps && j<rows) batch.indices.push(k,k+1,k+rows+1,k+rows+1,k+1,k+rows+2)
  }
}

export function lamp(g, x, y, z, w = .95, color = 0xffdfa0) {
  g.box(x,y,z+.073,w,.19,.18,black,'detail',.026)
  g.box(x,y-.022,z+.17,w-.11,.099,.05,tone(color,3),'light')
  g.box(x,y+.093,z+.137,w+.05,.035,.31,steel,'detail')
  g.shop.lights.push({ p: g.pt(x,y,z+.205), color, size:w*.75, alpha:.17 })
}

export function beacon(g,x,y,z,size = 1) {
  g.rod([x,y,z],[x,y+.14*size,z],.135*size,black,8)
  g.rod([x,y+.13*size,z],[x,y+.43*size,z],.105*size,tone(0xff2c13,3.9),8,'beacon')
  g.shop.lights.push({ p:g.pt(x,y+.28*size,z),color:0xff2812,size:size*1.75,alpha:.79,pulse:true })
}

export function railing(g,width,height = 1.08,col = caution,spacing = 2.1) {
  const n = Math.ceil(width/spacing)
  for(let j=0;j<=n;j++) {
    const x = width*(j/n-.5)
    g.box(x,height*.50,0,.062,height,.062,col,'detail')
    g.box(x,.095,0,.108,.19,.12,steel,'detail')
  }
  for (const y of [height*.5,height])
    g.box(0,y,0,width+.056,.052,.051,col,'detail')
  g.box(0,.058,0,width,.116,.072,navy,'detail')
}

export function bracket(g, x, y, z, w, h, depth, color = steel) {
  g.box(x,y,z+depth*.5,w,h,depth,color,'detail',.024)
  for(const i of [-1,1]) for(const j of [-1,1]) {
    const cx=x+i*(w*.5-.054), cy=y+j*(h*.5-.055)
    g.rod([cx,cy,z+depth-.005],[cx,cy,z+depth+.017],.023,zinc,6,'detail',false)
    g.plate(cx,cy,z+depth+.017,.024,.024,rubber)
  }
}

export function pipe(g,a,b,r,color = steel,bands = 3) {
  g.rod(a,b,r,color,12,'alloy')
  const start = vec(...a), end = vec(...b), len = start.distanceTo(end)
  for (let i=0; i<bands; i++) {
    const f = bands===1?.5:.05+.9*(i/(bands-1)), h=Math.min(.044,r*.38)/len
    g.rod(start.clone().lerp(end,f-h),start.clone().lerp(end,f+h),r*1.13,rubber,12,'detail')
    g.rod(start.clone().lerp(end,f-h*.54),start.clone().lerp(end,f+h*.54),r*1.16,zinc,12,'detail',false)
  }
}

export function antenna(g, height, color = chalk, guy = false) {
  g.rod([0,0,0],[0,height*.46,0],.082,steel,8)
  g.rod([0,height*.43,0],[0,height*.87,0],.046,color,8)
  g.rod([0,height*.86,0],[0,height,0],.026,black,6)
  for (let i=0; i<4; i++) {
    const y = height*(.57+.066*i), len = height*(.33-.041*i)
    g.box(0,y,0,len,.029,.036,zinc,'detail')
  }
  if(guy) for(const side of [-1,1])
    g.wire([side*height*.32,0,0],[0,height*.49,0],.04,.012,black,4)
}
