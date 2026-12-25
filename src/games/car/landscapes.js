// Four painted drives: Hualien coast, Alishan forest road, Taipei night market streets and Kenting beach.
// The driver's left is +x; the child's lane is on -x.
import {LAYER,smooth} from '../../shared/storybook/corridor.js';
import {row} from '../../shared/storybook/paint.js';

const wave=(a,b)=>Math.sin(a)*.6+Math.sin(b)*.4;
const tint=(r,v=.16)=>{const k=1-v/2+r*v;return [k,k*(1+.05*(r-.5)),k*(1-.06*(r-.5))];};
function carriageway(c,{layer=LAYER.asphalt,road=[.90,.95,1.05],line=[.98,.97,.93],yellow=[1,.80,.20],shoulder=LAYER.slab,shoulderTint=[1.02,.99,.93],width=7.5}={}){
  const {strips,at,s0,s1}=c;
  strips.sweep(at,s0,s1,4,[[-width-1.1,-.34,.7],[-width,-.02,.95],[-5.98,.004,1],[5.98,.004,1],[width,-.02,.95],[width+1.1,-.34,.7]],shoulder,{scale:.3,tint:shoulderTint});
  strips.sweep(at,s0,s1,4,[[-6,.016,.93],[-3,.026,1],[0,.03,1.03],[3,.026,1],[6,.016,.93]],layer,{scale:.13,tint:road});
  for(const x of [-5.7,5.7])strips.sweep(at,s0,s1,4,[[x-.10,.034],[x+.10,.034]],LAYER.plain,{tint:line});
  for(let s=s0;s<s1;s+=12)for(const x of [-.17,.17])strips.sweep(at,s,s+6.5,3.3,[[x-.065,.042],[x+.065,.042]],LAYER.plain,{tint:yellow});
}
function rail(c,name,sides=[-1,1],step=3){for(let s=Math.ceil(c.s0/step)*step;s<c.s1;s+=step)for(const side of sides)c.put(name,side*7.62,s,{y:c.at(s).y-.06});}
function scatter(c,atlas,names,x0,x1,n,h,o={}){const {random:r,s0,s1,density}=c;for(let i=0;i<n*density;i++){const x=x0+(x1-x0)*Math.pow(r(),o.pull??1),s=s0+(s1-s0)*r();if(o.skip?.(x,s))continue;c.plant(atlas,names[Math.floor(r()*names.length)],x,s,h[0]+(h[1]-h[0])*r(),{sway:o.sway??.05,tint:tint(r(),o.vary??.24),shade:o.shade,flip:o.flip});}}
/** Lamps and signs stand exactly where the driving rules expect them. */
function roadside(c,places,{lamp=true,sign=true}={}){
  for(const p of places){if(p.z<c.s0||p.z>=c.s1)continue;const y=c.at(p.z).y;if(p.kind==='lamp'&&lamp)c.put('lamp',p.lateral,p.z,{y:y-.1,yaw:p.lateral<0?0:Math.PI,second:c.nightLamps});else if(p.kind==='sign'&&sign)c.put('roadsign',p.lateral,p.z,{y:y-.1,yaw:Math.PI,second:c.nightLamps});}
}

export function roadScene(id,{at,places}){return {coast,alishan,taipei,kenting}[id]({at,places});}

