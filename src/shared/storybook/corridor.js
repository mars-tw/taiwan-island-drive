// A long strip of painted landscape that follows a railway or a road.
// The land is cut into chunks; each chunk is at most five draw calls (land, paving, props, plants, shade).
import * as THREE from 'three';
import {CardBatch,ShadowBatch,StaticBatch,groundMaterial,stripMaterial,kitMaterial,cardMaterial,shadowMaterial,waterMaterial,createSky,createBackdrop,createMood,setMood,seeded,smooth} from './paint.js';

export const LAYER={grass:0,ballast:1,asphalt:2,sand:3,moss:4,sea:5,brick:6,slab:7,coral:8,paddy:9,gold:10,veg:11,plain:-1};
export class Strips{
  constructor(){this.p=[];this.n=[];this.u=[];this.l=[];this.c=[];this.i=[];}
  /** Paves along the route: rows of [lateral, height] points swept from s0 to s1. */
  sweep(at,s0,s1,step,shape,layer,{scale=.25,tint=[1,1,1],across=true}={}){
    if(s1<=s0)return;const n=Math.max(1,Math.ceil((s1-s0)/step)),first=typeof shape==='function'?shape(0):shape,m=first.length,base=this.p.length/3;let run=0;const us=first.map((q,i)=>{if(i)run+=Math.hypot(q[0]-first[i-1][0],q[1]-first[i-1][1]);return run;});
    for(let i=0;i<=n;i++){const s=s0+(s1-s0)*i/n,o=at(s),c=Math.cos(o.h),k=Math.sin(o.h),profile=typeof shape==='function'?shape(i/n):shape;
      for(let j=0;j<m;j++){const [x,y,ao=1]=profile[j];this.p.push(o.x+x*c,o.y+y,s-x*k);const a=profile[Math.max(0,j-1)],b=profile[Math.min(m-1,j+1)],dx=b[0]-a[0],dy=b[1]-a[1],q=Math.hypot(dx,dy)||1,sg=dx>=0?1:-1;this.n.push(-dy/q*sg*c,Math.abs(dx)/q,dy/q*sg*k);
        this.u.push(across?-us[j]*scale:-s*scale,across?-s*scale:-us[j]*scale);this.l.push(layer);this.c.push(tint[0]*ao,tint[1]*ao,tint[2]*ao);
        if(i<n&&j<m-1){const v=base+i*m+j;if(profile[j+1][0]>=x)this.i.push(v,v+m,v+1,v+1,v+m,v+m+1);else this.i.push(v,v+1,v+m,v+1,v+m+1,v+m);}
      }}
  }
  build(material){if(!this.i.length)return null;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(this.n,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(this.u,2));g.setAttribute('aLayer',new THREE.Float32BufferAttribute(this.l,1));g.setAttribute('color',new THREE.Float32BufferAttribute(this.c,3));g.setIndex(this.i);g.computeBoundingSphere();const mesh=new THREE.Mesh(g,material);mesh.name='PaintedPaving';return mesh;}
}
/**
 * spec: {mood, sky, backdrop:{atlas,strips}, ground:[layers], scales, xs, land(x,s)->{y,w:[4],t:[3]}, water?, cards:[atlas...], kit:'kit'|'kitn', kitLit, chunk(ctx)}
 * at(s) gives the centre line: {x,y,h} with h the heading.
 */
