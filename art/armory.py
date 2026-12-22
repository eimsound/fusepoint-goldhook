"""Fusepoint black iron armoury. Run blender -b -t 4 -P art/armory.py.
One collection per item. Work in millimetres, grip at the local origin.
Author in Blender Z up and export the evaluated bevel geometry in game Y up.
"""
from pathlib import Path
from math import sin,cos,pi
import bpy, mathutils, base64, struct, json, re, sys
from collections import defaultdict
ROOT=Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
scene=bpy.context.scene
scene.view_settings.view_transform='Standard'
out={}
materials={}
C='dde5ed';N='222731';K='10141b';G='aab7c5';D='3e4856';M='7d8b98';L='90e4eb'
def material(c):
    if c not in materials:
        mat=bpy.data.materials.new(c)
        mat.diffuse_color=tuple((v/255)**2.2 for v in bytes.fromhex(c))+(1,)
        mat.roughness=.4
        mat.metallic=.24
        materials[c]=mat
    return materials[c]

def poly(points,width,c,y=0,part='body',fillet=True):
    dest=chunks[part,fillet]
    vs,fs,cs=dest
    start=len(vs); n=len(points)
    if sum(x*w-z*u for (x,z),(u,w) in zip(points,points[1:]+points[:1]))<0: points=points[::-1]
    for sign in (-1,1):
        vs.extend((x,y+sign*width/2,z) for x,z in points)
    fs.extend([list(range(start,start+n)), list(reversed(range(start+n,start+n*2)))])
    for i in range(n):
        j=(i+1)%n
        fs.append([start+i,start+i+n,start+j+n,start+j])
    cs.extend([c]*(2+n))
def box(x,z,l,h,w,c,y=0,part='body',fillet=True):
    a=x-l/2;b=x+l/2;u=z-h/2;v=z+h/2
    poly([(a,u),(b,u),(b,v),(a,v)],w,c,y,part,fillet)
def tube(a,b,z,r,c,inner=0,part='body',vert=False,side=0,n=12):
    vs,fs,cs=chunks[part,False]
    base=len(vs)
    for x,d in [(a,r),(b,r),(b,inner),(a,inner)] if inner else [(a,r),(b,r)]:
        for i in range(n):
            angle=(i+.5)*2*pi/n
            v=side+sin(angle)*d
            vs.append((z+cos(angle)*d,-v,x) if vert else (x,v,z+cos(angle)*d))
    for k in range(4 if inner else 1):
        f=base+n*k;e=base+n*((k+1)%4)
        for i in range(n):
            j=(i+1)%n
            fs.append([f+i,e+i,e+j,f+j]);cs.append(K if k==2 else c)
    if not inner:
        fs.extend([list(range(base,base+n)),list(reversed(range(base+n,base+2*n)))])
        cs.extend([c,c])
def diamond(x,z,r,width,color):
    poly([(x-r,z),(x,z+r*.7),(x+r,z),(x,z-r*.7)],width,color,fillet=False)
def grip(shift=0):
    poly([(-34,34),(32,28),(-8,-117),(-60,-110)],40,N)
    poly([(-24,9),(10,7),(-14,-99),(-51,-94)],42,A)
    for i in range(4):box(-20-i*4,-35-i*14,24,4,43,D,fillet=False)
    box(32,-25,67,7,17,D)
    poly([(54,-26),(63,-26),(76,24),(65,23)],17,D)
    poly([(30,22),(40,22),(30,-5),(39,-13),(28,-11),(23,1)],11,G)
def reticle(x,z=121):
    box(x,(80+z-19)/2,27,z-99,38,N)
    tube(x-12,x+12,z,25,N,20)
    tube(x-13,x-9,z,24,G,21)
    box(x,z-20,9,4,9,L)
