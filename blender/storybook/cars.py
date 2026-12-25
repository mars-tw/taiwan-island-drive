from hull import *
import sys
CFG={
 'coupe':dict(sliver=[(430,154),(435,147),(447,144),(556,214),(556,220),(523,226),(508,214),(462,178)],sheet='car_views',L=4.75,W=2.16,H=1.74,side=(42,131,767,411),top=(815,95,1492,459),front=(123,542,666,929),rear=(890,546,1403,929),hue=191,
   wheels=[(191,338,72),(603,338,72)],yb=377,gf=(425,560),gr=(80,262),froof=542,rroof=546,mir=(1213,470,655)),
 'rally':dict(sliver=[(430,151),(435,140),(447,141),(556,214),(550,223),(533,221),(486,189)],sheet='rally_views',L=4.45,W=2.12,H=1.82,side=(48,108,757,425),top=(825,98,1487,458),front=(136,541,651,929),rear=(897,541,1388,930),hue=168,
   wheels=[(170,352,72),(596,352,72)],yb=382,gf=(395,540),gr=(80,170),cap=[(48,250),(66,232),(84,214),(154,164),(185,150)],froof=541,rroof=560,mir=(1240,470,663)),
 'suv':dict(sliver=[(442,140),(451,133),(463,134),(536,225),(531,230),(508,230),(475,188)],sheet='suv_views',L=4.4,W=2.2,H=2.02,side=(70,59,711,451),top=(815,87,1478,466),front=(157,507,627,954),rear=(905,519,1373,954),hue=166,
   wheels=[(202,384,68),(580,384,68)],yb=392,gf=(430,520),gr=(70,150),roof=122,froof=580,rroof=546,mir=(1218,470,710)),
 'van':dict(sliver=[(571,167),(577,160),(588,163),(649,249),(632,256),(600,214)],sheet='van_views',L=4.75,W=2.16,H=2.5,side=(52,57,681,439),top=(816,88,1486,458),front=(141,518,608,952),rear=(915,518,1373,954),hue=176,huew=17,
   wheels=[(186,384,56),(528,384,56)],yb=404,gf=(470,620),gr=(52,110),froof=518,rroof=518,mir=(1322,470,742)),
}
AW,AH=1536,1024
def atlas(c):
    g=load(c['sheet']); m=fg(g); m=nd.binary_fill_holes(m)
    rgba=np.dstack([g,nd.binary_erosion(m,iterations=2)*255.]); x0,y0,x1,y1=c['side']
    # the thin slice of windscreen seen from the side would leave ticks along the pillar: paint it as body
    mk=np.zeros(m.shape,np.float32); cv2.fillPoly(mk,[np.array(c['sliver'],np.int32)],1.); body=np.median(g[int(y1-(y1-y0)*.45):int(y1-(y1-y0)*.35),int(x0+(x1-x0)*.45):int(x0+(x1-x0)*.55)].reshape(-1,3),0); mk=cv2.GaussianBlur(mk,(0,0),1.)[...,None]; rgba[...,:3]=rgba[...,:3]*(1-mk)+body*mk; rgba[...,3]=np.maximum(rgba[...,3],(mk[...,0]>.5)*255)
    wheel=[]
    for cx,cy,r in c['wheels']:
        yy,xx=np.mgrid[0:1024,0:1536]; d=np.hypot(xx-cx,yy-cy); w=rgba[cy-r-2:cy+r+2,cx-r-2:cx+r+2].copy(); w[...,3]=np.clip((r-d[cy-r-2:cy+r+2,cx-r-2:cx+r+2])*255,0,255); wheel.append(w)
        rgba[d<r*1.13]=(17,27,48,255)
        ring=(d>=r*1.13)&(d<r*1.13+4)&(yy<c['yb']); rgba[ring]=(20,34,66,255)
    at=np.zeros((AH,AW,4),np.float32); R={}
    def put(n,im,x,y): h,w=im.shape[:2]; at[y:y+h,x:x+w]=im; R[n]=(x,y,w,h)
    cut=lambda k:rgba[c[k][1]:c[k][3],c[k][0]:c[k][2]].copy()
    put('side',cut('side'),12,12); put('top',cut('top'),R['side'][2]+40,12)
    yb=max(R['side'][3],R['top'][3])+40
    put('front',cut('front'),12,yb); put('rear',cut('rear'),R['front'][2]+40,yb); xw=R['front'][2]+R['rear'][2]+70
    put('wheel',wheel[0],xw,yb)
    at=bleed(at)
    # paint mask: how much of the pixel is body paint (kept in alpha), paint shading kept relative to the reference paint
    hsv=cv2.cvtColor((at[...,:3]/255).astype(np.float32),cv2.COLOR_RGB2HSV); dh=np.abs((hsv[...,0]-c['hue']+180)%360-180)
    hw_=c.get('huew',34); k=np.clip((hw_-dh)/(hw_*.35),0,1)*np.clip((hsv[...,1]-.3)/.18,0,1)*np.clip((hsv[...,2]-.22)/.2,0,1)
    k[R['wheel'][1]-6:R['wheel'][1]+R['wheel'][3]+6,xw-6:]=0
    sat=k>.95; ref=np.median(at[...,:3][sat],0); print('paint ref',ref)
    at[...,3]=k*255
    sw={'paint':(*ref,255),'dark':(24,38,72,0),'tyre':(38,42,58,0),'cream':(250,236,200,0),'glass':(52,70,104,0),'metal':(150,164,184,0),'gold':(222,190,130,0)}
    for i,(n,v) in enumerate(sw.items()): x,y=xw+i%4*36,yb+R['wheel'][3]+20+i//4*36; at[y:y+30,x:x+30]=v; R[n]=(x+12,y+12,6,6)
    return at,R,ref
