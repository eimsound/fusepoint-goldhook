"""Blender workshop for the relay. Metres, +X forward, +Y up in the game.
The Blender file is a contact sheet. Each prop retains its own animation pivot.
"""
from pathlib import Path
import sys, bmesh
sys.path.insert(0,str(Path(__file__).parent))
from pavilion import *

INK='20203f'; BRONZE='ae522c'; JADE='21baa8'; MINT='8effec'; ORANGE='ff7638'
CREAM='fff1be'; IRON='414575'; RED2='a01a39'; GLASS='64c8ff'; SKY='9caadb'
TAU=2*pi
BOTH=(-1,1)
def circle(n,angle=0):
    return [i*TAU/n+angle for i in range(n)]

class Piece(SetPiece):
    def __init__(self,name):
        super().__init__(name)
        self.tags=[]
        self.mask=0

    def vert(self,p,weights='body'):
        self.tags.append((self.mask,0,0))
        return super().vert(p,weights)

    def finish(self):
        # Weld matching corners for editing. UV and tint are per-loop, so the
        # shading seams survive. Game data retains the separate motion masks.
        i=len(DATA)
        span=[max(v)-min(v) for v in zip(*self.v)]
        s=min(3.8,4.5/max(span))
        obj=Model.finish(self,pos=((i%9-4)*5.7,(4-i//9)*5.4,0))
        obj.scale=(s,s,s)
        # Centre the catalogue, leaving the in-game pivot in mesh coordinates.
        for axis,limits in enumerate(zip(*obj.bound_box)):
            obj.location[axis]-=.5*s*(min(limits)+max(limits))
        obj['units_per_metre']=s
        mesh=obj.data
        bm=bmesh.new()
        bm.from_mesh(mesh)
        bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=.00004)
        bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
        bm.to_mesh(mesh)
        bm.free()
        mesh.update()
        return obj

    def loft(self,axis,center,rows,n=12,curve=1,phase=0,warp=None,cap=True):
        """Swept elliptical or superelliptical sections. Optional displaced spine."""
        old=None
        def power(v):return math.copysign(abs(v)**curve,v)
        for k,(h,r,d,c,*shift) in enumerate(rows):
            ps=[]
            for a in circle(n,phase):
                u=r*power(sin(a))+(shift[0] if shift else 0)
                v=d*power(cos(a))+(shift[1] if len(shift)>1 else 0)
                p={'x':(h,v,u),'y':(u,h,v),'z':(v,u,h)}[axis]
                if warp:p=warp(p,k,a)
                ps.append(tuple(x+y for x,y in zip(p,center)))
            if old:
                for i,a in enumerate(circle(n,phase)):
                    j=(i+1)%n
                    self.panel([old[i],old[j],ps[j],ps[i]],c,0,.89+.12*cos(a+.75))
            elif cap:self.face([self.vert(p) for p in ps[::-1]],tint(c,.72))
            old=ps
        if cap:self.face([self.vert(p) for p in ps],c)

    def round(self,x,y,z,rx,ry,rz,c,n=10,steps=6,warp=None):
        rows=[]
        for j in range(steps+1):
            a=(j/steps-.5)*3.04
            rows.append((ry*sin(a),rx*cos(a),rz*cos(a),tint(c,.94+.12*sin(a))))
        self.loft('y',(x,y,z),rows,n,warp=warp)

    def axis(self,axis,center,rows,n=12):
        self.loft(axis,center,[(h,r,r,c) for h,r,c in rows],n)

    def hoop(self,axis,center,r,t,c,n=16,m=6):
        self.loft(axis,center,[(t*sin(a),r+t*cos(a),r+t*cos(a),c) for a in circle(m)+[TAU]],n,cap=False)

    def crest(self,x,y,z,r,f=1,c=GOLD):
        """Six petals in low relief with a contrasting inset stone."""
        for i,a in enumerate(circle(6)):
            def p(u,v,h):return (x+r*(u*sin(a)+v*cos(a)),y+r*(u*cos(a)-v*sin(a)),z+f*h*r)
            self.panel([p(.12,0,.04),p(.6,-.245,.02),p(1,0,.01),p(.6,0,.15)],c)
            self.panel([p(.12,0,.04),p(.6,0,.15),p(1,0,.01),p(.6,.245,.02)],tint(c,.72))
        self.axis('z',(x,y,z),[(0,.29*r,BRONZE),(f*.13*r,.28*r,GOLD),(f*.2*r,.17*r,MINT)],6)

    def lamp(self,x,y,z,s=1):
        self.axis('y',(x,y,z),[(h*s,r*s,c) for h,r,c in [
            (-.76,.055,RED),(-.68,.084,GOLD),(-.41,.04,PEACH),(-.36,.18,WOOD),
            (-.3,.21,GOLD),(-.21,.37,RED),(-.04,.46,ROSE),(.12,.45,ORANGE),
            (.25,.35,'ff9740'),(.31,.2,ROSE),(.36,.2,GOLD),(.42,.12,DARK)]],10)

    def trim(self,axis,x,y,z,r1,r2,h,c,n=12):
        self.axis(axis,(x,y,z),[(-h/2,r1,c),(h/2,r2,c)],n)

def launcher():
    # Koi-shaped repeater. +X points along the sightline, origin at the hand.
    b=Piece('brocade')
    b.loft('x',(0,.026,0),[
        (-.173,.028,.044,INK,0,-.039),(-.15,.03,.049,IRON,0,-.031),
        (-.111,.026,.04,RED2,0,-.014),(-.075,.035,.044,RED),
        (-.061,.036,.045,GOLD),(-.041,.037,.046,INK),(.088,.038,.047,TEAL),
        (.1,.04,.049,GOLD),(.153,.04,.05,RED),(.19,.036,.046,RED2),
        (.212,.032,.044,GOLD),(.227,.029,.035,INK)],16,.54)
    b.axis('x',(0,.04,0),[(.19,.036,INK),(.25,.041,TEAL),(.266,.046,GOLD),
        (.362,.046,RED),(.395,.042,ROSE),(.409,.043,GOLD),(.433,.033,INK),
        (.502,.027,TEAL),(.513,.036,GOLD),(.548,.039,RED),(.57,.038,RED2),
        (.594,.046,GOLD),(.6,.045,CREAM),(.601,.031,BRONZE),(.59,.026,INK),(.57,.023,INK)],16)
    b.loft('y',(-.018,0,0),[(-.134,.036,.021,INK,-.05),(-.122,.037,.022,GOLD,-.045),
        (-.099,.032,.018,RED2,-.037),(-.026,.028,.017,INK),(.006,.032,.019,IRON,.012)],12,.58)
    b.stroke([(-.025,-.064,0),(.037,-.064,0),(.055,-.052,0),(.061,-.002,0)],.005,GOLD,7)
    b.stroke([(.014,-.009,0),(.01,-.031,0),(.022,-.047,0)],.004,BRONZE,6)
    # A hollow hexagonal peep, a lower folding front sight and gold bead.
    b.hoop('x',(.028,.118,0),.042,.0065,INK,6,8)
    b.hoop('x',(.022,.118,0),.042,.002,GOLD,6)
    b.trim('x',.035,.074,0,.024,.024,.076,TEAL,8)
    b.stroke([(.431,.065,0),(.431,.104,0)], [.006,.0025],INK,6)
    b.round(.431,.104,0,.004,.004,.004,MINT,8,4)
    for side in BOTH:
        b.crest(.023,.027,.038*side,.035,side)
        b.stroke([(-.105,.053,.027*side),(-.056,.064,.034*side),(.096,.062,.036*side),(.17,.05,.036*side)],.0025,GOLD,6)
        for i in range(3):
            x=.098+i*.025
            b.stroke([(x,.004,.038*side),(x+.015,.039,.039*side)],.004,MINT,5)
        # Sculpted cheek fins, gilded eyelids and a tail swept towards the wrist.
        for x,y,z,r in [(.392,.049,.04,.011),(-.047,.04,.037,.007)]:
            b.axis('z',(x,y,z*side),[(-side*.004,r,GOLD),(side*.002,r*1.15,GOLD),(side*.005,r*.75,INK),(side*.006,r*.44,MINT)],10)
        b.stroke([(.379,.027,.04*side),(.351,.02,.066*side),(.315,.033,.078*side)], [.012,.009,.001],GOLD,6)
        b.stroke([(-.056,.024,.034*side),(-.097,.021,.04*side),(-.133,.038,.051*side)], [.019,.012,.001],ROSE,6)
        for i in range(5):
            x=.26+i*.019
            b.stroke([(x,.065,.039*side),(x-.01,.04,.047*side),(x,.016,.039*side)],.0026,PEACH,5)
    b.finish()
    b=Piece('capsule')
    b.loft('y',(.112,0,0),[(-.168,.043,.029,INK,.026),(-.156,.044,.03,GOLD,.026),
        (-.14,.039,.026,INK,.021),(-.088,.036,.022,RED,.007),(-.075,.037,.023,PEACH,.004),
        (-.043,.037,.023,TEAL),(-.028,.037,.024,GOLD),(.02,.036,.024,INK)],12,.54)
    for s in BOTH:b.crest(.128,-.113,.026*s,.026,s)
    b.finish()
    b=Piece('slide')
    b.trim('z',-.034,.07,-.038,.007,.007,.046,GOLD)
    b.trim('z',-.034,.07,-.061,.012,.01,.018,JADE,6)
    b.finish()
    b=Piece('knot')
    for s in BOTH:
        b.stroke([(0,0,0),(s*.014,-.034,0),(0,-.047,0),(-s*.014,-.058,0),(0,-.074,0)],.0024,RED,6)
    b.round(0,-.047,0,.009,.009,.009,GOLD,8,4)
    b.axis('y',(0,0,0),[(-.115,.011,ORANGE),(-.084,.006,RED),(-.079,.007,GOLD),(-.069,.005,JADE)],8)
    b.finish()
    for s,label in [(-1,'L'),(1,'R')]:
        b=Piece('mitten'+label)
        b.round(0,-.008,0,.024,.038,.039,INK,12,7)
        for i in range(4):
            z=s*(.029-i*.019)
            b.stroke([(-.006,.005,z),(-.009,.031,z),(.004,.044,z),(.022,.042,z),(.03,.024,z)],
                     [.012,.011,.011,.01,.007],TEAL if i==0 else IRON,8)
        b.stroke([(0,-.023,s*.025),(.019,-.012,s*.043),(.038,.011,s*.031),(.036,.019,s*.017)],[.016,.015,.013,.009],RED2,8)
        b.loft('y',(0,0,0),[(-.054,.035,.043,TEAL),(-.044,.035,.043,GOLD),(-.033,.03,.04,RED)],12)
        b.finish()
    b=Piece('brocadeSleeve')
    b.loft('x',(0,0,0),[(-.51,.078,.076,INK,0,-.04),(-.28,.068,.068,TEAL,0,-.02),
        (-.208,.067,.066,INK,0,-.015),(-.19,.069,.065,GOLD,0,-.014),
        (-.125,.061,.063,RED,0,-.01),(-.115,.064,.065,ROSE,0,-.008),
        (-.091,.051,.05,RED2,0,-.004),(-.068,.053,.051,GOLD),(-.052,.049,.048,TEAL),
        (-.048,.047,.046,MINT),(-.018,.04,.04,INK),(.017,.022,.023,IRON)],14)
    for a in circle(8):
        b.stroke([(-.185,.066*sin(a)-.014,.068*cos(a)),(-.15,.068*sin(a+.28)-.012,.068*cos(a+.28)),(-.122,.064*sin(a)-.008,.062*cos(a))],.0024,PEACH)
    b.finish()

def charge():
    b=Piece('hexCharge')
    b.axis('y',(0,0,0),[(0,.58,INK),(.09,.59,TEAL),(.14,.58,GOLD),(.19,.51,INK),
        (.4,.51,RED),(.43,.53,GOLD),(.67,.51,RED2),(.74,.56,TEAL),(.8,.55,GOLD),(.86,.38,INK)],12)
    b.axis('y',(0,0,0),[(.79,.14,GLASS),(1,.32,JADE),(1.24,.31,MINT),(1.47,.02,GLASS)],6)
    for a in circle(6):
        x,z=.435*cos(a),.435*sin(a)
        b.axis('y',(x,0,z),[(.76,.083,BRONZE),(.86,.092,GOLD),(1.05,.08,RED),(1.1,.09,PEACH),(1.11,.07,INK)],8)
    for s in BOTH:
        b.crest(0,.525,s*.52,.19,s)
        b.loft('x',(s*.5,.54,0),[(-s*.08,.245,.16,INK),(s*.065,.245,.16,GOLD),(s*.07,.213,.131,INK)],12,.35)
    b.stroke([((.95-.42*t)*cos(-.4+7.2*t),.06+1.08*t+sin(pi*t)*.08,(.95-.42*t)*sin(-.4+7.2*t)) for t in [j/28 for j in range(29)]],.018,CREAM)
    b.finish()
    b=Piece('beacon')
    for s in BOTH:
        b.axis('y',(0,0,0),[(s*.7,1.09,TEAL),(s*.78,1.11,GOLD),(s*.83,1.04,RED),(s*.92,.7,RED2),(s*.97,.3,GOLD)],8)
        for t in BOTH:
            x,z=.75*s,.75*t
            b.trim('y',x,0,z,.049,.055,1.49,RED,6)
            b.trim('y',x,-1.086,z,.07,.036,.57,ROSE,6)
            b.round(x,-.851,z,.087,.093,.087,GOLD,7,4)
    b.finish()
    b=Piece('paperLight')
    for a in circle(4):
        pts=[(x*cos(a)+.75*sin(a),y,.75*cos(a)-x*sin(a)) for x,y in [(-.75,-.72),(.75,-.72),(.75,.72),(-.75,.72)]]
        b.face([b.vert(p) for p in pts],CREAM,[(0,0),(1,0),(1,1),(0,1)])
    b.finish()

# All playable walls have a 4 x 4 m plan and four metres height at unit scale.
# Recessed entrances and shutters are blind. Traversable passages use real gaps.
def wall(name,style,low=False):
    b=Piece(name)
    deck=style==0
    base,trim,cap=[('257285',INK,ORANGE),('e29a62','944134','67d6cf'),('ffbd83','93404b','b1343b')][style]
    if low:base=['b7253a','c47853','538878'][style]
    b.loft('y',(0,0,0),[(0,1.98,1.98,trim),(.22,2,2,trim),(.29,2,2,cap),
        (.32,1.98,1.98,base),(3.57,1.98,1.98,base),(3.64,2,2,trim),(3.81,2,2,trim)],12,.041)
    b.beam(0,1.92,0,3.89,3.74,3.89,base)
    for j in range(4):
        start=len(b.v)
        if deck:
            for x in [-1.82,1.82]:
                b.beam(x,2,1.991,.18,3.59,.09,trim)
                b.beam(x,3.41,2.03,.23,.24,.08,PEACH)
            for i in range(11):
                x=(i-5)*.31
                b.beam(x,1.89,1.993,.15,3.28,.076,tint(base,1.18))
            b.beam(0,2,2.047,2.98,1.05,.065,trim)
            b.beam(0,1.38,2.025,3.43,.07,.08,PEACH)
            if low:
                b.crest(0,2,2.09,.5)
                for side in BOTH:
                    for i in range(3):
                        x=side*(.6+i*.3)
                        b.panel([(x,1.7,2.09),(x+.12,1.7,2.09),(x+.41,2.31,2.09),(x+.29,2.31,2.09)],ORANGE)
            else:
                for x in [-.97,0,.97]:
                    b.axis('z',(x,2,0),[(2.05,.42,INK),(2.1,.397,GOLD),(2.11,.32,TEAL),(2.12,.294,CREAM)],12)
                    b.beam(x,1.98,2.134,.61,.05,.04,INK)
                for side in BOTH:b.beam(side*1.03,2.97,2.052,1.1,.19,.045,cap)
        elif style==1:
            for y,c,h in [(.45,trim,.12),(.59,CREAM,.08),(3.01,trim,.16),(3.19,GOLD,.09)]:
                b.beam(0,y,1.995,4,h,.07,c)
            for x in [-1.25,0,1.25]:
                for z,r,c in [(2,.54,CREAM),(2.018,.47,trim),(2.035,.39,TEAL if low else INK)]:
                    pts=[(x-r,.68,z),(x+r,.68,z)]+[(x+r*cos(a),2.18+r*sin(a)+.19*sin(a)**4,z) for a in [i*pi/8 for i in range(9)]]
                    b.face([b.vert(p) for p in pts],c)
                for k in [-1,0,1]:
                    b.beam(x+.22*k,1.57,2.044,.036,1.7,.035,BRONZE)
                b.crest(x,1.52,2.084,.31,1,GOLD if low else cap)
            for i in range(10):
                x=i*.4-1.8
                b.panel([(x-.16,3.47,2.02),(x,3.27,2.02),(x+.16,3.47,2.02),(x,3.66,2.02)],cap)
        else:
            for x in [-1.85,1.85]:
                b.beam(x,1.93,2,.2,3.41,.09,trim)
            for x in [-.86,.86]:
                b.beam(x,2.09,2.011,1.33,1.82,.06,trim)
                b.beam(x,2.09,2.055,.85,1.59,.044,'ffc666' if low else '6b4555')
                for d in [-1,1]:
                    b.beam(x+.54*d,2.09,2.064,.25,1.74,.05,TEAL)
                    b.beam(x,2.09+d*.36,2.09,.9,.065,.035,WOOD)
                b.beam(x,2.09,2.085,.06,1.69,.054,WOOD)
                b.beam(x,1.19,2.046,1.48,.21,.17,RED2)
                for i in range(5):
                    b.round(x+(i-2)*.235,1.37,2.12,.14,.17,.14,'326b4b',5,3)
                    b.round(x+(i-2)*.235,1.43+.11*(i%2),2.21,.077,.091,.078,[ROSE,CREAM,ORANGE][i%3],5,3)
            b.beam(0,.62,1.997,3.86,.42,.081,trim)
        # Rotate each facade about the building pivot in Blender coordinates.
        for i in range(start,len(b.v)):
            x,y,z=b.v[i]
            a=j*pi/2
            b.v[i]=(x*cos(a)-y*sin(a),x*sin(a)+y*cos(a),z)
    if style==2:
        for s in BOTH:
            for j in range(16):
                x=j*.261-1.96
                b.stroke([(x,4,0),(x,3.92,s*1.2),(x,3.78,s*2.13)],.103,tint(cap,1+.09*(j%3)),6)
        b.beam(0,3.81,0,4.13,.17,4.19,trim)
    else:
        b.beam(0,3.91,0,4,.18,4,cap if deck else CREAM)
        if style==1:
            for s in BOTH:
                for x in range(-3,4):
                    b.beam(x*.59,3.96,s*1.8,.29,.38,.31,base)
    b.finish()

def neighbourhoods():
    for i,k in enumerate(['hold','souk','villa']):
        wall(k,i);wall(k+'Low',i,True)
    # Silhouettes beyond the playable boundary.
    b=Piece('pilotHouse')
    b.loft('y',(0,0,0),[(0,4,3,INK),(1,4,3,TEAL),(3.7,3.8,3,CREAM),
        (4,4.1,3.2,RED2),(5.8,4,3,CREAM),(6,5.4,3.4,INK),
        (7.7,5.9,3.6,GLASS),(8,6.06,3.8,TEAL),(8.13,6,3.78,SNOW)],16,.17)
    for s in BOTH:
        for i in range(-5,6):
            b.stroke([(i*.89,6,s*3.42),(i*.965,7.78,s*3.62)],.065,INK)
            b.trim('z',i*.59,4.86,s*3,.23,.23,.24,IRON)
        b.trim('y',s*2.5,8.95,0,.76,.66,2,RED)
        b.trim('y',s*2.5,9.97,0,.75,.7,.47,INK)
    b.trim('y',0,10.55,0,.18,.08,5.1,IRON)
    for i in range(3):b.trim('x',0,10+i,0,.068,.06,6-i*1.32,TEAL)
    b.finish()
    b=Piece('observatory')
    b.axis('y',(0,0,0),[(0,3,BRONZE),(.7,3.2,PEACH),(5,3,'ea9764'),(5.3,3.34,CREAM),(5.49,3.29,TEAL),
        (6.8,2.91,'ecae6e'),(7,3.12,GOLD),(7.7,3,TEAL),(8.26,2.61,JADE),(9.06,1.79,TEAL),(9.53,.93,TEAL),
        (9.84,.34,GOLD),(10.2,.33,GOLD),(11.01,.04,BRONZE)],16)
    for a in circle(12):
        x,z=cos(a),sin(a)
        b.trim('y',2.95*x,5.92,2.95*z,.37,.37,1.49,INK,8)
        b.trim('y',3.04*x,3.02,3.04*z,.2,.2,4.45,CREAM,6)
        b.stroke([(3.08*x,7.07,3.08*z),(2.97*x,7.7,2.97*z),(2.65*x,8.3,2.65*z),(1.86*x,9.13,1.86*z),(.32*x,9.88,.32*z)],.052,GOLD)
    b.finish()
    b=Piece('campanile')
    b.beam(0,4,0,3.48,8,3.48,'f3b582')
    for y in [.33,4.75,7.72,10.5]:
        b.beam(0,y,0,4.04,.32,4.04,RED2)
        b.beam(0,y+.19,0,4.23,.13,4.23,CREAM)
    for x in BOTH:
        for z in BOTH:b.post(x*1.55,7.8,z*1.55,2.69,.25)
        b.trim('z',0,6.23,x*1.75,1.2,1.2,.1,WOOD,20)
        b.trim('z',0,6.23,x*1.82,1.06,1.06,.05,PAPER,20)
        b.stroke([(-.72,6.51,x*1.87),(0,6.23,x*1.87),(.69,6.86,x*1.87)],.066,INK)
    b.axis('y',(0,0,0),[(7.99,1.12,BRONZE),(8.35,.89,PEACH),(9.53,.69,GOLD),(10,.22,PEACH),(10.55,.14,WOOD)],12)
    b.axis('y',(0,0,0),[(10.74,3.26,BRONZE),(10.97,3.28,RED2),(13.96,.14,RED),(14.64,.035,PEACH)],4)
    b.finish()
    b=Piece('cypress')
    b.axis('y',(0,0,0),[(0,.26,WOOD),(1,.23,WOOD),(1.1,.91,'193843'),(2.4,1.06,'285446'),(3.8,.88,'398365'),(4.9,.62,'479667'),(6,.04,'73bb69')],9)
    b.finish()
    b=Piece('palm')
    b.loft('y',(0,0,0),[(k*.52,.23-k*.008,.23-k*.008,WOOD if k%2 else BRONZE,sin(k*.3)*.35) for k in range(13)],8)
    for k,a in enumerate(circle(11)):
        def leaf(t,d):
            r=t*(2.2+(k%3)*.4)
            w=(sin(t*pi)*.37+.009)*d
            return (r*cos(a)-w*sin(a)-.14,6.13+sin(t*pi)*(.65+.45*(k%2))-.45*t*t-abs(w)*.63,r*sin(a)+w*cos(a))
        for j in range(6):
            for s in BOTH:b.panel([leaf(j/6,0),leaf((j+1)/6,0),leaf((j+1)/6,s),leaf(j/6,s)],['429664','74b045','318863'][k%3],0,1+s*.13)
    b.finish()
    for name,base,edge in [('bulwark',TEAL,RED),('sandstone','de9459',CREAM),('gardenWall','ffc59b','ac392d')]:
        b=Piece(name)
        b.beam(0,1.35,0,6,2.7,.41,base)
        for j in range(8):b.beam(.75*j-2.625,1.34,.22,.69,2.24,.075,tint(base,1+.05*(j%4)))
        b.beam(0,2.81,0,6,.28,.62,edge)
        b.beam(0,.32,0,6,.43,.59,INK if name=='bulwark' else BRONZE)
        b.crest(0,1.53,.28,.77)
        b.finish()
    b=Piece('silkLights')
    def cable(t):return (t*12-6,-1.08*sin(t*pi),0)
    b.stroke([cable(i/20) for i in range(21)],.023,INK)
    for j in range(7):
        x,y,z=cable((j+.5)/7)
        b.lamp(x,y-.34,z,.88)
    b.finish()
    b=Piece('mooring')
    b.axis('y',(0,0,0),[(0,.34,INK),(.3,.34,GOLD),(.6,.24,TEAL),(5.5,.086,IRON),(5.7,.124,GOLD),(6,.016,RED)],8)
    b.finish()



# The banquet. Keep a single porcelain and brass palette across the two stages.
LEAF='48ac56'; LIME='9de064'; MILK='fff5dc'; BAMBOO='d58d4f'
def hotpots():
    for name,c,base,highlight in [('redPot',RED,RED2,ROSE),('jadePot','2378ac',TILE,GLASS)]:
        b=Piece(name)
        b.axis('y',(0,0,0),[(0,2.24,DARK),(.09,2.46,GOLD),(.18,2.42,BRONZE),(.49,2.42,base),(.61,2.43,GOLD),(.68,2.1,BRONZE),(.95,2.66,base),(1.38,3,c),(1.9,3.1,c),(2.16,3.08,highlight),(2.28,3.04,c),(2.37,3.12,GOLD),(2.46,3.05,CREAM),(2.43,2.93,PEACH),(2.12,2.91,BRONZE),(1.24,2.53,BRONZE),(.84,1.7,DARK)],36)
        b.axis('y',(0,0,0),[(.8,1.14,DARK),(2.52,.89,BRONZE),(2.64,.9,GOLD),(2.72,.83,PEACH),(3.29,.73,BRONZE),(3.36,.77,GOLD),(3.71,.68,PEACH),(3.84,.81,GOLD),(3.98,.8,PEACH),(4,.61,CREAM),(3.84,.58,DARK),(3.74,.56,ORANGE)],24)
        for s in BOTH:
            b.stroke([(s*x,y,z) for x,y,z in [(3,2,-.6),(3.21,2.51,-.53),(3.32,2.65,-.38),(3.32,2.65,.38),(3.21,2.51,.53),(3,2,.6)]],.12,GOLD,8)
            b.hoop('z',(0,1.4,s*3.15),.39,.086,PEACH,18)
            b.crest(0,1.84,s*3.14,.49,s)
        for i,a in enumerate(circle(16,pi/16)):
            b.round(2.4*cos(a),.335,2.4*sin(a),.15,.119,.15,ORANGE,6,3)
            b.round(3.085*cos(a),1.95,3.085*sin(a),.09,.09,.09,CREAM,6,3)
            def p(f,y,r):return (r*cos(a+f),y,r*sin(a+f))
            b.stroke([p(-.19,1.84,3.12),p(-.14,1.56,3.08),p(0,1.35,3.01),p(.14,1.56,3.08),p(.19,1.84,3.12)],.04,GOLD)
        b.finish()
    b=Piece('garnish')
    for i in range(24):
        a=i*2.4;r=1.34+i*37%97*.012;x=r*sin(a);z=r*cos(a)
        if i%4==0:
            b.round(x,.02,z,.26,.2,.26,BAMBOO)
            for f in BOTH:b.stroke([(x-.14,.169,z-f*.14),(x,.224,z),(x+.14,.169,z+f*.14)],.03,MILK)
        if i%4==1:
            b.stroke([(x-.29,.05,z-.1),(x-.08,.11,z-.15),(x+.14,.13,z-.09),(x+.26,.09,z+.17)],[.02,.115,.11,.04],ROSE,7)
            b.stroke([(x+.26,.09,z+.17),(x+.28,.17,z+.24)],.05,LEAF)
        if i%4==2:
            for s in BOTH:b.round(x+.04*s,.08,z+.08*s,.34,.081,.16,LIME if s>0 else LEAF,8,4)
            b.stroke([(x-.29,.11,z),(x,.16,z),(x+.29,.14,z)],[.07,.04,.01],CREAM)
        if i%4==3:b.axis('y',(x,0,z),[(-.13,.16,ORANGE),(.1,.26,PEACH),(.14,.22,GOLD),(.16,.12,MILK)],9)
    b.finish()

def bun(b,x,y,z,r,c=MILK):
    def fold(p,k,a):
        h=.06*(1+cos(a*9+k*.7)) if k>1 else 0
        return (p[0]*(1-h),p[1]+h*r*.32,p[2]*(1-h))
    b.loft('y',(x,y,z),[(a*r,w*r,w*r,t) for a,w,t in [(0,.64,BAMBOO),(.25,.93,CREAM),(.58,1,c),(.96,.87,c),(1.26,.42,c),(1.46,.26,c),(1.38,.11,PEACH)]],18,warp=fold)

def citrus(b,x,y,z,r):
    b.round(x,y,z,r,.94*r,r,ORANGE,10,6)
    b.stroke([(x,y+.88*r,z),(x+.28*r,y+1.11*r,z),(x+.84*r,y+1.05*r,z)], [r*.06,r*.21,.01],LEAF,5)

def steamer(b,y,r,h):
    b.axis('y',(0,y,0),[(a*h,r*w,c) for a,w,c in [(0,.93,WOOD),(.09,1,BAMBOO),(.16,1,PEACH),(.66,.99,BAMBOO),(.72,1,GOLD),(.85,1,BAMBOO),(.89,.91,CREAM),(.67,.89,BRONZE)]],24)
    for a in circle(8):b.stroke([(r*cos(a),y+h*.1,r*sin(a)),(r*cos(a),y+h*.78,r*sin(a))],r*.017,WOOD)

def kitchen():
    hotpots()
    b=Piece('bao')
    bun(b,0,-.16,0,.29)
    b.finish()
    b=Piece('steamer')
    steamer(b,0,2.4,.94);steamer(b,.8,2.47,.98)
    for a in circle(6):bun(b,1.52*sin(a),1.46,1.52*cos(a),.63)
    bun(b,0,1.46,0,.74);b.finish()
    b=Piece('rice')
    b.axis('y',(0,0,0),[(0,1,TEAL),(.18,1.04,TEAL),(.3,1.4,ICE),(.68,1.9,PAPER),(1.21,2.17,MILK),(1.42,2.2,TEAL),(1.48,2.15,GOLD),(1.3,2,MILK)],24)
    b.round(0,1.32,0,2.04,.59,2.04,MILK,20)
    for i in range(42):
        a=i*2.4;r=(i/42)**.5*1.88;y=1.37+.55*(1-(r/2)**2)**.5
        b.round(r*cos(a),y,r*sin(a),.146,.065,.09,[CREAM,MILK,MILK,LEAF][i%4],6,3)
    for s in BOTH:b.crest(0,.93,s*2.06,.39,s,TEAL)
    b.finish()
    b=Piece('teapot')
    b.axis('y',(0,0,0),[(0,.97,DARK),(.15,1.15,GOLD),(.37,1.53,TEAL),(.94,1.79,JADE),(1.41,1.66,JADE),(1.75,1.19,MINT),(1.82,.99,TEAL),(1.88,1.09,GOLD),(2.04,.65,JADE),(2.08,.21,TEAL),(2.21,.18,PEACH)],22)
    b.loft('x',(0,0,0),[(x,r,r,c,0,y) for x,r,y,c in [(1.04,.61,.82,TEAL),(1.8,.47,.9,JADE),(2.16,.31,1.16,JADE),(2.44,.28,1.68,MINT),(2.76,.36,1.9,JADE),(2.84,.38,1.96,GOLD),(2.87,.27,1.96,INK)]])
    b.stroke([(-1.21,1.55,0),(-1.9,1.85,0),(-2.34,1.65,0),(-2.42,1.12,0),(-2.17,.7,0),(-1.26,.43,0)],.154,TEAL,8)
    for s in BOTH:b.crest(0,.99,s*1.8,.55,s)
    b.finish()
    b=Piece('cup')
    b.axis('y',(0,0,0),[(0,.51,TEAL),(.11,.53,GOLD),(.39,.79,PAPER),(.79,.94,MILK),(.84,.96,TEAL),(.9,.91,GOLD),(.86,.84,PAPER),(.74,.8,WOOD),(.73,.78,BRONZE)],18)
    for s in BOTH:b.crest(0,.55,s*.86,.2,s,TEAL)
    b.finish()
    b=Piece('orange')
    b.axis('y',(0,0,0),[(0,1.16,TEAL),(.22,1.87,RED),(.41,1.92,GOLD),(.39,1.76,RED2),(.23,1.55,RED)],16)
    for a in circle(5):citrus(b,1.12*cos(a),.82,1.12*sin(a),.66)
    citrus(b,0,1.49,0,.72);b.finish()
    b=Piece('sauce')
    b.axis('y',(0,0,0),[(0,.66,INK),(.18,.78,DARK),(.63,.8,WOOD),(.74,.81,GOLD),(2.01,.81,RED),(2.09,.8,GOLD),(2.36,.76,WOOD),(2.61,.41,DARK),(2.98,.35,BRONZE),(3,.44,RED2),(3.22,.42,ROSE)],16)
    for s in BOTH:b.crest(0,1.37,s*.84,.59,s)
    b.finish()
    b=Piece('stove')
    b.loft('y',(0,0,0),[(0,1.22,1.03,INK),(.12,1.3,1.11,GOLD),(.48,1.32,1.12,RED),(.55,1.27,1.05,ROSE)],16,.26)
    b.axis('y',(0,0,0),[(.55,1,INK),(.64,.97,IRON),(.67,.56,INK),(.7,.43,ORANGE)],16)
    for s in BOTH:b.trim('z',s*.68,.28,1.13,.19,.15,.15,GOLD)
    b.finish()
    b=Piece('mahjong')
    b.loft('y',(0,0,0),[(0,1.24,.65,TEAL),(.14,1.34,.73,JADE),(.31,1.34,.73,JADE),(.77,1.34,.73,MILK),(.89,1.24,.65,PAPER)],16,.26)
    for x,c in [(-.82,TEAL),(0,RED),(.82,TEAL)]:
        b.hoop('y',(x,.9,0),.29,.046,c,12,4)
        b.trim('y',x,.91,0,.158,.142,.024,c,8)
    b.finish()

def dinner():
    b=Piece('porcelain')
    b.axis('y',(0,0,0),[(0,.3,TEAL),(.04,.4,SNOW),(.096,.51,MILK),(.126,.5,TEAL),(.128,.47,GOLD),(.08,.39,PAPER),(.061,.28,MILK)],18);b.finish()
    b=Piece('crumbs')
    for i,a in enumerate(circle(8)):
        b.round(.28*cos(a),.08,.25*sin(a),.054,.017,.032,[LEAF,BAMBOO,ORANGE][i%3],6,3)
    b.round(.015,.068,.012,.21,.006,.16,BRONZE);b.finish()
    for k in ['koiDinner','jiaozi','roast','broth','shrimp','shank','baoTray','fruit','rolls','meatballs']:
        b=Piece(k)
        for a in circle(8):
            b.round(.34*cos(a),.12,.34*sin(a),.088,.05,.08,LEAF,6,3)
        if k=='koiDinner':
            b.loft('x',(0,.24,0),[(-.52,.045,.14,ROSE),(-.33,.05,.04,ROSE),(-.19,.13,.12,ORANGE),(.035,.18,.17,PEACH),(.24,.14,.14,ORANGE),(.37,.06,.035,ROSE)],10)
            for s in BOTH:
                b.round(.219,.301,.126*s,.051,.05,.032,PAPER,7,4)
                b.round(.237,.31,.15*s,.028,.028,.016,INK,6,4)
            for i in range(4):
                x=-.21+.082*i
                b.stroke([(x,.285,-.14),(x+.08,.402-abs(x)*.33,0),(x,.285,.14)],.018,CREAM)
        if k=='jiaozi':
            for a in circle(5):
                x=.25*cos(a);z=.25*sin(a)
                b.loft('x',(x,.13,z),[(-.163,.012,.024,CREAM),(-.09,.087,.098,PAPER),(.04,.1,.129,MILK),(.137,.05,.081,MILK),(.16,.01,.027,CREAM)],7)
                b.stroke([(x-.16+.04*i,.159+.106*sin(i*pi/8),z+(-1)**i*.022) for i in range(9)],.02,PEACH)
        if k=='roast':
            b.round(-.046,.24,0,.28,.19,.22,BRONZE,12)
            for s in BOTH:
                b.stroke([(-.12,.25,s*.14),(-.28,.27,s*.17),(-.39,.32,s*.21)],[.08,.11,.034],BAMBOO,8)
                b.round(-.38,.32,s*.21,.048,.043,.051,PAPER)
            b.stroke([(.05,.21,0),(.27,.22,0),(.33,.39,0),(.23,.52,0),(.11,.48,0)],[.11,.081,.058,.085,.042],BRONZE,8)
            b.round(.21,.534,.063,.022,.023,.02,INK)
        if k=='broth':
            b.axis('y',(0,0,0),[(.075,.21,DARK),(.14,.29,BRONZE),(.24,.4,RED),(.33,.41,ROSE),(.36,.405,GOLD),(.32,.37,RED2)],16)
            b.axis('y',(0,0,0),[(.3,.14,BRONZE),(.57,.082,PEACH),(.6,.096,GOLD),(.61,.068,DARK)],10)
            for a in circle(8):b.round(.269*cos(a),.33,.269*sin(a),.069,.04,.062,CREAM if sin(a)>0 else LIME,6,4)
        if k=='shrimp':
            for a in circle(6):
                def point(i):
                    d=.245+.119*cos(i*.68);u=a+.33*sin(i*.68)
                    return (d*cos(u),.18+.03*sin(i*.76),d*sin(u))
                b.stroke([point(i) for i in range(7)],[.04,.075,.068,.058,.041,.024,.054],ORANGE,8)
                b.round(*point(1),.032,.086,.034,ROSE,6,4)
        if k=='shank':
            b.loft('y',(0,0,0),[(.081,.22,.19,WOOD),(.198,.35,.31,BRONZE),(.41,.27,.26,BAMBOO),(.465,.156,.14,BRONZE)],12,.65)
            b.axis('y',(0,0,0),[(.44,.103,CREAM),(.524,.09,MILK),(.548,.118,PAPER),(.56,.08,PEACH)],8)
            b.hoop('y',(0,.33,0),.298,.014,GOLD)
        if k=='baoTray':
            steamer(b,.08,.433,.24)
            for a in circle(4):bun(b,.22*cos(a),.24,.22*sin(a),.145)
        if k=='fruit':
            for a in circle(5):citrus(b,.239*cos(a),.225,.239*sin(a),.139)
            citrus(b,0,.37,0,.154)
        if k=='rolls':
            for j in range(4):
                for i in range(5-j):
                    x=(i-(4-j)/2)*.138
                    b.axis('z',(x,.155+j*.115,0),[(-.22,.046,BRONZE),(-.192,.07,BAMBOO),(.19,.07,PEACH),(.22,.06,BAMBOO),(.221,.035,BRONZE)],7)
        if k=='meatballs':
            for a in circle(4,pi/4):
                x=.205*cos(a);z=.205*sin(a)
                b.round(x,.225,z,.166,.17,.166,BRONZE)
                for u in circle(5):b.round(x+.076*cos(u),.38,z+.076*sin(u),.018,.011,.012,CREAM,5,3)
        b.finish()

def rolling_stock():
    # A 3.3 m high carriage. The batch scales the Z dimension to each track.
    b=Piece('jadeCoach')
    b.loft('y',(0,0,0),[(-2.75,5.31,.375,INK),(-2.39,5.47,.444,IRON),(-2.17,5.5,.48,TEAL),(-1.86,5.5,.48,JADE),(-1.77,5.5,.48,GOLD),(-1.64,5.5,.48,TEAL),(-1.54,5.5,.48,GOLD),(-.36,5.5,.48,TEAL),(-.29,5.52,.5,GOLD),(-.195,5.51,.5,IRON),(-.06,5.42,.46,ICE),(0,5.29,.32,SNOW)],16,.12)
    for s in BOTH:
        for i in range(6):
            b.loft('z',((i-2.5)*1.4,-.96,s*.479),[(0,.43,.555,GOLD),(s*.013,.445,.562,GOLD),(s*.015,.372,.501,PEACH),(s*.019,.353,.486,CREAM if i%3 else GLASS)],12,.3)
        for k in BOTH:
            b.loft('z',(k*4.78,-1.32,s*.479),[(0,.99,.47,TILE),(.02*s,.95,.46,RED2),(.025*s,.89,.412,RED)],12,.23)
            b.beam(k*4.78,-.95,s*.512,.56,.59,.02,CREAM)
            b.crest(k*4.78,-1.87,s*.52,.256,s)
            for x in [2.88,4.11]:
                b.axis('z',(k*x,-2.875,0),[(s*.29,.34,INK),(s*.35,.418,IRON),(s*.397,.4,TILE),(s*.406,.214,INK),(s*.412,.14,RED)],12)
    b.finish()
    b=Piece('cloudEngine')
    b.axis('x',(0,.95,0),[(-4.79,.42,GOLD),(-4.7,.69,RED),(-4.57,.73,GOLD),(-4.56,1.14,TEAL),(-4.45,1.25,GOLD),(-4.24,1.33,TILE),(-3.68,1.38,IRON),(2.6,1.36,TILE),(2.83,1.26,TEAL)],24)
    for i in range(5):b.hoop('x',(-3.78+i*1.46,.95,0),1.37,.057,GOLD,24,5)
    b.axis('x',(0,2.1,0),[(-5.02,.21,CREAM),(-4.93,.37,PAPER),(-4.9,.424,GOLD),(-4.52,.41,BRONZE),(-4.38,.3,DARK)],14)
    b.axis('y',(-3.18,2.14,0),[(0,.57,INK),(.2,.42,GOLD),(.73,.33,IRON),(.83,.41,GOLD),(1.12,.62,RED2),(1.29,.67,RED),(1.37,.66,GOLD),(1.41,.49,INK)],14)
    for x in [-.98,.71]:b.axis('y',(x,2.1,0),[(0,.53,TEAL),(.19,.55,GOLD),(.55,.45,RED),(.69,.31,ROSE),(.76,.13,PEACH)])
    b.loft('y',(3.54,0,0),[(-.48,1.46,1.51,WOOD),(1.48,1.43,1.56,RED2),(1.59,1.46,1.58,GOLD),(3.18,1.37,1.47,RED),(3.26,1.67,1.83,GOLD),(3.4,1.72,1.87,TEAL),(3.58,1.38,1.46,JADE),(3.66,1.16,.89,SNOW)],16,.22)
    b.loft('y',(0,-.42,0),[(-.5,5.04,1.59,INK),(-.15,5.09,1.66,RED),(.08,5.02,1.63,PEACH)],16,.23)
    for s in BOTH:
        for x in [2.92,4.1]:
            b.loft('z',(x,2.32,s*1.524),[(0,.59,.513,GOLD),(.036*s,.555,.494,PEACH),(.052*s,.479,.42,CREAM)],12,.43)
        b.crest(3.5,.64,s*1.59,.63,s)
        b.stroke([(-4.55,.36,s*1.16),(-4.11,.98,s*1.45),(1.8,.98,s*1.45),(2.19,.6,s*1.54)],.075,PEACH,6)
        for x in [-3.6,-1.4,.8,3.32]:
            b.axis('z',(x,-1.2,s*1.27),[(0,.97,INK),(.23*s,1,IRON),(.34*s,.93,GOLD),(.39*s,.81,RED2),(.4*s,.675,INK)],16)
            for a in circle(8):
                b.stroke([(x,-1.2,s*1.68),(x+.751*cos(a),-1.2+.751*sin(a),s*1.68)],.053,RED)
            b.trim('z',x,-1.2,s*1.72,.265,.27,.1,GOLD)
        b.stroke([(-3.6,-1.22,s*1.82),(-1.4,-.82,s*1.82),(3.32,-.82,s*1.82)],.095,PEACH,7)
        b.lamp(-4.56,-.09,s*1.28,.75)
    b.finish()
    for k in ['valise','rider']:
        b=Piece(k);b.mask=1
        b.loft('y',(0,0,0),[(.1,.413,.278,ICE),(.16,.497,.321,SNOW),(.29,.505,.331,PAPER),(.37,.505,.331,MILK),(.48,.49,.327,MILK),(.535,.434,.284,PAPER)],16,.34)
        b.mask=0
        b.loft('y',(0,0,0),[(.284,.507,.339,DARK),(.303,.513,.344,GOLD),(.335,.513,.344,BRONZE),(.35,.511,.34,GOLD)],16,.34)
        for s in BOTH:
            b.loft('x',(.286*s,.322,0),[(-.04,.34,.222,WOOD),(-.028,.347,.224,PEACH),(.028,.347,.224,WOOD),(.04,.34,.222,GOLD)],12,.3)
            for f in BOTH:
                b.trim('z',s*.34,.094,f*.23,.094,.092,.09,INK,8)
                b.beam(s*.286,.321,f*.349,.104,.094,.024,GOLD)
            b.crest(0,.322,s*.35,.119,s,RED)
            if k=='rider':b.stroke([(.445,.47,s*.189),(.56,1.14,s*.189)],.026,IRON,6)
        if k=='rider':
            b.trim('z',.56,1.146,0,.05,.05,.48,RED)
            b.loft('y',(-.18,.531,0),[(0,.19,.31,RED2),(.076,.18,.31,RED),(.12,.139,.25,ROSE)],12,.4)
        b.finish()
    b=Piece('stationBao');bun(b,0,-.746,0,1.064)
    for k in BOTH:
        b.round(k*.33,.08,.993,.103,.161,.067,INK)
        b.round(k*.33+.026,.15,1.05,.032,.047,.03,PAPER,6,4)
        b.round(k*.535,-.114,.871,.13,.068,.055,ROSE)
    b.hoop('z',(0,-.186,1.02),.121,.031,RED2,12,5)
    b.axis('y',(0,0,0),[(.7,.12,RED),(.92,.132,ROSE),(1.03,.057,GOLD),(12,.042,TILE)],7);b.finish()
    b=Piece('lampPost')
    b.axis('y',(0,0,0),[(0,.25,TILE),(.44,.2,IRON),(.53,.17,GOLD),(.68,.097,RED2),(4.54,.07,RED),(4.69,.102,GOLD),(4.82,.073,TEAL),(5.02,.012,GOLD)],8)
    b.stroke([(0,4.23,0),(.31,4.53,0),(.71,4.63,0),(1.15,4.71,0),(1.4,4.86,0)],.072,TILE)
    b.lamp(1.13,4.33,0,.87);b.finish()
    b=Piece('scarfman')
    b.loft('y',(0,0,0),[(0,.48,.46,ICE),(.29,.692,.68,SNOW),(.62,.74,.73,MILK),(1.03,.56,.55,PAPER),(1.18,.4,.4,SNOW),(1.47,.536,.54,MILK),(1.85,.385,.38,PAPER)],12)
    b.round(0,2.113,0,.416,.416,.416,MILK,12)
    b.hoop('y',(0,1.829,0),.403,.105,RED,14)
    b.stroke([(.15,1.863,.406),(.21,1.521,.491),(.36,1.321,.472)],.114,ROSE,6)
    b.trim('z',0,2.067,.523,.085,.009,.392,ORANGE,7)
    for s in BOTH:
        b.stroke([(s*.35,1.38,0),(s*.86,1.64,0),(s*1.19,1.94,-.11)],[.08,.054,.043],WOOD)
        b.round(s*.143,2.165,.384,.053,.061,.036,INK,6,4)
    b.axis('y',(0,2.394,0),[(0,.426,TEAL),(.07,.48,TILE),(.081,.304,INK),(.28,.26,TEAL),(.32,.23,GOLD),(.34,.08,RED)]);b.finish()


def show():
    # Miniature cheering spectator. Mask 1 is dyed with an instance colour,
    # mask 2 follows the beat. Front is +Z.
    b=Piece('reveller')
    for s in BOTH:
        b.round(.132*s,.129,0,.131,.133,.195,INK,7,4)
        b.mask=2
        b.stroke([(s*.21,.79,0),(s*.39,.96,0),(s*.467,1.23,0)],[.143,.117,.089],RED,7)
        b.round(.479*s,1.264,.034,.089,.115,.103,GOLD,7,4)
        b.mask=0
    b.mask=1
    b.axis('y',(0,0,0),[(.174,.318,ICE),(.278,.366,SNOW),(.59,.33,PAPER),(.844,.297,MILK),(.92,.174,CREAM)],9)
    b.mask=0;b.hoop('y',(0,.914,0),.277,.084,RED,10,4)
    b.round(0,1.239,0,.359,.36,.341,'ffcfab',10,6)
    b.mask=1
    b.axis('y',(0,1.34,0),[(0,.395,SNOW),(.086,.393,MILK),(.274,.21,PAPER),(.3,.104,ICE)],10)
    b.mask=0;b.round(0,1.683,0,.092,.091,.093,GOLD,7,4)
    for s in BOTH:
        b.round(.128*s,1.24,.317,.038,.06,.026,INK,6,3)
        b.round(.203*s,1.159,.278,.063,.031,.028,ROSE,6,3)
    b.round(0,1.138,.326,.066,.055,.016,RED2,6,4)
    b.finish()
    b=Piece('disco')
    b.round(0,0,0,.791,.66,.791,BRONZE,20,10)
    for j in range(-4,5):
        h=j*.278;n=round(21*cos(h))
        for i,a in enumerate(circle(n,j*.12)):
            def p(u,v):return (.809*sin(u)*cos(v),.686*sin(v),.809*cos(u)*cos(v))
            w=pi*.88/n
            b.panel([p(a-w,h-.127),p(a+w,h-.127),p(a+w,h+.127),p(a-w,h+.127)],(GLASS,SKY,MINT,PAPER,ROSE,JADE)[(i+3*j)%6])
    b.hoop('y',(0,0,0),.81,.054,GOLD,24,5)
    b.axis('y',(0,0,0),[(.61,.17,BRONZE),(.72,.12,GOLD),(.84,.02,INK),(2.24,.017,INK)],8)
    b.finish()
    b=Piece('festivalWheel')
    b.hoop('z',(0,0,0),.776,.097,RED2,24,7)
    for s in BOTH:
        b.hoop('z',(0,0,s*.065),.798,.038,GOLD,24,5)
        b.crest(0,0,s*.139,.267,s)
    b.trim('z',0,0,0,.186,.186,.235,TEAL)
    for i,a in enumerate(circle(10)):
        b.stroke([(0,0,0),(.51*sin(a),.51*cos(a),0),(.736*sin(a),.736*cos(a),0)],[.04,.068,.042],PAPER if i%2 else RED,6)
    b.finish()
    b=Piece('carriage')
    for s in BOTH:
        b.stroke([(-1.24,.17,s*.42),(-.39,.478,s*.453),(0,.871,s*.465),(.59,.776,s*.49)],[.105,.205,.197,.138],RED2,8)
        b.trim('z',0,.92,.52*s,.176,.176,.28,GOLD)
    b.trim('z',0,.3,0,.136,.136,1.51,TEAL)
    b.finish()
    b=Piece('salute')
    b.axis('x',(0,0,0),[(-.72,.134,BRONZE),(-.66,.247,GOLD),(-.5,.433,RED2),(-.31,.536,RED),(-.08,.579,ROSE),(.28,.557,RED),(.35,.56,GOLD),(1.1,.524,RED),(1.2,.526,GOLD),(1.72,.578,RED2),(1.95,.693,ROSE),(2.09,.736,PEACH),(2.144,.689,GOLD),(2.12,.588,CREAM),(1.84,.535,BRONZE),(1.16,.438,INK)],24)
    for s in BOTH:
        b.crest(.729,0,s*.556,.315,s)
        b.stroke([(-.4,.23,s*.32),(-.52,.41,s*.32),(-.69,.493,s*.31),(-.79,.404,s*.31)],.049,JADE)
    for i,a in enumerate(circle(12)):
        b.stroke([(1.28,.526*cos(a),.526*sin(a)),(1.805,.631*cos(a+.22),.631*sin(a+.22))],[.02,.072],GOLD)
    b.finish()


def square():
    b=Piece('guardian')
    b.loft('y',(0,0,0),[(0,.98,1.176,TILE),(.14,1,1.19,ICE),(.21,.924,1.11,TILE),(.59,.916,1.102,IRON),(.64,.994,1.17,GOLD),(.74,.988,1.157,STONE)],16,.21)
    b.crest(0,.408,1.122,.219)
    b.loft('y',(0,0,-.14),[(.74,.681,.76,TILE),(1,.744,.783,STONE),(1.32,.669,.625,ICE),(1.6,.482,.568,STONE,0,.2),(1.98,.61,.545,ICE,0,.324)])
    for s in BOTH:
        b.stroke([(s*.33,1.67,.228),(s*.356,1.346,.395),(s*.41,.868,.554)],[.266,.223,.209],ICE,8)
        b.round(.416*s,.905,.659,.296,.184,.321,SNOW,9,4)
        for i in [-1,0,1]:b.round(.41*s+i*.139,.892,.886,.083,.092,.124,PAPER,6,3)
    b.hoop('y',(0,1.653,.096),.626,.095,RED,16)
    b.round(0,1.423,.72,.16,.18,.143,GOLD)
    b.round(0,2.192,.278,.705,.638,.6,ICE,14)
    for i,a in enumerate(circle(12)):
        x=.672*sin(a);y=2.16+.581*cos(a)
        b.round(x,y,.133,.249,.231,.233,STONE,9,5)
        b.hoop('z',(x,y,.319),.108,.037,ICE,9,4)
    for s in BOTH:
        b.round(.56*s,2.566,.494,.161,.188,.117,SNOW)
        b.round(.28*s,2.278,.791,.164,.16,.072,INK)
        b.round(.26*s,2.322,.853,.058,.052,.036,GOLD,7,4)
        b.stroke([(.115*s,2.414,.854),(.341*s,2.504,.807),(.603*s,2.429,.751)],[.053,.096,.045],PAPER,7)
        b.round(.155*s,2.021,.835,.237,.175,.164,SNOW)
        b.trim('y',.237*s,1.87,.918,.02,.066,.149,MILK,7)
    b.round(0,2.135,.969,.165,.093,.086,TEAL)
    b.crest(0,2.641,.758,.19)
    b.finish()
    b=Piece('fireDrum')
    b.axis('y',(0,0,0),[(0,.53,WOOD),(.08,.61,BRONZE),(.157,.68,GOLD),(.32,.729,RED2),(.615,.767,RED),(.932,.71,ROSE),(1,.687,BRONZE),(1.058,.647,GOLD),(1.11,.6,PAPER),(1.112,.439,MILK)],20)
    for a in circle(14):
        for y in [.291,.929]:b.round(.725*cos(a),y,.725*sin(a),.041,.047,.041,GOLD,6,3)
    for s in BOTH:b.crest(0,.611,s*.762,.243,s)
    b.hoop('y',(0,1.114,0),.418,.016,RED,18,4)
    b.finish()
    b=Piece('censer')
    b.axis('y',(0,0,0),[(0,.896,IRON),(.18,.962,STONE),(.226,.858,ICE),(.236,.537,TILE),(.563,.47,BRONZE),(.674,.686,GOLD),(.957,.907,TEAL),(1.22,.894,JADE),(1.374,.82,TEAL),(1.46,.96,BRONZE),(1.565,.954,GOLD),(1.58,.802,PEACH),(1.48,.762,DARK)],18)
    for s in BOTH:
        b.hoop('z',(s*.897,1.388,0),.24,.058,GOLD,12)
        b.crest(0,1.061,s*.912,.281,s)
    for x in [-.2,0,.2]:
        b.stroke([(x,1.48,0),(1.25*x,2.41,0)],.024,RED)
        b.round(1.25*x,2.41,0,.041,.061,.041,GOLD,6,3)
    b.finish()
    b=Piece('battery')
    b.loft('y',(0,0,0),[(0,1.3,1.3,INK),(.19,1.35,1.35,GOLD),(.24,1.27,1.27,RED2),(1.39,1.27,1.27,RED),(1.46,1.35,1.35,PEACH),(1.56,1.34,1.34,GOLD),(1.58,1.21,1.21,INK)],16,.145)
    for x in BOTH:
        for z in BOTH:b.axis('y',(x*1.234,0,z*1.234),[(0,.152,BRONZE),(1.58,.11,GOLD),(1.67,.19,BRONZE),(1.84,.138,PEACH),(1.98,.01,GOLD)],8)
    b.finish()
    b=Piece('jars')
    for x,z in [(-.4,.34),(.4,.27),(0,-.35)]:
        b.axis('y',(x,0,z),[(0,.291,DARK),(.35,.417,BRONZE),(.681,.408,WOOD),(.89,.276,DARK),(.977,.244,GOLD),(1,.334,RED2),(1.12,.248,RED),(1.16,.19,ROSE)],10)
        b.crest(x,.526,z+.419,.228)
    b.finish()
    b=Piece('crates')
    for x,y,z,r in [(-.44,0,.06,.48),(.474,0,-.11,.443),(.01,.95,0,.422)]:
        b.loft('y',(x,y,z),[(0,r,r,DARK),(.13,r,r,WOOD),(.16,r,r,PEACH),(1.65*r,r,r,BAMBOO),(1.8*r,r,r,GOLD),(2*r,r,r,WOOD)],12,.17)
        for s in BOTH:
            b.crest(x,y+r,z+s*(r+.01),r*.681,s,RED2)
            b.beam(x+s*r*.74,y+r,z,.081,r*2,r*2.035,BRONZE)
    b.finish()
    b=Piece('wick')
    b.stroke([(.192*cos(a),.07+.018*a,.192*sin(a)) for a in (i*.39 for i in range(39))],.049,CREAM,6)
    b.stroke([(-.15,.32,.117),(-.02,.44,.044),(.118,.487,0)],.046,BRONZE,6)
    b.round(.12,.48,0,.06,.061,.061,ORANGE)
    b.finish()
    b=Piece('powder')
    b.axis('y',(0,0,0),[(0,.176,WOOD),(.163,.248,BAMBOO),(.339,.207,BRONZE),(.384,.125,GOLD),(.45,.1,RED),(.516,.173,ROSE)],10)
    b.crest(0,.209,.239,.134);b.finish()
    b=Piece('mortar')
    b.axis('y',(0,0,0),[(-.25,.193,INK),(-.18,.192,BRONZE),(.203,.173,IRON),(.25,.192,GOLD),(.263,.137,CREAM),(.1,.13,INK)],10)
    b.finish()
    for name,h,r,yy in [('fireTube',.546,.158,0),('shell',.575,.131,-.15),('skyBloom',4.22,.567,0)]:
        b=Piece(name)
        b.axis('y',(0,yy,0),[(t*h,w*r,c) for t,w,c in [(0,.631,WOOD),(.07,1,RED2),(.125,1.036,GOLD),(.156,1,PEACH),(.55,.963,RED),(.612,1.04,GOLD),(.677,.953,ROSE),(.693,1.311,RED2),(.735,1.226,GOLD),(.952,.201,PEACH),(1,.016,CREAM)]],12)
        for s in BOTH:b.crest(0,yy+.385*h,r*s,.72*r,s)
        if name=='skyBloom':
            for a in circle(6):
                b.stroke([(.754*cos(a),0,.754*sin(a)),(.724*cos(a),.762,.724*sin(a)),(.49*cos(a),1.25,.49*sin(a))],[.063,.209,.084],GOLD,6)
            for i in range(3):b.hoop('y',(0,1.086+i*.191,0),.566,.053,JADE)
        b.finish()


def mine():
    # Keep the painted portion of the grab separate from the rotating jaws.
    b=Piece('grab')
    b.hoop('z',(0,.666,0),.084,.024,GOLD,12,5)
    b.axis('y',(0,0,0),[(.172,.107,IRON),(.237,.184,GOLD),(.291,.197,TEAL),(.348,.206,INK),(.409,.188,PEACH),(.48,.128,RED),(.518,.083,ROSE),(.61,.05,IRON)],12)
    b.mask=3;b.trim('z',0,.305,.132,.122,.11,.134,MILK)
    for s in BOTH:
        b.mask=1 if s<0 else 2
        b.trim('z',.1*s,.24,0,.071,.071,.22,IRON,8)
        b.stroke([(s*x,y,z) for x,y,z in [(.1,.24,0),(.256,.185,0),(.351,.062,0),(.308,-.085,0),(.192,-.178,.024),(.067,-.204,.036)]],[.061,.079,.064,.059,.043,.006],GOLD,7)
        b.trim('z',s*.329,.052,0,.072,.072,.144,TEAL,8)
    b.finish()
    b=Piece('nugget')
    for x,y,z,r in [(-.176,.042,0,.391),(.174,-.166,.031,.329),(.139,.227,-.014,.288),(-.187,-.266,.16,.176),(.11,.071,.19,.18)]:
        b.loft('y',(x,y,z),[(-.93*r,.49*r,.56*r,BRONZE),(-.46*r,.92*r,.93*r,ORANGE),(.34*r,r,r,PEACH),(.79*r,.69*r,.86*r,GOLD),(.926*r,.36*r,.483*r,CREAM)],7,.78,phase=x*4)
    b.finish()
    b=Piece('sycee')
    def wings(p,i,a):return (p[0],p[1]+p[0]**2*(i*.217),p[2])
    b.loft('y',(0,0,0),[(-.349,.34,.212,BRONZE),(-.248,.428,.263,ORANGE),(-.013,.546,.322,PEACH),(.128,.584,.337,GOLD),(.151,.53,.288,CREAM),(.084,.461,.276,BRONZE),(.028,.315,.202,PEACH)],14,warp=wings)
    b.round(0,.147,0,.323,.242,.271,GOLD,12)
    b.crest(0,-.059,.332,.137,1,RED2)
    b.finish()
    def ore(b,x,y,r,h,a,gem):
        cs=['a70645','de174a','ff3b5c','ff8691','ffd8b9'] if gem else [IRON,'7389b1',ICE,SNOW,'fffaff']
        def tilt(p,i,k):return (p[0]*cos(a)+p[1]*sin(a),p[1]*cos(a)-p[0]*sin(a),p[2])
        b.loft('y',(x,y,0),[(v*h,q*r,q*r,c) for (v,q),c in zip([(-.42,.42),(.03,1),(.18,.961),(.476,.52),(.545,.39)],cs)],7,phase=.34,warp=tilt)
    for name in ['garnet','coral','silver','lode']:
        b=Piece(name)
        if name=='garnet':ore(b,0,-.031,.418,.892,.22,True)
        if name=='coral':
            for k in [-1,0,1]:ore(b,k*.205,-.043-abs(k)*.06,.236-.05*abs(k),.816-.292*abs(k),.649*k,True)
        if name=='silver':
            for k in [-1,1]:ore(b,.313*k,-.124,.307,1.04,.636*k,False)
            ore(b,0,-.053,.438,1.524,0,False)
        if name=='lode':
            b.round(0,-.184,0,.703,.501,.494,TILE,9,4)
            for i in range(4):ore(b,(i-1.5)*.261,.16,.274,.81+.25*(i%2),.36*(i-1.5),False)
            b.crest(0,-.133,.52,.268,1,MINT)
        b.finish()
    for name,hue in [('slate',STONE),('basalt',IRON),('socket',DARK)]:
        b=Piece(name)
        def chip(p,j,a):
            x,y,z=p;f=1+.079*sin(a*3+3.91)+.064*cos(a*5+j*1.39)
            return (x*f,y*f,z+.05*cos(a*3+j*2))
        rows=[(-.518,1.12,INK),(-.218,1.142,hue),(-.014,1.032,WOOD),(-.124,.835,INK),(-.549,.66,INK)] if name=='socket' else [(-.412,.341,TILE),(-.206,.563,IRON),(.156,.628,hue),(.324,.536,STONE),(.443,.251,hue)]
        b.loft('z',(0,0,0),[(z,r,r,c) for z,r,c in rows],10 if name=='socket' else 7,warp=chip)
        if name=='slate':
            b.stroke([(-.416,.155,.331),(-.206,-.042,.497),(.141,.03,.482),(.317,-.121,.391)],[.014,.037,.025,.01],ICE,4)
        elif name=='basalt':
            b.stroke([(-.239,-.1,.454),(.241,.134,.436)],.059,CREAM,6)
            for s in BOTH:
                for k in BOTH:b.round(.248*s,.118*s+.057*k,.436,.071,.081,.079,PAPER,6,4)
        b.finish()
    b=Piece('scout')
    b.loft('x',(0,0,0),[(-.512,.076,.103,INK),(-.422,.22,.213,RED2),(-.301,.282,.29,TEAL),(-.203,.311,.298,JADE),(-.158,.317,.329,GOLD),(.145,.322,.338,RED),(.276,.258,.281,ROSE),(.399,.176,.195,PEACH)],14,.83)
    for s in BOTH:
        b.axis('z',(.144,.068,s*.273),[(0,.174,TEAL),(s*.067,.147,GOLD),(s*.084,.119,INK),(s*.106,.077,MINT)],10)
        b.stroke([(-.283,-.075,s*.214),(-.376,-.176,s*.329),(-.432,-.289,s*.375)],[.087,.072,.012],GOLD)
    b.trim('y',0,.327,0,.091,.054,.116,IRON,8);b.finish()
    b=Piece('borer')
    b.axis('x',(0,0,0),[(-.041,.128,IRON),(.009,.139,GOLD),(.041,.157,TILE),(.302,.007,ICE)],9)
    b.stroke([(.05+i*.009,(.151-i*.0054)*sin(i*.53),(.151-i*.0054)*cos(i*.53)) for i in range(27)],.021,GOLD,5)
    b.finish()
    b=Piece('rotor')
    b.axis('y',(0,0,0),[(0,.084,INK),(.094,.069,JADE),(.146,.034,PEACH)],8)
    for s in BOTH:b.loft('x',(0,.074,0),[(0,.04,.016,BRONZE),(s*.274,.083,.024,GOLD),(s*.39,.077,.018,PEACH),(s*.421,.041,.014,CREAM)],8)
    b.finish()
    b=Piece('satchel')
    b.axis('y',(0,0,0),[(-.294,.11,WOOD),(-.215,.2,RED2),(-.079,.142,RED),(-.038,.091,GOLD),(.02,.13,ROSE)],9)
    for s in BOTH:b.crest(0,-.175,s*.192,.1,s)
    b.finish()
    b=Piece('silkLamp');b.lamp(0,0,0);b.finish()


def landmarks():
    b=Piece('cartridge')
    b.axis('x',(0,0,0),[(-.0165,.0054,BRONZE),(-.0147,.006,GOLD),(-.014,.005,WOOD),(-.012,.0058,PEACH),(.009,.0056,GOLD),(.012,.0041,PEACH),(.014,.0041,GOLD),(.014,.0034,BRONZE),(.008,.0034,DARK)],9);b.finish()
    b=Piece('shadeHull');b.beam(0,.5,0,1,1,1,INK);b.finish()
    # A cable rises from the crown of a site lantern to an outer pole. Stretch
    # along local Z without moving the lantern to keep A/B landmarks readable.
    b=Piece('guyline')
    b.stroke([(0,.92,0),(0,.95,4.14),(0,1.064,9.54),(0,1.38,14.58),(0,1.77,18)],.029,INK,5)
    b.finish()
    b=Piece('sailboat')
    b.loft('y',(0,0,0),[(0,7.62,1.67,DARK),(.65,8.6,2.33,WOOD),(1.98,9.56,2.66,RED2),(2.19,9.66,2.719,GOLD),(2.42,9.86,2.74,TEAL)],22,.71)
    for k in BOTH:
        b.stroke([(x,2.55+.006*x*x,k*2.24*(1-(x/10)**2)**.5) for x in range(-9,10)],.094,PEACH,6)
    for x,h,w in [(-4,10.4,2.38),(1,14,3.57),(6,9.52,2.19)]:
        b.trim('y',x,h*.5+1,0,.18,.085,h-1,WOOD,8)
        def p(i,j):
            t=i/7;u=j/4
            return (x+w*(-.71+1.45*u+.53*t-.22*t*u),3.69+(h-3.86)*(t*.89+.1*u),.17+sin(t*pi)*.89+sin(u*pi)*.65)
        for i in range(8):
            b.stroke([p(i,j) for j in range(5)],.047,DARK,5)
            if i:
                for j in range(4):
                    pts=[p(i-1,j),p(i-1,j+1),p(i,j+1),p(i,j)]
                    b.panel(pts,PEACH if i==6 else RED if i%2 else ROSE)
                    b.panel(pts[::-1],RED2 if i!=6 else GOLD)
        b.panel([(x,h,.04),(x+2.37,h+.14,.17),(x+1.7,h-.29,.15),(x,h-.46,0)],GOLD)
        b.panel([(x,h-.46,0),(x+1.7,h-.29,.15),(x+2.23,h-.72,0),(x,h-.92,0)],PEACH)
    for x in [-6,-2,2,6]:b.lamp(x,2.64,2.45,1.21)
    b.finish()
    b=Piece('sunshade')
    def arch(x,z):return (x,-.64*(1-(z/4)**2)+.16*sin(4.4*x+z*.47),z)
    for i in range(18):
        x=i*.34-3.06
        for j in range(8):
            z=j-4;pts=[arch(x,z),arch(x+.34,z),arch(x+.34,z+1),arch(x,z+1)]
            c=[RED2,RED,PEACH,MILK,MILK,ORANGE][i%6]
            b.panel(pts,c);b.panel(pts[::-1],c,0,.87)
        b.stroke([arch(x,-4),arch(x+.17,-4),arch(x+.34,-4)],.037,GOLD)
    for s in BOTH:
        for t in BOTH:b.trim('y',s*3,-1.41,t*4,.092,.071,3.57,BRONZE,7)
        b.stroke([arch(s*3,j) for j in range(-4,5)],.058,GOLD,5)
        for j in range(-3,4):
            x,y,z=arch(s*3,j)
            b.panel([(x,y,z-.45),(x,y,z+.45),(x,y-.36,z+.205),(x,y-.36,z-.205)],ROSE if j%2 else GOLD)
            b.panel([(x,y-.36,z+.205),(x,y-.47,z),(x,y-.36,z-.205)],PEACH)
            b.trim('y',x,y-.52,z,.037,.013,.24,CREAM,5)
    b.finish()
    b=Piece('loggia')
    # A cross-street covered passage, suspended well above the combat volume.
    for s in BOTH:
        for j in range(16):
            a=j*pi/16;d=(j+1)*pi/16
            def p(t,k,r):return (k,r*sin(t),r*cos(t))
            f=s*1.02
            c=CREAM if j%2 else 'e2ab79'
            b.panel([p(a,f,3.5),p(d,f,3.5),p(d,f,4),p(a,f,4)],c)
            b.panel([p(a,f,3.966),p(d,f,3.966),(f,4.05,3.966*cos(d)),(f,4.05,3.966*cos(a))],BRONZE)
            b.panel([p(a,0,3.5),p(d,0,3.5),p(d,f,3.5),p(a,f,3.5)],WOOD)
        if s==1:b.beam(0,4.06,0,2.36,.206,8.14,'ffd192')
        b.stroke([(s*.922,5.097,-4),(s*.922,5.097,4)],.082,TEAL,7)
        for i in range(-7,8):
            b.trim('y',s*.922,4.61,i*.52,.055,.086,.937,TEAL,7)
            if i%3==0:b.lamp(s*1.1,4.1,i*.52,.797)
        for j in range(36):
            z=-3.99+j*.23
            b.stroke([(0,6.4,z),(.62*s,6.17,z),(s*1.45,5.936,z)],.121,ROSE if j%3==0 else RED,6)
        for j in [-3.9,0,3.9]:b.trim('y',s*.84,5.1,j,.146,.108,2.16,WOOD,8)
    b.finish()


def terminus():
    # Separate platform-side leaves slide behind the window panels.
    b=Piece('expressDoor')
    b.loft('y',(0,0,0),[(0,1.98,.115,INK),(.11,2,.119,BRONZE),(.29,2,.121,TEAL),(.36,2,.124,GOLD),(.73,2,.122,TEAL),(.81,2,.125,GOLD),(2.85,2,.122,TEAL),(3.06,1.9,.1,IRON)],12,.105)
    for s in BOTH:
        b.loft('z',(0,1.91,0),[(s*.12,.69,1.43,WOOD),(s*.157,.682,1.405,GOLD),(s*.165,.584,1.31,BRONZE),(s*.169,.558,1.292,CREAM)],16,.32)
        b.beam(0,1.95,.175,.058,1.14,.038,WOOD)
        b.stroke([(s*1.67,.91,.104),(s*1.67,1,.245),(s*1.67,1.51,.245),(s*1.67,1.61,.1)],.06,GOLD,7)
        b.crest(s*1.71,2.42,.124,.179)
    b.crest(0,.79,.143,.365)
    b.finish()
    b=Piece('expressHall')
    b.loft('x',(0,3.33,0),[(-4.05,2.32,.37,TEAL),(4.05,2.32,.37,IRON)],20,.39)
    b.beam(0,1.6,-2.11,8.31,3.2,.36,TEAL)
    b.beam(0,1.67,-1.911,8,2.75,.051,CREAM)
    b.beam(0,-.14,0,8.28,.28,4.54,WOOD)
    b.beam(0,-.63,0,8.15,.7,3.91,INK)
    b.loft('z',(0,3.11,2.19),[(0,.27,4.23,BRONZE),(.17,.245,4.25,GOLD),(.23,.21,4.16,RED)],12,.1)
    for i in range(13):b.round((i-6)*.64,3.13,2.44,.087,.086,.055,CREAM,8,4)
    for j,x in enumerate([-3,-1,1,3]):
        b.loft('x',(x,.92,-1.68),[(-.83,.22,.54,RED2),(-.7,.26,.61,RED),(.7,.26,.61,ROSE),(.83,.22,.54,RED2)],12,.4)
        b.loft('y',(x,.64,-1.28),[(-.62,.58,.35,DARK),(-.14,.65,.45,WOOD),(-.12,.9,.5,GOLD),(0,.914,.52,RED),(.14,.82,.41,ROSE)],12,.28)
        b.beam(x,2.19,-1.52,1.89,.092,.83,GOLD)
        b.loft('x',(x,2.48,-1.5),[(-.66,.3,.205,TEAL),(-.57,.33,.241,JADE),(.57,.33,.241,TEAL),(.66,.31,.212,JADE)],12,.42)
        for s in BOTH:b.beam(x+s*.37,2.716,-1.5,.092,.04,.529,PEACH)
    for s in BOTH:
        b.beam(s*4.09,1.59,2.15,.215,3.18,.46,GOLD)
        b.lamp(s*3.73,2.42,1.87,.69)
    b.finish()
    b=Piece('expressWing')
    b.loft('x',(0,1.51,0),[(-13.5,2.29,1.68,TEAL),(-13.32,2.3,1.75,JADE),(13.31,2.3,1.75,TEAL),(13.5,2.21,1.68,INK)],24,.22)
    b.loft('x',(0,3.29,0),[(-13.5,2.31,.4,TEAL),(-13.37,2.34,.414,IRON),(13.37,2.34,.414,SKY),(13.5,2.31,.4,IRON)],20,.35)
    b.beam(0,-.54,0,26.6,.65,3.66,INK)
    for x in [-11.6,-9.9,9.9,11.6]:
        for s in BOTH:
            b.axis('z',(x,-.68,s*1.66),[(0,.57,IRON),(.25*s,.56,INK),(.34*s,.51,BRONZE),(.4*s,.332,RED),(.41*s,.16,GOLD)],12)
    for s in BOTH:
        for h,w,c in [(.34,.069,JADE),(.61,.16,GOLD),(.895,.057,PEACH),(3.15,.11,GOLD)]:
            b.beam(0,h,2.303*s,26.96,w,.055,c)
        for j in range(9):
            x=(j-4)*2.89
            b.loft('z',(x,1.963,2.3*s),[(0,.796,1.098,IRON),(.034*s,.733,1.04,GOLD),(.053*s,.667,.964,WOOD),(.058*s,.608,.91,CREAM if j%3 else PEACH)],12,.32)
            b.beam(x,1.96,s*2.37,.071,1.21,.052,TEAL)
            b.loft('z',(x-.4,1.49,2.375*s),[(0,.202,.298,INK),(.023*s,.126,.281,IRON)],8,.58)
            b.round(x-.4,1.74,2.38*s,.18,.205,.047,INK,8,4)
            if j%2==0:b.crest(x+1.37,1.87,s*2.307,.283,s)
    for i in range(9):
        x=(i-4)*2.89
        b.beam(x,3.82,1.94,1.42,.264,.5,BRONZE)
        for j in [-1,0,1]:
            b.stroke([(x+.44*j,3.8,1.86),(x+.44*j,4.38,2.395),(x+.44*j,4.5,2.511)], [.157,.14,.169],GOLD if not j else RED,8)
            b.stroke([(x+.44*j,4.43,2.442),(x+.44*j,4.51,2.523)],.112,INK,8)
    b.finish()
    b=Piece('checkGate')
    b.loft('y',(0,0,0),[(0,1.026,.082,RED2),(.142,1.084,.093,RED),(.256,1.083,.097,PEACH),(1.75,1.084,.095,RED),(1.829,1.1,.103,GOLD),(1.951,1.12,.177,INK),(2,1.061,.146,IRON)],12,.18)
    for s in BOTH:
        for h in [.45,.98,1.503]:
            x=s*.86
            b.panel([(x,h-.122,.1),(x,h+.036,.1),(s*.54,h+.162,.1),(s*.54,h+.014,.1)],CREAM)
        b.beam(s*1.03,1,.112,.041,1.8,.054,GOLD)
    b.axis('z',(0,1.051,.108),[(0,.433,BRONZE),(.05,.418,GOLD),(.09,.372,RED2)],16)
    b.beam(0,1.05,.213,.598,.151,.04,CREAM)
    b.finish()
    b=Piece('sweepPole')
    b.axis('x',(0,0,0),[(0,.244,BRONZE),(.02,.254,GOLD),(.092,.213,RED),(.159,.219,RED2),(.165,.235,GOLD),(.187,.229,GOLD),(.212,.219,TEAL),(.238,.218,JADE),(.25,.221,GOLD),(.268,.213,GOLD),(.83,.124,RED),(.865,.138,ROSE),(.895,.146,GOLD),(.92,.12,ORANGE),(.985,.104,RED),(1,.069,BRONZE)],14)
    for a in circle(6):b.stroke([(.27,.204*cos(a),.204*sin(a)),(.46,.184*cos(a+.66),.184*sin(a+.66)),(.83,.123*cos(a+1),.123*sin(a+1))],.012,PEACH,4)
    b.finish()

def bandstand():
    b=Piece('speaker')
    b.loft('y',(0,0,0),[(-.5,.754,.592,INK),(-.43,.808,.66,BRONZE),(-.34,.816,.671,GOLD),(-.26,.81,.658,IRON),(3.81,.814,.653,'342239'),(3.91,.829,.669,RED2),(3.976,.8,.642,GOLD),(4,.766,.635,WOOD)],16,.21)
    for s in BOTH:
        b.stroke([(s*.74,-.385,.64),(s*.756,3.867,.64)],.04,GOLD,7)
        for y in [.22,1.78,3.294]:
            for i in range(4):b.beam(s*.815,y+.093*i,-.1,.033,.052,.74,INK)
        for h in [-.239,3.693]:b.crest(.54*s,h,.67,.159)
    b.finish()
    b=Piece('woofer')
    b.axis('z',(0,0,0),[(-.29,.868,INK),(-.19,.991,WOOD),(-.032,1,BRONZE),(.039,.98,GOLD),(.085,.921,INK),(.09,.83,IRON),(.008,.78,INK),(-.08,.63,'4f4661'),(-.134,.52,INK),(-.18,.332,'494063'),(-.181,.295,BRONZE),(-.098,.27,GOLD),(-.027,.194,PEACH),(-.017,.136,RED2)],24)
    for a in circle(8):
        b.trim('z',.971*cos(a),.971*sin(a),.039,.028,.022,.039,CREAM,6)
    b.crest(0,0,-.014,.14)
    b.finish()


# The village workshop also uses Piece. Import it without touching a scene.
if __name__ == '__main__':
    reset()
    launcher()
    charge()
    neighbourhoods()
    kitchen()
    dinner()
    rolling_stock()
    show()
    square()
    mine()
    landmarks()
    terminus()
    bandstand()
    save('lantern')
