from paint import *

import sys
J={}
def objs(id,names,rows,cuts=(),green=True,**k):
    a=key(write(load(id),globals().get('SG') or []) if id=='market' else load(id),green=green); 
    for x,y0,y1 in cuts: a[y0:y1,x-1:x+2,3]=0
    ps=parts(a,**k); assert len(ps)==len(names),(id,len(ps),[(p[0],p[1],p[2].shape) for p in ps]); return dict(zip(names,grid(ps,rows)))
from PIL import ImageDraw,ImageFont
def write(rgb,items):
    im=Image.fromarray(rgb.astype(np.uint8)); d=ImageDraw.Draw(im)
    for (x0,y0,x1,y1),s,c in items:
        f=ImageFont.truetype(os.environ.get('SIGN_FONT','NotoSansTC-VF.ttf'),int((y1-y0)*.86)); f.set_variation_by_axes([900])
        sp=max(0,((x1-x0)*.86-d.textlength(s,f))/max(1,len(s))); sp=min(sp,(y1-y0)*.45); w=sum(d.textlength(ch,f) for ch in s)+sp*(len(s)-1); x=(x0+x1)/2-w/2
        for ch in s: d.text((x,(y0+y1)/2),ch,font=f,fill=c,anchor='lm'); x+=d.textlength(ch,f)+sp
    out=np.asarray(im).astype(np.float32); return cv2.GaussianBlur(out,(0,0),.5)*.6+out*.4 if False else out
def boxed(id,B,green=True,multi=()):
    k=key(load(id),green=green); it={}
    for n,(x0,y0,x1,y1) in B.items():
        s=k[y0:y1,x0:x1].copy(); a_=s[...,3]>90; lab,m=nd.label(nd.binary_dilation(a_,iterations=2)); sz=nd.sum(a_,lab,range(1,m+1)); s[~np.isin(lab,1+np.where(sz>(sz.max()*.25 if n not in multi else 900))[0])]=0
        ys,xs=np.where(s[...,3]>60); it[n]=s[ys.min():ys.max()+1,xs.min():xs.max()+1]
    return it
def atlas(name,items,w,h,alpha=True,q=88):
    at,R=pack({n:(i if i.shape[2]==4 else np.dstack([i,np.full(i.shape[:2],255.)])) for n,i in items.items()},w,h); 
    at=bleed(at); save(name,at,alpha); J[name]={'w':w,'h':h,'r':R}; print(name,w,h,len(R))
which=set(sys.argv[1:])
on=lambda n:not which or n in which
if os.path.exists(W+'build/atlas.json') and which: J=json.load(open(W+'build/atlas.json'))
if on('plants'):
    t=boxed('trees',{'camphor':(0,40,405,540),'banyan':(406,80,856,526),'coconut':(836,20,1126,540),'flame':(1128,88,1536,532),'bush':(15,600,410,960),'hibiscus':(426,580,784,966),'silvergrass':(798,565,1134,966),'banana':(1118,535,1526,968)})
    f=objs('tufts',['grass','daisy','yellow','cosmos','rice1','rice2','goldrice','hedge','cabbage','rock','pebbles','reeds'],[4,4,4])
    t={n:fit(i,scale=.92) for n,i in t.items()}; f={n:fit(i,scale=.62) for n,i in f.items()}
    atlas('plants',{**t,**f},2048,1024)
if on('alpine'):
    t=objs('trees_alishan',['cypress','cedar','sacred','sakura','treefern','ferns','boulder','tea'],[4,4],green=False)
    ps=dict(zip(['cypress','cedar','sacred','sakura','treefern','ferns','boulder','tea'],grid(parts(key(load('trees_alishan'))),[4,4]))); t.update({n:p for n,p in ps.items() if n!='sakura'})
    t.update({n:fit(i,scale=.98) for n,i in t.items()}); atlas('alpine',t,1728,1024)
