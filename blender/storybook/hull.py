from paint import *
from views import fg
class Mesh:
    """triangle soup with per-corner uv, grouped by part name"""
    def __init__(s): s.v=[];s.uv=[];s.part=[];s.n=0
    def add(s,P,UV,part): # P (k,3,3) UV (k,3,2)
        s.v.append(np.asarray(P,np.float64)); s.uv.append(np.asarray(UV,np.float64)); s.part+= [part]*len(P)
    def out(s): return np.concatenate(s.v),np.concatenate(s.uv),np.array(s.part)
def curve(mask,axis):
    """first/last true index along axis for each line"""
    m=mask if axis==0 else mask.T; any_=m.any(0); a=np.argmax(m,0).astype(float); b=(m.shape[0]-np.argmax(m[::-1],0)).astype(float); a[~any_]=np.nan; b[~any_]=np.nan; return a,b
def sm(c,s):
    c=np.asarray(c,float); i=np.arange(len(c)); ok=~np.isnan(c); c=np.interp(i,i[ok],c[ok]); return nd.gaussian_filter1d(c,s,mode='nearest')
def open_(m,k):
    """opening with a disc, keeps large rounded shapes only"""
    e=cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(k,k)); p=np.pad(m.astype(np.uint8),k); return cv2.morphologyEx(p,cv2.MORPH_OPEN,e)[k:-k,k:-k]>0
def ringpts(yb,yt,h,n,flatb=.0):
    """half profile from bottom centre to top centre, n points; h(y)->half width"""
    ys=np.linspace(yb,yt,60); xs=h(ys); P=np.vstack([[0,yb],np.c_[xs,ys],[0,yt]])
    d=np.r_[0,np.cumsum(np.hypot(*np.diff(P,axis=0).T))]; t=np.linspace(0,d[-1],n); return np.c_[np.interp(t,d,P[:,0]),np.interp(t,d,P[:,1])]
def loft(zs,prof,n):
    """grid of points rings x (2n-1) going round from bottom centre over +x side to top to -x side"""
    G=[]
    for z in zs:
        p=prof(z); L=p.copy(); R=p[::-1][1:].copy(); R[:,0]*=-1; ring=np.vstack([L,R]); G.append(np.c_[ring[:,0],ring[:,1],np.full(len(ring),z)])
    return np.array(G)
def grid_tris(G,flip=False):
    a=G[:-1,:-1];b=G[:-1,1:];c=G[1:,1:];d=G[1:,:-1]
    T=np.concatenate([np.stack([a,b,c],2).reshape(-1,3,3),np.stack([a,c,d],2).reshape(-1,3,3)])
    if flip: T=T[:,::-1]
    ar=np.linalg.norm(np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]),axis=1); return T[ar>1e-9]
def vnormals(T,ang=50,weld=1e-4):
    """smooth corner normals with crease angle"""
    fn=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]); L=np.linalg.norm(fn,axis=1,keepdims=True); fu=fn/np.maximum(L,1e-12)
    key=np.round(T.reshape(-1,3)/weld).astype(np.int64); _,inv=np.unique(key,axis=0,return_inverse=True); inv=inv.ravel()
    order=np.argsort(inv); N=np.zeros((len(inv),3)); face=np.repeat(np.arange(len(T)),3); c=np.cos(np.radians(ang))
    st=np.r_[0,np.where(np.diff(inv[order]))[0]+1,len(order)]
    for i in range(len(st)-1):
        idx=order[st[i]:st[i+1]]; f=face[idx]; M=fu[f]@fu[f].T; w=(M>c)*L[f].T; N[idx]=w@fu[f]
    N/=np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-12); return N.reshape(-1,3,3),fu
