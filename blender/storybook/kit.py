from hull import *
from cars import boxr,ell,disc_cyl,orient
A=json.load(open(W+'build/atlas.json'))
SW={'navy':0,'white':1,'blue':2,'yellow':3,'steel':4,'red':5,'wood':6,'green':7,'slate':8,'glow':9,'bamboo':10,'stone':11}
SWN={'navy':0,'glow':1,'pink':2,'cyan':3,'green':4,'slate':5,'orange':6,'dark':7}
class K:
    def __init__(s,atlas='kit'): s.a=atlas; s.w,s.h=A[atlas]['w'],A[atlas]['h']; s.R=A[atlas]['r']; s.M=Mesh(); s.sw=SW if atlas=='kit' else SWN
    def uv(s,rect,fx,fy,e=2.5):
        x,y,w,h=s.R[rect]; return np.stack([(x+e+np.asarray(fx)*(w-2*e))/s.w,(y+e+np.asarray(fy)*(h-2*e))/s.h],-1)
    def solid(s,P,c): 
        x,y,w,h=s.R['swatch']; i=s.sw[c]; u=np.array([(x+i*30+15)/s.w,(y+15)/s.h]); s.M.add(P,np.broadcast_to(u,P.shape[:2]+(2,)),'m')
    def quad(s,p00,p10,p11,p01,rect,r=(0,0,1,1),n=(3,3)):
        """p00 top-left, p10 top-right, p11 bottom-right, p01 bottom-left as seen from the front; r = part of the rect"""
        p=[np.array(q,float) for q in (p00,p10,p11,p01)]; u,v=np.meshgrid(np.linspace(0,1,n[0]+1),np.linspace(0,1,n[1]+1)); u,v=u[...,None],v[...,None]
        G=(p[0]*(1-u)+p[1]*u)*(1-v)+(p[3]*(1-u)+p[2]*u)*v; U=s.uv(rect,r[0]+(r[2]-r[0])*u[...,0],r[1]+(r[3]-r[1])*v[...,0]);
        f=lambda Q:np.concatenate([np.stack([Q[:-1,:-1],Q[1:,:-1],Q[1:,1:]],2).reshape(-1,3,Q.shape[2]),np.stack([Q[:-1,:-1],Q[1:,1:],Q[:-1,1:]],2).reshape(-1,3,Q.shape[2])])
        s.M.add(f(G),f(U),'m')
    def tri(s,a,b,c,rect,uv): s.M.add(np.array([[a,b,c]],float),s.uv(rect,*np.array(uv,float).T)[None],'m')
    def tex(s,P,rect,sc=1.0):
        """box projection of a material tile on arbitrary geometry"""
        fn=np.abs(np.cross(P[:,1]-P[:,0],P[:,2]-P[:,0])); k=fn.argmax(1); c=P.reshape(-1,3); lo=c.min(0); U=np.zeros(P.shape[:2]+(2,))
        for ax,(i,j) in enumerate(((2,1),(0,2),(0,1))): m=k==ax; U[m]=s.uv(rect,np.clip((P[m][...,i]-lo[i])/sc,0,1),np.clip(1-(P[m][...,j]-lo[j])/sc,0,1))
        s.M.add(P,U,'m')
    def bar(s,p,q,r,c,n=7,r2=None,tex=None,cap=True):
        p,q=np.array(p,float),np.array(q,float); d=q-p; l=np.linalg.norm(d); d/=l; a=np.cross(d,[1,0,0]) if abs(d[0])<.9 else np.cross(d,[0,1,0]); a/=np.linalg.norm(a); b=np.cross(d,a); t=np.linspace(0,2*np.pi,n+1); C=np.outer(np.cos(t),a)+np.outer(np.sin(t),b); r2=r if r2 is None else r2
        P=orient(grid_tris(np.array([p+C*r*.02,p+C*r,q+C*r2,q+C*r2*.02] if cap else [p+C*r,q+C*r2])),(p+q)/2); s.tex(P,tex,max(1,l)) if tex else s.solid(P,c)
    def walls(s,rect,w,h,d,side,sidewin=(),r=(0,0,1,1),sr=(0,0,1,1),n=(3,4)):
        x,z=w/2,d/2; s.quad((-x,h,z),(x,h,z),(x,0,z),(-x,0,z),rect,r,n)
        for sx in (1,-1): 
            q=((x,h,z),(x,h,-z),(x,0,-z),(x,0,z)) if sx>0 else ((-x,h,-z),(-x,h,z),(-x,0,z),(-x,0,-z)); s.quad(*q,side,sr,(3,3))
            for (wx,wy,ww,wh,rr) in sidewin:
                a=wx-ww/2; b=wx+ww/2; X=sx*(x+.05); q=((X,wy+wh/2,-a),(X,wy+wh/2,-b),(X,wy-wh/2,-b),(X,wy-wh/2,-a)) if sx>0 else ((X,wy+wh/2,a),(X,wy+wh/2,b),(X,wy-wh/2,b),(X,wy-wh/2,a)); s.quad(*q,rect,rr,(1,1)) ; s.solid(boxr((sx*(x+.02),wy-wh/2-.05,-wx if sx>0 else wx),(.07,.05,ww/2+.06)),'white' if 'white' in s.sw else 'slate')
        s.quad((x,h,-z),(-x,h,-z),(-x,0,-z),(x,0,-z),side,sr,(2,2))
    def gable(s,w,h,d,rise,mat,side,ov=.55,cap='red',thick=.16):
        x,z=w/2+ov,d/2+ov; drop=rise*ov/(d/2); y0,y1=h-drop,h+rise
        for sg in (1,-1):
            nq=(6,3); a=((-x*sg,y1,0),(x*sg,y1,0),(x*sg,y0,z*sg),(-x*sg,y0,z*sg)); rp=max(1,round(2*x/3.6))
            for i in range(rp):
                l=lambda t:np.array(a[0])*(1-t)+np.array(a[1])*t; m=lambda t:np.array(a[3])*(1-t)+np.array(a[2])*t; s.quad(l(i/rp)+[0,thick,0],l((i+1)/rp)+[0,thick,0],m((i+1)/rp)+[0,thick,0],m(i/rp)+[0,thick,0],mat,(0,0,1,min(1,np.hypot(z,rise)/3.6)),(3,4))
            s.quad(a[1],a[0],a[3],a[2],side,(0,0,.5,.5),(2,2)); s.solid(boxr((0,y0+.05,z*sg),(x,.10,.06)),'wood')
            for e in (-1,1): p=np.array([e*x,y1+.06,0]); q=np.array([e*x,y0+.06,z*sg]); s.bar(p,q,.10,'wood',5)
        for e in (-1,1): X=e*w/2; s.tri((X,h,-e*d/2*-1),(X,h,-e*d/2),(X,h+rise,0),side,((0,1),(1,1),(.5,0))) 
        for i in range(int(2*x/.5)): s.solid(ell((-x+.25+i*.5,y1+thick,0),(.27,.13,.15),7,4),cap)
    def hip(s,w,h,d,rise,mat,ov=.6,thick=.15):
        x,z=w/2+ov,d/2+ov; rx=max(.4,x-z); y0=h-.12; y1=h+rise
        for sg in (1,-1):
            s.quad((-rx*sg,y1,0),(rx*sg,y1,0),(x*sg,y0,z*sg),(-x*sg,y0,z*sg),mat,(0,0,1,.9),(5,4)); s.quad((rx*sg,y1,0),(rx*sg,y1,-.001*sg),(x*sg,y0,-z*sg),(x*sg,y0,z*sg),mat,(0,0,.8,.8),(3,4)); s.solid(boxr((0,y0-.06,z*sg),(x,.09,.06)),'wood'); s.solid(boxr((x*sg,y0-.06,0),(.06,.09,z)),'wood')
            for zz in (1,-1): s.bar((rx*sg,y1+.05,0),(x*sg,y0+.05,z*zz),.12,'red' if mat=='rooftile' else 'slate',5)
        s.solid(boxr((0,y1+.05,0),(rx,.12,.12)),'red' if mat=='rooftile' else 'slate'); s.quad((-x,y0-.1,-z),(x,y0-.1,-z),(x,y0-.1,z),(-x,y0-.1,z),'planks' if 'planks' in s.R else 'wall',(0,0,1,1),(2,2))
    def flat(s,w,h,d,wall='concrete',tank=True,shed=True,trim='stone',seed=0):
        x,z=w/2,d/2; s.quad((-x,h,-z),(x,h,-z),(x,h,z),(-x,h,z),wall,(0,0,1,1),(2,2))
        for q,hs in (((0,h+.35,z-.02),(x+.12,.42,.14)),((0,h+.35,-z+.02),(x+.12,.42,.14)),((x-.02,h+.35,0),(.14,.42,z)),((-x+.02,h+.35,0),(.14,.42,z))): s.tex(boxr(q,hs,.3),wall,3)
        if shed: s.tex(boxr((-x*.42,h+1.1,-z*.3),(x*.34,1.1,z*.42),.08),wall,3); P=boxr((-x*.42,h+2.28,-z*.3),(x*.40,.09,z*.5),.3); s.tex(P,'rooftin' if 'rooftin' in s.R else 'roof',2)
        if tank:
            c=(x*.45,h+1.55,-z*.25); P=np.concatenate(disc_cyl((0,0,0),.62,.62,'z',14)); P=P[...,[0,2,1]]; P=orient(P+np.array(c),c); s.solid(P,'steel' if 'steel' in s.sw else 'slate'); s.solid(ell((c[0],c[1]+.6,c[2]),(.58,.24,.58),12,5),'steel' if 'steel' in s.sw else 'slate')
            for a in (-1,1):
                for b in (-1,1): s.bar((c[0]+a*.42,h,c[2]+b*.42),(c[0]+a*.42,h+1,c[2]+b*.42),.05,'slate',5)
    def awning(s,rect,r,w,y,z,out,drop): x=w/2; s.quad((-x,y,z),(x,y,z),(x,y-drop,z+out),(-x,y-drop,z+out),rect,r,(4,2)); s.quad((x,y-.02,z),(-x,y-.02,z),(-x,y-drop-.02,z+out),(x,y-drop-.02,z+out),rect,r,(2,1))
    def board(s,rect,w,h,y,t=.12,layers=4,z=0,back=True,at=0):
        for i in range(layers):
            zz=z+t/2-t*i/(layers-1); 
            if i<layers-1 or not back: s.quad((at-w/2,y+h,zz),(at+w/2,y+h,zz),(at+w/2,y,zz),(at-w/2,y,zz),rect,(0,0,1,1),(1,1))
        if back: zz=z-t/2; s.quad((at+w/2,y+h,zz),(at-w/2,y+h,zz),(at-w/2,y,zz),(at+w/2,y,zz),rect,(1,0,0,1),(1,1))
    def box(s,c,h,rect=None,color=None,sc=1.5,bottom=False):
        '''plain box without the unseen underside'''
        X,Y,Z=h; v=lambda a,b,d:(c[0]+a*X,c[1]+b*Y,c[2]+d*Z); F=[(v(-1,1,1),v(1,1,1),v(1,1,-1),v(-1,1,-1)),(v(-1,1,1),v(1,1,1),v(1,-1,1),v(-1,-1,1)),(v(1,1,-1),v(-1,1,-1),v(-1,-1,-1),v(1,-1,-1)),(v(1,1,1),v(1,1,-1),v(1,-1,-1),v(1,-1,1)),(v(-1,1,-1),v(-1,1,1),v(-1,-1,1),v(-1,-1,-1))]
        P=orient(np.array([t for a,b,d,e in F for t in ((a,b,d),(a,d,e))],float),c); s.tex(P,rect,sc) if rect else s.solid(P,color)
    def out(s): T,U,_=s.M.out(); return T,U