def build(n):
    c=CFG[n]; at,R,ref=atlas(c); g=load(c['sheet']); m=nd.binary_fill_holes(fg(g))
    x0,y0,x1,y1=c['side']; roof=c.get('roof',y0); sx=c['L']/(x1-x0); sy=c['H']/(y1-roof); xm=(x0+x1)/2
    zof=lambda px:(px-xm)*sx; yof=lambda py:(y1-py)*sy; pxz=lambda z:z/sx+xm; pyy=lambda y:y1-y/sy
    o=open_(m[y0:y1,x0:x1],60); t,b=curve(o,0); t=t+y0
    if 'roof' in c: t=np.maximum(t,roof)
    if 'cap' in c: cx,cy=np.array(c['cap']).T; xs=np.arange(x0,x1); t=np.maximum(t,np.where(xs<=cx[-1],np.interp(xs,cx,cy),0))
    yt=sm(yof(t),4)
    tx0,ty0,tx1,ty1=c['top']; o=open_(m[ty0:ty1,tx0:tx1],70); a,b2=curve(o,0); hw=(b2-a)/2; hw=np.nan_to_num(hw,nan=0); hw=nd.gaussian_filter1d(hw,2); hw=hw/hw.max()*c['W']/2; ky=c['W']/((np.nanmax(b2-a))); tcy=np.nanmedian((a+b2)/2)+ty0
    wtop=lambda z:np.interp((z/c['L']+.5)*len(hw),np.arange(len(hw)),hw)
    fx0,fy0,fx1,fy1=c['front']; o=open_(m[fy0:fy1,fx0:fx1],90); a,b3=curve(o,1); fw=sm((b3-a)/2,5); fr=c['froof']-fy0; fxc=np.nanmedian((a+b3)/2)+fx0; fwn=fw/fw.max()
    f=lambda y:np.interp(np.clip((fy1-fy0)-np.asarray(y)/c['H']*((fy1-fy0)-fr),0,len(fw)-1),np.arange(len(fw)),fwn)
    kfx=c['W']/2/fw.max()
    ybody=yof(c['yb'])
    zs=np.concatenate([[-.5,-.497,-.49,-.478,-.462],np.linspace(-.44,.44,39),[.462,.478,.49,.497,.5]])*c['L']
    YT=lambda z:np.interp(pxz(z)-x0,np.arange(len(yt)),yt)
    def prof(z):
        top=YT(z); w=wtop(z); e=min(1,(c['L']/2-abs(z))/.16); yb_=ybody+.10*(1-np.sqrt(max(0,1-(1-e)**2)))
        r=min(.17,(top-yb_)*.45); rb=.09
        def h(y):
            k=np.clip((y-(top-r))/r,0,1); kb=np.clip(((yb_+rb)-y)/rb,0,1); return w*f(y)*(1-.42*k**2.6)*(1-.12*kb**2)
        return ringpts(yb_,top,h,17)
    G=loft(zs,prof,17); T=grid_tris(G)
    # caps
    for ring,fl in ((G[0],True),(G[-1],False)):
        cc=ring.mean(0); P=np.stack([np.broadcast_to(cc,(len(ring)-1,3)),ring[:-1],ring[1:]],1); T=np.concatenate([T,P[:,::-1] if fl else P])
    # winding check: outward
    cen=T.mean(1); fn=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]); outw=(fn*np.c_[cen[:,0],cen[:,1]-.7,cen[:,2]*.25]).sum(1)
    if np.median(outw)<0: T=T[:,::-1]
    N,fu=vnormals(T,60)
    M=Mesh(); e=5
    def uvr(name,px,py): r=R[name]; o=c[name]; return np.stack([(r[0]+np.clip(px-o[0],e,r[2]-e))/AW,(r[1]+np.clip(py-o[1],e,r[3]-e))/AH],-1)
    rx0,ry0,rx1,ry1=c['rear']; o=open_(m[ry0:ry1,rx0:rx1],90); a,b4=curve(o,1); rfw=np.nanmax(b4-a)/2; rxc=np.nanmedian((a+b4)/2)+rx0
    def proj(P,view):
        X,Y,Z=P[...,0],P[...,1],P[...,2]
        if view=='side': return uvr('side',pxz(Z*.99),pyy(Y))
        if view=='top': return uvr('top',tx0+(Z/c['L']+.5)*(tx1-tx0),tcy-X/ky)
        if view=='front': return uvr('front',fxc+X/kfx,fy1-Y/c['H']*(fy1-c['froof']))
        if view=='rear': return uvr('rear',rxc-X/(c['W']/2/rfw),ry1-Y/c['H']*(ry1-c['rroof']))
    zc=T[...,2].mean(1); nx,ny,nz=np.abs(fu[:,0]),fu[:,1],fu[:,2]; pz=pxz(zc)
    # classify by the softened surface direction so neighbouring triangles agree and the picture edges stay clean
    sn,_=vnormals(T,180); C=T.mean(1); from_=sn.mean(1); from scipy.spatial import cKDTree
    tr_=cKDTree(C*np.array([1,1,1.])); _,ix=tr_.query(C,k=9); sm_=from_[ix].mean(1); sm_/=np.linalg.norm(sm_,axis=1,keepdims=True); sx_,sy_,sz_=np.abs(sm_[:,0]),sm_[:,1],sm_[:,2]
    gf=(pz>c['gf'][0])&(pz<c['gf'][1])&(T[...,1].mean(1)>c['H']*.5); gr=(pz>c['gr'][0])&(pz<c['gr'][1])
    view=np.full(len(T),'side',object)
    isf=(nz>nx*1.05); isr=(-nz>nx*1.05)
    view[isf]='front'; view[isr]='rear'
    tp=(ny>.84)&(ny>nx*1.5); view[tp]='top'
    ax=np.abs(T[...,0].mean(1)); top_w=wtop(zc)*f(T[...,1].mean(1)); wf=gf&(sz_>.16)&(ax<top_w*.93); view[gf&~wf&(ny<.84)]='side'; view[wf]='front'; wr=gr&(sz_<-.12)&(ax<top_w*.93)&(T[...,1].mean(1)>c['H']*.42); view[gr&~wr&(ny<.84)&(T[...,1].mean(1)>c['H']*.62)]='side'; view[wr]='rear'
    ym=T[...,1].mean(1)
    if n=='van': view[(ny>.6)&(ym>c['H']*.82)]='cream'; view[(nz>.18)&(zc>c['L']*.3)&(ym<c['H']*.8)]='front'
    if n=='suv': view[(ny>.84)&(ym>c['H']*.9)]='paint'
    view[ny<-.6]='under'
    for v in ('side','top','front','rear'):
        k=view==v
        if k.any(): M.add(T[k],proj(T[k],v),'Body')
    sw=lambda P,name:np.broadcast_to(np.array([(R[name][0]+3)/AW,(R[name][1]+3)/AH]),P.shape[:2]+(2,))
    k=view=='under'; M.add(T[k],sw(T[k],'dark'),'Body')
    for q in ('cream','paint'):
        k=view==q
        if k.any(): M.add(T[k],sw(T[k],q),'Body')
    def solid(P,name,part='Body'): M.add(P,sw(P,name),part)
    # mirrors
    mz=((c['mir'][0]-tx0)/(tx1-tx0)-.5)*c['L']; my=(fy1-c['mir'][2])/(fy1-c['froof'])*c['H']; mw=wtop(mz)*float(f(my))
    for s in (-1,1):
        solid(ell((s*(mw+.17),my+.01,mz),(.155,.105,.085)),'dark' if n in('suv','van') else 'paint'); solid(boxr((s*(mw+.03),my-.05,mz),(.12,.035,.035)),'dark')
    P=[]
    if n=='coupe':
        z=zof(82); y=yof(209); solid(slab(z-.17,z+.15,.84,y-.01,y+.045,.05),'paint'); solid(slab(z-.172,z-.13,.80,y-.022,y-.006,.02),'dark')
        for s in (-1,1): solid(boxr((s*.55,y-.09,z+.05),(.05,.07,.1)),'dark')
    if n=='rally':
        z=zof(104); y=yof(140); solid(slab(z-.17,z+.17,.84,y-.012,y+.035,.03),'paint')
        for s in (-1,1): solid(boxr((s*.85,y-.01,z),(.022,.085,.2)),'paint'); solid(boxr((s*.5,y-.13,z+.1),(.03,.14,.07)),'dark')
        q=slab(zof(585),zof(650),.24,YT(zof(615))-.02,YT(zof(615))+.085,.05); solid(q,'paint')
    if n=='suv':
        yr=c['H']; zr0,zr1=zof(150),zof(400)
        for s in (-1,1): solid(boxr((s*.68,yr+.09,(zr0+zr1)/2),(.035,.035,(zr1-zr0)/2)),'dark'); [solid(boxr((s*.68,yr+.04,zr0+(zr1-zr0)*q),(.03,.06,.03)),'dark') for q in (.05,.5,.95)]
        for q in (0,.33,.66,1): solid(boxr((0,yr+.09,zr0+(zr1-zr0)*q),(.68,.028,.028)),'dark')
        for x in (-.46,0,.46):
            solid(disc_cyl((x,yr+.24,zr1-.02),.155,.12,'z',20)[0],'dark'); D=disc_cyl((x,yr+.24,zr1+.005),.118,.13,'z',20)[1]; solid(D,'cream')
        # spare wheel
        side,capz=disc_cyl((0,.98,-c['L']/2-.06),.42,.13,'z',28,back=True); solid(side,'tyre'); M.add(capz,proj(capz,'rear'),'Body')
    # wheels, own pivots
    wr_=R['wheel']; 
    piv={}
    for (cx,cy,r),fr_ in zip(c['wheels'],('R','F')):
        for s,l in ((-1,'L'),(1,'R')):
            rad=(y1-cy)*sy; z=zof(cx); xx=s*(wtop(z)-.10); nm=f'Wheel{fr_}{l}'; piv[nm]=(xx,rad,z)
            tread,face=wheel3(rad,.27,s)
            M.add(tread+np.array(piv[nm]),sw(tread,'tyre'),nm); f_=face
            u=(wr_[0]+wr_[2]/2+f_[...,2]/rad*(wr_[2]/2-3))/AW; v=(wr_[1]+wr_[3]/2-f_[...,1]/rad*(wr_[3]/2-3))/AH; M.add(f_+np.array(piv[nm]),np.stack([u,v],-1),nm)
    T,UV,part=M.out(); return T,UV,part,at,R,piv,ref
