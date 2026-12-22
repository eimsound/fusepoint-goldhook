"""Render the actual .blend meshes in colour and with a topology overlay.
Run from the project root with blender -b -t 6 --python-exit-code 1 -P art/proof.py.
"""
import bpy, os, base64, tempfile, sys
from math import pi
from pathlib import Path
from mathutils import Vector
here=Path(__file__).resolve().parent
output=Path(os.environ.get('PROOF_OUT',str(here.parent/'docs/shots')))
output.mkdir(parents=True,exist_ok=True)

def preview(key,arrangement,name,span,tilt,w,h,spin=0):
    bpy.ops.wm.open_mainfile(filepath=str(here/'studio'/(key+'.blend')))
    sc=bpy.context.scene
    sc.render.engine='CYCLES'
    sc.cycles.samples=1
    sc.cycles.use_denoising=False
    sc.cycles.max_bounces=0
    sc.cycles.pixel_filter_type='BOX'
    sc.render.filter_size=.01
    sc.view_settings.view_transform='Standard'
    sc.world=bpy.data.worlds.new('Periwinkle')
    sc.world.color=(.44,.446,.682)
    sc.render.film_transparent=name.startswith('icon-')
    sc.render.resolution_x=w
    sc.render.resolution_y=h
    sc.render.resolution_percentage=100
    sc.render.image_settings.file_format='PNG'
    sc.render.dither_intensity=0
    sc.render.filepath=str(output/(name+'.png'))
    src={o.name:o for o in sc.objects if o.type=='MESH'}
    for o in sc.objects:o.hide_render=True
    for label,x,z,angle,scale,wire in arrangement:
        obj=bpy.data.objects.new(label+' study',src[label].data.copy())
        sc.collection.objects.link(obj)
        obj.location=(x,0,z)
        obj.scale=(scale,)*3
        obj.rotation_euler[2]=angle+(-pi/2 if key in ['cast','beast'] else 0)
        mat=obj.data.materials[0].copy()
        obj.data.materials[0]=mat
        n=mat.node_tree.nodes
        link=mat.node_tree.links.new
        source=next(a for a in n if a.type=='BSDF_PRINCIPLED').inputs['Base Color'].links[0].from_socket
        if wire:
            line=n.new('ShaderNodeWireframe')
            line.use_pixel_size=True
            line.inputs['Size'].default_value=1.15
            mix=n.new('ShaderNodeMixRGB')
            link(line.outputs[0],mix.inputs[0])
            faded=n.new('ShaderNodeMixRGB')
            faded.inputs[0].default_value=.69
            link(source,faded.inputs[1])
            faded.inputs[2].default_value=(.7,.805,1,1)
            link(faded.outputs[0],mix.inputs[1])
            mix.inputs[2].default_value=(.065,.026,.135,1)
            source=mix.outputs[0]
        em=n.new('ShaderNodeEmission')
        link(source,em.inputs[0])
        link(em.outputs[0],next(a for a in n if a.type=='OUTPUT_MATERIAL').inputs[0])
    camera=bpy.data.cameras.new('Orthographic')
    camera.type='ORTHO'
    camera.ortho_scale=span
    sc.camera=cam=bpy.data.objects.new('Camera',camera)
    sc.collection.objects.link(cam)
    cam.location=(0,-26,26*tilt)
    cam.rotation_euler=(-Vector(cam.location)).to_track_quat('-Z','Y').to_euler()
    if spin:
        folder=Path(os.environ['TURNTABLE'])
        folder.mkdir(parents=True,exist_ok=True)
        for frame in range(spin):
            for o in sc.objects:
                if o.type=='MESH' and not o.hide_render:
                    o.rotation_euler[2]=-pi/2 + 2*pi*frame/spin
            sc.render.filepath=str(folder/('%03d.png'%frame))
            bpy.ops.render.render(write_still=True)
    else:
        bpy.ops.render.render(write_still=True)

