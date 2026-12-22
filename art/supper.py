"""Food mascots for the dining table and winter street furniture.
The folds follow a pinched crescent, with a separate pleated rim.
"""
from math import cos,sin,pi
from mathutils import Vector
from studio import tint
W='fff4da';D='452037';R='dd2538';Y='ffbb35';G='5ba042';P='ff8b87';V='354465'
def extras(Piece):
    class Food(Piece):
        # The marching shader needs part, team-dye and surface tags per corner.
        def __init__(self,key):
            super().__init__(key)
            self.tags=[];self.tag()
        def tag(self,part=0,dye=0,gloss=0):
            self.active=(part,dye,gloss)
        def vert(self,p,weights='body'):
            self.tags.append(self.active)
            return super().vert(p,weights)
    def roundel(x,y,z,w,h,d,c,n=8):
        b.turned(x,y,z,[(-h,.35),(-h*.5,.88),(.08*h,1),(.68*h,.78),(h,.31)],c,n,(w,d))
    def stroke(ps,r,c,n=5):
        # Sweep a faceted curve through the given control points.
        vs=list(map(Vector,ps));old=None
        tangent=None
        for j,p in enumerate(vs):
            normal=(vs[min(len(vs)-1,j+1)]-vs[max(0,j-1)]).normalized()
            if tangent is None:tangent=normal.orthogonal()
            side=normal.cross(tangent).normalized();tangent=side.cross(normal).normalized()
            rr=r[j] if type(r)==list else r
            ring=[p+rr*(cos(a)*tangent+sin(a)*side) for a in [k*2*pi/n for k in range(n)]]
            if old:
                for k in range(n):
                    i=(k+1)%n
                    b.panel([old[k],old[i],ring[i],ring[k]],c,0,.9+.1*sin(2*pi*k/n))
            else:b.face([b.vert(o) for o in reversed(ring)],c)
            old=ring
        b.face([b.vert(o) for o in ring],c)
    def flag(z,h):
        stroke([(-.31,.51,z),(-.36,h,z)],.023,Y)
        b.tag(0,1)
        b.panel([(-.36,h,z),(-.78,h-.16,z+.02),(-.64,h-.28,z+.02),(-.35,h-.41,z)],R)
        b.tag()
        roundel(-.36,h,z,.05,.075,.05,Y,6)
        roundel(-.53,h-.2,z,.067,.072,.04,Y,5)
    for i,key in enumerate(('pork','prawn','pepper','chef','porkKing','prawnKing','pepperKing')):
        k=i%4;big=i>3
        b=Food(key);dough=['ffebc2','ffe2ce','ffc197','fff1d4'][k]
        w=[1.04,.94,1,1.01][k]
        # Belly sections. The top purses towards the fluted seam.
        n=18
        for j in range(n):
            def rim(index,layer):
                a=2*pi*index/n
                y,x,z=[(.215,.141,.24),(.298,.321,.439),(.49,.389,.502),
                       (.649,.346,.47),(.795,.213,.39),(.911,.072,.31)][layer]
                return x*cos(a),y-.11*layer/5*sin(a)**2,z*sin(a)*w
            for q in range(5):
                b.panel([rim(j+1,q),rim(j,q),rim(j,q+1),rim(j+1,q+1)],'efaf63' if q==0 else dough,0,.93+.065*cos(j*.35))
        for layer in (0,5):b.face([b.vert(rim(j,layer)) for j in range(n)],dough)
        for j in range(24):
            def pleat(t,u):
                a=-1.32+2.64*t/24
                return ((.07 if t%2 else -.07)*u,.52+(.36+.173*u)*cos(a),(.43+.14*u)*sin(a)*w)
            b.panel([pleat(j,0),pleat(j,1),pleat(j+1,1),pleat(j+1,0)],W,0,1 if j%2 else .92)
        b.tag(0,1)
        b.turned(0,.408,0,[(0,1),(.047,1.02),(.09,1)],R,14,(.4,.513*w))
        b.tag()
        roundel(.399,.442,0,.035,.064,.073,Y,6)
        for s in (-1,1):
            b.tag(0,0,2)
            roundel(.345,.65,s*.14,.043,.075,.055,D)
            roundel(.384,.676,s*.14-.009,.012,.021,.018,'ffffff',5)
            roundel(.344,.538,s*.226,.015,.029,.05,P,6)
            stroke([(.319,.733,s*.082),(.289,.755,s*.19)],.016,D)
            b.tag(1 if s<0 else 2)
            roundel(0,.207,s*.17,.076,.157,.086,dough,6)
            roundel(.047,.077,s*.17,.145,.071,.095,[D,R,V,D][k],7)
            part=3 if s>0 else 4
            b.tag(part)
            stroke([(.01,.544,s*.412),(.096,.431,s*.474),(.236,.421,s*.506)],[.087,.079,.065],dough)
            roundel(.223,.44,s*.5,.093,.092,.095,dough)
            if k==0 and (s>0 or big):
                stroke([(.244,.36,s*.5),(.235,.73,s*.5)],.039,'893831')
                b.tag(part,0,1)
                b.beam(.324,.797,s*.50,.245,.285,.037,'b5cce1')
                b.beam(.462,.797,s*.50,.04,.294,.041,'f8fcff')
            if big:
                b.tag()
                roundel(-.03,.605,s*.451,.183,.091,.139,Y,7)
                flag(s*.278,1.484)
        b.tag()
        roundel(.38,.54,0,.019,.026,.047,'831b2e',6)
        if k==0:
            b.tag(0,0,1)
            b.turned(0,.84,0,[(0,.405),(.036,.518),(.086,.516,'ffb248'),(.214,.401),(.33,.207),(.35,.057)],V,12,(.89,1.09))
            roundel(0,1.22,0,.093,.08,.101,Y)
            if big:
                b.tag(0,1)
                stroke([(0,1.22,0),(-.095,1.493,0),(-.283,1.586,0),(-.511,1.49,0),(-.67,1.346,0)],[.039,.083,.089,.064,.012],R)
        elif k==1:
            for j in range(5):
                roundel(-.24-.153*sin(.74*j),.79+j*.128,0,.16,.156,.251-j*.034,'ff8054' if j%2 else 'ffbc8f')
            for s in (-1,1):
                stroke([(-.27,1.303,0),(-.253,1.426,s*.105),(-.289,1.563,s*.205)],[.035,.119,.022],'ff5c40',7)
                stroke([(.201,.791,s*.116),(.492,1.199,s*.25),(.471,1.439,s*.314),(.268,1.532,s*.32)],.017,'f34131')
            b.tag(3)
            if big:
                stroke([(.25,.131,.51),(.25,1.292,.51)],.038,Y)
                b.beam(.25,1.262,.51,.047,.054,.464,'adc0dc')
                for z in (.31,.51,.71):stroke([(.25,1.251,z),(.25,1.569,z)],[.067,.005],'d6e6ff')
            else:
                for j in range(6):
                    stroke([(.235+j*.125,.51,.434),(.36+j*.125,.51,.434)],.058,'f84142' if j%2 else W,8)
                roundel(1.02,.51,.434,.064,.064,.064,G)
        elif k==2:
            for s in ((-1,0,1) if big else (0,)):
                b.tag(0,0,2)
                stroke([(0,.785,s*.196),(-.01,.966,s*.306),(-.068,1.215,s*.466),(-.22,1.5,s*.58),(-.275,1.724,s*.681)],
                       [.108,.212 if big else .33,.19,.111,.019],R if not s else 'ff6e2f',9)
            b.tag();roundel(0,.863,0,.297,.093,.367,G)
            b.tag(0,0,3)
            stroke([(-.275,1.69,0),(-.351,1.807,0),(-.337,1.939,0)],[.018,.087,.005],Y,7)
        else:
            b.turned(0,.87,0,[(0,.287),(.213,.244),(.269,.337)],'fffbea')
            for j in range(6):
                roundel(.19*cos(j*pi/3),1.185,.19*sin(j*pi/3),.17,.165,.17,'fffbea',7)
            roundel(0,1.29,0,.177,.146,.181,'fffbea')
            flag(0,1.79)
            b.tag(3)
            stroke([(.234,.36,.5),(.25,1.11,.5)],.035,'8f4d23')
            roundel(.27,1.12,.5,.196,.106,.144,'aabcda')
        b.finish()
    b=Piece('snowman')
    for y,r in [(.445,.551),(1.133,.4),(1.665,.313)]:
        roundel(0,y,0,r,r,r,'ecf0ff',12)
    b.turned(0,1.366,0,[(0,.314),(.095,.356),(.182,.291)],R,12)
    stroke([(.149,1.44,.276),(.25,1.284,.348),(.184,.942,.39)],[.117,.11,.093],R,7)
    b.turned(0,1.857,0,[(0,.32),(.056,.319),(.072,.23,V),(.288,.2,R),(.315,.195,Y)],R,10)
    stroke([(0,1.645,.258),(0,1.61,.591)],[.058,.005],'ff751d',7)
    for s in [-1,1]:
        roundel(.102*s,1.749,.292,.031,.038,.019,D,6)
        stroke([(.26*s,1.061,0),(.74*s,1.42,0),(.854*s,1.665,0)],[.036,.033,.017],D)
        stroke([(.74*s,1.42,0),(.95*s,1.54,0)],.02,D)
    b.finish()
    b=Piece('persimmon')
    stroke([(0,0,0),(.14,1.308,.074),(.105,1.98,0),(.39,3.161,.19)],[.231,.145,.126,.031],'60373c',7)
    for j in range(9):
        a=j*2.4;dx=cos(a);dz=sin(a);y=1.36+j*.154;r=1.73-.081*j
        stroke([(.12,y,.04),(.62*dx,y+.51,.62*dz),(r*dx,y+.72,r*dz),(r*dx,y+1.36,r*dz)],[.095,.087,.049,.013],'70404b')
        stroke([(.62*dx,y+.57,.62*dz),(r*dx,y+.775,r*dz)],[.067,.05],'dce7ff')
        for s in [-1,1]:
            x=r*dx-s*.36*dz;z=r*dz+s*.36*dx
            stroke([(r*dx,y+.76,r*dz),(x,y+.98,z),(x+.16*dx,y+1.21,z+.17*dz)],[.035,.025,.009],'79434d')
            roundel(x,y+.849,z,.141,.132,.13,'ff822b',7)
            roundel(x,y+.97,z,.083,.037,.09,'ffeada',5)
    b.finish()
    b=Piece('porcelain')
    b.turned(0,0,0,[(0,.078),(.022,.082,V),(.03,.083),(.091,.128),(.103,.138,'384b90'),(.115,.138,W),(.135,.091)],'edf6ff',12)
    for j in range(6):roundel(.061*sin(j*pi/3),.137,.06*cos(j*pi/3),.033,.021,.024,W,5)
    b.finish()
    b=Piece('wax')
    b.turned(0,0,0,[(0,.078),(.045,.074),(.065,.034),(.304,.033,R),(.313,.028,Y),(.352,.041,'ff9018'),(.422,.002,'ffeb8b')],Y,8)
    b.finish()
    b=Piece('stool')
    b.beam(0,.384,0,.474,.086,.44,'a75036',2)
    for s in [-1,1]:
        b.beam(s*.16,.16,0,.078,.302,.334,'893533')
    b.beam(0,.17,0,.29,.073,.187,'783339')
    b.finish()
    b=Piece('post')
    b.post(0,0,0,3.6,.1)
    b.finish()