export class Corridor{
  /** defer: leave the chunks to fill(), so a phone can build them a few milliseconds at a time. */
  constructor({library,kit,spec,at,start,end,chunk=120,quality='high',view=620,defer=false}){
    this.library=library;this.spec=spec;this.at=at;this.root=new THREE.Group();this.root.name='StorybookLandscape';this.chunks=[];this.low=quality==='low';this.view=Math.min(view,(spec.mood.fogRange?.[1]??620)+20);this.ready=[];
    this.mood=createMood();setMood(this.mood,spec.mood);if(this.low)this.shorten();const bind=(name,uniform,options)=>this.ready.push(library.bind(name,uniform,options));
    this.materials={ground:groundMaterial(this.mood,spec.ground,spec.scales),strip:stripMaterial(this.mood),kit:kitMaterial(this.mood,{lit:spec.kitLit??1}),shade:shadowMaterial(this.mood,spec.shade??.42)};
    bind('ground',this.materials.ground.uniforms.uMap,{array:true});bind('ground',this.materials.strip.uniforms.uMap,{array:true});bind(spec.kit??'kit',this.materials.kit.uniforms.uMap,{});
    if(spec.kit2){this.materials.kit2=kitMaterial(this.mood,{lit:spec.kit2Lit??1});bind(spec.kit2,this.materials.kit2.uniforms.uMap,{});}
    if(spec.glow){this.materials.glow=shadowMaterial(this.mood,spec.glowPower??.55);this.materials.glow.uniforms.uColor.value.set(spec.glow).multiplyScalar(2.86);this.materials.glow.blending=THREE.AdditiveBlending;}
    for(const atlas of spec.cards){const m=cardMaterial(this.mood);this.materials[`cards:${atlas}`]=m;bind(atlas,m.uniforms.uMap,{});}
    this.sky=createSky(library,this.mood,spec.sky.name,spec.sky);this.ready.push(this.sky.userData.ready);this.root.add(this.sky);
    this.backdrops=[].concat(spec.backdrop??[]).map(b=>{const mesh=createBackdrop(library,this.mood,b.atlas,b.strips);if(b.tint)mesh.material.uniforms.uTint.value.set(b.tint);mesh.userData.follow=b.follow??.86;this.ready.push(mesh.userData.ready);this.root.add(mesh);return mesh;});
    if(spec.water){this.materials.water=waterMaterial(this.mood,spec.water);bind('ground',this.materials.water.uniforms.uMap,{array:true});this.addWater(start,end);}
    this.addApron(start,end);
    this.todo=[];for(let s=start;s<end;s+=chunk)this.todo.push([s,Math.min(end,s+chunk)]);this.kit=kit;if(!defer)for(const [a,b] of this.todo.splice(0))this.addChunk(kit,a,b);
  }
  /** Builds the waiting chunks one by one, up to a distance. slice() gives the main thread back in between. */
  async fill(slice=async()=>{},to=Infinity){
    while(this.todo.length&&this.todo[0][0]<to&&!this.gone){this.addChunk(this.kit,...this.todo.shift());await slice();}
  }
  addWater(start,end){
    // rows across the shore: vertex value 1 at the beach, 0 in deep water
    const {side,shore,level}=this.spec.water,out=[-6,0,7,18,40,90,220,700,2600],p=[],v=[],index=[],n=Math.ceil((end-start+2400)/60);
    for(let i=0;i<=n;i++){const s=start-1200+(end-start+2400)*i/n,o=this.at(Math.max(start,Math.min(end,s))),line=shore(s);out.forEach((d,j)=>{p.push(o.x+side*(line+d),level,s);v.push(j<2?1:Math.max(0,1-d/46));if(i<n&&j<out.length-1){const a=i*out.length+j,b=a+out.length;side>0?index.push(a,b,a+1,a+1,b,b+1):index.push(a,a+1,b,a+1,b+1,b);}});}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('aShore',new THREE.Float32BufferAttribute(v,1));g.setIndex(index);const mesh=new THREE.Mesh(g,this.materials.water);mesh.frustumCulled=false;mesh.name='PaintedSea';this.water=mesh;this.root.add(mesh);
  }
  /** Low, wide land far beside the route so no edge ever shows. */
  addApron(start,end){
    const xs=this.spec.xs,p=[],w=[],c=[],nrm=[],index=[],n=Math.ceil((end-start+1600)/120),sides=[[xs[0],xs[0]*1.6-60,xs[0]*2.6-300],[xs.at(-1),xs.at(-1)*1.6+60,xs.at(-1)*2.6+300]];
    for(const [side,xx] of sides.entries()){const base=p.length/3;for(let i=0;i<=n;i++){const s=start-800+(end-start+1600)*i/n,o=this.at(Math.max(start,Math.min(end,s)));xx.forEach((x,j)=>{const q=this.spec.land(xx[0],s);p.push(o.x+x,q.y-(j?.4+j*1.5:.25),s);w.push(...q.w);c.push(...q.t);nrm.push(0,1,0);if(i<n&&j<2){const a=base+i*3+j,b=a+3;side?index.push(a,b,a+1,a+1,b,b+1):index.push(a,a+1,b,a+1,b+1,b);}});}}
    for(const s of [start-60,end+60]){const sg=s<start?-1:1,base=p.length/3,o=this.at(s<start?start:end);for(let j=0;j<2;j++)for(const x of [xs[0],-40,40,xs.at(-1)]){const q=this.spec.land(x,s<start?start:end);p.push(o.x+x,q.y-.15-j*.5,s-sg*62+sg*j*900);w.push(...q.w);c.push(...q.t);nrm.push(0,1,0);}for(let j=0;j<3;j++){const a=base+j,b=a+4;sg>0?index.push(a,b,a+1,a+1,b,b+1):index.push(a,a+1,b,a+1,b+1,b);}}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nrm,3));g.setAttribute('aWeight',new THREE.Float32BufferAttribute(w,4));g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));g.setAttribute('aAcross',new THREE.Float32BufferAttribute(p.filter((_,i)=>i%3===0),1));g.setIndex(index);const mesh=new THREE.Mesh(g,this.materials.ground);mesh.frustumCulled=false;mesh.name='FarLand';this.root.add(mesh);
  }
  landMesh(s0,s1){
    const xs=this.spec.xs,step=this.low?10:6,n=Math.ceil((s1-s0)/step),m=xs.length,p=[],w=[],c=[],index=[],N=[],U=[],mid=xs.findIndex(x=>x>=0);
    for(let i=0;i<=n;i++){const s=s0+(s1-s0)*i/n,o=this.at(s),row=xs.map(x=>this.spec.land(x,s)),arc=[];
      // measure along the slope, so grass is not stretched on steep banks
      for(let j=mid,a=xs[mid];j<m;j++){if(j>mid)a+=Math.hypot(xs[j]-xs[j-1],row[j].y-row[j-1].y);arc[j]=a;}for(let j=mid-1,a=arc[mid];j>=0;j--){a-=Math.hypot(xs[j+1]-xs[j],row[j+1].y-row[j].y);arc[j]=a;}
      for(let j=0;j<m;j++){const x=xs[j],q=row[j],e=1.5,dx=(this.spec.land(x+e,s).y-this.spec.land(x-e,s).y)/(2*e),dz=(this.spec.land(x,s+e).y-this.spec.land(x,s-e).y)/(2*e),l=Math.hypot(dx,1,dz);p.push(o.x+x,q.y,s);U.push(o.x+arc[j]);N.push(-dx/l,1/l,-dz/l);w.push(...q.w);c.push(...q.t);if(i<n&&j<m-1){const a=i*m+j,b=a+m;index.push(a,b,a+1,a+1,b,b+1);}}}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('aWeight',new THREE.Float32BufferAttribute(w,4));g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));g.setAttribute('aAcross',new THREE.Float32BufferAttribute(U,1));g.setIndex(index);g.computeBoundingSphere();const mesh=new THREE.Mesh(g,this.materials.ground);mesh.name='PaintedLand';return mesh;
  }
  addChunk(kit,s0,s1){
    const {spec,at}=this,batch=new StaticBatch(kit),batch2=new StaticBatch(kit),glow=new ShadowBatch(),strips=new Strips(),shade=new ShadowBatch(),cards={},random=seeded(Math.round(s0*3.7)+(spec.seed??1)),low=this.low;for(const a of spec.cards)cards[a]=new CardBatch(a);
    const ctx={s0,s1,at,batch,batch2,glow,strips,shade,cards,random,low,density:low?.5:1,ground:(x,s)=>spec.land(x,s).y,
      /** world position of a point beside the route */
      pos(x,s){const o=at(s);return {x:o.x+x,y:spec.land(x,s).y,z:s,h:o.h};},
      /** plant a painted cut-out with its own soft shade */
      plant(atlas,name,x,s,height,o={}){const q=this.pos(x,s),y=(o.y??q.y);cards[atlas].add(name,q.x,y,q.z,height,{flip:random()<.5,...o});
        if(o.shade!==0&&height>1.1){const r=height*(o.shade??.62),e=1.2,gx=(spec.land(x+e,s).y-spec.land(x-e,s).y)/(2*e),gz=(spec.land(x,s+e).y-spec.land(x,s-e).y)/(2*e);if(Math.abs(gx)<.7)shade.add(q.x-r*.16,y+.03,q.z+r*.10,r*1.15,r*.8,{gx,gz});}},
      /** put a kit model beside the route; yaw 0 faces the travel direction */
      put(name,x,s,{yaw=0,scale=1,y=null,shade:sh=0,tint,second=false,plinth=false}={}){const q=this.pos(x,s);if(plinth)batch.place('plinth',q.x,q.y+.05,q.z,q.h+yaw,scale);(second?batch2:batch).place(name,q.x,y??q.y,q.z,q.h+yaw,scale,tint);if(sh){const [w,d]=sh;shade.add(q.x-.5,(y??q.y)+.04,q.z+.3,w,d,{yaw:q.h+yaw,box:1});}}
    };
    spec.chunk(ctx);const group=new THREE.Group();group.add(this.landMesh(s0,s1));
    for(const mesh of [strips.build(this.materials.strip),shade.build(this.materials.shade),batch.build(this.materials.kit),spec.kit2?batch2.build(this.materials.kit2):null,spec.glow?glow.build(this.materials.glow):null,...spec.cards.map(a=>cards[a].build(this.materials[`cards:${a}`]))])if(mesh)group.add(mesh);
    this.root.add(group);this.chunks.push({s0,s1,group});
  }
  update(s,time,camera,behind=90){
    this.mood.uTime.value=time;const ahead=behind>90?120:this.view;for(const c of this.chunks)c.group.visible=c.s1>s-behind&&c.s0<s+ahead;
    for(const b of this.backdrops)b.position.set(camera.position.x*.96,0,s*b.userData.follow+(1-b.userData.follow)*420);
  }
  /** Slow phones: bring the haze closer and draw less behind it. */
  shorten(){this.view*=.72;this.mood.uFogRange.value.multiplyScalar(.72);}
  whenReady(){return Promise.all(this.ready);}
  dispose(){this.gone=true;const g=new Set(),m=new Set(Object.values(this.materials));this.root.traverse(o=>{if(o.geometry)g.add(o.geometry);if(o.material)m.add(o.material);});g.forEach(x=>x.dispose());m.forEach(x=>x.dispose());this.root.removeFromParent();this.root.clear();}
}
export {smooth,seeded};