/* ---------------------------------------------------------------- Hualien */
function coast({at,places}){
  const SEA=-4.6,shore=s=>33+3*Math.sin(s/47)+2*Math.sin(s/19);
  const land=(x,s)=>{const b=at(s).y-.36;let y,w;
    if(x>0){const line=shore(s),k=smooth(10,line,x);y=b+(SEA-.1-b)*k-Math.max(0,x-line)*.18+(x>9&&x<26?wave(s/8,x/4)*.4:0);const sand=smooth(line-9,line-3,x);w=[1-sand,sand,0,0];}
    else{const d=Math.max(0,-x-10.5);y=b+(64+16*wave(s/62,s/23))*(1-Math.exp(-d/62))+(d>1?wave(s/9,x/6)*.8:0);const rock=smooth(.30,.75,.5+.5*wave(s/26,x/11))*smooth(1,7,d)*.95;w=[1-rock,0,rock,0];}
    const t=.96+.10*wave(s/21,x/9);return {y:Math.abs(x)<9.4?b:y,w,t:[t,t,t*.95]};};
  const chunk=c=>{const {s0,s1,at,random:r}=c;carriageway(c);rail(c,'guard_blue');roadside(c,places);
    scatter(c,'plants',['camphor','camphor','banyan','bush'],-14,-120,64,[6,13],{pull:1.5,sway:.07,shade:.5});scatter(c,'plants',['bush','hibiscus','hibiscus','silvergrass'],-9.6,-17,24,[1.3,2.8]);
    scatter(c,'plants',['grass','daisy','yellow','cosmos','grass'],-8.6,-11.5,56,[.45,.9],{shade:0});scatter(c,'plants',['grass','grass','daisy','yellow','cosmos'],8.6,15,70,[.45,.95],{shade:0});
    scatter(c,'plants',['hibiscus','bush','silvergrass'],9.4,24,20,[1.1,2.4]);scatter(c,'plants',['coconut'],12,26,3,[7,11],{sway:.28});scatter(c,'plants',['rock','pebbles'],24,36,9,[.6,1.8],{shade:.5});
    const m=(s0+s1)/2,k=Math.round(s0/120);if(k%2===0)c.cards.bd_coast.add('stack',at(m).x+66+r()*36,SEA-.5,m,12+r()*7,{flip:r()<.5});if(k%3===1)c.cards.bd_coast.add('boat',at(m).x+105+r()*60,SEA-.3,m,9);if(k%3===2)c.cards.bd_coast.add('sail',at(m).x+130+r()*80,SEA-.3,m,17);
    if(k%4===2)c.put('cottage',15.8,m+22,{yaw:-Math.PI/2,scale:1.0,plinth:true,shade:[11,12]});if(k%6===3)c.put('cafe',16.2,m-30,{yaw:-Math.PI/2,scale:1.05,plinth:true,shade:[12,10]});
  };
  return {seed:12,ground:[LAYER.grass,LAYER.sand,LAYER.coral,LAYER.moss],scales:[.17,.12,.09,.2],xs:[-250,-190,-140,-105,-78,-58,-43,-32,-24,-18,-13.5,-10.5,-8.8,0,8.8,11,14,18,23,28,33,38,44,54,70],
    land,chunk,cards:['plants','bd_coast'],water:{side:1,shore,level:SEA,deep:'#1489cf',shallow:'#46d3dc',sky:'#c4ebfb',scale:.05},
    mood:{sun:'#fff3d6',sunPower:1.06,shade:'#a9bfe6',dir:[.35,.82,-.42],fog:'#cfeaf6',fogRange:[190,720],fogMax:.80},sky:{name:'sky_day',turn:.18,low:'#cfeaf8'},
    backdrop:{atlas:'bd_coast',follow:.9,strips:[{rect:'range',from:-1.75,to:.10,radius:1500,height:340,y:-20,haze:.16,mist:.16},{rect:'range',from:-1.55,to:-3.0,radius:1500,height:320,y:-20,haze:.16},{rect:'cape',from:1.62,to:.98,radius:1450,height:150,y:-14,haze:.34,flip:true},{rect:'cape',from:2.1,to:3.0,radius:1450,height:150,y:-14,haze:.30},{rect:'isle',from:.40,to:.60,radius:1400,height:92,y:-12,haze:.26},{rect:'cliffs',from:-2.05,to:-.26,radius:1150,height:360,y:-26,haze:.03,mist:.18},{rect:'cliffs',from:-1.95,to:-3.05,radius:1150,height:300,y:-26,haze:.05,mist:.2},{rect:'lighthouse',from:.10,to:.28,radius:1050,height:92,y:-11,haze:.04,mist:.08},{rect:'lighthouse',from:2.75,to:2.5,radius:1050,height:110,y:-11,haze:.04,mist:.08}]}};
}

