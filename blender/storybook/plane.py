from hull import *
from cars import boxr,ell,disc_cyl,wheel3,orient
AW,AH=1536,768
SIDE=FRONT=REAR=TOP=None
def atlas():
    from views import boxes
    global SIDE,FRONT,REAR,TOP
    g=load('plane_body'); m=nd.binary_fill_holes(fg(g)); b=sorted(boxes(m),key=lambda q:(q[1]>480,q[0])); SIDE,FRONT,TOP,REAR=[tuple(map(int,q)) for q in b]
    A=np.dstack([g,nd.binary_erosion(m,iterations=2)*255.]); g2=load('plane_views'); m2=nd.binary_fill_holes(fg(g2)); B=np.dstack([g2,nd.binary_erosion(m2,iterations=2)*255.])
    at=np.zeros((AH,AW,4),np.float32); R={}
    def put(n,src,b,x,y): im=src[b[1]:b[3],b[0]:b[2]]; h,w=im.shape[:2]; at[y:y+h,x:x+w]=im; R[n]=(x,y,w,h)
    put('side',A,SIDE,10,10); put('top',A,TOP,10,330); put('front',A,FRONT,620,10); put('rear',A,REAR,910,10)
    # wing: the port half in the plan view is unobstructed; keep the whole blade
    put('wing',B,(383,476,499,960),1200,10); put('tail',B,(102,597,192,836),1340,10); put('fin',B,(114,62,266,268),620,350); put('spat',B,(362,362,484,424),800,350)
    # the body crosses the middle of the wing and tail in the drawing: rebuild those rows from clean wing rows
    def bridge(n,k,d):
        x,y,w,h=R[n]; c=y+h//2; a_=at[c-k-d:c-k,x:x+w].mean(0); b_=at[c+k:c+k+d,x:x+w].mean(0); t_=np.linspace(0,1,2*k)[:,None,None]; at[c-k:c+k,x:x+w]=a_*(1-t_)+b_*t_
    bridge('wing',92,6); bridge('tail',44,4)
    # the side drawing also carries an eye; the face belongs to the front drawing only, so glaze it over
    x,y,w,h=R['side']; ox,oy=x-SIDE[0],y-SIDE[1]; poly=np.array([(532,170),(560,164),(590,186),(618,236),(606,262),(560,278),(532,276),(529,220)])+[ox,oy]
    mk=np.zeros(at.shape[:2],np.uint8); cv2.fillPoly(mk,[poly.astype(np.int32)],1); lum=at[...,:3].mean(2); yy=np.arange(at.shape[0])[:,None]; gl=np.float32([118,206,246])+(np.clip((yy-oy-164)/114,0,1)[...,None]*np.float32([52,22,6])); wl=cv2.GaussianBlur(mk.astype(np.float32),(0,0),1.2)[...,None]; at[...,:3]=at[...,:3]*(1-wl)+gl*wl
    x,y,w,h=R['fin']; at[y+h-26:y+h,x:x+w]=cv2.resize(at[y+h-40:y+h-28,x:x+w],(w,26))
    at=bleed(at)
    for i,(n,v) in enumerate({'yellow':(252,206,14),'blue':(20,96,190),'dark':(40,48,84),'navy':(24,34,66),'steel':(120,128,146),'cream':(250,240,214),'orange':(240,150,20)}.items()):
        X,Y=940+i%5*36,350+i//5*36; at[Y:Y+30,X:X+30,:3]=v; R[n]=(X+12,Y+12,6,6)
    at[...,3]=255; return at,R