G={}
def reg(name,k): G[name]=(k.a,)+k.out()
def asp(rect,h,a='kit'): r=A[a]['r'][rect]; return h*r[2]/r[3]
# ---- village houses -------------------------------------------------------
def house(name,f,h,d,fn,**kw):
    k=K(); w=asp(f,h); fn(k,w,h,d); reg(name,k)
W1=lambda x,y,w,h,r:(x,y,w,h,r)
def f(k,w,h,d): k.walls('brickfarm',w,h,d,'brickwall',[W1(-1.4,1.75,1.3,1.4,(.06,.27,.33,.66)),W1(1.5,1.75,1.3,1.4,(.66,.27,.93,.66))]); k.gable(w,h,d,1.9,'rooftile','brickwall',cap='red'); k.tex(boxr((0,.06,d/2+.35),(1.0,.09,.4)),'stone',2)
house('farm','brickfarm',3.3,6.2,f)
def f(k,w,h,d): k.walls('creamhouse',w,h,d,'plaster',[W1(-1.3,1.7,1.5,1.9,(.04,.24,.32,.80)),W1(1.6,1.7,1.5,1.9,(.66,.24,.95,.80))]); k.hip(w,h,d,1.8,'rooftile'); k.solid(boxr((w*.28,h+1.5,-.6),(.28,.8,.28)),'white'); k.solid(boxr((w*.28,h+2.3,-.6),(.36,.09,.36)),'red')
house('cottage','creamhouse',3.3,5.8,f)
def f(k,w,h,d):
    k.walls('minthouse',w,h,d,'tiles',[W1(-1.4,4.7,1.3,1.5,(.60,.55,.87,.80)),W1(1.4,4.7,1.3,1.5,(.60,.55,.87,.80)),W1(0,1.7,1.4,1.5,(.60,.55,.87,.80))]); y1,y0=h*(1-.27),h*(1-.49); x=w/2*.96; z=d/2
    k.quad((-x,y1,z+.8),(x,y1,z+.8),(x,y0,z+.8),(-x,y0,z+.8),'minthouse',(.03,.27,.97,.49),(2,1)); k.tex(boxr((0,y0+.05,z+.4),(x,.10,.42),.2),'tiles',3)
    for e in (-1,1): k.quad((e*x,y1,z+.4-e*.4),(e*x,y1,z+.4+e*.4),(e*x,y0,z+.4+e*.4),(e*x,y0,z+.4-e*.4),'minthouse',(.03,.27,.2,.49),(1,1)) if e<0 else k.quad((e*x,y1,z+.8),(e*x,y1,z),(e*x,y0,z),(e*x,y0,z+.8),'minthouse',(.03,.27,.2,.49),(1,1))
    k.flat(w,h,d,'tiles')