def optic(x,z):
    for a in [x-54,x+54]:
        box(a,99,28,42,40,N);tube(a-9,a+9,z,28,D)
    tube(x-126,x+133,z,23,N)
    for a,b in [(x-162,x-89),(x+85,x+175)]:
        tube(a,b,z,36,N)
        for i in [a+3,b-7]:tube(i,i+5,z,37,G)
        tube(a-1,b+1,z,29,'335161')
        tube(a-2,a-1,z+6,15,'7cacc0')
    box(x,z,39,55,58,D)
    tube(z+18,z+42,x,19,N,vert=True)
    tube(z+37,z+41,x,20,A,vert=True)
def pistol(id):
    global muzzle,fore,magX,sight
    big=id in ('deagle','r8');small=id in ('p250','cz')
    length={'tec':226,'deagle':201,'r8':228,'dual':181,'five':162,'p2000':154}.get(id,140 if small else 169)
    muzzle=length;fore=12;magX=-34;sight=90 if big else 81
    grip()
    poly([(-63,37),(length-10,38),(length-22,15),(74,7),(-42,16)],40,D)
    if id=='r8':
        tube(-23,59,39,50,D,part='mag',n=8)
        for j in range(6):
            a=j*pi/3;tube(-19,55,39+43*cos(a),7,M,part='mag',side=43*sin(a),n=8)
        box(0,90,128,12,33,N)
        poly([(-46,64),(-81,90),(-85,83),(-64,39)],20,M)
        box(133,53,151,46,39,A);box(-52,45,45,48,40,A,part='bolt')
    else:
        poly([(-59,30),(length-12,30),(length-9,59),(length-28,sight-17),(-46,sight-17),(-63,54)],45 if big else 39,A,part='bolt')
        box(12,47,55,22,41 if not big else 47,D,part='bolt')
        for i in range(5):box(-50+i*6,48,3,24,47 if big else 41,K,part='bolt',fillet=False)
        box(-36,-116,57,12,43,G,part='mag')
        if id in ('cz','five'):box(-36,-132,45,24,34,D,part='mag')
    if id=='tec':
        tube(116,228,52,25,N)
        for i in range(6):box(126+i*16,50,8,16,51,M)
        box(95,-3,54,47,44,D)
        poly([(73,3),(115,3),(122,-139),(77,-145)],32,N,part='mag')
        box(100,-140,49,13,37,M,part='mag');magX=95
    elif id=='deagle':
        poly([(-65,63),(-38,84),(177,84),(197,50),(102,46),(61,59)],52,M,part='bolt')
        poly([(66,59),(161,60),(178,72),(85,74)],54,N,part='bolt')
        poly([(-56,57),(-85,83),(-89,73),(-57,31)],22,D)
        diamond(-25,-42,14,45,G)
    elif id=='dual':
        tube(-22,length,63,11,D)
        poly([(-59,46),(-78,65),(-76,74),(-50,56)],23,M)
        poly([(-30,4),(5,3),(-17,-91),(-50,-91)],44,M)
        diamond(-24,-49,16,46,N)
    elif id=='five':
        poly([(-55,28),(-24,23),(-9,-43),(-24,-114),(-65,-109)],45,D)
        for i in range(4):box(90+i*9,53,4,17,41,M,part='bolt')
    elif id=='cz':
        poly([(71,13),(104,16),(132,-74),(97,-83)],34,N)
        for z in [-54,-38,-22]:box(102-z*.18,z,32,6,36,M)
    elif id=='p2000':
        poly([(-65,22),(59,17),(43,3),(-22,-4),(-42,-64),(-56,-74)],46,M)
        box(-39,-122,63,21,44,N,part='mag')
    elif id=='p250':
        box(90,23,66,24,46,N)
        for i in range(3):box(69+i*14,26,6,15,48,G)
    if id=='usp':
        tube(length,length+147,51,19,N)
        tube(length+11,length+29,51,20,A);muzzle+=147
    tube(length-22,muzzle+4,51,13 if big else 10,D,7)
    for x in [-44,length-30]:
        box(x,sight-12,12,13,10,K);box(x,sight-5,8,4,6,L)
    box(length-48,23,63,6,42,G)
    if id=='glock':box(93,47,90,6,40,C,part='bolt')

