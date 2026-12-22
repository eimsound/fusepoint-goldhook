"""The red-and-gold New Year lion. Rest pose and deformation joints in beast.json."""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent))
import studio as project
from studio import bpy,DIR,Model,Vector,sin,cos,pi,tint,json,save,reset

reset()
project.RIG=json.loads((DIR/'beast.json').read_text())
project.BONES={j[0]:i for i,j in enumerate(project.RIG)}
atlas=bpy.data.images.load(str(DIR/'paint/festival.png'))
atlas.pack()
red='e83624';flame='ff7725';dark='791723';ink='2b1633';gold='ffbf39';milk='fff4bf'
sea='16837e';carmine='b91229'
b=Model('nian')

def loft(path,col,n=10,axis='y'):
    # Each row gives a centre, two radii and a joint or a weight pair.
    last=None
    for j,(x,y,z,w,h,joint) in enumerate(path):
        ring=[]
        for i in range(n):
            a=i*2*pi/n
            v,wave=sin(a)*w,cos(a)*h
            pos={'x':(x,y+wave,z+v),'y':(x+v,y,z+wave),'z':(x+wave,y+v,z)}[axis]
            ring.append(b.vert(pos,joint))
        c=col[j] if type(col)==list else col
        if last:
            for i in range(n):
                k=(i+1)%n
                l=.82+.13*cos((i+.5)*2*pi/n+.74)+.045*(i%2)
                b.face([last[i],last[k],ring[k],ring[i]],tint(c,l))
        else:b.face(ring[::-1],tint(c,.68))
        last=ring
    b.face(last,tint(c,1.07))

def puff(joint,x,y,z,w,h,d,c,n=10):
    loft([(x,y+t*h,z,w*r,d*r,joint) for t,r in [
        (-1,.28),(-.76,.73),(-.29,.98),(.23,1),(.73,.78),(1,.36)]],c,n)
def hook(joint,ps,c,n=8,axis='y'):
    loft([(*p[:3],p[3],p[3]*.92,joint) for p in ps],c,n,axis)
def ridge(joint,x,y,z,w,h,d,c):
    # Diamond appliqué with a raised centre.
    tip=b.vert((x+d,y,z),joint)
    ring=[b.vert((x,y+cos(i*pi/2)*h,z+sin(i*pi/2)*w),joint) for i in range(4)]
    for i in range(4):b.face([tip,ring[i],ring[(i+1)%4]],tint(c,[1,.77,.87,1.08][i]))

loft([(-1.99,1.78,0,.23,.22,'hips'),(-1.78,1.72,0,.66,.64,'hips'),
  (-1.31,1.75,0,.848,.773,'hips'),(-.8,1.8,0,.793,.706,('hips','spine',.5)),
  (-.29,1.851,0,.775,.757,'spine'),(.241,1.918,0,.891,.823,('spine','chest',.47)),
  (.675,2.06,0,.957,.934,'chest'),(1.025,2.174,0,.688,.714,'chest'),(1.242,2.35,0,.386,.41,'neck')],red,14,'x')
for j in range(4):
    x=-1.5+j*.46
    joint=['hips','hips','spine','chest'][j]
    for s in [-1,1]:
        puff(joint,x,1.943+j*.035,.727*s,.264,.29,.134,flame,7)
        puff(joint,x+.026,1.98+j*.035,.79*s,.19,.212,.090,gold,7)
        puff(joint,x+.06,2.02+j*.035,.831*s,.136,.141,.069,red,6)
puff('neck',.935,2.253,0,.73,.86,.846,dark)
puff('chest',.892,1.704,0,.528,.597,.744,gold)
puff('chest',1.242,1.581,0,.303,.35,.312,sea)
puff('head',1.5,3.088,0,.914,.956,1.036,red,14)
# Eleven separately weighted flame tufts fan out around the face.
for i in range(11):
    t=(i/10-.5)*4.6
    p='mane'+str(i)
    yc,zc=cos(t),sin(t)
    loft([(x,3.016+yc*r,zc*r*1.08,w,w*.977,p) for x,r,w in
       [(.046,1.16,.02),(.317,1.27,.235),(.75,1.182,.438),(1.081,.938,.421),(1.329,.726,.239)]],
       [dark,dark,carmine,red,flame],8,'x')
    puff(p,1.34,3.058+yc*.92,zc*1.018,.277,.286,.273,flame if i%2 else gold,8)
    puff(p,1.54,3.058+yc*.896,zc*.962,.206,.192,.201,red,8)
