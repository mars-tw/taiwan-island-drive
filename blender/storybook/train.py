from hull import *
from cars import boxr,ell,disc_cyl,wheel3,orient,slab
AW,AH=1536,1024
L=10.6; Wd=2.86; RAIL=.19   # car length, body width, rail top above the track point
SIDE=(202,37,1331,467); FRONT=(247,518,610,985); REAR=(920,517,1282,985)
def atlas():
    g=load('train_views'); m=nd.binary_fill_holes(fg(g)); rgba=np.dstack([g,nd.binary_erosion(m,iterations=2)*255.]); at=np.zeros((AH,AW,4),np.float32); R={}
    def put(n,b,x,y): im=rgba[b[1]:b[3],b[0]:b[2]]; h,w=im.shape[:2]; at[y:y+h,x:x+w]=im; R[n]=(x,y,w,h)
    put('side',SIDE,12,12); put('front',FRONT,12,480); put('rear',REAR,420,480)
    cx,cy,r=362,416,51; w=rgba[cy-r-2:cy+r+2,cx-r-2:cx+r+2].copy(); yy,xx=np.mgrid[-r-2:r+2,-r-2:r+2]; w[...,3]=np.clip((r-np.hypot(xx,yy))*255,0,255); at[500:500+2*r+4,840:840+2*r+4]=w; R['wheel']=(840,500,2*r+4,2*r+4)
    # the white strips at the edge of the face drawing belong to the side wall: paint them blue on the face
    for n in ('front','rear'):
        x,y,w,h=R[n]; p=at[y:y+h,x:x+w]; xx=np.arange(w)[None]; edge=(xx<w*.20)|(xx>w*.80); yy=np.arange(h)[:,None]; wh=(p[...,:3].min(2)>150)&edge&(yy<h*.60); wh=nd.binary_dilation(wh,iterations=2)&(p[...,:3].mean(2)>70); p[wh,:3]=(6,78,190)
        # the ink outline of the flat drawing would show up as a crack on the round body
        m_=p[...,3]>0; ed=m_&~nd.binary_erosion(m_,iterations=11)&(p[...,:3].sum(2)<190)&(yy<h*.86); p[ed,:3]=(6,78,190)
    at=bleed(at)
    for i,(n,v) in enumerate({'blue':(4,74,186),'yellow':(255,214,20),'dark':(24,38,72),'steel':(104,108,118),'cream':(252,248,236),'glass':(66,140,206),'grey':(142,140,140),'red':(226,56,44),'lamp':(255,232,150)}.items()):
        x,y=840+i%5*36,640+i//5*36; at[y:y+30,x:x+30,:3]=v; R[n]=(x+12,y+12,6,6)
    at[...,3]=255; return at,R