def longgun(id,group):
    global muzzle,fore,magX,sight
    smg=group=='smg';sniper=group=='sniper';pump=group=='shotgun';heavy=group=='heavy'
    bull=id in ('aug','famas','p90','mag7');curved=id in ('ak','galil','mp5','mp9','sg','ump')
    wood=id in ('ak','nova','sawed','g3')
    muzzle={'mac':257,'mp9':305,'mp7':324,'p90':369,'mp5':458,'bizon':486,'ump':417,
        'famas':476,'aug':474,'sg':604,'galil':598,'m4s':725,'ak':665,'g3':747,'scar':715,
        'awp':863,'scout':789,'mag7':412,'sawed':441,'xm':687,'nova':761,'m249':735,'negev':660}.get(id,564)
    fore=min(303,int(muzzle*.52));sight=119;magX=-131 if bull else 0 if id in ('mac','mp7','mp9') else 111
    grip()
    stock=-252 if bull else -285 if not smg else -191
    if id not in ('sawed','mac','mp9','mp7'):
        if id=='p90':
            poly([(-250,-78),(-199,-99),(-128,-86),(-53,12),(22,15),(39,80),(-215,80),(-251,52)],67,D)
            poly([(-230,-58),(-145,-51),(-65,42),(-197,45),(-234,29)],68,N)
            poly([(-138,-78),(-54,-107),(38,-95),(178,-37),(205,32),(172,26),(146,-21),(12,-77),(-71,-84)],43,D)
            box(118,-20,51,90,45,N);box(-174,-85,136,17,47,D)
        elif bull:
            box(-141,36,241,90,56,A)
            box(-142,72,205,32,54,D)
        elif id in ('mp5','ump','bizon','scout'):
            for z in [12,50]:box((stock-32)/2,z,-32-stock,14,42,D)
            if id=='scout':box(-197,68,151,32,50,N)
            if id=='ump':poly([(-191,12),(-153,-35),(-39,33),(-45,44),(-152,-17),(-185,30)],29,D)
        elif id=='awp':
            poly([(-284,-45),(-179,-57),(-123,-31),(-63,4),(-12,49),(-52,78),(-279,62)],56,D)
            poly([(-216,-19),(-174,-26),(-91,22),(-181,22)],57,K)
            box(-188,69,168,32,62,N)
            box(-186,68,99,6,64,M)
            box(295,10,425,54,63,D)
            for i in range(6):box(204+42*i,5,25,13,65,N)
        else:
            tube(stock+65,-33,44,21,D)
            poly([(stock,-51),(stock+49,-38),(-61,23),(-42,61),(stock+11,65)],54,D if wood else A)
            if not wood:
                box(stock+82,53,148,34,57,N)
                box(stock+57,3,79,18,55,D)
                for i in range(3):box(stock+25+14*i,55,6,24,58,M)
        box(stock+2,4,18,123,58,K)
        box(stock+16,8,7,110,57,G)
    elif id in ('mp7','mp9'):
        for z in [31,58]:box(-87,z,117,11,39,M)
        box(-140,32,14,81,37,N)
        if id=='mp7':
            poly([(113,20),(147,20),(162,-83),(121,-86)],32,D)
            box(140,-77,48,11,36,G)
    end=min(muzzle-61,238 if not smg else 168)
    poly([(-68,13),(end-25,7),(end,24),(end,65),(end-31,83),(-51,83),(-68,63)],56,A)
    box(38,31,199,27,58,D)
    box(53,58,122,25,59,K)
    box(60,58,90,21,60,M,part='bolt')
    box(9,56,19,13,95,N,part='bolt')
    for i in range(3):box(-53+10*i,46,5,47,58,G,fillet=False)
    diamond(156 if not smg else 129,56,19,62,G)
    diamond(156 if not smg else 129,56,10,63,L)
    for i in range(10):box(-41+i*17,86,12,7,33,N,fillet=False)
    cap=min(muzzle-39,414 if not sniper else 489)
    tube(end-39,muzzle-17,44,14 if sniper else 12,K)
    if pump:
        tube(end-49,muzzle-47,10,14,D,part='mag')
        box(fore+27,15,153,53,54,D if wood else N,part='bolt')
        for i in range(9):box(fore-28+13*i,14,6,45,56,G if i==7 else D,part='bolt')
        if id in ('nova','sawed'):box(cap-18,65,18,29,16,D)
    else:
        length=cap-end+52
        box(cap-length/2,45,length,61,49,N if wood else D)
        box(cap-length/2,74,length,11,45,A)
        for j in range(max(2,int(length/21))):
            x=cap-13-20*j
            box(x,52,12,13,51,N,fillet=False)
            box(x,29,8,19,51,A if j%4 else G,fillet=False)
    if heavy:
        box(103,-55,141,149,134,N,part='mag')
        box(103,-89,135,29,137,A,part='mag')
        for i in range(8):box(58+i*13,0,10,55,138,G,part='mag')
        for side in (-1,1):box(490,17,181,12,13,D,side*31)
        if id=='negev':
            box(258,80,236,24,55,N)
            for i in range(5):box(207+i*29,79,14,11,58,G)
        else:
            for x in (203,335):box(x,102,14,61,17,N)
            box(269,126,147,18,19,D)
    elif id=='bizon':
        tube(56,401,0,33,N,part='mag')
        for x in range(61,400,29):tube(x,x+6,0,35,A,part='mag')
    elif id=='p90':
        box(76,86,316,32,38,D,part='mag')
        for x in range(0,206,17):box(x,86,9,25,39,G,part='mag')
    elif not pump or id=='mag7':
        x=magX;d=50 if smg else 79;h=76 if sniper else 137 if not smg else 172
        if not x:box(-36,-153,44,81,32,D,part='mag');magX=-32
        else:
            poly([(x-d/2,23),(x+d/2,23),(x+d/2+4,-h*.48),(x+d/2+(43 if curved else 10),-h*.9),
                  (x-d/2+(43 if curved else 10),-h),(x-d/2+4,-h*.57)],39,N,part='mag')
            for i in range(3):box(x+4+(i-1)*d*.24,-h*.23,6,h*.4,41,M,part='mag')
            box(x+(40 if curved else 10),-h*.95,d+4,12,45,G,part='mag')
    if id in ('ak','galil'):
        tube(361,muzzle-82,66,11,D)
        poly([(muzzle-137,48),(muzzle-116,48),(muzzle-84,80),(muzzle-131,80)],27,N)
        if id=='ak':
            for x in (243,276,309,342,375):box(x,45,21,58,54,D)
            poly([(muzzle-94,46),(muzzle-53,46),(muzzle-61,95),(muzzle-76,95)],20,N)
    if id=='aug':
        poly([(186,26),(233,22),(285,-94),(245,-103)],37,N)
        box(-149,10,176,19,58,M)
    if id in ('mp5','m4s'):
        for k in (0,1,2):tube(muzzle-166+k*11,muzzle-160+k*11,44,25,D,20)
    if id=='scar':
        box(-178,65,139,42,61,D)
        box(201,84,385,22,63,N)
        for i in range(8):box(194+i*26,81,16,9,65,M)
    box(end-58,82,10,12,55,G)
    tube(muzzle-46,muzzle,44,20,D,10)
    if id in ('m4s','mp5'):tube(muzzle-180,muzzle-1,44,23,N,9)
    tube(muzzle-26,muzzle-20,44,24,G,19)
    if sniper or id in ('sg','aug'):
        sight=142;optic(90 if sniper else 72,142)
    elif id in ('ak','nova','sawed','galil','mac','mp7'):
        sight=108
        for x in [muzzle-69 if id=='ak' else cap-18,36]:
            box(x,84,12,36,10,N);box(x,103,7,4,6,L)
    else:
        if id in ('m4','famas','p90'):
            box(68,105,155,13,32,N)
            for x in [6,131]:box(x,95,16,23,28,N)
            sight=143
        reticle(58,sight)