house('mint','minthouse',6.6,7,f)
def f(k,w,h,d): k.walls('arcade',w,h,d,'brickwall',[W1(-1.8,4.8,1.1,1.8,(.15,.08,.34,.32)),W1(1.6,4.8,1.1,1.8,(.65,.08,.84,.32))]); k.gable(w,h,d,1.7,'rooftile','brickwall',ov=.35)
house('arcade','arcade',6.4,8,f)
def f(k,w,h,d): k.walls('yellowhouse',w,h,d,'yellowhouse',sr=(.0,.0,.93,.64)); k.flat(w,h,d,'concrete'); k.solid(boxr((w*.30,h*.42,d/2+.22),(.5,.36,.26),.2),'white')
house('walkup','yellowhouse',9,7.5,f)
def f(k,w,h,d): k.walls('grocer',w,h,d,'grocer',r=(.0,.0,1,1),sr=(.07,.01,.93,.54)); k.awning('grocer',(0,.575,1,.68),w*1.02,h*.43,d/2+.03,1.3,.55); k.flat(w,h,d,'concrete')
house('grocer','grocer',8.6,7.5,f)
def f(k,w,h,d): k.walls('cafe',w,h,d,'plaster',[W1(0,1.7,2.6,2.2,(.30,.30,.92,.93))]); k.awning('cafe',(.22,.115,.96,.285),w*.74,h*.88,d/2+.03,1.1,.5); k.flat(w,h,d,'plaster',tank=False,shed=False); k.board('planter',1.7,1.2,h+.7,.3,z=d/2-.4,at=-w*.3)
house('cafe','cafe',4,6,f)
def f(k,w,h,d): k.walls('timber',w,h,d,'planks',[W1(0,4.3,2.2,1.3,(.22,.10,.78,.32))]); k.gable(w,h,d,1.9,'roofblue','planks',ov=.7,cap='slate'); x=w/2; k.quad((-x-.3,h*.60,d/2),(x+.3,h*.60,d/2),(x+.3,h*.5,d/2+1.1),(-x-.3,h*.5,d/2+1.1),'roofblue',(0,0,1,.35),(5,2))
house('timber','timber',6.2,7,f)
# ---- city blocks ----------------------------------------------------------
for i,(n,h,d,seed) in enumerate((('flatcream',21,13,1),('flatbrick',19,12,2),('flatmint',18,12,3),('glass',34,15,4),('office',24,14,5),('flatpink',17,12,6),('bank',15,13,7),('flatyellow',19,12,8))):
    k=K(); w=asp(n,h); k.walls(n,w,h,d,n,sr=(0.02,0.0,.98,.80 if n!='glass' else .78),n=(3,6)); k.flat(w,h,d,'concrete',tank=n not in('glass','bank'),shed=n!='bank')
    if n=='flatmint': k.awning(n,(0,.785,1,.85),w*1.02,h*.215,d/2+.03,1.5,.7)
    if n in('flatcream','flatyellow'):
        for q in (.28,.40,.52,.64,.76): 
            for e in (-1,1): k.tex(boxr((e*w*.34,h*(1-q)+(.4 if n=='flatcream' else .2),d/2+.35),(w*.14,.07,.42),.3),'concrete',3)
    reg(n,k)
