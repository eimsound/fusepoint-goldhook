"""今晚全村靠你了 — festival workshop.

All parts have their own motion pivot in game coordinates (+Y up, +Z front).
Use Blender 4.3 or the matching bpy wheel, see art/README.md.
"""
from pathlib import Path
import sys, bpy
sys.path.insert(0, str(Path(__file__).parent))
from lantern import (Piece, circle, BOTH, TAU, GOLD, INK, ICE)
from pavilion import *
from lantern import JADE, MINT, CREAM, BRONZE, RED2, ORANGE, IRON, GLASS

MILK='fff4d6'; PLUM='532036'; AZURE='3271ad'; LAKE='176279'; CEDAR='a05936'
OAK='c38346'; RICE='f7d996'; PINK='fa7071'; SCARLET='ec4035'; CLOUD='fffdf7'
MOSS='64ad50'; LEAF='b0db59'; MANGO='ffb638'; DARKBLUE='16293a'; BLACK='1c1925'
SILK='ffedc0'; EGG='fbcc63'; STEEL='638294'

class Prop(Piece):
    """Soft edges on small tools, cast colour on the detachable lacquer."""
    def fabric(self, on=True):
        self.mask=1 if on else 0
    def soft(self,x,y,z,w,h,d,c,r=.07,n=12):
        a=min(h*.34,r,w*.32,d*.32)
        self.loft('y',(x,y,z),[
            (-h/2,w/2-a,d/2-a,tint(c,.61)),(a-h/2,w/2,d/2,tint(c,.78)),
            (h/2-a,w/2,d/2,c),(h/2,w/2-a,d/2-a,tint(c,1.1))
        ],n,.23,pi/n)
    def roundel(self,x,y,z,r,c,glint=False):
        self.axis('z',(x,y,z),[(0,r,c),(.035,r,c),(.052,r*.82,tint(c,1.14))],12)
        if glint:self.round(x-r*.28,y+r*.29,z+.053,r*.27,r*.27,.018,CLOUD,6,3)
    def star(self,x,y,z,r,c,n=5):
        ring=[]
        for j,a in enumerate(circle(n*2)):
            d=r if j%2==0 else r*.49
            ring.append((x+d*sin(a),y+d*cos(a),z))
        for j,pt in enumerate(ring):
            self.panel([pt,ring[j-1],(x,y,z+.4*r)],c,0,.84 if j%2 else 1.1)
    def lashing(self,x,y,z,r,axis='y'):
        for k in (-1,0,1):self.trim(axis,x,y+.043*k,z,r,r,.038,EGG,8)
    def tassel(self,x,y,z,d):
        self.axis('y',(x,y,z),[(-d,.115*d,RED2),(-d*.35,.072*d,SCARLET),
            (-d*.29,.11*d,GOLD),(-d*.21,.065*d,BRONZE),(-d*.1,.118*d,JADE),(0,.02*d,GOLD)],8)
    def stem(self,pts,width,c):
        self.stroke(pts,width,c,7)

def photo():
    # Brass lens, accordion bellows, bakelite shutter and a removable flash.
    b=Prop('camera')
    for a in circle(3):
        q=(sin(a)*.78,.04,cos(a)*.78)
        b.stem([q,(sin(a)*.21,1.24,cos(a)*.21)],[.059,.09],CEDAR)
        b.trim('y',q[0],.075,q[2],.076,.085,.15,BRONZE,7)
    b.soft(0,1.28,0,1.17,.15,.9,BRONZE)
    b.soft(0,1.83,-.19,1.49,1.02,.61,'265461')
    for d in BOTH:
        b.beam(.67*d,1.83,-.14,.11,1,.56,GOLD)
        b.beam(.65*d,1.85,.11,.16,.89,.15,CEDAR)
        b.trim('x',.78*d,1.76,-.22,.13,.13,.14,GOLD)
    for j in range(5):
        b.soft(0,1.83,.15+j*.085,1.03-j*.055,.94-j*.056,.14,INK if j%2 else '60353c',.04)
    b.axis('z',(0,1.83,0),[(.52,.31,BRONZE),(.57,.37,GOLD),(.67,.36,BRONZE),(.7,.32,MANGO),(.74,.31,GOLD),(.75,.247,INK),(.77,.21,GLASS)],16)
    b.roundel(0,1.82,.771,.194,'1d526d',True)
    b.trim('y',.43,2.38,-.16,.1,.11,.09,SCARLET)
    b.soft(-.06,2.395,-.1,.5,.18,.26,INK)
    b.beam(-.06,2.393,.041,.36,.12,.06,GLASS)
    b.trim('y',-.88,2.22,0,.04,.04,.88,BRONZE)
    b.axis('z',(-.88,2.72,0),[(-.22,.09,BRONZE),(0,.4,STEEL),(.07,.42,GOLD),(.081,.398,CREAM),(-.09,.156,CLOUD)],14)
    b.round(-.88,2.72,.046,.17,.17,.17,MILK)
    b.finish()
    b=Prop('coin')
    # Open square centre, concentric gold and bronze bands.
    for i,a in enumerate(circle(16,pi/4)):
        def point(t,y,r):
            d=r/max(abs(sin(t)),abs(cos(t))) if r<.2 else r
            return sin(t)*d,y,cos(t)*d
        for (y,r),(v,e,c) in zip([(-.076,.13),(-.076,.47),(-.044,.51),(.054,.51),(.09,.48),(.09,.39),(.052,.38),(.052,.16),(.079,.14),(.079,.12)],
            [(-.076,.47,BRONZE),(-.044,.51,GOLD),(.054,.51,'ce7825'),(.09,.48,GOLD),(.09,.39,'ffe28a'),(.052,.38,BRONZE),(.052,.16,MANGO),(.079,.14,GOLD),(.079,.12,CREAM),(-.076,.13,BRONZE)]):
            t=a+pi/8
            b.panel([point(a,y,r),point(a,v,e),point(t,v,e),point(t,y,r)],c)
    for a in circle(4):b.trim('y',sin(a)*.285,.063,cos(a)*.285,.052,.044,.042,GOLD,6)
    b.finish()
    b=Prop('fan')
    for j in range(12):
        a=(j-6)*pi/17;t=a+pi/17
        def side(d,r):return sin(d)*r,cos(d)*r,.048*(j%2)
        b.panel([side(a,.22),side(t,.22),side(t,.94),side(a,.94)],SCARLET if j%2 else 'fa7152')
        b.panel([side(a,.88),side(t,.88),side(t,.958),side(a,.958)],GOLD)
        b.stem([(0,0,.03),side(a,.89)],.014,BRONZE)
    b.roundel(0,0,.045,.08,GOLD);b.crest(0,.53,.088,.22,c=CREAM);b.tassel(0,-.042,0,.36)
    b.finish()
    b=Prop('mirror')
    b.soft(0,.13,0,1.9,.25,.77,CEDAR)
    b.axis('z',(0,1.39,0),[(-.21,1,WOOD),(-.09,1.12,BRONZE),(.045,1.07,GOLD),(.094,1.06,RICE),(.094,.94,BRONZE),(.073,.93,'94e0e9')],22)
    b.panel([(-.79,1.25,.08),(-.04,2.22,.08),(.21,2.23,.08),(-.67,.92,.08)],'c2fff4')
    for k in BOTH:
        b.post(1.125*k,.15,0,1.56,.08);b.round(1.125*k,1.76,0,.126,.19,.126,GOLD)
    b.finish()

