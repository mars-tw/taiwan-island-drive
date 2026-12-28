// Storybook rendering kit shared by the train, car and flight scenes.
// Everything is drawn with hand-painted textures and one soft two-tone light, so the
// driving scenes look like the illustrations in the menus. No realtime shadow maps are used.
import * as THREE from 'three';
import {assetUrl} from '../paths.js';
import atlasData from './atlas.js';

export const ATLAS=atlasData;
const SRGB=THREE.SRGBColorSpace;
const col=hex=>new THREE.Color(hex);

/**
 * A truly opaque canvas. Cut-out edges use alpha as sample coverage; with a see-through canvas
 * those edges would let the white page shine through as pale outlines.
 */
export function createRenderer(canvas){
  const context=canvas.getContext('webgl2',{alpha:false,antialias:true,depth:true,stencil:false,powerPreference:'high-performance'});
  const renderer=new THREE.WebGLRenderer(context?{canvas,context}:{canvas,antialias:true,powerPreference:'high-performance'});
  renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.NoToneMapping;return renderer;
}

/**
 * Watches the frame rate while playing and steps the picture down on slow phones:
 * level 1 draws at pixel ratio 1, level 2 also shortens the view. Never saved, never steps back up.
 * Automated browsers draw in software, so they are left at full quality.
 */
export class FrameGuard{
  constructor(apply){this.apply=apply;this.level=0;this.samples=[];this.last=0;this.rest=60;this.off=typeof navigator!=='undefined'&&navigator.webdriver===true;}
  tick(now){
    if(this.off||this.level>1)return;const d=now-this.last;this.last=now;if(d>250||d<=0){this.samples.length=0;return;}if(this.rest>0){this.rest--;return;}
    this.samples.push(d);if(this.samples.length<100)return;const sorted=this.samples.sort((a,b)=>a-b),median=sorted[50];this.samples=[];
    if(median>27){this.level++;this.rest=60;this.apply(this.level);}
  }
}