def raster(T,UV,tex,yaw,pitch,size=(480,360),dist=None,fov=35,target=None,N=None,ao=None,ink=.012,bg=(150,205,240),light=(.45,.8,-.4)):
    """small software renderer for checking models without any render queue"""
    w,h=size; c=T.reshape(-1,3); tgt=(c.min(0)+c.max(0))/2 if target is None else np.array(target); R=np.linalg.norm(c.max(0)-c.min(0))/2
    dist=dist or R/np.tan(np.radians(fov/2))*.72*max(1,h/w)
    y,p=np.radians(yaw),np.radians(pitch); f=np.array([np.sin(y)*np.cos(p),-np.sin(p),np.cos(y)*np.cos(p)]); eye=tgt-f*dist
    r=np.cross(f,[0,1,0]); r/=np.linalg.norm(r); u=np.cross(r,f); foc=h/2/np.tan(np.radians(fov/2))
    img=np.zeros((h,w,3),np.float32); img[:]=bg; Z=np.full((h,w),1e9)
    if N is None: N,_=vnormals(T)
    l=np.array(light,float); l/=np.linalg.norm(l); th,tw=tex.shape[:2]
    def draw(V,Nn,uv,col,aoo=None,cull=1):
        d=V-eye; X=d@r; Y=d@u; D=d@f; sx=w/2+foc*X/D; sy=h/2-foc*Y/D
        A=(sx[:,1]-sx[:,0])*(sy[:,2]-sy[:,0])-(sx[:,2]-sx[:,0])*(sy[:,1]-sy[:,0])
        for i in np.where((A*cull<-1e-6)&(D.min(1)>.05))[0]:
            x0,x1=int(max(0,sx[i].min())),int(min(w-1,sx[i].max()+1)); y0,y1=int(max(0,sy[i].min())),int(min(h-1,sy[i].max()+1))
            if x1<x0 or y1<y0: continue
            gx,gy=np.meshgrid(np.arange(x0,x1+1)+.5,np.arange(y0,y1+1)+.5)
            b1=((gx-sx[i,0])*(sy[i,2]-sy[i,0])-(sx[i,2]-sx[i,0])*(gy-sy[i,0]))/A[i]; b2=((sx[i,1]-sx[i,0])*(gy-sy[i,0])-(gx-sx[i,0])*(sy[i,1]-sy[i,0]))/A[i]; b0=1-b1-b2
            m=(b0>=-1e-3)&(b1>=-1e-3)&(b2>=-1e-3)
            if not m.any(): continue
            iz=b0/D[i,0]+b1/D[i,1]+b2/D[i,2]; zz=1/iz; zb=Z[y0:y1+1,x0:x1+1]; m&=zz<zb
            if not m.any(): continue
            if col is None:
                pu=(b0*uv[i,0,0]/D[i,0]+b1*uv[i,1,0]/D[i,1]+b2*uv[i,2,0]/D[i,2])*zz; pv=(b0*uv[i,0,1]/D[i,0]+b1*uv[i,1,1]/D[i,1]+b2*uv[i,2,1]/D[i,2])*zz
                c=tex[np.clip((pv*th).astype(int),0,th-1),np.clip((pu*tw).astype(int),0,tw-1)]
                k=c[...,3]>100 if tex.shape[2]==4 else np.ones(m.shape,bool); m&=k
                nn=b0[...,None]*Nn[i,0]+b1[...,None]*Nn[i,1]+b2[...,None]*Nn[i,2]; nl=nn@l; s=np.clip((nl+.25)/.5,0,1); s=s*s*(3-2*s); sh=.70+.34*s
                if aoo is not None: sh=sh*(b0*aoo[i,0]+b1*aoo[i,1]+b2*aoo[i,2])
                c=c[...,:3]*sh[...,None]
            else: c=np.broadcast_to(np.float32(col),m.shape+(3,))
            zb[m]=zz[m]; img[y0:y1+1,x0:x1+1][m]=c[m]
    draw(T,N,UV,None,ao)
    if ink: draw(T+N*ink*dist/6,N,UV,(20,38,74),cull=-1)
    return np.clip(img,0,255).astype(np.uint8)
