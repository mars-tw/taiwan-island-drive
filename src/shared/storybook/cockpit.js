// Driver's seat view: a painted cabin picture fixed to the camera, with live screens and handles in front of it.
import * as THREE from 'three';
import {kitMaterial} from './paint.js';

const IMAGE={width:1536,height:1024};
export class Cockpit{
  /** screen: [left, top, right, bottom] of the blank display, in picture pixels. eye: picture height where the horizon should sit. */
  constructor({library,mood,picture,screen,eye=.44,distance=.5}){
    this.group=new THREE.Group();this.group.name='PaintedCabin';this.screen=screen;this.eye=eye;this.distance=distance;this.items=[];
    const uniforms={uMap:{value:null}};this.material=new THREE.ShaderMaterial({uniforms,transparent:true,depthWrite:false,depthTest:false,toneMapped:false,vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'uniform sampler2D uMap;varying vec2 vUv;void main(){vec4 t=texture2D(uMap,vec2(vUv.x,1.-vUv.y));if(t.a<.01)discard;gl_FragColor=vec4(t.rgb,t.a);\n#include <colorspace_fragment>\n}'});
    this.picture=new THREE.Mesh(new THREE.PlaneGeometry(1,1),this.material);this.picture.renderOrder=900;this.picture.frustumCulled=false;this.group.add(this.picture);
    this.kit=kitMaterial(mood);this.kit.transparent=true;this.kit.alphaToCoverage=false;this.ready=Promise.all([library.bind(picture,uniforms.uMap,{mips:false}),library.bind('kit',this.kit.uniforms.uMap,{})]);
  }
  addScreen(texture){const mesh=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:texture,transparent:true,depthTest:false,depthWrite:false,toneMapped:false}));mesh.renderOrder=901;const [l,t,r,b]=this.screen;this.group.add(mesh);this.items.push({object:mesh,x:(l+r)/2,y:(t+b)/2,width:r-l,height:b-t});return mesh;}
  /** A small kit model standing on the desk at a picture position. */
  addHandle(geometry,x,y,size){const pivot=new THREE.Group(),mesh=new THREE.Mesh(geometry,this.kit);mesh.renderOrder=902;mesh.frustumCulled=false;pivot.add(mesh);this.group.add(pivot);this.items.push({object:pivot,x,y,size});return pivot;}
  /** Fills the view at any shape and returns the camera tilt that puts the horizon in the windscreen. */
  fit(camera){
    const d=this.distance,vh=2*d*Math.tan(THREE.MathUtils.degToRad(camera.fov/2)),vw=vh*camera.aspect,ratio=IMAGE.width/IMAGE.height,w=Math.max(vw,vh*ratio),h=w/ratio,shown=vh/h,top=Math.min(1-shown,Math.max(0,(1-shown)*.86)),k=w/IMAGE.width;
    this.picture.scale.set(w,h,1);const oy=h/2-(top+shown/2)*h;this.picture.position.set(0,-oy,-d);
    for(const item of this.items){item.object.position.set((item.x-IMAGE.width/2)*k,-(item.y/IMAGE.height-.5)*h-oy,-d+(item.size?.06:.001));if(item.size)item.object.scale.setScalar(item.size*k*(d-.06)/d);else item.object.scale.set(item.width*k,item.height*k,1);}
    return Math.atan((.5-(this.eye-top)/shown)*2*Math.tan(THREE.MathUtils.degToRad(camera.fov/2)));
  }
  dispose(){this.group.traverse(o=>{if(o.isMesh&&o.geometry.type==='PlaneGeometry')o.geometry.dispose();});this.material.dispose();this.kit.dispose();}
}
