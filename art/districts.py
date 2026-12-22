"""Stage three editable combat layouts in Blender using the game's transforms.
Run after lantern.py. Set PREVIEWS=1 for orthographic review renders.
"""
from pathlib import Path
import sys, subprocess, json, os, math
from math import cos, sin, pi
import bpy
from mathutils import Vector
DIR=Path(__file__).resolve().parent
sys.path.insert(0,str(DIR))
from studio import OUT,reset
reset()
maps=json.loads(subprocess.check_output(['node',str(DIR/'layout.mjs')],cwd=DIR.parent).decode('utf8'))
keys={'paperLight'}|{p['name'] for m in maps for k in ('playable','horizon') for p in m[k]}
assets={}
for src in ['lantern','town']:
    with bpy.data.libraries.load(str(OUT/(src+'.blend')),link=False) as (lib,load):
        load.meshes=[k for k in lib.meshes if k in keys]
    assets.update({mesh.name:mesh for mesh in load.meshes})
assert keys<=assets.keys(),keys-assets.keys()
def colour(hexcode):
    return tuple((int(hexcode[k:k+2],16)/255)**2.2 for k in [0,2,4])+(1,)
def material(name,tone):
    key='Pigment '+tone
    mat=bpy.data.materials.get(key)
    if mat:return mat
    mat=bpy.data.materials.new(key)
    mat.diffuse_color=colour(tone)
    if mat.node_tree is None:mat.use_nodes=True
    shader=mat.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value=colour(tone)
    shader.inputs['Roughness'].default_value=.8
    return mat
def group(s,name):
    c=bpy.data.collections.new(name);s.collection.children.link(c)
    return c
def link(c,mesh,name,point):
    o=bpy.data.objects.new(name,mesh);o.location=point;c.objects.link(o)
    return o
def place(c,name,x,y,z,sx=1,sy=1,sz=1,yaw=0):
    o=link(c,assets[name],name,(x,-z,y))
    o.rotation_euler.z=yaw;o.scale=(sx,sz,sy)
    return o
def geo(c,name,verts,faces,colours):
    m=bpy.data.meshes.new(name)
    m.from_pydata(verts,[],faces)
    tint=m.color_attributes.new(name='Tint',type='FLOAT_COLOR',domain='CORNER')
    indices={tone:i for i,tone in enumerate(dict.fromkeys(colours))}
    for tone in indices:m.materials.append(material(name+tone,tone))
    for poly,tone in zip(m.polygons,colours):
        poly.material_index=indices[tone]
        for j in poly.loop_indices:tint.data[j].color=colour(tone)
    return link(c,m,name,(0,0,0))
def panel(c,name,x,y,z,w,d,col):
    return geo(c,name,[(x,y,z),(x+w,y,z),(x+w,y+d,z),(x,y+d,z)],[(0,1,2,3)],[col])
def pavement(c,k):
    tones=[['57657b','505f78','5a7185'],['f1c586','f0c392','e7b781'],['d28475','dd907f','edab90']][k]
    verts=[];faces=[];colors=[]
    for i in range(20):
        for j in range(12):
            x=i*3;y=-j*3;u=len(verts)
            verts.extend([(x,-3+y,0),(x+2.984,y-3,0),(x+2.984,y-.016,0),(x,y-.016,0)])
            faces.append([u,u+1,u+2,u+3]);colors.append(tones[(i*13+j*23+i*j)%3])
    geo(c,'Paving',verts,faces,colors)
    panel(c,'Base',0,-36,-.04,60,36,'3c3446')
    panel(c,'Horizon',-116,-118,-1.72 if not k else -.6,276,228,['183754','d8a76b','a06050'][k])
    for y in [-2,-34]:panel(c,'Boundary',0,y,.016,60,.115,'ffd575')
    for x in [3,57]:
        for i in range(14):panel(c,'Spawn strip',x,-34+i*2.41,.016,.18,1.71,'fff4ce')
