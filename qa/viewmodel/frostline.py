"""From repo root, use blender -b art/Kestrel-Frostline.blend -P qa/viewmodel/frostline.py
after regenerating arsenal.mesh. Then refresh thumbnails with qa/viewmodel/catalog.mjs
against the dev server. First-person rendering uses a live reticle in place of
the studio glass. Both views share the game alloy textures and per-vertex finish.
"""
import bpy,bmesh,struct,json,gzip
from pathlib import Path
from mathutils import Vector
scene=bpy.context.scene
assert 'Frostline' in scene.name
root=Path.cwd()
file=root/'public/viewmodel/arsenal.mesh'
raw=gzip.decompress(file.read_bytes())
p=4+struct.unpack_from('<I',raw)[0]
h=json.loads(raw[4:p])
keep=[];data=[]
for g in h['groups']:
 part,kind,n,c=g
 size=n*22+c*(2 if n<=65535 else 4)
 if part not in ('rail','railCell'):
  keep.append(g);data.append(raw[p:p+size])
 p+=size
assert p==len(raw)
# The old Summit decal sits over the Frostline action.
h['decals']=[d for d in h['decals'] if d['id']!='rail']
def inspection_only(o):
 return o.users_collection[0].name.startswith('02') or o.name.split('.')[0] in ('Rear lens','Front lens')
def simplify(obj):
 name=obj.name.split('.')[0]
 me=obj.data.copy()
 # Circular parts have either two solid ends or four concentric rings.
 if any(p.use_smooth for p in me.polygons) or name in ('Focus grip','Turret grip'):
  rings=4 if all(len(p.vertices)==4 for p in me.polygons) else 2
  n=len(me.vertices)//rings
  limit=6 if max(obj.dimensions)<1.8 else 10 if max(obj.dimensions)<5 else 14
  if obj.name.startswith(('Sight body','Eye cup ring','Rear lens','Band','Bell','Objective')):
   limit=40 if obj.location.x < -6 else 20
  if obj.name.startswith(('Focus grip','Turret grip')):limit=4
  if n<=limit:return me
  # Subsample complete loops to keep the bore circular and retain cap normals.
  loop=[round(i*n/limit) for i in range(limit)]
  vertices=[me.vertices[j*n+i].co.copy() for j in range(rings) for i in loop]
  faces=[]
  for j in range(4 if rings==4 else 1):
   for i in range(limit):
    k=(i+1)%limit;p=j*limit;q=((j+1)%4)*limit
    faces.append((p+i,p+k,q+k,q+i))
  if rings==2:faces.extend([list(range(limit)),list(range(limit,2*limit))])
  me.clear_geometry()
  me.from_pydata(vertices,[],faces)
  bm=bmesh.new();bm.from_mesh(me)
  bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
  bm.to_mesh(me);bm.free()
  for poly in me.polygons:poly.use_smooth=poly.index//limit in (0,2)
  me.update()
  return me
 bm=bmesh.new()
 bm.from_mesh(me)
 # Preserve silhouettes of the large optic rings and remove tessellation on small hardware.
 longest=max(obj.dimensions)
 angle=.31 if longest>4 else .54 if longest>1.6 else .84
 if inspection_only(obj):angle=.92
 bmesh.ops.dissolve_limit(bm,angle_limit=angle,verts=list(bm.verts),edges=list(bm.edges))
 bm.to_mesh(me)
 bm.free()
 me.update()
 me.calc_loop_triangles()
 return me
batches={}
first=None
for obj in sorted(scene.objects,key=inspection_only):
 name=obj.name.split('.')[0]
 if obj.type!='MESH' or name in ('Lens tint','Slider knurl','Coil wind','Ferrule ridge','Adjustment grooves','Dial scallop'):continue
 me=simplify(obj);me.calc_loop_triangles()
 mat=me.materials[0]
 f=list(mat['finish'])
 f[-1]=min(f[-1],155)
 if 'Sapphire' in mat.name:f[:3]=[35,115,158]
 if 'Panel' in mat.name:f[:3]=[94,255,255]
 group='railCell' if obj.users_collection[0].name.startswith('05') else 'rail'
 cols,idx=batches.setdefault(group,([bytearray() for i in range(7)],[]))
 if inspection_only(obj) and first is None:first=len(idx)
 table={}
 world=obj.matrix_world.copy()
 if obj.users_collection[0].name.startswith('04'):
  # Compact the game optic around the top rail while keeping its mounts seated.
  from mathutils import Matrix
  pivot=Vector((4,0,7.5))
  world=Matrix.Translation(pivot)@Matrix.Diagonal((.90,.76,.76,1))@Matrix.Translation(-pivot)@world
 rotation=world.to_3x3().inverted().transposed()
 for t in me.loop_triangles:
  for loop in t.loops:
   v=me.loops[loop].vertex_index
   a,b,c=(rotation@me.corner_normals[loop].vector).normalized()
   norm=tuple(round(j*127) for j in (-b,c,-a))
   x,y,z=world@me.vertices[v].co
   # Preserve the original grip, muzzle and cartridge feed height.
   z-=2.85
   u,w=((x,z) if abs(b)>abs(c) else (x,y)) if abs(a)<max(abs(b),abs(c)) else (y,z)
   uv=(round(u*158),round(w*158))
   k=v,norm,uv
   if k not in table:
    table[k]=len(cols[0])//6
    pos=tuple(round(j*360) for j in (-y,z,-x))
    for col,chunk in zip(cols,[struct.pack('<3h',*pos),struct.pack('<3b',*norm),struct.pack('<2h',*uv),bytes(f[:3]),bytes(f[3:]),bytes([160 if max(map(abs,norm))<122 else 24]),bytes([215 if c<-.5 else 252])]):col.extend(chunk)
   idx.append(table[k])
 bpy.data.meshes.remove(me)
for group,(cols,idx) in batches.items():
 n=len(cols[0])//6
 keep.append([group,'cerakote',n,len(idx)])
 data.append(b''.join(cols)+struct.pack('<'+str(len(idx))+('H' if n<=65535 else 'I'),*idx))
 print(group,n,len(idx)//3)
h['groups']=keep
h.setdefault('firstPersonIndices',{})['rail']=first
print('first person body',first//3)
header=json.dumps(h,separators=(',',':')).encode()
file.write_bytes(gzip.compress(struct.pack('<I',len(header))+header+b''.join(data),mtime=0))
print(file.stat().st_size)