/* ---------------------------------------------------------------- Alishan */
function alishan({at,places}){
  const tea=s=>smooth(330,350,s)*(1-smooth(470,490,s))+smooth(980,1000,s)*(1-smooth(1150,1170,s))+smooth(1760,1780,s)*(1-smooth(1930,1950,s));
  const land=(x,s)=>{const b=at(s).y-.36,T=tea(s);let y=b,grass=.22+.18*wave(s/31,x/13);
    if(x<0){const d=Math.max(0,-x-10);y=b+d*(.36+.10*wave(s/60,s/27))*(1-T*.35)+(d>2?wave(s/14,x/8)*.6:0);grass+=T*.9;}else{const d=Math.max(0,x-10);y=b-Math.pow(d,1.12)*(.40+.08*wave(s/45,s/19))+(d>2?wave(s/12,x/7)*.5:0);grass+=.25;}
    grass=Math.max(0,Math.min(1,grass+smooth(13,9,Math.abs(x))*.5));const t=1.12+.12*wave(s/18,x/10);return {y,w:[1-grass,grass,0,0],t:[t,t*1.02,t*.94]};};
  const chunk=c=>{const {s0,s1,random:r,density}=c;carriageway(c,{road:[.84,.92,1.01],shoulderTint:[.86,.88,.80]});rail(c,'guard_wood');roadside(c,places);
    const tree=(x,s,shade)=>{const n=r();c.plant('alpine',n<.52?'cypress':'cedar',x,s,14+r()*12,{sway:.10,tint:tint(r(),.34),shade});};
    for(let i=0;i<62*density;i++){const x=-13-Math.pow(r(),1.3)*88,s=s0+r()*(s1-s0);if(tea(s)>.2&&x>-52)continue;tree(x,s,x>-40?.34:0);}
    for(let i=0;i<50*density;i++){const x=12+Math.pow(r(),1.1)*62,s=s0+r()*(s1-s0);if(x<24&&r()<.35)continue;tree(x,s,x<30?.34:0);}
    for(let s=Math.ceil(s0/3.4)*3.4;s<s1;s+=3.4)if(tea(s)>.6)for(let k=0;k<7;k++)c.plant('alpine','tea',-13.5-k*5.2,s+r()*.6,1.8,{shade:.55,tint:tint(r(),.2)});
    scatter(c,'alpine',['ferns','ferns','ferns','boulder'],-8.9,-14,34,[.9,1.7],{sway:.03});scatter(c,'alpine',['ferns','ferns','boulder'],8.9,14,26,[.9,1.6],{sway:.03});scatter(c,'alpine',['treefern'],-11,-20,4,[3,5]);
    scatter(c,'plants',['grass','cosmos','daisy','grass'],-8.5,-10.5,44,[.35,.75],{shade:0});scatter(c,'plants',['grass','cosmos','yellow'],8.5,10.5,40,[.35,.75],{shade:0});
    const k=Math.round(s0/120);if(k%3===1)c.plant('alpine','sacred',-15.5,s0+76,20,{flip:false});if(k%2===0)for(const [x,s] of [[-10.8,24],[11,40],[-11.4,96]])c.plant('alpine','sakura',x,s0+s,6.5+r()*2,{sway:.1});if(k%4===2)c.put('timber',-15.8,s0+50,{yaw:Math.PI/2,scale:1.05,plinth:true,shade:[11,12]});
  };
  return {seed:42,ground:[LAYER.moss,LAYER.grass,LAYER.ballast,LAYER.coral],scales:[.15,.17,.3,.2],xs:[-150,-118,-92,-72,-55,-42,-32,-24,-18,-13.5,-10.5,-8.8,0,8.8,10.5,13.5,18,25,34,46,60,78,100,130],
    land,chunk,cards:['alpine','plants'],
    mood:{sun:'#fff4d8',sunPower:1.10,shade:'#a4c0d6',dir:[.5,.74,-.45],fog:'#dcefe9',fogRange:[90,420],fogMax:.88},sky:{name:'sky_mist',turn:.55,low:'#e9f5ee'},
    backdrop:{atlas:'bd_alpine',follow:.92,strips:[{rect:'ridge',from:-.75,to:1.75,radius:1500,height:430,y:-110,haze:.16,mist:.22},{rect:'ridge',from:-2.3,to:-.75,radius:1500,height:400,y:-80,haze:.22,flip:true},{rect:'ridge',from:1.75,to:4.0,radius:1500,height:420,y:-100,haze:.2,flip:true},{rect:'cloudsea',from:-.30,to:1.75,radius:1000,height:170,y:-146,haze:0,mist:.5,fade:.16},{rect:'cloudsea',from:1.75,to:3.6,radius:1000,height:170,y:-146,haze:0,mist:.5,flip:true},{rect:'woods',from:-1.75,to:.06,radius:620,height:150,y:-6,haze:.12,mist:.32,fade:.2},{rect:'woods',from:-1.75,to:-3.3,radius:620,height:150,y:-6,haze:.12,mist:.32,flip:true},{rect:'cloudsea',from:.0,to:1.7,radius:760,height:120,y:-124,haze:0,mist:.4,flip:true,fade:.16}]}};
}