def build():
    at,R=atlas(); M=Mesh(); g=load('plane_body'); m=nd.binary_fill_holes(fg(g))
    Lf,Hf,Wf=6.4,2.86,2.46; Y0=.98; Z1=3.2
    x0,y0,x1,y1=SIDE; o=m[y0:y1,x0:x1]; t,b=curve(o,0); s=Lf/(x1-x0); sy=Hf/(y1-y0)
    yt=sm((y1-y0-t)*sy,3)+Y0; yb=sm((y1-y0-b)*sy,3)+Y0; uq=np.linspace(0,1,len(yt)); yt=yt-.05*Hf*np.exp(-((uq-.885)/.045)**2)*1.0
    tx0,ty0,tx1,ty1=TOP; a,b=curve(m[ty0:ty1,tx0:tx1],0); hw=sm((b-a)/2,3); hw=hw/hw.max()*Wf/2; tyc=(ty0+ty1)/2
    fx0,fy0,fx1,fy1=FRONT; a,b=curve(m[fy0:fy1,fx0:fx1],1); fw=(b-a)/2; fw/=fw.max()
    q=lambda z:(z-(Z1-Lf))/Lf
    I=lambda arr,z:np.interp(np.clip(q(z),0,1)*(len(arr)-1),np.arange(len(arr)),arr)
    sw=lambda P,n:np.broadcast_to(np.array([(R[n][0]+3)/AW,(R[n][1]+3)/AH]),P.shape[:2]+(2,))
    def solid(P,n,part='Body'): M.add(P,sw(P,n),part)
    e=5
    def uv(n,px,py): r=R[n]; return np.stack([(r[0]+np.clip(px,e,r[2]-e))/AW,(r[1]+np.clip(py,e,r[3]-e))/AH],-1)
    u=np.concatenate([[0,.002,.006,.014,.026,.042],np.linspace(.065,.93,34),[.952,.970,.983,.992,.9975,1]]); zs=Z1-Lf+u*Lf
    def prof(z):
        top,bot,w=I(yt,z),I(yb,z),I(hw,z); 
        def h(y):
            k=np.clip((y-bot)/max(top-bot,1e-3),0,1); base=np.interp((1-k)*(len(fw)-1),np.arange(len(fw)),fw); el=np.sqrt(np.clip(1-(2*k-1)**2,0,1)); return w*(base*.75+el*.25)
        return ringpts(bot,max(top,bot+.02),h,17)
    T=grid_tris(loft(zs,prof,17)); T=orient(T,(0,2.2,.3)) if False else T
    fn=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]); c=T.mean(1)
    if np.median((fn*np.c_[c[:,0],c[:,1]-2.3,c[:,2]*.1]).sum(1))<0: T=T[:,::-1]
    _,fu=vnormals(T); nx,ny,nz=np.abs(fu[:,0]),fu[:,1],fu[:,2]; c=T.mean(1); qq=q(c[:,2])
    v=np.full(len(T),'side',object); v[(ny>.80)&((qq<.74)|(qq>.89))]='top'; v[(nz>.30)&(nz>nx*.62)&(qq>.68)]='front'; v[(qq>=.74)&(qq<=.89)&(ny>-.2)&(nx<.86)]='front'; v[(nz<-.55)&(qq<.1)|(qq<.012)]='end'; k=v=='end'; solid(T[k],'yellow')
    for k_,f in (('side',lambda P:uv('side',q(P[...,2])*(x1-x0),(y1-y0)-(P[...,1]-Y0)/sy)),('top',lambda P:uv('top',q(P[...,2])*(tx1-tx0),(ty1-ty0)/2-P[...,0]/(Wf/2)*(ty1-ty0)/2)),('front',lambda P:uv('front',(fx1-fx0)/2+P[...,0]/(Wf/2)*(fx1-fx0)/2,(fy1-fy0)*(1-np.interp((P[...,1]-Y0)/Hf,[0,.625,1],[0,.545,1]))))):
        k=v==k_; M.add(T[k],f(T[k]),'Body')
    # blades: wing, tailplane, fin.  rows of the drawing give the chord at every span station
    def blade(n,span,chord_m,thick,place,na=18,ns=30,split=None,rows=None,flat=1.0):
        X,Y,w,h=R[n]; al=at_mask[Y:Y+h,X:X+w]; lo,hi=curve(al,1); lo=sm(lo,2); hi=sm(hi,2); y0_,y1_=rows or (0,h-1)
        a=np.linspace(0,np.pi,ns); st=(1-np.cos(a))/2; st=np.where((st>.04)&(st<.96),np.linspace(0,1,ns)*.9+st*.1,st); r_=y0_+st*(y1_-y0_)
        th=np.linspace(0,2*np.pi,na+1); G=[];U=[];C=[]
        for r in r_:
            l_,h_=np.interp(r,np.arange(h),lo),np.interp(r,np.arange(h),hi); c_=(1-np.cos(th))/2 # 0 rear .. 1 nose
            px=l_+9+c_*(h_-l_-18); k=min(1,(h_-l_)/(hi-lo).max()); tt=thick*k**.7*np.sin(th)*(.55+.45*np.sqrt(np.clip(c_,0,1)))*1.15
            G.append(place((r-(h-1)/2)/(h-1)*span,(l_+c_*(h_-l_)-w/2)/w*chord_m,tt)); U.append(np.c_[(X+px)/AW,np.full(len(px),(Y+np.clip(r,14,h-15))/AH)]); C.append(np.c_[c_,np.full(len(px),r/(h-1))])
        G,U,C=map(np.array,(G,U,C)); T=grid_tris_(G); u_=grid_tris_(U); cc=grid_tris_(C).mean(1); ar=np.linalg.norm(np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]),axis=1)>1e-9; T,u_,cc=T[ar],u_[ar],cc[ar]
        return T,u_,cc
    at_mask=np.zeros((AH,AW),bool)
    g2=load('plane_views'); m2=nd.binary_fill_holes(fg(g2)).copy()
    for n,b in (('wing',(383,476,499,960)),('tail',(102,597,192,836)),('fin',(114,62,266,268))):
        X,Y,w,h=R[n]; mm=m2[b[1]:b[3],b[0]:b[2]].copy(); 
        if n=='wing': mm[160:330]=mm[158]
        if n=='tail': mm[82:158]=mm[78]
        at_mask[Y:Y+h,X:X+w]=mm
    def fixw(T,u):
        fn=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]); return T,u
    wy,wz=Y0+Hf-.30,.52
    P,u_,c=blade('wing',9.9,1.95,.36,lambda sp,ch,t:np.c_[np.full(len(ch),-sp),wy+t+.012*abs(sp)*abs(sp)*.35,wz+ch])
    P,u_=flipfix(P,u_,lambda c_:np.c_[c_[:,0]*0,c_[:,1]-wy,(c_[:,2]-wz)*.05])
    te=c[:,0]<.27; sp=(c[:,1]-.5)*2   # sp<0 : +x side
    for s,nm in ((-1,'Left'),(1,'Right')):
        for r0,r1,k_ in ((.46,.88,'Aileron'),(.27,.45,'Flap')):
            k=te&(sp*s>r0)&(sp*s<r1); M.add(P[k],u_[k],k_+nm); te=te&~k
    done=np.zeros(len(P),bool)
    for s in (-1,1):
        for r0,r1 in ((.46,.88),(.27,.45)): done|=(c[:,0]<.27)&(sp*s>r0)&(sp*s<r1)
    M.add(P[~done],u_[~done],'Body')
    ty,tz=2.62,-2.62
    P,u_,c=blade('tail',4.3,1.25,.17,lambda sp,ch,t:np.c_[np.full(len(ch),-sp),ty+t,tz+ch],ns=20,na=14)
    P,u_=flipfix(P,u_,lambda c_:np.c_[c_[:,0]*0,c_[:,1]-ty,(c_[:,2]-tz)*.05]); k=c[:,0]<.42; M.add(P[k],u_[k],'Elevator'); M.add(P[~k],u_[~k],'Body')
    fy=2.55; fh=2.35
    P,u_,c=blade('fin',fh,1.95,.15,lambda sp,ch,t:np.c_[t,np.full(len(ch),fy+fh/2-sp),-2.25+ch],ns=20,na=14,rows=(1,203))
    P,u_=flipfix(P,u_,lambda c_:np.c_[c_[:,0],c_[:,1]*0,(c_[:,2]+2.25)*.05]); k=c[:,0]*0>1; fz=-2.25+(38-76)/152*1.95; k=P[...,2].max(1)<fz+.06; M.add(P[k],u_[k],'Rudder'); M.add(P[~k],u_[~k],'Body')
    # struts, legs, spats
    def bar(p,q,r,n,sq=1.0):
        p,q=np.array(p,float),np.array(q,float); d=q-p; d/=np.linalg.norm(d); a=np.array([0,0,1.])-d*d[2]; a/=np.linalg.norm(a); b=np.cross(d,a); t=np.linspace(0,2*np.pi,11); C=np.outer(np.cos(t),a)*r*1.7+np.outer(np.sin(t),b)*r; solid(orient(grid_tris(np.array([p+C,q+C])),(p+q)/2),n)
    for s in (-1,1):
        bar((s*1.10,1.95,.75),(s*2.75,wy-.14,.55),.06,'yellow'); bar((s*.72,1.25,.62),(s*1.42,.72,.62),.115,'yellow')
        o=np.array([s*1.5,.62,.62]); P=ell(o,(.27,.27,.60),16,10); nn=np.cross(P[:,1]-P[:,0],P[:,2]-P[:,0]); M.add(P,uv('spat',61+(P[...,2]-o[2])/.60*46,31-(P[...,1]-o[1])/.27*20),'Body')
        tr,fc=wheel3(.36,.24,s,20); solid(tr+np.array([s*1.5,.36,.62]),'navy'); solid(fc+np.array([s*1.5,.36,.62]),'steel')
    bar((0,1.75,-2.55),(0,.95,-2.75),.05,'yellow'); tr,fc=wheel3(.2,.16,1,16); solid(tr+np.array([0,.72,-2.8]),'navy'); solid(fc+np.array([0,.72,-2.8]),'steel')
    # propeller
    py=Y0+(y1-y0-(322-145)*(y1-y0)/280)*sy*1.0; py=Y0+.40*Hf
    pz=Z1; solid(ell((0,py,pz+.10),(.30,.30,.42),16,10),'dark','Propeller')
    solid(disc_cyl((0,py,pz+.0),.36,.06,'z',20)[0],'navy','Propeller')
    for i in range(3):
        an=np.pi/2+i*2*np.pi/3; d=np.array([np.cos(an),np.sin(an),0]); s_=np.array([-np.sin(an),np.cos(an),0]); th=np.linspace(0,2*np.pi,13); G=[]
        rr=[.18,.35,.6,.9,1.12,1.13,1.28,1.38,1.42]; ww=[.07,.12,.17,.19,.175,.175,.15,.10,.02]
        for r,w_ in zip(rr,ww): tw=.5*(1-r/1.5); G.append(np.array([0,py,pz+.12])+d*r+np.outer(np.cos(th)*w_,s_*np.cos(tw)+np.array([0,0,np.sin(tw)]))+np.outer(np.sin(th)*.035,[0,0,1]))
        P=orient(grid_tris(np.array(G)),np.array([0,py,pz+.12])+d*.8); rad=np.linalg.norm(P.mean(1)[:,:2]-[0,py],axis=1); solid(P[rad<1.125],'dark','Propeller'); solid(P[rad>=1.125],'yellow','Propeller')
    T,U,part=M.out(); piv={'Propeller':(0,py,pz+.12),'Rudder':(0,3.6,fz+.05),'Elevator':(0,ty,tz+(.42-.5)*1.25+.0)}
    for s,nm in ((1,'Left'),(-1,'Right')): piv['Aileron'+nm]=(s*3.3,wy,wz-.23*1.95); piv['Flap'+nm]=(s*1.8,wy,wz-.23*1.95)
    return T,U,part,at,R,piv
def grid_tris_(G):
    a=G[:-1,:-1];b=G[:-1,1:];c=G[1:,1:];d=G[1:,:-1]; k=G.shape[2]; return np.concatenate([np.stack([a,b,c],2).reshape(-1,3,k),np.stack([a,c,d],2).reshape(-1,3,k)])
def flipfix(P,u,ref):
    fn=np.cross(P[:,1]-P[:,0],P[:,2]-P[:,0]); k=(fn*ref(P.mean(1))).sum(1)<0; P,u=P.copy(),u.copy(); P[k]=P[k][:,::-1]; u[k]=u[k][:,::-1]; return P,u
if __name__=='__main__':
    T,UV,part,at,R,piv=build(); print(len(T),T.reshape(-1,3).min(0).round(2),T.reshape(-1,3).max(0).round(2),set(part)); N,_=vnormals(T,50); save('aircraft',at,False)
    a=[raster(T,UV,at,y,p,(760,460),N=N) for y,p in ((205,8),(180,3),(16,14),(0,20),(90,3),(10,60))]
    Image.fromarray(np.vstack([np.hstack(a[i:i+2]) for i in (0,2,4)])).save(W+'plane.jpg',quality=90)