# ---- Taipei night ---------------------------------------------------------
for i in range(1,9):
    n=f'n{i}'; k=K('kitn'); h={1:14,2:14.5,3:14,4:14.5,5:15,6:18,7:18,8:19}[i]; w=h*.60; d=11; k.walls(n,w,h,d,n,sr=(.03,.0,.97,.50),n=(3,6)); k.flat(w,h,d,'wall',shed=i%2==0,tank=i%3!=0)
    # sign boards stand proud of the wall
    sy={1:(.49,.60),2:(.585,.68),3:(.595,.695),4:(.60,.705),5:(.54,.625),6:(.645,.73),7:(.675,.765),8:(.695,.77)}[i]; sx={1:(.10,.90),2:(.0,1.0),3:(.03,.97),4:(.07,.93),5:(.08,.93),6:(.10,.90),7:(.0,1.0),8:(.18,.80)}[i]; z=d/2+.55
    x0,x1=(sx[0]-.5)*w,(sx[1]-.5)*w; y1,y0=h*(1-sy[0]),h*(1-sy[1]); k.quad((x0,y1,z),(x1,y1,z),(x1,y0,z),(x0,y0,z),n,(sx[0],sy[0],sx[1],sy[1]),(2,1)); k.solid(boxr(((x0+x1)/2,(y0+y1)/2,z-.3),((x1-x0)/2,(y1-y0)/2+.05,.28),.15),'dark')
    # hanging lit sign on the corner
    c=('pink','cyan','green','orange')[i%4]; k.solid(boxr((w/2+.25,h*.52,d/2-.5),(.55,1.7,.16),.5),c); k.solid(boxr((w/2+.25,h*.52,d/2-.5),(.62,1.78,.12),.4),'dark')
    reg(n,k)
def tower101():
    k=K('kit'); y=0
    def ring(w0,w1,h,rect,r,n=3):
        nonlocal y
        for a in range(4):
            c,s_=np.cos(a*np.pi/2),np.sin(a*np.pi/2); R_=np.array([[c,0,s_],[0,1,0],[-s_,0,c]]); p=[R_@np.array(q,float) for q in ((-w1,y+h,w1),(w1,y+h,w1),(w0,y,w0),(-w0,y,w0))]; k.quad(*p,rect,r,(n,3))
        y+=h
    def led(w,h=.7): nonlocal y; k.solid(boxr((0,y+h/2,0),(w,h/2,w),.3),'white'); y+=h
    ring(13,10.5,22,'glass',(0,.30,1,.98)); led(11)
    for i in range(8): ring(7.4,9.6,10.2,'glass',(0,.04,1,.40)); led(9.9,.8); 
    ring(6.4,5.6,7,'glass',(0,.04,1,.3)); led(5.9); ring(3.6,3.0,6,'glass',(.2,.04,.8,.3)); led(3.3); k.bar((0,y,0),(0,y+12,0),.9,'steel',8,.5); k.bar((0,y+12,0),(0,y+24,0),.35,'steel',6,.08); return k
reg('tower101',tower101())
# ---- railway --------------------------------------------------------------
k=K(); k.box((0,0,0),(1.18,.095,.13),'planks',sc=2.4)
reg('sleeper',k)
k=K(); k.bar((0,-.4,0),(0,7.0,0),.15,'steel',8,.10); k.tex(boxr((0,.15,0),(.34,.35,.34),.25),'concrete',1.2); k.bar((0,6.5,0),(3.35,6.55,0),.055,'steel',6); k.bar((0,5.5,0),(2.9,6.5,0),.045,'steel',6)
for x in (.45,3.2): k.solid(ell((x,6.36,0),(.10,.17,.10),8,5),'white')
k.bar((3.3,6.55,0),(3.3,5.95,0),.03,'steel',5); k.solid(ell((0,7.05,0),(.15,.12,.15),8,5),'blue'); reg('mast',k)
k=K(); k.bar((0,-.3,0),(0,4.0,0),.10,'blue',8); k.tex(boxr((0,.1,0),(.3,.25,.3),.25),'concrete',1.2); k.solid(boxr((0,4.35,0),(.40,1.0,.20),.7),'navy'); k.solid(boxr((0,4.35,.03),(.47,1.07,.15),.7),'white')
for j in range(3):
    P=np.concatenate(disc_cyl((0,4.98-j*.62,-.30),.235,.10,'z',14)[:1]); k.solid(P,'navy')