/* ----------------------------------------------------------- Taipei night */
const SHOPS=['n1','n2','n4','n3','n5','n6','n7','n8'],DEPTH=11,FRONT=15.6;
function taipei({at,places}){
  const land=(x,s)=>({y:at(s).y-.30-(Math.abs(x)>30?.2:0),w:[1,0,0,0],t:[.40,.36,.62]});
  const chunk=c=>{const {s0,s1,at,random:r,strips,glow,density,cards}=c;c.nightLamps=true;
    carriageway(c,{road:[.60,.58,.88],line:[.95,.92,.95],yellow:[1,.74,.24],shoulder:LAYER.slab,shoulderTint:[.62,.55,.80],width:6.9});
    for(const side of [-1,1]){const p=[[6.75,-.05,.8],[6.75,.17,1.15],[7.0,.17,1.15],[FRONT+.4,.17,1]];strips.sweep(at,s0,s1,6,(side>0?p:p.map(([x,y,a])=>[-x,y,a]).reverse()),LAYER.brick,{scale:.26,tint:[.60,.42,.58]});}
    roadside(c,places);
    // unbroken shop fronts, each side with its own rhythm
    for(const side of [-1,1]){const pitch=10.6;for(let s=Math.ceil((s0+side*2)/pitch)*pitch-side*2;s<s1;s+=pitch){const i=Math.round((s+side*2)/pitch),n=SHOPS[Math.abs(i*5+(side>0?3:0))%8];c.put(n,side*(FRONT+DEPTH/2),s,{yaw:side>0?-Math.PI/2:Math.PI/2,y:at(s).y+.12});if(i%3===0)c.put(SHOPS[Math.abs(i*3+2)%8],side*(FRONT+DEPTH*1.7),s+4,{yaw:side>0?-Math.PI/2:Math.PI/2,scale:1.35});
      glow.add(at(s).x+side*(FRONT-2.2),at(s).y+.20,s,7,9,{});}}
    // night market: stalls, scooters, families, fairy-light trees
    for(let s=Math.ceil(s0/9)*9;s<s1;s+=9)for(const side of [-1,1]){const i=Math.round(s/9)*2+(side>0?1:0),k=Math.abs(i*7+3)%9,y=at(s).y+.17,x=side*(11.7+r()*.8);
      if(k<4)c.plant('market',`stall${k+1}`,x,s,3.7,{y,flip:false,shade:.5});else if(k===4)c.plant('market','scooters',side*9.6,s,1.75,{y,flip:false,shade:.6});else if(k===5||k===8)c.plant('market','family',side*10.4,s,1.95,{y,shade:.35});else c.plant('market','lighttree',side*9.9,s,5.4,{y,shade:.4,sway:.03});}
    for(let s=Math.ceil(s0/54)*54;s<s1;s+=54){const o=at(s);cards.market.add('lanterns',o.x,o.y+.1,s,8.2,{yaw:Math.PI,width:15.8,sink:0});}
    for(const p of places)if(p.kind==='lamp'&&p.z>=s0&&p.z<s1){const o=at(p.z),x=p.lateral-Math.sign(p.lateral)*2.2;glow.add(o.x+x,o.y+.05,p.z,9.5,9.5,{});}
    for(let i=0;i<10*density;i++){const side=r()<.5?-1:1,s=s0+r()*(s1-s0);c.plant('plants',r()<.5?'hibiscus':'bush',side*(8.3+r()*.6),s,.9+r()*.4,{y:at(s).y+.17,shade:.4,tint:[.62,.55,.85]});}
  };
  return {seed:8,ground:[LAYER.slab,LAYER.asphalt,LAYER.brick,LAYER.grass],scales:[.12,.12,.2,.2],xs:[-150,-90,-45,-24,-14,-8,0,8,14,24,45,90,150],shade:.6,
    land,chunk,cards:['market','plants'],kit:'kitn',kitLit:.12,kit2:'kit',kit2Lit:.8,glow:'#ffa648',glowPower:.34,
    mood:{sun:'#c9c2ff',sunPower:.98,shade:'#8f8bd8',dir:[.4,.85,-.35],fog:'#4a3a8c',fogRange:[90,460],fogMax:.80,night:1},sky:{name:'sky_night',turn:-.38,low:'#8a4fa0'},
    backdrop:{atlas:'bd_night',follow:.92,tint:'#e9dcf2',strips:[{rect:'skyline',from:.55,to:-1.17,radius:1400,height:450,y:-30,haze:0,mist:.16},{rect:'skyline',from:2.3,to:.53,radius:1400,height:420,y:-30,haze:.05,flip:true},{rect:'skyline',from:-1.15,to:-2.4,radius:1400,height:420,y:-30,haze:.05,flip:true},{rect:'skyline',from:-2.4,to:-3.7,radius:1400,height:560,y:-30,haze:.05},...row('blocks',.66,-.66,3,{radius:760,height:82,y:-12,haze:0,mist:.12})]}};
}

