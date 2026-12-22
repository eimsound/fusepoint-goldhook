"""Market inventory and joint-separated moving parts. Y up, forward along X."""
from math import pi,cos,sin
from studio import tint
G='ffd364'
R='df2c29'
C='fff2d4'
D='432533'
TEAL='207080'

def build(Piece):
    def roundel(b,x,y,z,r,h,c,w=1,d=1,n=8):
        b.turned(x,y,z,[(-h,.37*r),(-.6*h,.84*r),(.07*h,r),(.65*h,.82*r),(h,.35*r)],c,n,(w,d))
    def section(b,rows,c,n=8,axis='x'):
        # Closed tapered cross sections through a curved centre line.
        before=None
        for x,y,z,w,h in rows:
            now=[]
            for i in range(n):
                a=2*pi*i/n
                now.append((x,y+h*cos(a),z+w*sin(a)) if axis=='x' else (x+w*sin(a),y+h*cos(a),z))
            if before:
                for i in range(n):
                    j=(i+1)%n
                    b.panel((before[i],before[j],now[j],now[i]),c[i] if type(c)==list else c,0,.91+.095*cos((i+.5)*2*pi/n))
            else:b.face([b.vert(p) for p in now[::-1]],c[0] if type(c)==list else c)
            before=now
        b.face([b.vert(p) for p in now],c[0] if type(c)==list else c)
    for name,m,top,fin in [('fish',1,'da3822','fa8236'),('gold',1.4,'ff9c07','ffd643')]:
        b=Piece(name)
        def finface(points,z=0):
            b.panel([(x*m,y*m,z*m) for x,y in points],fin)
        section(b,[(x*m,y*m,0,w*m,h*m) for x,y,w,h in
          [(-.22,.17,.025,.043),(-.13,.15,.072,.094),(.015,.158,.115,.15),(.143,.147,.111,.103),(.24,.135,.05,.045)]],
          [top,fin,'ffcd8d','ffe5a9','ffe5a9','ffcd8d',fin,top])
        for s in [-1,1]:
            finface([(-.19,.16),(-.32,.16+.14*s),(-.28,.16),(-.21,.14)])
            finface([(.091,.15),(-.056,.042),(-.028,.15)],s*.121)
            roundel(b,.148*m,.178*m,s*.107*m,.034*m,.034*m,C)
            roundel(b,.155*m,.178*m,s*.128*m,.019*m,.024*m,'191127')
        finface([(-.13,.23),(-.11,.35),(.05,.284)])
        b.finish()
    b=Piece('bun')
    b.turned(0,0,0,[(0,.25),(.02,.26,'91421c'),(.095,.27,'d59a4d'),(.128,.278,'915830'),(.13,.235,G)],'b66b37',12)
    for i in range(4):
        x=.132*cos(2.094*i) if i<3 else 0
        z=.132*sin(2.094*i) if i<3 else 0
        b.turned(x,.1 if i<3 else .223,z,[(0,.092),(.048,.134),(.104,.118),(.143,.062),(.156,.019,R)],'fff6df',8)
    b.finish()
    b=Piece('orange')
    for i,c in enumerate(['ff8e17','ff7019','ef5a19','ffad20']):
        roundel(b,.14*cos(2.094*i) if i<3 else 0,.124 if i<3 else .309,.14*sin(2.094*i) if i<3 else 0,.144,.117,c)
    for s in [-1,1]:
        b.panel([(0,.4,0),(.074*s,.5,.043),(.168*s,.51,.004),(.071*s,.42,-.055)],'468438' if s>0 else '78b340')
    b.finish()
    b=Piece('duck')
    section(b,[(-.28,.18,0,.04,.03),(-.2,.175,0,.155,.12),(-.03,.18,0,.186,.17),(.135,.19,0,.143,.13),(.207,.225,0,.035,.055)],
      ['e58a35','c85e23','a23a1b','84271b','84271b','a23a1b','c85e23','e58a35'])
    section(b,[(.105,.16,0,.094,.084),(.225,.205,0,.063,.083),(.19,.334,0,.054,.069),(.261,.404,0,.085,.075),(.32,.39,0,.044,.038)],'be481c')
    section(b,[(.31,.39,0,.05,.031),(.417,.364,0,.033,.011)],G)
    for s in [-1,1]:
        section(b,[(-.356,.167,s*.15,.028,.029),(-.143,.145,s*.16,.02,.015)],C,6)
        roundel(b,-.149,.146,s*.159,.078,.081,'ac3919',1.58)
    b.finish()
    b=Piece('sausage')
    for i in range(5):
        x=(i-2)*.099
        b.turned(x,.03,.08*(i%2)-.04,[(0,.019),(.044,.061),(.251-.045*(i%2),.056),(.293,.032),(.308,.024,G)],['aa3122','81201a','cd4028'][i%3],7)
    section(b,[(-.23,.084,.084,.031,.018),(-.115,.067,.094,.055,.056),(.154,.071,.099,.054,.055),(.22,.095,.095,.016,.02)],'bb3d25')
    b.beam(0,.32,0,.44,.038,.032,G)
    b.finish()
    b=Piece('wine')
    b.turned(0,0,0,[(0,.111),(.03,.142),(.089,.153),(.103,.157,G),(.23,.158,R),(.244,.155,G),(.293,.14),(.357,.058),(.422,.055),(.448,.076,G),(.505,.075,R)],'fff7e4',10)
    for s in [-1,1]:b.panel([(0,.109,.162*s),(.048,.16,.162*s),(0,.22,.162*s),(-.048,.16,.162*s)],G)
    b.finish()
    b=Piece('cabbage')
    b.turned(0,0,0,[(0,.105),(.11,.148),(.36,.165,'c1e66a'),(.436,.063,'83bc36')],'fffbdd',8)
    for i in range(8):
        a=i*pi/4
        def leaf(h,r,v):return (r*cos(a)-v*sin(a),h,r*sin(a)+v*cos(a))
        p=leaf(.171,.175,0)
        for sign in [1,-1]:
            q=leaf(.276,.167,.092*sign)
            b.panel([leaf(.032,.096,0),leaf(.131,.137,.079*sign),q,p],'f5ffd5')
            b.panel([p,q,leaf(.398,.185,.068*sign),leaf(.405+.034*(i%2),.219,0)],['4f9b3b','88c344'][i%2])
    b.turned(0,.138,0,[(0,.173),(.034,.175)],R)
    b.finish()
    b=Piece('gift')
    for y,w,h,c in [(.106,.457,.21,'bb2322'),(.267,.41,.133,'fd5335')]:
        b.beam(0,y,0,w,h,w*.83,c)
        b.beam(0,y,0,w+.01,h+.005,.06,G)
        b.beam(0,y,0,.06,h+.009,w*.83+.015,G)
    for s in [-1,1]:
        section(b,[(0,.357,0,.03,.029),(.085*s,.397,0,.063,.055),(.135*s,.395,0,.035,.04)],G,6)
    b.finish()
    b=Piece('envelope')
    for j in [-1,0,1]:
        for s in [-1,1]:
            def q(x,y,z):return (x+j*.08+(y-.2)*j*.43,y+.045-abs(j)*.02,j*.07+s*z)
            b.panel([q(-.119,0,.024),q(.119,0,.024),q(.119,.37,.024),q(-.119,.37,.024)],R if j==0 else 'b8101e')
            b.panel([q(-.119,.364,.026),q(0,.189,.032),q(.119,.364,.026)],'ff4f2a')
            b.panel([q(-.055,.21,.035),q(0,.163,.035),q(.055,.21,.035),q(0,.26,.035)],G)
            b.panel([q(.119*s,0,-.024),q(.119*s,0,.024),q(.119*s,.37,.024),q(.119*s,.37,-.024)],'ac1915')
        b.panel([q(-.119,.37,-.024),q(.119,.37,-.024),q(.119,.37,.024),q(-.119,.37,.024)],'fc8f47')
    b.finish()

    def trotter(b,x,y,z):
        b.turned(x,y,z,[(-.26,.052),(-.208,.071,'5a3440'),(-.092,.078,'ef9e94'),(0,.084)],'ffada7',7)
    b=Piece('trotter');trotter(b,0,0,0);b.finish()
    for name in ['pig','piglet']:
        b=Piece(name)
        section(b,[(-.48,.46,0,.035,.04),(-.38,.446,0,.25,.231),(-.15,.419,0,.335,.313),(.12,.425,0,.34,.33),(.29,.47,0,.228,.229)],'fa9c96',12)
        section(b,[(.225,.469,0,.226,.207),(.29,.48,0,.242,.24)],R,10)
        roundel(b,.421,.503,0,.248,.238,'ffb7a8',1,1,10)
        section(b,[(.583,.46,0,.116,.098),(.69,.456,0,.129,.094)],'ef7a78',10)
        for s in [-1,1]:
            roundel(b,.687,.458,s*.045,.022,.031,'802738')
            roundel(b,.603,.573,s*.145,.038,.041,'281428')
            roundel(b,.631,.588,s*.151,.012,.012,C)
            b.panel([(.286,.667,s*.139),(.414,.824,s*.259),(.525,.68,s*.094)],'d86c74')
            if name=='pig':
                for x in [-.25,.226]:trotter(b,x,.259,s*.14)
        roundel(b,.342,.241,0,.06,.062,G)
        section(b,[(-.416,.479,0,.026,.026),(-.526,.548,0,.019,.021),(-.466,.614,0,.018,.023),(-.43,.553,0,.014,.014)],'ee7f7a',6)
        b.finish()
    b=Piece('table')
    b.beam(0,.818,0,2.72,.068,1.32,'ffffff')
    for s in [-1,1]:
        for w,z,n,side in [(2.72,.66,18,False),(1.32,1.36,10,True)]:
            def pt(i,h):
                u=(i/n-.5)*w
                v=s*(z+(i%2)*.045*(1-h/.829))
                return (v,h,u) if side else (u,h,v)
            for i in range(n):
                for top,low,c in [(.83,.281,'f8f8ff'),(.281,.18,'ffdb8a')]:
                    b.panel([pt(i,top),pt(i+1,top),pt(i+1,low),pt(i,low)],c,0,.88+.12*(i%2))
        b.turned(s*1.62,0,-.62,[(0,.04),(2.86,.036),(2.91,.053,G)],'aa7051',6)
        b.beam(s*1.41,2.2,-.62,.4,1.15,.043,'ffffff')
        b.beam(s*1.41,1.63,-.62,.42,.06,.05,G)
    b.finish()
    # The driver's pivot is at the seat. Granny's arms pivot at the shoulders.
    for maiden in [True,False]:
        b=Piece('granny' if maiden else 'driver')
        coat='903a71' if maiden else '31889d'
        skin='ffcdaf'
        b.turned(0,0,0,[(0,.273),(.083,.327,D),(.102,.379,G),(.28,.356),(.63,.303),(.77,.372),(.847,.291,G),(.895,.179,R)],coat,10)
        for i in range(3):roundel(b,.348,.373+i*.138,0,.03,.027,G,n=6)
        y=1.21 if maiden else 1.004
        roundel(b,.026,y,0,.393,.395,skin,1,1.12,12)
        hair='a69aab' if maiden else '422637'
        b.turned(-.08,y,0,[(-.274,.241),(-.123,.382),(.12,.422),(.282,.357),(.413,.181)],hair,12,(.87,1.11))
        roundel(b,.036,y+.247,0,.362,.19,hair,1.07,1.05,12)
        if maiden:
            roundel(b,-.229,y+.379,0,.159,.163,'938aa1')
            b.beam(-.204,y+.343,0,.054,.057,.51,G)
        else:
            b.turned(0,y+.18,0,[(0,.45),(.055,.425,G),(.13,.402),(.241,.31)],R,10)
            b.beam(.369,y+.211,0,.266,.054,.502,R)
        for s in [-1,1]:
            roundel(b,.382,y+.023,.148*s,.054,.077,D,.7,.95)
            roundel(b,.409,y+.059,.138*s,.018,.019,'ffffff',n=6)
            roundel(b,.347,y-.066,.211*s,.057,.033,'fa907f',.51,1.19)
            roundel(b,.29,y+.229,.239*s,.141,.123,hair)
            if not maiden:section(b,[(.048,.618,.3*s,.13,.132),(.32,.489,.337*s,.116,.104),(.518,.58,.318*s,.072,.078)],coat)
        roundel(b,.398,y-.089,0,.045,.021,'ad3c40',.55,1.13)
        b.finish()
    b=Piece('grannyArm')
    b.turned(0,0,0,[(-.488,.106),(-.41,.133,G),(-.391,.146),(-.215,.14),(-.027,.159),(.082,.088)],'903a71',8)
    roundel(b,0,-.512,0,.111,.128,'ffcdaf')
    section(b,[(-.12,-.55,0,.032,.032),(.57,-.52,0,.035,.035)],'874431')
    roundel(b,.62,-.52,0,.125,.088,'bc6936',1.24,.98,7)
    b.finish()
    b=Piece('trike')
    b.beam(0,.55,0,4.57,.39,2.85,'941926')
    b.beam(0,.8,0,4.6,.16,2.9,'ce5838')
    for i in range(9):b.beam(i*.493-1.975,.878,0,.464,.02,2.87,'ac5d3c' if i%2 else 'bd7147')
    b.beam(2.99,.611,0,1.73,.33,1.24,R)
    b.beam(2.727,.871,0,.809,.33,.998,D)
    b.beam(3.71,1.009,0,.577,.647,1.24,'d42728')
    b.beam(3.752,1.36,0,.648,.085,1.422,G)
    b.beam(4.012,1.021,0,.09,.343,.927,C)
    for s in [-1,1]:
        b.beam(0,.627,s*1.449,4.58,.445,.067,R)
        b.beam(0,.831,s*1.462,4.61,.071,.061,G)
        for x in [-2.149,2.15]:
            b.turned(x,.75,s*1.34,[(0,.061),(1.537,.051),(1.64,.077,G)],'ae2d23',6)
        for x in [2.283,3.97]:
            b.beam(x,1.702,s*.656,.068,1.855,.056,'98201f')
        section(b,[(3.643,1.201,s*.387,.069,.071),(4.143,.475,s*.184,.06,.07)],'703038')
        b.beam(2.421,1.922,s*.684,.19,.334,.039,'f54c2a')
    b.beam(3.087,2.613,0,2.373,.153,1.66,R)
    b.beam(3.087,2.696,0,2.387,.04,1.698,G)
    b.beam(3.087,2.742,0,2.154,.08,1.461,'cce2ff')
    b.beam(3.34,1.55,0,.07,.08,.929,D)
    b.finish()
    b=Piece('wheel')
    section(b,[(0,0,z,r,r) for z,r in [(-.143,.386),(-.101,.464),(.101,.464),(.143,.386)]],'232039',14,'z')
    section(b,[(0,0,-.157,.292,.292),(0,0,.157,.292,.292)],'a2a9bc',12,'z')
    section(b,[(0,0,-.173,.144,.144),(0,0,.173,.144,.144)],R,10,'z')
    b.finish()

    # The harbour uses the box extents from the collision map. Coloured lintels
    # pick out doors, hot windows, louvres and the lunar-new-year ribbon.
    for name,clad in [('office','963c42'),('pump','286379'),('works','d5842b')]:
        b=Piece(name)
        b.beam(0,.5,0,1,1,1,clad,8)
        b.beam(0,.084,0,1.012,.168,1.012,'50495a')
        for h,c in [(.16,'747991'),(.568,'501921'),(.937,R),(.964,G),(.99,'272949')]:
            b.beam(0,h,0,1.029,.023,1.026,c)
        for s in [-1,1]:
            for k in [-1,1]:
                b.beam(s*.48,.51,k*.48,.052,.977,.062,'502d3e')
            for flip in [False,True]:
                def wall(x,y,w,h,d,c):
                    if flip:b.beam(.505*s,y,x,d,h,w,c)
                    else:b.beam(x,y,.505*s,w,h,d,c)
                for i in range(4):
                    m=i*.22-.33
                    wall(m,.765,.183,.22,.012,'24253a')
                    for j in [-1,1]:
                        window='ffd687' if (i+j)%3 or name=='office' else 'ffa34b'
                        wall(m+.04*j,.77,.072,.17,.021,window)
                wall(0,.274,.474,.535,.017,'2c3041')
                for k in range(9):wall(0,.049+k*.053,.401,.041,.023,'697184' if k%2 else '565b72')
                for j in [-1,1]:
                    wall(j*.242,.281,.037,.528,.029,R)
                    wall(j*.352,.342,.125,.113,.021,G)
                    for k in range(5):wall(j*.351,.131+k*.031,.138,.017,.021,'442f40')
                wall(0,.531,.548,.066,.041,R)
                wall(0,.531,.229,.028,.047,G)
        b.finish()
    b=Piece('carbine')
    b.beam(.174,.041,0,.496,.133,.122,'373149')
    b.beam(.059,.062,0,.237,.106,.134,'a1282e')
    b.beam(-.149,.036,0,.239,.094,.088,'483445')
    b.beam(-.253,.046,0,.047,.157,.119,'252335')
    b.beam(.056,-.063,0,.061,.156,.068,D)
    b.beam(.17,-.067,0,.109,.139,.096,'393956')
    for i in range(4):b.beam(.244+.041*i,.057,0,.022,.089,.128,'ffe290')
    section(b,[(.371,.067,0,.041,.041),(.618,.067,0,.041,.041)],'322840')
    section(b,[(.573,.067,0,.061,.061),(.629,.067,0,.061,.061)],G)
    b.beam(.134,.143,0,.105,.064,.104,D)
    b.finish()

    # Gold Hook cart. +Z faces the player. All pulley pivots follow the rail rig.
    b=Piece('minecart')
    section(b,[(0,.51,-.68,.684,.29),(0,.51,.68,.684,.29)],'283957',8,'z')
    b.beam(0,.317,0,1.29,.14,1.22,'392f44')
    b.beam(0,.551,.571,1.331,.426,.22,'f5f1f6')
    for s in [-1,1]:
        b.beam(s*.578,.56,.696,.08,.434,.041,'514457')
        b.beam(0,.79,s*.675,1.469,.083,.086,'fff0c6')
        b.beam(s*.697,.79,0,.072,.086,1.337,'fff0c6')
        b.beam(.452+s*.105,.943,.585,.069,.395,.087,D)
        b.beam(s*.353,.517,.698,.07,.089,.043,G)
    b.beam(-.005,.571,.703,.349,.309,.039,'ffffff',4)
    b.beam(-.67,1.105,.12,.048,.696,.048,'91432e')
    b.beam(-.59,1.46,.12,.263,.044,.044,'ffc260')
    b.finish()
    b=Piece('rollers')
    for z in [-.465,.465]:
        section(b,[(0,0,z-.051,.172,.172),(0,0,z+.051,.172,.172)],D,12,'z')
        section(b,[(0,0,z-.065,.093,.093),(0,0,z+.065,.093,.093)],G,8,'z')
    b.finish()
    b=Piece('windlass')
    for i in range(12):
        a=2*pi*i/12
        def rim(t,r,z):return (r*sin(t),r*cos(t),z)
        l=a+pi/6
        for z in [-.038,.038]:
            b.panel([rim(a,.23,z),rim(a,.29,z),rim(l,.29,z),rim(l,.23,z)],G if i%2 else 'ff8b3c')
        b.panel([rim(a,.29,-.038),rim(a,.29,.038),rim(l,.29,.038),rim(l,.29,-.038)],D)
        if i%2==0:
            b.panel([rim(a-.413,.041,0),rim(a-.074,.261,0),rim(a+.074,.261,0),rim(a+.413,.041,0)],'ffe0a6')
    section(b,[(0,0,-.072,.094,.094),(0,0,.082,.091,.091)],D,8,'z')
    section(b,[(0,.257,0,.047,.047),(0,.257,.175,.041,.041)],R,7,'z')
    b.finish()
    b=Piece('towbar')
    b.beam(0,.176,.49,.145,.106,1,'5c5b73')
    b.beam(-.08,.088,.98,.049,.236,.04,G)
    b.finish()
    b=Piece('orebasket')
    b.turned(0,0,0,[(0,.19),(.138,.277),(.276,.294),(.323,.311,G)],'b3502d',8)
    for i in range(5):
        roundel(b,cos(i*2.4)*.135,.341+i*.028,sin(i*2.4)*.14,.13,.132,[G,'f13442','5bcbbd'][i%3],n=5)
    b.finish()
