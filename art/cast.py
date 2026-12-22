"""Trace the three elevations in sheet coordinates and bind them in Blender."""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent))
from studio import *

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
        self.image=bpy.data.images.load(str(DIR/'paint'/(self.name+'.png')))
        self.image.pack()
    def point(self,p,weight):
        x,y,d=p
        return self.vert((-d*self.unit,(self.floor-y)*self.unit,-x*self.unit),weight)
    def surface(self,pts,idx,view,shade=1,transform=None):
        def uv(p):
            x,y,d=p
            if transform:x,y,d=transform(x,y,d)
            w=self.front+x if view=='front' else self.back-x if view=='back' else self.side+d
            return w/2100,1-y/750
        self.face(idx,tint('ffffff',shade),[uv(pts[i]) for i in idx])
    def loft(self,rings,weight,n=16,mode='wrap',folds=0,transform=None):
        # Each section: height on paper, width, depth, rear offset, lateral offset.
        pts={};last=None
        for j,row in enumerate(rings):
            y,r,z,d,x=(*row,0,0)[:5]
            ring=[]
            for i in range(n):
                a=2*pi*i/n
                wave=folds*(j/(len(rings)-1))**2*(i%2)
                p=(x+sin(a)*r*(1-wave),y+wave*r*.32,d-cos(a)*z*(1-wave))
                w=weight(*p) if callable(weight) else weight
                key=self.point(p,w);pts[key]=p;ring.append(key)
            if last:
                for i in range(n):
                    k=(i+1)%n
                    a=2*pi*(i+.5)/n
                    c=cos(a)
                    face='front' if c>0 else 'back'
                    if mode=='wrap' and abs(c)<.47:face='side'
                    if mode in ('front','back','side'):face=mode
                    light=.92+.075*cos(a+.48)+.032*(-1)**i*(folds>0)
                    if mode=='wrap':light+=.07*(1-c)
                    self.surface(pts,[last[i],ring[i],ring[k],last[k]],face,light,transform)
            else:self.surface(pts,ring,'back' if mode=='wrap' else 'front',.97,transform)
            last=ring
        self.surface(pts,ring[::-1],'front' if mode!='back' else 'back',.68,transform)
    def lock(self,route,weight,view='front',depth=.82,n=8,transform=None):
        # Curved closed section along a guide. First two coordinates trace the silhouette.
        pts={};last=None
        for j,(x,y,d,r) in enumerate(route):
            p1=route[max(j-1,0)];p2=route[min(j+1,len(route)-1)]
            tx=p2[0]-p1[0];ty=p2[1]-p1[1]
            length=math.hypot(tx,ty) or 1
            ring=[]
            for i in range(n):
                a=2*pi*i/n
                p=(x+ty/length*r*sin(a),y-tx/length*r*sin(a),d-r*depth*cos(a))
                w=weight(*p) if callable(weight) else weight
                key=self.point(p,w);pts[key]=p;ring.append(key)
            if last:
                for i in range(n):
                    k=(i+1)%n;a=2*pi*(i+.5)/n
                    f=view if view!='both' else ('front' if cos(a)>0 else 'back')
                    self.surface(pts,[last[i],ring[i],ring[k],last[k]],f,.90+.085*cos(a+.6),transform)
            else:self.surface(pts,ring,view if view!='both' else 'front',1,transform)
            last=ring
        self.surface(pts,ring[::-1],view if view!='both' else 'front',.8,transform)
    def head(self):
        t=self.top;h=self.chin-t;r=self.r
        rows=[(0,.13,.2,4),(.05,.46,.49,6),(.16,.75,.76,2),(.32,.931,.94,0),
              (.51,.998,1,0),(.64,1,1,1),(.76,.97,.965,6),(.86,.915,.91,8),(.93,.78,.82,11),(.976,.57,.66,18),(1,.265,.35,25)]
        self.loft([(t+h*y,r*w,r*d*.972,z) for y,w,d,z in rows],'head',32 if self.name=='dou' else 24,transform=lambda x,p,d:(x,p,d*.8+22))
        if self.name=='dou':return
        # Individual bangs stand proud of the skull, following the bangs on the face UV.
        for s in [-1,1]:
            self.lock([(s*r*.40,t+.14*h,-.55*r,14),(s*r*.63,t+.30*h,-.64*r,r*.157),
                       (s*r*.79,t+.5*h,-.60*r,r*.18),(s*r*.84,t+.70*h,-.53*r,r*.146),
                       (s*r*.76,t+.86*h,-.58*r,r*.11),(s*r*.61,t+.94*h,-.58*r,1.4)],'head',depth=.84)
        self.lock([(-20,t+.12*h,-.54*r,25),(-16,t+.30*h,-.865*r,45),
                   (-14,t+.51*h,-.95*r,43),(0,t+.68*h,-.91*r,29),(11,t+.755*h,-.894*r,2)],'head',depth=.49)
    def clothes(self):
        y=self.chin;h=self.hem-y;w=self.width
        self.loft([(y-27,57,60),(y+12,86,79),(y+h*.23,78,76),(y+h*.46,62,60),
                   (y+h*.50,74,70),(y+h*.67,95,89)],lambda x,p,z:blend('torso','hips',(self.hem-p-35)/64),16,'dual')
        def skirt(x,p,z):
            return blend('hips','leg'+signed(x),1-.21*max(0,(p-y)/h))
        # Two independent tiers: ruffled petticoat, flaring overskirt.
        self.loft([(y+.52*h,61,56),(self.hem-40,w*.87,w*.79),
                   (self.hem-13,w*.99,w*.91),(self.hem,w,w*.92),
                   (self.hem+1,w*.82,w*.75)],skirt,32,'dual',.09)
        self.loft([(y+h*.392,68,67),(y+h*.47,77,75),(y+h*.7,w*.81,w*.76),
                   (self.hem-34,w*1.02,w*.94),(self.hem-26,w,w*.91)],skirt,24,'dual',.07)
        for s in [-1,1]:
            side=signed(s)
            sx=s*self.stance
            bottom=self.floor
            boot=self.name in ['gemini','braid','glm','grok']
            a=bottom-(128 if boot else 83)
            self.loft([(min(a-39,self.hem-55),32,32,0,sx),(a,32,32,0,sx),(a+12,34,34,0,sx),
                       (bottom-40,29,31,0,sx),(bottom-33,33,42,-8,sx),
                       (bottom-23,36,58,-16,sx),(bottom-9,37,56,-16,sx),(bottom,34,53,-16,sx)],
                      lambda x,p,z:blend('leg'+side,'shin'+side,(bottom-p-63)/38) if p<bottom-42 else 'foot'+side,10,'dual',
                      transform=lambda x,p,z:(x,max(a,p),z))
            # Place hands, wrist and cuff joints at their own traced heights.
            hx,hy={'twintail':(133,521),'braid':(130,525),'deepseek':(85,514),'gemini':(139,522),
                    'claude':(165,497),'grok':(129,541),'gpt':(123,549),'qwen':(164,531),'kimi':(133,531),'glm':(132,544)}[self.name]
            def arm(x,p,z):
                if p>hy-30:return blend('fore'+side,'hand'+side,(hy+2-p)/33)
                return blend('arm'+side,'fore'+side,(hy-p-30)/52)
            depth=-97 if self.name=='deepseek' else -28
            self.lock([(s*66,y+18,-5,24),(s*84,y+33,-10,35),
                       (s*int((hx+88)/2),hy-49,depth,37),(s*(hx-10),hy-25,depth-16,32),
                       (s*(hx-6),hy-17,depth-21,25),(s*hx,hy,depth-26,25),(s*hx,hy+20,depth-24,13)],arm,'front',.96)
    def flowing(self,wide,low):
        r=self.r;h=self.chin
        def spring(x,y,z):return blend('head','scarf',1-min(.55,max(0,y-350)/470))
        self.loft([(h-191,r*.74,88,66),(h-77,r*.93,89,103),(h-8,r*1.04,84,122),
                   (h+54,wide*.81,83,147),(low-45,wide*.84,84,157),(low-16,wide*.7,66,163),(low,wide*.46,40,155)],
                  spring,20,'back',.095)
        # Behind the volume, separated curls stop it reading like one solid helmet.
        for s in [-1,1]:
            for j in [0,1]:
                dx=wide*(.26+j*.37)
                self.lock([(s*dx*.67,h-122,126,28),(s*dx*.88,h-37,156,44),
                           (s*dx,h+34,193,48),(s*(dx+18),low-60,203,49),
                           (s*(dx+8),low-14,199,31),(s*(dx-18),low+5-j*19,192,2)],spring,'back',.73)
            end=wide-68
            self.lock([(s*(r-34),h-180,24,37),(s*(r-13),h-100,28,47),
                       (s*(r-2),h-22,48,55),(s*(wide-53),h+41,66,60),
                       (s*(wide-52),low-80,85,56),(s*end,low-28,98,41),
                       (s*(end-42),low-6,105,18),(s*(end-60),low-20,103,2)],spring,'both',1.35)
    def curl(self,route,weight='tip',view='front',depth=.88):
        self.lock(route,weight,view,depth)
    def trim(self,x,y,z,w,h,d,weight='head',view='front'):
        self.loft([(y+h*v,w*a,d*a,z,x) for v,a in [(-1,.13),(-.6,.75),(0,1),(.6,.85),(1,.13)]],weight,10,view)
    def tails(self,blond=False):
        for s in [-1,1]:
            arm='ear'+signed(s)
            def lag(x,y,z):return blend('head',arm,1-max(0,min(.52,(y-212)/690)))
            self.lock([(s*140,155,6,37),(s*191,184,22,74),(s*209,258,51,68),(s*206,341,82,67),
                       (s*240,423,99,60),(s*249,477,97,56),(s*208,525,91,43),(s*223,581,78,37),
                       (s*253,597,69,24),(s*291,567,52,5)],lag,'both',1.27)
            self.lock([(s*228,450,100,36),(s*215,534,111,34),(s*221,589,117,32),
                       (s*247,618,110,19),(s*265,606,100,1)],lag,'both')
            for k in [-1,1]:
                self.lock([(s*152,166,-82,15),(s*(164+k*28),166+k*42,-75,32),(s*(164+k*39),163+k*78,-61,11)],'head','both')
            self.trim(s*155,163,-103,23,29,22)
            if blond:
                self.lock([(s*117,365,0,33),(s*192,357,6,21),(s*216,347,14,1)],'head')
                self.lock([(s*203,221,7,22),(s*253,259,5,36),(s*299,292,7,21),(s*307,312,7,3)],'head','both',.35)
                self.lock([(s*221,273,0,21),(s*241,314,0,1)],'head','both',.35)
    def extra(self):
        a=self.name
        if a in ['twintail','braid','deepseek','gemini','grok','gpt']:
            x,y,side={'twintail':(-10,82,1),'braid':(-10,64,1),'deepseek':(-39,74,-1),'gemini':(-9,111,1),'grok':(-11,109,1),'gpt':(-13,89,1)}[a]
            self.curl([(x,y+14,4,9),(x-29*side,63,1,14),(x-26*side,36,0,13),
                       (x+4*side,19,3,11),(x+34*side,20,6,9),(x+59*side,38,12,2)])
        if a in ['twintail','grok']:
            self.tails(a=='grok')
            if a=='grok':self.trim(0,117,-66,79,59,58,'hat','both')
        if a in ['braid','gemini','deepseek','gpt','qwen','kimi','glm','claude']:
            self.flowing(*{'braid':(275,535),'deepseek':(279,598),'gemini':(282,565),'gpt':(245,580),
                           'qwen':(270,616),'kimi':(266,598),'glm':(247,559),'claude':(287,626)}[a])
        if a=='braid':
            for i in range(13):
                u=i/12
                self.trim(162*cos(pi*u),219+72*sin(pi*u),35+163*sin(pi*u),33,23,31,'head','back')
            for i in range(6):
                self.trim(41+i*23,86+i*23,-102,22,25,28)
            self.trim(160,236,-93,37,52,30)
            self.trim(59,503,-89,38,39,18,'torso')
        if a in ['braid','gemini','qwen']:
            for s in [-1,1]:
                end=(202 if a=='gemini' else 197)
                self.curl([(s*70,498,12,22),(s*136,562,18,33),(s*177,643,28,34),(s*end,675,28,6)],'hips','both',.25)
        if a in ['glm','deepseek']:
            for i in range(13):
                t=i/12*pi
                self.trim((self.r-6)*cos(t),242-(139 if a=='deepseek' else 167)*sin(t),-40,28,38,38,'head','both')
            if a=='glm':
                self.trim(-3,178,-158,119,50,30)
                self.trim(146,226,-141,33,37,18)
        if a in ['gemini','glm']:
            for s in [-1,1]:
                self.lock([(s*131,178,2,56),(s*162,118,2,43),(s*194,64 if a=='gemini' else 20,3,3)],'head','both',.8)
                if a=='gemini':
                    self.trim(s*192,215,6,53,57,64,'head','both')
                    self.trim(s*162,204,-116,34,39,24)
                    self.lock([(s*171,207,-115,7),(s*165,280,-116,12),(s*166,345,-111,4)],'head')
            if a=='gemini':
                self.lock([(-13,514,161,37),(-54,582,247,60),(-99,650,255,74),(-146,685,224,37),(-172,649,185,1)],'tail','back',1.16)
            else:
                self.lock([(0,528,155,33),(-74,574,223,56),(-132,621,246,70),(-195,655,201,53),(-230,614,181,3)],'tail','back',1.22)
        if a=='deepseek':
            for s in [-1,1]:
                self.lock([(s*147,269,28,45),(s*212,328,35,39),(s*280,356,45,3)],'head','both')
            self.trim(204,259,-73,33,24,35)
            self.curl([(-17,597,124,65),(75,628,191,50),(168,622,239,50),(238,579,267,38),(276,521,278,21)],'tail','both',1.12)
            for s in [-1,1]:
                self.curl([(270,528,267,14),(272+s*37,505,271+s*25,27),(276+s*90,468,270+s*59,1)],'tail','both',.66)
        if a=='claude':
            self.trim(155,188,-138,53,59,30)
            for j in range(11):
                t=2*pi*j/11
                self.lock([(155,188,-151,9),(155+cos(t)*37,188+sin(t)*37,-166,13),(155+cos(t)*60,188+sin(t)*60,-157,1)],'head')
            self.trim(-126,506,-119,41,42,14,'torso')
        if a=='qwen':
            self.curl([(-185,178,-33,46),(-148,128,-30,48),(-84,77,-29,49),(-36,47,-25,21)],'hat','both',2.7)
            self.trim(-177,144,-128,39,36,28)
            self.loft([(402,12,6,-84,-162),(437,63,12,-81,-162),(462,86,15,-80,-162),(521,9,13,-66,-154)],'handR',12,'front',transform=lambda x,p,z:(x-24,p,z))
        if a=='kimi':
            self.trim(164,181,-106,69,56,46,'head','both')
            self.curl([(102,98,-142,3),(99,146,-133,17),(127,170,-125,22),(160,160,-117,16),(172,118,-105,3)],'head')
        if a=='gpt':
            for s in [-1,1]:
                self.lock([(s*158,228,0,39),(s*184,173,1,39),(s*183,132,5,28),(s*207,70,19,2)],'head','both')
                self.lock([(s*127,356,-21,29),(s*183,357,-20,20),(s*221,341,-15,1)],'head')
                self.lock([(s*149,477,47,14),(s*196,449,59,46),(s*233,437,63,21),(s*263,483,66,1)],'back','both',.44)
            self.trim(153,249,-121,44,46,30)
            self.lock([(0,535,158,69),(-80,616,225,54),(-178,650,222,38),(-236,626,167,25),(-267,552,111,2)],'tail','both')
    def mascot(self):
        frog=self.name=='naiwa'
        if frog:
            self.loft([(68,16,22),(80,47,52),(110,81,87),(160,100,122,-11),(197,93,102),
                       (249,98,110),(296,131,142),(352,159,183,-10),(417,169,192,-17),
                       (508,180,172),(554,143,159),(602,93,85),(620,26,55)],
                      lambda x,p,d:blend('head','torso',(302-p)/106) if p<304 else blend('torso','hips',(556-p)/160),20)
        else:
            self.head()
            self.loft([(365,59,68),(400,93,94),(476,125,135),(522,130,123),(571,139,132),(620,125,119),(645,50,77)],'hips',16,'dual')
            self.loft([(435,21,24,-142),(450,64,60,-144),(465,92,89,-145),(480,83,77,-144),(547,61,60,-145),(555,43,41,-145)],'torso',16,'front')
        for s in [-1,1]:
            side=signed(s)
            if frog:
                self.trim(s*59,128,-94,24,29,26)
                self.lock([(s*99,256,-88,31),(s*173,359,-113,39),(s*155,406,-142,31),(s*94,430,-151,31),(s*75,437,-164,14)],'torso')
            else:
                self.lock([(s*59,419,-51,31),(s*102,469,-99,36),(s*109,493,-135,35),(s*77,497,-155,14)],'torso')
            self.loft([(548,54,70,0,s*76),(604,64,71,0,s*84),(667,45,53,0,s*89),
                       (680,53,67,-14,s*88),(709,58,79,-22,s*88),(719,51,72,-22,s*88)],
                      lambda x,y,d:blend('leg'+side,'shin'+side,(697-y)/64),12,'dual')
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
save('cast',True)