k.solid(boxr((0,1.0,-.14),(.2,.28,.03),.5),'yellow'); reg('signal',k)
# station: one 6 m bay of tiled canopy, bench, board, furniture
k=K(); 
for z in (-3,3): k.bar((0,0,z),(0,3.3,z),.13,'blue',8); k.bar((0,2.35,z),(1.25,3.28,z),.07,'blue',6); k.bar((0,2.35,z),(-1.25,3.28,z),.07,'blue',6); k.solid(boxr((0,3.33,z),(1.75,.09,.10)),'wood'); k.tex(boxr((0,.12,z),(.24,.22,.24),.25),'stone',1)
for sg in (1,-1): k.quad((0,4.35,3.3*sg),(0,4.35,-3.3*sg),(2.15*sg,3.36,-3.3*sg),(2.15*sg,3.36,3.3*sg),'rooftile',(0,0,1,.45),(6,3)); k.quad((0,4.22,-3.3*sg),(0,4.22,3.3*sg),(2.15*sg,3.26,3.3*sg),(2.15*sg,3.26,-3.3*sg),'planks',(0,0,1,1),(2,2)); k.solid(boxr((2.15*sg,3.33,0),(.05,.10,3.3)),'wood')
k.solid(boxr((0,4.42,0),(.14,.12,3.32),.6),'red'); reg('canopy',k)
k=K(); 
for i in range(3): k.tex(boxr((-.22+i*.22,.50,0),(.09,.035,1.05),.4),'planks',2)
for i in range(3): k.tex(boxr((-.36-.03*i,.72+i*.18,0),(.03,.07,1.05),.4),'planks',2)
for z in (-.8,.8): k.solid(boxr((0,.25,z),(.26,.25,.05),.5),'navy'); k.bar((-.3,.4,z),(-.44,1.15,z),.035,'navy',5)
reg('bench',k)
k=K(); k.box((0,-2.6,0),(3.9,2.6,3.6),'stone',sc=4); k.box((0,-.12,0),(4.05,.12,3.75),'concrete',sc=8); reg('plinth',k)
k=K(); k.board('nameboard',2.9,2.9*A['kit']['r']['nameboard'][3]/A['kit']['r']['nameboard'][2],0,.16,5); reg('nameboard',k)
for n,h in (('vending',2.0),('postbox',1.45),('planter',1.0),('poster',2.1),('clock',1.1),('redsign',1.9),('endboard',1.9),('roadsign',3.4),('ticketwindow',2.6)):
    k=K(); k.board(n,asp(n,h),h,0,.5 if n in('vending','postbox','planter','ticketwindow') else .12,6 if n in('vending','postbox','planter','ticketwindow') else 4); reg(n,k)
# seaside fence from the platform painting: stone posts with a rail, 4 m module
k=K(); k.box((0,.55,0),(.2,.62,.2),'stone',sc=1.3); k.tex(boxr((0,1.2,0),(.27,.08,.27),.4),'stone',1)
for y in (.45,.88): k.bar((0,y,.1),(0,y,3.9),.075,'white',6,cap=False)
reg('fence',k)
k=K(); k.tex(boxr((0,.48,0),(.17,.52,.17),.3),'concrete',1.3); k.solid(ell((0,1.02,0),(.19,.10,.19),8,5),'white'); k.box((0,.70,0),(.185,.075,.075),color='yellow')
for y in (.42,.80): k.bar((0,y,0),(0,y,3.0),.085,'blue',6,cap=False)
reg('guard_blue',k)
k=K(); k.bar((0,-.2,0),(0,1.05,0),.15,'wood',8,.13,tex='planks')
for y in (.42,.82): k.bar((0,y,0),(0,y,3.0),.095,'wood',6,tex='planks',cap=False)
reg('guard_wood',k)
k=K(); k.tex(boxr((0,.36,0),(.16,.42,.16),.35),'concrete',1.2); k.solid(boxr((0,.66,0),(.175,.07,.175),.4),'red'); k.solid(ell((0,.80,0),(.17,.07,.17),8,4),'white')
k.tex(boxr((0,.18,1.5),(.20,.24,1.32),.2),'stone',2.7); reg('guard_stone',k)
k=K(); k.bar((0,-.2,0),(0,5.6,0),.14,'blue',8,.10); k.tex(boxr((0,.2,0),(.24,.3,.24),.3),'concrete',1); pts=[(0,5.6,0),(.25,6.15,0),(.8,6.45,0),(1.5,6.42,0)]
for a,b in zip(pts,pts[1:]): k.bar(a,b,.08,'blue',6)
k.solid(ell((1.62,6.36,0),(.34,.11,.20),10,5),'white'); k.solid(ell((1.62,6.28,0),(.27,.10,.16),10,5),'glow'); reg('lamp',k)
# finish arch
k=K(); 
for e in (-1,1):
    x=e*7.4
    for j in range(9): k.solid(disc_cyl((x,0,0),.24,.41,'z',10)[0][...,[0,2,1]]+np.array([0,.42+j*.82,0]) if False else orient(disc_cyl((0,0,0),.24,.41,'z',10)[0][...,[0,2,1]]+np.array([x,.42+j*.82,0]),(x,.42+j*.82,0)),'yellow' if j%2 else 'blue')
    k.tex(boxr((x,.25,0),(.62,.36,.62),.4),'stone',1.6); k.solid(ell((x,7.7,0),(.36,.36,.36),12,8),'yellow')
    for j,(dx,dy,c) in enumerate(((-.5,8.7,'red'),(.45,8.9,'blue'),(0,9.5,'yellow'),(-.15,8.3,'green'))): k.solid(ell((x+dx,dy,.1*j-.1),(.42,.52,.42),12,8),c); k.bar((x+dx,dy-.5,0),(x,7.7,0),.012,'navy',4)
for j in range(30):
    t=(j+.5)/30; X=-7.2+14.4*t; Y=7.35-1.1*np.sin(np.pi*t); c=('red','yellow','blue','green','white')[j%5]; P=np.array([[(X-.22,Y,0),(X+.22,Y,0),(X,Y-.5,0)],[(X+.22,Y,-.02),(X-.22,Y,-.02),(X,Y-.5,-.02)]],float)[:,::-1]; k.solid(P,c)
for j in range(16): a,b=j/16,(j+1)/16; k.bar((-7.2+14.4*a,7.35-1.1*np.sin(np.pi*a),0),(-7.2+14.4*b,7.35-1.1*np.sin(np.pi*b),0),.03,'navy',4)
reg('arch',k)
# ---- airfield and island landmarks ---------------------------------------
def lathe(k,prof,c,n=16,col=None,tex=None,sc=4,o=(0,0,0)):
    t=np.linspace(0,2*np.pi,n+1); G_=np.array([np.c_[np.cos(t)*r+o[0],np.full(n+1,y+o[1]),np.sin(t)*r+o[2]] for r,y in prof]); P=grid_tris(G_); fn=np.cross(P[:,1]-P[:,0],P[:,2]-P[:,0]); m=P.mean(1)-np.array(o); out=(fn*np.c_[m[:,0],0*m[:,1],m[:,2]]).sum(1)
    if np.median(out)<0: P=P[:,::-1]
    k.tex(P,tex,sc) if tex else k.solid(P,col)
