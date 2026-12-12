"""Offline ray-traced contact shadow bake for the ARC-7 mesh.
Install embreex into .cache with 'python -m pip install --target .cache --no-deps embreex'.
"""
import sys
from pathlib import Path
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent / ".cache"))
from embreex import mesh_construction, rtcore_scene

path = Path(sys.argv[1])
samples = int(sys.argv[2])
with path.open("rb") as file:
    count, faces = np.fromfile(file, np.uint32, 2)
    positions = np.fromfile(file, np.float32, int(count)*3).reshape(-1,3)
    normals = np.fromfile(file, np.float32, int(count)*3).reshape(-1,3)
    indices = np.fromfile(file, np.int32, int(faces)*3).reshape(-1,3)

world = rtcore_scene.EmbreeScene()
surface = mesh_construction.TriangleMesh(world, positions, indices)
origin = positions + normals*.012
# Cosine-weighted integration of the visible hemisphere using a spherical Fibonacci grid.
# Shared directions keep shadows smooth across UV and profile seams.
vis = np.zeros(len(origin), np.float32)
weight = np.zeros(len(origin), np.float32)
for i in range(samples):
    y = 1-2*(i+.5)/samples
    a = i*np.pi*(3-np.sqrt(5))
    r = np.sqrt(1-y*y)
    direction = np.array([r*np.cos(a),y,r*np.sin(a)],dtype=np.float32)
    lambert = (normals*direction).sum(1)
    mask = lambert > .02
    rays = origin[mask]
    towards = np.repeat(direction[None,:],len(rays),axis=0)
    d = world.run(rays,towards,query='DISTANCE')
    occ = .61*np.exp(-d/1.3)+.39*np.exp(-d/8)
    vis[mask] += (1-occ)*lambert[mask]
    weight[mask] += lambert[mask]

ao = np.clip(vis/np.maximum(weight,1e-5),0,1)
print("Baked %d ray directions, median sky visibility %.2f" % (samples,np.median(ao)))
(ao*255).astype(np.uint8).tofile(path)
