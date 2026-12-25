import {mountPanel} from './cockpit-panel.js';
import {readSettings} from '../../shared/settings.js';
import {assetUrl} from '../../shared/paths.js';
import * as THREE from 'three';
import {createRenderer,FrameGuard,PaintLibrary,ShadowBatch,shadowMaterial} from '../../shared/storybook/paint.js';
import {loadKit,loadCharacter,characterMaterial,inkMaterial} from '../../shared/storybook/models.js';
import {Cockpit} from '../../shared/storybook/cockpit.js';
import {MAPS,RUNWAY} from './config.js';
import {WAYPOINTS} from './mission.js';
import {FlightScenery} from './scenery.js';
import {getLanguage,translateText} from '../../shared/i18n.js';
// R50: target labels stay Chinese (the scenery and missions read them); the sign shows the
// chosen language. fill() builds a label from its dictionary key.
const fill=(key,n)=>key.replace('{n}',n);

export function aircraftQuaternion(s){return new THREE.Quaternion().setFromEuler(new THREE.Euler(-s.pitch,-s.heading,s.bank,'YXZ'));}

export class FlightWorld{
 constructor(canvas){
  this.canvas=canvas;this.quality=readSettings().quality;this.renderer=createRenderer(canvas);this.renderer.setPixelRatio(Math.min(devicePixelRatio,this.quality==='low'?1:1.6));this.library=new PaintLibrary(this.renderer,this.quality==='low');this.guard=new FrameGuard(level=>{this.renderer.setPixelRatio(1);if(level>1)this.camera.far=12000;this.viewport={width:1,height:1};this.resize();});
  this.scene=new THREE.Scene();this.plane='trainer';
  this.camera=new THREE.PerspectiveCamera(58,1,1.5,46000);this.scene.add(this.camera);this.group=new THREE.Group();this.scene.add(this.group);
  this.aircraft=new THREE.Group();this.scene.add(this.aircraft);this.aircraft.name='PlayerAircraft';this.props=[];this.surfaces=[];this.loaded=false;this.view='chase';this.gates=[];this.markerRoot=new THREE.Group();this.scene.add(this.markerRoot);this.markerSignature='';this.viewport={width:1,height:1};this.lastAircraftPosition=new THREE.Vector3(1e9,1e9,1e9);this.modelBounds=new THREE.Box3(new THREE.Vector3(-5,0,-3.4),new THREE.Vector3(5,4.95,3.8));this.cameraNeedsSnap=true;this.time=0;
  this.parcel=new THREE.Group();this.parcel.name='PhysicalFallingParcel';this.parcelLabel=this.markerLabel('郵件');this.parcelLabelLanguage=getLanguage();this.parcelLabel.scale.set(18,3.4,1);this.parcelLabel.position.y=5.4;this.parcel.add(this.parcelLabel);this.parcel.visible=false;this.scene.add(this.parcel);
  this.setMap('coast');this.observeStage();this.resize();this.loadAssets();
 }
 async loadAssets(){
  try{
   this.kit=await loadKit();const id=this.scenery.id;this.group.clear();this.scenery=null;this.setMap(id);const mood=this.scenery.mood;
   const shine=()=>{const m=characterMaterial(mood,{gloss:.5});this.library.bind('kit',m.uniforms.uMap,{});return m;};this.toy=shine();this.toyIdle=shine();this.toyIdle.uniforms.uRim={value:new THREE.Color('#8fc6ff').multiplyScalar(2.2)};this.toyInk=inkMaterial(1.6);this.parcel.add(this.toyMesh('parcel',2.1));this.markerSignature='';
   this.character=await loadCharacter(this.library,mood,'aircraft',{texture:this.plane==='touring'?'aircraft2':'aircraft',ink:1.8});const model=this.character.root;this.modelBounds.setFromObject(model,true).expandByScalar(.1);this.aircraft.add(model);this.character.setView(this.viewport.height);
   // the propeller, tail and wing flaps still answer the controls
   model.traverse(n=>{if(n.name==='PropellerRoot')this.props.push(n);if(/^(AileronLeft|AileronRight|FlapLeft|FlapRight|Elevator|Rudder)$/.test(n.name)){n.userData.rest=n.rotation.clone();this.surfaces.push(n);}});
   const disc=new THREE.Mesh(new THREE.CircleGeometry(1.44,32),new THREE.MeshBasicMaterial({color:'#e8f2ff',transparent:true,opacity:.20,side:THREE.DoubleSide,depthWrite:false,toneMapped:false}));disc.name='PropellerBlur';this.propBlur=disc;this.props[0]?.parent.add(disc);if(this.props[0])disc.position.copy(this.props[0].position);
   const shade=new ShadowBatch();shade.add(0,0,0,9.4,2.1,{box:.7});shade.add(0,0,-.3,2.3,7.2,{box:.35});this.shade=shade.build(shadowMaterial(mood,.5));this.shade.name='AircraftShade';this.shade.frustumCulled=false;this.scene.add(this.shade);
   this.cockpit=new Cockpit({library:this.library,mood,picture:'cab_plane',screen:[504,662,1032,838],eye:.34,distance:4});this.camera.add(this.cockpit.group);this.cockpit.group.visible=false;this.refreshPanel=mountPanel(this.cockpit);this.yokes=[this.cockpit.addHandle(this.kit.yoke,768,960,440)];
   this.useMood();await Promise.all([this.scenery.whenReady(),this.cockpit.ready]);
   this.loaded=true;this.cameraNeedsSnap=true;document.dispatchEvent(new CustomEvent('flight-assets',{detail:{ok:true}}));
  }catch(error){console.error('Aircraft assets unavailable',error);document.dispatchEvent(new CustomEvent('flight-assets',{detail:{ok:false}}));}
 }
 /** One toy-like model from the prop kit with its ink line. */
 toyMesh(name,scale=1){const mesh=new THREE.Mesh(this.kit[name],this.toy),ink=new THREE.Mesh(this.kit[name],this.toyInk);mesh.add(ink);mesh.scale.setScalar(scale);mesh.userData.shared=true;ink.userData.shared=true;return mesh;}
 useMood(){const mood=this.scenery?.mood;if(!mood)return;for(const m of [this.character?.material,this.toy,this.toyIdle,this.shade?.material,this.cockpit?.kit])if(m)for(const k of Object.keys(mood))if(m.uniforms[k])m.uniforms[k]=mood[k];}
 /** The menu offers a yellow and a pale blue plane; the same body wears the chosen paint. */
 setPlane(id){if(this.plane===id)return;this.plane=id;if(this.character)void this.library.bind(id==='touring'?'aircraft2':'aircraft',this.character.material.uniforms.uMap,{});}
 setMap(id){
  if(this.scenery?.id===id)return;
  if(this.scenery){this.group.remove(this.scenery.root);this.scenery.dispose();}
  this.library.begin();for(const name of ['aircraft','aircraft2','cab_plane','kit'])if(this.library.entries.has(name))this.library.entries.get(name).used=true;
  this.map=MAPS[id]||{...MAPS.coast,id};this.scenery=new FlightScenery(id,this.quality,{library:this.library,kit:this.kit});this.group.add(this.scenery.root);this.extent=this.scenery.extent;this.landmarks=this.scenery.landmarks;this.papi=this.scenery.papi;this.scene.background=new THREE.Color(this.scenery.palette.sky);this.library.release();this.useMood();this.markerSignature='';this.cameraNeedsSnap=true;
 }
 terrainHeight(x,z){return this.scenery?.terrainHeight(x,z)||0;}
 onRunway(p){return this.landmarks.filter(l=>l.kind==='airport').some(l=>Math.abs(p.x-l.x)<RUNWAY.halfWidth&&p.z>=l.z-l.runwayLength/2&&p.z<=l.z+l.runwayLength/2);}
 setView(view){this.view=view;this.aircraft.visible=view!=='cockpit';this.cameraNeedsSnap=true;}
 applyQuality(quality){const changed=this.quality!==quality;this.quality=quality;this.library.low=quality==='low';this.renderer.setPixelRatio(Math.min(devicePixelRatio,quality==='low'?1:1.6));if(changed&&this.kit&&this.scenery){const id=this.scenery.id;this.group.remove(this.scenery.root);this.scenery.dispose();this.scenery=null;this.setMap(id);}this.viewport={width:1,height:1};this.resize();}
 observeStage(){const parent=this.canvas.parentElement;if(parent===this.observedParent)return;this.resizeObserver?.disconnect();this.observedParent=parent;if(typeof ResizeObserver!=='undefined'){this.resizeObserver=new ResizeObserver(()=>this.resize());if(parent)this.resizeObserver.observe(parent);}}
 resize(){
  this.observeStage();const parent=this.canvas.parentElement;if(!parent)return;const w=Math.round(parent.clientWidth),h=Math.round(parent.clientHeight);if(w<=0||h<=0)return;if(this.viewport.width===w&&this.viewport.height===h)return;this.viewport={width:w,height:h};this.renderer.setSize(w,h,false);this.camera.aspect=w/h;this.camera.updateProjectionMatrix();this.character?.setView(h);if(this.toyInk)this.toyInk.uniforms.uView.value=h;this.cameraNeedsSnap=true;
 }
 markerLabel(text){const c=document.createElement('canvas');c.width=512;c.height=96;const ctx=c.getContext('2d');const label=translateText(text);ctx.fillStyle='#fffdf5';ctx.strokeStyle='#1479b8';ctx.lineWidth=8;ctx.beginPath();if(ctx.roundRect)ctx.roundRect(6,6,500,84,42);else ctx.rect(6,6,500,84);ctx.fill();ctx.stroke();ctx.fillStyle='#143b61';ctx.font='900 46px "Noto Sans TC","Microsoft JhengHei",sans-serif';const width=ctx.measureText(label).width;if(width>460)ctx.font=`900 ${Math.floor(46*460/width)}px "Noto Sans TC","Microsoft JhengHei",sans-serif`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(label,256,51);const texture=new THREE.CanvasTexture(c);texture.colorSpace=THREE.SRGBColorSpace;const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:texture,depthTest:false,transparent:true,opacity:.95,toneMapped:false}));sprite.scale.set(170,32,1);sprite.renderOrder=20;return sprite;}
 updateMarkers(mission,menu){
  const targets=mission?.targets?.length?mission.targets:mission?.mode==='navigation'?WAYPOINTS.map((w,i)=>({...w,id:`nav-${i}`,label:fill('導航 {n}',i+1),kind:'navigation',radius:70,visited:i<mission.passed})):[];
  if(this.parcelLabelLanguage!==getLanguage()){const old=this.parcelLabel,next=this.markerLabel('郵件');next.scale.copy(old.scale);next.position.copy(old.position);this.parcel.remove(old);old.material.map?.dispose();old.material.dispose();this.parcel.add(next);this.parcelLabel=next;this.parcelLabelLanguage=getLanguage();}
  if(!this.toy)return;const signature=getLanguage()+'|'+targets.map(t=>`${t.id}:${t.kind}`).join('|');
  if(signature!==this.markerSignature){
   this.markerRoot.traverse(o=>{if(o.userData.shared)return;o.geometry?.dispose();if(o.material){o.material.map?.dispose();o.material.dispose();}});this.markerRoot.clear();this.gates=[];
   for(const [i,t] of targets.entries()){
    const g=new THREE.Group();g.position.set(t.x,t.y,t.z);const radius=Math.max(35,Math.min(t.radius||75,95));let marker;
    // chunky toys: a smiling star in a striped ring, a target ring round the letter box, rings to fly through
    if(t.kind==='star'||t.kind==='treasure'||!t.kind&&mission?.mode==='treasure'){marker=new THREE.Group();marker.add(this.toyMesh('star',radius*.34));g.add(marker);g.add(this.toyMesh('ring',radius));}
    else if(t.kind==='delivery'||t.kind==='mail'||!t.kind&&mission?.mode==='mail'){marker=new THREE.Group();const ring=this.toyMesh('ring',Math.min(radius,64));ring.rotation.x=-Math.PI/2;marker.add(ring);marker.position.y=46;g.add(marker);const box=this.toyMesh('mailbox',2.1);box.rotation.y=Math.PI;box.visible=false;g.add(box);g.userData.box=box;}
    else{marker=new THREE.Group();marker.add(this.toyMesh('ring',radius));g.add(marker);}
    const label=this.markerLabel(t.label||fill('目的地 {n}',i+1));label.position.y=radius+25;g.add(label);this.markerRoot.add(g);this.gates.push(g);g.userData={box:g.userData.box,targetIndex:i,marker,label,kind:t.kind,radius};
   }this.markerSignature=signature;
  }
  this.markerRoot.visible=!menu;
  this.parcel.visible=!!mission?.activeParcel&&!menu;if(this.parcel.visible){const p=mission.activeParcel.position;this.parcel.position.set(p.x,p.y,p.z);this.parcel.rotation.y=this.time*.65;}
  this.gates.forEach((g,i)=>{const t=targets[i],visited=t?.visited||i<(mission?.passed||0);g.visible=!visited;if(t){g.position.set(t.x,t.moved&&t.kind==='mail'?Math.max(0,this.terrainHeight(t.x,t.z)):t.y,t.z);/* 郵箱自己過來的時候，箱子也跟著來，不會只剩一個圈。 */if(g.userData.box)g.userData.box.visible=!!t.moved;}const current=mission?.target?.id===t?.id||i===(mission?.passed||0);g.traverse(o=>{if(o.material===this.toy||o.material===this.toyIdle)o.material=current?this.toy:this.toyIdle;else if(o.material===this.toyInk)o.visible=current;});g.userData.label.material.opacity=current?1:.55;
   if(['treasure','star'].includes(g.userData.kind)){
    // Collision remains at the authored target. Its visual beacon sits beside it,
    // capped in CSS pixels and facing the camera, never edge-on over the aircraft.
    const distance=this.camera.position.distanceTo(new THREE.Vector3(t.x,t.y,t.z));const unit=2*distance*Math.tan(THREE.MathUtils.degToRad(this.camera.fov/2))/Math.max(1,this.viewport.height);
    const right=new THREE.Vector3(1,0,0).applyQuaternion(this.camera.quaternion),up=new THREE.Vector3(0,1,0).applyQuaternion(this.camera.quaternion);
    g.position.set(t.x,t.y,t.z).addScaledVector(right,unit*(current?65:30)).addScaledVector(up,unit*(current?62:34));let size=unit;if(current){size=this.keepInSight(g.position,distance);}g.quaternion.copy(this.camera.quaternion);g.scale.setScalar(size*(current?62:24)/(g.userData.radius*2));g.userData.marker.rotation.set(0,Math.sin(this.time*2.2)*.55,Math.sin(this.time*1.6)*.12);g.userData.marker.scale.setScalar(current?2.1+.08*Math.sin(this.time*4.2):.7);g.userData.label.visible=false;for(const child of g.children)if(child!==g.userData.marker&&child!==g.userData.label)child.visible=current;g.userData.current=current;
   }else{g.scale.setScalar(1);g.userData.label.visible=current;{const far=this.camera.position.distanceTo(g.position),px=2*far*Math.tan(THREE.MathUtils.degToRad(this.camera.fov/2))/Math.max(1,this.viewport.height),w=px*Math.min(170,this.viewport.width*.42);g.userData.label.scale.set(w,w*.1875,1);g.userData.label.position.y=g.userData.kind==='mail'?92+px*16:g.userData.radius*1.1+px*18;}g.userData.marker.scale.setScalar(1);if(['mail','delivery'].includes(g.userData.kind)){g.userData.marker.rotation.y=this.time*.5;g.userData.marker.position.y=44+Math.sin(this.time*1.8)*5;}}
  });
 }
 /** 要找的那顆星星一直留在畫面裡：在旁邊或後面就貼在那一側。以前星星剛好在飛機正側面時會變成一整個畫面大。回傳那個距離下一個像素多大。 */
 keepInSight(position,distance){
  const eye=this.camera,view=position.clone().applyMatrix4(eye.matrixWorldInverse),flat=position.clone().project(eye),behind=view.z>-1;
  const ceiling=THREE.MathUtils.clamp(1-210/this.viewport.height,.23,.65),x=behind?(view.x<0?-.6:.6):THREE.MathUtils.clamp(flat.x,-.6,.6),y=behind?ceiling:THREE.MathUtils.clamp(flat.y,.17,ceiling);
  const ray=new THREE.Vector3(x,y,.5).unproject(eye).sub(eye.position).normalize(),reach=Math.max(80,distance);
  position.copy(eye.position).addScaledVector(ray,reach);
  const depth=reach*ray.dot(new THREE.Vector3(0,0,-1).applyQuaternion(eye.quaternion));
  return 2*depth*Math.tan(THREE.MathUtils.degToRad(eye.fov/2))/Math.max(1,this.viewport.height);
 }
 menuDisplayRect(){const {width,height}=this.viewport;return {left:12,top:Math.min(60,height*.25),width:Math.max(40,width-24),height:Math.max(38,height-Math.min(60,height*.25)-20)};}
 chaseDistance(){const size=this.modelBounds.getSize(new THREE.Vector3()),radius=size.length()/2,halfV=THREE.MathUtils.degToRad(this.camera.fov/2),halfH=Math.atan(Math.tan(halfV)*this.camera.aspect);return Math.max(17,radius/Math.sin(Math.min(halfV,halfH)*.88));}
 render(s,mission,dt=0,menu=false,controls={}){
  this.resize();this.time+=Math.max(0,Math.min(dt,.1));this.lastMenu=menu;const q=aircraftQuaternion(s);this.aircraft.position.set(s.position.x,s.position.y,s.position.z);this.aircraft.quaternion.copy(q);
  const seated=!menu&&this.view==='cockpit'&&!!this.cockpit;if(this.cockpit)this.cockpit.group.visible=seated;if(seated)this.refreshPanel?.(s,this.time);
  for(const yoke of this.yokes||[]){const amount=1-Math.exp(-dt*13);yoke.rotation.z+=amount*(-(controls.roll||0)*.8-yoke.rotation.z);yoke.rotation.x+=amount*((controls.pitch||0)*.35-yoke.rotation.x);}
  for(const prop of this.props)prop.rotation.z=(prop.rotation.z+dt*s.rpm*Math.PI/30)%(2*Math.PI);if(this.propBlur)this.propBlur.visible=s.rpm>500;
  for(const n of this.surfaces){const r=n.userData.rest;if(n.name==='Rudder')n.rotation.y=r.y+(controls.rudder||0)*.3;else n.rotation.x=r.x+(n.name==='FlapLeft'||n.name==='FlapRight'?-s.flaps*Math.PI/18:n.name==='AileronRight'?-(controls.roll||0)*.27:n.name==='AileronLeft'?(controls.roll||0)*.27:(controls.pitch||0)*.3);}
  if(this.shade){const ground=Math.max(-.4,this.terrainHeight(s.position.x,s.position.z)),above=Math.max(0,s.position.y-ground),spread=1+above*.012;this.shade.visible=!menu&&above<260;this.shade.position.set(s.position.x-above*.42,ground+.22+Math.min(1,above*.02),s.position.z+above*.44);this.shade.rotation.y=-s.heading;this.shade.scale.setScalar(spread);this.shade.material.uniforms.uOpacity.value=.52*Math.max(.18,1-above/260);}
  const target=this.modelBounds.getCenter(new THREE.Vector3()).applyQuaternion(q).add(this.aircraft.position),desired=new THREE.Vector3(),distance=this.chaseDistance(),jump=this.lastAircraftPosition.distanceTo(this.aircraft.position)>100;
  if(menu){
   if(this.camera.view?.enabled)this.camera.clearViewOffset();const t=performance.now()*.000075,display=this.menuDisplayRect();this.menuTargetRect=display;this.aircraft.visible=true;this.aircraft.updateMatrixWorld(true);
   const place=d=>{desired.set(Math.sin(t)*d*.88,d*.31,Math.cos(t)*d*.88).add(target);this.camera.position.copy(desired);this.camera.up.set(0,1,0);this.camera.lookAt(target);this.camera.updateMatrixWorld();};
   place(distance);const preliminary=this.getFraming().bbox,fit=Math.max(preliminary.width/(display.width*.88),preliminary.height/(display.height*.88)),radius=this.modelBounds.getSize(new THREE.Vector3()).length()/2;place(Math.max(radius*1.65,distance*fit));
   const fitted=this.getFraming().bbox;
   this.camera.setViewOffset(this.viewport.width,this.viewport.height,(fitted.left+fitted.right)/2-(display.left+display.width/2),(fitted.top+fitted.bottom)/2-(display.top+display.height/2),this.viewport.width,this.viewport.height);
  }
  else if(this.view==='cockpit'){if(this.camera.view?.enabled)this.camera.clearViewOffset();const tilt=this.cockpit?this.cockpit.fit(this.camera):0;desired.set(0,3.0,1.6).applyQuaternion(q).add(this.aircraft.position);const ahead=new THREE.Vector3(0,3.0-Math.tan(tilt)*100,101.6).applyQuaternion(q).add(this.aircraft.position);this.camera.position.copy(desired);this.camera.up.set(0,1,0).applyQuaternion(q);this.camera.lookAt(ahead);this.aircraft.visible=false;}
  else{if(this.camera.view?.enabled)this.camera.clearViewOffset();const heading=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),-s.heading);desired.set(0,distance*(s.grounded?.24:.185),-distance).applyQuaternion(heading).add(target);desired.y=Math.max(desired.y,this.terrainHeight(desired.x,desired.z)+4);if(this.cameraNeedsSnap||jump)this.camera.position.copy(desired);else this.camera.position.lerp(desired,1-Math.exp(-Math.max(dt,.001)*7));this.camera.up.set(0,1,0);this.camera.lookAt(target.clone().add(new THREE.Vector3(0,s.grounded?0:distance*.075,0)));this.aircraft.visible=true;}
  this.cameraNeedsSnap=false;this.lastAircraftPosition.copy(this.aircraft.position);this.camera.updateMatrixWorld();this.aircraft.updateMatrixWorld(true);this.updateMarkers(mission,menu);this.scenery.update(this.time,this.camera);
  const angle=Math.atan2(s.position.y,Math.max(1,210-s.position.z))*180/Math.PI;this.papi.forEach((p,i)=>p.material.color.setHex(angle<[2.5,2.8,3.2,3.5][i]?0xdd5445:0xf8eddf));this.renderer.render(this.scene,this.camera);if(!menu)this.guard.tick(performance.now());
 }
 getFraming(){
  const bounds=this.modelBounds.clone().applyMatrix4(this.aircraft.matrixWorld),points=[];for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z])points.push(new THREE.Vector3(x,y,z).project(this.camera));const {width,height}=this.viewport;const xs=points.map(p=>(p.x*.5+.5)*width),ys=points.map(p=>(-.5*p.y+.5)*height),left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys),inDepth=points.every(p=>p.z>=-1&&p.z<=1),visible=this.loaded&&this.aircraft.visible&&inDepth&&right>0&&bottom>0&&left<width&&top<height,contained=visible&&left>=0&&top>=0&&right<=width&&bottom<=height;const rect=this.canvas.getBoundingClientRect();return {view:this.view,menu:!!this.lastMenu,viewport:{width,height},canvasRect:{x:rect.x,y:rect.y,width:rect.width,height:rect.height},bbox:{left,top,right,bottom,width:right-left,height:bottom-top},absoluteBBox:{left:rect.x+left,top:rect.y+top,right:rect.x+right,bottom:rect.y+bottom},visible,contained,inDepth,aircraftVisible:this.aircraft.visible,bounds:'conservative model bounds including moving surfaces'};
 }
  paintBytes(){return this.library.bytes();}
  getDebugState(){return {...this.scenery.getDebugState(),viewport:this.viewport,framing:this.getFraming(),menuTargetRect:this.menuTargetRect,loaded:this.loaded,view:this.view,quality:this.quality,drawCalls:this.renderer.info.render.calls,renderedTriangles:this.renderer.info.render.triangles,missionMarkers:this.gates.length,activeMarkers:this.gates.filter(g=>g.visible).length,parcelVisible:this.parcel.visible};}
}