k=K(); lathe(k,[(5.2,0),(5.2,1.0),(4.4,1.1),(4.3,1.2)],0,16,tex='stone',sc=3); lathe(k,[(3.6,1.2),(3.0,9),(2.4,17),(2.3,18.6)],0,18,tex='plaster',sc=12)
for y in (5.5,11): lathe(k,[(3.32-.075*(y-5),y),(3.36-.075*(y-5),y+.2),(3.24-.075*(y-5),y+1.8),(3.14-.075*(y-5),y+2)],0,18,col='red')
lathe(k,[(2.3,18.6),(3.3,18.9),(3.3,19.3),(2.2,19.35)],0,18,col='navy'); lathe(k,[(1.7,19.3),(1.7,21.6)],0,12,col='glow'); lathe(k,[(2.2,21.6),(1.8,22.4),(.8,23.3),(.25,23.6),(.12,25)],0,14,col='red')
for a in np.linspace(0,2*np.pi,12,endpoint=False): k.bar((3.2*np.cos(a),19.3,3.2*np.sin(a)),(3.2*np.cos(a),20.3,3.2*np.sin(a)),.06,'white',4)
lathe(k,[(3.26,20.25),(3.26,20.37),(3.12,20.37)],0,18,col='white')
for y in (4,9,14): k.solid(boxr((0,y,3.55-.077*y),(.42,.75,.22),.4),'navy')
k.solid(boxr((0,1.9,3.5),(.8,1.1,.3),.3),'blue'); reg('lighthouse',k)
k=K(); lathe(k,[(5,0),(5,7),(4.6,7.1)],0,12,tex='plaster',sc=8); lathe(k,[(2.4,7),(2.1,19)],0,14,tex='tiles',sc=6); lathe(k,[(2.1,19),(4.4,21),(4.4,21.4)],0,8,col='blue'); lathe(k,[(4.3,21.4),(4.9,24.2)],0,8,col='navy'); lathe(k,[(5.3,24.2),(5.3,24.7),(3.6,25.9),(.3,26.2)],0,8,col='yellow'); k.bar((0,26,0),(0,30,0),.10,'red',5); k.solid(ell((1.4,26.8,0),(.9,.5,.9),10,6),'white'); reg('ctower',k)
k=K(); t=np.linspace(0,np.pi,15); n=len(t); w,h,d=13,9.5,24
for i in range(n-1):
    a,b=t[i],t[i+1]; p=lambda q,z:(np.cos(q)*w,np.sin(q)*h,z); 
    for z0,z1 in ((-d/2,0),(0,d/2)): k.quad(p(a,z1),p(b,z1),p(b,z0),p(a,z0),'rooftin',(0,0,.22,1),(1,2)) if False else k.quad(p(a,z0),p(a,z1),p(b,z1),p(b,z0),'rooftin',(.1*(i%5),0,.1*(i%5)+.12,1),(1,2))
c=np.array([(np.cos(q)*w*.97,np.sin(q)*h*.97,d/2-.6) for q in t]); 
for i in range(n-1): k.tri(c[i],c[i+1],(0,0,d/2-.6),'plaster',((c[i][0]/w/2+.5,1-c[i][1]/h),(c[i+1][0]/w/2+.5,1-c[i+1][1]/h),(.5,1)))
k.quad((-7.5,6.2,d/2-.5),(7.5,6.2,d/2-.5),(7.5,0,d/2-.5),(-7.5,0,d/2-.5),'rooftin',(0,0,1,1),(3,2)); k.solid(boxr((0,6.5,d/2-.35),(7.9,.35,.3)),'yellow'); k.solid(boxr((0,8.0,d/2-.4),(2.4,.8,.15),.6),'blue')
for i in range(n-1): a,b=t[i],t[i+1]; k.bar((np.cos(a)*w,np.sin(a)*h,d/2),(np.cos(b)*w,np.sin(b)*h,d/2),.35,'white',5)
reg('hangar',k)
# toy mail box, big enough to read from the air
k=K(); k.bar((0,0,0),(0,7,0),.7,'wood',9,.6,tex='planks'); k.tex(boxr((0,.4,0),(2.4,.6,2.4),.4),'stone',5); t=np.linspace(0,np.pi,11); prof=[(-3,7.2)]+[(-3*np.cos(q),10.4+3*np.sin(q)) for q in t]+[(3,7.2)]
P=[]; 
for (x0,y0),(x1,y1) in zip(prof,prof[1:]): P+= [[(x0,y0,5),(x1,y1,5),(x1,y1,-5)],[(x0,y0,5),(x1,y1,-5),(x0,y0,-5)]]; P+=[[(x0,y0,5),(0,9.5,5),(x1,y1,5)],[(x0,y0,-5),(x1,y1,-5),(0,9.5,-5)]]
P+=[[(-3,7.2,5),(-3,7.2,-5),(3,7.2,-5)],[(-3,7.2,5),(3,7.2,-5),(3,7.2,5)]]; k.solid(orient(np.array(P,float),(0,9.5,0)),'green')
for z in (-5,5): k.solid(boxr((0,8.3,z),(3.15,.3,.25),.4),'white')
k.solid(boxr((0,10.6,5.1),(1.9,.28,.12),.4),'navy'); k.solid(boxr((0,12.0,5.1),(1.3,.8,.10),.3),'white'); k.bar((3.2,10,0),(3.2,14.6,0),.2,'red',6); k.solid(boxr((3.2,14,1.1),(.12,.8,1.2),.4),'red'); reg('mailbox',k)
k=K(); k.tex(boxr((0,0,0),(1.5,1.1,1.2),.25),'planks',3.2) ; k.solid(boxr((0,0,0),(.24,1.13,1.23),.3),'red'); k.solid(boxr((0,0,0),(1.53,1.13,.22),.3),'red'); 
for e in (-1,1): k.solid(ell((e*.42,1.42,0),(.46,.26,.2),10,6),'red')
k.solid(ell((0,1.32,0),(.18,.18,.18),8,5),'yellow'); reg('parcel',k)
# chunky star with a soft bevel, and a striped ring
def star(k,R1,R2,t,col,o=(0,0,0)):
    n=10; an=np.pi/2+np.arange(n+1)*np.pi/5; r=np.where(np.arange(n+1)%2,R2,R1); lay=[(0.0,t),(.55,t*.82),(.86,t*.45),(1,0),(.86,-t*.45),(.55,-t*.82),(0.0,-t)]
    # rounded tips: sample the outline densely and smooth it
    q=np.linspace(0,1,81); xs=np.interp(q*n,np.arange(n+1),r*np.cos(an)); ys=np.interp(q*n,np.arange(n+1),r*np.sin(an)); xs[:-1]=nd.gaussian_filter1d(xs[:-1],1.5,mode='wrap'); ys[:-1]=nd.gaussian_filter1d(ys[:-1],1.5,mode='wrap'); xs[-1],ys[-1]=xs[0],ys[0]
    G_=np.array([np.c_[xs*s+o[0],ys*s+o[1],np.full(81,z+o[2])] for s,z in lay]); k.solid(orient(grid_tris(G_),o),col)
