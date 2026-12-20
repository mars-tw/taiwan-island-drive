import * as THREE from 'three';

// One small dynamic display attached to the GLB dashboard, independent of the HUD.
export function mountPanel(cab){
  const canvas=document.createElement('canvas');
  canvas.width=1024;canvas.height=192;
  const c=canvas.getContext('2d');
  const texture=new THREE.CanvasTexture(canvas);
  texture.colorSpace=THREE.SRGBColorSpace;
  texture.minFilter=THREE.LinearFilter;
  texture.generateMipmaps=false;
  const screen=new THREE.Mesh(new THREE.PlaneGeometry(1.034,.194),
    new THREE.MeshBasicMaterial({map:texture,toneMapped:false}));
  screen.name='CabinFlightInstruments';
  screen.position.set(0,.948,.527);
  screen.rotation.y=Math.PI;
  cab.add(screen);
  const tau=Math.PI*2;
  const circle=(x,y,r,color)=>{
    c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=color;c.fill();
  };
  function dial(x,name,value,max,color){
    c.save();c.translate(x,96);
    circle(0,0,91,'#06121f');circle(0,0,85,'#889aa0');circle(0,0,79,'#102436');
    c.strokeStyle=color;c.lineWidth=6;c.beginPath();c.arc(0,0,67,.76*Math.PI,2.24*Math.PI);c.stroke();
    for(let k=0;k<=20;k++){
      c.save();c.rotate(Math.PI*(.76+1.48*k/20));c.fillStyle='#edf8fb';
      c.fillRect(k%5?57:50,-2,k%5?6:14,4);c.restore();
    }
    c.save();c.rotate(Math.PI*(.76+1.48*THREE.MathUtils.clamp(value/max,0,1)));
    c.fillStyle='#ff7950';c.beginPath();c.moveTo(-7,-6);c.lineTo(64,0);c.lineTo(-7,6);c.fill();c.restore();
    circle(0,0,8,'white');c.textAlign='center';c.fillStyle='#fcffed';c.font='bold 29px sans-serif';
    c.fillText(Math.round(value)+'',0,39);c.font='bold 19px sans-serif';c.fillStyle=color;c.fillText(name,0,62);c.restore();
  }
  let last=-1;
  return (s,time)=>{
    if(time-last<.08&&last>=0)return;
    last=time;
    c.fillStyle='#152532';c.fillRect(0,0,1024,192);
    dial(103,'KT',s.airspeed*1.943844,145,'#6cface');
    dial(306,'FT',Math.max(0,s.position.y)*3.28084,5200,'#8edaff');
    c.save();c.translate(512,96);
    circle(0,0,91,'#a9bec8');circle(0,0,83,'#122738');
    c.save();c.beginPath();c.arc(0,0,76,0,tau);c.clip();
    c.rotate(-s.bank);c.translate(0,s.pitch*130);
    c.fillStyle='#428dd1';c.fillRect(-120,-200,240,200);
    c.fillStyle='#99572c';c.fillRect(-120,0,240,200);
    c.fillStyle='white';c.fillRect(-110,-2,220,4);
    for(let i=-2;i<=2;i++)if(i)c.fillRect(-15,20*i,30,3);
    c.restore();c.fillStyle='#ffe24b';c.fillRect(-54,-4,108,8);c.fillRect(-3,-17,6,25);c.restore();
    dial(718,'HDG',(360+s.heading*180/Math.PI)%360,360,'#ffda81');
    dial(921,'RPM',s.rpm,3200,'#72efcd');
    texture.needsUpdate=true;
  };
}
