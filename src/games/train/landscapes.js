// The three railway journeys, painted: east coast, Taipei city and the Alishan forest.
// Screen left is +x (platforms, land); screen right is -x (sea, valley).
import {Matrix4,Quaternion,Vector3} from 'three';
import {LAYER,smooth} from '../../shared/storybook/corridor.js';
import {row} from '../../shared/storybook/paint.js';

export const PLATFORM={from:-52,to:22,edge:2.0,back:6.9,top:.95};
const matrix=(x,y,z,yaw,sx,sy,sz)=>new Matrix4().compose(new Vector3(x,y,z),new Quaternion().setFromAxisAngle(new Vector3(0,1,0),yaw),new Vector3(sx,sy,sz));
const wave=(a,b)=>Math.sin(a)*.6+Math.sin(b)*.4;
const STEEL=[.50,.57,.70];

/** Sleepers, ballast and rails: the same well-kept line in every place. */
function railway(c,{mast=true,near=()=>false}={}){
  const {strips,at,s0,s1,batch,low}=c;
  strips.sweep(at,s0,s1,low?6:4,[[-3.1,-.95,.62],[-1.7,-.05,.96],[-.5,-.02,1.04],[.5,-.02,1.04],[1.7,-.05,.96],[3.1,-.95,.62]],LAYER.ballast,{scale:.36,tint:[1.16,1.12,1.06]});
  for(const x of [-.5335,.5335])strips.sweep(at,s0,s1,low?6:4,[[x-.085,.075,.5],[x-.034,.10,.55],[x-.040,.19,.8],[x-.026,.195,1.32],[x+.026,.195,1.32],[x+.040,.19,.8],[x+.034,.10,.55],[x+.085,.075,.5]],LAYER.plain,{tint:STEEL});
  for(let s=Math.ceil(s0/.72)*.72;s<s1;s+=.72){const o=at(s),v=.86+.2*Math.abs(Math.sin(s*12.9));batch.place('sleeper',o.x,o.y+.015,s,o.h,1,[v,v*.97,v*.93]);}
  if(mast)for(let s=Math.ceil(s0/35)*35;s<s1;s+=35)if(s>=0&&!near(s,-2))c.put('mast',3.45,s,{y:at(s).y-.5,yaw:Math.PI});
  if(mast)strips.sweep(at,Math.max(0,s0),s1,8,[[-.03,5.93],[0,5.98],[.03,5.93],[0,5.925],[-.03,5.93]],LAYER.plain,{tint:[.24,.28,.36]});
}
/** Station: brick platform, tiled canopy, benches, flowers, fence. */
function station(c,stop,{house='timber',flower='planter',fence=true}={}){
  const {strips,at,s0,s1,shade}=c,a=stop+PLATFORM.from,b=stop+PLATFORM.to,{edge,back,top}=PLATFORM,p=Math.max(a,s0),q=Math.min(b,s1);
  if(q>p){
    strips.sweep(at,p,q,4,[[edge,-.9,.45],[edge,top-.16,.8]],LAYER.slab,{scale:.5,tint:[.86,.88,.92]});strips.sweep(at,p,q,4,[[edge-.09,top-.16,.7],[edge-.09,top,1.08],[edge+.42,top,1.08]],LAYER.slab,{scale:.5,tint:[1.18,1.16,1.12]});
    strips.sweep(at,p,q,4,[[edge+.42,top+.004],[edge+.82,top+.004]],LAYER.slab,{scale:1.2,tint:[1.5,1.16,.24]});strips.sweep(at,p,q,4,[[edge+.82,top],[back,top]],LAYER.brick,{scale:.34,tint:[1.12,.98,.9]});strips.sweep(at,p,q,4,[[back,top,.9],[back,-1.1,.5]],LAYER.slab,{scale:.5,tint:[.86,.88,.92]});
  }
  // sloping ends
  for(const [u,v,up] of [[a-6,a,true],[b,b+6,false]])if(u>=s0&&u<s1){const f=t=>{const y=top-(up?1-t:t)*1.75;return [[edge,-1.1,.5],[edge,y,.85],[back,y,1],[back,-1.1,.5]];};strips.sweep(at,u,v,2,f,LAYER.slab,{scale:.4,tint:[1.02,1.0,.96]});}
  const inside=s=>s>=s0&&s<s1,y=at(stop).y+top;
  for(let i=0;i<7;i++){const s=stop-31+i*6.6;if(inside(s))c.put('canopy',4.75,s,{y});}
  if(inside(stop-11))shade.add(at(stop-11).x+4.2,y+.02,stop-11,4.6,47,{yaw:at(stop-11).h,box:1});
  for(const s of [-27,-14,-1])if(inside(stop+s))c.put('bench',6.0,stop+s,{y,yaw:Math.PI});
  for(const [n,x,s,yaw] of [['vending',6.35,-20,-Math.PI/2],['ticketwindow',6.3,-7.4,-Math.PI/2],['postbox',6.4,5.4,-Math.PI/2],[flower,5.9,10.5,Math.PI],[flower,5.9,13,Math.PI],[flower,5.9,-36,Math.PI],[flower,5.9,-40,Math.PI],['poster',6.45,16,-Math.PI/2],['endboard',4.4,20.5,Math.PI]])if(inside(stop+s))c.put(n,x,stop+s,{y,yaw});
  if(inside(stop-17.6))c.put('clock',4.75,stop-17.6,{y:y+2.15,yaw:Math.PI});
  if(fence)for(let s=a;s<b-3;s+=4)if(inside(s))c.put('fence',back-.12,s,{y});
  if(inside(stop-14)&&house)c.put(house,14.6,stop-14,{yaw:-Math.PI/2,scale:1.12,shade:[11,12]});
}
const tint=(r,v=.16)=>{const k=1-v/2+r*v;return [k,k*(1+.05*(r-.5)),k*(1-.06*(r-.5))];};
function verge(c,x0,x1,n,names,h=[.5,.9]){const {random:r,s0,s1,density}=c;for(let i=0;i<n*density;i++){const x=x0+(x1-x0)*r(),s=s0+(s1-s0)*r(),name=names[Math.floor(r()*names.length)];c.plant('plants',name,x,s,h[0]+(h[1]-h[0])*r(),{shade:0,sway:.05,tint:tint(r(),.24)});}}

