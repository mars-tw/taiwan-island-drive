// Blender models for the storybook scenes: the prop kit and the characters the child picked in the menu.
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {assetUrl} from '../paths.js';

let kitPromise=null;
/** Kit geometry by name. Shared by every map, loaded once. */
export function loadKit(){
  kitPromise??=new GLTFLoader().loadAsync(assetUrl('models/kit.glb')).then(gltf=>{const kit={};gltf.scene.traverse(node=>{if(node.isMesh)kit[node.name]=node.geometry;});return kit;});
  kitPromise.catch(()=>{kitPromise=null;});return kitPromise;
}
const toLinear=v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4;
// Mean body colour of each painted car sheet (sRGB). New paint is applied relative to it, so brush strokes stay.
const PAINT_REFERENCE={coupe:[2,169,207],rally:[2,169,161],suv:[5,163,150],van:[11,155,157]};

export function characterMaterial(mood,{reference=null,gloss=.2}={}){
  const r=(reference??[255,255,255]).map(v=>toLinear(v/255));
  return new THREE.ShaderMaterial({toneMapped:false,uniforms:{...mood,uMap:{value:null},uPaint:{value:new THREE.Color(...r)},uReference:{value:new THREE.Color(...r)},uPainted:{value:reference?1:0},uGloss:{value:gloss},uRim:{value:new THREE.Color('#dff4ff')},uOpacity:{value:1}},
    vertexShader:`attribute vec3 color;varying vec2 vUv;varying float vAo;varying vec3 vN;varying vec3 vW;
      void main(){vUv=uv;vAo=color.r;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader:`uniform sampler2D uMap;uniform vec3 uSun,uShade,uDir,uPaint,uReference,uRim;uniform float uPainted,uGloss,uNight;varying vec2 vUv;varying float vAo;varying vec3 vN;varying vec3 vW;
      void main(){vec4 t=texture2D(uMap,vUv,-.9);vec3 c=t.rgb;if(uPainted>.5){const vec3 q=vec3(.25,.5,.25);float l=dot(c,q)/max(dot(uReference,q),.01);c=mix(c,uPaint*min(l,1.9)+max(l-1.35,0.)*.25,t.a);}
        vec3 n=normalize(vN),v=normalize(cameraPosition-vW);float s=smoothstep(-.08,.30,dot(n,uDir));vec3 light=mix(uShade,uSun,s);light=mix(vec3(dot(light,vec3(.333))),light,.38)*1.06;
        float up=clamp(n.y*.5+.5,0.,1.);vec3 h=normalize(uDir+v);float g=smoothstep(.972,.992,dot(n,h))*uGloss*s;float rim=pow(1.-clamp(dot(n,v),0.,1.),4.)*(.10+.16*up);
        c=c*light*mix(.62,1.,vAo);c+=uRim*rim*vAo*(1.-uNight*.55)+g;gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`});
}
/** Navy ink line around the silhouette, the same line the menu drawings have. */
export function inkMaterial(width=1.7){
  return new THREE.ShaderMaterial({side:THREE.BackSide,toneMapped:false,uniforms:{uWidth:{value:width},uInk:{value:new THREE.Color('#14264a')},uView:{value:844}},
    vertexShader:`uniform float uWidth,uView;void main(){vec4 v=modelViewMatrix*vec4(position,1.);vec3 n=normalize(normalMatrix*normal);float px=2.*-v.z/(projectionMatrix[1][1]*uView);v.xyz+=n*px*uWidth;gl_Position=projectionMatrix*v;}`,
    fragmentShader:`uniform vec3 uInk;void main(){gl_FragColor=vec4(uInk,1.);
      #include <colorspace_fragment>
    }`});
}
/** A finished character: painted body, ink line and moving parts, ready to add to a scene. */
export async function loadCharacter(library,mood,name,{texture=name,ink=1.7,gloss}={}){
  const gltf=await new GLTFLoader().loadAsync(assetUrl(`models/${name}.glb`)),root=gltf.scene,material=characterMaterial(mood,{reference:PAINT_REFERENCE[name],gloss}),outline=inkMaterial(ink),meshes=[],parts={};
  root.updateMatrixWorld(true);root.traverse(node=>{if(node.isMesh)meshes.push(node);if(node.name)parts[node.name]=node;});
  for(const mesh of meshes){mesh.material.dispose();mesh.material=material;mesh.frustumCulled=false;const line=new THREE.Mesh(mesh.geometry,outline);line.name='StorybookInk';line.frustumCulled=false;line.renderOrder=-1;mesh.add(line);}
  await library.bind(texture,material.uniforms.uMap,{});
  return {root,material,outline,parts,geometries:meshes.map(m=>m.geometry),setPaint(hex){if(hex)material.uniforms.uPaint.value.set(hex);else material.uniforms.uPaint.value.copy(material.uniforms.uReference.value);},setView(height){outline.uniforms.uView.value=height;},
    dispose(){this.geometries.forEach(g=>g.dispose());material.dispose();outline.dispose();}};
}