def marker(c,name,x,z,r):
    tone='ffce43' if name=='A' else '3edecd'
    vs=[];fs=[]
    for i in range(64):
        a=pi*i/32
        for d in (r-.267,r):vs.append((x+d*cos(a),-z+d*sin(a),.042))
        u=i*2;fs.append((u,u+1,(u+3)%128,(u+2)%128))
    geo(c,'Site '+name,vs,fs,[tone]*64)
    place(c,'paperLight',x,5.95,z)
    lid=[(x,-z,7.08)]
    lid.extend((x+cos(i*pi/16)*1.14,-z+sin(i*pi/16)*1.14,7.08) for i in range(32))
    geo(c,'Cap '+name,lid,[(0,i+1,(i+1)%32+1) for i in range(32)],[tone]*32)
    for i in range(6):
        curve=bpy.data.curves.new('Sign '+name,'FONT')
        curve.body=name;curve.align_x='CENTER';curve.align_y='CENTER'
        curve.size=4.95 if i==0 else 1.29
        curve.extrude=.024;curve.bevel_depth=.008
        curve.materials.append(material('Letter '+name,tone if not i else '91273c'))
        a=i*pi*.5
        label=link(c,curve,'Target '+name,(x-.765*sin(a) if i else x,-z+.765*cos(a) if i else -z,5.95 if i else .045))
        if i==5:
            label.location=(x,-z,7.09);curve.size=1.97
        elif i:label.rotation_euler=(pi*.5,0,pi+a)
def build(k,m):
    s=bpy.context.scene if k==0 else bpy.data.scenes.new(m['name'])
    s.name='0'+str(k+1)+' / '+m['name']
    s['game_id']=m['id']
    s['units_note']='Coordinates in metres. Game X,Y,Z = Blender X,Z,-Y.'
    s.render.engine='CYCLES';s.cycles.samples=5;s.cycles.max_bounces=2;s.cycles.use_denoising=True
    s.render.resolution_x=1280;s.render.resolution_y=810;s.render.resolution_percentage=100
    s.render.image_settings.file_format='PNG';s.view_settings.view_transform='Standard'
    s.world=bpy.data.worlds.new('Soft sky')
    if s.world.node_tree is None:s.world.use_nodes=True
    sky=s.world.node_tree.nodes.get('Background')
    sky.inputs['Color'].default_value=(.63,.734,.944,1);sky.inputs['Strength'].default_value=.82
    groupA=group(s,'01 · 场地与路线')
    groupB=group(s,'02 · 建筑与掩体')
    groupC=group(s,'03 · 灯笼与索具')
    groupD=group(s,'04 · 远景')
    groupE=group(s,'05 · 目标点')
    groupF=group(s,'06 · 灯光和相机')
    pavement(groupA,k)
    for p in m['playable']:
        place(groupC if p['name'] in ['mooring','silkLights','beacon','guyline'] else groupB,**p)
    for p in m['horizon']:place(groupD,**p)
    for p in m['sites']:marker(groupE,**p)
    sun=bpy.data.lights.new('Festival Sun','SUN');sun.energy=2.15;sun.color=(1,.82,.64);sun.angle=.17
    lamp=link(groupF,sun,'Sun',(-25,-24,40));lamp.rotation_euler=(.52,-.49,.22)
    data=bpy.data.cameras.new('Atlas');data.type='ORTHO';data.ortho_scale=77
    camera=link(groupF,data,'Atlas',(36,-59,74))
    camera.rotation_euler=(Vector((30,-18,1))-camera.location).to_track_quat('-Z','Y').to_euler()
    s.camera=camera
    s.render.filepath='//../../docs/shots/atlas-'+m['id']+'.png'
    return s
scenes=[build(i,m) for i,m in enumerate(maps)]
for a in bpy.context.screen.areas:
    if a.type!='VIEW_3D':continue
    space=a.spaces.active
    space.shading.type='SOLID';space.shading.light='STUDIO';space.shading.color_type='VERTEX'
    space.overlay.show_overlays=False
    view=space.region_3d;view.view_perspective='ORTHO'
    view.view_rotation=scenes[0].camera.rotation_euler.to_quaternion()
    view.view_location=(30,-18,1);view.view_distance=58
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'districts.blend'),compress=True)
if os.environ.get('PREVIEWS'):
    for s in scenes:
        bpy.ops.render.render(write_still=True,scene=s.name)