export function railScene(theme,{at,stops}){
  const near=(s,d=0)=>stops.some(p=>s>p+PLATFORM.from-8-d&&s<p+PLATFORM.to+8+d),base=s=>at(s).y-.92;
  const bed=(x,y,s)=>{const k=smooth(2.6,4.2,Math.abs(x));return (base(s)-.1)*(1-k)+y*k;};
  if(theme==='city')return city({at,stops,near,base,bed});if(theme==='forest')return forest({at,stops,near,base,bed});return coast({at,stops,near,base,bed});
}

/* ------------------------------------------------------------ east coast */
function coast({at,stops,near,base,bed}){
  const SEA=-6.4,shore=s=>39+3*Math.sin(s/41)+2*Math.sin(s/17);
  const land=(x,s)=>{
    const b=base(s);let y,w=[1,0,0,0],t=1;
    if(x<0){const d=-x,line=shore(s);y=b+(SEA-.15-b)*smooth(10,line,d)-Math.max(0,d-line)*.16+(d>7&&d<28?wave(s/9,x/5+s/23)*.35:0);const sand=smooth(line-13,line-6,d);w=[1-sand,0,0,sand];t=.94+.10*wave(s/21,x/9);}
    else{const hill=smooth(66,210,x);y=b-.12*smooth(4,9,x)+hill*(34+10*wave(s/70,s/33+x/60))+(x>66?wave(s/19,x/17)*1.2:0);const dirt=.0;w=[1-dirt,0,dirt,0];t=.92+.13*wave(s/27,x/14)-hill*.10;}
    return {y:bed(x,y,s),w,t:[t*1.03,t,t*.92]};
  };
  const BLOCK=46,fields=[[10.6,34],[37.2,63]];
  const chunk=c=>{
    railway(c,{near});const {s0,s1,at,strips,random:r,density,shade}=c;
    for(const stop of stops)station(c,stop,{house:'timber'});
    // rice paddies in different weeks of growth, with a farmhouse every few plots
    for(let k=Math.floor(s0/BLOCK)-1;k*BLOCK<s1;k++)for(const [j,[x0,x1]] of fields.entries()){
      const a=k*BLOCK+2,b=k*BLOCK+BLOCK-1.4,kind=Math.abs(k*7+j*5+3)%6,station_=near((a+b)/2,14)&&j===0,p=Math.max(a,s0),q=Math.min(b,s1);
      if(station_||kind===4&&j===0){ // homestead
        const s=(a+b)/2;if(s>=s0&&s<s1&&!station_){c.put(k%2?'farm':'cottage',22,s,{yaw:-Math.PI/2-.2,scale:1.15,shade:[12,13]});c.plant('plants','banana',14.5,s+10,5.4,{sway:.12});c.plant('plants','camphor',30,s-8,10,{sway:.10});c.plant('plants','coconut',15,s-12,9,{sway:.2});c.plant('plants','hibiscus',15.5,s+4,2,{});for(let i=0;i<5;i++)c.plant('plants','cabbage',14+i*1.1,s-4.5,.55,{shade:0});}
        continue;}
      if(q<=p)continue;const layer=kind%3===0?LAYER.gold:kind%3===1?LAYER.paddy:kind===5?LAYER.veg:LAYER.paddy;
      strips.sweep(at,p,q,12,[[x0,-1.0],[x1,-1.0]],layer,{scale:layer===LAYER.gold?.16:.19,tint:layer===LAYER.gold?[1.0,1.06,.80]:[.90,1.12,.84]});
      const crop=layer===LAYER.gold?['goldrice']:layer===LAYER.veg?['cabbage']:['rice1','rice2'],step=c.low?2.2:1.05;
      if(j===0)for(let s=p;s<q;s+=step)for(const x of [x0+.2,x0+1.2])c.plant('plants',crop[Math.floor(r()*crop.length)],x+r()*.3,s+r()*.5,(layer===LAYER.veg?.55:.95)*(.85+r()*.3),{shade:0,sway:.05,y:at(s).y-1.0});
    }
    if(s1>0)for(let i=0;i<3*density;i++){const s=s0+r()*(s1-s0);if(!near(s,6))c.plant('plants',r()<.5?'bush':'camphor',35.6,s,3+r()*5,{sway:.08});}
    // wooded foothills
    for(let i=0;i<74*density;i++){const x=68+Math.pow(r(),1.3)*150,s=s0+r()*(s1-s0),n=r();c.plant('plants',n<.55?'camphor':n<.72?'bush':n<.84?'banyan':n<.93?'coconut':'flame',x,s,n<.72&&n>=.55?4+r()*3:8+r()*6,{sway:.06,tint:tint(r(),.3),shade:x<110?.62:0});}
    // the sea side: fence, flowers, shrubs and palms going down to the beach
    for(let s=Math.ceil(s0/4)*4;s<s1;s+=4)c.put('fence',-6.6,s,{y:at(s).y-1.0});
    verge(c,-6.2,-3.6,46,['grass','grass','daisy','yellow','cosmos']);verge(c,3.7,9.6,60,['grass','grass','yellow','daisy','reeds']);verge(c,-13,-7,46,['grass','cosmos','daisy','yellow','grass']);
    for(let i=0;i<22*density;i++){const x=-8.4-r()*20,n=r();c.plant('plants',n<.35?'hibiscus':n<.7?'bush':'silvergrass',x,s0+r()*(s1-s0),1.2+r()*1.5,{sway:.05,tint:tint(r())});}
    for(let i=0;i<4*density;i++)c.plant('plants','coconut',-19-r()*12,s0+r()*(s1-s0),7+r()*4,{sway:.28});
    for(let i=0;i<8*density;i++)c.plant('plants',r()<.5?'rock':'pebbles',-shore(s0)+7-r()*9,s0+r()*(s1-s0),.6+r()*1.2,{shade:.5});
    // islands and boats
    const m=(s0+s1)/2,k=Math.round(s0/120);
    if(k%2===0)c.cards.bd_coast.add('stack',at(m).x-78-r()*40,SEA-.5,m,12+r()*7,{flip:r()<.5});
    if(k%3===1)c.cards.bd_coast.add('boat',at(m).x-120-r()*60,SEA-.3,m+20,9);if(k%3===2)c.cards.bd_coast.add('sail',at(m).x-150-r()*90,SEA-.3,m,17);
    if(k%5===0)c.cards.plants&&c.plant('plants','banyan',-14,m+15,9.5,{sway:.05});
  };
  return {seed:11,ground:[LAYER.grass,LAYER.paddy,LAYER.moss,LAYER.sand],scales:[.17,.2,.2,.12],xs:[-78,-62,-52,-46,-41,-36,-30,-24,-18,-13,-9,-6.5,-4.4,-3,0,3,4.4,7,10,22,36,50,64,76,92,112,138,170,210,260],
    land,chunk,cards:['plants','bd_coast'],water:{side:-1,shore,level:SEA,deep:'#1489cf',shallow:'#46d3dc',sky:'#c4ebfb',scale:.05},
    mood:{sun:'#fff3d6',sunPower:1.07,shade:'#a9bfe6',dir:[-.35,.82,-.42],fog:'#cfeaf6',fogRange:[190,760],fogMax:.80},
    sky:{name:'sky_day',turn:.32,low:'#cfeaf8'},
    backdrop:{atlas:'bd_coast',follow:.9,strips:[{rect:'range',from:1.75,to:-.12,radius:1500,height:330,y:-20,haze:.16,mist:.16},{rect:'cape',from:-1.65,to:-.92,radius:1450,height:150,y:-16,haze:.34,flip:true},{rect:'isle',from:-.42,to:-.62,radius:1400,height:92,y:-14,haze:.26},{rect:'cliffs',from:2.05,to:.30,radius:1150,height:330,y:-26,haze:.03,mist:.20},{rect:'lighthouse',from:-.12,to:-.30,radius:1050,height:92,y:-13,haze:.04,mist:.08}]}};
}