def dinner():
    b=Prop('stool')
    for d in BOTH:
        for k in BOTH:
            b.stem([(.46*d,.04,.43*k),(.33*d,.68,.33*k)],.072,WOOD)
        b.beam(0,.3,.39*d,.79,.092,.081,CEDAR)
        b.beam(.39*d,.3,0,.078,.09,.78,CEDAR)
    b.soft(0,.62,0,1.19,.18,1.07,CEDAR)
    b.fabric()
    b.soft(0,.775,0,1.17,.18,1.03,SILK)
    b.finish()
    b=Prop('feastTable')
    b.axis('y',(0,0,0),[(.03,1.52,DARK),(.12,1.62,BRONZE),(.25,1.32,CEDAR),(.63,1.04,WOOD),(.83,1.64,RED2),(.95,2.9,RED2),(1.13,3.08,SCARLET),(1.19,3.15,GOLD),(1.31,3.12,WOOD),(1.36,3.07,'bd7049')],28)
    b.hoop('y',(0,1.38,0),2.68,.039,EGG,28,5)
    b.trim('y',0,1.4,0,2.02,2.02,.084,RED2,24)
    for a in circle(12):
        b.trim('y',2.87*sin(a),1.369,2.87*cos(a),.096,.073,.045,GOLD,6)
    b.finish()
    b=Prop('carryTable')
    for u in BOTH:
        for v in BOTH:
            b.stem([(1.27*u,.05,.57*v),(1.39*u,.69,.56*v)],.095,DARK)
            b.trim('y',1.26*u,.09,.57*v,.113,.102,.125,GOLD,8)
        b.soft(1.71*u,.66,0,.68,.14,.18,OAK)
        b.beam(0,.6,.57*u,2.78,.24,.13,CEDAR)
        for j in range(5):b.roundel((j-2)*.57,.58,.65*u,.065,GOLD)
    b.soft(0,.76,0,3.25,.23,1.51,RED2)
    b.soft(0,.87,0,3.29,.07,1.52,GOLD)
    b.soft(0,.952,0,3.17,.125,1.43,'994637')
    b.soft(0,1.032,0,3.19,.047,.98,'287473',.017)
    for j in BOTH:
        b.beam(0,1.06,j*.388,3.19,.009,.024,CREAM)
    b.finish()
    b=Prop('bowl')
    b.axis('y',(0,0,0),[(0,.184,INK),(.056,.208,AZURE),(.092,.244,CLOUD),(.17,.322,MILK),(.25,.366,AZURE),(.28,.385,CLOUD),(.34,.404,'f7f2d3'),(.35,.39,AZURE),(.34,.34,CLOUD),(.09,.18,ICE)],16)
    for a in circle(8):b.round(.32*sin(a),.2,.32*cos(a),.047,.044,.045,AZURE,5,3)
    b.finish()
    b=Prop('soup')
    b.trim('y',0,0,0,.344,.353,.018,'ed7532',18)
    for x,z,c in [(-.13,.07,MILK),(.083,.146,MOSS),(.18,-.097,MANGO),(-.11,-.186,LEAF)]:
        b.round(x,.02,z,.078,.041,.073,c,6,3)
    b.finish()
    b=Prop('ladle')
    b.axis('y',(0,0,.02),[(-.098,.1,STEEL),(.017,.24,INK),(.054,.251,STEEL),(.072,.216,'b8c8d7'),(-.059,.085,'8899ad')])
    b.stem([(0,.044,-.16),(0,.14,-.45),(0,.28,-1.12)],.042,GOLD)
    b.stem([(0,.22,-.82),(0,.31,-1.2)],.069,CEDAR)
    b.finish()
    b=Prop('teaStand')
    for i in BOTH:
        for j in BOTH:b.post(1.18*i,0,.52*j,2.1,.093)
    b.soft(0,.88,0,2.63,.21,1.37,CEDAR)
    b.beam(0,.43,0,2.42,.78,1.13,RED2)
    b.beam(0,.72,.58,2.18,.084,.05,GOLD)
    b.crest(0,.4,.58,.28)
    b.roof(2.33,3.15,1.95,.58,False,.16)
    for x in BOTH:b.lamp(x,1.86,.87,.65)
    b.finish()