/* ---------------------------------------------------------------- textures */
// WKWebView can advertise ETC2 yet sample corrupt sky and terrain without a JS error.
// Use the bundled WebP images there, including iPads that request desktop content.
function useDecodedPaint({Capacitor,location,navigator}){
  return location?.protocol==='capacitor:' || Capacitor?.getPlatform?.()==='ios'
    || /iPhone|iPad|iPod/.test(navigator?.userAgent??'')
    || (navigator?.platform==='MacIntel' && navigator.maxTouchPoints>1);
}
async function inflate(buffer){
  const stream=new Blob([buffer]).stream().pipeThrough(new DecompressionStream('deflate'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
export class PaintLibrary{
  constructor(renderer,low=false){
    this.renderer=renderer;this.low=low;this.entries=new Map();this.anisotropy=low?1:Math.min(4,renderer.capabilities.getMaxAnisotropy());
    this.compressed=!useDecodedPaint(globalThis)&&renderer.extensions.has('WEBGL_compressed_texture_etc')&&typeof DecompressionStream==='function';
    this.blank=new THREE.DataTexture(new Uint8Array([200,220,210,0]),1,1);this.blank.needsUpdate=true;
    this.blankArray=new THREE.DataArrayTexture(new Uint8Array([120,170,90,255]),1,1,1);this.blankArray.needsUpdate=true;
  }
  /** Loads once, then fills every uniform that asked for the picture. */
  bind(name,uniform,options={}){
    uniform.value??=options.array?this.blankArray:this.blank;
    let entry=this.entries.get(name);
    if(!entry){entry={bytes:0,texture:null};entry.promise=this.load(name,options,entry).then(texture=>{entry.texture=texture;return texture;});this.entries.set(name,entry);}
    entry.used=true;return entry.promise.then(texture=>{uniform.value=texture;return texture;});
  }
  async load(name,{array=false,mirror=false,repeat=false,mips=true}={},entry){
    let texture;
    if(this.compressed)try{texture=await this.loadPacked(name,array,entry);}catch(error){console.warn(`Packed picture ${name}: ${error.message}`);}
    if(!texture)texture=await this.loadPicture(name,array,mips,entry);
    texture.colorSpace=SRGB;texture.wrapS=mirror?THREE.MirroredRepeatWrapping:repeat||array?THREE.RepeatWrapping:THREE.ClampToEdgeWrapping;
    texture.wrapT=repeat||array?THREE.RepeatWrapping:THREE.ClampToEdgeWrapping;texture.magFilter=THREE.LinearFilter;
    const chain=texture.isCompressedTexture?texture.mipmaps.length>1:mips;texture.minFilter=chain?THREE.LinearMipmapLinearFilter:THREE.LinearFilter;
    texture.anisotropy=repeat||array?this.anisotropy:1;texture.needsUpdate=true;return texture;
  }
  async loadPacked(name,array,entry){
    const response=await fetch(assetUrl(`storybook/${name}.sbt`));if(!response.ok)throw new Error(`HTTP ${response.status}`);
    const buffer=await response.arrayBuffer(),head=new DataView(buffer);if(head.getUint32(0,true)!==0x31544253)throw new Error('unknown header');
    let width=head.getUint16(4,true),height=head.getUint16(6,true);const levels=head.getUint8(8),layers=head.getUint8(9),alpha=head.getUint8(10)===1;
    const data=await inflate(buffer.slice(12)),block=alpha?16:8,mipmaps=[];let at=0;
    // Older phones start one level lower: a quarter of the memory, still sharp at pixel ratio 1.
    const skip=this.low&&levels>3&&Math.max(width,height)>=512?1:0;
    for(let i=0;i<levels;i++){
      const w=Math.max(1,width>>i),h=Math.max(1,height>>i),size=Math.ceil(w/4)*Math.ceil(h/4)*block*layers;
      if(i>=skip)mipmaps.push({data:data.subarray(at,at+size),width:w,height:h});at+=size;
    }
    if(skip){width>>=1;height>>=1;}
    entry.bytes=mipmaps.reduce((sum,m)=>sum+m.data.length,0);const format=alpha?THREE.RGBA_ETC2_EAC_Format:THREE.RGB_ETC2_Format;
    return array?new THREE.CompressedArrayTexture(mipmaps,width,height,layers,format,THREE.UnsignedByteType):new THREE.CompressedTexture(mipmaps,width,height,format,THREE.UnsignedByteType);
  }
  async loadPicture(name,array,mips,entry){
    const image=await new THREE.ImageLoader().loadAsync(assetUrl(`storybook/${name}.webp`));
    if(array){
      // Decode a layer at a time so the 12-layer terrain never needs a 6144px canvas.
      const size=image.width,layers=image.height/size,stride=size*size*4;
      if(!Number.isInteger(layers)||layers<1)throw new Error(`Invalid layer count for ${name}`);
      const canvas=document.createElement('canvas');canvas.width=canvas.height=size;
      const ctx=canvas.getContext('2d',{willReadFrequently:true}),data=new Uint8Array(stride*layers);
      ctx.globalCompositeOperation='copy';
      for(let i=0;i<layers;i++){
        ctx.drawImage(image,0,i*size,size,size,0,0,size,size);
        data.set(ctx.getImageData(0,0,size,size).data,i*stride);
      }
      canvas.width=canvas.height=0;
      const texture=new THREE.DataArrayTexture(data,size,size,layers);
      texture.format=THREE.RGBAFormat;texture.generateMipmaps=true;entry.bytes=size*size*4*layers*4/3;return texture;
    }
    const texture=new THREE.Texture(image);texture.flipY=false;texture.generateMipmaps=mips;texture.premultiplyAlpha=false;entry.bytes=image.width*image.height*4*(mips?4/3:1);return texture;
  }
  /** Sends every picture to the graphics chip ahead of the first draw, one at a time. */
  async upload(slice=async()=>{}){for(const entry of [...this.entries.values()]){const texture=await entry.promise.catch(()=>null);if(texture&&!entry.sent&&this.entries.size){entry.sent=true;this.renderer.initTexture?.(texture);await slice();}}}
  /** Between maps: forget pictures the next map does not ask for. */
  begin(){for(const entry of this.entries.values())entry.used=false;}
  release(){for(const [name,entry] of this.entries)if(!entry.used){this.entries.delete(name);entry.promise.then(texture=>texture.dispose()).catch(()=>{});}}
  bytes(){let sum=0;for(const entry of this.entries.values())sum+=entry.bytes;return Math.round(sum);}
  dispose(){for(const entry of this.entries.values())entry.promise.then(texture=>texture.dispose()).catch(()=>{});this.entries.clear();this.blank.dispose();this.blankArray.dispose();}
}

/**
 * A lid over the part of the picture that the painted dashboard hides: it only fills the depth buffer, first of all,
 * so the graphics chip skips every pixel behind it. top: heights along the width, 0 at the upper edge and 1 at the lower.
 */
export function createLid(){
  const material=new THREE.ShaderMaterial({colorWrite:false,depthFunc:THREE.AlwaysDepth,depthWrite:true,toneMapped:false,side:THREE.DoubleSide,vertexShader:'void main(){gl_Position=vec4(position.xy,-1.,1.);}',fragmentShader:'void main(){gl_FragColor=vec4(0.);}'});
  const lid=new THREE.Mesh(new THREE.BufferGeometry(),material);lid.name='DashboardLid';lid.frustumCulled=false;lid.renderOrder=-1000;lid.visible=false;
  lid.cover=top=>{
    lid.geometry.dispose();lid.geometry=new THREE.BufferGeometry();lid.visible=!!top?.length;if(!lid.visible)return;const p=[],index=[];
    top.forEach((y,i)=>{const x=i/(top.length-1)*2-1;p.push(x,Math.min(1,1-2*y),0,x,-1,0);if(i){const k=i*2;index.push(k-2,k-1,k,k,k-1,k+1);}});
    lid.geometry.setAttribute('position',new THREE.Float32BufferAttribute(p,3));lid.geometry.setIndex(index);
  };
  lid.dispose=()=>{lid.geometry.dispose();material.dispose();};return lid;
}
/**
 * Draws a scene once ahead of time, one part after another, into a stamp-sized picture nobody sees.
 * That sends the meshes to the graphics chip and finishes the shaders in small steps, so the first real frame is cheap.
 */
export async function warmDraw(renderer,scene,camera,parts,slice=async()=>{}){
  if(!renderer.setRenderTarget)return;const target=new THREE.WebGLRenderTarget(16,16),seen=parts.map(p=>p.visible),loose=[];for(const p of parts)p.visible=false;
  const draw=()=>{renderer.setRenderTarget(target);renderer.render(scene,camera);renderer.setRenderTarget(null);};
  try{draw();await slice();for(const p of parts){p.visible=true;p.traverse(o=>{if(o.isMesh&&o.frustumCulled){o.frustumCulled=false;loose.push(o);}});draw();p.visible=false;await slice();}}
  finally{parts.forEach((p,i)=>{p.visible=seen[i];});for(const o of loose)o.frustumCulled=true;target.dispose();}
}

/* ----------------------------------------------------------------- light */
/** One light description per place. Colours multiply the painted textures. */
export function createMood(){
  return {uSun:{value:col('#fff6e2')},uShade:{value:col('#b9c8e6')},uDir:{value:new THREE.Vector3(.45,.8,-.4).normalize()},
    uFog:{value:col('#cfe9f7')},uFogRange:{value:new THREE.Vector2(120,620)},uFogMax:{value:.86},uTime:{value:0},uTint:{value:col('#ffffff')},uNight:{value:0}};
}
export function setMood(mood,m){
  mood.uSun.value.set(m.sun??'#fff6e2').multiplyScalar(m.sunPower??1.06);mood.uShade.value.set(m.shade??'#b9c8e6');mood.uDir.value.fromArray(m.dir??[.45,.8,-.4]).normalize();
  mood.uFog.value.set(m.fog??'#cfe9f7');mood.uFogRange.value.fromArray(m.fogRange??[120,620]);mood.uFogMax.value=m.fogMax??.86;mood.uTint.value.set(m.tint??'#ffffff');mood.uNight.value=m.night??0;
}
const FOG=`uniform vec3 uFog;uniform vec2 uFogRange;uniform float uFogMax;
vec3 haze(vec3 c,float d){float f=clamp((d-uFogRange.x)/(uFogRange.y-uFogRange.x),0.,1.);return mix(c,uFog,f*(2.-f)*uFogMax);}
// solid things melt completely before their chunk is switched off, so nothing pops into view
vec3 melt(vec3 c,float d){float f=clamp((d-uFogRange.x)/(uFogRange.y-uFogRange.x),0.,1.);return mix(c,uFog,max(f*(2.-f)*uFogMax,smoothstep(.80,.99,f)));}`;
const OUT=`
#include <colorspace_fragment>`;
const material=(mood,extra,options)=>{const uniforms={...mood};for(const [k,v] of Object.entries(extra))uniforms[k]=v&&typeof v==='object'&&'value' in v?v:{value:v};return new THREE.ShaderMaterial({uniforms,toneMapped:false,...options});};

/** Painted ground: up to four pictures blended by vertex weight. */
export function groundMaterial(mood,layers,scales=[.16,.16,.16,.16]){
  return material(mood,{uMap:{value:null},uLayer:new THREE.Vector4(...layers),uScale:new THREE.Vector4(...scales)},{
    vertexShader:`attribute vec4 aWeight;attribute vec3 color;attribute float aAcross;varying vec4 vW;varying vec3 vC;varying vec3 vP;varying float vD;varying vec3 vN;
      void main(){vW=aWeight;vC=color;vec4 w=modelMatrix*vec4(position,1.);vP=vec3(aAcross,w.yz);vN=normalize(mat3(modelMatrix)*normal);vec4 v=viewMatrix*w;vD=length(v.xyz);gl_Position=projectionMatrix*v;}`,
    fragmentShader:`precision highp sampler2DArray;uniform sampler2DArray uMap;uniform vec4 uLayer,uScale;uniform vec3 uSun,uShade,uDir,uTint;varying vec4 vW;varying vec3 vC;varying vec3 vP;varying float vD;varying vec3 vN;${FOG}
      void main(){vec2 p=vec2(-vP.x,-vP.z);
        vec3 a=texture(uMap,vec3(p*uScale.x,uLayer.x)).rgb,b=texture(uMap,vec3(p*uScale.y,uLayer.y)).rgb,c=texture(uMap,vec3(p*uScale.z,uLayer.z)).rgb,d=texture(uMap,vec3(p*uScale.w,uLayer.w)).rgb;
        // a second, much larger reading of the first picture hides the repeats
        float big=texture(uMap,vec3(p.yx*uScale.x*.071,uLayer.x)).g;vec3 t=a*vW.x+b*vW.y+c*vW.z+d*vW.w;t*=mix(1.,.72+big*1.35,min(1.,vW.x+.35));
        float s=smoothstep(.05,.75,dot(normalize(vN),uDir));gl_FragColor=vec4(melt(t*vC*mix(uShade,uSun,s)*uTint,vD),1.);${OUT}}`
  });
}
/** Roads, ballast, platforms: one picture per strip, chosen by vertex. */
export function stripMaterial(mood){
  return material(mood,{uMap:{value:null}},{
    vertexShader:`attribute float aLayer;attribute vec3 color;varying vec2 vUv;flat varying float vL;varying vec3 vC;varying float vD;varying vec3 vN;
      void main(){vUv=uv;vL=aLayer;vC=color;vN=normalize(mat3(modelMatrix)*normal);vec4 v=modelViewMatrix*vec4(position,1.);vD=length(v.xyz);gl_Position=projectionMatrix*v;}`,
    fragmentShader:`precision highp sampler2DArray;uniform sampler2DArray uMap;uniform vec3 uSun,uShade,uDir,uTint;varying vec2 vUv;flat varying float vL;varying vec3 vC;varying float vD;varying vec3 vN;${FOG}
      void main(){vec3 t=vL<-.5?vec3(1.):texture(uMap,vec3(vUv,vL)).rgb;float s=smoothstep(.0,.7,dot(normalize(vN),uDir));gl_FragColor=vec4(melt(t*vC*mix(uShade,uSun,s)*uTint,vD),1.);${OUT}}`
  });
}
/** Buildings and props from the Blender kit. Vertex colour carries the baked contact shading. */
export function kitMaterial(mood,{instanced=false,lit=1}={}){
  return material(mood,{uMap:{value:null},uLit:lit},{side:THREE.FrontSide,alphaToCoverage:true,
    vertexShader:`attribute vec3 color;varying vec2 vUv;varying vec3 vC;varying float vD;varying vec3 vN;
      void main(){vUv=uv;vC=color;vec4 p=vec4(position,1.);vec3 n=normal;
        #ifdef USE_INSTANCING
        p=instanceMatrix*p;n=mat3(instanceMatrix)*n;
        #endif
        vN=normalize(mat3(modelMatrix)*n);vec4 v=modelViewMatrix*p;vD=length(v.xyz);gl_Position=projectionMatrix*v;}`,
    fragmentShader:`uniform sampler2D uMap;uniform vec3 uSun,uShade,uDir,uTint;uniform float uLit;varying vec2 vUv;varying vec3 vC;varying float vD;varying vec3 vN;${FOG}
      void main(){vec4 t=texture2D(uMap,vUv,-.6);float a=clamp((t.a-.5)/max(fwidth(t.a),.001)+.5,0.,1.);if(a<.02)discard;
        float s=smoothstep(-.12,.55,dot(normalize(vN),uDir));vec3 light=mix(vec3(1.),mix(uShade,uSun,s),uLit);gl_FragColor=vec4(melt(t.rgb*vC*light*uTint,vD),a);${OUT}}`
  });
}
/** Trees, flowers, stalls: painted cut-outs. They turn to the viewer around their own trunk. */
export function cardMaterial(mood,{fog=1}={}){
  return material(mood,{uMap:{value:null},uFogAmount:fog},{side:THREE.DoubleSide,alphaToCoverage:true,
    vertexShader:`attribute vec3 iPos;attribute vec2 iSize;attribute vec4 iRect;attribute vec3 iTint;attribute vec2 iTurn;uniform float uTime;varying vec2 vUv;varying vec3 vC;varying float vD;varying float vY;
      void main(){vec2 to=cameraPosition.xz-iPos.xz;vec3 r=iTurn.x>-50.?vec3(cos(iTurn.x),0.,-sin(iTurn.x)):normalize(vec3(to.y,0.,-to.x)+vec3(1e-4,0.,0.));
        float sway=iTurn.y*sin(uTime*1.3+iPos.x*.31+iPos.z*.23)*position.y*position.y;
        vec3 p=iPos+r*(position.x*iSize.x+sway)+vec3(0.,position.y*iSize.y,0.);vUv=vec2(iRect.x+(position.x+.5)*iRect.z,iRect.y+(1.-position.y)*iRect.w);vC=iTint;vY=position.y*iSize.y;
        vec4 v=viewMatrix*vec4(p,1.);vD=length(v.xyz);gl_Position=projectionMatrix*v;}`,
    fragmentShader:`uniform sampler2D uMap;uniform vec3 uTint;uniform float uFogAmount;varying vec2 vUv;varying vec3 vC;varying float vD;varying float vY;${FOG}
      void main(){vec4 t=texture2D(uMap,vUv,-.5);float a=clamp((t.a-.45)/max(fwidth(t.a),.001)+.5,0.,1.);if(a<.02)discard;
        vec3 c=t.rgb*vC*uTint*mix(.70,1.,smoothstep(0.,.9,vY));gl_FragColor=vec4(mix(c,melt(c,vD),uFogAmount),a);${OUT}}`
  });
}
/** Soft shade under trees, houses and vehicles. Drawn once, never recalculated. */
export function shadowMaterial(mood,opacity=.42){
  return material(mood,{uOpacity:opacity,uColor:col('#12306a')},{transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4,
    vertexShader:`attribute vec3 iPos;attribute vec4 iShape;attribute vec3 iSlope;varying vec2 vQ;varying float vS;varying float vD;
      void main(){vQ=position.xz*2.;vS=iSlope.z;float c=cos(iShape.z),s=sin(iShape.z);vec2 q=vec2(position.x*iShape.x,position.z*iShape.y);q=vec2(q.x*c+q.y*s,-q.x*s+q.y*c);
        vec4 v=modelViewMatrix*vec4(iPos.x+q.x,iPos.y+q.x*iSlope.x+q.y*iSlope.y+.05,iPos.z+q.y,1.);vD=length(v.xyz);gl_Position=projectionMatrix*v;}`,
    fragmentShader:`uniform vec3 uColor;uniform float uOpacity;uniform vec2 uFogRange;varying vec2 vQ;varying float vS;varying float vD;
      void main(){vec2 q=abs(vQ);float round_=1.-smoothstep(.35,1.,length(vQ));float box=(1.-smoothstep(.72,1.,q.x))*(1.-smoothstep(.72,1.,q.y));float a=mix(round_,box,vS)*uOpacity*(1.-smoothstep(uFogRange.x,uFogRange.y*.7,vD));if(a<.004)discard;gl_FragColor=vec4(uColor*.35,a);${OUT}}`
  });
}
/** Sea: the painted wave picture read twice, brighter toward the horizon. */
export function waterMaterial(mood,{layer=5,scale=.045,deep='#0f86c8',shallow='#53d6dc',sky='#c8ecfb',glaze=.62}={}){
  return material(mood,{uMap:{value:null},uLayerW:layer,uScaleW:scale,uDeep:col(deep),uShallow:col(shallow),uSky:col(sky),uGlaze:glaze},{
    vertexShader:`attribute float aShore;varying vec3 vP;varying float vD;varying float vS;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vS=aShore;vec4 v=viewMatrix*w;vD=length(v.xyz);gl_Position=projectionMatrix*v;}`,
    fragmentShader:`precision highp sampler2DArray;uniform sampler2DArray uMap;uniform float uTime,uLayerW,uScaleW,uGlaze;uniform vec3 uDeep,uShallow,uSky,uTint;varying vec3 vP;varying float vD;varying float vS;${FOG}
      void main(){vec2 p=vP.xz*uScaleW;vec3 a=texture(uMap,vec3(p+vec2(uTime*.011,uTime*.006),uLayerW)).rgb,b=texture(uMap,vec3(p.yx*.43-vec2(uTime*.007,0.),uLayerW)).rgb;
        float l=dot(a*.6+b*.5,vec3(.3,.55,.15));vec3 c=mix(uDeep,uShallow,clamp(vS,0.,1.))*(.42+l*1.25);c+=smoothstep(.62,.95,max(a.r,b.r))*.55;
        float g=1.-clamp(abs(normalize(cameraPosition-vP).y)*3.4,0.,1.);c=mix(c,uSky,g*g*uGlaze);
        float foam=smoothstep(.80,.97,vS+.10*sin(uTime*.8+vP.z*.11+vP.x*.09)+a.r*.16-.10);c=mix(c,vec3(1.),foam*.88);gl_FragColor=vec4(haze(c*uTint,vD),1.);${OUT}}`
  });
}
/** Painted sky wrapped four times around, mirrored so no seam shows. */
export function createSky(library,mood,name,{turn=0,low='#d8effa',lift=.02}={}){
  const uniforms={uMap:{value:null},uTurn:{value:turn},uLow:{value:col(low)},uLift:{value:lift}};
  const mesh=new THREE.Mesh(new THREE.SphereGeometry(1,40,20),new THREE.ShaderMaterial({uniforms,side:THREE.BackSide,depthWrite:false,depthTest:false,toneMapped:false,
    vertexShader:`varying vec3 vDir;void main(){vDir=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position*100.,1.);gl_Position=p.xyww;}`,
    fragmentShader:`uniform sampler2D uMap;uniform float uTurn,uLift;uniform vec3 uLow;varying vec3 vDir;void main(){vec3 d=normalize(vDir);float az=atan(d.x,d.z)/6.2831853*4.+uTurn,el=asin(clamp(d.y,-1.,1.))/1.0472-uLift;
      vec3 c=texture2D(uMap,vec2(az,1.-clamp(el,.006,.994))).rgb;c=mix(uLow,c,smoothstep(-.005,.075,el));gl_FragColor=vec4(c,1.);${OUT}}`}));
  mesh.frustumCulled=false;mesh.renderOrder=-100;mesh.name='PaintedSky';mesh.userData.ready=library.bind(name,uniforms.uMap,{mirror:true,mips:false});return mesh;
}
/** Far mountains, skylines and islands: painted strips on arcs around the viewer. */
/** A long row made of one strip, every second copy turned over so the joins match. */
export function row(rect,from,to,count,options={}){return Array.from({length:count},(_,i)=>({rect,from:from+(to-from)*i/count,to:from+(to-from)*(i+1)/count,...options,flip:i%2===1}));}
export function createBackdrop(library,mood,atlas,strips){
  const {w:W,h:H,r}=ATLAS[atlas],pos=[],uv=[],info=[],index=[];
  for(const strip of strips){
    const [x,y,rw,rh]=r[strip.rect],n=Math.max(2,Math.ceil(Math.abs(strip.to-strip.from)/.12)),R=strip.radius??1000,base=pos.length/3,width=Math.abs(strip.to-strip.from)*R,height=strip.height??width*rh/rw;
    for(let i=0;i<=n;i++){const t=i/n,a=strip.from+(strip.to-strip.from)*t,px=Math.sin(a)*R,pz=Math.cos(a)*R,u=(x+1.5+(strip.flip?1-t:t)*(rw-3))/W;
      for(const k of [0,1]){pos.push(px,(strip.y??-6)+k*height,pz);uv.push(u,(y+1.5+(1-k)*(rh-3))/H);info.push(k,strip.haze??0,strip.mist??.2,strip.fade?Math.min(1,Math.min(t,1-t)/strip.fade):1);}
      if(i<n){const q=base+i*2;index.push(q,q+1,q+2,q+2,q+1,q+3);}}
  }
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geometry.setAttribute('aInfo',new THREE.Float32BufferAttribute(info,4));geometry.setIndex(index);
  const uniforms={uMap:{value:null},uFog:mood.uFog,uTint:{value:col('#ffffff')}};
  const mesh=new THREE.Mesh(geometry,new THREE.ShaderMaterial({uniforms,side:THREE.DoubleSide,transparent:true,depthWrite:false,toneMapped:false,
    vertexShader:`attribute vec4 aInfo;varying vec2 vUv;varying vec4 vI;void main(){vUv=uv;vI=aInfo;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform sampler2D uMap;uniform vec3 uFog,uTint;varying vec2 vUv;varying vec4 vI;void main(){vec4 t=texture2D(uMap,vUv);t.a*=smoothstep(0.,1.,vI.w);if(t.a<.01)discard;float m=max(vI.y,1.-smoothstep(0.,max(vI.z,.001),vI.x));gl_FragColor=vec4(mix(t.rgb*uTint,uFog,m*.92),t.a);${OUT}}`}));
  mesh.frustumCulled=false;mesh.renderOrder=-90;mesh.name='PaintedBackdrop';mesh.userData.ready=library.bind(atlas,uniforms.uMap,{});return mesh;
}

/* -------------------------------------------------------------- batching */
const QUAD=(()=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([-.5,0,0,.5,0,0,.5,1,0,-.5,1,0],3));g.setIndex([0,1,2,0,2,3]);return g;})();
const FLAT=(()=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([-.5,0,-.5,-.5,0,.5,.5,0,.5,.5,0,-.5],3));g.setIndex([0,1,2,0,2,3]);return g;})();
const WHITE=[1,1,1];
/** Collects painted cut-outs for one chunk; build() makes a single draw call. */
export class CardBatch{
  constructor(atlas){this.atlas=ATLAS[atlas];this.pos=[];this.size=[];this.rect=[];this.tint=[];this.turn=[];}
  get count(){return this.pos.length/3;}
  add(name,x,y,z,height,{flip=false,yaw=null,sway=0,tint=WHITE,sink=.02,width=0}={}){
    const {w,h,r}=this.atlas,q=r[name];if(!q)throw new Error(`Unknown picture ${name}`);const e=1;
    this.pos.push(x,y-height*sink,z);this.size.push(width||height*q[2]/q[3],height);
    this.rect.push((flip?q[0]+q[2]-e:q[0]+e)/w,(q[1]+e)/h,(flip?-1:1)*(q[2]-2*e)/w,(q[3]-2*e)/h);this.tint.push(...tint);this.turn.push(yaw===null?-100:yaw,sway);
  }
  build(material){
    if(!this.count)return null;const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',QUAD.getAttribute('position').clone());g.setIndex(QUAD.index.clone());g.instanceCount=this.count;
    for(const [n,a,k] of [['iPos',this.pos,3],['iSize',this.size,2],['iRect',this.rect,4],['iTint',this.tint,3],['iTurn',this.turn,2]])g.setAttribute(n,new THREE.InstancedBufferAttribute(new Float32Array(a),k));
    const box=new THREE.Box3(),v=new THREE.Vector3();for(let i=0;i<this.count;i++){v.fromArray(this.pos,i*3);const r=Math.max(this.size[i*2],this.size[i*2+1]);box.expandByPoint(v.clone().addScalar(r));box.expandByPoint(v.addScalar(-r));}
    g.boundingBox=box;g.boundingSphere=box.getBoundingSphere(new THREE.Sphere());const mesh=new THREE.Mesh(g,material);mesh.name='PaintedCutouts';return mesh;
  }
}
export class ShadowBatch{
  constructor(){this.pos=[];this.shape=[];this.slope=[];}
  add(x,y,z,width,depth,{yaw=0,gx=0,gz=0,box=0}={}){this.pos.push(x,y,z);this.shape.push(width,depth,yaw,0);this.slope.push(gx,gz,box);}
  build(material){
    if(!this.pos.length)return null;const n=this.pos.length/3,g=new THREE.InstancedBufferGeometry();g.setAttribute('position',FLAT.getAttribute('position').clone());g.setIndex(FLAT.index.clone());g.instanceCount=n;
    g.setAttribute('iPos',new THREE.InstancedBufferAttribute(new Float32Array(this.pos),3));g.setAttribute('iShape',new THREE.InstancedBufferAttribute(new Float32Array(this.shape),4));g.setAttribute('iSlope',new THREE.InstancedBufferAttribute(new Float32Array(this.slope),3));
    const box=new THREE.Box3(),v=new THREE.Vector3();for(let i=0;i<n;i++)box.expandByPoint(v.fromArray(this.pos,i*3));box.expandByScalar(14);g.boundingBox=box;g.boundingSphere=box.getBoundingSphere(new THREE.Sphere());
    const mesh=new THREE.Mesh(g,material);mesh.renderOrder=2;mesh.name='SoftShade';return mesh;
  }
}
/** Bakes many kit pieces into one mesh. */
export class StaticBatch{
  constructor(kit){this.kit=kit;this.parts=[];this.vertices=0;this.indices=0;}
  add(name,matrix,tint=WHITE){const g=this.kit[name];if(!g)throw new Error(`Unknown kit piece ${name}`);this.parts.push([g,matrix.clone(),tint]);this.vertices+=g.getAttribute('position').count;this.indices+=g.index.count;}
  place(name,x,y,z,yaw=0,scale=1,tint=WHITE){M.compose(V.set(x,y,z),Q.setFromAxisAngle(UP,yaw),S.setScalar(scale));this.add(name,M,tint);}
  build(material){
    if(!this.parts.length)return null;const P=new Float32Array(this.vertices*3),N=new Float32Array(this.vertices*3),U=new Float32Array(this.vertices*2),C=new Uint8Array(this.vertices*3),I=this.vertices>65535?new Uint32Array(this.indices):new Uint16Array(this.indices);let v=0,k=0;const nm=new THREE.Matrix3(),p=new THREE.Vector3();
    for(const [g,m,tint] of this.parts){
      const a=g.getAttribute('position'),n=g.getAttribute('normal'),u=g.getAttribute('uv'),c=g.getAttribute('color'),flip=m.determinant()<0;nm.getNormalMatrix(m);
      for(let i=0;i<a.count;i++){p.fromBufferAttribute(a,i).applyMatrix4(m).toArray(P,(v+i)*3);p.fromBufferAttribute(n,i).applyMatrix3(nm).normalize().toArray(N,(v+i)*3);U[(v+i)*2]=u.getX(i);U[(v+i)*2+1]=u.getY(i);const s=c?c.getX(i):1;for(let q=0;q<3;q++)C[(v+i)*3+q]=Math.min(255,s*tint[q]*255);}
      const x=g.index;for(let i=0;i<x.count;i+=3){I[k++]=v+x.getX(i);I[k++]=v+x.getX(i+(flip?2:1));I[k++]=v+x.getX(i+(flip?1:2));}v+=a.count;
    }
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setAttribute('normal',new THREE.BufferAttribute(N,3));g.setAttribute('uv',new THREE.BufferAttribute(U,2));g.setAttribute('color',new THREE.BufferAttribute(C,3,true));g.setIndex(new THREE.BufferAttribute(I,1));g.computeBoundingSphere();
    const mesh=new THREE.Mesh(g,material);mesh.name='StorybookKit';this.parts=[];return mesh;
  }
}
const M=new THREE.Matrix4(),V=new THREE.Vector3(),Q=new THREE.Quaternion(),S=new THREE.Vector3(),UP=new THREE.Vector3(0,1,0);

/** Repeatable scatter: the same place always grows the same trees. */
export function seeded(seed){let a=(seed*2654435761)>>>0;return ()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296;};}
export const smooth=(a,b,n)=>{const t=Math.max(0,Math.min(1,(n-a)/(b-a)));return t*t*(3-2*t);};