k=K(); star(k,1.0,.56,.30,'yellow'); 
for e in (-1,1): k.solid(ell((e*.19,.06,.285),(.065,.10,.05),10,6),'navy'); k.solid(ell((e*.19+.02,.10,.325),(.022,.03,.02),6,4),'white')
t=np.linspace(np.pi*1.15,np.pi*1.85,8)
for a,b in zip(t,t[1:]): k.bar((.17*np.cos(a),-.03+.13*np.sin(a),.29),(.17*np.cos(b),-.03+.13*np.sin(b),.29),.018,'navy',5)
for e in (-1,1): k.solid(ell((e*.32,-.06,.25),(.06,.035,.03),8,4),'red')
reg('star',k)
k=K(); N=24
for i in range(N):
    a,b=2*np.pi*i/N,2*np.pi*(i+1)/N; T_=[]
    for q in np.linspace(a,b,2): c=np.array([np.cos(q),np.sin(q),0]); u=np.linspace(0,2*np.pi,8); T_.append(c+np.outer(np.cos(u)*.075,c)+np.outer(np.sin(u)*.075,[0,0,1]))
    m=np.array([np.cos((a+b)/2),np.sin((a+b)/2),0]); k.solid(orient(grid_tris(np.array(T_)),m),'yellow' if i%4<2 else ('white' if i%8<4 else 'red'))
for i in range(4): q=np.pi/4+i*np.pi/2; star(k,.17,.095,.07,'yellow',(np.cos(q)*1.0,np.sin(q)*1.0,.09))
reg('ring',k)
# hot-air balloon, wind sock, bridge arch
k=K(); t=np.linspace(0,2*np.pi,25); v=np.linspace(0,1,13); prof=[(7*np.sin(np.pi*min(1,.06+q*.94))**.8*(1-.35*q**3)+(.9 if q>.99 else 0),12-13*q) for q in v]
G_=np.array([np.c_[np.cos(t)*r,np.full(25,y),np.sin(t)*r] for r,y in prof]); 
for i in range(24): k.solid(orient(grid_tris(G_[:,i:i+2]),(0,5,0)),('red','yellow','white','blue')[i%4])
k.tex(boxr((0,-5,0),(1.4,1.0,1.4),.25),'planks',3)
for e in (-1,1):
    for f_ in (-1,1): k.bar((e*1.2,-4,f_*1.2),(e*1.3,-.8,f_*1.3),.05,'wood',4)
reg('balloon',k)
k=K(); k.bar((0,0,0),(0,9,0),.16,'white',8,.12); 
for i in range(5): r0,r1=.95-.12*i,.95-.12*(i+1); G_=np.array([np.c_[np.full(13,x),8.6+np.cos(np.linspace(0,2*np.pi,13))*r,np.sin(np.linspace(0,2*np.pi,13))*r] for x,r in ((i*1.15,r0),(i*1.15+1.15,r1))]); k.solid(orient(grid_tris(G_),(i*1.15+.5,8.6,0)),'red' if i%2==0 else 'white')
reg('windsock',k)
k=K(); L_=60
k.tex(boxr((0,0,0),(5.2,.7,L_/2),.3),'concrete',8)
for e in (-1,1):
    for s_ in (-1,1):
        q=np.linspace(0,np.pi,13); P=[(e*5.2,.5+8*np.sin(a),s_*15+14.4*np.cos(a)) for a in q]
        for a,b in zip(P,P[1:]): k.bar(a,b,.45,'white',6)
        for a in P[2:-2:2]: k.bar(a,(a[0],.5,a[2]),.12,'white',4)
    k.solid(boxr((e*5.0,1.0,0),(.12,.12,L_/2)),'steel')
