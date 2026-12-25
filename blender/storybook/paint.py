import numpy as np, cv2, json, os
from PIL import Image
from scipy import ndimage as nd
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
W=os.environ.get('STORYBOOK_WORK',str(ROOT/'output/storybook'))+'/'   # scratch folder; needs a build/ folder inside
def load(id): return np.asarray(Image.open(ROOT/f'blender/storybook/sheets/{id}.webp').convert('RGB')).astype(np.float32)
def key(rgb,green=True,t=None):
    """Magenta key with un-mixing. green=True: sheet has no real pinks, every pink pixel is spill.
    green=False: only strongly magenta pixels are background; pinks and purples inside survive."""
    t=(18 if green else 74) if t is None else t
    m=np.minimum(rgb[...,0],rgb[...,2])-rgb[...,1]
    top=np.percentile(m,97); bg=m>top*.86; m0=np.median(m[bg]); M=np.median(rgb[bg],axis=0)
    solid=m>m0*.8; ae=np.clip(1-(m-t)/(m0-t),0,1)
    F=np.clip((rgb-(1-ae[...,None])*M)/np.maximum(ae[...,None],.2),0,255)
    zone=np.ones(m.shape,bool) if green else (nd.binary_dilation(solid,iterations=4)|(ae<1))
    sp=np.clip(np.minimum(F[...,0],F[...,2])-F[...,1]-4,0,None)*(1 if green else .8); F[...,0]-=sp; F[...,2]-=sp
    a=np.clip((ae-.34)/.5,0,1); a[solid]=0
    out=np.where(zone[...,None],F,rgb)
    rim=nd.binary_dilation(a<.5,iterations=3)&(a>0); R,G,B=out[...,0],out[...,1],out[...,2]
    pink=rim&(R-G>10)&(B>.36*R); out[...,0]=np.where(pink,np.minimum(R,G*1.1+6),R); out[...,2]=np.where(pink,np.minimum(B,G*.95),B)
    if green:
        # leaf edges: take the colour of the nearest clean leaf pixel instead of the pink fringe
        rim=nd.binary_dilation(a<.6,iterations=4)&(a>0); R,G,B=out[...,0],out[...,1],out[...,2]; flower=(rgb[...,0]>205)&(rgb[...,1]>40)&(rgb[...,2]<95)
        bad=rim&(R>G*.97)&~flower; good=(a>.9)&~bad&(R<G*1.02); idx=nd.distance_transform_edt(~good,return_distances=True,return_indices=True); d,(iy,ix)=idx
        use=bad&(d<9); lum=np.clip(out.mean(2)/np.maximum(out[iy,ix].mean(1 if out[iy,ix].ndim==2 else 2),1),.55,1.15)[...,None]
        out=np.where(use[...,None],np.clip(out[iy,ix]*lum,0,255),out)
        rest=bad&~use; out[...,0]=np.where(rest,np.minimum(out[...,0],out[...,1]*1.18+4),out[...,0]); out[...,2]=np.where(rest,np.minimum(out[...,2],out[...,1]*.75),out[...,2])
    return np.dstack([out,a*255]).astype(np.float32)
def bleed(rgba):
    a=rgba[...,3]>150
    if a.all() or not a.any(): return rgba
    idx=nd.distance_transform_edt(~a,return_distances=False,return_indices=True)
    out=rgba.copy(); out[...,:3]=rgba[idx[0],idx[1],:3]
    return out
def parts(rgba,erode=5,minarea=700,reach=60):
    """separate objects by their solid cores; every other pixel goes to the nearest core of its blob"""
    a=rgba[...,3]>90
    lab,n=nd.label(nd.binary_erosion(a,iterations=erode))
    sizes=nd.sum(lab>0,lab,range(1,n+1)); big=1+np.where(sizes>=minarea)[0]
    isbig=np.isin(lab,big); d,idx=nd.distance_transform_edt(~isbig,return_indices=True)
    own=np.where(a&(d<reach),lab[idx[0],idx[1]],0)
    # merge cores that belong to one object: touching along a long border
    res=[]; box={i:s for i,s in enumerate(nd.find_objects(own),1) if s is not None}
    par={i:i for i in big}
    def f(i):
        while par[i]!=i: i=par[i]
        return i
    for ax in (0,1):
        p=own[1:] if ax==0 else own[:,1:]; q=own[:-1] if ax==0 else own[:,:-1]
        m=(p!=q)&(p>0)&(q>0); prs,c=np.unique(np.stack([np.minimum(p[m],q[m]),np.maximum(p[m],q[m])],1),axis=0,return_counts=True) if m.any() else ([],[])
        for (u,v),k in zip(prs,c):
            su,sv=sizes[u-1],sizes[v-1]
            if k>24 or min(su,sv)<4000 and k>3: par[f(u)]=f(v)
    root=np.zeros(own.max()+1,int)
    for i in big: root[i]=f(i)
    own=root[own]
    for i in np.unique(own):
        if i==0: continue
        m=own==i; ys,xs=np.where(m); y0,y1,x0,x1=ys.min(),ys.max()+1,xs.min(),xs.max()+1
        if m.sum()<2500: continue
        res.append((y0,x0,np.where(m[y0:y1,x0:x1,None],rgba[y0:y1,x0:x1],0)))
    return res