def party_proof():
    preview('party',[(k,x,z,a,s,False) for k,x,z,a,s in [
        ('playhouse',-4.49,-.55,-.29,.627),('raceGate',1.83,-.284,-1.06,1.314),
        ('tower',6.32,-.46,-.31,1),('gun',6.32,2.21,-.55,1.18),
        ('treasure',-6.43,-4.52,-.32,1.59),('tangyuan',-3.14,-3.29,-.96,1.38),
        ('horse',.39,-4.78,-.19,1.51),('guard',3.54,-4.56,-.97,1.65),('carp',7.08,-3.06,.42,1.01)]],
        'party-pieces',18.54,.25,972,660)
    preview('party',[(k,x,z,a,s,w) for k,x,z,a,s,w in [
        ('tower',-4.99,-2.77,-.44,.97,False),('gun',-4.99,-.21,-1.06,1.2,False),
        ('tower',-1.68,-2.77,-.44,.97,True),('gun',-1.68,-.21,-1.06,1.2,True),
        ('guard',1.34,-1.07,-1,1.67,False),('runner',4.49,-1.09,-1.12,1.45,False)]],
        'party-fort',13.1,.18,972,462)

party_proof()
if os.environ.get('ONLY_PARTY'):
    sys.exit(0)

for name,pair in [('oc-mesh',['twintail','braid']),('cast-mesh',['deepseek','gemini'])]:
    preview('cast',[(k,x, .07-i*1.86,a,1,wire) for i,k in enumerate(pair)
                     for x,a,wire in [(-2.04,-.22,False),(0,-.79,True),(2.04,2.54,False)]],
            name,6.15,.056,1002,616)
preview('town',[(k,x,z,a,s,False) for k,x,z,a,s in [
  ('bell',-6.22,.21,-.53,.63),('home',-.42,.85,.58,.71),('balcony',5.69,.34,-.54,.60),
  ('vermilion',-6.1,-5,-.57,1.13),('gate',-.26,-5,.36,.73),('indigo',5.66,-5,.58,1.13)]],
  'snow-town',18,.39,936,614)

preview('beast',[('nian',-5.65,-2.25,-.26,1,False),('nian',0,-2.25,-1.17,1,True),('nian',5.87,-2.25,2.49,1,False)],
        'lion',17.9,.155,1074,354)
preview('town',[(k,x,z,a,s,False) for k,x,z,a,s in [
 ('fish',-2.99,.69,.51,3.35),('bun',-.861,.655,-.4,2.85),('wine',1.04,.6,-.3,2.68),('orange',2.87,.62,-.51,2.77),
 ('gift',-2.96,-1.86,-.56,3.11),('pig',-.25,-1.82,-.64,2.14),('duck',2.64,-1.89,-.5,2.59)]],
 'wares',8.65,.38,890,497)

preview('town',[(k,x,-.83,-1.07,.94,False) for k,x in [
    ('porkKing',-2.62),('prawnKing',-.893),('pepperKing',.88),('chef',2.62)]],
    'army',7.16,.16,1024,342)

if os.environ.get('TURNTABLE'):
    order='twintail braid deepseek gemini claude grok gpt qwen kimi glm dou naiwa'.split()
    preview('cast',[(k,(i%4-1.5)*2.11,(1-i//4)*1.92-.845,0,1,False)
          for i,k in enumerate(order)],'turntable',8.71,.053,832,568,spin=96)

# Pre-render the face buttons. Never photograph a texture still loading on the GPU.
bpy.ops.wm.open_mainfile(filepath=str(here/'studio/cast.blend'))
keys=sorted(o.name for o in bpy.context.scene.objects if o.type=='MESH')
with tempfile.TemporaryDirectory() as tmp:
    output=Path(tmp)
    imgs={}
    for k in keys:
        preview('cast',[(k,0,-1.11 if k!='naiwa' else -1.06,-.10,1,False)],'icon-'+k,1.23,.075,76,76)
        imgs[k]=base64.b64encode((output/('icon-'+k+'.png')).read_bytes()).decode()
    import json
    (here.parent/'dist/js/art/heads.js').write_text('// Rendered in Blender by art/proof.py\nexport const heads='+json.dumps(imgs,separators=(',',':'))+'\n')
