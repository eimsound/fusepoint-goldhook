"""Articulated face for the yellow mascot. Coordinates follow its drawing sheet."""
from math import pi, sin, cos
from mathutils import Matrix, Vector
from costume import uv_tile
from studio import tint


def body(doll):
    # Concentric lip rings form a closed surface even with the jaw wide open.
    # The corners are pinned to the cheeks. The throat follows only part way.
    u = doll.unit
    doll.anchors['laugh'] = (36*u, (doll.floor-158)*u, 0)
    doll.anchors['head'] = (0, (doll.floor-248)*u, 0)
    rows = [
        (68,16,22,0), (80,47,52,0), (110,81,87,0), (139,96,116,-8),
        (158,100,122,-11), (159,100,120,-11), (163,100,120,-11),
        (164,100,122,-11), (201,93,105,0), (249,98,110,0),
        (296,131,142,0), (352,159,183,-10), (417,169,192,-17),
        (508,180,172,0), (554,143,159,0), (602,93,85,0), (620,26,55,0)]
    count = 24
    for j,(y,w,depth,d) in enumerate(rows):
        ring = []
        for i in range(count):
            a = i*2*pi/count
            k = min(i,count-i)
            corner = min(k/3,1)**2
            py = y - (3*corner if 4<=j<=7 else 0)
            if j<=8:
                jaw = {5:.18,6:.78,7:1,8:.59}.get(j,0)*(1-corner**1.5)
                weight = ('head','laugh',1-jaw) if jaw else 'head'
            elif j<=11:
                weight = ('head','torso',max(0,(360-y)/159))
            else:
                weight = ('torso','hips',max(0,(578-y)/215))
            ring.append(doll.point((w*sin(a),py,d-depth*cos(a)),weight))
        if not j:
            doll.cap(ring,'fur')
        else:
            for i in range(count):
                k = (i+1)%count
                c = cos((i+.5)*2*pi/count)
                s,t = i/count,(i+1)/count
                tile,top,bottom = 'fur',(j-1)/16,j/16
                if 5<=j<=7 and c>.707:
                    tile = 'boot'
                    s,t = .5+.707*sin(i*pi/12),.5+.707*sin(k*pi/12)
                    top,bottom = (0,.18,.78,1)[j-5:j-3]
                elif 11<=j<=15 and c>.42:
                    tile = 'rice'
                    s,t = .5+.5*sin(i*pi/12),.5+.5*sin(k*pi/12)
                    top,bottom = (j-11)/5,(j-10)/5
                coords = [(s,top),(s,bottom),(t,bottom),(t,top)]
                doll.face([last[i],ring[i],ring[k],last[k]],tint('ffffff',.95+.06*c),
                          [uv_tile(tile,x,y) for x,y in coords])
        last = ring
    doll.cap(ring,'fur',True,.89)


def eyelid(doll,side,sign):
    # A green lid rolls down over the fixed pupil. The dark crescent belongs to
    # the lid, so it also reads correctly in profile and from below.
    x = sign*59
    name = 'lid'+side
    u = doll.unit
    origin = Vector((94*u,x*u,(doll.floor-128)*u))
    doll.anchors[name] = (origin.x,origin.z,-origin.y)
    start = len(doll.v)
    doll.loft([(91,5,5,-94,x),(94,16,16,-94,x),(102,25,26,-94,x),
               (115,31,33,-94,x),(124,29,31,-94,x),(126,10,12,-94,x)],
              name,16,'plain',part='leaf')
    doll.lock([(x-21,100,-99,2.2),(x-12,93,-93,3.4),(x,91,-91,3.8),
               (x+12,93,-93,3.4),(x+21,100,-99,2.2)],name,part='lining',painted=False)
    tuck = Matrix.Rotation(-.93,3,'Y')
    for i in range(start,len(doll.v)):
        doll.v[i] = tuple(origin + tuck @ (Vector(doll.v[i])-origin))
