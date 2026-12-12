import { clamp } from './math.js'
import { freeAt, sight } from './collision.js'

const grid=.6, pad=.368
// Precomputed clearance and links, with per-query A* cost arrays reused.
// No diagonal may cut through the corner of a covered cell.
export class Navigation {
  constructor(world) {
    this.world=world
    const b=world.bounds
    this.nx=Math.floor((b.maxX-b.minX)/grid)
    this.nz=Math.floor((b.maxZ-b.minZ)/grid)
    this.x0=b.minX+.5*grid; this.z0=b.minZ+.5*grid
    const n=this.nx*this.nz
    this.valid=new Uint8Array(n)
    this.g=new Float32Array(n)
    this.f=new Float32Array(n)
    this.prev=new Int32Array(n)
    this.mark=new Uint8Array(n)
    this.open=new Int32Array(n)
    this.links=Array.from({length:n},()=>[])
    for(let i=0;i<n;i++){
      const p=this.point(i)
      this.valid[i]=+freeAt(world,p.x,p.z,pad)
    }
    for(let i=0;i<n;i++)if(this.valid[i]){
      for(let x=-1;x<=1;x++)for(let z=-1;z<=1;z++){
        if(!x&&!z)continue
        const j=i+x+z*this.nx
        if(this.valid[j]&&this.valid[i+x]&&this.valid[i+z*this.nx])
          this.links[i].push(j)
      }
    }
  }
  point(i){
    return {x:this.x0+(i%this.nx)*grid,z:this.z0+Math.floor(i/this.nx)*grid}
  }
  nearest(p) {
    const u=clamp(Math.round((p.x-this.x0)/grid),0,this.nx-1)
    const v=clamp(Math.round((p.z-this.z0)/grid),0,this.nz-1)
    const k=u+v*this.nx
    if(this.valid[k])return k
    let dist=Infinity,index=-1
    for(let r=1;r<12;r++) {
      for(let y=Math.max(0,v-r);y<=Math.min(this.nz-1,v+r);y++){
        for(let x=Math.max(0,u-r);x<=Math.min(this.nx-1,u+r);x++){
          if(Math.abs(x-u)<r && Math.abs(y-v)<r)continue
          const i=x+y*this.nx
          if(!this.valid[i])continue
          const d=(p.x-this.x0-x*grid)**2+(p.z-this.z0-y*grid)**2
          if(d<dist){dist=d;index=i}
        }
      }
      if(dist<r*r*grid*grid)return index
    }
    return index
  }
  openLine(p,q) {
    return sight(this.world,{x:p.x,y:.5,z:p.z},{x:q.x,y:.5,z:q.z},.32)
  }
  route(p,q) {
    if(this.openLine(p,q))return [{x:q.x,z:q.z}]
    const start=this.nearest(p), goal=this.nearest(q)
    if(start===-1 || goal===-1)return []
    const {mark,prev,open,g,f,nx,links} = this
    const gx=goal%nx, gz=Math.floor(goal/nx)
    mark.fill(0)
    open[0]=start
    let count=1
    g[start]=0; f[start]=0; mark[start]=1
    while(count>0){
      let best=0
      for(let i=1;i<count;i++)if(f[open[i]]<f[open[best]])best=i
      const current=open[best]
      open[best]=open[--count]
      mark[current]=2
      if(current===goal){
        const path=[]
        let k=current
        while(k!==start){path.push(this.point(k));k=prev[k]}
        const result=[]
        let here=p
        while(path.length){
          let next=0
          while(next<path.length-1&&!this.openLine(here,path[next]))next+=2
          next=Math.min(next,path.length-1)
          here=path[next]
          result.push(here)
          path.length=next
        }
        return result
      }
      for(const j of links[current]){
        if(mark[j]===2)continue
        const delta=Math.abs(current-j)
        const cost=g[current]+(delta===1||delta===nx?1:Math.SQRT2)
        if(mark[j] && cost>=g[j])continue
        prev[j]=current
        g[j]=cost
        const x=Math.abs(gx-j%nx),z=Math.abs(gz-Math.floor(j/nx))
        f[j]=cost+Math.max(x,z)+.415*Math.min(x,z)
        if(!mark[j]){
          mark[j]=1
          open[count++]=j
        }
      }
    }
    return []
  }
}
