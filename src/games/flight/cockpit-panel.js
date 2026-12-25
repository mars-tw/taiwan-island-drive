import * as THREE from 'three';

// Live instruments drawn into the blank display of the painted cabin, independent of the HUD.
export function mountPanel(cab){
  const canvas=document.createElement('canvas');
  canvas.width=1024;canvas.height=341;
  const c=canvas.getContext('2d');
  const texture=new THREE.CanvasTexture(canvas);
  texture.colorSpace=THREE.SRGBColorSpace;
  texture.minFilter=THREE.LinearFilter;
  texture.generateMipmaps=false;
  cab.addScreen(texture).name='CabinFlightInstruments';
  const tau=Math.PI*2;
  const circle=(x,y,r,color)=>{
    c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=color;c.fill();
  };
  function dial(x,name,value,max,color){
    c.save();c.translate(x,170);
    circle(0,0,97,'#0e1c3c');circle(0,0,92,'#ffd43a');circle(0,0,80,'#fffaf0');
    c.strokeStyle=color;c.lineWidth=12;c.lineCap='round';c.beginPath();c.arc(0,0,68,.76*Math.PI,2.24*Math.PI);c.stroke();
    for(let k=0;k<=10;k++){c.save();c.rotate(Math.PI*(.76+1.48*k/10));c.fillStyle='#22386a';c.fillRect(48,-2.5,10,5);c.restore();}
    c.save();c.rotate(Math.PI*(.76+1.48*THREE.MathUtils.clamp(value/max,0,1)));
    c.fillStyle='#e8402c';c.beginPath();c.moveTo(-8,-7);c.lineTo(60,0);c.lineTo(-8,7);c.fill();c.restore();
    circle(0,0,10,'#22386a');c.textAlign='center';c.fillStyle='#22386a';c.font='900 34px "Noto Sans TC",sans-serif';
    c.fillText(Math.round(value)+'',0,48);c.font='900 26px "Noto Sans TC",sans-serif';c.fillStyle='#fffaf0';c.fillText(name,0,132);c.restore();
  }
  let last=-1;
  return (s,time)=>{
    if(time-last<.08&&last>=0)return;
    last=time;
    c.fillStyle='#14244a';c.fillRect(0,0,1024,341);
    dial(103,'KT',s.airspeed*1.943844,145,'#6cface');
    dial(306,'FT',Math.max(0,s.position.y)*3.28084,5200,'#8edaff');
    c.save();c.translate(512,170);
    circle(0,0,97,'#0e1c3c');circle(0,0,92,'#ffd43a');circle(0,0,82,'#22386a');
    c.save();c.beginPath();c.arc(0,0,76,0,tau);c.clip();
    c.rotate(-s.bank);c.translate(0,s.pitch*130);
    c.fillStyle='#58b7f2';c.fillRect(-120,-200,240,200);
    c.fillStyle='#7cb84a';c.fillRect(-120,0,240,200);
    c.fillStyle='white';c.fillRect(-110,-2,220,4);
    for(let i=-2;i<=2;i++)if(i)c.fillRect(-15,20*i,30,3);
    c.restore();c.fillStyle='#ffe24b';c.fillRect(-54,-4,108,8);c.fillRect(-3,-17,6,25);c.restore();
    dial(718,'HDG',(360+s.heading*180/Math.PI)%360,360,'#ffda81');
    dial(921,'RPM',s.rpm,3200,'#72efcd');
    texture.needsUpdate=true;
  };
}