def orient(P,c):
    fn=np.cross(P[:,1]-P[:,0],P[:,2]-P[:,0]); bad=((P.mean(1)-np.array(c))*fn).sum(1)<0; P=P.copy(); P[bad]=P[bad][:,::-1]; return P
def ell(c,r,nu=14,nv=9):
    u=np.linspace(0,2*np.pi,nu+1); v=np.linspace(-np.pi/2,np.pi/2,nv+1); V,U=np.meshgrid(v,u,indexing='ij'); G=np.stack([np.cos(V)*np.cos(U)*r[0],np.sin(V)*r[1],np.cos(V)*np.sin(U)*r[2]],-1)+np.array(c); return orient(grid_tris(G),c)
def boxr(c,h,b=.35):
    """box with chamfered edges; h = half sizes"""
    from scipy.spatial import ConvexHull
    h=np.array(h,float); k=min(h)*b; pts=[]
    for sx in (-1,1):
        for sy in (-1,1):
            for sz in (-1,1):
                for ax in range(3):
                    p=np.array([sx*h[0],sy*h[1],sz*h[2]]); q=np.array([sx,sy,sz])*k; q[ax]=0; pts.append(p-q)
    pts=np.array(pts); H=ConvexHull(pts); return orient(pts[H.simplices]+np.array(c),c)