if on('beach'):
    it=boxed('kenting',{'coconuts':(20,20,428,535),'pandanus':(418,90,797,532),'coral':(799,88,1200,540),'umbrella':(1204,140,1515,540),'surfboards':(24,570,380,965),'naupaka':(360,630,802,930),'agave':(800,615,1122,945),'hut':(1078,574,1532,960)},multi=('umbrella',))
    atlas('beach',it,2048,912)
if on('market'):
    SG=[((126,116,298,166),'小籠包',(140,40,24)),((474,108,706,166),'珍珠奶茶',(24,92,60)),((842,112,1084,180),'水果冰',(196,84,10)),((1216,106,1454,166),'套圈圈',(92,44,150))]; a=objs('market',['stall1','stall2','stall3','stall4','lanterns','scooters','lighttree','family'],[4,4],green=False); atlas('market',a,1600,912)
if on('bd_coast'):
    a=objs('mt_coast',['range','cliffs'],[1,1]); b=objs('mt_isles',['isle','lighthouse','stack','cape','boat','sail'],[3,3]); atlas('bd_coast',{**a,**b},1504,1088)
if on('bd_alpine'):
    a=objs('mt_alishan',['ridge','cloudsea','woods'],[1,1,1],green=False,minarea=20000); atlas('bd_alpine',a,1520,912)
if on('bd_beach'): atlas('bd_beach',objs('mt_kenting',['hills','cape'],[1,1]),1536,656)
if on('bd_day'):
    a=objs('skyline_day',['skyline','blocks'],[1,1]); s=a['skyline']; h,w=s.shape[:2]
    # keep the mountains and the tower, let the painted sky above them fade into the real sky
    top=np.argmax((s[...,3]>90).any(1)); full=(s[...,3]>90).mean(1); y0=int(np.argmax(full>.9)); ramp=np.clip((np.arange(h)-y0-26)/64,0,1)[:,None]*np.ones((1,w)); tx=slice(int(w*.245),int(w*.325)); cc=s[:,tx]; gr=(cc[...,1]>cc[...,2]*.98)|(cc[...,:3].mean(2)<120); m=np.zeros((h,w)); m[:,tx]=nd.binary_closing(gr,iterations=3); m=cv2.GaussianBlur(m.astype(np.float32),(0,0),1); s[...,3]*=np.maximum(ramp,m); a['skyline']=s
    atlas('bd_day',a,1536,784)
if on('bd_night'): atlas('bd_night',objs('skyline_night',['skyline','blocks'],[1,1],green=False,minarea=20000),1552,800)
if on('clouds'): atlas('clouds',{n:fit(i,scale=.8) for n,i in objs('clouds',list('abcdef'),[3,3],green=False).items()},1280,560)
if on('kit'):
    h=objs('houses_day',['brickfarm','creamhouse','minthouse','arcade','yellowhouse','grocer','cafe','timber'],[4,4],minarea=20000,green=False)
    c=objs('facades_city',['flatcream','flatbrick','flatmint','glass','office','flatpink','bank','flatyellow'],[4,4],minarea=20000,green=False)
    p=objs('props',['nameboard','vending','clock','postbox','redsign','planter','poster','endboard','ticketwindow','roadsign'],[5,5],minarea=1500,green=False)
    g=load('materials'); mats={}
    for i,n in enumerate(['rooftile','roofblue','rooftin','planks','plaster','stone','tiles','concrete']):
        cx,cy=i%4,i//4; m=g[cy*512+8:cy*512+504,cx*384+8:cx*384+376]; mats[n]=resize(m,280,376)
    B=load('ground_b')[8:504,520:1016]; mats['brickwall']=resize(tile(B,512,60)*np.float32([.86,.74,.70]),280,280)
    sw=np.zeros((30,30*12,3),np.float32); cols=[(24,38,72),(255,250,236),(20,110,190),(255,208,40),(120,128,146),(196,74,50),(90,60,40),(64,150,80),(60,66,80),(255,236,170),(150,110,70),(214,206,190)]
    for i,v in enumerate(cols): sw[:,i*30:i*30+30]=v
    it={**{n:i for n,i in h.items()},**{n:fit(i,scale=.86) for n,i in c.items()},**{n:fit(i,scale=.74) for n,i in p.items()},**mats,'swatch':sw}
    atlas('kit',it,2048,2240)
