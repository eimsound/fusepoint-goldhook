"""Trace the three elevations in sheet coordinates and bind them in Blender."""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent))
from studio import *
from costume import atlas, uv_tile, SHEET
import frog as frog_rig

# Front, side and rear centre lines. Crown, chin, half width and shoe sole.
# Hem, half hem width, stance, left/right iris centre and iris height.
book={
 'twintail':(354,990,1738,78,396,179,726,643,168,46,297,421,316),
 'braid':(370,1000,1721,55,393,197,720,627,148,47,308,431,309),
 'deepseek':(350,1007,1735,65,435,186,716,672,166,51,286,413,350),
 'gemini':(369,1009,1725,99,401,187,720,574,118,53,309,426,319),
 'claude':(352,1017,1731,23,400,190,720,668,186,48,285,413,320),
 'grok':(370,1004,1717,114,432,169,728,628,181,47,313,428,350),
 'gpt':(369,1016,1723,86,421,183,721,677,153,44,306,437,346),
 'qwen':(388,1043,1720,77,418,195,726,644,179,47,316,461,343),
 'kimi':(384,1016,1726,38,398,194,709,650,164,45,319,449,312),
 'glm':(399,1000,1690,54,420,183,726,619,141,48,337,467,349),
 'dou':(352,1012,1734,33,401,214,724,593,166,85,300,426,285),
 'naiwa':(370,1061,1717,65,240,104,719,600,180,84,311,426,131)
}
def blend(a,b,t):
    return (a,b,max(0,min(t,1)))
