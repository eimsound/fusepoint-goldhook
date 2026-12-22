"""A kit of measured festival buildings. +Z is the street side in the game."""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent))
from studio import *
reset()
from pavilion import *
atlas=bpy.data.images.new('Festival weave',128,128,alpha=False)
atlas.pixels[:]=[v for y in range(128) for x in range(128) for v in (*[(a/255) for a in srgb(pattern((y//32)*4+x//32,x%32,y%32))],1.)]
atlas.filepath_raw=str(DIR/'paint/festival.png')
atlas.file_format='PNG'
atlas.save()
atlas.pack()
SetPiece.atlas=atlas
def house(k,w,h,d,style=0):
    b=SetPiece(k)
    z=d/2
    b.beam(0,h/2,0,w,h,d,'84799e' if style!=2 else 'a54643',1 if style!=2 else 2)
    b.beam(0,.23,0,w+.14,.46,d+.16,'636080',1)
    b.beam(0,.42,z+.1,w+.18,.11,.24,ICE)
    b.beam(0,h-.1,0,w+.55,.28,d+.6,WOOD,2)
    b.beam(0,h-.22,z+.15,w+.43,.11,.32,TEAL)
    for s in (-1,1):
        b.post(s*(w/2-.08),0,z+.12,h)
        b.bay(s*w*.302,h*.50,z+.085,min(1.61,w*.22),h*.46)
        b.beam(s*w*.48,h*.5,0,.38,1.14,1.16,'ffffff',3)
        b.beam(s*1.02,1.18,z+.065,.29,1.98,.072,'ffffff',6)
        b.beam(s*.802,1.12,z+.12,.15,2.24,.24,RED)
    b.beam(0,1.13,z+.072,1.57,2.26,.15,'8f1829',2)
    b.beam(0,1.18,z+.161,.88,.88,.05,'ffffff',4)
    b.beam(0,2.22,z+.14,1.88,.23,.34,RED)
    b.beam(0,2.33,z+.27,1.84,.04,.1,GOLD)
    for k in range(2):b.beam(0,.07+k*.13,z+.36-k*.12,2.15-.32*k,.14,.68,STONE,1)
    if style!=2:
        b.beam(w*.27,h+1.22,-.67,.46,1.71,.52,STONE,1)
        b.beam(w*.27,h+2.07,-.67,.57,.13,.63,TILE)
    b.roof(h+.07,w+.9,d+1,1.18 if style==1 else 1.53)
    b.finish()
house('home',6.4,2.78,3.4)
house('courtyard',5.2,2.5,4.2,1)
house('inn',6.6,3.1,3.4,2)
def tower(name,grand=False):
    b=SetPiece(name)
    b.beam(0,.56,0,5,1.1,4.8,STONE,1)
    for k in range(2):
        y=.88+k*3.08;w=4.58-.8*k
        b.beam(0,y+1.28,0,w,2.56,w*.89,'9b3231',2)
        for s in [-1,1]:
            b.bay(s*w*.25,y+1.28,w*.45+.05,w*.31,1.36)
            for t in [-1,1]:b.post(s*w*.505,y,t*w*.465,2.56,.18)
        b.beam(0,y+2.58,0,w+.8,.26,w+.28,TEAL)
        b.roof(y+2.66,w+1.74,w+1,1.55 if k else .82,True,.39)
    if grand:
        b.beam(0,3.16,2.32,4.75,.23,2.03,WOOD,2)
        for i in range(11):b.beam(.438*(i-5),3.61,3.23,.087,.86,.095,RED)
        b.beam(0,4.02,3.24,4.8,.13,.12,RED)
        for s in [-1,1]:b.post(s*2.18,0,3.1,3.12)
    else:b.beam(0,5.17,1.94,1.95,1.95,.16,'ffffff',11)
    b.finish()
tower('bell');tower('balcony',True)
def stall(key,c):
    b=SetPiece(key)
    b.beam(0,.45,0,2.96,.87,1.21,'9c5844',2)
    b.beam(0,.85,0,3.16,.125,1.43,'9e5439',2)
    for s in (-1,1):
        b.beam(0,.16,s*.61,3.07,.14,.12,DARK)
        for f in (-1,1):b.beam(s*1.57,1.22,f*1.03,.104,2.46,.118,'643734')
        b.beam(0,2.35,s*1.03,3.4,.10,.1,WOOD)
    b.beam(0,1.88,1.157,2,.68,.052,DARK)
    for i in range(7):
        x=-1.75+.5*i;col=c if i%2==0 else 'fff0d8'
        for s in (-1,1):
            for j in range(3):
                def p(u,v):
                    return (x+u*.5,2.49+.31*(1-v)**2+.038*sin(pi*u),s*v*1.17)
                b.panel([p(0,(j+1)/3),p(1,(j+1)/3),p(1,j/3),p(0,j/3)][::s],col,0,1 if j<2 else .93)
            for j in range(3):
                def edge(v):return (x+v*.5,2.3-.125*sin(pi*v),s*1.19)
                b.panel([edge(j/3),edge((j+1)/3),p((j+1)/3,1),p(j/3,1)][::s],col,0,.83)
    for i in (-1,0,1):b.beam(i,.96,-.29,.89,.115,.55,'b9653f')
    b.finish()
stall('vermilion','db3134');stall('indigo','277ba2')
b=SetPiece('gate')
for s in [-1,1]:
    b.post(s*3.3,0,0,3.93,.275)
    for t in [-1,1]:
        b.beam(s*3.3,3.48,t*.28,1.15,.21,.57,TEAL)
        b.beam(s*3.3,3.78,t*.28,1.78,.23,.62,RED)
b.beam(0,3.62,0,7.9,.6,.51,RED)
b.beam(0,3.32,0,7.96,.1,.57,TEAL)
b.beam(0,3.63,0,3.45,.94,.57,GOLD)
b.roof(4.12,8.6,1.45,.17,True,.27)
b.finish()
b=SetPiece('garden')
b.beam(0,.49,0,4,.98,.4,'aaa3ac',1)
b.beam(0,1,0,4.08,.12,.56,EDGE)
b.beam(0,1.1,0,4.10,.125,.59,SNOW)
b.finish()
b=SetPiece('gables')
b.roof(0,6,4,1.4)
b.finish()
# Open arcade for the station and dining room. Roof, carved beams and joints
# form a single reuseable object rather than separate draws for each component.
b=SetPiece('arcade')
for s in (-1,1):
    for z in (-1.8,1.8):b.post(s*3.65,0,z,4.37,.19)
    b.beam(0,4.18,s*1.79,8.3,.31,.36,RED)
    b.beam(0,3.96,s*1.79,8.1,.09,.35,TEAL)
    for j in [-1,1]:
        b.beam(s*3.64,3.57,j*1.79,1.1,.28,.41,TEAL)
        b.beam(s*3.64,3.78,j*1.79,1.8,.17,.42,PEACH)
b.roof(4.43,8.65,5.28,1.26,True,.29)
b.finish()
b=SetPiece('theatre')
b.beam(0,2.35,0,23.6,4.7,5.3,'922038',2)
b.beam(0,5.67,-1.7,17,4.7,3.7,RED,2)
for i in range(-3,4):
    b.bay(i*3.1,2.4,2.7,2.4,3.3)
    b.post(i*3.1-1.55,0,3.07,4.8,.18)
    if abs(i)<3:b.bay(i*3.12,6.75,.25,2.5,1.82)
b.post(10.85,0,3.07,4.8,.18)
b.roof(4.67,25,8.3,2,True,.68)
b.roof(7.95,19,7.3,2.11,True,.67)
b.finish()
b=SetPiece('stack')
b.beam(0,.5,0,1,1,1,'b0a4af',1)
for y in (.06,.8,.94):b.beam(0,y,0,1.04,.055,1.04,EDGE)
for s in [-1,1]:
    b.beam(0,.505,s*.501,.93,.54,.02,'ffffff',9)
    b.beam(s*.501,.505,0,.02,.54,.93,'ffffff',9)
b.beam(.24,1.055,-.11,.37,.13,.47,TILE,8)
b.finish()
b=SetPiece('warehouse')
b.beam(0,2,0,9,4,6,'955249',8)
for s in [-1,1]:
    for i in [-1,0,1]:b.beam(i*2.91,2.77,s*3.02,2.49,1.1,.2,'ffffff',3)
    b.beam(0,3.85,s*3.04,9.2,.2,.19,RED)
    b.beam(0,1,s*3.01,2.33,1.96,.19,'525d7c',8)
    b.beam(0,1.98,s*3.119,2.35,.16,.08,'ffffff',10)
b.roof(4,9.85,6.57,1.21,False,.11)
b.finish()
b=SetPiece('shaft')
for s in [-1,1]:
    b.beam(s*2.16,2.55,0,.45,5.1,.57,WOOD,2)
    b.beam(s*2.16,.42,0,.65,.84,.77,STONE,1)
    b.beam(s*2.16,4.04,0,.59,.24,.63,'ffffff',10)
    for z in [-.15,.15]:
        b.panel([(s*2,3.23,z),(s*2.32,3.52,z),(s*.92,5.04,z),(s*.64,4.83,z)],'a26138',2)
b.beam(0,5.11,0,5.56,.44,.81,'ae6441',2)
b.beam(0,4.88,0,2.72,.28,.85,'ffffff',10)
b.beam(0,4.87,.51,1,.77,.23,'ffffff',4)
b.finish()
b=SetPiece('crane')
for s in [-1,1]:
    b.beam(s*1.2,4.7,0,.56,9.4,1.41,'ce4130')
    b.beam(s*1.2,1.29,0,.77,.57,1.55,'ffffff',10)
    for i in range(4):
        y=i*2.25
        b.panel([(-1.23*s,y,.55),(-1.02*s,y,.55),(1.32*s,y+2.25,.55),(1.05*s,y+2.25,.55)],'d9804a')
b.beam(-.55,9.56,0,12,.6,1.6,'df4f34',8)
b.beam(0,9.22,0,8,.14,1.62,'ffffff',10)
b.beam(1.7,10.5,0,2.26,1.45,2.1,'ffffff',3)
b.beam(-4.2,7.87,0,.06,3.4,.06,EDGE)
b.beam(-4.2,6.3,0,.4,.68,.53,'ffffff',10)
b.finish()
b=SetPiece('lantern')
b.turned(0,0,0,[(-.55,.032),(-.34,.045,PEACH),(-.31,.2,DARK),(-.26,.23,GOLD),(-.2,.35,RED),(0,.424,'ff4024'),(.18,.394,'ff7037'),(.31,.25,'ff3620'),(.33,.22,PEACH),(.4,.22,DARK)],RED,10)
b.finish()
b=SetPiece('crate')
b.beam(0,.5,0,.93,.97,.93,WOOD,2)
for s in [-1,1]:
    for v in [-1,1]:
        b.beam(s*.44,.5,v*.44,.12,1,.12,DARK)
        b.beam(0,.5+s*.429,.46*v,1,.114,.084,'c38152')
b.beam(0,.99,0,.99,.07,.96,SNOW,7)
b.finish()
b=SetPiece('bench')
b.beam(0,.55,0,2,.14,.54,'a9573d',2)
for s in [-1,1]:
    b.beam(s*.78,.263,0,.155,.526,.48,WOOD)
    b.beam(s*.78,.165,0,.17,.075,.5,RED)
b.finish()
b=SetPiece('pine')
b.turned(0,0,0,[(0,.17),(1,.134)],WOOD,6)
for j in range(3):
    w=1.2-.22*j
    b.turned(0,.63+j*.90,0,[(0,w*.65),(.06,w,'244261'),(.73,w*.62,'31637b'),(.68,w*.71,ICE),(1.78,.04,SNOW)],TILE,8)
b.finish()
b=SetPiece('pit')
for j in range(9):
    a=j*2*pi/9
    b.turned(.78*cos(a),0,.78*sin(a),[(0,.24),(.22,.23,STONE),(.3,.14,ICE)],EDGE,6,phase=a)
b.turned(0,0,0,[(0,.59),(.13,.56,'eb4425'),(.17,.48,'ff9951')],WOOD)
b.finish()
from wares import build
build(SetPiece)
from supper import extras
extras(SetPiece)
# Town square, lamp ropes and the small climbing rocket in the shared lobby.
b=SetPiece('flurry')
for i in range(36):
    for j in range(28):
        def pt(u,v):
            x=(u/36-.5)*70;z=(v/28-.5)*50
            r=max(0,math.hypot(x*.8,z+1)-6.2)
            return x,r*.05+min(1,r*.3)*(.16*sin(x*.9+z*.4)+.12*sin(z*1.3)),z
        b.panel([pt(i,j),pt(i,j+1),pt(i+1,j+1),pt(i+1,j)],SNOW,7)
# The yard extends outside the shared library's small display grid.
Model.finish(b,pos=(0,95,0),atlas=atlas)
b=SetPiece('yard')
for i in range(28):
    b.panel([(0,0,0)]+[(3.4*sin(a*pi/14),0,3.4*cos(a*pi/14)) for a in [i,i+1]],'aebadd',7)
b.finish()
b=SetPiece('wires')
for x0,y0,x1,y1 in [(-7,4.3,3.9,4.1),(3.9,4.1,9,4.5)]:
    b.stroke([(x0+(x1-x0)*i/16,y0+(y1-y0)*i/16-sin(pi*i/16)*.75,-2.9) for i in range(17)],.018,DARK,4)
b.finish()
b=SetPiece('skyrocket')
b.stroke([(-.17,0,0),(.17,0,0)],.071,RED,8)
b.stroke([(.15,0,0),(.2,0,0),(.34,0,0)],[.095,.084,.002],GOLD,8)
b.stroke([(-.19,0,0),(-.15,0,0)],.078,GOLD,8)
b.stroke([(-.48,-.061,0),(-.11,-.061,0)],.013,PEACH,5)
for i in range(3):
    a=i*pi*2/3
    b.panel([(x,r*cos(a),r*sin(a)) for x,r in [(-.21,.07),(-.23,.158),(-.06,.07)]],ROSE)
b.finish()
save('town')
with (LIB/'town.js').open('a') as f:
    f.write("export const swatches='"+encode((DIR/'paint/festival.png').read_bytes())+"'\n")