def special(id):
    global muzzle,fore,magX,sight
    muzzle=110;fore=-41;magX=0;sight=89
    if id=='knife':
        muzzle=286
        poly([(-92,29),(57,22),(38,65),(-102,72)],31,N)
        for x in range(-75,36,14):box(x,47,7,41,33,A)
        box(51,45,14,92,37,G)
        poly([(52,22),(221,12),(294,65),(201,58),(50,72)],11,C)
        poly([(56,42),(208,21),(288,64),(54,68)],13,A)
        poly([(56,57),(217,42),(188,53),(59,65)],14,G)
    elif id=='zeus':
        grip()
        box(23,38,155,76,64,D);box(-13,56,98,26,65,N)
        for y in [-19,19]:tube(99,128,37,11,N,side=y)
        box(52,50,25,43,67,L);muzzle=128
    else:
        tube(-59,39,0,40,N,vert=True)
        tube(-30,20,0,41,A,vert=True)
        for h in [-46,25]:tube(h,h+7,0,42,G,vert=True)
        if id=='he':
            for i in range(8):
                a=i*pi/4
                tube(-36,20,36*cos(a),7,D,side=36*sin(a),vert=True,n=6)
        if id=='flash':
            for h in [-26,-9,8]:tube(h,h+6,0,43,C,vert=True)
        if id=='fire':
            tube(-58,-19,0,46,D,vert=True,n=8)
            tube(6,35,0,44,N,vert=True,n=8)
            diamond(0,-6,21,85,M)
        if id=='smoke':
            tube(-75,-40,0,41,D,vert=True)
            tube(-72,-65,0,43,G,vert=True)
            tube(12,30,0,44,M,vert=True)
        if id=='decoy':
            for i in range(3):box(0,-40+i*30,91,11,55,N)
            box(0,5,32,44,85,M)
        tube(30,62,0,26,M,vert=True)
        box(20,64,91,13,23,K);box(60,21,11,90,20,D)
        tube(-43,-30,46,20,G,14)

