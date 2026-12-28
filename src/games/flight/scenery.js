import * as THREE from 'three';
import {getFlightTargets} from './flight-plans.js';
import {CardBatch,ShadowBatch,StaticBatch,kitMaterial,cardMaterial,shadowMaterial,waterMaterial,stripMaterial,createSky,createBackdrop,createMood,setMood,seeded} from '../../shared/storybook/paint.js';
import {Strips,LAYER} from '../../shared/storybook/corridor.js';

const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const smooth=(a,b,n)=>{const t=clamp((n-a)/(b-a),0,1);return t*t*(3-2*t);};
const gaussian=(x,z,cx,cz,sx,sz,h)=>h*Math.exp(-((x-cx)**2/(sx*sx)+(z-cz)**2/(sz*sz)));
const EXTENT=Object.freeze({xMin:-18000,xMax:18000,zMin:-18000,zMax:18000,width:36000,depth:36000,unit:'metre'});
// Layers of the aerial picture array.
const AIR={forest:0,meadow:1,town:2,sea:3,lagoon:4,plots:5,rock:6};
const LIGHT={sun:'#fff4dc',sunPower:1.05,shade:'#a9bfe6',dir:[-.36,.82,-.42],fog:'#cdeaf8',fogRange:[4200,21000],fogMax:.84};
const PLACES={
 coast:{main:-1,second:AIR.meadow,trees:['camphor','camphor','banyan','coconut','flame'],homes:['a_farm','a_cottage','a_timber','a_farm','a_mint'],deep:'#0e78c6',shallow:'#3fd0dc',sea:AIR.sea,turn:.1,
  strips:[{rect:'range',from:-1.75,to:.22,radius:1000,height:170,haze:.10,mist:.14},{rect:'range',from:-1.75,to:-3.3,radius:1000,height:150,haze:.16,mist:.16},{rect:'isle',from:.34,to:.60,radius:1000,height:46,haze:.18},{rect:'lighthouse',from:1.5,to:1.7,radius:1000,height:44,haze:.16},{rect:'cape',from:2.9,to:2.1,radius:1000,height:80,haze:.3}]},
 valley:{main:-1,second:AIR.meadow,trees:['camphor','banyan','camphor','flame','banana'],homes:['a_farm','a_farm','a_cottage','a_timber'],deep:'#2a86a8',shallow:'#7fd6cf',sea:AIR.sea,turn:.42,
  strips:[{rect:'range',from:-1.7,to:.06,radius:1000,height:210,haze:.10,mist:.16},{rect:'range',from:1.7,to:-.02,radius:1000,height:200,haze:.10,mist:.16},{rect:'range',from:1.7,to:3.14,radius:1000,height:180,haze:.2,mist:.2},{rect:'range',from:-1.7,to:-3.14,radius:1000,height:180,haze:.2,flip:true,mist:.2}]},
 island:{main:AIR.plots,second:AIR.meadow,trees:['coconut','bush','coconut','bush','silvergrass'],homes:['a_cottage','a_cottage','a_mint','a_farm'],deep:'#0c93c4',shallow:'#5fe6dc',sea:AIR.lagoon,turn:.64,
  strips:[{rect:'isle',from:-.5,to:-.85,radius:1000,height:60,haze:.2},{rect:'cape',from:.45,to:1.05,radius:1000,height:70,haze:.3,flip:true},{rect:'lighthouse',from:-1.5,to:-1.75,radius:1000,height:56,haze:.15},{rect:'isle',from:1.9,to:2.3,radius:1000,height:60,haze:.24},{rect:'stack',from:-2.6,to:-2.75,radius:1000,height:44,haze:.2}]},
 metro:{main:-1,second:AIR.town,trees:['camphor','camphor','flame','bush'],homes:['a_flatcream','a_flatbrick','a_flatmint','a_flatpink','a_flatyellow','a_office'],deep:'#1c7db8',shallow:'#5fc6d8',sea:AIR.sea,turn:.86,city:true,
  strips:[{rect:'skyline',from:.74,to:-.98,radius:1000,height:200,haze:.10,mist:.08},{rect:'skyline',from:-.96,to:-2.5,radius:1000,height:180,haze:.14,flip:true,mist:.08},{rect:'skyline',from:2.3,to:.72,radius:1000,height:180,haze:.14,flip:true,mist:.08},{rect:'skyline',from:3.85,to:2.28,radius:1000,height:180,haze:.18,mist:.08}]}
};
// Same islands as terrainHeight(), before the training route is levelled: tells where the real beaches are.
const ISLANDS=[[0,800,3800,6200,68],[-7600,8000,3500,3000,140],[8500,-7500,3500,3400,115],[8200,9000,3100,4100,120],[-11000,-8500,3000,4200,155]];
const PALETTES={coast:{sky:0xcdeaf8},valley:{sky:0xcdeaf8},island:{sky:0xcdeaf8},metro:{sky:0xcdeaf8}};

