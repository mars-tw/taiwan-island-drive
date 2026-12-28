import * as THREE from 'three';
import {assetUrl} from '../../shared/paths.js';
import {t,getLanguage} from '../../shared/i18n.js';
import {FrameGuard,PaintLibrary,shadowMaterial,ShadowBatch} from '../../shared/storybook/paint.js';
import {loadKit,loadCharacter} from '../../shared/storybook/models.js';
import {Corridor} from '../../shared/storybook/corridor.js';
import {railScene,PLATFORM} from './landscapes.js';
import {ART} from '../../play/art-manifest.js';
import {viewSize} from '../../play/gl.js';

/** The six friends who wait for trains: one picture each, cut from the painted sheet. */
function friendPictures(){
  const sheet=ART['ride-train/side-people'],loader=new THREE.TextureLoader(),tint=t=>{t.colorSpace=THREE.SRGBColorSpace;return t;};
  if(!sheet?.ready)return Array.from({length:6},(_,i)=>({texture:tint(loader.load(assetUrl(`art/r5/passenger-${i+1}-0.png`))),width:1.12,height:1.72}));
  // one upload, six windows onto it
  const views=[],whole=tint(loader.load(assetUrl(sheet.src),()=>{for(const v of views)v.texture.needsUpdate=true;}));
  for(let i=1;i<=6;i++){const [x,y,w,h]=sheet.cells[`p${i}-stand`],texture=i===1?whole:whole.clone();texture.repeat.set(w/sheet.w,h/sheet.h);texture.offset.set(x/sheet.w,1-(y+h)/sheet.h);views.push({texture,width:1.72*w/h,height:1.72});}
  return views;
}
const UP=new THREE.Vector3(0,1,0),LAMP={red:'#ff4b3e',yellow:'#ffcf33',green:'#3fe08f'};
export class TrainWorld {
  /** The scene around it owns the renderer, the clock and the canvas size (src/games/train/ride.js). */
  constructor(canvas,game,{renderer,slice=async()=>{},quality='high'}={}){
    this.canvas=canvas;this.game=game;this.slice=slice;this.view='seat';this.scene=new THREE.Scene();this.waiting=[];
    this.renderer=renderer;this.applyQuality(quality);
    this.library=new PaintLibrary(this.renderer,this.quality==='low');this.guard=new FrameGuard(level=>this.stepDown(level));
    this.camera=new THREE.PerspectiveCamera(62,1,.07,3200);this.scene.add(this.camera);
    this.trainRoot=new THREE.Group();this.scene.add(this.trainRoot);this.trainRoot.visible=false;
    this.environment=new THREE.Group();this.scene.add(this.environment);this.ready=false;this.signalMeshes=[];this.signs=[];
    this.passengers=friendPictures();
  }
  /** The driver's seat needs only the landscape. The train itself is loaded when somebody looks at it from outside. */
  async open(){this.kit=await loadKit();await this.slice();if(this.gone)return;this.rebuild();await this.slice();}
  /** Land up to the last stop plus what can be seen beyond it, a few milliseconds at a time. */
  async fill(){const mine=this.landscape;await mine.fill(this.slice,this.game.lesson.end+720);await mine.whenReady();if(!this.gone)await this.library.upload(this.slice);}
  /** The train itself, for looking at it from outside. */
  async bringTrain(){
    if(this.character||this.gone)return;const mood=this.landscape.mood;this.character=await loadCharacter(this.library,mood,'train',{ink:1.8});if(this.gone)return;this.trainRoot.add(this.character.root);this.character.setView(this.viewHeight||600);
    const shade=new ShadowBatch();shade.add(-.35,.02,-1.2,4.0,22.6,{box:1});this.trainShade=shade.build(shadowMaterial(mood,.55));this.trainRoot.add(this.trainShade);
  }
  applyQuality(quality){if(this.quality===quality)return;const changed=!!this.quality;this.quality=quality;this.renderer.setPixelRatio(Math.min(devicePixelRatio,quality==='low'?1:1.6));if(this.library)this.library.low=quality==='low';if(changed&&this.kit)this.rebuild();}
  point(s){const r=this.game.route;return new THREE.Vector3(Math.sin(s/200)*r.curve,Math.sin(s/140)*r.grade*140+1.0,s);}
  tangent(s){return this.point(s+1).sub(this.point(s-1)).normalize();}
  rotation(s){const t=this.tangent(s);return Math.atan2(t.x,t.z);}