def parade():
    # The two halves of the lion costume pivot independently. Scale the body
    # shawl along its long axis when the two dancers stretch for a landing.
    b=Prop('lionHead')
    b.round(0,.21,-.02,1,.72,.81,'b92332',14)
    for i,a in enumerate(circle(11)):
        b.round(.87*sin(a),.31+.61*cos(a),-.05,.245,.23,.55,SCARLET if i%2 else ORANGE,8,4)
    for d in BOTH:
        b.round(.95*d,.4,.15,.28,.33,.15,GOLD,9)
        b.round(.98*d,.418,.25,.22,.247,.13,RED2,8,4)
        b.round(.485*d,.47,.59,.492,.463,.238,'f9aa30',10,5)
        b.round(.485*d,.47,.675,.405,.41,.228,CREAM,12)
        b.roundel(.485*d,.48,.886,.322,LAKE)
        b.roundel(.485*d,.48,.951,.25,BLACK)
        b.round(.485*d-.095,.58,1.014,.107,.092,.04,CLOUD,8,4)
        b.stem([(.12*d,.77,.76),(.43*d,.981,.71),(.91*d,.88,.52),(1.05*d,1.11,.34)],[.087,.134,.128,.015],MILK)
        b.round(.28*d,-.04,.84,.285,.178,.26,MILK)
        b.round(.14*d,.085,1.064,.122,.092,.083,INK)
        b.crest(d*.792,.047,.687,.186,c=GOLD)
    b.axis('y',(0,.76,0),[(0,.26,BRONZE),(.24,.26,GOLD),(.35,.14,'26978a'),(.45,.2,GOLD),(.72,.025,CREAM)],8)
    b.hoop('z',(0,.715,.667),.178,.036,GOLD,12)
    b.roundel(0,.715,.692,.156,'55e1db',True)
    b.round(0,-.19,.88,.65,.106,.205,SCARLET)
    b.finish()
    b=Prop('lionJaw')
    b.soft(0,-.02,.34,1.29,.22,.82,RED2)
    b.soft(0,.061,.38,1.18,.066,.64,PINK,.02)
    for i in range(-3,4):
        b.round(i*.157,.086,.676,.073,.104,.095,CREAM,6,3)
        b.stem([(i*.137,-.08,.57),(i*.168,-.37,.68),(i*.19,-.65+.034*i*i,.53)],[.068,.093,.02],MILK)
    b.finish()
    b=Prop('lionTail')
    b.round(0,0,0,.72,.56,.53,SCARLET)
    for i in range(3):
        b.axis('y',(0,-i*.2,0),[(-.22,.78,GOLD),(-.14,.74,CREAM),(-.11,.7,RED2),(.081,.59,'d23824')],12)
    b.stem([(0,.19,-.26),(0,.46,-.57),(0,.68,-.655),(0,.8,-.55)],[.22,.19,.17,.13],PINK)
    b.round(0,.76,-.59,.245,.23,.245,EGG)
    b.finish()
    b=Prop('plumPost')
    b.axis('y',(0,0,0),[(-1.76,.58,INK),(-1.55,.64,DARK),(-1.36,.43,TEAL),(.29,.43,WOOD),
      (.38,.53,TEAL),(.44,.56,GOLD),(.66,.59,SCARLET),(.72,.93,RED2),(.78,.94,BRONZE),(.9,.95,SCARLET),
      (.954,.951,GOLD),(1,.88,'863a32')],16)
    for a in circle(9):
        b.round(.62*sin(a),.995,.62*cos(a),.052,.019,.053,GOLD,6,3)
    b.finish()
    b=Prop('greens')
    for j,a in enumerate(circle(9)):
        def v(r,d,h):
            return sin(a)*r+cos(a)*d,h,cos(a)*r-sin(a)*d
        f=.1+.2*(j%2)
        pts=[v(0,0,0),v(.21,.19,.4),v(.48,.23,.57),v(.63,0,.71+f),v(.48,-.23,.57),v(.21,-.19,.4)]
        for i,p in enumerate(pts):b.panel([p,pts[i-1],v(.33,0,.49)],MOSS if i%2 else LEAF)
        b.stem([v(0,0,0),v(.33,0,.49),v(.61,0,.69+f)],[.061,.035,.01],'d9ec7e')
    b.hoop('y',(0,.21,0),.174,.049,RED,10)
    b.finish()
    b=Prop('swallow')
    # A split-tail swallow kite with a paper compass and bamboo ribs.
    for k in BOTH:
        b.panel([(0,.68,0),(.7*k,.53,0),(1.89*k,1.12,0),(1.44*k,.085,.04)],SCARLET)
        b.panel([(0,.68,0),(1.44*k,.085,.04),(.55*k,-.48,0),(0,-.19,.12)],'169eaa')
        b.panel([(0,.1,.08),(.51*k,-.34,.05),(1.26*k,-1.34,0),(.11*k,-.74,0)],RED2)
        b.panel([(.17*k,-.49,.13),(1.25*k,-1.32,.014),(.38*k,-.64,.17)],GOLD)
        b.panel([(.23*k,.51,.116),(1.85*k,1.08,.054),(1.61*k,.661,.055),(1.29*k,.65,.072)],EGG)
        b.panel([(.4*k,-.29,.114),(1.45*k,.08,.046),(.98*k,-.22,.07)],MINT)
        b.stem([(0,.6,.04),(.68*k,.57,.06),(1.88*k,1.11,.04)],.027,BRONZE)
        b.stem([(0,-.01,.117),(1.25*k,-1.34,.07)],.031,MANGO)
        b.crest(.92*k,.24,.116,.295,c=CREAM)
        b.tassel(1.26*k,-1.31,0,.58)
    b.round(0,.16,.096,.397,.89,.111,INK,12)
    b.crest(0,.18,.267,.335,c=GOLD)
    b.round(0,.93,.07,.332,.29,.146,CREAM)
    for k in BOTH:b.roundel(.117*k,.945,.19,.088,INK,True)
    b.finish()
    b=Prop('reedScreen')
    for d in BOTH:
        b.post(1.04*d,.025,0,1.94,.08)
        b.soft(1.04*d,.145,0,.35,.23,1.18,WOOD)
    for i in range(9):
        b.beam(0,.35+i*.172,0,2,.148,.064,JADE if i%2 else TEAL)
    b.crest(0,1.06,.08,.48,c=CREAM)
    b.finish()
    b=Prop('windmill')
    for j,a in enumerate(circle(6)):
        def v(r,w,h):return sin(a)*r+cos(a)*w,h,cos(a)*r-sin(a)*w
        b.panel([v(0,0,0),v(.66,.34,.036),v(.86,-.06,.041),v(.44,-.27,.198)],JADE if j%2 else '408dc0')
        b.panel([v(.66,.34,.036),v(.86,-.06,.041),v(.68,.11,.174)],PAPER)
    b.trim('y',0,.14,0,.166,.129,.168,GOLD)
    b.finish()