if on('kitn'):
    Q={'n1':[(102,25),(343,25),(352,500),(92,500)],'n2':[(456,20),(712,20),(722,502),(440,502)],'n3':[(813,18),(1062,18),(1074,502),(803,502)],'n4':[(1172,26),(1424,26),(1446,502),(1156,502)],'n5':[(93,534),(352,534),(366,1000),(83,1000)],'n6':[(454,520),(708,520),(722,1000),(440,1000)],'n7':[(812,528),(1064,528),(1078,998),(800,998)],'n8':[(1150,530),(1447,530),(1460,1000),(1140,1000)]}
    g=write(load('facades_night'),[((136,266,312,310),'喝茶聊天',(150,24,70)),((456,308,712,346),'阿嬤麵線',(255,236,190)),((826,314,1050,352),'夾娃娃機',(14,30,120)),((1194,324,1414,360),'今天吃麵包',(120,60,10)),((114,790,334,826),'慢慢看書店',(236,255,220)),((478,836,680,864),'好好睡旅館',(130,20,60)),((862,849,1016,877),'便利小店',(16,84,52)),((1204,864,1388,890),'鄰居咖啡',(110,40,6))])
    a=key(g,green=False); a=bleed(a); h={n:resize(warp(a,q,300,520),300,500) for n,q in Q.items()}
    for v in h.values(): v[...,3]=255
    g=load('materials'); m=resize(g[520:1016,1160:1528],256,340)*np.float32([.42,.36,.66])
    r=resize(g[8:504,392:760],256,340)*np.float32([.6,.55,.95]); sw=np.zeros((30,30*8,3),np.float32)
    for i,v in enumerate([(24,28,62),(255,214,130),(255,110,150),(90,220,235),(120,230,130),(70,64,110),(255,170,70),(44,40,80)]): sw[:,i*30:i*30+30]=v
    atlas('kitn',{**h,'wall':m,'roof':r,'swatch':sw},1792,1056)
