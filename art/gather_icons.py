"""Render a small, transparent contact sheet for the game picker.
Pivots and colours come from the same Blender models as the playfield.
"""
import bpy
from mathutils import Vector
from pathlib import Path
from math import pi

here=Path(__file__).resolve().parent
bpy.ops.wm.open_mainfile(filepath=str(here/'studio/gather.blend'))
sc=bpy.context.scene
sc.render.engine='CYCLES'
sc.render.threads_mode='FIXED';sc.render.threads=5
sc.cycles.samples=12;sc.cycles.max_bounces=1;sc.cycles.use_denoising=False
sc.view_settings.view_transform='Standard'
sc.world=bpy.data.worlds.new('Indigo fill')
sc.world.color=(.36,.4,.6)
sc.render.film_transparent=True
sc.render.resolution_x=6*208;sc.render.resolution_y=5*208;sc.render.resolution_percentage=100
sc.render.image_settings.file_format='WEBP';sc.render.image_settings.color_mode='RGBA';sc.render.image_settings.quality=95
sc.render.filepath=str(here.parent/'dist/covers/gather.webp')
src={o.name:o for o in sc.objects if o.type=='MESH'}
for o in sc.objects:o.hide_render=True

cam=bpy.data.cameras.new('Picker')
cam.type='ORTHO';cam.ortho_scale=36
sc.camera=view=bpy.data.objects.new('Camera',cam)
sc.collection.objects.link(view)
view.location=(0,-51,26)
view.rotation_euler=(-Vector(view.location)).to_track_quat('-Z','Y').to_euler()
R=view.rotation_euler.to_matrix()
def light(key,xyz,power,col):
    a=bpy.data.lights.new(key,'SUN')
    a.color=col;a.energy=power;a.angle=.29
    b=bpy.data.objects.new(key,a)
    sc.collection.objects.link(b)
    b.location=xyz;b.rotation_euler=(-Vector(xyz)).to_track_quat('-Z','Y').to_euler()
light('Apron',(-.8,-1.4,2.3),2.53,(1,.91,.82))
light('Skylight',(1,-1,1),.97,(.7,.88,1))
light('Back',(.65,1.1,1.5),2.22,(1,.9,.71))

def part(key,x=0,y=0,z=0,scale=1,yaw=0,tilt=0,lean=0,silk=None):
    mesh=src[key].data.copy()
    if silk:
        tint=tuple(int(silk[i:i+2],16)/255 for i in (0,2,4))
        for v in mesh.color_attributes['Tint'].data:
            r,g,b,_=v.color_srgb
            if min(r,g,b)>.65 and max(r,g,b)-min(r,g,b)<.29:
                v.color_srgb=(r*tint[0],g*tint[1],b*tint[2],1)
    o=bpy.data.objects.new(key+' icon',mesh)
    sc.collection.objects.link(o)
    o.location=(x,-z,y);o.rotation_euler=(tilt,lean,yaw)
    o.scale=(scale,)*3
    return o

def draw(slot,*objects):
    bpy.context.view_layer.update()
    points=[R.transposed()@(m.matrix_world@p.co) for m in objects for p in m.data.vertices]
    x,y,z=[(min(c)+max(c))*.5 for c in zip(*points)]
    span=max(max(c)-min(c) for c in list(zip(*points))[:2])
    factor=5.48/span
    dx=R@Vector((6*(slot%6-2.5),6*(2-slot//6),0))
    for m in objects:
        m.location=(m.location-R@Vector((x,y,z)))*factor+dx
        m.scale*=factor

p=part
draw(0,p('camera',yaw=.47))
draw(1,p('bowl',-.18,tilt=.21),p('soup',-.18,.257,.047,tilt=.21),p('bowl',.32,.34,-.24,.79),p('soup',.32,.545,-.24,.83))
draw(2,p('fan',lean=.35,tilt=-.16))
draw(3,p('mirror',yaw=-.32),p('fan',.55,.36,.56,1.2,lean=.71))
draw(4,p('feastTable',tilt=.36),p('tray',0,1.52,.59,1.88,tilt=.36),p('soup',0,1.81,.69,3.42,tilt=.36))
draw(5,p('carryTable',yaw=-.53),*[p('bowl',i*.704,1.06,i*.42) for i in [-1,0,1]],*[p('soup',i*.704,1.345,i*.42) for i in [-1,0,1]])
draw(6,p('lionHead',yaw=.27,tilt=-.18),p('lionJaw',.03,-.3,.2,1,.27,.182))
draw(7,p('swallow',tilt=-.24,lean=.21))
draw(8,p('ferry',yaw=2.49,tilt=-.29),p('paddle',-.2,1.4,.1,2.1,-.41,lean=.31))
draw(9,p('snow',-.27),p('shovel',.63,-.51,.45,1.31,lean=.26))
draw(10,p('laneWall',yaw=.39),p('wayflag',-.22,1.32,0,1.15,silk='f55e32'))
draw(11,p('letter',tilt=.65,yaw=.18,silk='c73027'),p('brush',.28,-.34,.79,1.06,lean=.58))
draw(12,p('paperLamp',yaw=.11),p('fan',.57,.23,.21,.954,lean=.69))
draw(13,p('balance',yaw=.297),p('beam',0,3.08,0,yaw=.297,lean=.12),
        p('pan',-3.61,1.228,1.08),p('pan',3.61,.37,-1.08),p('sachet',3.61,.61,-1.08,1.19,silk='fa4c39'))
draw(14,p('seal',yaw=-.41,tilt=.2))
draw(15,p('stove'),p('bowl',y=1.03,scale=1.77),p('soup',y=1.49,scale=1.81),p('ladle',.184,1.62,.357,1.32,-.54,tilt=.36))
draw(16,p('ladder',yaw=.47,lean=.188),p('basin',.75,.02,.72,1.53),p('water',.75,.442,.72,1.53))
draw(17,p('parcel',-.4,0,.07,yaw=.314),p('switch',.39,0,-.23,.89),p('lever',.44,.36,-.26,1.01,lean=.39,silk='de3932'))
draw(18,p('lid',tilt=.49,lean=-.51))
draw(19,p('silkFish',yaw=.91,tilt=-.46,lean=.2))
draw(20,p('stoneTile',tilt=.42,yaw=-.31),*[p('petal',0,.29,.22,1,i*pi/2,tilt=.46,silk='cb2d34') for i in range(3)],p('brush',1.21,.24,.59,1.48,lean=.19))
draw(21,p('silkBall',yaw=.47,tilt=.17,lean=-.316))
draw(22,p('curlingStone',yaw=.46,silk='ed502c'))
draw(23,p('magpie',yaw=.55),p('wing',.14,.0,0,1,.55,lean=-.41),p('wing',-.14,0,0,1,.55+pi,lean=.41))
draw(24,p('dragonMask',yaw=-.46,tilt=-.18,silk='27a78f'))
draw(25,p('luckyCat',yaw=.18,tilt=-.14))
draw(26,p('safe',yaw=.31),p('coin',.14,1.69,0,.84,0,.82),p('coin',.93,.07,.63,.73))
draw(27,p('present',yaw=-.48,silk='ef4737'))
draw(28,p('stall',yaw=.43,silk='2a8d9f'))
draw(29,p('lampTower',yaw=-.32),p('towerLight',yaw=-.32,silk='ffab38'))
bpy.ops.render.render(write_still=True)