def crossing():
    # A laminated ferry with a raised stem and flared gunwales.
    b=Prop('ferry')
    def section(i,w,y):
        z=i/7
        return (w*(1-.75*abs(z)**5),y+.78*abs(z)**5,5.65*z)
    layers=[(1.7,-1.03,DARK),(2.23,-.58,WOOD),(2.41,-.29,TEAL),(2.43,-.17,EGG),(2.47,.02,RED2),(2.475,.24,'b84d37'),(2.43,.3,EGG),(2.13,.29,CEDAR),(2.08,0,WOOD)]
    for i in range(-7,7):
        for k in BOTH:
            for (w,y,_),(v,h,c) in zip(layers,layers[1:]):
                b.panel([section(i,k*w,y),section(i+1,k*w,y),section(i+1,k*v,h),section(i,k*v,h)],c)
        b.panel([section(i,-2.09,0),section(i,2.09,0),section(i+1,2.09,0),section(i+1,-2.09,0)],'b87849' if i%2 else 'c88c56')
        if abs(i)<6:
            w,h,z=section(i,2.09,.006)
            b.beam(0,h,z,w*2,.012,.026,'864534')
    for k in BOTH:
        b.soft(0,.44,k*5.48,1.41,.89,.44,WOOD)
        b.soft(0,1.03,k*5.51,1.65,.3,.54,RED2)
        for z in (-3,-1,1,3):
            b.hoop('x',(k*2.46,-.12,z),.441,.103,DARKBLUE,12,6)
            b.stem([(k*2.46,.35,z),(k*2.61,.22,z),(k*2.56,.09,z)],.05,RICE)
    b.soft(0,.61,-5.08,2.12,.21,.43,TEAL)
    b.finish()
    b=Prop('paddle')
    b.axis('x',(0,0,0),[(-.41,.087,WOOD),(-.34,.09,BRONZE),(0,.057,CEDAR),
       (1.33,.067,OAK),(1.37,.071,GOLD)],8)
    b.loft('x',(0,0,0),[(1.28,.067,.044,BRONZE),(1.52,.17,.061,TEAL),(2.26,.275,.066,JADE),
        (2.36,.304,.058,EGG),(2.41,.256,.056,RED)],8,.45)
    b.finish()
    b=Prop('markerBuoy')
    b.axis('y',(0,0,0),[(-.29,.33,RED2),(.17,.5,RED),(.32,.47,PAPER),(.52,.22,SCARLET),
       (.59,.21,GOLD),(.67,.121,DARK), (1.28,.057,WOOD),(1.42,.112,GOLD)],10)
    b.fabric()
    b.panel([(0,1.34,0),(0,.84,0),(.87,1.16,.12)],CLOUD)
    b.finish()
    b=Prop('snow')
    b.round(0,0,0,1,1,1,'e5f2ff',16,11,lambda p,i,a:(p[0]*(1+.023*cos(5*a+i)),p[1],p[2]*(1+.013*sin(8*a+i))))
    for j,a in enumerate(circle(13)):
        y=.6*math.cos(j*2.3)
        r=.986*math.sqrt(1-y*y)
        b.round(sin(a)*r,y,cos(a)*r,.105,.097,.089,'c8d9ee',6,4)
    b.finish()
    b=Prop('shovel')
    b.stem([(0,.13,.02),(0,.96,0)],.054,CEDAR)
    b.hoop('z',(0,1.04,0),.14,.036,RED,10,4)
    b.soft(0,.05,0,.495,.48,.126,STEEL,.045)
    b.beam(0,-.167,.068,.5,.068,.077,ICE)
    b.finish()

def craft():
    b=Prop('laneWall')
    b.soft(0,.48,0,1.9,.96,1.9,'64747e',.04)
    b.soft(0,.91,0,1.94,.13,1.94,'374b60',.04)
    b.trim('y',0,1.055,0,1.33,1.21,.19,'325365',4)
    for k in BOTH:
        b.beam(0,.4,k*.95,1.76,.13,.032,'7e8c96')
        b.beam(k*.95,.69,0,.035,.12,1.75,'91a5ab')
        b.beam(.31*k,.24,.95,.07,.28,.023,'435264')
    # A sloped cap with slender glazed pantiles.
    for i in range(-4,5):
        x=.214*i
        b.stem([(x,1.05,.951),(x,1.268,0),(x,1.05,-.951)],.115,'446277' if i%2 else '527385')
    b.beam(0,1.395,0,1.985,.162,.19,DARKBLUE)
    b.finish()
    b=Prop('wayflag')
    b.trim('y',0,.04,0,.225,.2,.08,BRONZE,8)
    b.trim('y',0,.96,0,.056,.043,1.87,CEDAR,8)
    b.round(0,1.96,0,.089,.13,.089,GOLD)
    b.fabric()
    for i in range(5):
        def v(k,u):return .235*k,1.8-.15*k+u*(1-k*.19),.1*sin(1.24*k)
        b.panel([v(i,0),v(i+1,0),v(i+1,-.8),v(i,-.8)],SILK)
    b.fabric(False);b.star(.33,1.46,.128,.198,MILK)
    b.finish()
    b=Prop('letter')
    # Blank face takes a brush glyph from the in-game atlas.
    b.soft(0,0,0,1.59,.21,1.81,DARK)
    b.soft(0,.11,0,1.57,.079,1.76,BRONZE,.02)
    b.soft(0,.146,0,1.48,.037,1.66,GOLD,.006)
    b.fabric();b.soft(0,.167,0,1.403,.038,1.58,CLOUD,.01)
    b.finish()
    b=Prop('brush')
    b.axis('y',(0,0,0),[(0,.013,BLACK),(.24,.13,INK),(.4,.118,CREAM),(.45,.119,BRONZE),(.5,.096,GOLD),
      (.58,.077,TEAL),(1.5,.062,CEDAR),(1.61,.071,GOLD),(1.65,.064,DARK)],8)
    b.hoop('z',(0,1.73,0),.12,.021,RED,9,5)
    b.finish()
    b=Prop('paperLamp')
    b.axis('y',(0,0,0),[(0,.33,BRONZE),(.1,.41,RED2),(.16,.38,GOLD),(.24,.26,LAKE),(.4,.246,BRONZE),
      (.5,.33,BRONZE),(.55,.31,GOLD),(.63,.31,CREAM),(1,.41,'ffdd6a'),(1.27,.27,MILK),
      (1.33,.35,GOLD),(1.4,.38,TEAL),(1.62,.09,INK)],10)
    for a in circle(5):
        def pt(r,h):return sin(a)*r,h,cos(a)*r
        b.stem([pt(.31,.56),pt(.426,1),pt(.31,1.36)],.026,'9a4e28')
    b.hoop('z',(0,1.79,0),.167,.032,GOLD,10,6)
    b.finish()
    b=Prop('proscenium')
    for k in BOTH:
        b.post(7.41*k,0,0,9.88,.21)
        b.soft(k*7.41,.29,0,.986,.59,1.26,WOOD)
        for i in range(4):
            x=k*(6.28+.3*i)
            b.loft('y',(x,0,.32),[(.11,.33,.29,GOLD),(.25,.32,.26,SCARLET),
                   (3.5,.17,.17,RED2),(3.72,.19,.16,EGG),(4.06,.22,.15,RED2),
                   (9.1,.524,.23,'901b30' if i%2 else SCARLET)],8,warp=lambda p,j,a:(p[0]+k*(.57 if j in [2,3,4] else 0),p[1],p[2]))
        b.crest(7.4*k,3.83,.67,.39)
        b.tassel(7.2*k,3.7,.75,1.2)
    for y,w,h,c in [(9.36,15.3,.23,WOOD),(9.66,15.82,.41,TEAL),(9.941,15.97,.13,GOLD),
                     (.27,15.43,.52,'63313b'),(.659,15.33,.14,BRONZE)]:
        b.soft(0,y,0,w,h,.54,c)
    for i in range(-5,6):
        b.round(1.22*i,9.23,.14,.67,.38,.16,SCARLET if i%2 else RED2,8,4)
        b.tassel(i*1.22,9.06,.31,.37)
    b.finish()
    b=Prop('balance')
    b.soft(0,.09,0,2.42,.18,1.18,WOOD)
    b.soft(0,.2,0,2.15,.15,1.09,BRONZE)
    b.axis('y',(0,0,0),[(.23,.6,TEAL),(.34,.62,GOLD),(.46,.43,BRONZE),(.58,.26,JADE),
      (2.42,.15,TEAL),(2.49,.22,GOLD),(2.82,.24,DARKBLUE),(3.11,.34,BRONZE),(3.36,.21,GOLD)],10)
    b.hoop('z',(0,3.08,.07),.51,.064,GOLD,16,6)
    b.roundel(0,3.08,.295,.24,INK)
    b.roundel(0,3.08,.363,.124,GOLD,True)
    b.finish()
    b=Prop('beam')
    b.axis('x',(0,0,0),[(d,r,c) for d,r,c in
      [(-4.02,.055,BRONZE),(-3.8,.126,EGG),(-3.62,.089,TEAL),(-.51,.17,WOOD),
       (0,.19,GOLD),(.51,.17,TEAL),(3.62,.089,WOOD),(3.8,.126,EGG),(4.02,.055,BRONZE)]])
    for k in BOTH:
        b.hoop('z',(3.8*k,-.13,0),.16,.035,BRONZE,10,5)
        for j in range(5):
            b.trim('x',(j*.56+.66)*k,0,0,.163-.014*j,.163-.014*j,.035,GOLD,8)
    b.panel([(-.106,.1,.155),(.106,.1,.155),(0,1,.155)],RED)
    b.finish()
    b=Prop('pan')
    b.axis('y',(0,0,0),[(0,.28,DARK),(.06,.72,BRONZE),(.17,1.18,OAK),(.26,1.33,GOLD),(.31,1.34,EGG),
        (.33,1.23,CREAM),(.15,1,OAK),(.08,.15,BRONZE)],18)
    for a in circle(3):
        b.stem([(1.24*sin(a),.265,1.24*cos(a)),(0,2.24,0)],.026,EGG)
    b.finish()
    b=Prop('sachet')
    b.fabric()
    b.loft('y',(0,0,0),[(0,.32,.28,CREAM),(.105,.496,.394,SILK),(.46,.606,.488,CLOUD),
         (.77,.518,.386,CLOUD),(.97,.245,.231,CREAM),(1.16,.446,.29,CLOUD)],12,.74,
         warp=lambda p,j,a:(p[0],p[1]+(.105*cos(a*4) if j==5 else 0),p[2]))
    b.fabric(False)
    b.hoop('y',(0,.94,0),.289,.064,GOLD,12,6)
    b.roundel(0,.5,.438,.293,BRONZE);b.roundel(0,.5,.49,.242,MILK)
    b.tassel(.15,.942,.31,.35);b.tassel(-.145,.951,.315,.295)
    b.finish()
    b=Prop('seal')
    b.soft(0,.134,0,.65,.29,.65,RED2)
    b.soft(0,.273,0,.71,.09,.71,GOLD)
    b.axis('y',(0,.34,0),[(0,.292,TEAL),(.11,.156,JADE),(.34,.181,MINT),(.41,.27,TEAL),(.52,.218,JADE),(.56,.097,MINT)],10)
    b.finish()