for z in (-30,0,30): k.tex(boxr((0,-5,z),(4.4,4.6,1.1),.4),'stone',6)
reg('archbridge',k)
# ---- the same buildings for the view from the air: few triangles, no window sills -------
def lite(name,f,h,d,roof,side,sr=(0,0,1,1),rise=1.8,mat='rooftile'):
    k=K(); w=asp(f,h); x,z=w/2,d/2; q=k.quad; o=(1,2)
    q((-x,h,z),(x,h,z),(x,0,z),(-x,0,z),f,(0,0,1,1),o); q((x,h,-z),(-x,h,-z),(-x,0,-z),(x,0,-z),f,(0,0,1,1),o); q((x,h,z),(x,h,-z),(x,0,-z),(x,0,z),side,sr,o); q((-x,h,-z),(-x,h,z),(-x,0,z),(-x,0,-z),side,sr,o)
    if roof=='gable':
        X,Z=x+.5,z+.5; y0,y1=h-rise*.5/z,h+rise
        for sg in (1,-1): q((-X*sg,y1,0),(X*sg,y1,0),(X*sg,y0,Z*sg),(-X*sg,y0,Z*sg),mat,(0,0,1,1),(1,1))
        for e in (-1,1): k.tri((e*x,h,z),(e*x,h,-z),(e*x,h+rise,0),side,((0,1),(1,1),(.5,0)))
    elif roof=='hip':
        X,Z=x+.5,z+.5; rx=max(.5,X-Z)
        for sg in (1,-1): q((-rx*sg,h+rise,0),(rx*sg,h+rise,0),(X*sg,h-.1,Z*sg),(-X*sg,h-.1,Z*sg),mat,(0,0,1,1),(1,1)); q((rx*sg,h+rise,.001),(rx*sg,h+rise,-.001),(X*sg,h-.1,-Z*sg),(X*sg,h-.1,Z*sg),mat,(0,0,.8,.8),(1,1))
    else:
        q((-x,h,-z),(x,h,-z),(x,h,z),(-x,h,z),mat,(0,0,1,1),(1,1)); k.box((x*.35,h+.9,-z*.3),(x*.4,.9,z*.4),'concrete',sc=4); k.box((0,h+.25,z),(x+.1,.3,.12),'concrete',sc=6); k.box((0,h+.25,-z),(x+.1,.3,.12),'concrete',sc=6)
    V=[];Uv=[]
    for p,u in zip(k.M.v,k.M.uv):
        fn=np.cross(p[:,1]-p[:,0],p[:,2]-p[:,0]); bad=((p.mean(1)-np.array((0,h*.5,0)))*fn).sum(1)<0; p,u=p.copy(),np.array(u).copy(); p[bad]=p[bad][:,::-1]; u[bad]=u[bad][:,::-1]; V.append(p); Uv.append(u)
    k.M.v,k.M.uv=V,Uv
    # keep picture and triangle corner order together after re-orienting
    reg(name,k)
lite('a_farm','brickfarm',3.3,6.2,'gable','brickwall'); lite('a_cottage','creamhouse',3.3,5.8,'hip','plaster'); lite('a_timber','timber',6.2,7,'gable','planks',mat='roofblue'); lite('a_mint','minthouse',6.6,7,'flat','tiles',mat='rooftin'); lite('a_grocer','grocer',8.6,7.5,'flat','grocer',(.07,.01,.93,.54),mat='concrete'); lite('a_arcade','arcade',6.4,8,'gable','brickwall')
for n,h,d in (('flatcream',21,13),('flatbrick',19,12),('flatmint',18,12),('glass',34,15),('office',24,14),('flatpink',17,12),('flatyellow',19,12)): lite('a_'+n,n,h,d,'flat',n,(0,0,1,.8),mat='concrete' if n!='glass' else 'glass')
k=K(); t=np.linspace(0,2*np.pi,7); C=np.c_[np.cos(t),np.zeros(7),np.sin(t)]; k.tex(orient(grid_tris(np.array([C*1.0,C*.96+[0,1,0]])),(0,.5,0)),'stone',1.6); k.tex(orient(np.array([[(0,1.04,0),C[i]*.96+[0,1,0],C[i+1]*.96+[0,1,0]] for i in range(6)]),(0,.5,0)),'concrete',2); reg('column',k)
k=K(); k.box((0,.5,0),(4,.5,30),'planks',sc=8); 
for z in range(-28,30,8):
    for e in (-1,1): k.box((e*3.8,-1,z),(.35,2.4,.35),'planks',sc=3)
reg('pier',k)
k=K(); k.solid(boxr((0,.0,0),(.11,.035,.17),.5),'blue'); k.solid(boxr((0,.04,0),(.022,.012,.13),.4),'navy'); k.bar((0,0,0),(0,.36,0),.022,'steel',8,.016); k.solid(ell((0,.40,0),(.072,.072,.072),14,9),'red'); reg('lever',k)
k=K(); pts=[(-.30,.16),(-.31,.02),(-.27,-.09),(-.15,-.12),(0,-.12),(.15,-.12),(.27,-.09),(.31,.02),(.30,.16)]
for a,b in zip(pts,pts[1:]): k.bar((a[0],a[1],0),(b[0],b[1],0),.040,'navy',9)
for p_ in pts[1:-1]: k.solid(ell((p_[0],p_[1],0),(.042,.042,.042),8,6),'navy')
for e in (-1,1): k.bar((e*.302,.02,0),(e*.30,.17,0),.054,'yellow',10); k.solid(ell((e*.30,.18,0),(.056,.05,.056),10,6),'red')
k.solid(ell((0,-.12,-.02),(.11,.085,.06),12,8),'blue'); k.solid(boxr((0,-.12,-.07),(.045,.03,.015),.5),'yellow'); k.bar((0,-.12,0),(0,-.30,.30),.035,'steel',8); reg('yoke',k)
if __name__=='__main__':
    print({n:len(g[1]) for n,g in G.items()}, sum(len(g[1]) for g in G.values()))
    np.savez_compressed(W+'build/kit.npz',**{f'{n}|{g[0]}|{q}':g[1 if q=='P' else 2].astype(np.float32) for n,g in G.items() for q in 'PU'})
    tx={a:np.asarray(Image.open(W+f'build/{a}.png').convert('RGBA')).astype(np.float32) for a in ('kit','kitn')}; im=[]
    for n,g in G.items(): im.append(raster(g[1],g[2],tx[g[0]],215 if n not in('signal',) else 20,16,(300,260),ink=0 if n not in('star','ring','parcel','mailbox','balloon') else .03))
    while len(im)%8: im.append(np.zeros((260,300,3),np.uint8))
    Image.fromarray(np.vstack([np.hstack(im[i:i+8]) for i in range(0,len(im),8)])).save(W+'kit.jpg',quality=88)