/* ---------------------------------------------------------------- Taipei */
const HOMES=['mint','grocer','arcade','walkup','cafe'],BLOCKS=['flatcream','flatbrick','flatmint','flatpink','flatyellow','office'];
function city({at,stops,near,base,bed}){
  const RIVER=[548,632],river=s=>smooth(RIVER[0]-12,RIVER[0]+4,s)*(1-smooth(RIVER[1]-4,RIVER[1]+12,s));
  const land=(x,s)=>{const b=base(s),k=river(s),green=smooth(.05,.6,k)+(x>7.2&&x<13?1:0)+(Math.abs(x)<7.2?1:0)+smooth(90,130,Math.abs(x));let y=b+(x<-7&&x>-24?.02:0)-k*8.5;const g=Math.min(1,green),t=.95+.07*wave(s/23,x/15);return {y:k>.02?y:bed(x,y,s),w:[g,1-g,0,0],t:[t,t,t*.98]};};
  const chunk=c=>{
    railway(c,{near});const {s0,s1,at,strips,random:r,density,shade}=c,dry=s=>river(s)<.01;
    for(const stop of stops)station(c,stop,{house:null});
    // the street that runs along the line
    const runs=[];if(s1<=RIVER[0]-14||s0>=RIVER[1]+14)runs.push([s0,s1]);else{if(s0<RIVER[0]-14)runs.push([s0,RIVER[0]-14]);if(s1>RIVER[1]+14)runs.push([RIVER[1]+14,s1]);}
    for(const [a,b] of runs){
      strips.sweep(at,a,b,8,[[-17.4,-.86],[-9.6,-.86]],LAYER.asphalt,{scale:.14,tint:[.98,1,1.06]});for(const x of [-17.0,-10.0])strips.sweep(at,a,b,8,[[x-.09,-.845],[x+.09,-.845]],LAYER.plain,{tint:[.97,.96,.92]});for(let s=Math.ceil(a/9)*9;s+4<b;s+=9)strips.sweep(at,s,s+4,4,[[-13.6,-.845],[-13.4,-.845]],LAYER.plain,{tint:[1,.80,.22]});
      for(const [x0,x1] of [[-21.4,-17.5],[-9.5,-7.4]])strips.sweep(at,a,b,8,[[x0,-.9,.7],[x0,-.70,1.05],[x1,-.70,1.05],[x1,-.9,.7]],LAYER.slab,{scale:.36,tint:[1.08,1.06,1.04]});
      strips.sweep(at,a,b,8,[[13.2,-.86],[19.4,-.86]],LAYER.brick,{scale:.22,tint:[1.05,.98,.95]});
    }
    // two rows of buildings each side, homes in front of taller blocks
    for(let s=Math.ceil(s0/15.5)*15.5;s<s1;s+=15.5){const i=Math.round(s/15.5);if(!dry(s+9)||!dry(s-9))continue;
      const a=BLOCKS[Math.abs(i*3+1)%6],b=BLOCKS[Math.abs(i*5+2)%6],home=HOMES[Math.abs(i)%5];
      if(i%3===0){c.put(home,-28,s,{yaw:Math.PI/2,scale:1.1,shade:[11,12]});c.put(a,-48,s,{yaw:Math.PI/2,scale:1.05});}else c.put(a,-30.5,s,{yaw:Math.PI/2,scale:.96,shade:[16,17]});
      if(near(s)){c.put(HOMES[Math.abs(i+2)%5],27,s,{yaw:-Math.PI/2,scale:1.1,shade:[11,12]});c.put(b,48,s,{yaw:-Math.PI/2,scale:1.05});}else c.put(i%4===1?HOMES[Math.abs(i+1)%5]:b,29.5,s,{yaw:-Math.PI/2,scale:.96,shade:[15,16]});
      if(i%4===2)c.put(i%8===2?'glass':'bank',i%8===2?72:-70,s,{yaw:i%8===2?-Math.PI/2:Math.PI/2});
      if(i%5===2)c.put('glass',-74,s+6,{yaw:Math.PI/2,scale:.9});
    }
    for(let s=Math.ceil(s0/11)*11;s<s1;s+=11)if(dry(s)){c.plant('plants','camphor',-19.8,s+2,6.4+r(),{sway:.07,tint:tint(r())});if(!near(s))c.plant('plants',Math.round(s/11)%3?'camphor':'flame',11.4,s-3,6+r()*1.5,{sway:.07,tint:tint(r())});if(Math.round(s/11)%2)c.put('lamp',-8.3,s+5,{y:at(s).y-.72,yaw:Math.PI,scale:.95});}
    for(let s=Math.ceil(s0/4)*4;s<s1;s+=4){c.put('fence',-4.6,s,{y:at(s).y-1.0});if(!near(s))c.put('fence',4.6,s,{y:at(s).y-1.0});}
    for(let s=Math.ceil(s0/2.1)*2.1;s<s1;s+=2.1)if(!near(s,2)&&dry(s))c.plant('plants','hedge',7.4,s,1.15,{shade:.4,tint:tint(r(),.2)});
    verge(c,-6.9,-3.6,60,['grass','daisy','yellow','grass','cosmos'],[.4,.7]);verge(c,3.6,7,46,['grass','yellow','daisy'],[.4,.7]);
    for(let s=Math.ceil(s0/47)*47;s<s1;s+=47)if(dry(s)){c.put('poster',-18.3,s,{yaw:Math.PI,y:at(s).y-.7});c.put('planter',-18.6,s+9,{yaw:Math.PI/2,y:at(s).y-.7});c.put('postbox',-18.6,s+13,{yaw:Math.PI/2,y:at(s).y-.7});}
    // the river: painted water, a white arch bridge for the road and a girder for the railway
    if(s1>RIVER[0]-20&&s0<RIVER[1]+20){const a=Math.max(s0,RIVER[0]-6),b=Math.min(s1,RIVER[1]+6);if(b>a){strips.sweep(at,a,b,20,[[-260,-6.6],[-90,-6.6],[-30,-6.6],[30,-6.6],[90,-6.6],[260,-6.6]],LAYER.sea,{scale:.045,tint:[.66,.92,1.12]});strips.sweep(at,a,b,8,[[-3.3,-2.6,.45],[-3.3,-.95,.8]],LAYER.slab,{scale:.2,tint:[.95,.97,1]});strips.sweep(at,a,b,8,[[3.3,-.95,.8],[3.3,-2.6,.45]],LAYER.slab,{scale:.2,tint:[.95,.97,1]});strips.sweep(at,a,b,8,[[-3.4,-.93],[3.4,-.93]],LAYER.slab,{scale:.2});}
      const m=(RIVER[0]+RIVER[1])/2;if(m>=s0&&m<s1){{const o=at(m);c.batch.add('archbridge',matrix(o.x-14.1,o.y-1.55,m,o.h,.92,1.25,1.62));}for(let i=0;i<9;i++){const x=-60-i*26;c.plant('plants','camphor',x,RIVER[0]-16,7,{});c.plant('plants','camphor',-x-20,RIVER[1]+15,8,{});}}
      for(let i=0;i<26*density;i++){const s=(r()<.5?RIVER[0]-6-r()*7:RIVER[1]+6+r()*7);if(s>=s0&&s<s1)c.plant('plants',['silvergrass','bush','hibiscus','reeds'][Math.floor(r()*4)],(r()<.5?-1:1)*(6+r()*50),s,1.2+r()*1.6,{sway:.08});}}
  };
  return {seed:23,ground:[LAYER.grass,LAYER.slab,LAYER.brick,LAYER.sand],scales:[.17,.10,.2,.12],xs:[-260,-190,-130,-100,-70,-45,-24,-17,-12,-9,-7,-4.4,-3,0,3,4.4,7,9,13,20,30,48,75,105,135,190,260],
    land,chunk,cards:['plants'],
    mood:{sun:'#fff2d8',sunPower:1.05,shade:'#aebfe2',dir:[-.42,.80,-.40],fog:'#cfe5f4',fogRange:[170,640],fogMax:.82},
    sky:{name:'sky_day',turn:.86,low:'#d2eaf7'},
    backdrop:{atlas:'bd_day',follow:.9,strips:[{rect:'skyline',from:.74,to:-.98,radius:1400,height:480,y:-22,haze:.05,mist:.10},{rect:'skyline',from:2.4,to:.72,radius:1400,height:430,y:-22,haze:.10,flip:true},{rect:'skyline',from:-.96,to:-2.5,radius:1400,height:430,y:-22,haze:.10,flip:true},...row('blocks',1.65,.24,4,{radius:900,height:76,y:-8,haze:.12,mist:.10}),...row('blocks',-.20,-1.65,4,{radius:900,height:76,y:-8,haze:.12,mist:.10})]}};
}