def tools():
    b=Prop('ladder')
    for d in BOTH:
        b.stem([(.41*d,.017,.22),(.37*d,2.75,-.25)],.065,CEDAR)
        for i in (1,6):b.lashing(.4*d,i*.33,.22-i*.057,.081)
    for j in range(1,8):
        b.trim('x',0,.33*j,.22-j*.057,.048,.048,.87,EGG,8)
    b.finish()
    b=Prop('basin')
    b.axis('y',(0,0,0),[(0,.49,INK),(.055,.53,TEAL),(.29,.656,'4187ac'),(.39,.733,ICE),
      (.45,.746,'aee4ea'),(.466,.69,MILK),(.43,.622,'87cecf'),(.104,.458,TEAL)],16)
    for k in BOTH:
        b.hoop('y',(.698*k,.38,0),.165,.033,GOLD,10)
    b.finish()
    b=Prop('water')
    b.trim('y',0,0,0,.58,.609,.02,'52c8f8',16)
    for k in BOTH:b.round(.23*k,.023,.23*k,.126,.022,.057,'a4f2ff',6,3)
    b.finish()
    b=Prop('stove')
    b.axis('y',(0,0,0),[(0,.764,INK),(.11,.881,TEAL),(.21,.76,BRONZE),
        (.76,.764,'a04d38'),(.83,.812,GOLD),(.94,.777,IRON),(.98,.57,INK),(1.04,.448,'f78931')],12)
    b.soft(0,.416,.74,.764,.475,.142,BLACK)
    for k in range(4):
        b.round((k-1.5)*.118,.34,.821,.093,.124+.15*sin(k),.055,ORANGE if k%2 else MANGO,6,4)
    b.finish()
    b=Prop('tray')
    b.axis('y',(0,0,0),[(0,.73,WOOD),(.068,.84,RED2),(.15,.88,RED),(.17,.868,EGG),(.17,.788,GOLD),(.109,.731,RED2)],16)
    for k in BOTH:b.soft(.88*k,.175,0,.18,.075,.61,DARK)
    b.finish()
    b=Prop('lid')
    b.axis('y',(0,0,0),[(-.12,.14,INK),(-.13,.897,'566580'),(-.05,1.02,'afb6c4'),
       (.062,1.025,STEEL),(.096,.96,'d0e2eb'),(.19,.75,'7993a2'),(.28,.53,'a6b9c4'),
       (.31,.185,STEEL),(.43,.095,BRONZE),(.526,.192,CEDAR),(.61,.13,OAK)],18)
    b.hoop('y',(0,.18,0),.763,.021,EGG,16,5)
    b.finish()
    b=Prop('switch')
    b.soft(0,.12,0,1.44,.24,1.28,DARKBLUE)
    b.soft(0,.27,0,1.29,.12,1.12,BRONZE)
    b.trim('y',0,.37,0,.48,.47,.18,STEEL)
    b.hoop('y',(0,.46,0),.38,.046,EGG,16,5)
    b.finish()
    b=Prop('lever')
    b.stem([(0,0,0),(0,.93,0)],.091,IRON)
    b.trim('y',0,.43,0,.134,.109,.52,GOLD)
    b.fabric();b.round(0,.934,0,.312,.294,.312,CLOUD,12)
    b.finish()
    b=Prop('parcel')
    b.soft(0,.457,0,1.14,.89,1.05,OAK,.05)
    for k in BOTH:
        b.beam(k*.39,.46,0,.091,.93,1.096,DARK)
        b.beam(0,.455,k*.329,1.17,.93,.077,BRONZE)
        b.beam(k*.39,.604,.553,.094,.212,.035,EGG)
    b.fabric();b.soft(0,.941,0,.705,.052,.73,CLOUD,.019)
    b.fabric(False);b.beam(0,.42,.541,.53,.51,.041,PAPER)
    b.finish()
    b=Prop('sconce')
    b.soft(0,.105,0,1.09,.21,1.09,STONE)
    b.soft(0,.25,0,.83,.199,.83,IRON)
    b.post(0,.32,0,1.8,.144)
    b.soft(0,2.233,0,.95,.2,.95,WOOD)
    for k in BOTH:
        for j in BOTH:b.beam(k*.394,2.68,j*.394,.068,.91,.068,BRONZE)
    b.fabric()
    b.soft(0,2.69,0,.707,.83,.707,CLOUD)
    b.fabric(False)
    b.roof(3.14,1.24,1.25,.316,False,.069)
    b.finish()

