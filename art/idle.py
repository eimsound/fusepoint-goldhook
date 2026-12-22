"""Bake the game's idle curves on the cast. Run after cast.py with Blender 5.3."""
import json
import os
import subprocess
from math import pi
from pathlib import Path

import bpy
from mathutils import Matrix, Quaternion, Vector

ROOT = Path(__file__).resolve().parents[1]
STUDIO = ROOT/'art'/'studio'
FPS = 30
# Node is only needed at build time. The saved file contains normal editable
# Blender actions and packed textures, without scripts, drivers or network I/O.
SAMPLER = """
import {CAST} from './dist/js/cast.js'
import {sampleIdle,IDLE_NAMES,IDLE_SECONDS} from './dist/js/kit/idle.js'
const fps=Number(process.argv[1])
process.stdout.write(JSON.stringify(CAST.map(({id,name})=>({
  id, label:name+' · '+IDLE_NAMES[id],
  frames:Array.from({length:IDLE_SECONDS*fps+1},(_,f)=>sampleIdle(id,f/fps))
}))))
"""


def curves(action):
    for layer in action.layers:
        for strip in layer.strips:
            for bag in strip.channelbags:
                yield from bag.fcurves


def add_laugh(scene):
    path = ROOT/'dist'/'audio'/'naiwa-laugh.mp3'
    track = scene.sequence_editor_create().strips.new_sound(
        '奶娃 · 捧腹大笑', str(path), 1, scene.frame_start)
    track.sound.pack()
    scene.sync_mode = 'AUDIO_SYNC'
    scene.use_audio = True
    assert track.duration == scene.frame_end-scene.frame_start+1


def bake(scene, cast):
    up = Matrix.Rotation(pi/2, 3, 'X')
    scene.render.fps, scene.render.fps_base = FPS, 1
    scene.frame_start, scene.frame_end = 1, len(cast[0]['frames'])-1
    scene.sync_mode = 'FRAME_DROP'
    scene.name = '全员待机'
    for number, clip in enumerate(cast, 1):
        rig = scene.objects[clip['id']+'.rig']
        assert rig.type == 'ARMATURE' and not rig.animation_data
        action = bpy.data.actions.new(f"{number:02d} · {clip['label']}")
        rig.animation_data_create().action = action
        action.use_cyclic = True
        frames = clip['frames']
        assert frames[0] == frames[-1]
        for key in frames[0]:
            if not any(any(frame[key]) for frame in frames):
                continue
            bone = rig.pose.bones[key]
            bone.rotation_mode = 'QUATERNION'
            # Convert a game-space local rotation to this bone's rest basis.
            # Three's intrinsic XYZ corresponds to qx * qy * qz.
            basis = (bone.bone.matrix_local.to_3x3().inverted() @ up).to_quaternion()
            inverse = basis.inverted()
            for f, frame in enumerate(frames, 1):
                x,y,z = frame[key]
                q = Quaternion((1,0,0),x) @ Quaternion((0,1,0),y) @ Quaternion((0,0,1),z)
                bone.rotation_quaternion = basis @ q @ inverse
                bone.keyframe_insert('rotation_quaternion', frame=f, group=key)
        for curve in curves(action):
            for point in curve.keyframe_points:
                point.interpolation = 'LINEAR'
        print('IDLE', clip['id'], len(frames)-1, 'frames')
    # The closing key lives just past the playback range. The first frame
    # consequently has the same duration as every other frame in the loop.
    scene.frame_set(1)
    for area in bpy.context.screen.areas:
        if area.type == 'VIEW_3D':
            view = area.spaces.active.region_3d
            view.view_rotation = Vector((1,0,.03)).to_track_quat('Z','Y')
            view.view_location = (0,0,.83)
            view.view_distance = 8.55


if __name__ == '__main__':
    clips = json.loads(subprocess.check_output(
        ['node','--input-type=module','-e',SAMPLER,str(FPS)], cwd=ROOT))
    bpy.ops.wm.open_mainfile(filepath=str(STUDIO/'cast.blend'), use_scripts=False)
    bpy.context.preferences.filepaths.save_version = 0
    bake(bpy.context.scene, clips)
    add_laugh(bpy.context.scene)
    bpy.ops.wm.save_as_mainfile(filepath=str(STUDIO/'cast-idle.blend'), compress=True)
    if os.environ.get('GLB'):
        # Include the repeated key at exactly 8.0 seconds for interpolating
        # players. Keep each rig's action separate when exporting all twelve.
        # Blender's unsampled glTF exporter retains the one-frame offset.
        # Shift only the export copy, after the editable project has been saved.
        bpy.context.scene.frame_start = 0
        for action in bpy.data.actions:
            for curve in curves(action):
                for point in curve.keyframe_points:
                    point.co.x -= 1
                curve.update()
        bpy.context.scene.frame_set(0)
        bpy.ops.export_scene.gltf(
            filepath=str(STUDIO/'cast-idle.glb'), export_format='GLB',
            export_yup=True, export_vertex_color='ACTIVE', export_cameras=False,
            export_animations=True, export_animation_mode='ACTIONS',
            export_anim_single_armature=False, export_anim_slide_to_zero=True,
            export_frame_range=False, export_def_bones=False,
            export_force_sampling=False)
