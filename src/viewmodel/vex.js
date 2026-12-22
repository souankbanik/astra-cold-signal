// Shared by the offline mesh author, gameplay optic and inspection glass.
export const vexEye={height:5.56,depth:-.38,width:2.96,radius:2.36}
export const reflexOutline=(w,h)=>[
  [w,-h+.49],[w,.32*h],[.952*w,.65*h],[.79*w,.893*h],[.52*w,h],
  [-.52*w,h],[-.79*w,.893*h],[-.952*w,.65*h],[-w,.32*h],[-w,-h+.49],[-w+.46,-h],[w-.46,-h]
]
