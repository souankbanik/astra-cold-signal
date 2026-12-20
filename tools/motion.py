"""Bake small upper-body deltas with Blender 5.2.

blender --background --factory-startup --disable-autoexec --python-exit-code 1 \
    --python tools/motion.py -- /path/to/Guns.zip

Only the selected ranges of the Rokoko rifle idles are used. Existing animation
in the user's Blender session must never be touched, hence background only.
"""
import math
from pathlib import Path
import sys
import tempfile
import zipfile

import bpy
import numpy as np
from mathutils import Matrix


OUTPUT = Path(__file__).resolve().parents[1] / "src/staging/motion.js"
MARKER = "// Baked by tools/motion.py"
# Source frames, inclusive. Cut the reference pose and the later walks/turns.
TAKES = [("Medium", 377, 761), ("Light", 49, 481), ("Heavy", 58, 334)]
OVERLAP = 36   # 1.5 s at 24 fps
STRIDE = 2    # 12 Hz storage after low-pass filtering
TO_Y_UP = Matrix.Rotation(-math.pi / 2, 4, "X")


def unwrap(rotations):
    """Center each channel in its parent space, discarding the source rest pose."""
    reference = rotations[0]
    vectors = []
    for rotation in rotations:
        delta = rotation @ reference.inverted()
        if delta.w < 0:
            delta.negate()
        vectors.append(delta.to_exponential_map()[:])
    return np.array(vectors)


def bake(path, start, end):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.wm.fbx_import(filepath=str(path))
    scene = bpy.context.scene
    armature = next(o for o in scene.objects if o.type == "ARMATURE")
    assert scene.render.fps == 24 and bpy.data.actions[0].frame_range[1] >= end
    assert abs(armature.scale.x - .01) < 1e-5
    space = TO_Y_UP @ armature.matrix_world
    offsets, chest, head, left, right = [], [], [], [], []

    def pose(key):
        return space @ armature.pose.bones["mixamorig:" + key].matrix

    for frame in range(start, end + 1):
        scene.frame_set(frame)
        upper = pose("Spine2").to_quaternion()
        offsets.append(pose("Spine").translation[:])
        chest.append(upper)
        for channel, key in [(head, "Head"), (left, "LeftShoulder"), (right, "RightShoulder")]:
            channel.append(upper.inverted() @ pose(key).to_quaternion())

    # Collapse the torso chain into Spine. The neck/head track is relative to
    # Spine2 to avoid double-counting chest rotation. Keep the legs planted.
    signal = np.hstack([np.array(offsets), *map(unwrap, [chest, head, left, right])])
    signal -= signal.mean(axis=0)
    gains = np.array([.14, .55, .21] + [.24]*3 + [.31]*3 + [.68]*6)
    signal *= gains
    signal[:, :3] = .011 * np.tanh(signal[:, :3] / .011)

    # Crossfade the last and first 36 frames with continuous velocity.
    blend = np.linspace(0, 1, OVERLAP + 1)[:, None]
    blend = blend**3 * (10 + blend * (-15 + 6 * blend))
    signal[:OVERLAP+1] = signal[-OVERLAP-1:] * (1 - blend) + signal[:OVERLAP+1] * blend
    signal = signal[:-OVERLAP-1]
    assert len(signal) % STRIDE == 0
    taps = np.arange(-6, 7)
    weights = np.exp(-.5 * (taps / 2.1)**2)
    filtered = sum(np.roll(signal, i, axis=0) * w for i, w in zip(taps, weights)) / weights.sum()
    samples = filtered[::STRIDE]
    # Start a loop on a quiet frame near neutral. This also minimizes the
    # velocity change at the boundary between the two linear interpolants.
    error = samples / np.array([.008]*3 + [.04]*3 + [.12]*3 + [.035]*6)
    change = np.roll(error, -1, axis=0) - np.roll(error, 1, axis=0)
    start = np.argmin((error**2 + 3 * change**2).sum(axis=1))
    out = np.rint(np.roll(samples, -start, axis=0) * 10000).astype(int)
    print(path.stem, len(out), "peak displacement mm", np.linalg.norm(out[:, :3], axis=1).max() / 10)
    return "  [\n" + "".join("    " + ",".join(map(str, row)) + ",\n" for row in out) + "  ],\n"


if __name__ == "__main__":
    assert bpy.app.background and "--" in sys.argv
    exported = []
    with tempfile.TemporaryDirectory() as temp, zipfile.ZipFile(sys.argv[sys.argv.index("--")+1]) as archive:
        for name, first, last in TAKES:
            path = Path(temp) / f"Rifle_{name}_mixamo.fbx"
            path.write_bytes(archive.read("Guns/" + path.name))
            exported.append(bake(path, first, last))
    source = OUTPUT.read_text(encoding="utf8").partition(MARKER)[0]
    OUTPUT.write_text(source + MARKER + "\nconst takes = [\n" + "".join(exported) + "]\n", encoding="utf8")