def signed(x):return 'L' if x>0 else 'R'
class Doll(Model):
    def __init__(self,name):
        super().__init__(name)
        (self.front,self.side,self.back,self.top,self.chin,self.r,self.floor,
         self.hem,self.width,self.stance,*self.eyes)=book[name]
        self.unit=1.65/(self.floor-20)
        self.anchors={}
        self.image=atlas(DIR/'paint'/(self.name+'.png'))
    def point(self,p,weight):
        x,y,d=p
        return self.vert((-d*self.unit,(self.floor-y)*self.unit,-x*self.unit),weight)
    def sheets(self, points, face):
        """Painted elevations only on panels that have enough area in that view."""
        def project(x,y,d):
            if face=='front': return self.front+x,y
            if face=='back': return self.back-x,y
            return self.side+d,y
        return [(s/SHEET,1-t/750) for s,t in (project(*p) for p in points)]

    def strip(self,pts,idx,view,shade,tile,uv,transform=None):
        # Reject glancing projections, even on diagonal curls. A patch of the
        # sleeve must not sample hair or the empty gutter of the elevation.
        coords=None
        if view:
            points=[transform(*pts[k]) if transform else pts[k] for k in idx]
            projected=self.sheets(points,view)
            def wedge(i,j,k):
                a,b,c=(projected[q] for q in (i,j,k))
                return (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
            areas=[wedge(i-1,i,(i+1)%4) for i in range(4)]
            if (min(areas)>1e-7 or max(areas)<-1e-7) and all(0<u<2100/SHEET and 0<v<1 for u,v in projected):
                coords=projected
        if not coords:coords=[uv_tile(tile,s,t) for s,t in uv]
        self.face(idx,tint('ffffff',shade),coords)

    def cap(self,ring,tile,bottom=False,shade=1):
        # A disc has its own UV island in its local plane, never an edge-on view.
        uv=[uv_tile(tile,.5+.493*sin(i*2*pi/len(ring)),.5-.493*cos(i*2*pi/len(ring))) for i in range(len(ring))]
        if bottom:ring,uv=ring[::-1],uv[::-1]
        self.face(ring,tint('ffffff',shade),uv)

    def loft(self,rings,weight,n=16,mode='wrap',folds=0,transform=None,*,part='hair',caps=None,tilt=0):
        """Closed horizontal sections with separate surface zones and turn-under edges."""
        pts={};last=None
        top,base=caps or (part,part)
        for j,row in enumerate(rings):
            y,r,z,d,x=(*row,0,0)[:5]
            ring=[]
            for i in range(n):
                a=2*pi*i/n
                wave=folds*min(1,j/(len(rings)-1)*1.35)**2*(i%2)
                p=(x+sin(a)*r*(1-wave),y+wave*r*.26,d-cos(a)*z*(1-wave))
                if tilt:p=(p[0],p[1]+tilt*(p[0]-x),p[2])
                if part in ('lace','panel'):w=weight(cos(a))
                else:w=weight(*p) if callable(weight) else weight
                key=self.point(p,w);pts[key]=p;ring.append(key)
            if last is None:
                self.cap(ring,top)
                last=ring
                continue
            for i in range(n):
                k=(i+1)%n
                a=2*pi*(i+.5)/n
                c=cos(a)
                face='front' if c>0 else 'back'
                tile=part
                t0=(j-1)/(len(rings)-1);t1=j/(len(rings)-1)
                repeat=1
                light=.944+.062*cos(a+.48)+.032*(-1)**i*(folds>0)
                if mode=='wrap':
                    if abs(c)<.47:face='side'
                    light+=.058*(1-c)
                elif mode=='plain':face=None
                elif mode in ('front','back','side'):
                    face=mode if abs(c)>.34 else None
                if part=='head':
                    tile='hair'
                    if j==1:face=None
                    # Side artwork also contains the *entire* eye and ornaments.
                    # Use a clean band behind the actual 3D locks and asymmetric pins.
                    if face=='side' or (face=='back' and j<6 and self.name in ('kimi','qwen','grok','gemini')):
                        face=None
                        t0*=.52;t1*=.52
                    if j>=len(rings)-2 and c>.45:
                        face=None;tile='chin';light=.94 if j==len(rings)-2 else .89
                    if j==len(rings)-1 and c<=.45:face=None;tile='chin' if c>0 else 'hair'
                    if self.name=='dou' and .45<c<.72 and j>=7:face=None
                elif part=='body':
                    if abs(c)<.46:face=None
                    if j==1:face=None;tile='band'
                elif part=='panel':
                    if abs(c)<.51:face=None
                    if j==len(rings)-1:face=None;tile='lining';light=.86
                    repeat=2
                elif part=='lace':
                    if j>=3 or abs(c)<.51:face=None
                    if j==3: t0,t1=0,1
                    if j>3:tile='lining';light=.84 if j==4 else .78
                    repeat=4
                elif part=='boot':
                    if j<=2:face=None;tile='sock';t0,t1=(j-1)/2,j/2
                    elif j>=len(rings)-2:face=None;tile='welt';t0,t1=0,1
                    else:
                        if abs(c)<.6 or c<0:face=None
                        t0,t1=(j-3)/(len(rings)-5),(j-2)/(len(rings)-5)
                elif part=='tips':
                    face='back' if c<-.47 and j<len(rings)-1 and (self.name!='claude' or j<4) else None
                    tile='hair'
                elif part=='fur':
                    if j==len(rings)-1:face=None
                    if mode=='wrap' and self.name=='naiwa':
                        # One pair of dimensional eyes. No extra pupils on the profile.
                        face=None
                        if 7<=j<=11 and c>.42:
                            tile='rice'
                            t0,t1=(j-7)/5,(j-6)/5
                    elif mode=='dual' and self.name=='dou' and n==20 and c>.42:
                        face=None
                        if j>=2:tile='rice';t0,t1=(j-2)/5,(j-1)/5
                    if mode=='dual' and abs(c)<.49:face=None
                elif part=='bowl':
                    if j==1:face=None;tile='rice'
                    elif abs(c)<.55 or c<0:face=None
                elif part=='brim':
                    tile='band' if j==3 else 'body'
                elif mode in ('front','back') and (c>0)!=(mode=='front'):
                    face=None
                # Centre repeats on the lateral seam, away from the primary views.
                s0=(i*repeat/n)%1;s1=s0+repeat/n
                if tile=='rice' and part=='fur':
                    s0=.5+.5*sin(2*pi*i/n)
                    s1=.5+.5*sin(2*pi*(i+1)/n)
                self.strip(pts,[last[i],ring[i],ring[k],last[k]],face,light,tile,
                           [(s0,t0),(s0,t1),(s1,t1),(s1,t0)],transform)
            last=ring
        self.cap(ring,base,True,.89)

    def lock(self,route,weight,view='front',depth=.82,n=8,transform=None,*,part='hair',painted=True):
        """Sweep a shell along a spatial guide using a rotation-minimising frame."""
        pts={};last=None
        centres=[Vector(q[:3]) for q in route]
        vec=[b-a for a,b in zip(centres,centres[1:])]
        length=[0]
        for v in vec:length.append(length[-1]+v.length)
        prev=None
        if weight=='tail' and len(route)>=5:
            # Embed the base in the waist, keep distal sections free to swing.
            weight=['hips',blend('hips','tail',.46)]+['tail']*(len(route)-2)
        for j,((x,y,d,r),center) in enumerate(zip(route,centres)):
            incoming=vec[max(0,j-1)].normalized()
            outgoing=vec[min(j,len(vec)-1)].normalized()
            tangent=(incoming+outgoing).normalized()
            if prev is None:
                side=Vector((tangent.y,-tangent.x,0)).normalized()
                if not side.length:side=Vector((1,0,0))
            else:side=prev.rotation_difference(tangent) @ side
            front=tangent.cross(side).normalized()
            prev=tangent
            ring=[]
            for i in range(n):
                a=2*pi*i/n
                p=tuple(center+side*(r*sin(a))+front*(r*depth*cos(a)))
                w=weight[j] if isinstance(weight,list) else weight(*p) if callable(weight) else weight
                key=self.point(p,w);pts[key]=p;ring.append(key)
            if last is None:
                self.cap(ring,part)
                last=ring
                continue
            for i in range(n):
                k=(i+1)%n;a=2*pi*(i+.5)/n
                t0=length[j-1]/length[-1];t1=length[j]/length[-1]
                tile=part
                facing=-((side*sin(a)+front*cos(a)).z)
                f=None
                if painted and abs(facing)>.48:
                    if view=='both':f='front' if facing>0 else 'back'
                    elif (view=='front')==(facing>0):f=view
                if part=='sleeve':
                    if j>=len(route)-3:
                        tile='skin';f=None
                    elif j>=len(route)-5:
                        tile='cuff';f=None
                        t0,t1=(j-len(route)+5)/2,(j-len(route)+6)/2
                if part=='fur' and j>=len(route)-1:
                    f=None;tile='paw' if self.name=='naiwa' else 'skin'
                if part=='hair' and not painted and view=='front':
                    t0*=.55;t1*=.55
                light=.938+.072*cos(a+.6)+.018*cos(a*3)
                s0=i/n;s1=(i+1)/n
                self.strip(pts,[last[i],ring[i],ring[k],last[k]],f,light,tile,
                    [(s0,t0),(s0,t1),(s1,t1),(s1,t0)],transform)
            last=ring
        self.cap(ring,tile,True,.94)
    def head(self):
        t=self.top;h=self.chin-t;r=self.r
        # Rounded crown, temple, cheek and short return beneath the jaw.
        rows=[(0,.115,.15,3),(.026,.34,.35,5),(.076,.55,.57,5),(.16,.75,.76,2),
              (.32,.931,.94,0),(.51,.998,1,0),(.64,1,1,1),(.76,.97,.965,6),
              (.86,.915,.91,7),(.935,.78,.82,6),(.974,.609,.686,5),
              (.996,.435,.53,9),(1.006,.26,.34,13)]
        self.loft([(t+h*y,r*w,r*d*.972,z) for y,w,d,z in rows],'head',32 if self.name=='dou' else 24,
                  transform=lambda x,p,d:(x,p,d*.78+28),part='head',caps=('crown','chin'))
        if self.name=='dou':
            for s in [-1,1]:self.trim(s*r*.94,t+h*.705,-62,28,37,41,part='skin',painted=False)
            return
        for s in [-1,1]:
            self.lock([(s*r*.40,t+.14*h,-.55*r,14),(s*r*.63,t+.30*h,-.64*r,r*.157),
                       (s*r*.79,t+.5*h,-.60*r,r*.18),(s*r*.84,t+.70*h,-.53*r,r*.146),
                       (s*r*.76,t+.86*h,-.58*r,r*.11),(s*r*.61,t+.94*h,-.58*r,1.4)],'head',depth=.84)
            # A lock over the temple covers the transition to the side hair, on both profiles.
            self.lock([(s*r*.69,t+.26*h,-.38*r,24),(s*r*.885,t+.46*h,-.36*r,30),
                       (s*r*.94,t+.685*h,-.35*r,33),(s*r*.88,t+.844*h,-.33*r,26),
                       (s*r*.73,t+.955*h,-.32*r,3)],'head',depth=1.32,painted=False)
        self.lock([(-20,t+.12*h,-.54*r,25),(-16,t+.30*h,-.865*r,45),
                   (-14,t+.51*h,-.95*r,43),(0,t+.68*h,-.91*r,29),(11,t+.755*h,-.894*r,2)],'head',depth=.49)
    def clothes(self):
        y=self.chin;h=self.hem-y;w=self.width
        self.loft([(y-38,53,57),(y-9,67,70),(y+12,86,79),(y+h*.23,78,76),(y+h*.46,62,60),
                   (y+h*.50,74,70),(y+h*.67,95,89)],lambda x,p,z:blend('torso','hips',(.84-(p-y)/h)/.79),
                  16,'dual',part='body',caps=('band','lining'))
        def skirt(c):
            # Keep the same weight down each pleat, including its turned edge.
            return blend('hemFront' if c>0 else 'hemBack','hips',abs(c))
        # Rolled trim and a recessed, opaque lining. No stretched projection across the bottom.
        self.loft([(y+.52*h,61,56),(self.hem-40,w*.87,w*.79),
                   (self.hem-14,w*.99,w*.91),(self.hem,w,w*.92),
                   (self.hem+2,w*.933,w*.852),(self.hem-5,w*.797,w*.752),
                   (self.hem-10,w*.64,w*.60)],skirt,32,'dual',.083,part='lace',caps=('lining','lining'))
        self.loft([(y+h*.392,68,67),(y+h*.47,77,75),(y+h*.7,w*.81,w*.76),
                   (self.hem-34,w*1.02,w*.94),(self.hem-26,w*1.04,w*.955),
                   (self.hem-24,w*.89,w*.84)],skirt,24,'dual',.057,part='panel',caps=('body','lining'))
        for s in [-1,1]:
            side=signed(s)
            sx=s*self.stance
            bottom=self.floor
            boot=self.name in ['gemini','braid','glm','grok']
            a=bottom-(128 if boot else 83)
            self.loft([(min(a-61,self.hem-67),29,30,0,sx),(a-18,29,30,0,sx),(a,32,32,0,sx),
                       (a+9,34,34,0,sx),(bottom-44,29,31,0,sx),(bottom-35,32,43,-9,sx),
                       (bottom-24,36,57,-16,sx),(bottom-13,37,57,-16,sx),(bottom-7,38,58,-16,sx),
                       (bottom,34,54,-16,sx)],
                      lambda x,p,z:blend('leg'+side,'shin'+side,(bottom-p-32)/106) if p<bottom-32 else blend('shin'+side,'foot'+side,(bottom-p)/32),12,'dual',
                      part='boot',caps=('sock','sole'))
            hx,hy={'twintail':(133,521),'braid':(130,525),'deepseek':(85,514),'gemini':(139,522),
                    'claude':(165,497),'grok':(129,541),'gpt':(123,549),'qwen':(164,531),'kimi':(133,531),'glm':(132,544)}[self.name]
            upper,fore,hand='arm'+side,'fore'+side,'hand'+side
            arm=[blend(upper,'torso',.27),blend(upper,'torso',.8),blend(upper,fore,.80),blend(upper,fore,.52),
                 blend(upper,fore,.33),fore,blend(fore,hand,.71),blend(fore,hand,.24),hand]
            # Follow the reach in depth as well as in the elevation.
            if self.name=='deepseek':
                route=[(s*50,445,-4,26),(s*74,445,-39,31),(s*85,452,-72,33),
                       (s*86,464,-99,33),(s*86,474,-112,34),(s*86,481,-118,28),
                       (s*86,491,-125,23),(s*86,506,-131,24),(s*86,521,-134,14)]
                hx,hy,depth=86,501,-106
            else:
                depth=-38
                route=[(s*55,y+13,-5,26),(s*84,y+32,-10,36),
                       (s*int((hx+88)/2),hy-51,depth,33),(s*(hx-11),hy-33,depth-12,33),
                       (s*(hx-9),hy-23,depth-17,34),(s*(hx-6),hy-16,depth-21,27),
                       (s*(hx-3),hy-8,depth-25,21),(s*hx,hy+6,depth-26,24),(s*hx,hy+21,depth-24,14)]
            if hx>155:
                # Wide cuffs swing from an elbow at the side, not inside the chest.
                route[1]=(s*86,y+27,-15,33)
                route[2]=(s*115,hy-56,-35,32)
                route[3]=(s*137,hy-36,-50,32)
                route[4]=(s*147,hy-24,-55,32)
                arm[3:6]=[blend(upper,fore,.68),blend(upper,fore,.50),blend(upper,fore,.29)]
            # Derive elbow and wrist bind pivots from this costume's actual reach.
            for bone,(px,py,pd,_) in [(fore,route[2]),(hand,route[6])]:
                self.anchors[bone]=[round(q*self.unit,6) for q in (-pd,self.floor-py,-px)]
            self.lock(route,arm,'front',.96,10,part='sleeve')
            self.trim(s*(hx-17),hy,depth-41,11,14,12,hand,part='skin',painted=False)

    def flowing(self,wide,low):
        r=self.r;h=self.chin
        def spring(x,y,z):return blend('head','scarf',1-min(.55,max(0,y-350)/470))
        self.loft([(h-191,r*.74,88,66),(h-77,r*.93,89,103),(h-8,r*1.04,84,122),
                   (h+54,wide*.81,83,147),(low-45,wide*.84,84,157),(low-16,wide*.7,66,163),(low,wide*.46,40,155)],
                  spring,20,'back',.075,part='tips',caps=('hair','tips'))
        # Behind the volume, separated curls stop it reading like one solid helmet.
        for s in [-1,1]:
            for j in [0,1]:
                dx=wide*(.26+j*.37)
                self.lock([(s*dx*.67,h-122,126,28),(s*dx*.88,h-37,156,44),
                           (s*dx,h+34,193,48),(s*(dx+18),low-60,203,49),
                           (s*(dx+8),low-14,199,31),(s*(dx-18),low+5-j*19,192,2)],spring,'back',.73,part='hair',painted=self.name!='claude')
            end=wide-68
            self.lock([(s*(r-34),h-180,24,37),(s*(r-13),h-100,28,47),
                       (s*(r-2),h-22,48,55),(s*(wide-48),h+(low-h)*.38,62,49),
                       (s*(wide-43),h+(low-h)*.63,82,47),(s*end,low-28,99,34),
                       (s*(end-42),low-6,105,18),(s*(end-60),low-20,103,2)],spring,'both',1.23,part='hair',painted=False)
            # Stagger the ends so highlights and silhouettes follow independent curls.
            for k in (-1,1):
                u=k*22
                sweep=12 if self.name in ('qwen','claude','braid') else -6
                self.lock([(s*(r-28),h-90,62+u,22),(s*(r+5),h-19,65+u,30),
                           (s*(wide-67),h+(low-h)*.28,71+2*u,34),
                           (s*(wide-49+u),h+(low-h)*.58,79+2*u,30),
                           (s*(end+u+sweep),low-35,87+2*u,22),
                           (s*(end+u-16),low-2+k*14,93+2*u,10),
                           (s*(end+u-47),low-8+k*13,94+2*u,1.8)],spring,'both',1.2,6,part='hair',painted=False)
    def curl(self,route,weight='tip',view='front',depth=.88):
        if weight=='tip':weight='head'
        part={'tail':'tail','hips':'ribbon','hat':'body'}.get(weight,'hair')
        self.lock(route,weight,view,depth,part=part,painted=weight!='tail')
    def trim(self,x,y,z,w,h,d,weight='head',view='front',part='hair',painted=True,segments=8):
        self.loft([(y+h*v,w*a,d*a,z,x) for v,a in [(-1,.13),(-.6,.75),(0,1),(.6,.85),(1,.13)]],weight,segments,view if painted else 'plain',part=part)
    def tails(self,blond=False):
        for s in [-1,1]:
            arm='ear'+signed(s)
            def lag(x,y,z):return blend('head',arm,1-max(0,min(.34,(y-231)/920)))
            self.lock([(s*140,155,6,37),(s*191,184,22,74),(s*209,258,51,68),(s*206,341,82,67),
                       (s*240,423,99,60),(s*249,477,97,56),(s*208,525,91,43),(s*223,581,78,37),
                       (s*253,597,69,24),(s*291,567,52,5)],lag,'both',1.27,painted=not blond)
            self.lock([(s*228,450,100,36),(s*215,534,111,34),(s*221,589,117,32),
                       (s*247,618,110,19),(s*265,606,100,1)],lag,'both',painted=not blond)
            for k in [-1,1]:
                self.lock([(s*152,166,-82,15),(s*(164+k*28),166+k*42,-75,32),(s*(164+k*39),163+k*78,-61,11)],'head','both')
            self.trim(s*155,163,-103,23,29,22,part='gem')
            if not blond:
                self.lock([(s*192,181,-45,11),(s*232,204,-45,12),(s*258,224,-24,12),
                           (s*275,248,8,12),(s*278,266,45,12),(s*274,286,85,12),
                           (s*258,306,122,11),(s*238,326,145,9),(s*197,343,154,4)],
                          lag,part='ribbon',painted=False,depth=.88)
            if blond:
                self.lock([(s*117,365,0,33),(s*192,357,6,21),(s*216,347,14,1)],'head')
                self.lock([(s*172,231,-41,16),(s*219,251,-49,34),(s*259,271,-48,31),
                           (s*299,292,-39,21),(s*307,312,-33,3)],'head','both',.42,part='body')
                self.lock([(s*221,267,-49,21),(s*241,314,-48,1)],'head','both',.42,part='body')
    def extra(self):
        a=self.name
        if a in ['twintail','braid','deepseek','gemini','grok','gpt']:
            x,y,side={'twintail':(-10,82,1),'braid':(-10,64,1),'deepseek':(-39,74,-1),'gemini':(-9,111,1),'grok':(-11,109,1),'gpt':(-13,89,1)}[a]
            self.curl([(x,y+14,4,9),(x-29*side,63,1,14),(x-26*side,36,0,13),
                       (x+4*side,19,3,11),(x+34*side,20,6,9),(x+59*side,38,12,2)])
        if a in ['twintail','grok']:
            self.tails(a=='grok')
            if a=='grok':self.trim(0,117,-66,79,59,58,'head','front',part='body')
        if a in ['braid','gemini','deepseek','gpt','qwen','kimi','glm','claude']:
            self.flowing(*{'braid':(275,535),'deepseek':(279,598),'gemini':(282,565),'gpt':(245,580),
                           'qwen':(270,616),'kimi':(266,598),'glm':(247,559),'claude':(287,626)}[a])
        if a=='braid':
            for i in range(13):
                u=i/12
                self.trim(162*cos(pi*u),219+72*sin(pi*u),35+163*sin(pi*u),33,23,31,'head','back')
            for i in range(6):
                self.trim(42+i*23,86+i*23,-102,22,25,28,segments=6)
            self.trim(178,237,-91,38,52,36,part='gem')
            self.trim(205,240,-74,14,26,19,part='gem',painted=False)
            self.trim(53,503,-68,38,39,26,'torso',part='gem')
        if a in ['braid','gemini','qwen']:
            for s in [-1,1]:
                end=(202 if a=='gemini' else 197)
                self.curl([(s*70,498,12,22),(s*136,562,18,33),(s*177,643,28,34),(s*end,675,28,6)],'hips','both',.25)
        if a in ['glm','deepseek']:
            for i in range(13):
                t=i/12*pi
                self.trim((self.r-6)*cos(t),242-(139 if a=='deepseek' else 167)*sin(t),-40,28,38,38,'head','front',part='band',painted=False)
            if a=='glm':
                self.trim(-3,178,-158,119,50,30,part='body')
                self.trim(145,226,-127,33,37,30,part='band')
        if a in ['gemini','glm']:
            for s in [-1,1]:
                self.lock([(s*131,178,2,56),(s*162,118,2,43),(s*194,64 if a=='gemini' else 20,3,3)],'head','both',.8)
                if a=='gemini':
                    self.trim(s*192,215,6,53,57,64,'head','both',part='tips')
                    self.trim(s*162,204,-116,34,39,24,part='metal')
                    self.lock([(s*171,207,-115,7),(s*165,280,-116,12),(s*166,345,-111,4)],'head')
            if a=='gemini':
                self.lock([(-13,514,56,31),(-13,514,161,37),(-43,561,233,47),(-71,607,258,60),(-98,635,254,68),(-127,645,231,54),
                           (-151,634,209,31),(-172,601,196,3)],'tail','back',1.08,12,part='tail',painted=False)
            else:
                self.lock([(0,528,52,28),(0,528,155,33),(-74,574,223,56),(-132,607,246,65),(-185,632,210,48),(-229,598,181,3)],'tail','back',1.12,12,part='tail',painted=False)
        if a=='deepseek':
            for s in [-1,1]:
                self.lock([(s*147,269,28,45),(s*212,328,35,39),(s*280,356,45,3)],'head','both')
            self.trim(204,259,-73,33,24,35,part='gem')
            self.curl([(-17,560,58,43),(-17,597,124,65),(75,628,191,50),(168,622,239,50),(238,579,267,38),(276,521,278,21)],'tail','both',1.12)
            for s in [-1,1]:
                self.curl([(270,528,267,14),(272+s*37,505,271+s*25,27),(276+s*90,468,270+s*59,1)],'tail','both',.66)
        if a=='claude':
            self.trim(162,188,-121,53,59,44,part='ribbon')
            self.trim(196,191,-102,29,32,35,part='metal',painted=False)
            self.lock([(184,203,-108,16),(204,256,-78,18),(217,293,-84,19),(220,339,-75,12)],
                      'head',part='body',painted=False)
            for j in range(11):
                t=2*pi*j/11
                self.lock([(155,188,-151,9),(155+cos(t)*37,188+sin(t)*37,-166,13),(155+cos(t)*60,188+sin(t)*60,-157,1)],'head')
            self.trim(-64,505,-54,30,38,29,'torso',part='ribbon')
        if a=='qwen':
            # Tilted oval cap with a continuous ivory band.
            self.loft([(45,47,64,-32,-118),(56,93,117,-32,-125),(122,98,121,-32,-128),
                       (143,98,121,-32,-128),(151,89,114,-32,-122)],'head',16,'plain',
                       part='brim',caps=('body','body'),tilt=-.70)
            self.trim(-170,144,-112,39,36,40,part='metal')
            self.loft([(402,12,6,-84,-162),(437,63,12,-81,-162),(462,86,15,-80,-162),(521,9,13,-66,-154)],'handR',12,'front',transform=lambda x,p,z:(x-24,p,z),part='ribbon')
        if a=='kimi':
            self.trim(164,181,-106,69,56,46,'head','front',part='body')
            self.trim(194,191,-83,42,52,44,part='body',painted=False)
            self.trim(231,203,-78,13,17,14,part='metal',painted=False)
            self.lock([(222,201,-78,6),(226,241,-76,4),(222,271,-67,7)],'head',part='metal',painted=False)
            self.lock([(102,98,-142,3),(99,146,-133,17),(127,170,-125,22),(160,160,-117,16),(172,118,-105,3)],'head',part='metal',painted=False)
        if a=='gpt':
            for s in [-1,1]:
                self.lock([(s*158,228,0,39),(s*184,173,1,39),(s*183,132,5,28),(s*207,70,19,2)],'head','both')
                self.lock([(s*127,356,-21,29),(s*183,357,-20,20),(s*221,341,-15,1)],'head')
                self.lock([(s*149,477,47,14),(s*196,449,59,46),(s*233,437,63,21),(s*263,483,66,1)],'back','both',.44)
            self.trim(153,249,-113,44,46,37,part='band')
            self.lock([(0,535,59,44),(0,535,158,69),(-80,616,225,54),(-178,650,222,38),(-236,626,167,25),(-267,552,111,2)],'tail','both',part='tail',painted=False)
    def mascot(self):
        frog=self.name=='naiwa'
        if frog:
            frog_rig.body(self)
        else:
            self.head()
            self.loft([(365,59,68),(400,93,94),(476,125,135),(522,130,123),(571,139,132),(620,125,119),(645,50,77)],'hips',20,'dual',part='fur',caps=('fur','fur'))
            self.loft([(435,21,24,-142),(450,64,60,-144),(465,92,89,-145),(480,83,77,-144),(547,61,60,-145),(555,43,41,-145)],'torso',20,'front',part='bowl',caps=('rice','bowl'))
        for s in [-1,1]:
            side=signed(s)
            if frog:
                self.trim(s*59,128,-94,28,31,30,'head',part='leaf',painted=False,segments=12)
                self.trim(s*63,128,-116,17,20,13,'head',part='lining',painted=False,segments=12)
                self.trim(s*61-4,122,-126,3.5,4,3,'head',part='band',painted=False,segments=6)
                frog_rig.eyelid(self,side,s)
                hug='hug'+side
                self.lock([(s*81,274,-65,31),(s*156,337,-98,39),(s*151,397,-139,29),(s*108,424,-161,25),(s*90,433,-181,20)],
                          ['torso',blend('torso',hug,.67),hug,hug,hug],part='fur',painted=False)
                for finger in (-1,0,1):
                    self.lock([(s*97,430+finger*9,-178,10),(s*80,434+finger*13,-191,9),
                               (s*62,432+finger*17,-199,6)],hug,part='paw',painted=False,n=6)
            else:
                self.lock([(s*59,419,-51,31),(s*100,466,-99,36),(s*101,488,-135,32),(s*77,497,-155,16)],'torso',part='fur',painted=False)
            self.loft([(533,47,59,0,s*72),(578,60,71,0,s*79),(613,58,64,0,s*84),(660,45,54,0,s*89),
                       (680,53,67,-14,s*88),(704,59,81,-22,s*88),(713,58,80,-22,s*88),(719,51,72,-22,s*88)],
                      lambda x,y,d:blend('leg'+side,'shin'+side,(708-y)/130),
                      16,'dual',part='fur',caps=('fur','sole'))
reset()
for i,key in enumerate(book):
    model=Doll(key)
    if key in ['dou','naiwa']:model.mascot()
    else:
        model.head()
        model.clothes()
        model.extra()
    model.finish(img=model.image,pos=(0,(i%4-1.5)*2.25,(1-i//4)*2.06))
    DATA[key]['eyes']=model.eyes
    DATA[key]['sheetWidth']=SHEET
    DATA[key]['anchors']=model.anchors
save('cast',True)