/* --------------------------------------------------------- Alishan forest */
function forest({at,stops,near,base,bed}){
  const tea=s=>smooth(236,250,s)*(1-smooth(330,344,s))+smooth(470,484,s)*(1-smooth(590,604,s));
  const land=(x,s)=>{const b=base(s),T=tea(s);let y=b,grass=.18+.18*wave(s/31,x/13);
    if(x>0){const flat=near(s)?11:7,d=Math.max(0,x-flat);y=b+d*(.34+.10*wave(s/60,s/27))*(1-T*.35)+(d>4?wave(s/14,x/8)*.6:0);grass+=T*.9;}
    else{const d=Math.max(0,-x-6.5);y=b-Math.pow(d,1.12)*(.42+.08*wave(s/45,s/19))+(d>3?wave(s/12,x/7)*.5:0);grass+=.25;}
    grass=Math.max(0,Math.min(1,grass+smooth(7,3,Math.abs(x))*.6));const t=1.12+.12*wave(s/18,x/10);return {y:bed(x,y,s),w:[1-grass,grass,0,0],t:[t,t*1.02,t*.94]};};
  const chunk=c=>{
    railway(c,{mast:false});const {s0,s1,at,random:r,density}=c;for(const stop of stops)station(c,stop,{house:'timber'});
    const tree=(x,s,h,o={})=>{const n=r();c.plant('alpine',n<.52?'cypress':'cedar',x,s,h,{sway:.10,tint:tint(r(),.34),shade:.34,...o});};
    for(let i=0;i<58*density;i++){const x=11+Math.pow(r(),1.25)*78,s=s0+r()*(s1-s0);if(tea(s)>.2&&x<48||near(s)&&x<20)continue;tree(x,s,13+r()*11,{shade:x<34?.34:0});}
    for(let i=0;i<44*density;i++){const x=-9.5-Math.pow(r(),1.1)*58,s=s0+r()*(s1-s0);if(x>-26&&r()<.35)continue;tree(x,s,13+r()*9,{shade:x>-28?.34:0});}
    // tea terraces
    for(let s=Math.ceil(s0/3.4)*3.4;s<s1;s+=3.4)if(tea(s)>.6)for(let k=0;k<7;k++)c.plant('alpine','tea',11.5+k*5.2,s+r()*.6,1.75,{shade:.55,tint:tint(r(),.2)});
    // ferns, boulders, small flowers beside the track
    for(let i=0;i<54*density;i++){const side=r()<.55?1:-1,x=side*(4.6+r()*7);if(side>0&&near(s0+60)&&x<8)continue;const n=r();c.plant('alpine',n<.72?'ferns':n<.86?'boulder':'treefern',x,s0+r()*(s1-s0),n<.72?.8+r()*.8:n<.86?1+r()*1.2:3+r()*2,{sway:n<.72?.04:0,tint:tint(r(),.24)});}
    verge(c,-5.6,-3.5,50,['grass','grass','cosmos','daisy'],[.35,.7]);verge(c,3.5,5.6,40,['grass','cosmos','daisy'],[.35,.7]);
    for(let s=Math.ceil(s0/3)*3;s<s1;s+=3)c.put('guard_wood',-5.6,s,{y:base(s)});
    for(const stop of stops)for(const [n,x,s,h] of [['sakura',9.6,18,7],['sakura',10.4,-38,8],['sakura',-8.2,8,6.5],['sakura',-8.4,-24,7],['sacred',13,-62,19]])if(stop+s>=s0&&stop+s<s1)c.plant('alpine',n,x,stop+s,h,{sway:n==='sakura'?.1:0,flip:false});
    if((Math.round(s0/120)+9)%3===0)c.plant('alpine','sacred',12.5,s0+70,18,{flip:r()<.5});
  };
  return {seed:37,ground:[LAYER.moss,LAYER.grass,LAYER.ballast,LAYER.coral],scales:[.15,.17,.3,.2],xs:[-130,-100,-78,-60,-46,-34,-25,-18,-12.5,-9,-6.5,-4.4,-3,0,3,4.4,7,10,14,20,28,38,50,66,86,112,145],
    land,chunk,cards:['alpine','plants'],
    mood:{sun:'#fff4d8',sunPower:1.10,shade:'#a4c0d6',dir:[-.5,.74,-.45],fog:'#dcefe9',fogRange:[90,420],fogMax:.88},
    sky:{name:'sky_mist',turn:.05,low:'#e9f5ee'},
    backdrop:[{atlas:'bd_alpine',follow:.92,strips:[{rect:'ridge',from:.75,to:-1.75,radius:1500,height:430,y:-120,haze:.16,mist:.22},{rect:'ridge',from:2.3,to:.75,radius:1500,height:400,y:-90,haze:.22,flip:true},{rect:'cloudsea',from:.30,to:-1.75,radius:1000,height:170,y:-150,haze:0,mist:.5,fade:.16},{rect:'woods',from:1.75,to:-.04,radius:620,height:150,y:-6,haze:.12,mist:.32,fade:.2},{rect:'cloudsea',from:.0,to:-1.7,radius:760,height:120,y:-128,haze:0,mist:.4,flip:true,fade:.16}]}]};
}
