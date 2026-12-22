"""Shared Blender mesh construction and texel-centred UVs for the two festivals."""
from studio import *
SNOW='c4d3ff';ICE='899bd0';TILE='344270';EDGE='202444';RED='ce3031';ROSE='fc5145'
WOOD='7c3e36';DARK='4f2930';PEACH='ffbd54';GOLD='ffcf63';TEAL='227782';STONE='747291';PAPER='fff1d4'
# 4 x 4 original 32 px pattern cells. The UVs lie at texel centres.
def pattern(k,x,y):
    v=(x*17+y*23+x*y*3+(x*y)%13)%19
    if k==1:
        if y%8==0 or (x+8*(y//8%2))%16==0:return '767997'
        return tint('fbfaff',.88+.03*((x//16+y//8)%4)+.01*(v%3))
    if k==2:return '9b646a' if x%8==0 else ('d3a5a6' if (v+2*(y//3))%17==1 else 'ffede2')
    if k==3:
        if x%10<2 or y%10<2 or y>27:return '86362d'
        return ['ffde84','ffb34a','ffffbf'][min(2,y//11)]
    if k==4:
        a=abs(x-15.5);b=abs(y-15.5)
        if min(x,y,31-x,31-y) in (0,2):return GOLD
        if 10<=a+b<=11 or (3<a<8 and b<1) or (a<1 and b<8) or abs(a-b)<1 and a<5:return GOLD
        return 'bd222f'
    if k==5:return '8586ab' if x%6==1 else 'f8fbff' if x%6>2 else 'b4b5d8'
    if k==6:return 'ffda6f' if abs(abs(x-15)-abs(y-15))<=1 and abs(x-15)<10 or x in (2,29) else 'd92b2c'
    if k==7:return 'b3c1fa' if v in (0,1) else 'f4f6ff'
    if k==8:return '9997b5' if x%7==1 else 'f0f0ff'
    if k==9:
        if (x%10>6 or y%11>6):return '292b50'
        return 'fec069' if (x//10+y//11)%3==0 else '50658d'
    if k==10:return 'fdcc5f' if (x-y)%16<8 else '352436'
    if k==11:
        x-=15;y-=15;d=x*x+y*y
        if d>209:return DARK
        if d>150:return GOLD
        return EDGE if (x in [0,1] and y>0 or x>=0 and abs(y+x)<2) else PAPER
    if k==12:return 'fff1dd' if (x%7==4 and y%5==0) else 'ffc174'
    return 'ffffff'
def tile(k,u,v):return ((32*(k%4)+.5+31*u)/128,(32*(k//4)+.5+31*v)/128)
class SetPiece(Model):
    def stroke(b,ps,r,c,n=5):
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
    def panel(self,ps,color,cell=0,level=1):
        ids=[self.vert(p) for p in ps]
        self.face(ids,tint(color,level),[tile(cell,u,v) for u,v in [(0,0),(1,0),(1,1),(0,1)]][:len(ps)])
    def beam(self,x,y,z,w,h,d,c,cell=0):
        left=x-w/2;right=x+w/2;lo=y-h/2;hi=y+h/2;back=z-d/2;front=z+d/2
        a,b,e,f=[(q,lo,r) for q,r in [(left,front),(right,front),(right,back),(left,back)]]
        A,B,E,F=[(q,hi,r) for q,r in [(left,front),(right,front),(right,back),(left,back)]]
        for ps,m in [((a,b,B,A),1),((b,e,E,B),.84),((e,f,F,E),.95),((f,a,A,F),.76),((A,B,E,F),1.05),((f,e,b,a),.56)]:
            self.panel(ps,c,cell,m)
    def turned(self,x,y,z,sections,c,n=10,stretch=(1,1),phase=0):
        last=None
        for row in sections:
            h,r,*color=row
            now=[(x+stretch[0]*r*sin(2*pi*i/n+phase),y+h,z+stretch[1]*r*cos(2*pi*i/n+phase)) for i in range(n)]
            if last:
                for i in range(n):
                    j=(i+1)%n
                    self.panel((last[i],last[j],now[j],now[i]),color[0] if color else c,0,.88+.11*cos(2*pi*i/n+.74))
            else:self.face([self.vert(p) for p in now[::-1]],tint(c,.6))
            last=now
        self.face([self.vert(p) for p in now],tint(c,1.09))
    def post(self,x,y,z,h,r=.13):
        self.turned(x,y,z,[(0,r*1.45),(.20,r*1.45,STONE),(.26,r*1.15,GOLD),(.31,r,RED),
          (h-.31,r,RED),(h-.26,r*1.12,PEACH),(h-.21,r*1.1,TEAL),(h,r*1.64,WOOD)],RED,8)
    def roof(self,y,w,d,rise,snow=True,warp=.23):
        # Crown and slopes follow a double-curved section, with a lifted swallowtail at either end.
        for s in (-1,1):
            def point(u,v,offset=0):
                return (u*w*.5,y+rise*(1-v)**1.52+warp*(abs(u)**4)*(.6+.8*v)+offset,s*d*.5*v)
            for i in range(10):
                a=i*.2-1;b=a+.2
                for j in range(4):
                    t=j/4;v=(j+1)/4
                    ps=[point(a,v),point(b,v),point(b,t),point(a,t)]
                    self.panel(ps[::s],TILE,5,.96)
                    if snow:
                        v-=.05*(i%3==0 and j==3)
                        ps=[point(a,v,.08),point(b,v,.08),point(b,t,.08),point(a,t,.08)]
                        self.panel(ps[::s],SNOW if j!=3 else 'abbcef',7,1 if s>0 else .9)
                for dh,c in [(0,TILE),(-.14,EDGE)]:
                    ps=[point(a,1,dh-.14),point(b,1,dh-.14),point(b,1,dh),point(a,1,dh)]
                    self.panel(ps[::s],c,5)
            for k in range(4):
                t=k/4;v=(k+1)/4
                for u in [-1,1]:
                    p=point(u,t);q=point(u,v)
                    self.panel([(p[0],y-.13,p[2]),(q[0],y-.13,q[2]),q,p],EDGE,2)
        self.beam(0,y+rise+.1,0,w,.21,.28,TILE,5)
        if snow:self.beam(0,y+rise+.23,0,w,.09,.3,SNOW)
        for s in (-1,1):
            self.turned(s*(w/2-.05),y+rise+.06,0,[(0,.16),(.24,.13,TEAL),(.33,.1,GOLD),(.5,.018,TILE)],TILE,6)
    def bay(self,x,y,z,w,h):
        self.beam(x,y,z,w+.26,h+.25,.12,DARK)
        self.panel([(x-w/2,y-h/2,z+.07),(x+w/2,y-h/2,z+.07),(x+w/2,y+h/2,z+.07),(x-w/2,y+h/2,z+.07)],'ffffff',3)
        self.beam(x,y-h/2-.09,z+.02,w+.48,.09,.28,WOOD)
    def finish(self):
        i=len(DATA)
        return super().finish(pos=((i%7-3)*13,(i//7-3)*10,0),atlas=self.atlas)