def contests():
    b=Prop('stoneTile')
    b.soft(0,-.144,0,3.92,.43,3.83,'485369',.116,20)
    b.fabric();b.soft(0,.065,0,3.8,.086,3.69,'e2dccf',.032,20)
    b.fabric(False)
    for k in BOTH:
        for v in BOTH:
            b.soft(1.614*k,.126,1.56*v,.322,.051,.32,BRONZE,.015,8)
            b.trim('y',1.614*k,.17,1.56*v,.07,.064,.057,GOLD,6)
    b.finish()
    b=Prop('petal')
    b.fabric()
    b.loft('z',(0,0,0),[(-1.67,.052,.043,GOLD),(-1.55,.362,.09,SILK),
        (-1.31,.647,.148,CLOUD),(-.95,.58,.17,MILK),(-.22,.09,.102,PAPER)],10)
    b.fabric(False)
    b.stem([(0,.16,-.29),(0,.19,-.927),(0,.134,-1.45)],[.022,.064,.02],EGG)
    b.finish()
    b=Prop('silkBall')
    # Hand-stitched alternating fabric gores and a cap at each pole.
    segments=20
    for i,a in enumerate(circle(segments)):
        def sphere(t,e):return .66*sin(t)*cos(e),.66*sin(e),.66*cos(t)*cos(e)
        col=['e33a34','d02728','f58d32','ffd14b','2eab99'][i//4]
        for j in range(10):
            v=j*.3-1.5;u=v+.3;t=a+TAU/segments
            b.panel([sphere(a,v),sphere(t,v),sphere(t,u),sphere(a,u)],col,0,.9+.06*cos(a))
        if i%4==0:
            b.stem([sphere(a,j*.3-1.5) for j in range(11)],.023,EGG)
    for k in BOTH:
        b.trim('y',0,.63*k,0,.245,.22,.091,GOLD,12)
        b.round(0,.68*k,0,.119,.082,.119,JADE)
    b.finish()
    b=Prop('netPole')
    b.trim('y',0,1.78,0,.086,.068,3.5,RED,10)
    b.trim('y',0,.32,0,.296,.218,.632,INK)
    b.trim('y',0,3.48,0,.11,.14,.198,GOLD)
    b.round(0,3.74,0,.17,.222,.17,EGG)
    b.tassel(.125,3.59,0,.545)
    b.finish()
    b=Prop('curlingStone')
    b.axis('y',(0,0,0),[(0,.32,INK),(.051,.45,'414863'),(.127,.51,'737b94'),(.217,.548,'bbc6d3'),
         (.273,.547,'dce5f2'),(.331,.499,'6d7d98'),(.397,.414,'a7b4cc')],18)
    b.fabric()
    b.axis('y',(0,0,0),[(.34,.31,MILK),(.365,.429,SILK),(.435,.404,CLOUD),(.483,.255,MILK)],18)
    b.stem([(-.18,.434,0),(-.196,.61,0),(-.121,.706,0),(.239,.706,0),(.292,.686,0)],.066,CLOUD)
    b.fabric(False)
    b.trim('x',.077,.707,0,.061,.061,.144,GOLD)
    b.finish()
    b=Prop('broom')
    b.trim('y',0,.89,0,.05,.041,1.6,CEDAR)
    b.trim('y',0,1.43,0,.071,.052,.35,TEAL)
    b.soft(0,.152,0,.843,.148,.227,SCARLET)
    for i in range(-4,5):
        b.beam(.086*i,.058,0,.071,.116,.168,'f3d699' if i%2 else OAK)
    b.finish()
    b=Prop('plank')
    for k in BOTH:
        b.soft(.67*k,-.12,0,.176,.42,1.96,WOOD)
        for i in range(-1,2):
            if k==1:b.soft(.077*i,.02,i*.64,2.26,.197,.61,CEDAR if i else OAK)
            b.trim('y',k*.843,.125,i*.64,.065,.07,.044,GOLD,7)
        b.stem([(.67*k,.153,-.899),(.67*k,.153,.907)],.029,RICE)
    b.finish()
    b=Prop('magpie')
    b.round(0,0,.09,.24,.236,.49,INK,10,5)
    b.round(0,-.056,.21,.236,.21,.364,CLOUD,10,5)
    b.round(0,.18,.39,.215,.226,.231,'193449',9,5)
    for k in BOTH:
        b.round(k*.143,.221,.546,.043,.061,.055,CREAM,6,4)
        b.panel([(0,0,-.12),(.079*k,.08,-.19),(.16*k,-.116,-1.05),(.03*k,-.104,-1.18)],'256386')
    b.axis('z',(0,.143,0),[(.57,.088,GOLD),(.819,.005,'ed8533')],6)
    b.finish()
    b=Prop('wing')
    for i in range(4):
        b.stem([(0,0,0),(.39,.163,-.12*i),(.87-.1*i,.167,-.19*i-.08)],[.04,.126,.022],[INK,'33618a',PAPER,'227d8c'][i])
    b.finish()
    b=Prop('guardSigil')
    # Embossed tile shield facing the camera.
    for size,h,c in [(1,.0,GOLD),(.81,.04,TEAL)]:
        qs=[(-.59,.56),(0,.74),(.59,.56),(.59,-.08),(.43,-.4),(0,-.76),(-.43,-.4),(-.59,-.08)]
        pts=[(x*size,y*size,h) for x,y in qs]
        for i,q in enumerate(pts):b.panel([q,pts[i-1],(0,0,.2+h)],c)
    b.stem([(-.267,.08,.216),(-.05,-.15,.23),(.29,.22,.22)],.052,CLOUD)
    b.finish()

def dragons():
    b=Prop('dragonMask')
    b.fabric()
    b.round(0,.16,0,.75,.49,.623,CLOUD,12,6)
    b.soft(0,-.014,.63,.969,.441,.934,SILK,.156)
    b.fabric(False)
    b.soft(0,-.239,.76,1.09,.149,.854,PLUM,.07)
    b.soft(0,-.315,.754,1.03,.07,.696,RED,.021)
    for k in BOTH:
        b.round(.339*k,.417,.497,.243,.265,.19,MILK,10)
        b.roundel(.32*k,.416,.678,.156,INK,True)
        b.roundel(.248*k,.096,1.106,.085,DARKBLUE)
        b.stem([(.676*k,.456,.421),(.96*k,.69,.16),(1.1*k,.63,.13)],[.102,.072,.014],GOLD)
        # Antlers and whiskers are curved in three dimensions.
        b.stem([(.35*k,.437,-.281),(.689*k,1,-.456),(.7*k,1.172,-.718)],[.104,.102,.011],GOLD)
        b.stem([(.566*k,.788,-.381),(.84*k,.962,-.353),(.95*k,1.174,-.397)],[.084,.069,.012],EGG)
        b.stem([(.38*k,.071,1.079),(.829*k,.116,1.29),(1.306*k,.382,.986),(1.694*k,.06,.85)],[.034,.052,.031,.009],CREAM)
        b.tassel(k*.63,-.025,.46,.718)
        for i in range(3):
            b.panel([(.69*k,.22,.197-i*.332),(1.081*k,.542,-.28-i*.347),(.78*k,-.215,.032-i*.334)],GOLD if i%2 else RED)
    b.crest(0,.562,.448,.197)
    b.finish()
    b=Prop('dragonScale')
    b.fabric()
    b.loft('z',(0,0,0),[(-.61,.31,.26,CREAM),(-.37,.53,.49,MILK),
        (.21,.617,.521,CLOUD),(.45,.438,.402,SILK),(.572,.286,.29,PAPER)],12)
    b.fabric(False)
    b.hoop('z',(0,0,-.1),.543,.044,GOLD,12,5)
    b.panel([(0,.42,.12),(0,.982,-.29),(0,.36,-.433)],MANGO)
    b.finish()
    b=Prop('pennant')
    b.stem([(0,0,0),(0,1.85,0)],.045,BRONZE)
    b.round(0,1.93,0,.084,.14,.084,GOLD)
    b.fabric()
    for i in range(6):
        def p(j,h):return .05+j*.224,1.79-.02*j+h,.158*sin(j*.94)
        b.panel([p(i,0),p(i+1,0),p(i+1,-.86),p(i,-.86)],CLOUD)
        b.panel([p(i,-.86),p(i+1,-.86),p(i+.5,-1.085)],SILK)
    b.fabric(False)
    b.star(.62,1.29,.21,.321,GOLD)
    b.finish()
    b=Prop('silkFish')
    b.loft('z',(0,0,0),[(-1.53,.076,.293,GOLD),(-.82,.08,.13,RED2),(-.56,.286,.29,RED),
       (.067,.465,.581,ORANGE),(.532,.39,.505,SCARLET),(.91,.26,.288,MANGO),(.98,.129,.221,RED2)],10)
    for k in BOTH:
        b.round(.346*k,.208,.63,.119,.148,.153,CREAM,8,4)
        b.round(.404*k,.221,.701,.081,.081,.078,INK,8,4)
        b.panel([(.42*k,.13,.129),(.969*k,.17,-.326),(.52*k,-.169,-.217)],EGG)
        for i in range(2):
            b.panel([(0,.01,-.9),(k*.821,.31-i*.57,-1.784),(k*.21,.44-i*.85,-1.563)],RED if i else GOLD)
    b.finish()

def market():
    b=Prop('luckyCat')
    b.round(0,.55,0,.542,.61,.424,MILK)
    b.round(0,1.192,0,.643,.511,.513,CLOUD,14)
    b.hoop('y',(0,.842,0),.463,.076,SCARLET,16)
    for d in BOTH:
        b.loft('y',(d*.432,1.454,0),[(0,.253,.213,CREAM),(.39,.054,.044,MILK)],7)
        b.panel([(.56*d,1.51,.219),(.427*d,1.807,.1),(.313*d,1.523,.18)],PINK)
        b.round(.301*d,.13,.292,.226,.137,.218,MILK,9)
        b.stem([(.115*d,1.188,.5),(.236*d,1.261,.471),(.345*d,1.187,.426)],.032,INK)
        b.round(.398*d,1.092,.386,.093,.052,.043,PINK,7,3)
        b.stem([(0,1.11,.533),(.045*d,1.029,.504),(.141*d,1.055,.486)],.017,INK)
        for i in range(2):
            b.stem([(.45*d,1.142-i*.075,.339),(.576*d,1.183-i*.11,.231)],.015,RED)
    b.round(0,1.12,.539,.061,.041,.039,RED,6,4)
    b.roundel(.212,.46,.377,.352,MANGO)
    b.crest(.212,.46,.442,.255,c=CREAM)
    b.round(0,.777,.549,.109,.126,.108,GOLD,8,5)
    b.round(.49,.48,.348,.189,.224,.187,MILK)
    b.round(-.524,.709,.178,.206,.354,.205,CLOUD)
    b.round(-.663,1.034,.29,.214,.214,.174,MILK)
    for j in range(3):b.round(-.758+.099*j,1.141,.428,.036,.056,.052,PINK,6,3)
    b.finish()
    b=Prop('ruyi')
    b.hoop('z',(0,.58,0),.5,.048,GOLD,18)
    for d in BOTH:
        b.round(.385*d,.089,0,.357,.31,.146,EGG)
        b.round(.372*d,.087,.032,.262,.208,.154,TEAL)
        b.tassel(d*.399,-.16,0,.454)
    b.round(0,0,0,.444,.347,.274,GOLD)
    b.crest(0,.025,.282,.271,c=TEAL)
    b.tassel(0,-.265,0,.469)
    b.finish()
    b=Prop('pendant')
    b.hoop('z',(0,0,0),.435,.23,JADE,24,10)
    b.hoop('z',(0,0,.189),.497,.028,CREAM,20)
    b.axis('y',(0,0,0),[(.42,.083,BRONZE),(.541,.127,GOLD),(.68,.16,SCARLET),(.82,.079,GOLD)],9)
    b.tassel(0,-.449,0,.63)
    b.finish()
    b=Prop('gavel')
    b.axis('x',(0,.876,0),[(i,r,c) for i,r,c in [
        (-.567,.203,GOLD),(-.517,.28,WOOD),(-.44,.286,GOLD),(-.386,.213,RED2),(-.21,.212,CEDAR),
        (0,.239,BRONZE),(.217,.217,WOOD),(.331,.223,GOLD),(.426,.281,WOOD),(.53,.267,RED),(.561,.222,GOLD)]])
    b.stem([(0,-.32,0),(0,.812,0)],.081,WOOD)
    b.trim('y',0,.078,0,.104,.096,.477,TEAL)
    b.finish()
    b=Prop('pedestal')
    b.axis('y',(0,0,0),[(.04,1.64,DARK),(.17,1.82,RED2),(.213,1.784,GOLD),(.277,1.516,RED),
        (.91,1.336,WOOD),(.973,1.61,BRONZE),(1.025,1.66,MANGO),(1.152,1.659,RED),(1.208,1.59,GOLD),
        (1.209,1.41,RED2)],18)
    for a in circle(9):
        b.stem([(.94*1.54*sin(a),.368,.94*1.54*cos(a)),(1.404*sin(a),.88,1.404*cos(a))],.048,EGG)
    b.finish()
    b=Prop('fortuneCard')
    b.soft(0,0,0,1.27,.13,1.67,GOLD,.06)
    b.soft(0,.067,0,1.14,.059,1.54,RED2,.021)
    for k in BOTH:
        b.beam(0,.11,.615*k,1,.018,.03,EGG)
        b.beam(k*.474,.11,0,.031,.018,1.252,EGG)
    b.trim('y',0,.117,0,.435,.422,.026,SCARLET,4)
    b.trim('y',0,.137,0,.304,.282,.042,EGG,13)
    b.beam(0,.163,0,.155,.023,.155,RED2)
    b.finish()
    b=Prop('safe')
    b.soft(0,.39,0,1.75,.8,1.24,RED2)
    b.loft('y',(0,.77,0),[(0,.88,.644,BRONZE),(.09,.88,.644,GOLD),(.176,.87,.625,RED),
      (.35,.837,.513,SCARLET),(.46,.766,.207,PINK)],12,.35)
    for d in BOTH:b.beam(d*.527,.448,.632,.097,.821,.055,GOLD)
    b.soft(0,.57,.633,.357,.444,.14,GOLD)
    b.roundel(0,.58,.705,.08,WOOD)
    b.finish()
    b=Prop('present')
    b.fabric()
    b.soft(0,.405,0,1.13,.829,1.055,'dbd7d5')
    b.soft(0,.777,0,1.21,.21,1.15,CLOUD)
    b.fabric(False)
    b.beam(0,.458,0,.17,.859,1.172,EGG)
    b.beam(0,.458,0,1.245,.865,.172,GOLD)
    for d in BOTH:
        b.stem([(0,.9,0),(.24*d,1.093,.056),(.404*d,1.069,.041),(.48*d,.946,.019),(.17*d,.911,0)],[.05,.084,.093,.067,.071],GOLD)
    b.round(0,.961,.019,.143,.115,.105,CREAM)
    b.finish()
    b=Prop('stall')
    for k in BOTH:
        for j in BOTH:b.stem([(k*1.86,0,.876*j),(k*1.86,2.78,.876*j)],.093,CEDAR)
        b.soft(0,.163,k*.997,4.327,.205,.179,TEAL)
    b.beam(0,.59,0,3.89,1.11,1.842,WOOD)
    b.soft(0,1.139,0,4.49,.21,2.046,OAK)
    b.fabric()
    b.soft(0,.613,.935,3.247,.831,.068,SILK,.02)
    b.fabric(False)
    for j in range(9):
        x=(j-4)*.494
        b.fabric(j%2==0)
        b.panel([(x-.25,2.741,1.37),(x+.25,2.741,1.37),(x+.25,3.195,-1.139),(x-.25,3.195,-1.139)],MILK)
        b.soft(x,2.544,1.376,.504,.439,.127,CLOUD if j%2==0 else RICE)
        b.fabric(False)
    b.stem([(-2.25,3.19,-1.17),(2.25,3.19,-1.17)],.07,BRONZE)
    b.lamp(1.875,1.971,1.33,.828)
    b.finish()

def homes():
    # The bottom and the lantern share a common origin. Only the latter
    # changes colour as sparks enter the building.
    b=Prop('lampTower')
    for h,s in [(0,1.439),(.28,1.357),(.541,1.248)]:
        b.soft(0,h+.13,0,2*s,.284,1.85*s,IRON)
    for j in range(2):
        h=.761+2*j;s=1-j*.167
        b.soft(0,h+.095,0,s*2.44,.257,s*2.35,RED2)
        for k in BOTH:
            for l in BOTH:
                b.post(k*s,h,l*s,1.48,.11)
                b.beam(k*s,h+.78,l*s*.43,.074,1.355,.053,BRONZE)
                b.beam(k*s*.43,h+.78,l*s,.07,1.372,.062,BRONZE)
            b.beam(0,h+.968,k*s,2*s,.073,.046,CEDAR)
            b.beam(k*s,h+.968,0,.062,.088,2*s,WOOD)
        b.soft(0,h+1.44,0,2.337*s,.25,2.275*s,GOLD)
        b.roof(h+1.66,3.6*s,3.4*s,.54,False,.152)
    b.trim('y',0,5.121,0,.22,.031,.58,BRONZE)
    b.round(0,5.27,0,.158,.164,.158,GOLD,9)
    b.finish()
    b=Prop('towerLight')
    b.fabric()
    for i,s in enumerate([1,.833]):b.soft(0,1.56+i*2,0,1.934*s,1.3,1.907*s,CLOUD,.053)
    b.finish()
    b=Prop('shutter')
    b.soft(0,1.373,0,2.363,2.77,.3,DARK)
    b.fabric();b.beam(0,1.44,.199,2.064,2.315,.104,MILK)
    b.fabric(False)
    for i in range(5):
        b.beam(.481*(i-2),1.45,.264,.066,2.351,.069,WOOD)
        b.beam(0,.45+.488*i,.264,2.081,.052,.057,WOOD)
    b.crest(0,1.45,.311,.45,1,RED)
    b.soft(0,.155,.08,2.653,.177,.765,BRONZE)
    b.roof(2.846,3.1,.973,.312,True,.116)
    b.finish()
    b=Prop('ember')
    b.loft('y',(0,0,0),[(-.3,.02,.02,ORANGE),(-.16,.21,.2,MANGO),(.05,.248,.212,EGG),
        (.27,.109,.121,CREAM),(.537,.012,.016,'fff697')],9,
        warp=lambda p,j,a:(p[0]+.118*math.sin(j*1.57),p[1],p[2]))
    b.finish()

if __name__=='__main__':
    reset()
    photo()
    dinner()
    parade()
    crossing()
    craft()
    tools()
    contests()
    dragons()
    market()
    homes()
    save('gather')