/** Land seen from the air: rice country, woods, meadow or town, rock and sand, with real grass close to the ground. */
function aerialMaterial(mood,place){
 return new THREE.ShaderMaterial({toneMapped:false,uniforms:{...mood,uAir:{value:null},uField:{value:null},uNear:{value:null},uMain:{value:place.main},uSecond:{value:place.second},uSecondScale:{value:place.city?1/330:1/560}},
  vertexShader:`attribute vec4 aWeight;attribute vec2 aExtra;varying vec4 vW;varying vec2 vE;varying vec3 vP;varying vec3 vN;varying float vD;void main(){vW=aWeight;vE=aExtra;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=normal;vec4 v=viewMatrix*w;vD=length(v.xyz);gl_Position=projectionMatrix*v;}`,
  fragmentShader:`precision highp sampler2DArray;uniform sampler2DArray uAir,uNear;uniform sampler2D uField;uniform vec3 uSun,uShade,uDir,uFog;uniform vec2 uFogRange;uniform float uFogMax,uMain,uSecond,uSecondScale;varying vec4 vW;varying vec2 vE;varying vec3 vP;varying vec3 vN;varying float vD;
   void main(){vec2 p=vec2(-vP.x,-vP.z);vec3 field=uMain<-.5?texture2D(uField,p/480.).rgb:texture(uAir,vec3(p/420.,uMain)).rgb,second=texture(uAir,vec3(p*uSecondScale,uSecond)).rgb,wood=texture(uAir,vec3(p/250.,0.)).rgb,rock=texture(uAir,vec3(p/380.,6.)).rgb;
    float big=texture(uAir,vec3(p.yx/2900.,0.)).g;vec3 c=field*vW.x+second*vW.y+wood*vW.z+rock*vW.w;c*=.80+big*.62;c=mix(c,vec3(.98,.86,.60)*(.86+big*.3),vE.x);
    float near=smoothstep(520.,90.,vD)*(1.-vE.x);vec3 g=texture(uNear,vec3(p*.115,0.)).rgb*(.72+1.1*texture(uNear,vec3(p.yx*.009,0.)).g);c=mix(c,g,near*mix(.72,1.,vE.y));
    float s=smoothstep(.15,.85,dot(normalize(vN),uDir));c*=mix(uShade,uSun,s);float f=clamp((vD-uFogRange.x)/(uFogRange.y-uFogRange.x),0.,1.);c=mix(c,uFog,f*(2.-f)*uFogMax);gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
   }`});
}