# Crown, gilt horns and a jade centre set into a double diamond.
hook('head',[(1.207,3.839,0,.244),(1.166,4.216,0,.245),(.999,4.474,0,.132),(.767,4.635,0,.026)],[flame,gold,milk,gold])
ridge('head',2.152,3.902,0,.349,.397,.122,gold)
ridge('head',2.254,3.902,0,.221,.267,.122,sea)
puff('head',2.359,3.956,-.037,.045,.079,.068,milk,7)
for name,s in [('L',1),('R',-1)]:
    ear='ear'+name
    hook(ear,[(1.297,3.554,.77*s,.212),(1.185,3.871,.994*s,.336),(1.06,4.081,1.15*s,.217),(.992,4.253,1.27*s,.019)],
         [flame,carmine,red,gold])
    puff(ear,1.445,3.92,1.034*s,.124,.2,.216,'ff9474',8)
    # Circular lacquer eye rims and independent moving amber irises.
    eye='eye'+name
    for x,r,d,c,joint in [(2.026,.476,.229,ink,'head'),(2.104,.434,.229,gold,'head'),
                          (2.212,.376,.255,milk,'head'),(2.381,.302,.128,sea,eye),
                          (2.449,.246,.105,ink,eye),(2.51,.209,.070,'55213a',eye)]:
        puff(joint,x,3.401,.458*s,d,r,r,c,12)
    puff(eye,2.573,3.318,.458*s,.022,.088,.137,'d98739',9)
    puff(eye,2.566,3.507,.458*s-.062,.047,.077,.075,'fffde9',8)
    puff(eye,2.575,3.46,.458*s+.095,.021,.033,.032,milk,7)
    puff('lid'+name,2.274,3.752,.449*s,.25,.081,.359,ink)
    for i in range(3):
        puff('brow'+name,2.23-.087*i,3.807+.067*i,s*(.241+.231*i),.219,.152,.25,milk,9)
    puff('head',2.083,2.994,s*.796,.23,.222,.209,gold,8)
    puff('head',2.227,3.006,s*.81,.12,.116,.132,carmine,8)
    puff('head',2.38,2.933,.293*s,.369,.202,.354,milk,10)
    hook('head',[(2.564,2.87,.428*s,.124),(2.61,2.693,.457*s,.082),(2.588,2.543,.505*s,.013)],'fffbe0',7)
    hook('beard'+name,[(2.202,2.295,.43*s,.115),(2.193,1.921,.516*s,.14),(2.109,1.665,.56*s,.019)],gold,7)
    for j in range(2):
        arm,knee,paw=(['arm','fore','paw'] if not j else ['leg','shin','foot'])
        arm+=name;knee+=name;paw+=name
        tx,ex,px,z=(.644,.435,.726,.99*s) if not j else (-1.202,-.865,-1.225,.86*s)
        loft([(px,.245,z,.261,.284,knee),(px,.428,z,.339,.365,knee),
            (ex,.867,z,.261,.278,knee),(ex,1.046,z,.28,.305,(arm,knee,.46)),
            (tx,1.376,z*.88,.421,.394,arm),(tx,1.787,z*.781,.421,.394,arm),
            (tx,2.003,z*.7,.254,.227,arm)],red,9)
        loft([(px,.297,z,.371,.395,knee),(px,.433,z,.365,.373,knee),
            (px,.481,z,.354,.353,knee),(px,.516,z,.353,.351,knee)],[red,gold,sea,gold],9)
        puff(paw,px+.108,.226,z,.479,.219,.376,carmine)
        for i in [-1,0,1]:
            puff(paw,px+.395,.147,z+i*.186,.223,.131,.128,gold,7)
puff('head',2.632,3.082,0,.172,.179,.32,ink)
puff('head',2.699,3.183,-.084,.078,.042,.104,'fb7b4a',8)
puff('jaw',2.022,2.423,0,.642,.175,.612,carmine,12)
puff('jaw',2.142,2.537,0,.494,.107,.495,'581329',12)
puff('tongue',2.29,2.533,0,.343,.085,.279,'f34b62')
puff('tongue2',2.518,2.48,0,.235,.09,.231,'ff7381')
hook('beard',[(2.341,2.384,0,.191),(2.389,2.046,0,.203),(2.285,1.759,0,.135),(2.181,1.495,0,.011)],milk)
loft([(-1.582,1.939,0,.279,.296,'hips'),(-1.937,2.154,0,.218,.218,'tail1'),
      (-2.268,2.604,0,.176,.172,'tail1'),(-2.475,2.811,0,.145,.138,'tail2'),
      (-2.453,3.252,0,.205,.207,'tail2'),(-2.474,3.432,0,.222,.208,'tail3')],[red,flame,red,gold,red,gold],9)
for s in [-1,0,1]:
    hook('tail3',[(-2.467,3.275,.06*s,.18),(-2.461,3.439,.18*s,.213),
          (-2.61,3.635,.221*s,.151),(-2.505,3.953-.175*abs(s),.23*s,.018)],flame if s else gold)
b.finish(img=atlas)
save('beast',True)