if on('ground'):
    tl=lambda im,c,r,cols=3,rows=2,m=8: im[int(r*im.shape[0]/rows)+m:int((r+1)*im.shape[0]/rows)-m,int(c*im.shape[1]/cols)+m:int((c+1)*im.shape[1]/cols)-m]
    a,b=load('ground_a'),load('ground_b'); T={'grass':tile(tl(a,0,0)),'ballast':tile(tl(a,2,0)),'asphalt':tile(tl(a,0,1),flat=1),'sand':tile(tl(a,1,1)),'moss':tile(tl(a,2,1)),'sea':tile(tl(b,0,0),flat=1),'brick':tile(tl(b,1,0),ov=60),'slab':tile(tl(b,2,0),ov=30),'coral':tile(tl(b,2,1))}
    # paddies are planted from cut-out clumps so rows stay straight and the tile repeats
    f=objs('tufts',['grass','daisy','yellow','cosmos','rice1','rice2','goldrice','hedge','cabbage','rock','pebbles','reeds'],[4,4,4])
    def plant(base,cl,n,sz,seed,shade=(70,112,84),jit=4,S=512):
        rng=np.random.default_rng(seed); step=S//n; out=base.copy()
        for r in range(n):
            for c in range(n):
                im=fit(cl[rng.integers(len(cl))],maxh=int(step*sz*rng.uniform(.9,1.1))); im=im[:,::-1] if rng.random()<.5 else im; hh,ww=im.shape[:2]; cx=int((c+.5)*step+rng.uniform(-jit,jit)); by=int((r+1)*step+rng.uniform(-jit,jit))
                sh=(np.arange(by-8,by+14))%S; sx=(np.arange(cx-ww//3,cx+ww//3))%S; k=np.outer(np.hanning(22),np.hanning(len(sx)))[...,None]*.5; out[np.ix_(sh,sx)]=out[np.ix_(sh,sx)]*(1-k)+np.float32(shade)*k
                ys=(np.arange(by-hh,by))%S; xs=(np.arange(cx-ww//2,cx-ww//2+ww))%S; al=im[...,3:]/255; out[np.ix_(ys,xs)]=out[np.ix_(ys,xs)]*(1-al)+im[...,:3]*al
        return out
    yy,xx=np.mgrid[0:512,0:512]/512*2*np.pi; w=(np.sin(xx+np.sin(yy)*.8)*np.cos(yy*2+.5)+np.sin(xx*2-yy))*.25+.5; water=np.float32([128,190,222])*(1-w[...,None])+np.float32([206,232,240])*w[...,None]
    T['paddy']=plant(water,[f['rice1'],f['rice2'],f['rice1']],6,1.25,4); soil=np.float32([170,140,60])*np.ones((512,512,1),np.float32); T['gold']=plant(soil,[f['goldrice']],9,1.9,5,(120,96,30),9)
    soil=tile(tl(a,2,1),flat=1)*.25+np.float32([124,82,48])*.75; T['veg']=plant(soil,[f['cabbage']],6,.86,6,(60,40,24))
    A,B,C=load('aerial_a'),load('aerial_b'),load('aerial_c'); q=lambda im,c,r:im[r*512+6:r*512+506,c*768+6:c*768+762]
    T['a_field']=tile(C[8:1016,8:1016],1024,120); T['a_forest']=tile(q(A,1,0)[:,:500],512,80); T['a_meadow']=tile(q(A,0,1)[:,:500],512,80); T['a_town']=tile(q(A,1,1),512,60) if False else tile(q(A,1,1)[:,:500],512,70); T['a_sea']=tile(q(B,0,0)[:,:500],512,80,flat=1); T['a_lagoon']=tile(q(B,1,0)[:,:500],512,80); T['a_plots']=tile(q(B,0,1)[:,:500],512,80); T['a_rock']=tile(q(B,1,1)[:,:500],512,80)
    for n,t in T.items(): save('g_'+n,t,False)
    ks=[k for k in T if k!='a_field']; Image.fromarray(np.vstack([np.hstack([np.tile(T[n],(2,2,1))[::3,::3] for n in ks[i:i+5]]) for i in range(0,15,5)]).astype(np.uint8)).save(W+'ground.jpg',quality=88)
if on('sky'):
    for n in ['sky_day','sky_night','sky_warm','sky_mist']: save(n,load(n),False)
    s=load('coach_back'); s=key(s,green=False); p=parts(s,minarea=9000)[0][2]; save('coach',resize(bleed(fit(p,maxh=250)),*[int(np.ceil(v/4)*4) for v in fit(p,maxh=250).shape[1::-1]]),True)
    for n in ('cab_train','cab_plane'):
        g=load(n); a=key(g,green=False) if n!='cab_train' else None
        if n=='cab_train':
            # its window came out as a flat rose instead of pure magenta
            c=g[420,700]; d=np.abs(g-c).max(2); lab,m=nd.label(d<40); sz=nd.sum(d<40,lab,range(1,m+1)); k=np.isin(lab,1+np.where(sz>3000)[0]); k=nd.binary_opening(nd.binary_dilation(k,iterations=2),iterations=1); al=cv2.GaussianBlur((~k).astype(np.float32),(0,0),.8); a=np.dstack([g,al*255])
        save(n,bleed(a),True)
json.dump(J,open(W+'build/atlas.json','w'))
