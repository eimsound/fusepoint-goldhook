"""年味派对 | The seven festivals. Metres in game space, +X is forwards for mounts."""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent))
from pavilion import *
reset()
INK='282036';BRASS='bf5921';Y='ffe893';W='ffffff';R='ec3131';MINT='5fe5ce';BLUE='3157aa'
def silk(k,x,y):
    if k==15:return ('f13537','4b89f4','23b8ab','b43e65')[x//8]
    if k==8:
        d=(x%16-8)**2+(y%12-1)**2
        return '3783b8' if 30<d<48 or 9<d<18 else 'deffff'
    if k==9:
        return GOLD if y in (3,4,27,28) or abs(x-16)+abs(y-16) in (7,8) else RED if x%8==0 else 'ef4231'
    if k==10:
        return 'ed5250' if abs(x-15)+abs(y-15)<5 else ('ffcf53' if abs(x-y)%12<2 else '9f263b')
    if k==13:
        return 'fff7b7' if (x+y)%12<=1 else 'ffb530'
    if k==14:
        a=abs(x-15);d=abs(y-15)
        return Y if 8<=max(a,d)<11 or (a<3 or d<3) and max(a,d)<6 else RED
    return pattern(k,x,y)
im=bpy.data.images.new('Lanterns • printed silk',128,128,alpha=False)
im.pixels[:]=[v for y in range(128) for x in range(128) for v in (*[a/255 for a in srgb(silk((y//32)*4+x//32,x%32,y%32))],1.)]
im.filepath_raw=str(DIR/'paint/party.png')
im.file_format='PNG'
im.save()
im.pack()
class Item(SetPiece):
    atlas=im
    dye=False
    def face(self,indices,color=W,uv=None):
        # The last tile contains default colours for detachable team silk.
        u={'runner':.39,'raceGate':.61,'pao':.87,'gun':.39}.get(self.name,.13)
        super().face(indices,color,[tile(15,u,.5)]*len(indices) if self.dye else uv)
    def gem(self,x,y,z,w,h,d,c,n=8):
        self.turned(x,y,z,[(-h,.33),(-.64*h,.8,tint(c,.81)),(-.1*h,1),(.53*h,.9),(.87*h,.62,tint(c,1.08)),(h,.27,tint(c,1.15))],c,n,(w,d))
    def ring(self,x,y,z,r,t,c,n=16):
        self.stroke([(x+r*sin(2*pi*i/n),y,z+r*cos(2*pi*i/n)) for i in range(n+1)],t,c)
    def lantern(self,x,y,z,s,c=R):
        self.turned(x,y,z,[(h*s,r*s,k) for h,r,k in [(-.73,.04,GOLD),(-.48,.07,RED),(-.44,.17,BRASS),(-.38,.18,GOLD),(-.29,.33,ROSE),(-.11,.4,R),(.13,.4,c),(.29,.33,c),(.37,.18,ROSE),(.42,.17,Y),(.48,.14,BRASS)]],R,8)
        for h in [-.31,.31]:self.ring(x,y+h*s,z,.30*s,.024*s,GOLD,8)
    def eyes(self,x,y,z,r,across=False):
        # Dark lash, catchlight, two warm cheeks. Default looks down the +Z axis.
        for k in [-1,1]:
            for u,v,w,h,d,c in [(.24,0,.065,.12,0,INK),(.24,.045,.026,.031,.055,W),(.43,-.12,.09,.045,-.061,'ff816c')]:
                a=k*u*r
                if across:self.gem(x+d*r,y+v*r,z+a,.056*r,r*h,r*w,c,6)
                else:self.gem(x+a,y+v*r,z+d*r,r*w,r*h,.056*r,c,6)
    def strip(self,rows,n=24):
        # Connect arbitrary cross sections with colour and UV-correct panels.
        for i in range(n):
            a=2*pi*i/n;b=a+2*pi/n
            for j in range(1,len(rows)):
                p=rows[j-1][0];q,c,cell,dye=rows[j]
                self.dye=dye
                self.panel([p(a),p(b),q(b),q(a)],c,cell,.92+.08*cos(a+.5))
        self.dye=False

def screens():
    for key,n in [('slate',1),('banner',10),('board',1)]:
        b=Item(key)
        for i in range(n):
            def pt(u,v):return (u-.5,.5-v,0) if key=='slate' else (u-.5,0,v-.5) if key=='board' else (u,.5-v,0)
            uv=[(i/n,1), (i/n,0), ((i+1)/n,0), ((i+1)/n,1)]
            b.face([b.vert(pt(u,1-v)) for u,v in uv],W,uv)
        b.finish()
    b=Item('pitch')
    for i in range(20):
        for j in range(14):
            uv=[(u/20,v/14) for u,v in [(i,j),(i+1,j),(i+1,j+1),(i,j+1)]]
            b.face([b.vert((u-.5,v-.5,0)) for u,v in uv],W,uv)
    b.finish()
    b=Item('ray')
    for i in range(32):
        uv=[(i/32,0),((i+1)/32,0),((i+1)/32,1),(i/32,1)]
        b.face([b.vert((sin(u*2*pi),v,cos(u*2*pi))) for u,v in uv],W,uv)
    b.finish()
    b=Item('ward')
    for i in range(24):
        def pt(a,h,r):return (r*sin(a*pi/12),h,r*cos(a*pi/12))
        path=[(0,.98),(.12,.93),(.5,.86),(1.2,.84),(1.7,.72),(1.98,.4),(2.06,.006)]
        for (h,r),(k,t) in zip(path,path[1:]):
            b.face([b.vert(pt(a,y,d)) for a,y,d in [(i,h,r),(i+1,h,r),(i+1,k,t),(i,k,t)]],W,[(i/24,h/2.06),((i+1)/24,h/2.06),((i+1)/24,k/2.06),(i/24,k/2.06)])
    b.finish()

def prizes():
    b=Item('lucky')
    b.beam(0,0,0,.61,.8,.11,R)
    for s in [-1,1]:
        b.panel([(-.28,-.37,s*.058),(.28,-.37,s*.058),(.28,.37,s*.058),(-.28,.37,s*.058)],W,9)
        b.panel([(-.296,.39,s*.062),(0,.13,s*.067),(.296,.39,s*.062)],'ff7352')
        b.gem(0,.11,s*.071,.128,.126,.029,GOLD)
        b.beam(0,.11,s*.101,.074,.072,.01,BRASS)
    b.finish()
    def bullion(b,x,y,z,s):
        def row(h,r,c):
            return (lambda a:(x+s*r*sin(a)*.49,y+s*(h+.19*r*sin(a)**4),z+s*.31*r*cos(a)),c,0,False)
        b.strip([row(-.17,.02,BRASS),row(-.17,.51,BRASS),row(.03,.94,'ffa220'),row(.16,1,GOLD),row(.17,.79,'fff5a2'),row(-.04,.1,BRASS)],12)
        b.gem(x,y+.108*s,z,.295*s,.24*s,.204*s,'ffcf3b',10)
        b.gem(x-.04*s,y+.308*s,z+.076*s,.13*s,.042*s,.057*s,'fff8c5')
    b=Item('ingot');bullion(b,0,0,0,1);b.finish()
    b=Item('treasure')
    b.turned(0,0,0,[(0,.59),(.1,.62,BRASS),(.16,.5,Y),(.24,.65,RED),(.54,.93,BRASS),(.95,1.09,R),(1.02,1.15,GOLD),(1.14,1.13,Y),(1.15,.98,GOLD),(1,.92,BRASS)],GOLD,16)
    for j in range(8):
        a=j*pi/4;x=sin(a);z=cos(a)
        b.gem(x,.77,z,.135,.18,.135,GOLD)
        b.gem(1.08*x,.78,1.08*z,.081,.108,.08,'2cc8ad')
        if j%2==0:bullion(b,x*.63,1.12,z*.62,.69)
    bullion(b,0,1.32,0,1.25)
    b.finish()

def firecrackers():
    b=Item('cracker')
    b.turned(0,0,0,[(0,.29),(.055,.36,BRASS),(.11,.36,GOLD),(.16,.34,ROSE),(.21,.34,Y),(.91,.34,R),(.95,.34,GOLD),(1,.36,ROSE),(1.08,.36,GOLD),(1.12,.31,BRASS)],RED,12)
    b.eyes(0,.59,.323,.66)
    for k in (-1,1):
        b.stroke([(k*.075,.68,.34),(k*.22,.76,.26)],.038,INK)
        b.gem(k*.303,.54,-.08,.08,.12,.12,GOLD)
    b.gem(0,.412,.35,.079,.067,.021,INK);b.finish()
    b=Item('wick')
    b.stroke([(0,0,0),(.02,.2,0),(.12,.4,.03),(.3,.52,0)],.043,PAPER)
    b.gem(.3,.52,0,.103,.117,.094,'fff15c');b.finish()
    b=Item('pao')
    b.dye=True;b.stroke([(-.39,0,0),(.22,0,0)],[.145,.15],W,8);b.dye=False
    b.stroke([(.21,0,0),(.24,0,0),(.47,0,0)],[.165,.19,.012],GOLD,8)
    b.stroke([(-.53,0,0),(-.38,0,0)],[.07,.166],R,8)
    for k in (-1,1):b.panel([(-.43,0,k*.1),(-.52,0,k*.29),(-.16,0,k*.12)],GOLD)
    b.finish()
    b=Item('nut')
    b.gem(0,0,0,.25,.22,.22,'b15124');b.gem(.14,.05,0,.095,.1,.095,Y);b.finish()
    b=Item('cake')
    b.turned(0,0,0,[(0,.39),(.12,.49),(.31,.48),(.4,.43),(.44,.32)],'ffdaa2')
    b.dye=True;b.turned(0,.27,0,[(-.064,.49),(.064,.5)],W);b.dye=False
    b.gem(0,.61,0,.41,.34,.43,PAPER)
    b.eyes(.383,.62,0,.53,True)
    b.gem(0,.963,0,.15,.13,.15,ROSE)
    b.stroke([(0,1,0),(-.13,1.15,.02),(-.24,1.13,.05)],[.02,.07,.004],TEAL)
    b.finish()
    b=Item('pyro')
    b.beam(0,.34,0,1.52,.66,.89,DARK,2)
    b.beam(0,.44,.46,1.36,.4,.04,W,10)
    for x in [-.51,0,.51]:
        for z in [-.22,.22]:
            b.stroke([(x,.45,z),(x*1.16,1.44-abs(x)*.61,z)],[.16,.192],R,8)
            b.turned(x*1.16,1.44-abs(x)*.61,z,[(-.1,.2),(.015,.2),(.03,.15,BRASS),(.034,.134,INK)],GOLD,8)
    b.finish()

def winter():
    b=Item('tangyuan')
    b.turned(0,0,0,[(.85*sin(i*pi/10),.85*cos(i*pi/10),tint('fffbeb',min(1.12,.97+i*.055))) for i in range(-4,5)],PAPER,14)
    b.eyes(.804,.149,0,1.08,True)
    b.stroke([(.84,-.024,-.12),(.85,-.12,0),(.84,-.024,.12)],.033,INK,5)
    for i in range(23):
        a=i*2.399;y=1-(i+.5)/11.5;r=math.sqrt(1-y*y)
        if cos(a)*r<.34:b.gem(.83*cos(a)*r,.83*y,.83*sin(a)*r,.054,.073,.049,INK,5)
    b.finish()
    # The high, scalloped back lip of the goal falls to ice level on the pitch side.
    b=Item('goal')
    def rim(radius,f,offset,color,cell=0,dye=False):
        def pos(a):
            lift=max(0,min(1,.56+sin(a)*.93))
            return (radius*sin(a),offset+f*lift*(1.9+.068*cos(10*a)),radius*cos(a))
        return pos,color,cell,dye
    b.strip([rim(1.48,0,-.18,INK),rim(1.83,.48,-.05,ICE),rim(2,.91,.02,W,8),
      rim(2.06,1,.025,W,0,True),rim(2.11,1,.08,GOLD),rim(1.95,1,.1,Y),
      rim(1.92,.91,.04,W,0,True),rim(1.62,.68,.01,W),rim(1.44,.37,-.01,'aadeff',8),
      rim(1.2,0,-.02,'88bcf6')],32)
    b.finish()
    b=Item('cage')
    for i in range(12):
        a=i*pi/6
        b.stroke([(r*sin(a),h,r*cos(a)) for h,r in [(0,.96),(1.82,.96),(2.18,.8),(2.49,.42),(2.56,.1)]],.045,GOLD)
    for h,r in [(.12,.96),(1.9,.96),(2.44,.48)]:b.ring(0,h,0,r,.087,BRASS)
    b.lantern(0,2.77,0,.62)
    b.finish()

def armies():
    b=Item('tower')
    b.turned(0,0,0,[(0,1),(.17,1),(.23,.96,ICE),(.36,.88,EDGE),(.46,.83,GOLD),(1.68,.68,STONE),(1.8,.84,EDGE),(1.89,.94,ROSE),(2.18,1.02,TILE),(2.35,.99,RED),(2.45,.95,GOLD)],'746581',8,phase=pi/8)
    for i in range(8):
        a=i*pi/4
        b.gem(.72*sin(a),1.36,.72*cos(a),.11,.2,.11,EDGE,6)
        b.gem(.77*sin(a),1.36,.77*cos(a),.083,.125,.083,'ffac36',6)
        b.gem(.93*sin(a),2.09,.93*cos(a),.132,.106,.132,GOLD)
    b.turned(0,2.45,0,[(0,.54),(.24,.38,TEAL)],DARK,10)
    b.post(-.82,0,-.86,5.42,.075);b.gem(-.82,5.53,-.86,.14,.245,.14,GOLD)
    b.finish()
    b=Item('gun')
    b.dye=True;b.beam(-.06,.13,0,.72,.29,.7,W);b.dye=False
    for s in [-1,1]:
        b.stroke([(0,.3,.29*s),(0,.3,.45*s)],.32,WOOD,10)
        b.stroke([(0,.3,.425*s),(0,.3,.46*s),(0,.3,.47*s)],[.31,.3,.23],GOLD,10)
        b.dye=True;b.gem(0,.3,.469*s,.22,.22,.051,W);b.dye=False
    b.stroke([(-.45,.31,0),(-.31,.35,0),(.75,.58,0),(1,.64,0)],[.225,.33,.21,.242],INK,10)
    for x,r in [(-.2,.342),(.15,.302),(.84,.254),(1,.26)]:b.stroke([(x-.045,.42+.22*x,0),(x+.025,.435+.22*x,0)],r,GOLD,10)
    b.stroke([(1,.64,0),(1.045,.652,0)],.18,'190f21',10);b.finish()
    b=Item('chess')
    b.turned(0,0,0,[(0,.76),(.1,.94),(.41,.94,PEACH),(.48,.88,GOLD),(.55,.79,PAPER),(.57,.74,'ffdb97')],'efb976',18)
    b.dye=True;b.ring(0,.53,0,.798,.031,W,18);b.dye=False;b.finish()
    # Lacquered tiger and jade hare. These are moving chess pieces, not human skins.
    for big in (True,False):
        b=Item('guard' if big else 'runner');fur='ffb63c' if big else PAPER
        b.dye=True;b.turned(0,.04,0,[(0,.42),(.11,.48),(.5,.31),(.76,.38)],W,8)
        b.dye=False;b.ring(0,.2,0,.436,.033,GOLD)
        b.gem(0,.92,0,.44,.43,.51,fur,10)
        for s in (-1,1):
            b.gem(.12,.13,s*.26,.265,.126,.138,fur)
            if big:
                b.gem(-.03,1.22,s*.33,.147,.17,.157,BRASS)
                b.gem(.082,1.22,s*.33,.09,.116,.118,'ff946a')
                b.stroke([(.046,1.34,s*.13),(.196,1.285,s*.138),(.327,1.16,s*.11)],[.027,.048,.001],INK)
            else:
                b.stroke([(0,1.18,s*.16),(-.22,1.57,s*.2),(-.52,1.73,s*.32)],[.13,.145,.047],PAPER,7)
                b.stroke([(.07,1.25,s*.16),(-.12,1.58,s*.2),(-.42,1.74,s*.32)],[.053,.087,.012],'ff9887')
        b.eyes(.409,.94,0,.69,True)
        b.ring(0,.569,0,.347,.055,GOLD,10)
        for s in [-1,1]:
            b.gem(.115,.467,s*.31,.158,.144,.146,fur)
            b.gem(.417,.824,s*.087,.042,.069,.099,'fff1c6')
            b.gem(.085,.312,s*.382,.028,.04,.031,Y)
            if big:
                for j in [0,1]:
                    b.stroke([(-.18,.986+j*.12,s*.426),(-.013,.959+j*.124,s*.505),(.2,.94+j*.11,s*.425)],[.035,.053,.004],DARK)
        b.gem(.476,.856,0,.051,.044,.064,DARK)
        b.gem(.383,.551,0,.064,.093,.085,GOLD)
        b.gem(.429,.551,0,.036,.057,.036,TEAL)
        if big:
            b.stroke([(.39,.46,0),(.65,.46,0),(.72,.46,0)],[.46,.5,.438],GOLD,10)
            b.dye=True;b.stroke([(.72,.46,0),(.79,.46,0)],[.404,.25],W,10);b.dye=False
            b.gem(.79,.46,0,.08,.21,.15,Y)
            b.gem(.853,.46,0,.056,.14,.096,TEAL)
            for s in [-1,1]:
                b.stroke([(.73,.36,.32*s),(.75,.46,.36*s),(.73,.56,.32*s)],.034,Y)
            for j in range(3):
                b.stroke([(.38,1.13+j*.046,-.077),(.396-.033*j,1.131+j*.046,0),(.38-.033*j,1.13+j*.046,.077)],.013,DARK)
        else:
            b.gem(-.39,.45,0,.22,.22,.22,PAPER)
            b.dye=True;b.stroke([(-.3,.67,0),(-.79,.62,.03),(-1.1,.88,.09)],[.16,.12,.016],W)
        b.finish()

def parade():
    b=Item('horse')
    b.stroke([(-1.1,.37,0),(.66,.52,0)],.064,PEACH,8)
    b.gem(.57,.76,0,.227,.36,.2,'ffc173')
    b.stroke([(.41,.68,0),(.65,1.16,0),(.94,1.18,0),(1.23,.94,0)],[.193,.342,.293,.183],'ffc567',9)
    b.dye=True
    b.stroke([(.16,.61,0),(.36,1.22,0),(.54,1.44,0),(.93,1.46,0)],[.08,.2,.17,.023],W,7)
    b.stroke([(-.99,.38,0),(-1.29,.48,0),(-1.46,.28,0),(-1.62,.19,.05)],[.06,.145,.122,.016],W,7)
    b.dye=False
    b.gem(1.17,.961,0,.206,.184,.241,PAPER)
    for k in [-1,1]:
        b.stroke([(.58,1.31,k*.14),(.48,1.654,k*.25)],[.114,.01],PEACH)
        b.gem(.86,1.236,k*.29,.064,.079,.039,INK)
        b.gem(1.307,1,k*.135,.034,.034,.04,WOOD)
        b.stroke([(.1,.87,.26*k),(.53,.82,.274*k),(1.03,1.02,.249*k),(1.06,1.22,.19*k)],.039,R)
        b.gem(1.04,1.04,k*.24,.062,.058,.04,Y)
        b.gem(.818,1.264,k*.324,.017,.022,.021,W,5)
        b.stroke([(.984,1.383,k*.12),(.856,1.42,k*.205),(.686,1.39,k*.245)],.035,R)
        b.gem(.97,1.348,.142*k,.04,.065,.054,Y)
        b.gem(.366,.985,k*.19,.061,.079,.073,TEAL)
    b.lantern(.64,.45,0,.36);b.finish()
    b=Item('raceGate')
    for k in [-1,1]:
        z=k*1.6;b.post(0,0,z,3.22,.102)
        b.turned(0,0,z,[(0,.34),(.16,.32,EDGE),(.24,.28,GOLD)],TEAL,8)
        b.dye=True;b.gem(0,3.2,z,.21,.26,.21,W);b.dye=False
        b.lantern(0,2.743,z,.61)
        b.stroke([(0,3.25,z),(.065,3.535,z+k*.22),(.12,3.66,z+k*.51)],[.045,.1,.014],Y)
    path=[(0,3.64-.58*(i/6)**2,i*.264) for i in range(-6,7)]
    b.dye=True;b.stroke(path,.114,W);b.dye=False
    for i in [-3,-1,1,3]:
        b.lantern(0,3.29-.54*(i/5)**2,i*.32,.465,[ROSE,MINT,PEACH,'ff77ad'][(i+3)//2])
    b.finish()
    b=Item('carp')
    b.turned(0,0,0,[(-.68,.17),(-.48,.85,ROSE),(0,1,R),(.48,.85,ROSE),(.7,.16,PEACH)],R,12,(1.13,.53))
    b.stroke([(-.79,0,0),(-1.41,.05,0)],[.36,.147],GOLD)
    for k in [-1,1]:
        b.stroke([(-1.3,.04,0),(-1.69,.344*k,0),(-2,.77*k,0)],[.09,.293,.015],ROSE)
        b.gem(.65,.117,k*.394,.226,.229,.072,Y)
        b.gem(.688,.118,k*.46,.141,.15,.041,INK)
        b.stroke([(.09,.06,.48*k),(-.37,-.226,.63*k),(-.75,-.36,.87*k)],[.16,.225,.003],PEACH)
        b.stroke([(.28,.34*k,0),(-.02,.768*k,0),(-.55,.92*k,0)],[.124,.236,.007],GOLD)
        b.gem(.732,.155,k*.5,.039,.043,.013,PAPER)
        b.stroke([(.947,-.153,k*.235),(1.254,-.246,k*.273),(1.452,-.13,k*.317),(1.4,.003,k*.32)],[.043,.037,.026,.004],GOLD)
        b.stroke([(.213,.477,k*.292),(.329,.209,k*.463),(.364,-.065,k*.491),(.22,-.371,k*.392)],.03,Y)
        for x,y in [(-.5,.196),(-.13,.291),(.123,.117)]:
            z=.54*(1-(x*.6)**2-(y*.9)**2)
            b.stroke([(x-.1,y+.095,k*(z-.041)),(x-.13,y,k*z),(x,y-.064,k*(z+.01)),(x+.061,y-.01,k*(z+.01))],.024,Y,4)
    b.gem(1.032,-.07,0,.115,.142,.223,BRASS,8)
    b.gem(1.109,-.07,0,.081,.084,.161,Y,8)
    b.turned(0,-1.55,0,[(0,.115),(.47,.057,R),(.53,.13,BRASS),(.6,.082,GOLD),(.91,.015,RED)],R)
    b.finish()

def music():
    for large in [True,False]:
        b=Item('pad' if large else 'drum')
        def body(y,r,c):return (y if large else 1.88*y+.6,r,c)
        b.turned(0,0,0,[body(h,r,c) for h,r,c in [(-.64,.89,BRASS),(-.57,.99,GOLD),(-.36,1,RED),(-.11,.978,ROSE),(-.08,.993,GOLD),(-.02,.964,BRASS),(0,.9,'ffcc73'),(0,.8,'ffdc8b')]],'ffd79c',20)
        for i in range(16):
            a=i*pi/8
            b.gem(.981*sin(a),-.18 if large else .243,.981*cos(a),.044,.051 if large else .077,.044,Y,5)
        if not large:
            b.ring(0,.612,0,.73,.022,BRASS,20)
            for i in range(8):
                a=i*pi/4
                b.panel([(r*sin(q),.623,r*cos(q)) for r,q in [(.11,a),(.39,a+.22),(.66,a),(.39,a-.22)]],R)
            b.gem(0,.614,0,.16,.027,.16,R)
        b.finish()
    b=Item('flame')
    b.stroke([(0,.02,0),(0,.2,0),(.03,.38,0),(-.05,.63,0)],[.063,.18,.142,.005],'ff7222',7)
    b.gem(0,.22,.105,.106,.179,.094,Y)
    b.finish()
    b=Item('barge')
    def plank(f,r,c):
        return (lambda a:(3.2*r*sin(a),f+.51*sin(a)**6,r*cos(a)),c,0,False)
    b.strip([plank(-.56,.62,WOOD),plank(.21,.95,RED),plank(.33,1,GOLD),plank(.41,1,RED),plank(.43,.01,WOOD)],16)
    for x in [-1.46,1.46]:
        for z in [-.66,.66]:b.post(x,.39,z,1.99,.09)
        b.lantern(x,.91,0,.88)
    b.roof(2.36,4.22,2.22,.69,False)
    b.finish()
    b=Item('lily')
    b.gem(0,.19,0,.21,.18,.21,Y)
    for i in range(8):
        a=i*pi/4
        b.stroke([(0,0,0),(.34*sin(a),.16,.34*cos(a)),(.53*sin(a),.42,.53*cos(a))],[.045,.173,.01],['ff63ac','ffa6b8'][i%2],5)
    b.finish()

def street():
    b=Item('rail')
    b.beam(0,.204,0,2,.37,.29,DARK,2)
    b.beam(0,.43,0,2,.16,.315,RED)
    b.beam(0,.542,0,2,.078,.326,GOLD)
    b.beam(0,.601,0,2,.077,.34,SNOW,7)
    b.beam(-.92,.36,0,.146,.72,.38,RED)
    b.gem(-.92,.757,0,.116,.115,.116,GOLD)
    b.beam(.03,.326,0,.37,.35,.372,W,4)
    b.finish()
    b=Item('stand')
    for i in range(2):
        h=.36+i*.36
        b.beam(0,h*.5,-i*.96,3.95,h,.98,WOOD,2)
        b.beam(0,h-.03,-i*.96,4,.073,.99,GOLD)
        b.beam(0,h-.12,.5-i*.96,3.93,.117,.04,R)
    b.finish()
    b=Item('festoon')
    b.stroke([(i*.5,-.49*(1-(i/6)**2),0) for i in range(-6,7)],.024,BRASS)
    for i in range(-2,3):b.lantern(i*1.2,-.86+.074*i*i,0,.724 if i%2 else .84)
    b.finish()
    b=Item('pole')
    b.post(0,0,0,5.19,.095);b.gem(0,5.31,0,.16,.265,.16,GOLD)
    b.finish()
    b=Item('plaque')
    for w,h,z,d,c in [(1.05,1.16,-.14,.21,EDGE),(1,1,-.055,.12,GOLD),(.974,.913,.009,.053,'65162c')]:
        b.beam(0,0,z,w,h,d,c)
    for k in [-1,1]:b.beam(k*.485,0,.044,.019,.96,.035,PEACH)
    b.finish()
    b=Item('deck')
    b.beam(0,-.183,0,4,.348,4,WOOD,2)
    b.beam(0,-.36,1.96,4,.32,.136,BRASS)
    b.beam(0,-.656,1.96,4,.252,.136,RED,9)
    b.finish()
    b=Item('fort')
    b.beam(0,1.52,0,4,3.04,2.27,STONE,1)
    b.beam(0,3.135,0,4,.26,2.42,EDGE)
    b.beam(0,3.27,0,4,.055,2.5,ICE)
    for x in [-1.5,-.5,.5,1.5]:
        b.beam(x,3.53,.96,.6,.54,.53,TILE,1)
        b.beam(x,3.84,.96,.63,.09,.58,SNOW)
    b.beam(0,2.1,1.159,.82,.88,.116,W,4)
    b.finish()
    b=Item('playhouse')
    # Swallowtail roof, an open apron, red folding screens and gilded dougong.
    b.beam(0,.49,0,9.1,.98,4.8,STONE,1)
    b.beam(0,.96,0,9.4,.18,4.89,BRASS)
    b.beam(0,2.91,-1.5,8,3.86,.34,DARK)
    for i in range(-3,4):
        b.beam(i*1.12,2.88,-1.276,1.038,3.61,.16,W,6 if i else 4)
        b.bay(i*1.12,3.78,-1.086,.86,1.11)
    for k in [-1,1]:
        for x in [2.75,3.94]:
            b.post(x*k,1.04,1.73,3.92,.174)
            for j,c in enumerate([GOLD,TEAL,ROSE]):
                b.beam(x*k,4.45+j*.17,1.76,.56+j*.36,.162,.61+j*.24,c)
        b.lantern(k*3.44,3.64,2.294,1.18)
        b.lantern(k*1.896,4.18,1.766,.72)
        b.beam(k*3.38,1.375,2.15,1.82,.635,.16,RED,9)
        b.beam(k*3.38,1.71,2.15,1.88,.109,.21,GOLD)
    for j in range(4):b.beam(0,.125+j*.25,3.527-j*.354,4.6-j*.234,.245,.382,STONE)
    for k in [-1,1]:
        for i in [-1,1]:
            x=k*3.396+i*.55
            b.beam(x,1.399,2.248,.254,.42,.059,W,4)
            b.beam(x,1.595,2.249,.336,.062,.084,Y)
        for j in range(4):
            x=k*2.246
            b.beam(x,1.4+j*.798,-1.073,.866,.777,.032,W,4)
    b.beam(0,5,0,9.34,.65,4.5,RED,9)
    b.beam(0,5.265,0,9.43,.112,4.674,GOLD)
    b.roof(5.64,10.67,5.47,1.13,True,.46)
    b.beam(0,6.82,0,6,.93,2.547,RED)
    for x in [-2,-1,0,1,2]:b.bay(x,6.8,1.35,.736,.67)
    b.roof(7.34,7.46,3.74,1.33,True,.38)
    b.gem(0,8.99,0,.44,.49,.37,GOLD)
    b.finish()

screens()
prizes()
firecrackers()
winter()
armies()
parade()
music()
street()
save('party')
with (LIB/'party.js').open('a') as f:
    f.write("export const swatches='"+encode((DIR/'paint/party.png').read_bytes())+"'\n")
