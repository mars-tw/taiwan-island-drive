import * as THREE from 'three';
import {assetUrl} from '../../shared/paths.js';
import {readSettings} from '../../shared/settings.js';
import {t,getLanguage} from '../../shared/i18n.js';
import {createRenderer,FrameGuard,PaintLibrary,shadowMaterial,ShadowBatch} from '../../shared/storybook/paint.js';
import {loadKit,loadCharacter} from '../../shared/storybook/models.js';
import {Corridor} from '../../shared/storybook/corridor.js';
import {Cockpit} from '../../shared/storybook/cockpit.js';
import {railScene,PLATFORM} from './landscapes.js';

const UP=new THREE.Vector3(0,1,0),LAMP={red:'#ff4b3e',yellow:'#ffcf33',green:'#3fe08f'};
export class TrainWorld {
  constructor(canvas,game){
    this.canvas=canvas;this.game=game;this.view='cab';this.scene=new THREE.Scene();
    this.renderer=createRenderer(canvas);this.applyQuality(readSettings().quality);
    this.library=new PaintLibrary(this.renderer,this.quality==='low');this.guard=new FrameGuard(level=>this.stepDown(level));
    this.camera=new THREE.PerspectiveCamera(62,1,.07,3200);this.scene.add(this.camera);
    this.trainRoot=new THREE.Group();this.scene.add(this.trainRoot);this.trainRoot.visible=false;
    this.environment=new THREE.Group();this.scene.add(this.environment);this.assetStatus={train:'loading',cab:'loading'};this.assetsReady=false;this.ready=false;this.signalMeshes=[];this.signs=[];
    this.passengers=[0,1,2].map(i=>{const texture=new THREE.TextureLoader().load(assetUrl(`art/r5/passenger-${i+1}-0.png`));texture.colorSpace=THREE.SRGBColorSpace;return texture;});
    this.loadAssets();this.resize();this.resizeObserver=new ResizeObserver(()=>this.resize());this.resizeObserver.observe(canvas.parentElement);
  }
  announce(){this.assetsReady=Object.values(this.assetStatus).every(v=>v==='ready');window.dispatchEvent(new CustomEvent('train-assets',{detail:this.assetStatus}));}
  async loadAssets(){
    try{
      this.kit=await loadKit();this.rebuild();
      const mood=this.landscape.mood;
      this.character=await loadCharacter(this.library,mood,'train',{ink:1.8});this.trainRoot.add(this.character.root);this.character.setView(this.viewHeight||600);
      const shade=new ShadowBatch();shade.add(-.35,.02,-1.2,4.0,22.6,{box:1});this.trainShade=shade.build(shadowMaterial(mood,.55));this.trainRoot.add(this.trainShade);
      await this.landscape.whenReady();this.assetStatus.train='ready';this.announce();
      this.cockpit=new Cockpit({library:this.library,mood,picture:'cab_train',screen:[546,776,994,930],eye:.40});this.addLiveInstruments();
      this.tractionLever=this.cockpit.addHandle(this.kit.lever,430,902,330);this.brakeLever=this.cockpit.addHandle(this.kit.lever,1106,902,330);this.camera.add(this.cockpit.group);this.cockpit.group.visible=false;this.resize();
      await this.cockpit.ready;this.assetStatus.cab='ready';this.announce();
    }catch(error){for(const kind of Object.keys(this.assetStatus))if(this.assetStatus[kind]!=='ready')this.assetStatus[kind]='error';this.announce();console.error(t('無法載入 {file}',{file:'train'}),error);}
  }
  applyQuality(quality){if(this.quality===quality)return;const changed=!!this.quality;this.quality=quality;this.renderer.setPixelRatio(Math.min(devicePixelRatio,quality==='low'?1:1.6));if(this.library)this.library.low=quality==='low';if(changed&&this.kit)this.rebuild();if(this.resizeObserver)this.resize();}
  addLiveInstruments(){this.instrumentCanvas=document.createElement('canvas');this.instrumentCanvas.width=1024;this.instrumentCanvas.height=352;this.instrumentTexture=new THREE.CanvasTexture(this.instrumentCanvas);this.instrumentTexture.colorSpace=THREE.SRGBColorSpace;this.cockpit.addScreen(this.instrumentTexture);this.instrumentLast=0;}
  paintInstruments(){const s=this.game.getState(),ctx=this.instrumentCanvas.getContext('2d');ctx.clearRect(0,0,1024,352);const labels=['速度','動力','煞車','號誌'].map(key=>t(key)),values=[Math.abs(s.speed).toFixed(0),String(s.controls.throttle),s.pressure.toFixed(0),t({red:'停',yellow:'慢',green:'行'}[s.signal])],tone=['#0b5fb0','#e08a00','#c8402c',{red:'#c8301f',yellow:'#a86b00',green:'#12844f'}[s.signal]];ctx.textAlign='center';for(let i=0;i<4;i++){const x=132+i*253;ctx.fillStyle=['#e6f3ff','#fff3d8','#ffe9e2','#e6f8ec'][i];ctx.beginPath();ctx.roundRect(x-116,26,232,300,34);ctx.fill();ctx.fillStyle='#24416b';ctx.font='900 50px "Noto Sans TC","Microsoft JhengHei",sans-serif';ctx.fillText(labels[i],x,98,214);ctx.fillStyle=tone[i];ctx.font='900 132px "Noto Sans TC","Microsoft JhengHei",sans-serif';ctx.fillText(values[i],x,258,214);}this.instrumentTexture.needsUpdate=true;}
  point(s){const r=this.game.route;return new THREE.Vector3(Math.sin(s/200)*r.curve,Math.sin(s/140)*r.grade*140+1.0,s);}
  tangent(s){return this.point(s+1).sub(this.point(s-1)).normalize();}
  rotation(s){const t=this.tangent(s);return Math.atan2(t.x,t.z);}
  // R50: a long English station name is narrowed to fit the board (Chinese never reaches the limit).
  drawLabel(c,text){const ctx=c.getContext('2d');ctx.clearRect(0,0,512,128);ctx.fillStyle='#ffffff';ctx.font='900 84px "Noto Sans TC","Microsoft JhengHei",sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,256,68,488);}
  label(text){const c=document.createElement('canvas');c.width=512;c.height=128;this.drawLabel(c,text);const texture=new THREE.CanvasTexture(c);texture.colorSpace=THREE.SRGBColorSpace;return new THREE.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-2});}
  /** R50: boards keep their Chinese key and are repainted in place after a language switch. */
  signLabel(key){const material=this.label(t(key));this.signs.push({material,key});return material;}
  relabel(){this.language=getLanguage();for(const {material,key} of this.signs){this.drawLabel(material.map.image,t(key));material.map.needsUpdate=true;}}
  /** Point beside the track, in metres. */
  beside(s,x,y){const o=this.point(s);return o.add(new THREE.Vector3(x,0,0).applyAxisAngle(UP,this.rotation(s))).add(new THREE.Vector3(0,y,0));}
  rebuild(){
    this.environment.traverse(n=>{if(n.isSprite)n.material.dispose();else if(n.isMesh&&n.userData.own){n.geometry.dispose();n.material.map?.dispose();n.material.dispose();}});this.environment.clear();
    const old=this.landscape,at=s=>{const p=this.point(s);return {x:p.x,y:p.y,h:this.rotation(s)};},stops=[0,...this.game.lesson.stops];
    this.library.begin();for(const name of ['train','cab_train','kit'])if(this.library.entries.has(name))this.library.entries.get(name).used=true;
    this.landscape=new Corridor({library:this.library,kit:this.kit,quality:this.quality,at,start:-120,end:1560,view:this.quality==='low'?560:780,spec:railScene(this.game.route.theme,{at,stops})});this.scene.add(this.landscape.root);
    if(this.guard.level>1)this.landscape.shorten();const mood=this.landscape.mood;for(const m of [this.character?.material,this.trainShade?.material,this.cockpit?.kit])if(m)for(const k of Object.keys(mood))if(m.uniforms[k])m.uniforms[k]=mood[k];
    old?.dispose();this.library.release();
    this.signalMeshes=[];this.signs=[];this.language=getLanguage();const place=(mesh,position,s)=>{mesh.position.copy(position);mesh.rotation.y=this.rotation(s)+Math.PI;mesh.userData.own=true;this.environment.add(mesh);return mesh;};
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
      for(let k=0;k<3;k++){const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:this.passengers[k],transparent:true,alphaTest:.25,toneMapped:false}));sprite.position.copy(this.beside(s-8-k*3.2,4.0,top+.86));sprite.scale.set(1.12,1.72,1);this.environment.add(sprite);}
    }
    this.routeId=this.game.routeId;this.lessonId=this.game.lessonId;this.ready=false;const current=this.landscape;current.whenReady().then(()=>{if(this.landscape===current)this.ready=true;}).catch(()=>{});
  }
  resize(){const rect=this.canvas.parentElement.getBoundingClientRect();if(rect.width<1||rect.height<1)return;this.viewHeight=rect.height*this.renderer.getPixelRatio();this.renderer.setSize(rect.width,rect.height,false);this.camera.aspect=rect.width/rect.height;this.camera.updateProjectionMatrix();this.character?.setView(rect.height);}
  render(){
    if(!this.landscape)return;if(this.routeId!==this.game.routeId||this.lessonId!==this.game.lessonId)this.rebuild();if(this.language!==getLanguage())this.relabel();
    const s=this.game.physics.s,p=this.point(s),yaw=this.rotation(s),slope=this.tangent(s).y,now=performance.now();this.trainRoot.position.copy(p);this.trainRoot.rotation.set(-Math.asin(slope),yaw,0,'YXZ');
    // a gentle rattle while rolling
    const v=Math.min(1,Math.abs(this.game.physics.v)/9);if(this.character)this.character.root.position.set(Math.sin(now*.011)*.008*v,Math.abs(Math.sin(now*.009))*.018*v,0);
    const cab=this.view==='cab'&&!this.game.childMode&&!!this.cockpit;this.trainRoot.visible=!cab&&!!this.character;if(this.cockpit)this.cockpit.group.visible=cab;
    if(cab){
      this.setLens(62);if(this.tractionLever)this.tractionLever.rotation.x=.5-this.game.controls.throttle*.16;if(this.brakeLever)this.brakeLever.rotation.x=.55-this.game.controls.brake*.13;
      if(now-this.instrumentLast>120){this.paintInstruments();this.instrumentLast=now;}
      const tilt=this.cockpit.fit(this.camera),eye=new THREE.Vector3(0,3.05,8.6).applyAxisAngle(UP,yaw).add(p),ahead=new THREE.Vector3(0,3.05+slope*60-Math.tan(tilt)*60,68.6).applyAxisAngle(UP,yaw).add(p);this.camera.position.copy(eye);this.camera.lookAt(ahead);
    }else{
      // Behind and above, so the sea side, the track ahead and the whole train are all in the picture.
      const wide=Math.min(1,Math.max(0,(this.camera.aspect-.8)/1.2));this.setLens(58-wide*12);
      const eye=new THREE.Vector3(-4.6-wide*1.6,6.9-wide*.7,-23.5+wide*1.5),look=new THREE.Vector3(-1.2-wide*2.6,1.9+wide*.5,16);
      this.camera.position.copy(eye.applyAxisAngle(UP,yaw).add(p));this.camera.lookAt(look.applyAxisAngle(UP,yaw).add(p));
    }
    this.camera.updateMatrixWorld();this.landscape.update(s,now*.001,this.camera);
    for(const {signal,lamps} of this.signalMeshes){const aspect=this.game.signalAspect(signal);['red','yellow','green'].forEach((name,i)=>{const on=name===aspect;lamps[i].material.color.set(on?LAMP[name]:'#22304a');lamps[i].glow.visible=on;if(on)lamps[i].glow.material.color.set(LAMP[name]);});}
    this.renderer.render(this.scene,this.camera);if(!this.game.paused)this.guard.tick(now);
  }
  stepDown(level){this.renderer.setPixelRatio(1);if(level>1)this.landscape?.shorten();this.resize();}
  setLens(fov){if(Math.abs(this.camera.fov-fov)>.01){this.camera.fov=fov;this.camera.updateProjectionMatrix();}}
  paintBytes(){return this.library.bytes();}
}