def grid(ps,rows):
    """split into rows by vertical centre then sort by x"""
    c=np.array([p[0]+p[2].shape[0]/2 for p in ps]); order=np.argsort(c); out=[]; k=0
    for r in rows:
        row=[ps[i] for i in order[k:k+r]]; k+=r; row.sort(key=lambda p:p[1]); out+=row
    return [p[2] for p in out]
def resize(im,w,h):
    """premultiplied resize"""
    im=im.astype(np.float32); 
    if im.shape[2]==4:
        a=im[...,3:]/255; p=np.dstack([im[...,:3]*a,im[...,3:]])
        q=cv2.resize(p,(w,h),interpolation=cv2.INTER_AREA if w<im.shape[1] else cv2.INTER_CUBIC); 
        aa=np.clip(q[...,3:]/255,1e-4,1); return np.dstack([np.clip(q[...,:3]/aa,0,255),np.clip(q[...,3],0,255)])
    return np.clip(cv2.resize(im,(w,h),interpolation=cv2.INTER_AREA if w<im.shape[1] else cv2.INTER_CUBIC),0,255)
def fit(im,maxw=None,maxh=None,scale=None):
    h,w=im.shape[:2]; s=scale or min((maxw or 1e9)/w,(maxh or 1e9)/h); return resize(im,max(1,round(w*s)),max(1,round(h*s)))
def pack(items,Wd,Hd,pad=8,place=None):
    """shelf pack. items: dict name->rgba. returns atlas, rects(px)"""
    at=np.zeros((Hd,Wd,4),np.float32); rects={}; x=y=pad; sh=0
    for n in sorted(items,key=lambda n:-items[n].shape[0]):
        im=items[n]; h,w=im.shape[:2]
        if x+w+pad>Wd: x=pad; y+=sh+pad; sh=0
        if y+h+pad>Hd: raise SystemExit(f'pack overflow {n} {w}x{h} at {y}')
        at[y:y+h,x:x+w]=im; rects[n]=[x,y,w,h]; x+=w+pad; sh=max(sh,h)
    print('  used height',y+sh+pad,'/',Hd)
    return at,rects
def seam_blend(img,ov):
    """make horizontally periodic: overlap last ov columns onto first with a DP min-error seam"""
    N=img.shape[1]-ov; a=img[:,N:N+ov]; b=img[:,:ov]   # at x in [0,ov): left side should come from a (end), right side from b
    e=((a-b)**2).sum(2); c=e.copy(); H=e.shape[0]
    for i in range(1,H):
        l=np.r_[np.inf,c[i-1,:-1]]; r=np.r_[c[i-1,1:],np.inf]; c[i]+=np.minimum(np.minimum(l,c[i-1]),r)
    s=np.zeros(H,int); s[-1]=4+np.argmin(c[-1,4:-4])
    for i in range(H-2,-1,-1):
        j=s[i+1]; lo=max(4,j-1); hi=min(ov-5,j+1); s[i]=lo+np.argmin(c[i,lo:hi+1])
    x=np.arange(ov)[None]; w=np.clip((x-s[:,None]+4)/8,0,1)[...,None]
    out=img[:,:N].copy(); out[:,:ov]=a*(1-w)+b*w; return out
def tile(img,size=512,ov=90,both=True,flat=.6):
    img=img.astype(np.float32)
    # flatten low-frequency lighting so repeats do not show as a grid
    low=cv2.GaussianBlur(img,(0,0),img.shape[0]/5,borderType=cv2.BORDER_REFLECT); mean=img.reshape(-1,3).mean(0)
    img=np.clip(img-(low-mean)*flat,0,255)
    img=seam_blend(img,ov)
    if both: img=seam_blend(img.transpose(1,0,2),ov).transpose(1,0,2)
    return resize(img,size,size)
def warp(img,quad,w,h):
    M=cv2.getPerspectiveTransform(np.float32(quad),np.float32([[0,0],[w,0],[w,h],[0,h]])); return cv2.warpPerspective(img,M,(w,h),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REFLECT)
def save(name,arr,alpha):
    a=np.clip(arr,0,255).astype(np.uint8); Image.fromarray(a if alpha else a[...,:3]).save(f'{W}build/{name}.png')