def slab(z0,z1,hx,y0,y1,r):
    return boxr((0,(y0+y1)/2,(z0+z1)/2),(hx,(y1-y0)/2,(z1-z0)/2),.8)
def wing_uv(P,proj):
    fn=np.cross(P[:,1]-P[:,0],P[:,2]-P[:,0]); fn/=np.linalg.norm(fn,axis=1,keepdims=True); U=proj(P,'top'); k=fn[:,2]<-.6; Q=P.copy(); U[k]=proj(P[k],'rear'); return U
def disc_cyl(c,r,d,axis='z',n=24,back=False):
    t=np.linspace(0,2*np.pi,n+1); C=np.c_[np.cos(t),np.sin(t)]*r; k=.82
    rings=[(-d,k),(-d*.6,1),(d*.6,1),(d,k)]; G=np.array([np.c_[C*q,np.full(n+1,z)] for z,q in rings]); side=grid_tris(G)
    z=-d if back else d; cc=np.array([0,0,z]); P=np.stack([np.broadcast_to(cc,(n,3)),np.c_[C[:-1]*k,np.full(n,z)],np.c_[C[1:]*k,np.full(n,z)]],1)
    return orient(side+np.array(c),c),orient(P+np.array(c),c)
def wheel3(r,w,s,n=28):
    t=np.linspace(0,2*np.pi,n+1); C=np.c_[np.cos(t),np.sin(t)]
    rg=[(-w/2,.86),(-w/2+.03,.97),(-w/4,1),(w/4,1),(w/2-.03,.97),(w/2,.86)]; G=np.array([np.c_[np.full(n+1,x),C*r*q] for x,q in rg]); tr=orient(grid_tris(G),(0,0,0))
    # face disc slightly dished: rings on the outer side
    x=s*w/2; F=[]; q0=np.array([np.c_[np.full(n+1,x*(1 if q>.6 else .82)),C*r*q] for q in (.0,.32,.6,.66,.86)]); fc=grid_tris(q0); fc=orient(fc,(-s*5,0,0))
    ib=orient(np.stack([np.broadcast_to([-x,0,0],(n,3)),np.c_[np.full(n,-x),C[:-1]*r*.86],np.c_[np.full(n,-x),C[1:]*r*.86]],1),(0,0,0))
    return np.concatenate([tr,ib]),fc
if __name__=='__main__':
    names=sys.argv[1:] or list(CFG); rows=[]
    for n in names:
        T,UV,part,at,R,piv,ref=build(n); print(n,len(T),'tris',T.reshape(-1,3).min(0).round(2),T.reshape(-1,3).max(0).round(2))
        tex=at.copy(); tex[...,3]=255; N,_=vnormals(T,55)
        rows.append(np.hstack([raster(T,UV,tex,y,p,(520,400),N=N) for y,p in ((208,12),(18,16),(0,24),(90,6))]))
    Image.fromarray(np.vstack(rows)).save(W+'cars.jpg',quality=90)