def build(ident,group,ordinal):
    global chunks,A
    chunks=defaultdict(lambda:([],[],[]))
    A=['4f5968','444f5f','525e6b','606b78'][ordinal%4]
    if group=='pistol':pistol(ident)
    elif group in ('gear','melee','nade'):special(ident)
    else:longgun(ident,group)
    if group in ('smg','rifle','shotgun','sniper','heavy'):
        # Split metal panels, diagonal silver chevrons and etched white serial bars.
        for i in range(3):
            x=23+i*13
            poly([(x,19),(x+6,19),(x+16,38),(x+10,38)],60,C if i==0 else M,fillet=False)
        for i in range(6):box(78+i*5,29,3 if i%2 else 1,8,60,G,fillet=False)
        if ident in ('famas','p90'):box(58,114,27,17,37,N)
    if group=='nade':
        for j in range(1+ordinal-36):box(-12+j*6,-2,3,12,84,C,fillet=False)
    col=bpy.data.collections.new(ident);scene.collection.children.link(col)
    offset=((ordinal%5-2)*1.26-.17,0,(4-ordinal//5)*.52)
    data=out[ident]={'sight':sight/1000,'fore':fore/1000,'magX':magX/1000,'tip':[muzzle/1000,.051 if group=='pistol' else .044,0],'accent':A}
    for (part,bevel),(verts,faces,colors) in chunks.items():
        name=ident+'.'+part+('' if bevel else '.trim')
        mesh=bpy.data.meshes.new(name)
        mesh.from_pydata([(x/1000,y/1000,z/1000) for x,y,z in verts],[],faces)
        palette=list(dict.fromkeys(colors))
        for c in palette:mesh.materials.append(material(c))
        for f,c in zip(mesh.polygons,colors):f.material_index=palette.index(c)
        mesh.update()
        obj=bpy.data.objects.new(name,mesh);col.objects.link(obj)
        obj.location=offset;obj['item']=ident;obj['motion']=part
        if bevel:
            mod=obj.modifiers.new('Rounded edges','BEVEL')
            mod.width=.0018;mod.segments=1;mod.limit_method='ANGLE'
        model=obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
        final=model.to_mesh()
        final.calc_loop_triangles()
        record=data.setdefault(part,[bytearray(),bytearray()])
        vs,fs=record
        mapping={}
        for face in final.loop_triangles:
            c=bytes.fromhex(palette[face.material_index])
            for vi in face.vertices:
                key=vi,c
                if key not in mapping:
                    mapping[key]=len(vs)//16
                    x,y,z=final.vertices[vi].co
                    vs.extend(struct.pack('<hhh4x3s3x',round(x*10000),round(z*10000),round(-y*10000),c))
                fs.extend(struct.pack('<H',mapping[key]))
        model.to_mesh_clear()
    for k in ['body','mag','bolt']:
        if k in data:
            vs,fs=data[k]
            data[k]={'scale':10000,'v':base64.b64encode(vs).decode(),'i':base64.b64encode(fs).decode()}

source=(ROOT/'dist/js/fuse-arms.js').read_text(encoding='utf8')
items=re.findall(r"^add\('([^']+)','([^']+)'",source,re.M)+[('nade',x) for x in ['he','flash','smoke','fire','decoy']]
assert len(items)==41
for i,(group,ident) in enumerate(items):build(ident,group,i)
for area in bpy.context.screen.areas:
    if area.type!='VIEW_3D':continue
    s=area.spaces.active;s.overlay.show_overlays=False
    s.shading.type='SOLID';s.shading.color_type='MATERIAL';s.shading.light='STUDIO'
    s.shading.show_cavity=True;s.shading.cavity_type='BOTH'
    v=s.region_3d;v.view_perspective='ORTHO';v.view_distance=6.4
    v.view_location=(0,0,0);v.view_rotation=mathutils.Vector((.06,-1,.17)).to_track_quat('Z','Y')
target=ROOT/'art/studio/armory.blend'
bpy.ops.wm.save_as_mainfile(filepath=str(target),compress=True)
(ROOT/'dist/js/art/armory.js').write_text('// Exported from Blender by art/armory.py\nexport const MODELS='+json.dumps(out,separators=(',',':'))+'\n',encoding='utf8')
print('Armory',len(out),'items',len(scene.objects),'mesh objects')
if '--' in sys.argv:
    camera=bpy.data.cameras.new('Display');camera.type='ORTHO';camera.ortho_scale=6.5
    obj=bpy.data.objects.new('Lens',camera);scene.collection.objects.link(obj)
    obj.location=(.7,-11,1.8)
    obj.rotation_euler=obj.location.to_track_quat('Z','Y').to_euler();scene.camera=obj
    scene.render.engine='BLENDER_WORKBENCH'
    sh=scene.display.shading;sh.light='STUDIO';sh.color_type='MATERIAL';sh.show_cavity=True;sh.cavity_type='BOTH'
    scene.world=bpy.data.worlds.new('Backdrop');scene.world.color=(.49,.535,.59)
    sh.background_type='WORLD'
    scene.render.resolution_percentage=100
    scene.render.resolution_x=1900;scene.render.resolution_y=1420
    scene.render.filepath=sys.argv[-1]
    bpy.ops.render.render(write_still=True)
