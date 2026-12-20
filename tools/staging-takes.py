"""Bake ASTRA's hand-keyed ready and inspection gestures in Blender.
blender --background --factory-startup --disable-autoexec --python-exit-code 1 --python tools/staging-takes.py
Location channels give the weight shift in metres. Euler channels use radians.
The renderer solves wrists and digits after blending this layer.
"""
from pathlib import Path
import json
import bpy

assert bpy.app.background
scene = bpy.context.scene
scene.render.fps = 24
tables = {}


def gesture(name, frames):
    control = bpy.data.objects.new(name, None)
    scene.collection.objects.link(control)
    control.rotation_mode = 'ZYX'
    for t, x, y, z, roll, yaw, pitch in frames:
        control.location = (x, y, z)
        control.rotation_euler = (roll, yaw, pitch)
        control.keyframe_insert(data_path='location', frame=t)
        control.keyframe_insert(data_path='rotation_euler', frame=t)
    table = tables[name] = []
    for frame in range(frames[-1][0] + 1):
        scene.frame_set(frame)
        table.append([round(n, 5) for n in (*control.location, *control.rotation_euler)])


rest = (0, 0, 0, 0, 0, 0, 0)
gesture('inspect', [
    rest,
    (4, -.004, -.006, .005, -.026, -.018, -.02),
    (12, .004, .002, .002, .07, .054, -.021),
    (18, -.007, .009, -.006, .046, -.037, .043),
    (25, -.009, -.004, .002, -.026, -.068, .016),
    (28, -.005, .002, 0, .004, -.052, .008),
    (30, -.004, .009, -.004, .024, -.017, .017),
    (33, 0, .001, 0, .063, .033, -.018),
    (38, .004, .008, .008, .023, .058, -.026),
    (45, *rest[1:]),
])
gesture('brace', [
    rest,
    (5, .003, -.008, 0, -.027, .018, -.027),
    (11, -.006, .004, .007, .043, -.067, .017),
    (14, -.004, .012, -.005, .064, -.072, .033),
    (16, -.004, .003, .004, .035, -.048, .007),
    (21, -.009, .008, .005, -.01, -.015, .033),
    (29, .003, -.004, .003, -.025, .021, -.009),
    (37, *rest[1:]),
])
gesture('lower', [
    rest,
    (4, .004, .007, 0, .02, -.016, .025),
    (9, -.002, -.006, .008, -.037, -.108, -.036),
    (15, -.006, 0, .009, -.084, -.178, -.042),
    (20, .003, .01, -.004, .015, -.033, .037),
    (22, .003, -.003, .002, -.02, .012, .004),
    (24, *rest[1:]),
])
path = Path(__file__).resolve().parents[1] / 'src/staging/gestures.js'
with path.open('w', encoding='utf-8', newline='\n') as out:
    out.write('// Baked with Blender by tools/staging-takes.py at 24 Hz.\n')
    for name, table in tables.items():
        out.write('export const ' + name + ' = [\n')
        for row in table:
            out.write('  ' + json.dumps(row, separators=(',', ':')) + ',\n')
        out.write(']\n')