export class FlightScenery {
 /** kit and library come from FlightWorld; the height rules below also serve the pilot and the missions. */
 constructor(id='coast',quality='high',{library,kit,defer=false}={}){
  this.id=PALETTES[id]?id:'coast';this.palette=PALETTES[this.id];this.place=PLACES[this.id];this.quality=quality;this.library=library;this.kit=kit;this.extent=EXTENT;this.root=new THREE.Group();this.root.name=`TaiwanLandscape_${this.id}`;this.papi=[];this.tourTargets=getFlightTargets('tour',this.id);this.activityLandmarks=[];this.ready=[];
  this.landmarks=[
   {id:'home-airport',label:'島嶼主機場',kind:'airport',x:0,y:0,z:900,runwayLength:1800},
   {id:'valley-airport',label:this.id==='island'?'西島小機場':'縱谷小機場',kind:'airport',x:-7600,y:0,z:8000,runwayLength:1000},
   {id:'east-airport',label:this.id==='island'?'南島機場':'海灣機場',kind:'airport',x:8500,y:0,z:-7500,runwayLength:1100},
   {id:'harbor',label:this.id==='metro'?'河口港區':'藍灣港口',kind:'harbor',x:1450,y:0,z:6000},
   {id:'observation',label:this.id==='metro'?'城市觀景塔':'山海觀景區',kind:'viewpoint',x:-1150,y:20,z:9300}
  ];
  this.mood=createMood();setMood(this.mood,this.place.city?{...LIGHT,fog:'#b4d3ea'}:LIGHT);this.random=seeded(this.id.length*31+7);if(!kit)return;
  this.steps=[()=>this.buildMaterials(),()=>this.buildTerrain(),()=>this.buildSea(),
   ()=>{this.batch=new StaticBatch(kit);this.shade=new ShadowBatch();this.plants=new CardBatch('plants');this.boats=new CardBatch('bd_coast');this.sky=new CardBatch('clouds');this.strips=new Strips();this.buildRoads();},()=>this.buildSettlements(),
   ()=>{for(const [i,a] of this.landmarks.slice(0,3).entries())this.buildAirport(a,i===0);},()=>{this.buildLandmarks();this.buildActivityLandmarks();},()=>this.buildTrees(),()=>{this.buildClouds();this.finishBatches();}];
  // the materials come first in any case: the world around it already asks for them
  this.steps.shift()();if(!defer)for(const step of this.steps.splice(0))for(const _ of step()||[]);
 }
 /** Builds what is left piece by piece; slice() gives the main thread back in between. */
 async build(slice=async()=>{}){while(this.steps?.length&&!this.gone){await slice();if(this.gone)return;for(const _ of this.steps.shift()()||[]){await slice();if(this.gone)return;}}}
 coastX(z){let x=1800+650*Math.sin(z/3300)+350*Math.sin(z/1300);if(this.id==='coast')x-=gaussian(0,z,0,5700,1,850,1350)+gaussian(0,z,0,9000,1,1600,2600);return x;}
 riverX(z){const points=[[-18000,-900],[2500,this.tourTargets[0].x-120],[5700,this.tourTargets[1].x+130],[9000,this.tourTargets[2].x-220],[18000,-600]];for(let i=1;i<points.length;i++){if(z<=points[i][0]){const a=points[i-1],b=points[i];return a[1]+(b[1]-a[1])*smooth(a[0],b[0],z);}}return -600;}
 terrainHeight(x,z){
  const coast=this.coastX(z);let h;
  if(this.id==='island'){
   h=-12;
   for(const [cx,cz,rx,rz,height] of [[0,800,3800,6200,68],[-7600,8000,3500,3000,140],[8500,-7500,3500,3400,115],[8200,9000,3100,4100,120],[-11000,-8500,3000,4200,155]]){
    const r=Math.sqrt(((x-cx)/rx)**2+((z-cz)/rz)**2);h=Math.max(h,(1-smooth(.58,1.12,r))*height-9);
   }
  }else{
   const shore=1-smooth(coast-280,coast+220,x);
   const ridge=gaussian(x,z,-7000,-7000,4400,4300,970)+gaussian(x,z,-9500,5500,4500,4900,1250)+gaussian(x,z,-6300,13800,3700,4600,1000);
   const east=this.id==='valley'?gaussian(x,z,8400,4200,3900,9000,820):0;
   const foothill=(Math.sin(x/730)*Math.cos(z/990)+Math.sin(z/480+x/850)*.42)*36;
   h=(ridge+east+Math.max(2,foothill))*shore-10*(1-shore);
   if(this.id==='coast'||this.id==='metro')h=Math.max(h,gaussian(x,z,8500,-7500,2500,2600,115)-9);
  }
  // A natural low coastal/valley corridor contains all lessons, return legs and
  // delivery targets. Mountains remain outside this original training route.
  const corridor=(1-smooth(1600,2800,Math.abs(x)))*(1-smooth(10800,13400,z))*smooth(-5500,-4000,z);
  if(h>0)h=h*(1-corridor*.96);
  if(this.id!=='island'&&x<this.coastX(z)-100)h=Math.max(0,h);
  for(const airport of this.landmarks.slice(0,3)){
   const dx=(x-airport.x)/720,dz=(z-airport.z)/(airport.runwayLength/2+700);const r=Math.sqrt(dx*dx+dz*dz);h*=smooth(.85,1.9,r);
  }
  if(this.id==='valley'||this.id==='metro'){
   const river=this.riverX(z);const bank=1-smooth(65,145,Math.abs(x-river));
   if(Math.abs(x)>350&&z>-5000&&z<15500)h-=bank*3;
  }
  return h;
 }
 buildMaterials(){
  const bind=(name,uniform,options)=>this.ready.push(this.library.bind(name,uniform,options)),m=this.materials={};
  m.land=aerialMaterial(this.mood,this.place);bind('aerial',m.land.uniforms.uAir,{array:true});bind('ground',m.land.uniforms.uNear,{array:true});if(this.place.main<0)bind('g_a_field',m.land.uniforms.uField,{repeat:true});
  m.sea=waterMaterial(this.mood,{layer:this.place.sea,scale:1/(this.id==='island'?520:300),deep:this.place.deep,shallow:this.place.shallow,sky:'#c9edfb',glaze:.34});bind('aerial',m.sea.uniforms.uMap,{array:true});
  m.river=waterMaterial(this.mood,{layer:AIR.sea,scale:1/170,deep:'#2389bd',shallow:'#58c4d6',sky:'#c9edfb',glaze:.28});m.river.polygonOffset=true;m.river.polygonOffsetFactor=-3;m.river.polygonOffsetUnits=-12;bind('aerial',m.river.uniforms.uMap,{array:true});
  m.strip=stripMaterial(this.mood);m.strip.polygonOffset=true;m.strip.polygonOffsetFactor=-1;m.strip.polygonOffsetUnits=-4;bind('ground',m.strip.uniforms.uMap,{array:true});
  m.kit=kitMaterial(this.mood);bind('kit',m.kit.uniforms.uMap,{});m.plants=cardMaterial(this.mood);bind('plants',m.plants.uniforms.uMap,{});m.boats=cardMaterial(this.mood);bind('bd_coast',m.boats.uniforms.uMap,{});m.clouds=cardMaterial(this.mood,{fog:.45});bind('clouds',m.clouds.uniforms.uMap,{});m.shade=shadowMaterial(this.mood,.40);
  this.dome=createSky(this.library,this.mood,'sky_day',{turn:this.place.turn,low:this.place.city?'#b4d3ea':'#cdeaf8'});this.ready.push(this.dome.userData.ready);this.root.add(this.dome);
  this.backdrop=createBackdrop(this.library,this.mood,this.place.city?'bd_day':'bd_coast',this.place.strips.map(s=>({...s,y:-4})));this.ready.push(this.backdrop.userData.ready);this.root.add(this.backdrop);
 }
 whenReady(){return Promise.all(this.ready);}
 /** Finer land where the lessons take place, coarse far away. */
 static lines(from,to,step,outer,edge){const v=[];for(let a=-edge;a<from;a+=outer)v.push(a);for(let a=from;a<=to;a+=step)v.push(a);for(let a=to+outer;a<=edge;a+=outer)v.push(a);if(v.at(-1)<edge)v.push(edge);return v;}
 weights(x,z,h){
  const airport=this.landmarks.slice(0,3).reduce((m,a)=>Math.max(m,(1-smooth(180,900,Math.abs(x-a.x)))*(1-smooth(a.runwayLength/2+250,a.runwayLength/2+900,Math.abs(z-a.z)))),0),coast=this.coastX(z),wave=.5+.28*Math.sin(x/760+1)*Math.cos(z/930)+.22*Math.sin(z/410+x/690);
  let rock=smooth(520,1150,h),wood=smooth(26,120,h)*(1-rock),flat=1-rock-wood,second=this.place.city?(1-smooth(2600,5200,Math.abs(x-150)))*smooth(300,1500,z)*(1-smooth(9800,12500,z))*smooth(260,420,Math.abs(x)+airport*900):smooth(.52,.80,wave);
  if(this.id==='island')second=smooth(.35,.7,wave);second=Math.max(second*(1-airport),this.place.city?0:airport);const strip=this.id==='island'?1-smooth(1,9,ISLANDS.reduce((m,[cx,cz,rx,rz,top])=>Math.max(m,(1-smooth(.58,1.12,Math.hypot((x-cx)/rx,(z-cz)/rz)))*top-9),-12)):smooth(coast-330,coast-190,x)*(1-smooth(4,14,h));
  const sand=clamp(strip*(1-airport)+(h<-.5?1:0),0,1);return {w:[flat*(1-second),flat*second,wood,rock],e:[sand,airport]};
 }
 /** One yield every few rows: the whole terrain in one go would hold a phone up for a tenth of a second. */
 *buildTerrain(){
  const low=this.quality==='low',xs=FlightScenery.lines(-2400,3900,low?150:90,low?1500:950,18000),zs=FlightScenery.lines(-3600,11400,low?190:120,low?1400:850,18000),p=[],n=[],w=[],e=[],index=[],X=xs.length;
  for(const [i,z] of zs.entries()){if(i%14===13)yield;for(const [j,x] of xs.entries()){const h=this.terrainHeight(x,z),d=60,nx=(this.terrainHeight(x-d,z)-this.terrainHeight(x+d,z))/(2*d),nz=(this.terrainHeight(x,z-d)-this.terrainHeight(x,z+d))/(2*d),l=Math.hypot(nx*1.6,1,nz*1.6),q=this.weights(x,z,h);p.push(x,h,z);n.push(nx*1.6/l,1/l,nz*1.6/l);w.push(...q.w);e.push(...q.e);if(i<zs.length-1&&j<X-1){const a=i*X+j,b=a+X;index.push(a,b,a+1,a+1,b,b+1);}}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));g.setAttribute('aWeight',new THREE.Float32BufferAttribute(w,4));g.setAttribute('aExtra',new THREE.Float32BufferAttribute(e,2));g.setIndex(index);
  const terrain=new THREE.Mesh(g,this.materials.land);terrain.name='Painted36kmTerrain';terrain.frustumCulled=false;this.root.add(terrain);this.terrain=terrain;
 }
 buildSea(){
  const xs=FlightScenery.lines(-2400,3900,150,1500,21000),zs=FlightScenery.lines(-3600,11400,190,1500,21000),p=[],s=[],index=[],X=xs.length;
  for(const [i,z] of zs.entries())for(const [j,x] of xs.entries()){const h=this.terrainHeight(x,z);p.push(x,-.68,z);s.push(h>0?1:Math.pow(smooth(-11,-.2,h),1.6)*.93);if(i<zs.length-1&&j<X-1){const a=i*X+j,b=a+X;index.push(a,b,a+1,a+1,b,b+1);}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('aShore',new THREE.Float32BufferAttribute(s,1));g.setIndex(index);const water=new THREE.Mesh(g,this.materials.sea);water.name='PaintedSea';water.frustumCulled=false;this.root.add(water);this.water=water;
 }
 /** Paves a band along a list of points. */
 ribbon(points,width,layer,{lift=.7,tint=[1,1,1],scale=.05,step=1}={}){
  const list=points.filter((_,i)=>i%step===0),at=s=>{const i=clamp(s,0,list.length-1),a=Math.floor(i),b=Math.min(list.length-1,a+1),k=i-a;return list[a].map?list[a]:{x:list[a].x+(list[b].x-list[a].x)*k,z:list[a].z+(list[b].z-list[a].z)*k,y:list[a].y+(list[b].y-list[a].y)*k};},S=this.strips,base=S.p.length/3;let run=0;
  for(let i=0;i<list.length;i++){const q=at(i),a=at(i-1),b=at(i+1),dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz)||1;if(i)run+=Math.hypot(q.x-list[i-1].x,q.z-list[i-1].z);for(const side of [1,-1]){S.p.push(q.x+dz/l*side*width/2,q.y+lift,q.z-dx/l*side*width/2);S.n.push(0,1,0);S.u.push(side*width/2*scale,run*scale);S.l.push(layer);S.c.push(...tint);}if(i){const v=base+i*2;S.i.push(v-2,v-1,v,v,v-1,v+1);}}
 }
 slab(x,z,w,d,y,layer,{tint=[1,1,1],scale=.05}={}){const S=this.strips,v=S.p.length/3;for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]){S.p.push(x+a*w/2,y,z+b*d/2);S.n.push(0,1,0);S.u.push(-(x+a*w/2)*scale,-(z+b*d/2)*scale);S.l.push(layer);S.c.push(...tint);}S.i.push(v,v+2,v+1,v,v+3,v+2);}
 disc(x,z,r0,r1,y,tint){const S=this.strips,v=S.p.length/3,n=40;for(let i=0;i<=n;i++){const a=i/n*Math.PI*2;for(const r of [r0,r1]){S.p.push(x+Math.cos(a)*r,y,z+Math.sin(a)*r);S.n.push(0,1,0);S.u.push(0,0);S.l.push(LAYER.plain);S.c.push(...tint);}if(i<n){const k=v+i*2;S.i.push(k,k+2,k+1,k+1,k+2,k+3);}}}
 tree(name,x,z,height,o={}){const y=this.terrainHeight(x,z);if(y<1)return;this.plants.add(name,x,y,z,height,{flip:this.random()<.5,sway:height*.008,...o});if(Math.abs(x)<2600)this.shade.add(x-height*.10,y+.4,z+height*.06,height*.78,height*.56,{});}
 roadX(z){return 650+250*Math.sin(z/2500);}
 buildRoads(){
  const main=[],coastal=[],stream=[];for(let z=-9000;z<=14000;z+=100){const x=this.roadX(z),c=this.coastX(z)-430,r=this.riverX(z);main.push({x,y:Math.max(.2,this.terrainHeight(x,z)),z});coastal.push({x:c,y:Math.max(.2,this.terrainHeight(c,z)),z});stream.push({x:r,y:-.30,z});}
  const wide=[1.0,1.0,1.05],line=[1,.98,.92];this.ribbon(main,22,LAYER.asphalt,{lift:.9,tint:wide});this.ribbon(main,1.4,LAYER.plain,{lift:1.15,tint:[1,.82,.3]});
  if(this.id!=='island'){this.ribbon(coastal,20,LAYER.asphalt,{lift:.9,tint:wide});this.ribbon(coastal,1.3,LAYER.plain,{lift:1.15,tint:line});}
  if(this.id==='valley'||this.id==='metro'){
   this.ribbon(stream,150,LAYER.sand,{lift:.12,scale:.02,tint:[1.05,1.02,.9]});const n=stream.length,p=[],s=[],index=[];stream.forEach((q,i)=>{const a=stream[Math.max(0,i-1)],b=stream[Math.min(n-1,i+1)],dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz);[-62,-40,0,40,62].forEach((o,j)=>{p.push(q.x+dz/l*o,.6,q.z-dx/l*o);s.push([.80,.5,.22,.5,.80][j]);if(i&&j<4){const k=i*5+j;index.push(k-5,k-4,k,k,k-4,k+1);}});});
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('aShore',new THREE.Float32BufferAttribute(s,1));g.setIndex(index.reverse());const river=new THREE.Mesh(g,this.materials.river);river.name='MeanderingRiver';river.renderOrder=1;this.root.add(river);
   const m=new THREE.Matrix4(),e=new THREE.Euler(0,Math.PI/2,0),q=new THREE.Quaternion().setFromEuler(e);for(const z of [-2000,1450,3600,5200,8000,10300,12000]){const x=this.riverX(z);m.compose(new THREE.Vector3(x,8.4,z),q,new THREE.Vector3(2.1,1.7,3.1));this.batch.add('archbridge',m);this.slab(x+(this.roadX(z)-x)/2,z,Math.abs(this.roadX(z)-x)+80,16,1.0,LAYER.asphalt,{scale:.05});}
  }
 }
 buildSettlements(){
  const r=this.random,place=(name,x,z,scale,yaw)=>{const y=this.terrainHeight(x,z);if(y<.6||y>60)return false;this.batch.place(name,x,y-.2,z,yaw,scale);const s=scale*11;this.shade.add(x-s*.2,y+.4,z+s*.15,s*1.25,s*1.2,{box:1,yaw});return true;},homes=this.place.homes;
  if(this.place.city){
   for(let z=1250;z<10400;z+=86)for(const side of [-1,1])for(let k=0;k<(this.quality==='low'?6:10);k++){const river=this.riverX(z),x=river+side*(175+k*88)+(r()-.5)*14;if(Math.abs(x)<170&&z<2100||Math.abs(x-this.roadX(z))<34||r()<.16||Math.abs(z-1450)%2150<30)continue;const name=r()<.07?'a_glass':homes[Math.floor(r()*homes.length)];place(name,x,z+(r()-.5)*10,(name==='a_glass'?1.7:1.5)+r()*.7,side>0?-Math.PI/2:Math.PI/2);}
   for(let z=1300;z<10300;z+=62)for(const side of [-1,1])this.tree(this.place.trees[Math.floor(r()*4)],this.riverX(z)+side*(96+r()*22),z,16+r()*9);
  }
  for(const [i,z] of [-2600,-1300,1950,2950,3900,4900,6700,7700,8500,9900].entries()){if(this.place.city)break;const side=i%2?1:-1,cx=this.roadX(z)+side*(165+r()*90);
   for(let k=0;k<(this.quality==='low'?8:15);k++){const row=k%5,col=Math.floor(k/5),x=cx+(row-2)*46+(r()-.5)*14,zz=z+(col-1)*56+(r()-.5)*14;if(r()<.12)continue;if(place(homes[Math.floor(r()*homes.length)],x,zz,2.3+r()*.6,Math.floor(r()*4)*Math.PI/2+(r()-.5)*.2)&&r()<.8)this.tree(this.place.trees[Math.floor(r()*3)],x+19,zz+20,14+r()*12);}
   this.slab(cx,z,260,10,this.terrainHeight(cx,z)+1.0,LAYER.asphalt,{});for(const dz of [-27,27])this.slab(cx,z+dz,250,7,this.terrainHeight(cx,z+dz)+.95,LAYER.slab,{tint:[1.05,1,.9]});}
 }
 buildTrees(){
  const r=this.random,n=this.quality==='low'?1100:2700,names=this.place.trees,airport=(x,z)=>this.landmarks.slice(0,3).some(a=>Math.abs(x-a.x)<190&&Math.abs(z-a.z)<a.runwayLength/2+330);
  for(let i=0;i<n;i++){const wide=r()<.35,x=wide?-5200+r()*8600:-1500+r()*3200,z=-3300+r()*14200;if(airport(x,z)||Math.abs(x-this.roadX(z))<22||this.id!=='island'&&x>this.coastX(z)-170||(this.id==='valley'||this.id==='metro')&&Math.abs(x-this.riverX(z))<92||this.place.city&&Math.abs(x)<1500&&z>1200&&r()<.8)continue;const cluster=r()<.5?1:3;for(let k=0;k<cluster;k++){const X=x+(r()-.5)*46*(k?1:0),Z=z+(r()-.5)*46*(k?1:0);this.tree(names[Math.floor(r()*names.length)],X,Z,15+r()*15);}}
  for(let z=-2800;z<11000;z+=64)for(const side of [-1,1]){const x=this.roadX(z)+side*27;if(!airport(x,z)&&r()<.8)this.tree(names[Math.floor(r()*2)],x,z,13+r()*6);}
  // flowers and long grass that only show close to the runway
  for(let i=0;i<(this.quality==='low'?260:760);i++){const side=r()<.5?-1:1,x=side*(29+Math.pow(r(),1.6)*60),z=-160+r()*2100;this.plants.add(['grass','grass','yellow','daisy','cosmos'][Math.floor(r()*5)],x,0,z,1.1+r()*1.1,{flip:r()<.5,sway:.08});}
 }
 text(text,x,z,size){const c=document.createElement('canvas');c.width=c.height=256;const ctx=c.getContext('2d');ctx.fillStyle='#fffdf4';ctx.font='900 180px "Noto Sans TC",sans-serif';ctx.textAlign='center';ctx.fillText(text,128,196);const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;const mesh=new THREE.Mesh(new THREE.PlaneGeometry(size,size),new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-8}));mesh.rotation.set(-Math.PI/2,0,Math.PI);mesh.position.set(x,.34,z);this.root.add(mesh);}
 buildAirport(airport,primary=false){
  const {x,z:center,runwayLength:length}=airport,start=center-length/2,end=center+length/2,white=[1.02,1.01,.96],B=this.batch,put=(n,px,pz,s=1,yaw=0,box=null)=>{B.place(n,px,-.1,pz,yaw,s);if(box)this.shade.add(px-box[0]*.12,.25,pz+box[1]*.08,box[0],box[1],{box:1,yaw});};
  this.slab(x,center,62,length+40,.06,LAYER.slab,{scale:.09,tint:[1.0,.98,.92]});this.slab(x,center,48,length,.12,LAYER.asphalt,{scale:.075,tint:[.92,.95,1.04]});
  for(const [a,b,w,d] of [[x-70,center-290,20,length*.48],[x-110,start+140,130,150],[x-43,start+140,64,18]])this.slab(a,b,w,d,.10,LAYER.asphalt,{scale:.075,tint:[1.04,1.04,1.06]});this.slab(x-110,start+140,118,138,.14,LAYER.slab,{scale:.07,tint:[1.04,1.02,.98]});
  for(const e of [-1,1])this.slab(x+e*23,center,1.1,length-8,.20,LAYER.plain,{tint:white});for(let z=start+70;z<end-70;z+=72)this.slab(x,z,1.5,34,.20,LAYER.plain,{tint:white});
  for(const t of [start+22,end-35])for(let o=-18;o<=18;o+=6)this.slab(x+o,t,3.4,28,.20,LAYER.plain,{tint:white});for(const z of [start+290,end-290])for(const o of [-12,12])this.slab(x+o,z,5.4,28,.20,LAYER.plain,{tint:white});
  this.slab(x-70,center-290,1.0,length*.46,.18,LAYER.plain,{tint:[1,.80,.22]});this.text('36',x,start+84,17);this.text('18',x,end-92,17);
  put('hangar',x-158,start+118,1.25,Math.PI/2,[34,36]);put('hangar',x-158,start+158,1.25,Math.PI/2,[34,36]);put('ctower',x-96,start+262,1.5,0,[14,14]);put('cafe',x-140,start+226,2.2,Math.PI/2,[20,16]);
  for(const o of [-1,1])for(let z=start+60;z<=end;z+=60)B.place('planter',x+o*29.5,.05,z,o>0?-Math.PI/2:Math.PI/2,1.5);
  const lights=[];for(let z=start;z<=end;z+=60)for(const o of [-26,26])lights.push([x+o,.5,z]);if(primary)for(let z=-550;z<0;z+=36)lights.push([x,.5,z]);const lm=new THREE.InstancedMesh(new THREE.SphereGeometry(.42,8,6),new THREE.MeshBasicMaterial({color:'#ffe9a0',toneMapped:false}),lights.length),M=new THREE.Matrix4();lights.forEach((p,i)=>lm.setMatrixAt(i,M.makeTranslation(...p)));lm.computeBoundingSphere();lm.name='RunwayLights';this.root.add(lm);
  if(primary){for(let i=0;i<4;i++){const p=new THREE.Mesh(new THREE.SphereGeometry(.9,12,8),new THREE.MeshBasicMaterial({color:0xffffff,toneMapped:false}));p.position.set(-36-i*2.6,.9,210);this.root.add(p);this.papi.push(p);}put('windsock',36,190,1.35);for(const [n,px,pz,s] of [['balloon',150,620,2.0],['balloon',-330,1500,2.6]]){B.place(n,px,n==='balloon'?70+pz*.03:0,pz,.4,s);}for(let z=start+90;z<end;z+=300)for(const o of [-1,1])this.tree('hibiscus',x+o*44,z,5);}
 }
 buildLandmarks(){
  const harbor=this.landmarks[3],B=this.batch,r=this.random;for(let i=0;i<4;i++)B.place('pier',harbor.x+110+i*95,.4,harbor.z+80,0,3.4);for(let i=0;i<7;i++){const x=harbor.x-60-(i%4)*52,z=harbor.z-70+Math.floor(i/4)*60;B.place(['a_grocer','a_arcade','a_mint','a_timber'][i%4],x,Math.max(0,this.terrainHeight(x,z))-.2,z,Math.PI/2,2.4);this.shade.add(x-5,Math.max(0,this.terrainHeight(x,z))+.4,z+4,30,30,{box:1});}
  for(let i=0;i<8;i++)this.boats.add(i%3?'boat':'sail',harbor.x+150+(i%4)*95+(r()-.5)*20,-.6,harbor.z+40+Math.floor(i/4)*150,i%3?13:26,{flip:r()<.5});
  for(let z=-3000;z<11000;z+=620){const x=this.coastX(z)+380+r()*620;if(this.terrainHeight(x,z)<-3)this.boats.add(r()<.5?'boat':'sail',x,-.6,z,r()<.5?20:36,{flip:r()<.5});if(r()<.6)this.boats.add('stack',this.coastX(z)+240+r()*120,-2,z+200,34+r()*26,{flip:r()<.5});}
  const p=this.landmarks[4],base=this.terrainHeight(p.x,p.z);B.place('ctower',p.x,base,p.z,.3,this.place.city?5.7:2.2);p.y=base+(this.place.city?170:66);
 }
 buildActivityLandmarks(){
  const B=this.batch,r=this.random,home=(n,x,z,s,yaw=0)=>{B.place(n,x,this.terrainHeight(x,z)-.2,z,yaw,s);this.shade.add(x-s*2,this.terrainHeight(x,z)+.4,z+s*1.5,s*13,s*13,{box:1,yaw});};
  for(const t of this.tourTargets){const ground=Math.max(0,this.terrainHeight(t.x,t.z));let kind='',height=12;
   if(t.label.includes('燈塔')){kind='lighthouse';height=66;B.place('lighthouse',t.x,ground,t.z,0,2.6);this.disc(t.x,t.z,0,34,ground+.55,[.98,.90,.70]);this.shade.add(t.x-14,ground+.7,t.z+8,60,34,{});for(let i=0;i<14;i++){const a=i*2.4;this.tree(i%3?'hibiscus':'bush',t.x+Math.cos(a)*(40+r()*18),t.z+Math.sin(a)*(40+r()*18),6+r()*4);}home('a_cottage',t.x+58,t.z-30,2.4,.5);}
   else if(t.label.includes('港')){kind='harbor';height=22;for(let i=0;i<3;i++)B.place('pier',t.x+70+i*65,.4,t.z+70,0,3.2);for(let i=0;i<9;i++)home(['a_grocer','a_mint','a_arcade'][i%3],t.x-130+(i%3)*44,t.z-80+Math.floor(i/3)*50,2.2,Math.PI/2);for(let i=0;i<6;i++)this.boats.add(i%2?'boat':'sail',t.x+92+i*46,.2,t.z+30+(i%3)*50,i%2?14:26,{flip:r()<.5});}
   else if(t.label.includes('岩')){kind='basalt-islet';height=48;const m=new THREE.Matrix4();for(let i=0;i<54;i++){const a=i*2.399,d=12+Math.sqrt(i)*11,h=14+r()*34*(1-d/120);m.compose(new THREE.Vector3(t.x+Math.cos(a)*d,-1.5,t.z+Math.sin(a)*d),new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),a),new THREE.Vector3(9,h,9));const k=.72+r()*.3;B.add('column',m,[k,k*.96,k*.92]);}for(let i=0;i<8;i++)this.plants.add('bush',t.x+(r()-.5)*70,34,t.z+(r()-.5)*70,9,{});}
   else if(t.label.includes('農')){kind='farm-village';height=16;for(let i=0;i<9;i++)home(i%2?'a_farm':'a_cottage',t.x+(i%3-1)*52,t.z+(Math.floor(i/3)-1)*54,2.6,Math.floor(r()*4)*Math.PI/2);for(let i=0;i<16;i++)this.tree(i%3?'camphor':'banana',t.x+(r()-.5)*210,t.z+(r()-.5)*210,14+r()*9);}
   else if(t.label.includes('觀景')){kind='observatory';height=this.place.city?210:70;B.place('ctower',t.x,ground,t.z,.4,this.place.city?7:2.5);this.disc(t.x,t.z,0,this.place.city?46:26,ground+.55,[1,.95,.84]);this.shade.add(t.x-16,ground+.7,t.z+10,70,46,{});}
   else{kind='river-park';height=22;const m=new THREE.Matrix4(),q=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),Math.PI/2);if(this.id==='metro'||this.id==='valley'){m.compose(new THREE.Vector3(this.riverX(t.z),8.4,t.z),q,new THREE.Vector3(2.4,2.1,3.3));B.add('archbridge',m);}for(let i=0;i<22;i++)this.tree(this.place.trees[i%4],t.x-120+i*12+(r()-.5)*20,t.z+38+(r()-.5)*50,13+r()*10);B.place('balloon',t.x+90,52,t.z-60,.3,2.6);}
   this.activityLandmarks.push({id:t.id,label:t.label,kind,x:t.x,y:ground,z:t.z,height});
  }
  // each letter box stands in the middle of a big painted target
  for(const t of getFlightTargets('mail',this.id)){const ground=Math.max(0,this.terrainHeight(t.x,t.z));for(const [a,b,c] of [[34,46,[1,.98,.93]],[22,34,[.93,.30,.22]],[10,22,[1,.98,.93]],[0,10,[.93,.30,.22]]])this.disc(t.x,t.z,a,b,ground+.6,c);B.place('mailbox',t.x,ground,t.z,Math.PI,2.1);this.shade.add(t.x-6,ground+.75,t.z+4,26,18,{});this.activityLandmarks.push({id:t.id,label:t.label,kind:'mailbox',x:t.x,y:ground,z:t.z,height:31});}
 }
 buildClouds(){const r=this.random,n=this.quality==='low'?16:34;for(let i=0;i<n;i++){const a=r()*Math.PI*2,d=1500+r()*6500,x=Math.sin(a)*d*.9,z=3200+Math.cos(a)*d*1.1,near=Math.abs(x)<900;this.sky.add('abcdef'[Math.floor(r()*6)],x,(near?760:430)+r()*900,z,130+r()*260,{flip:r()<.5,sink:0});}}
 finishBatches(){const add=mesh=>{if(mesh)this.root.add(mesh);return mesh;},m=this.materials;for(const mesh of [add(this.strips.build(m.strip)),add(this.shade.build(m.shade)),add(this.batch.build(m.kit)),add(this.plants.build(m.plants)),add(this.boats.build(m.boats)),add(this.sky.build(m.clouds))])if(mesh)mesh.frustumCulled=false;this.strips=this.batch=this.shade=this.plants=this.boats=this.sky=null;}
 update(time,camera){if(!this.materials)return;this.mood.uTime.value=time;const y=camera.position.y;this.backdrop.position.set(camera.position.x,y*(1-1/20),camera.position.z);}
 dispose(){this.gone=true;const geometries=new Set(),materials=new Set(Object.values(this.materials||{}));this.root.traverse(o=>{if(o.geometry)geometries.add(o.geometry);if(o.material)materials.add(o.material);});geometries.forEach(g=>g.dispose());materials.forEach(m=>{m.map?.dispose();m.dispose();});this.root.clear();}
 getDebugState(){let meshes=0,instances=0,triangles=0;this.root.traverse(o=>{if(!o.isMesh)return;meshes++;const g=o.geometry,n=o.isInstancedMesh?o.count:g.isInstancedBufferGeometry?g.instanceCount:1;if(n>1)instances+=n;triangles+=(g.index?g.index.count:g.attributes.position.count)/3*n;});return {map:this.id,extent:this.extent,landmarks:this.landmarks,activityLandmarks:this.activityLandmarks,meshObjects:meshes,instances,geometryTriangles:triangles,terrainVertices:this.terrain?.geometry.attributes.position.count??0};}
}
