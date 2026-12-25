from paint import *
import subprocess,shutil,struct,zlib,sys,glob
P=str(ROOT/'public/storybook')+'/'; os.makedirs(P,exist_ok=True)
T=W+'mips/'; shutil.rmtree(T,ignore_errors=True); os.makedirs(T)
G=os.environ.get('GODOT','godot')   # only its ETC2 encoder is used, headless
ALPHA={'plants','alpine','beach','market','bd_coast','bd_alpine','bd_beach','bd_day','bd_night','clouds','kit','coach','cab_train','cab_plane','coupe','rally','suv','van'}
NOMIP={'sky_day','sky_night','sky_warm','sky_mist','cab_train','cab_plane'}
CUT=ALPHA-{'coupe','rally','suv','van','cab_train','cab_plane'}
ARR={'ground':['grass','ballast','asphalt','sand','moss','sea','brick','slab','coral','paddy','gold','veg'],'aerial':['a_forest','a_meadow','a_town','a_sea','a_lagoon','a_plots','a_rock']}
SCALE={'coupe':.75,'rally':.75,'suv':.75,'van':.75,'train':.8,'aircraft':.75,'aircraft2':.75}
names=[n for n in (sorted(ALPHA)+['kitn','train','aircraft','aircraft2','sky_day','sky_night','sky_warm','sky_mist','g_a_field'])]
names=[n for n in names if not sys.argv[1:] or n in sys.argv[1:]]; arrs=[a for a in ARR if not sys.argv[1:] or a in sys.argv[1:]]
def lin(a): return np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4)
def enc(a): return np.where(a<=.0031308,a*12.92,1.055*np.maximum(a,0)**(1/2.4)-.055)
def mips(im,alpha,cut,maxl=99,mask=False):
    f=np.asarray(im).astype(np.float32)/255; L=[f]; ref=(f[...,3]>.5).mean() if alpha and cut else None; cur=np.dstack([lin(f[...,:3]),f[...,3]]) if alpha else lin(f)
    while max(cur.shape[:2])>4 and len(L)<maxl:
        h,w=max(1,cur.shape[0]//2),max(1,cur.shape[1]//2)
        if alpha and not mask: a=cur[...,3:]; p=cv2.resize(np.dstack([cur[...,:3]*(a+.004),cur[...,3:]]),(w,h),interpolation=cv2.INTER_AREA); cur=np.dstack([p[...,:3]/(p[...,3:]+.004),p[...,3:]])
        else: cur=cv2.resize(cur,(w,h),interpolation=cv2.INTER_AREA)
        o=np.dstack([enc(cur[...,:3]),cur[...,3:]]) if alpha else enc(cur)
        if ref is not None:   # keep the same leaf coverage at every distance
            lo,hi=.4,4.
            for _ in range(12):
                m=(lo+hi)/2; lo,hi=(m,hi) if (np.clip(o[...,3]*m,0,1)>.5).mean()<ref else (lo,m)
            o[...,3]=np.clip(o[...,3]*lo,0,1)
        L.append(o)
    return [np.clip(x*255+.5,0,255).astype(np.uint8) for x in L]
jobs=[]
def pad4(x):
    h,w=x.shape[:2]; return np.pad(x,((0,-h%4),(0,-w%4),(0,0)),mode='edge')
def emit(name,ims,alpha,cut,nomip):
    layers=[mips(i,alpha,cut,1 if nomip else 99,name in('coupe','rally','suv','van')) for i in ims]; H,Wd=layers[0][0].shape[:2]; n=len(layers[0])
    for l in range(n):
        for k,La in enumerate(layers): f=f'{T}{name}_{l}_{k}.png'; Image.fromarray(pad4(La[l])).save(f,compress_level=1)
    jobs.append((name,Wd,H,n,len(layers),alpha))
for n in names:
    im=Image.open(W+f'build/{n}.png').convert('RGBA' if n in ALPHA else 'RGB')
    if n in SCALE:   # resize colour and mask on their own: the mask is not transparency
        q=(round(im.width*SCALE[n]/4)*4,round(im.height*SCALE[n]/4)*4); im=Image.merge(im.mode,[c.resize(q,Image.LANCZOS) for c in im.split()])
    if im.width%4 or im.height%4: im=im.crop((0,0,im.width//4*4,im.height//4*4))
    im.save(P+n+'.webp',quality=88 if n.startswith('sky') else 84,alpha_quality=90,method=6,exact=True); emit(n,[im],n in ALPHA,n in CUT,n in NOMIP)
for a in arrs:
    ims=[Image.open(W+f'build/g_{x}.png').convert('RGB') for x in ARR[a]]; s=Image.new('RGB',(512,512*len(ims)))
    for i,x in enumerate(ims): s.paste(x,(0,512*i))
    s.save(P+a+'.webp',quality=84,method=6); emit(a,ims,False,False,False)
open(W+'etc.gd','w').write('''extends SceneTree
func _init():
	var d=DirAccess.open("%s")
	for f in d.get_files():
		if not f.ends_with(".png"): continue
		var im=Image.load_from_file("%s"+f)
		var a=f.split("_")
		var rgba=ALPHA.has(f)
		im.convert(Image.FORMAT_RGBA8 if rgba else Image.FORMAT_RGB8)
		var e=im.compress_from_channels(Image.COMPRESS_ETC2,Image.USED_CHANNELS_RGBA if rgba else Image.USED_CHANNELS_RGB)
		if e!=OK: print("ERR ",f)
		var o=FileAccess.open("%s"+f.replace(".png",".bin"),FileAccess.WRITE)
		o.store_buffer(im.get_data()); o.close()
	quit()
const ALPHA={%s}
'''%(T,T,T,','.join('"%s_%d_%d.png":1'%(n,l,k) for n,w,h,nl,na,al in jobs if al for l in range(nl) for k in range(na))))
r=subprocess.run([G,'--headless','--script',W+'etc.gd'],capture_output=True,text=True,encoding='utf-8',errors='replace'); print([x for x in r.stdout.splitlines() if 'ERR' in x][:5])
info=json.load(open(W+'build/tex.json')) if os.path.exists(W+'build/tex.json') else {}
for n,w,h,nl,na,al in jobs:
    out=b''; bpb=16 if al else 8
    for l in range(nl):
        lw,lh=max(1,w>>l),max(1,h>>l); need=((lw+3)//4)*((lh+3)//4)*bpb
        for k in range(na):
            b=open(f'{T}{n}_{l}_{k}.bin','rb').read(); assert len(b)>=need,(n,l,len(b),need); out+=b[:need]
    hd=struct.pack('<4sHHBBBB',b'SBT1',w,h,nl,na,int(al),0); z=zlib.compress(out,9); open(P+n+'.sbt','wb').write(hd+z); info[n]={'gpu':len(out),'sbt':len(z)+12,'webp':os.path.getsize(P+n+'.webp')}
json.dump(info,open(W+'build/tex.json','w'),indent=1); shutil.rmtree(T)
print('gpu MB',sum(i['gpu'] for i in info.values())/1e6,'sbt MB',sum(i['sbt'] for i in info.values())/1e6,'webp MB',sum(i['webp'] for i in info.values())/1e6)
for n,i in info.items(): print(n,{k:round(v/1e6,2) for k,v in i.items()})
