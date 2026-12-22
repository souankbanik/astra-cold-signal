"""Export the edited Kestrel scene from Blender to ASTRA's existing mesh pack.
Set ROOT to the repository folder, open art/Kestrel-M4-Summit.blend and run
this script in Blender. Then run qa/viewmodel/catalog.mjs against Vite.
"""
import bpy,struct,json,gzip
from pathlib import Path
from mathutils import Vector
scene=bpy.context.scene
assert scene.name.startswith('ASTRA | Kestrel')
scene.unit_settings.scale_length=.01
root=Path(ROOT)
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
assert p==len(raw),(p,len(raw))
batches={}
bpy.context.view_layer.update()
def rear(obj):
 return obj.name.split('.')[0] in ('Cheek pad','Riser','Comb','Comb inset','Butt rib','Shoulder','Shoulder gusset','Brace','Stop')
first=None
for obj in sorted(scene.objects,key=rear):
 me=obj.data;me.calc_loop_triangles()
 f=list(me.materials[0]['finish'])
 group='railCell' if obj.users_collection[0].name.startswith('05') else 'rail'
 kind='led' if me.materials[0].name.startswith('K4 / Lamp') else 'cerakote'
 cols,idx=batches.setdefault((group,kind),([bytearray() for i in range(7)],[]))
 if rear(obj) and first is None:first=len(idx)
 table={}
 for t in me.loop_triangles:
  a,b,c=(obj.matrix_world.to_3x3().inverted().transposed()@t.normal).normalized()
  norm=tuple(round(i*127) for i in (-b,c,-a))
  for i in t.vertices:
   if obj.name.startswith(('Optic','Shroud','Barrel','Brake ring')) and abs(a)<.9:
    v=me.vertices[i].co
    d=(obj.matrix_world.to_3x3().inverted().transposed()@Vector((0,v.y,v.z))).normalized()
    if d.dot(Vector((a,b,c)))<0:d.negate()
    norm=tuple(round(j*127) for j in (-d.y,d.z,0))
   k=i,norm
   if k not in table:
    table[k]=len(cols[0])//6
    x,y,z=obj.matrix_world@me.vertices[i].co
    pos=tuple(round(j*360) for j in (-y,z,-x))
    # Project every face on its dominant plane to avoid streaks.
    u,v=((x,z) if abs(b)>abs(c) else (x,y)) if abs(a)<max(abs(b),abs(c)) else (y,z)
    uv=(round(u*224),round(v*224))
    for col,chunk in zip(cols,[struct.pack('<3h',*pos),struct.pack('<3b',*norm),struct.pack('<2h',*uv),bytes(f[:3]),bytes(f[3:]),bytes([190 if max(map(abs,norm))<122 else 30]),bytes([226 if c<-.5 else 252])]):col.extend(chunk)
   idx.append(table[k])
for (group,kind),(cols,idx) in batches.items():
 n=len(cols[0])//6
 keep.append([group,kind,n,len(idx)])
 data.append(b''.join(cols)+struct.pack('<'+str(len(idx))+('H' if n<=65535 else 'I'),*idx))
 print(group,kind,n,len(idx)//3)
h['groups']=keep
h['firstPersonIndices']={'rail':first}
print('first person',first//3)
header=json.dumps(h,separators=(',',':')).encode()
file.write_bytes(gzip.compress(struct.pack('<I',len(header))+header+b''.join(data),mtime=0))
print(file.stat().st_size)