def build():
    at,R=atlas(); M=Mesh(); x0,y0,x1,y1=SIDE
    s=L/(x1-x0); H=(y1-y0)*s   # same scale both ways so circles stay round
    sy=s*1.06
    yof=lambda py:(y1-py)*sy; pyy=lambda y:y1-y/sy
    g=load('train_views'); m=nd.binary_fill_holes(fg(g)); mm=m[y0:y1,x0:x1].copy()
    roofpx,botpx=80,398
    # silhouette of the shell only: cut equipment and running gear away
    mm[:roofpx-y0]=False; o=open_(mm[:botpx-y0+20],70); t,_=curve(o,0); t=np.maximum(np.nan_to_num(t,nan=999)+y0,roofpx)
    px=np.arange(x0,x1); yt=sm(np.where(t>500,np.nan,yof(t)),4)
    fb=m[FRONT[1]:FRONT[3],FRONT[0]:FRONT[2]]; o=open_(fb,120); a,b=curve(o,1); fw=(b-a)/2; fcx=np.nanmedian((a+b)/2)
    ftop,fbot=538-FRONT[1],918-FRONT[1]; fw=sm(fw,5); fwn=fw/fw.max()
    ybot,ytop=yof(botpx),yof(roofpx)
    f=lambda y:np.interp(fbot-(np.asarray(y)-ybot)/(ytop-ybot)*(fbot-ftop),np.arange(len(fw)),fwn)
    e=5
    def uv(name,px_,py_,o): r=R[name]; return np.stack([(r[0]+np.clip(px_-o[0],e,r[2]-e))/AW,(r[1]+np.clip(py_-o[1],e,r[3]-e))/AH],-1)
    sw=lambda P,n:np.broadcast_to(np.array([(R[n][0]+3)/AW,(R[n][1]+3)/AH]),P.shape[:2]+(2,))
    kf=(FRONT[2]-FRONT[0])/2/1.0
    def car(z0,dirn,face,tail):
        """nose at local +L/2 ; dirn=-1 turns the car round"""
        ZL=lambda px_:(px_-(x0+x1)/2)*s
        def tr(P): P=P.copy(); P[...,2]=P[...,2]*dirn; P[...,0]*=dirn; P[...,2]+=z0; P[...,1]+=RAIL; return P
        def solid(P,n,part='Body'): M.add(tr(P),sw(P,n),part)
        zs=np.concatenate([[-.5,-.499,-.496,-.49,-.482],np.linspace(-.47,.30,22),np.linspace(.32,.47,14),[.482,.490,.495,.4985,.5]])*L
        YT=lambda z:np.interp(z/s+(x0+x1)/2-x0,np.arange(len(yt)),yt)
        def prof(z):
            q=z/L; end=np.clip((q-.36)/.14,0,1); w=Wd/2*np.sqrt(max(0,1-(end*.80)**3.4)); 
            if q>.485: w*=np.sqrt(max(0.0,1-((q-.485)/.015)**2))*.35+.65
            if q<-.482: w*=.9+.1*np.sqrt(max(0,1-((-.482-q)/.018)**2))
            top=YT(z); yb=ybot+.0; r=.5; top=max(top,yb+.4)
            if q>.49: d=(q-.49)/.01; top=yb+(top-yb)*(1-.18*d); yb=yb+.16*d
            def h(y):
                k=np.clip((yb+.16-y)/.16,0,1); kt=np.clip((y-(top-.34))/.34,0,1); return w*np.minimum(f(y),1)*(1-.10*k**2)*np.sqrt(np.clip(1-(kt*.93)**2.6,0,1))
            return ringpts(yb,top,h,19)
        G=loft(zs,prof,19); T=grid_tris(G)
        for ring,fl in ((G[0],True),(G[-1],False)):
            c=ring.mean(0); P=np.stack([np.broadcast_to(c,(len(ring)-1,3)),ring[:-1],ring[1:]],1); T=np.concatenate([T,P[:,::-1] if fl else P])
        fn=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]); c=T.mean(1); 
        if np.median((fn*np.c_[c[:,0],c[:,1]-2,c[:,2]*.1]).sum(1))<0: T=T[:,::-1]
        _,fu=vnormals(T); nx,ny,nz=np.abs(fu[:,0]),fu[:,1],fu[:,2]; zc=c[:,2]; yc=c[:,1]
        v=np.full(len(T),'side',object); v[(nz>.30)&(zc>L*.28)&(nz>nx*.55)&(yc<yof(92))]='front'; v[(ny>.8)&(yc>yof(110))]='roof'; v[nz<-.8]='back'; v[ny<-.6]='dark'
        k=v=='side'; P=T[k]; M.add(tr(P),uv('side',P[...,2]/s+(x0+x1)/2,pyy(P[...,1]),SIDE),'Body')
        FR=FRONT if face=='front' else REAR; k=v=='front'; P=T[k]
        fx=FR[0]+fcx+P[...,0]/(Wd/2)*fw.max(); fy=FR[1]+fbot-(P[...,1]-ybot)/(ytop-ybot)*(fbot-ftop); M.add(tr(P),uv(face,fx,fy,FR),'Body')
        for q,n in (('roof','blue'),('back','blue'),('dark','dark')):
            k=v==q
            if k.any(): solid(T[k],n)
        # gangway at the coupled end
        solid(boxr((0,2.0,-L/2-.1),(.62,1.0,.16),.3),'dark'); solid(boxr((0,.72,-L/2-.12),(.16,.12,.22),.3),'steel')
        # roof equipment, pulled out of the side drawing
        yr=ytop
        for a_,b_,hh,wd,n in ((308,542,.24,.72,'grey'),(566,812,.36,.86,'grey'),(928,1090,.22,.70,'blue')):
            za,zb=ZL(a_),ZL(b_); q=boxr((0,yr+hh/2-.06,(za+zb)/2),(wd,hh/2+.06,(zb-za)/2),.75); nn=np.cross(q[:,1]-q[:,0],q[:,2]-q[:,0]); nn/=np.linalg.norm(nn,axis=1,keepdims=True); sd=np.abs(nn[:,0])>.75
            if n=='grey' and hh>.3:
                P=q[sd]; M.add(tr(P),uv('side',P[...,2]/s+(x0+x1)/2,86-(P[...,1]-(yr-.06))/(hh+.06)*44,SIDE),'Body'); q=q[~sd]
            solid(q,n)
        # running gear: side frames cut from the drawing, axles and wheels
        for a_,b_ in ((312,602),(888,1178)):
            za,zb=ZL(a_),ZL(b_); zc_=(za+zb)/2
            for sd in (-1,1):
                P=boxr((sd*1.02,.62,zc_),(.10,.17,(zb-za)/2-.18),.4); nn=np.cross(P[:,1]-P[:,0],P[:,2]-P[:,0]); k=np.abs(nn[:,0])>np.abs(nn[:,1])+np.abs(nn[:,2])
                M.add(tr(P[k]),uv('side',P[k][...,2]/s+(x0+x1)/2,pyy(P[k][...,1]),SIDE),'Body'); solid(P[~k],'steel')
                for cx in ((362,547) if a_==312 else (938,1126)):
                    rad=50*sy; tread,fc=wheel3(rad,.2,sd,22); o=np.array([sd*.80,rad,ZL(cx)]); solid(tread+o,'dark')
                    w=R['wheel']; u=(w[0]+w[2]/2+fc[...,2]/rad*50)/AW; vv=(w[1]+w[3]/2-fc[...,1]/rad*50)/AH; M.add(tr(fc+o),np.stack([u,vv],-1),'Body')
            solid(boxr((0,.62,zc_),(.98,.14,(zb-za)/2-.3),.3),'dark')
        for sd in (-1,1): solid(boxr((sd*.98,.60,ZL(742)),(.16,.24,ZL(832)-ZL(742)),.25),'steel')
        solid(boxr((0,.44,L/2-.62),(1.12,.16,.36),.6),'grey')
        for sd in (-1,1): solid(boxr((sd*.9,.30,L/2-.62),(.1,.2,.1),.3),'dark')
    car(9.55-L/2,1,'front',False); car(9.55-L*1.5-.42,-1,'rear',True)
    # single-arm pantograph on the second car
    z=-8.2; y=ytop+RAIL+.12
    def bar(p,q,r=.035,n='steel'):
        p,q=np.array(p,float),np.array(q,float); d=q-p; l=np.linalg.norm(d); d/=l; a=np.cross(d,[1,0,0]) if abs(d[0])<.9 else np.cross(d,[0,1,0]); a/=np.linalg.norm(a); b=np.cross(d,a); t=np.linspace(0,2*np.pi,7); C=np.outer(np.cos(t),a)*r+np.outer(np.sin(t),b)*r; P=orient(grid_tris(np.array([p+C,q+C])),(p+q)/2); M.add(P,sw(P,n),'Body')
    P=boxr((0,y+.05,z),(.5,.07,.7),.4); M.add(P,sw(P,'grey'),'Body')
    for x in (-.34,.34): bar((x,y+.1,z-.5),(x*.6,y+.75,z+.55)); bar((x*.6,y+.75,z+.55),(x*.9,y+1.45,z-.35))
    P=boxr((0,y+1.5,z-.35),(.86,.035,.12),.5); M.add(P,sw(P,'dark'),'Body')
    T,U,part=M.out(); return T,U,part,at,R
if __name__=='__main__':
    T,UV,part,at,R=build(); print(len(T),T.reshape(-1,3).min(0).round(2),T.reshape(-1,3).max(0).round(2)); N,_=vnormals(T,50)
    save('train',at,False)
    a=[raster(T,UV,at,y,p,(760,430),N=N,dist=d,target=t) for y,p,d,t in ((205,8,24,(0,2,0)),(180,3,14,(0,2,4)),(14,9,30,(0,2,-2)),(270,2,34,(0,2,0)))]
    Image.fromarray(np.vstack([np.hstack(a[:2]),np.hstack(a[2:])])).save(W+'train.jpg',quality=90)
