# blender -b --python finish_blender.py -- <build dir> <models dir> <blend file>
# Welds the parts, bakes soft contact shading (sky + bounce visibility) into vertex colours, smooths normals and exports GLB.
import bpy,sys,math,numpy as np,os
from mathutils import Vector
from mathutils.bvhtree import BVHTree
B,OUT,BLEND=sys.argv[sys.argv.index('--')+1:][:3]
bpy.ops.wm.read_factory_settings(use_empty=True)
rng=np.random.default_rng(7); n=28; i=np.arange(n)+.5; phi=i*math.pi*(3-math.sqrt(5)); z=np.sqrt(1-i/n); r=np.sqrt(1-z*z); DIR=np.stack([r*np.cos(phi),r*np.sin(phi),z],1)
mats={}
def mat(name):
    if name not in mats: m=bpy.data.materials.new(name); m.use_nodes=True; mats[name]=m
    return mats[name]
toB=lambda P:np.stack([P[...,0],-P[...,2],P[...,1]],-1)   # y-up to z-up
def tree(T): V=T.reshape(-1,3); return BVHTree.FromPolygons([Vector(v) for v in V],[(k,k+1,k+2) for k in range(0,len(V),3)])
def make(name,P,U,m,crease,bvh,off,reach,floor,ground=None):
    T=toB(P.astype(np.float64)); V=T.reshape(-1,3); key=np.round(V/2e-4).astype(np.int64); _,first,inv=np.unique(key,axis=0,return_index=True,return_inverse=True); inv=inv.ravel(); F=inv.reshape(-1,3)
    ok=(F[:,0]!=F[:,1])&(F[:,1]!=F[:,2])&(F[:,0]!=F[:,2]); F=F[ok]; Uv=U[ok]; me=bpy.data.meshes.new(name); me.from_pydata(V[first].tolist(),[],F.tolist())
    uv=me.uv_layers.new(name='UVMap'); 
    if len(me.polygons)!=len(F): raise SystemExit(name+' lost faces')
    q=Uv.reshape(-1,2).copy(); q[:,1]=1-q[:,1]; uv.data.foreach_set('uv',q.astype(np.float32).ravel()); me.materials.append(mat(m))
    me.polygons.foreach_set('use_smooth',np.ones(len(F),bool)); me.update()
    fn=np.zeros(len(F)*3); me.polygons.foreach_get('normal',fn); fn=fn.reshape(-1,3); ar=np.zeros(len(F)); me.polygons.foreach_get('area',ar)
    order=np.argsort(F.ravel(),kind='stable'); fv=F.ravel()[order]; st=np.r_[0,np.where(np.diff(fv))[0]+1,len(fv)]; N=np.zeros((len(F)*3,3)); c=math.cos(math.radians(crease)); pos=V[first]
    ao=np.ones(len(F)*3); cache={}
    for k in range(len(st)-1):
        L=order[st[k]:st[k+1]]; f=L//3; M=fn[f]@fn[f].T; w=(M>c)*ar[f]; nn=w@fn[f]; nn/=np.maximum(np.linalg.norm(nn,axis=1,keepdims=True),1e-9); N[L]=nn
        p=Vector(pos[fv[st[k]]])
        for l,nv in zip(L,nn):
            kk=(fv[st[k]],tuple(np.round(nv,1)))
            if kk not in cache:
                a=np.cross(nv,[0,0,1]) if abs(nv[2])<.9 else np.cross(nv,[1,0,0]); a/=np.linalg.norm(a); b=np.cross(nv,a); D=DIR[:,:1]*a+DIR[:,1:2]*b+DIR[:,2:]*nv; o=p+off+Vector(nv)*max(.012,reach*.004); hit=0.
                for d in D:
                    h=bvh.ray_cast(o,Vector(d),reach)
                    if h[0] is not None: hit+=1-(h[3]/reach)**.8
                    elif ground is not None and d[2]<-.05 and (o.z-ground)/-d[2]<reach: hit+=.55*(1-(max(0,o.z-ground)/-d[2]/reach)**.8)
                cache[kk]=max(floor,1-1.05*hit/len(D))
            ao[l]=cache[kk]
    me.normals_split_custom_set(N.tolist()); ca=me.color_attributes.new(name='Color',type='BYTE_COLOR',domain='CORNER'); col=np.ones((len(ao),4)); g=ao; col[:,0]=g; col[:,1]=g; col[:,2]=g
    ca.data.foreach_set('color',col.astype(np.float32).ravel()); me.color_attributes.active_color=ca; me.color_attributes.render_color_index=0
    ob=bpy.data.objects.new(name,me); bpy.context.scene.collection.objects.link(ob); return ob
def export(path,objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=path,export_format='GLB',use_selection=True,export_yup=True,export_materials='EXPORT',export_vertex_color='ACTIVE',export_normals=True,export_texcoords=True,export_animations=False,export_apply=False,export_extras=False)
k=np.load(B+'/kit.npz'); objs=[]
small={'lever','yoke','star','ring','parcel','bench','sleeper','signal','nameboard','fence','guard_blue','guard_wood','guard_stone'}
for key in [q[:-2] for q in k.files if q.endswith('|P')]:
    name,a=key.split('|'); P,U=k[key+'|P'],k[key+'|U']; size=np.linalg.norm(P.reshape(-1,3).max(0)-P.reshape(-1,3).min(0)); objs.append(make(name,P,U,a,40,tree(toB(P.astype(float))),Vector((0,0,0)),.35 if name in small else min(3.2,size*.18),.45,None if name in('star','ring','parcel','balloon','lever','yoke') else 0.0))
export(OUT+'/kit.glb',objs)
v=np.load(B+'/vehicles.npz'); names=sorted({q.split('|')[0] for q in v.files}); x=60
for n in names:
    parts=[q.split('|')[1] for q in v.files if q.startswith(n+'|') and q.endswith('|P')]; allT=np.concatenate([toB((v[f'{n}|{p}|P']+v[f'{n}|{p}|O']).astype(float)) for p in parts if p!='Propeller']); bvh=tree(allT); obs=[]
    root=bpy.data.objects.new(n,None); bpy.context.scene.collection.objects.link(root); obs.append(root)
    for p in parts:
        o=v[f'{n}|{p}|O'].astype(float); ob=make(p if p!='Body' else n+'Body',v[f'{n}|{p}|P'],v[f'{n}|{p}|U'],n,48,bvh,Vector(toB(o)),.55 if n not in('train',) else .8,.5,0.0 if n!='aircraft' else None); 
        if p!='Body' and p!='Propeller' and not p.startswith('Wheel'): ob.location=toB(o); ob.parent=root; obs.append(ob); continue
        if p=='Propeller' or p.startswith('Wheel'):
            pv=bpy.data.objects.new('PropellerRoot' if p=='Propeller' else p,None); bpy.context.scene.collection.objects.link(pv); pv.location=toB(o); pv.parent=root; ob.name=p+'Mesh'; ob.data.name=p+'Mesh'; ob.parent=pv; obs+=[pv,ob]; continue
        ob.parent=root; obs.append(ob)
    export(f'{OUT}/{n}.glb',obs)
    # keep every model visible side by side in the source file, without the name clashes of repeated wheels
    root.location.x=x; x+=14
bpy.ops.wm.save_as_mainfile(filepath=BLEND,compress=True)
print('DONE',len(objs),names)
