# Repack attributes: normals as int8, uv as uint16, colour as uint8 (KHR_mesh_quantization)
import struct,json,glob,sys,numpy as np,os
for f in glob.glob(sys.argv[1]+'/*.glb'):
    b=open(f,'rb').read(); n=struct.unpack('<I',b[12:16])[0]; j=json.loads(b[20:20+n]); bin_=b[28+n:]; out=b''; bv=[]
    CT={5120:np.int8,5121:np.uint8,5122:np.int16,5123:np.uint16,5125:np.uint32,5126:np.float32}; W={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}
    def rd(i): a=j['accessors'][i]; v=j['bufferViews'][a['bufferView']]; return np.frombuffer(bin_,CT[a['componentType']],a['count']*W[a['type']],v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(a['count'],-1)
    acc=[]
    def add(data,ct,ty,count,norm,target,stride,mm=None):
        off=len(buf); buf.extend(data); 
        while len(buf)%4: buf.append(0)
        v={'buffer':0,'byteOffset':off,'byteLength':len(data)}
        if target: v['target']=target
        if stride: v['byteStride']=stride
        bv.append(v); a={'bufferView':len(bv)-1,'componentType':ct,'count':count,'type':ty}
        if norm: a['normalized']=True
        if mm: a['min'],a['max']=mm
        acc.append(a); return len(acc)-1
    buf=bytearray()
    for m in j['meshes']:
        for p in m['primitives']:
            A=p['attributes']; P=rd(A['POSITION']); N=rd(A['NORMAL']); U=rd(A['TEXCOORD_0']); ck='COLOR_0' if 'COLOR_0' in A else None; C=rd(A[ck]); C=C[:,:3].astype(np.float32)/(1 if C.dtype==np.float32 else np.iinfo(C.dtype).max)
            # vertex colours come back linear from the exporter; keep the baked value as written
            I=rd(p['indices']).ravel(); k=len(P)
            n8=np.zeros((k,4),np.int8); n8[:,:3]=np.round(N*127); c8=np.full((k,4),255,np.uint8); c8[:,:3]=np.clip(np.round(C*255),0,255); u16=np.clip(np.round(U*65535),0,65535).astype(np.uint16)
            na={'POSITION':add(P.astype('<f4').tobytes(),5126,'VEC3',k,False,34962,12,(P.min(0).tolist(),P.max(0).tolist())),'NORMAL':add(n8.tobytes(),5120,'VEC3',k,True,34962,4),'TEXCOORD_0':add(u16.tobytes(),5123,'VEC2',k,True,34962,4),'COLOR_0':add(c8.tobytes(),5121,'VEC4',k,True,34962,4)}
            I=I.astype(np.uint16 if k<65536 else np.uint32); p['attributes']=na; p['indices']=add(I.tobytes(),5123 if k<65536 else 5125,'SCALAR',len(I),False,34963,None)
    j['accessors']=acc; j['bufferViews']=bv; j['buffers']=[{'byteLength':len(buf)}]; j['extensionsUsed']=['KHR_mesh_quantization']; j['extensionsRequired']=['KHR_mesh_quantization']; j['asset']={'version':'2.0','generator':'Blender 5.2 + storybook packer'}
    for m in j.get('materials',[]): m.clear(); m.update({'name':'storybook'})
    js=json.dumps(j,separators=(',',':')).encode(); js+=b' '*(-len(js)%4); o=struct.pack('<III',0x46546C67,2,28+len(js)+len(buf))+struct.pack('<II',len(js),0x4E4F534A)+js+struct.pack('<II',len(buf),0x004E4942)+bytes(buf); open(f,'wb').write(o); print(f,len(o))