/* ---------------------------------------------------------------- Kenting */
function kenting({at,places}){
  const SEA=-1.9,shore=s=>35+4*Math.sin(s/58)+2*Math.sin(s/21);
  const land=(x,s)=>{const b=at(s).y-.36;let y,w;
    if(x>0){const line=shore(s),k=smooth(9,line,x);y=b+(SEA-.05-b)*k-Math.max(0,x-line)*.12+(x>10&&x<line-6?wave(s/11,x/5)*.18:0);const sand=smooth(11,15,x+wave(s/9,s/4)*1.5);w=[1-sand,sand,0,0];}
    else{const d=Math.max(0,-x-11);y=b+d*.05+smooth(0,60,d)*(5+4*wave(s/74,x/50))+(d>2?wave(s/17,x/13)*.7:0);const rock=smooth(.42,.8,.5+.5*wave(s/30+1,x/12))*smooth(0,6,d);w=[1-rock,0,rock,0];}
    const t=1.0+.10*wave(s/23,x/10);return {y:Math.abs(x)<9.4?b:y,w,t:[t*1.08,t*1.02,t*.80]};};
  const chunk=c=>{const {s0,s1,at,random:r,density}=c;carriageway(c,{road:[1.0,.98,.97],shoulder:LAYER.sand,shoulderTint:[1.06,1.02,.95]});rail(c,'guard_stone');roadside(c,places);
    scatter(c,'beach',['coconuts','coconuts','pandanus'],-13,-95,17,[7,12],{pull:1.3,sway:.12});scatter(c,'plants',['coconut'],10.5,20,9,[8,13],{sway:.32});scatter(c,'plants',['coconut'],-10.8,-16,5,[8,12],{sway:.32});
    scatter(c,'beach',['coral'],-14,-80,7,[3,8],{pull:1.2,sway:0,shade:.8});scatter(c,'beach',['naupaka','agave','pandanus','naupaka'],-9.8,-22,26,[1.0,2.4],{sway:.02});scatter(c,'beach',['naupaka','agave','naupaka'],9.6,15,15,[.9,1.8],{sway:.02});
    scatter(c,'plants',['grass','yellow','grass','reeds'],-8.8,-14,60,[.4,.9],{shade:0});scatter(c,'plants',['grass','grass','yellow'],8.8,12.5,46,[.4,.8],{shade:0});scatter(c,'plants',['pebbles','rock'],18,34,9,[.4,.9],{shade:.4,sway:0});
    for(let i=0;i<5;i++){const s=s0+12+i*24+r()*8;c.plant('beach','umbrella',19+r()*9,s,3.0,{shade:.7,flip:r()<.5});}
    const k=Math.round(s0/120),m=(s0+s1)/2;if(k%2===0)c.plant('beach','hut',15.4,s0+34,4.6,{flip:false,shade:.7});if(k%2===1)c.plant('beach','surfboards',14.6,s0+62,3.1,{shade:.6,flip:false});
    if(k%3===0)c.put('cafe',-15.4,m,{yaw:Math.PI/2,scale:1.05,shade:[12,10]});if(k%5===2)c.put('cottage',-16,m+30,{yaw:Math.PI/2,shade:[11,12]});
    if(k%3===1)c.cards.bd_coast.add('sail',at(m).x+95+r()*70,SEA-.2,m,16);if(k%4===2)c.cards.bd_coast.add('boat',at(m).x+110+r()*40,SEA-.2,m,8);
  };
  return {seed:77,ground:[LAYER.grass,LAYER.sand,LAYER.coral,LAYER.moss],scales:[.17,.12,.09,.2],xs:[-240,-180,-130,-95,-70,-50,-36,-26,-19,-14,-10.8,-8.8,0,8.8,11,14,18,23,29,34,38,44,54,70],
    land,chunk,cards:['beach','plants','bd_coast'],water:{side:1,shore,level:SEA,deep:'#0fa3c9',shallow:'#6fe6d6',sky:'#ffe9c9',scale:.05},
    mood:{sun:'#ffe9bd',sunPower:1.10,shade:'#c3b4d8',dir:[.62,.62,-.40],fog:'#fbe6c8',fogRange:[190,760],fogMax:.80},sky:{name:'sky_warm',turn:.22,low:'#ffe8cb'},
    backdrop:[{atlas:'bd_beach',follow:.9,tint:'#fff3e2',strips:[{rect:'hills',from:-1.35,to:.02,radius:1300,height:430,y:-24,haze:.06,mist:.14},{rect:'hills',from:-1.35,to:-2.9,radius:1300,height:380,y:-24,haze:.10,flip:true},{rect:'cape',from:.98,to:.16,radius:1250,height:200,y:-14,haze:.08,mist:.10,flip:true},{rect:'cape',from:1.9,to:2.9,radius:1250,height:200,y:-14,haze:.12}]}]};
}
