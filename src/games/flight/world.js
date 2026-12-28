import {assetUrl} from '../../shared/paths.js';
import * as THREE from 'three';
import {FrameGuard,PaintLibrary,ShadowBatch,shadowMaterial} from '../../shared/storybook/paint.js';
import {loadKit,loadCharacter,characterMaterial,inkMaterial} from '../../shared/storybook/models.js';
import {MAPS,RUNWAY} from './config.js';
import {WAYPOINTS} from './mission.js';
import {FlightScenery} from './scenery.js';
import {viewSize} from '../../play/gl.js';
import {getLanguage,translateText} from '../../shared/i18n.js';

// chosen language. fill() builds a label from its dictionary key.
const fill=(key,n)=>key.replace('{n}',n);

export function aircraftQuaternion(s){return new THREE.Quaternion().setFromEuler(new THREE.Euler(-s.pitch,-s.heading,s.bank,'YXZ'));}

export class FlightWorld{
 /** The scene around it owns the renderer, the clock and the canvas size (src/games/flight/ride.js). quiet: no written labels in the sky. */
 constructor(canvas,{renderer,slice=async()=>{},quality='high',quiet=true}={}){
  this.canvas=canvas;this.quality=quality;this.slice=slice;this.quiet=quiet;this.renderer=renderer;this.renderer.setPixelRatio(Math.min(devicePixelRatio,this.quality==='low'?1:1.6));this.library=new PaintLibrary(this.renderer,this.quality==='low');this.guard=new FrameGuard(level=>{this.renderer.setPixelRatio(1);if(level>1)this.camera.far=12000;this.viewport={width:1,height:1};this.resize();});
  this.scene=new THREE.Scene();this.plane='trainer';
  this.camera=new THREE.PerspectiveCamera(58,1,1.5,46000);this.scene.add(this.camera);this.group=new THREE.Group();this.scene.add(this.group);
  this.aircraft=new THREE.Group();this.scene.add(this.aircraft);this.aircraft.name='PlayerAircraft';this.props=[];this.surfaces=[];this.loaded=false;this.view='chase';this.gates=[];this.markerRoot=new THREE.Group();this.scene.add(this.markerRoot);this.markerSignature='';this.viewport={width:1,height:1};this.lastAircraftPosition=new THREE.Vector3(1e9,1e9,1e9);this.modelBounds=new THREE.Box3(new THREE.Vector3(-5,0,-3.4),new THREE.Vector3(5,4.95,3.8));this.cameraNeedsSnap=true;this.time=0;
  this.parcel=new THREE.Group();this.parcel.name='PhysicalFallingParcel';this.parcelLabel=this.markerLabel('郵件');this.parcelLabelLanguage=getLanguage();this.parcelLabel.scale.set(18,3.4,1);this.parcelLabel.position.y=5.4;this.parcelLabel.visible=!this.quiet;this.parcel.add(this.parcelLabel);this.parcel.visible=false;this.scene.add(this.parcel);
 }
 /** For a scene: kit, landscape in small pieces, then the plane. No cabin picture, no labels. */
 async open(id){this.kit=await loadKit();await this.slice();if(this.gone)return;this.setMap(id);await this.scenery.build(this.slice);if(this.gone)return;await this.loadPlane(this.scenery.mood);await this.scenery.whenReady();if(this.gone)return;await this.library.upload(this.slice);this.loaded=true;this.cameraNeedsSnap=true;}
 async changeMap(id){if(this.scenery?.id===id)return;this.setMap(id);await this.scenery.build(this.slice);await this.scenery.whenReady();if(!this.gone)await this.library.upload(this.slice);this.markerSignature='';}
 async loadPlane(mood){
   const shine=()=>{const m=characterMaterial(mood,{gloss:.5});this.library.bind('kit',m.uniforms.uMap,{});return m;};this.toy=shine();this.toyIdle=shine();this.toyIdle.uniforms.uRim={value:new THREE.Color('#8fc6ff').multiplyScalar(2.2)};this.toyInk=inkMaterial(1.6);this.parcel.add(this.toyMesh('parcel',2.1));this.markerSignature='';
   this.character=await loadCharacter(this.library,mood,'aircraft',{texture:this.plane==='touring'?'aircraft2':'aircraft',ink:1.8});const model=this.character.root;this.modelBounds.setFromObject(model,true).expandByScalar(.1);this.aircraft.add(model);this.character.setView(this.viewport.height);
   // the propeller, tail and wing flaps still answer the controls
   model.traverse(n=>{if(n.name==='PropellerRoot')this.props.push(n);if(/^(AileronLeft|AileronRight|FlapLeft|FlapRight|Elevator|Rudder)$/.test(n.name)){n.userData.rest=n.rotation.clone();this.surfaces.push(n);}});
   const disc=new THREE.Mesh(new THREE.CircleGeometry(1.44,32),new THREE.MeshBasicMaterial({color:'#e8f2ff',transparent:true,opacity:.20,side:THREE.DoubleSide,depthWrite:false,toneMapped:false}));disc.name='PropellerBlur';this.propBlur=disc;this.props[0]?.parent.add(disc);if(this.props[0])disc.position.copy(this.props[0].position);
   const shade=new ShadowBatch();shade.add(0,0,0,9.4,2.1,{box:.7});shade.add(0,0,-.3,2.3,7.2,{box:.35});this.shade=shade.build(shadowMaterial(mood,.5));this.shade.name='AircraftShade';this.shade.frustumCulled=false;this.scene.add(this.shade);
 }
 /** One toy-like model from the prop kit with its ink line. */
 toyMesh(name,scale=1){const mesh=new THREE.Mesh(this.kit[name],this.toy),ink=new THREE.Mesh(this.kit[name],this.toyInk);mesh.add(ink);mesh.scale.setScalar(scale);mesh.userData.shared=true;ink.userData.shared=true;return mesh;}
 useMood(){const mood=this.scenery?.mood;if(!mood)return;for(const m of [this.character?.material,this.toy,this.toyIdle,this.shade?.material])if(m)for(const k of Object.keys(mood))if(m.uniforms[k])m.uniforms[k]=mood[k];}
 /** The menu offers a yellow and a pale blue plane; the same body wears the chosen paint. */
 setPlane(id){if(this.plane===id)return;this.plane=id;if(this.character)void this.library.bind(id==='touring'?'aircraft2':'aircraft',this.character.material.uniforms.uMap,{});}
 setMap(id){
  if(this.scenery?.id===id)return;
  if(this.scenery){this.group.remove(this.scenery.root);this.scenery.dispose();}
  this.library.begin();for(const name of ['aircraft','aircraft2','kit'])if(this.library.entries.has(name))this.library.entries.get(name).used=true;
  this.map=MAPS[id]||{...MAPS.coast,id};this.scenery=new FlightScenery(id,this.quality,{library:this.library,kit:this.kit,defer:true});this.group.add(this.scenery.root);this.extent=this.scenery.extent;this.landmarks=this.scenery.landmarks;this.papi=this.scenery.papi;this.scene.background=new THREE.Color(this.scenery.palette.sky);this.library.release();this.useMood();this.markerSignature='';this.cameraNeedsSnap=true;
 }
 terrainHeight(x,z){return this.scenery?.terrainHeight(x,z)||0;}
 onRunway(p){return this.landmarks.filter(l=>l.kind==='airport').some(l=>Math.abs(p.x-l.x)<RUNWAY.halfWidth&&p.z>=l.z-l.runwayLength/2&&p.z<=l.z+l.runwayLength/2);}
 setView(view){this.view=view;this.aircraft.visible=view!=='cockpit';this.cameraNeedsSnap=true;}
 applyQuality(quality){const changed=this.quality!==quality;this.quality=quality;this.library.low=quality==='low';this.renderer.setPixelRatio(Math.min(devicePixelRatio,quality==='low'?1:1.6));if(changed&&this.kit&&this.scenery){const id=this.scenery.id;this.group.remove(this.scenery.root);this.scenery.dispose();this.scenery=null;this.setMap(id);}this.viewport={width:1,height:1};this.resize();}
 resize(){
  const {w,h}=viewSize(this.canvas);if(this.viewport.width===w&&this.viewport.height===h)return;this.viewport={width:w,height:h};this.renderer.setSize(w,h,false);this.camera.aspect=w/h;if(this.lift)this.camera.setViewOffset(w,h,0,Math.round(h*this.lift),w,h);else this.camera.clearViewOffset();this.camera.updateProjectionMatrix();this.character?.setView(h);if(this.toyInk)this.toyInk.uniforms.uView.value=h;this.cameraNeedsSnap=true;
 }
 markerLabel(text){const c=document.createElement('canvas');c.width=512;c.height=96;const ctx=c.getContext('2d');const label=translateText(text);ctx.fillStyle='#fffdf5';ctx.strokeStyle='#1479b8';ctx.lineWidth=8;ctx.beginPath();if(ctx.roundRect)ctx.roundRect(6,6,500,84,42);else ctx.rect(6,6,500,84);ctx.fill();ctx.stroke();ctx.fillStyle='#143b61';ctx.font='900 46px "Noto Sans TC","Microsoft JhengHei",sans-serif';const width=ctx.measureText(label).width;if(width>460)ctx.font=`900 ${Math.floor(46*460/width)}px "Noto Sans TC","Microsoft JhengHei",sans-serif`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(label,256,51);const texture=new THREE.CanvasTexture(c);texture.colorSpace=THREE.SRGBColorSpace;const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:texture,depthTest:false,transparent:true,opacity:.95,toneMapped:false}));sprite.scale.set(170,32,1);sprite.renderOrder=20;return sprite;}
 updateMarkers(mission,menu){
  const targets=mission?.targets?.length?mission.targets:mission?.mode==='navigation'?WAYPOINTS.map((w,i)=>({...w,id:`nav-${i}`,label:fill('導航 {n}',i+1),kind:'navigation',radius:70,visited:i<mission.passed})):[];
  if(this.parcelLabelLanguage!==getLanguage()){const old=this.parcelLabel,next=this.markerLabel('郵件');next.scale.copy(old.scale);next.position.copy(old.position);this.parcel.remove(old);old.material.map?.dispose();old.material.dispose();this.parcel.add(next);this.parcelLabel=next;this.parcelLabelLanguage=getLanguage();}
  if(!this.toy)return;const signature=getLanguage()+'|'+targets.map(t=>`${t.id}:${t.kind}:${t.x}:${t.y}:${t.z}`).join('|');
  if(signature!==this.markerSignature){
   this.markerRoot.traverse(o=>{if(o.userData.shared)return;o.geometry?.dispose();if(o.material){o.material.map?.dispose();o.material.dispose();}});this.markerRoot.clear();this.gates=[];
   for(const [i,t] of targets.entries()){
    const g=new THREE.Group();g.position.set(t.x,t.y,t.z);const radius=Math.max(35,Math.min(t.radius||75,95));let marker;
    // chunky toys: a smiling star in a striped ring, a target ring round the letter box, rings to fly through
    if(t.kind==='star'||t.kind==='treasure'||!t.kind&&mission?.mode==='treasure'){marker=new THREE.Group();marker.add(this.toyMesh('star',radius*.34));g.add(marker);g.add(this.toyMesh('ring',radius));}
    else if(t.kind==='delivery'||t.kind==='mail'||!t.kind&&mission?.mode==='mail'){marker=new THREE.Group();const ring=this.toyMesh('ring',Math.min(radius,64));ring.rotation.x=-Math.PI/2;marker.add(ring);marker.position.y=46;g.add(marker);}
    else{marker=new THREE.Group();marker.add(this.toyMesh('ring',radius));g.add(marker);}
    const label=this.markerLabel(t.label||fill('目的地 {n}',i+1));label.position.y=radius+25;g.add(label);this.markerRoot.add(g);this.gates.push(g);g.userData={targetIndex:i,marker,label,kind:t.kind,radius};
   }this.markerSignature=signature;
  }
  this.markerRoot.visible=!menu;
  this.parcel.visible=!!mission?.activeParcel&&!menu;if(this.parcel.visible){const p=mission.activeParcel.position;this.parcel.position.set(p.x,p.y,p.z);this.parcel.rotation.y=this.time*.65;}
  this.gates.forEach((g,i)=>{const t=targets[i],visited=t?.visited||i<(mission?.passed||0);g.visible=!visited;const current=mission?.target?.id===t?.id||i===(mission?.passed||0);g.traverse(o=>{if(o.material===this.toy||o.material===this.toyIdle)o.material=current?this.toy:this.toyIdle;else if(o.material===this.toyInk)o.visible=current;});g.userData.label.material.opacity=current?1:.55;
   if(['treasure','star'].includes(g.userData.kind)){
    // Collision remains at the authored target. Its visual beacon sits beside it,
    // capped in CSS pixels and facing the camera, never edge-on over the aircraft.
    const distance=this.camera.position.distanceTo(new THREE.Vector3(t.x,t.y,t.z));const unit=2*distance*Math.tan(THREE.MathUtils.degToRad(this.camera.fov/2))/Math.max(1,this.viewport.height);
    const right=new THREE.Vector3(1,0,0).applyQuaternion(this.camera.quaternion),up=new THREE.Vector3(0,1,0).applyQuaternion(this.camera.quaternion);
    g.position.set(t.x,t.y,t.z).addScaledVector(right,unit*(current?65:30)).addScaledVector(up,unit*(current?62:34));const projected=g.position.clone().project(this.camera);if(current){projected.x=THREE.MathUtils.clamp(projected.x,-.6,.6);const ceiling=THREE.MathUtils.clamp(1-210/this.viewport.height,.23,.65);projected.y=THREE.MathUtils.clamp(projected.y,.17,ceiling);g.position.copy(projected.unproject(this.camera));}g.quaternion.copy(this.camera.quaternion);g.scale.setScalar(unit*(current?62:24)/(g.userData.radius*2));g.userData.marker.rotation.set(0,Math.sin(this.time*2.2)*.55,Math.sin(this.time*1.6)*.12);g.userData.marker.scale.setScalar(current?2.1+.08*Math.sin(this.time*4.2):.7);g.userData.label.visible=false;for(const child of g.children)if(child!==g.userData.marker&&child!==g.userData.label)child.visible=current;g.userData.current=current;
   }else{g.scale.setScalar(1);g.userData.label.visible=current&&!this.quiet;{const far=this.camera.position.distanceTo(g.position),px=2*far*Math.tan(THREE.MathUtils.degToRad(this.camera.fov/2))/Math.max(1,this.viewport.height),w=px*Math.min(170,this.viewport.width*.42);g.userData.label.scale.set(w,w*.1875,1);g.userData.label.position.y=g.userData.kind==='mail'?92+px*16:g.userData.radius*1.1+px*18;}g.userData.marker.scale.setScalar(1);if(['mail','delivery'].includes(g.userData.kind)){g.userData.marker.rotation.y=this.time*.5;g.userData.marker.position.y=44+Math.sin(this.time*1.8)*5;}}
  });
 }
 chaseDistance(){const size=this.modelBounds.getSize(new THREE.Vector3()),radius=size.length()/2,halfV=THREE.MathUtils.degToRad(this.camera.fov/2),halfH=Math.atan(Math.tan(halfV)*this.camera.aspect);return Math.max(17,radius/Math.sin(Math.min(halfV,halfH)*.88));}
 render(s,mission,dt=0,menu=false,controls={},draw=true){
  this.time+=Math.max(0,Math.min(dt,.1));this.lastMenu=menu;const q=aircraftQuaternion(s);this.aircraft.position.set(s.position.x,s.position.y,s.position.z);this.aircraft.quaternion.copy(q);
  for(const prop of this.props)prop.rotation.z=(prop.rotation.z+dt*s.rpm*Math.PI/30)%(2*Math.PI);if(this.propBlur)this.propBlur.visible=s.rpm>500;
  for(const n of this.surfaces){const r=n.userData.rest;if(n.name==='Rudder')n.rotation.y=r.y+(controls.rudder||0)*.3;else n.rotation.x=r.x+(n.name==='FlapLeft'||n.name==='FlapRight'?-s.flaps*Math.PI/18:n.name==='AileronRight'?-(controls.roll||0)*.27:n.name==='AileronLeft'?(controls.roll||0)*.27:(controls.pitch||0)*.3);}
  if(this.shade){const ground=Math.max(-.4,this.terrainHeight(s.position.x,s.position.z)),above=Math.max(0,s.position.y-ground),spread=1+above*.012;this.shade.visible=!menu&&above<260;this.shade.position.set(s.position.x-above*.42,ground+.22+Math.min(1,above*.02),s.position.z+above*.44);this.shade.rotation.y=-s.heading;this.shade.scale.setScalar(spread);this.shade.material.uniforms.uOpacity.value=.52*Math.max(.18,1-above/260);}
  const target=this.modelBounds.getCenter(new THREE.Vector3()).applyQuaternion(q).add(this.aircraft.position),desired=new THREE.Vector3(),distance=this.chaseDistance(),jump=this.lastAircraftPosition.distanceTo(this.aircraft.position)>100;
  if(this.view==='cockpit'){desired.set(0,3.0,1.6).applyQuaternion(q).add(this.aircraft.position);const ahead=new THREE.Vector3(0,3.0,101.6).applyQuaternion(q).add(this.aircraft.position);this.camera.position.copy(desired);this.camera.up.set(0,1,0).applyQuaternion(q);this.camera.lookAt(ahead);this.aircraft.visible=false;}
  else{const heading=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),-s.heading);desired.set(0,distance*(s.grounded?.24:.185),-distance).applyQuaternion(heading).add(target);desired.y=Math.max(desired.y,this.terrainHeight(desired.x,desired.z)+4);if(this.cameraNeedsSnap||jump)this.camera.position.copy(desired);else this.camera.position.lerp(desired,1-Math.exp(-Math.max(dt,.001)*7));this.camera.up.set(0,1,0);this.camera.lookAt(target.clone().add(new THREE.Vector3(0,s.grounded?0:distance*.075,0)));this.aircraft.visible=true;}
  this.cameraNeedsSnap=false;this.lastAircraftPosition.copy(this.aircraft.position);this.camera.updateMatrixWorld();this.aircraft.updateMatrixWorld(true);this.updateMarkers(mission,menu);this.scenery.update(this.time,this.camera);
  const angle=Math.atan2(s.position.y,Math.max(1,210-s.position.z))*180/Math.PI;this.papi.forEach((p,i)=>p.material.color.setHex(angle<[2.5,2.8,3.2,3.5][i]?0xdd5445:0xf8eddf));if(!draw)return;this.renderer.render(this.scene,this.camera);if(!menu)this.guard.tick(performance.now());
 }
 getFraming(){
  const bounds=this.modelBounds.clone().applyMatrix4(this.aircraft.matrixWorld),points=[];for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z])points.push(new THREE.Vector3(x,y,z).project(this.camera));const {width,height}=this.viewport;const xs=points.map(p=>(p.x*.5+.5)*width),ys=points.map(p=>(-.5*p.y+.5)*height),left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys),inDepth=points.every(p=>p.z>=-1&&p.z<=1),visible=this.loaded&&this.aircraft.visible&&inDepth&&right>0&&bottom>0&&left<width&&top<height,contained=visible&&left>=0&&top>=0&&right<=width&&bottom<=height;const rect=this.canvas.getBoundingClientRect();return {view:this.view,menu:!!this.lastMenu,viewport:{width,height},canvasRect:{x:rect.x,y:rect.y,width:rect.width,height:rect.height},bbox:{left,top,right,bottom,width:right-left,height:bottom-top},absoluteBBox:{left:rect.x+left,top:rect.y+top,right:rect.x+right,bottom:rect.y+bottom},visible,contained,inDepth,aircraftVisible:this.aircraft.visible,bounds:'conservative model bounds including moving surfaces'};
 }
  /** Where the current goal shows on the canvas (0-1 from the top left), or null when it is behind. */
  whereGoal(){const g=this.gates.find(gate=>gate.userData.current&&gate.visible)||this.gates.find(gate=>gate.visible);if(!g)return null;const p=g.position.clone().project(this.camera);return p.z>1?null:{x:p.x*.5+.5,y:.5-p.y*.5};}
  dispose(){
   this.gone=true;if(this.scenery){this.group.remove(this.scenery.root);this.scenery.dispose();}this.character?.dispose();
   this.markerRoot.traverse(o=>{if(o.userData.shared)return;o.geometry?.dispose();if(o.material){o.material.map?.dispose();o.material.dispose();}});for(const m of [this.toy,this.toyIdle,this.toyInk])m?.dispose();
   for(const mesh of [this.shade,this.propBlur]){mesh?.geometry.dispose();mesh?.material.dispose();}this.parcelLabel.material.map?.dispose();this.parcelLabel.material.dispose();
   if(this.kit)for(const geometry of Object.values(this.kit))geometry.dispose();this.library.dispose();
  }
  paintBytes(){return this.library.bytes();}
  getDebugState(){return {...this.scenery.getDebugState(),viewport:this.viewport,framing:this.getFraming(),loaded:this.loaded,view:this.view,quality:this.quality,drawCalls:this.renderer.info.render.calls,renderedTriangles:this.renderer.info.render.triangles,missionMarkers:this.gates.length,activeMarkers:this.gates.filter(g=>g.visible).length,parcelVisible:this.parcel.visible};}
}