  drawLabel(c,text){const ctx=c.getContext('2d');ctx.clearRect(0,0,512,128);ctx.fillStyle='#ffffff';ctx.font='900 84px "Noto Sans TC","Microsoft JhengHei",sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,256,68,488);}
  label(text){const c=document.createElement('canvas');c.width=512;c.height=128;this.drawLabel(c,text);const texture=new THREE.CanvasTexture(c);texture.colorSpace=THREE.SRGBColorSpace;return new THREE.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-2});}
  
  signLabel(key){const material=this.label(t(key));this.signs.push({material,key});return material;}
  relabel(){this.language=getLanguage();for(const {material,key} of this.signs){this.drawLabel(material.map.image,t(key));material.map.needsUpdate=true;}}
  /** Point beside the track, in metres. */
  beside(s,x,y){const o=this.point(s);return o.add(new THREE.Vector3(x,0,0).applyAxisAngle(UP,this.rotation(s))).add(new THREE.Vector3(0,y,0));}
  rebuild(){
    this.environment.traverse(n=>{if(n.isSprite)n.material.dispose();else if(n.isMesh&&n.userData.own){n.geometry.dispose();n.material.map?.dispose();n.material.dispose();}});this.environment.clear();
    const old=this.landscape,at=s=>{const p=this.point(s);return {x:p.x,y:p.y,h:this.rotation(s)};},stops=[0,...this.game.lesson.stops];
    this.library.begin();for(const name of ['train','kit'])if(this.library.entries.has(name))this.library.entries.get(name).used=true;
    this.landscape=new Corridor({library:this.library,kit:this.kit,quality:this.quality,at,start:-120,end:1560,defer:true,view:this.quality==='low'?560:780,spec:railScene(this.game.route.theme,{at,stops})});this.scene.add(this.landscape.root);
    if(this.guard.level>1)this.landscape.shorten();const mood=this.landscape.mood;for(const m of [this.character?.material,this.trainShade?.material])if(m)for(const k of Object.keys(mood))if(m.uniforms[k])m.uniforms[k]=mood[k];
    old?.dispose();this.library.release();
    this.signalMeshes=[];this.signs=[];this.waiting=[];this.language=getLanguage();const place=(mesh,position,s)=>{mesh.position.copy(position);mesh.rotation.y=this.rotation(s)+Math.PI;mesh.userData.own=true;this.environment.add(mesh);return mesh;};
    const props=this.landscape.materials.kit,prop=(name,s,x,y,yaw=0,scale=1)=>{const mesh=new THREE.Mesh(this.kit[name],props);mesh.position.copy(this.beside(s,x,y));mesh.rotation.y=this.rotation(s)+yaw;mesh.scale.setScalar(scale);this.environment.add(mesh);return mesh;};
    for(const signal of this.game.lesson.signals){
      prop('signal',signal.at,2.75,-.55);const lamps=[];
      for(let j=0;j<3;j++){const lamp=new THREE.Group(),glow=new THREE.Mesh(new THREE.CircleGeometry(.52,24),new THREE.MeshBasicMaterial({transparent:true,opacity:.32,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false})),glass=new THREE.Mesh(new THREE.CircleGeometry(.2,24),new THREE.MeshBasicMaterial({color:'#24324a',toneMapped:false}));glow.position.z=.03;glass.position.z=.01;for(const m of [glow,glass]){m.userData.own=true;lamp.add(m);}lamp.position.copy(this.beside(signal.at,2.75,-.55+4.98-j*.62)).add(new THREE.Vector3(0,0,-.42).applyAxisAngle(UP,this.rotation(signal.at)));lamp.rotation.y=this.rotation(signal.at)+Math.PI;this.environment.add(lamp);lamps.push({material:glass.material,glow});}
      this.signalMeshes.push({signal,lamps});
    }
    for(const [i,s] of stops.entries()){
      const top=PLATFORM.top;prop('nameboard',s+6.2,5.4,top,Math.PI,1.05);const board=place(new THREE.Mesh(new THREE.PlaneGeometry(2.35,.58),this.signLabel(i===0?'起點站':this.game.route.stationNames[i-1]+'站')),this.beside(s+6.2,5.4,top+1.52),s+6.2);board.translateZ(.10);
      prop('nameboard',s-34,5.4,top,Math.PI,1.05);const second=place(new THREE.Mesh(board.geometry.clone(),board.material),this.beside(s-34,5.4,top+1.52),s-34);second.translateZ(.10);second.userData.own=false;
      prop('redsign',s+8,2.75,top,Math.PI,.86);const stop=place(new THREE.Mesh(new THREE.PlaneGeometry(1.75,.44),this.signLabel('停')),this.beside(s+8,2.75,top+1.06),s+8);stop.translateZ(.08);
      if(i===0)continue; // the train has just left this one: nobody stays behind
      for(let k=0;k<3;k++){const friend=this.passengers[(i*3+k)%this.passengers.length],sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:friend.texture,transparent:true,alphaTest:.25,toneMapped:false}));sprite.position.copy(this.beside(s-4-k*2.6,3.3,top+friend.height/2));sprite.scale.set(friend.width,friend.height,1);sprite.userData={y:sprite.position.y,stop:i-1,k};this.environment.add(sprite);this.waiting.push(sprite);}
    }
    this.routeId=this.game.routeId;this.lessonId=this.game.lessonId;this.ready=false;const current=this.landscape;current.whenReady().then(()=>{if(this.landscape===current)this.ready=true;}).catch(()=>{});
  }
  resize(){const size=viewSize(this.canvas),rect={width:size.w,height:size.h};this.viewHeight=rect.height*this.renderer.getPixelRatio();this.renderer.setSize(rect.width,rect.height,false);this.camera.aspect=rect.width/rect.height;this.camera.updateProjectionMatrix();this.character?.setView(rect.height);}
  /** draw=false only moves everything into place. */
  render(draw=true){
    if(!this.landscape)return;if(this.language!==getLanguage())this.relabel();
    const s=this.game.physics.s,p=this.point(s),yaw=this.rotation(s),slope=this.tangent(s).y,now=performance.now();this.trainRoot.position.copy(p);this.trainRoot.rotation.set(-Math.asin(slope),yaw,0,'YXZ');
    // a gentle rattle while rolling
    const v=Math.min(1,Math.abs(this.game.physics.v)/9);if(this.character)this.character.root.position.set(Math.sin(now*.011)*.008*v,Math.abs(Math.sin(now*.009))*.018*v,0);
    this.trainRoot.visible=this.view!=='seat'&&!!this.character;
    if(this.view==='seat'){
      // As wide as a real windscreen at any shape: the lens follows the width, not the height.
      this.setLens(Math.min(64,Math.max(33,THREE.MathUtils.radToDeg(2*Math.atan(Math.tan(THREE.MathUtils.degToRad(41))/Math.max(.4,this.camera.aspect))))));
      const sway=this.still?0:v,drop=Math.tan(THREE.MathUtils.degToRad(this.camera.fov*.10))*60,eye=new THREE.Vector3(Math.sin(now*.0061)*.02*sway,3.15+Math.abs(Math.sin(now*.0083))*.022*sway,8.6).applyAxisAngle(UP,yaw).add(p),ahead=new THREE.Vector3(.6,3.15+slope*60-drop,68.6).applyAxisAngle(UP,yaw).add(p);this.camera.position.copy(eye);this.camera.lookAt(ahead);
      for(const sprite of this.waiting){const d=sprite.userData,near=d.stop===this.game.stopIndex&&!this.game.serviced;sprite.visible=d.stop>=this.game.stopIndex&&!(d.stop===this.game.stopIndex&&this.aboard);const hop=near&&!this.still?Math.max(0,Math.sin(now*.0075+d.k*1.9)):0;sprite.position.y=d.y+hop*.16;sprite.material.rotation=near&&!this.still?Math.sin(now*.0075+d.k*1.9)*.07:0;}
    }else{
      // Behind and above, so the sea side, the track ahead and the whole train are all in the picture.
      const wide=Math.min(1,Math.max(0,(this.camera.aspect-.8)/1.2));this.setLens(58-wide*12);
      const eye=new THREE.Vector3(-4.6-wide*1.6,6.9-wide*.7,-23.5+wide*1.5),look=new THREE.Vector3(-1.2-wide*2.6,1.9+wide*.5,16);
      this.camera.position.copy(eye.applyAxisAngle(UP,yaw).add(p));this.camera.lookAt(look.applyAxisAngle(UP,yaw).add(p));
    }
    this.camera.updateMatrixWorld();this.landscape.update(s,now*.001,this.camera);
    for(const {signal,lamps} of this.signalMeshes){const aspect=this.game.signalAspect(signal);['red','yellow','green'].forEach((name,i)=>{const on=name===aspect;lamps[i].material.color.set(on?LAMP[name]:'#22304a');lamps[i].glow.visible=on;if(on)lamps[i].glow.material.color.set(LAMP[name]);});}
    if(!draw)return;this.renderer.render(this.scene,this.camera);if(!this.game.paused)this.guard.tick(now);
  }
  dispose(){
    this.gone=true;this.environment.traverse(n=>{if(n.isSprite)n.material.dispose();else if(n.isMesh&&n.userData.own){n.geometry.dispose();n.material.map?.dispose();n.material.dispose();}});this.environment.clear();
    for(const {texture} of this.passengers)texture.dispose();this.landscape?.dispose();this.character?.dispose();if(this.trainShade){this.trainShade.geometry.dispose();this.trainShade.material.dispose();}
    if(this.kit)for(const geometry of Object.values(this.kit))geometry.dispose();this.library.dispose();
  }
  stepDown(level){this.renderer.setPixelRatio(1);if(level>1)this.landscape?.shorten();this.resize();}
  setLens(fov){if(Math.abs(this.camera.fov-fov)>.01){this.camera.fov=fov;this.camera.updateProjectionMatrix();}}
  paintBytes(){return this.library.bytes();}
}
