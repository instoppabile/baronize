const {sin,cos,PI,min,max,sqrt}=Math;
const tau=2*PI;
type Brush=CanvasRenderingContext2D;
type Effect=(c:Brush,w:number,h:number,r:number,t:number,b:number,m:number,a:number,s:number,still:boolean)=>void;
const ink=(h:number,l=65,a=1)=>'hsla('+h+',93%,'+l+'%,'+a+')';
function pearl(c:Brush,x:number,y:number,r:number){
  c.beginPath();c.arc(x,y,r,0,tau);c.fill();
}
function bloom(c:Brush,x:number,y:number,r:number,h:number,power=.3){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,ink(h,55,power));g.addColorStop(1,ink(h,35,0));
  c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
}

// Continuous scanlines remain visible when the figure dissolves.
function engraving(seed:number){
  const tile=document.createElement('canvas');
  tile.width=960;tile.height=720;
  const g=tile.getContext('2d')!;
  const random=()=>{seed=seed*16807%2147483647;return seed/2147483647;};
  g.fillStyle='#070916';g.fillRect(0,0,tile.width,tile.height);
  for(let y=0;y<tile.height;y+=6){
    g.fillStyle='#454451';g.fillRect(0,y,tile.width,3);
    for(let x=-15;x<tile.width;){
      const width=3+Math.floor(random()*8);
      g.fillStyle=random()<.5?'#fffaf3':'#aaa8b3';
      g.fillRect(x,y,width,3);
      x+=width+3+Math.floor(random()*7);
    }
  }
  return tile;
}
let strips:HTMLCanvasElement[]|undefined;
const phantom:Effect=(c,w,h,r,t,b,m,a,s,still)=>{
  if(!strips)strips=[engraving(137),engraving(7919)];
  const scale=min(w/310,r/100);
  const phase=s*5.65+t*.19+.22*sin(s*.87);
  const bob=-2.6*cos(2*phase+.54), nod=2.2*sin(2*phase-.4);
  const reach=1.6*cos(2*phase-.7);
  const travel=s*34+t*5;
  c.scale(scale,scale);
  const field=(tile:HTMLCanvasElement,offset:number)=>{
    c.save();
    c.translate(offset%320,0);
    c.scale(1/3,max(1/3,.38/scale));
    c.fillStyle=c.createPattern(tile,'repeat')!;
    const span=w*1.5/scale+970,height=h*3/scale;
    c.fillRect(-span,-height,2*span,2*height);
    c.restore();
  };

  c.globalAlpha=.22;
  field(strips[0],still?0:-travel);
  c.globalAlpha=1;
  if(still)return;

  c.translate(8,bob);
  c.lineCap=c.lineJoin='round';
  // Reuse each path for the coloured glass, diffuse halo and hot edge.
  const hue=(offset:number)=>offset+24*s+14*sin(.48*s+offset*.035);
  function neon(offset:number,width=1,opacity=0,depth=1){
    const color=hue(offset);
    if(opacity){
      c.fillStyle=ink(color,46,opacity);
      c.fill();
    }
    for(const [size,light,alpha] of [[11,48,.055],[5,52,.15],[2,56,.48],[.78,79,.98]]){
      c.lineWidth=size*width;
      c.strokeStyle=ink(color,light,alpha*depth);
      c.stroke();
    }
  }
  function leg(front:boolean,side:number){
    c.beginPath();
    const u=(phase/tau+.5*(side+(front?0:1)))%1;
    const stance=.41, swing=max(0,(u-stance)/(1-stance));
    const lift=sin(PI*swing)**2;
    // Cubic recovery matches both position and velocity at ground contact.
    const stride=1+2*(swing*swing*(3-2*swing)-u)/stance;
    const x=front?40:-59;
    const foot=x+stride*24-(front?9:4)*lift;
    const y=73-bob-(front?29:22)*lift;
    const joint=x+.48*(foot-x)+(front?4+21*lift:-12+6*lift);
    const jy=32-(front?19:13)*lift-.35*bob;
    const ankle=foot-2-5*lift, ay=y-10+3*lift;
    // Offset perpendicular to the cannon bone, even in a folded leg.
    const dx=ankle-joint,dy=ay-jy,length=sqrt(dx*dx+dy*dy);
    const nx=dy/length,ny=-dx/length;
    const elbow=x+(front?-4:7)+.21*(foot-x);
    c.moveTo(x-15,-15);c.quadraticCurveTo(x,-30,x+14,-15);
    c.quadraticCurveTo(x+15,0,elbow+8,9);
    c.quadraticCurveTo(elbow+6,15,joint+4,jy-3);
    c.quadraticCurveTo(joint+6,jy,joint+4*nx,jy+4*ny);
    c.lineTo(ankle+3*nx,ay+3*ny);c.lineTo(ankle+4,ay-1);
    c.lineTo(foot+5,y-6);
    c.lineTo(foot+9,y-4*lift);c.lineTo(foot-3,y);
    c.lineTo(ankle-3,ay+2);
    c.lineTo(ankle-3*nx,ay-3*ny);c.lineTo(joint-4*nx,jy-4*ny);
    c.quadraticCurveTo(joint-6,jy,joint-4,jy-3);
    c.quadraticCurveTo(elbow-5,16,elbow-8,10);
    c.quadraticCurveTo(x-19,0,x-15,-15);c.closePath();
  
    const tone=(front?205:42)+side*48;
    neon(tone,.92,side?.22:.42,side?.54:1);
    c.beginPath();
    c.moveTo(ankle-3,ay+3);c.lineTo(foot+5,y-6);
    c.lineTo(foot+9,y-4*lift);c.lineTo(foot-3,y);c.closePath();
    neon(tone,.62,.65,side?.55:1);
  }
  leg(false,1);leg(true,1);
  // Tail ribbons bend progressively further behind the dock.
  for(let i=0;i<8;i++){
    const wave=7*sin(phase-i*.27)+4*sin(2*phase-i*.31);
    c.beginPath();c.moveTo(-67,-30+i);
    c.bezierCurveTo(-99,-52+i*2,-106,5+i*4+wave,-149+i*3,-15+i*5+wave);
    c.bezierCurveTo(-116,11+i*4+wave,-94,-44+i*2,-67,-28+i);
    neon(316+i*10,.52,.09);
  }
  for(let i=0;i<10;i++){
    const x=77-i*4.6+reach,y=-69+i*i*.29+nod;
    const wave=4*sin(phase-i*.53);
    c.beginPath();c.moveTo(x,y+7);
    c.bezierCurveTo(x-9,y-15,x-27,y+wave,x-45,y-5+wave);
    c.quadraticCurveTo(x-19,y+15+wave,x,y+7);
    neon(175+i*11,.52,.17);
  }
  // Rounded haunch, saddle dip, withers and continuous crest.
  c.beginPath();c.moveTo(-81,-12);
  c.bezierCurveTo(-82,-33,-68,-42,-48,-38);
  c.bezierCurveTo(-19,-31,-7,-37,12,-40);
  c.bezierCurveTo(35,-42,45,-84+nod,82+reach,-69+nod);
  c.lineTo(75+reach,-46+nod);
  c.bezierCurveTo(59,-32,68,-7,47,5);
  c.bezierCurveTo(17,24,-22,5,-42,3);
  c.bezierCurveTo(-65,16,-81,4,-81,-12);c.closePath();
  c.save();c.clip();c.translate(-8,-bob);
  c.globalAlpha=.63;field(strips[1],travel);c.restore();
  const spectrum=c.createLinearGradient(-82,0,85,0);
  for(let i=0;i<=6;i++)spectrum.addColorStop(i/6,ink(hue(8+i*39),48,.51));
  c.fillStyle=spectrum;c.fill();
  for(const size of [10,4,1.25,.48]){
    c.strokeStyle=spectrum;c.lineWidth=size;c.globalAlpha=min(1,1.6/size);c.stroke();
  }
  c.globalAlpha=1;
  leg(false,0);leg(true,0);
  // Muscle contours taper into the flank.
  c.beginPath();c.moveTo(-71,-6);c.bezierCurveTo(-75,-41,-34,-40,-39,-17);
  c.quadraticCurveTo(-42,-6,-53,0);neon(21,.76);
  c.beginPath();c.moveTo(-37,-28);c.bezierCurveTo(-12,-19,7,-33,22,-32);
  c.moveTo(-35,-12);c.quadraticCurveTo(-12,10,19,4);neon(113,.55);
  c.beginPath();c.moveTo(44,0);c.bezierCurveTo(15,-9,21,-45,42,-30);
  c.quadraticCurveTo(55,-19,44,0);neon(177,.8,.15);
  c.beginPath();c.moveTo(22,-37);c.quadraticCurveTo(54,-47,69+reach,-64+nod);
  c.moveTo(48,-14);c.quadraticCurveTo(48,-38,75+reach,-51+nod);neon(205,.66);

  c.translate(reach,nod);
  c.rotate(.034*sin(phase*2));
  // Poll, pricked ears, nasal bridge, lips and curved jaw.
  c.beginPath();c.moveTo(71,-65);
  c.lineTo(70,-81);c.quadraticCurveTo(77,-77,80,-69);
  c.lineTo(84,-69);c.lineTo(91,-82);c.quadraticCurveTo(93,-75,90,-66);
  c.quadraticCurveTo(102,-63,103,-54);
  c.lineTo(118,-35);c.quadraticCurveTo(122,-28,115,-26);
  c.quadraticCurveTo(113,-21,107,-25);
  c.lineTo(89,-39);c.bezierCurveTo(69,-32,65,-54,76,-59);
  neon(274,1,.46);
  c.beginPath();c.moveTo(74,-50);c.quadraticCurveTo(81,-37,91,-47);
  c.moveTo(97,-51);c.lineTo(107,-37);
  c.moveTo(108,-30);c.lineTo(116,-27);neon(305,.55);
  for(const [x,y,size] of [[93,-56,1.8],[112,-33,1.45]]){
    bloom(c,x,y,7,hue(322),.7);
    c.fillStyle='#08051b';pearl(c,x,y,size+1);neon(322,.46);
    c.fillStyle=ink(hue(322),91);pearl(c,x+.5,y-.4,size*.65);
  }
};

// Tusi couples. Every pearl actually moves on a straight diameter.
const roulette:Effect=(c,w,h,r,t,b,m,a,s,still)=>{
  const R=r*.87, p=s+t*.5;
  bloom(c,0,0,r,218+s*3);
  for(let i=0;i<24;i++){
    const q=i*PI/24, x=R*cos(q),y=R*sin(q);
    c.strokeStyle=ink(192+s*3+i*3,65,still?.5:.13);
    c.lineWidth=max(.7,r*.003);c.beginPath();c.moveTo(-x,-y);c.lineTo(x,y);c.stroke();
  }
  if(still)return;
  c.globalCompositeOperation='lighter';
  for(let i=0;i<24;i++){
    const q=i*PI/24,d=R*cos(p-q),x=d*cos(q),y=d*sin(q);
    bloom(c,x,y,r*.11,192+s*3+i*3,.5);
    c.fillStyle=ink(192+s*3+i*3,78);pearl(c,x,y,r*(.024+b*.012));
  }
};

// Orthographic projection, equal brightness on both sides for reversible depth.
const parallax:Effect=(c,w,h,r,t,b,m,a,s,still)=>{
  const p=.55*s+.4*t,R=r*(.72+.08*b);
  bloom(c,0,0,r*1.35,281+s*3);
  c.rotate(.28*sin(s*.4));
  for(let i=0;i<1300;i++){
    const y=i/650-1,u=(i*.618033989%1);
    const x=still?2*u-1:sin(u*tau+p)*sqrt(1-y*y);
    c.fillStyle=ink(280+s*3+y*65,74,.82);
    pearl(c,x*R,y*R,max(.75,r*(.005+.002*a)));
  }
};

const platinum:Effect=(c,w,h,r,t,b,m,a,s)=>{
  c.globalCompositeOperation='lighter';
  const hue=207+13*sin(s*.12),phase=t*.62;
  bloom(c,0,0,r*1.12,hue+15,.105+.055*b);
  c.rotate(s*.075);
  const x=r*cos(s*.16),y=r*sin(s*.16);
  const glint=.5+.24*sin(phase*.75);
  function finish(alpha:number){
    const g=c.createLinearGradient(-x,-y,x,y);
    g.addColorStop(0,'hsla('+hue+',65%,57%,'+alpha+')');
    g.addColorStop(glint-.19,'hsla('+hue+',74%,76%,'+alpha+')');
    g.addColorStop(glint,'rgba(239,246,255,'+alpha*(1.35+.3*a)+')');
    g.addColorStop(glint+.2,'hsla('+(hue+42)+',61%,78%,'+alpha+')');
    g.addColorStop(1,'hsla('+(hue+26)+',57%,52%,'+alpha+')');
    return g;
  }
  const silk=finish(.21),silver=finish(.49),haze=finish(.035);
  for(let j=0;j<68;j++){
    const v=j/67,edge=j===0||j===67;
    c.beginPath();
    for(let i=0;i<=200;i++){
      const q=tau*i/200;
      const d=r*(.62+.08*b+(.2+.04*m)*cos(q*3+phase+v*3.2)+.066*sin(q*5-s*.6+v));
      c.lineTo(d*cos(q)+r*.115*sin(q*2+v*4+phase*.4),d*sin(q)*(.74+.22*v));
    }
    c.closePath();
    if(j%8===0){
      c.strokeStyle=haze;c.lineWidth=r*.038;c.stroke();
    }
    c.strokeStyle=edge?silver:silk;
    c.lineWidth=max(.75,r*(edge?.004:.0026));c.stroke();
  }
};

const dunes:Effect=(c,w,h,r,t,b,m,a,s)=>{
  const hue=14+22*sin(s*.09);
  bloom(c,0,-r*.25,r*1.6,hue,.68);
  c.fillStyle=ink(hue+25,82);pearl(c,0,-r*.27,r*(.32+b*.04));
  for(let i=0;i<32;i++){
    const v=i/31;
    c.beginPath();
    for(let j=0;j<=96;j++){
      const x=j/96-.5;
      c.lineTo(x*w,r*(.02+v+.14*sin(x*9+t+v*6)+.07*cos(x*17-s*.4+v*5)));
    }
    c.lineTo(w,h*2);c.lineTo(-w,h*2);c.closePath();
    c.fillStyle=ink(hue-65*v,4+19*(1-v));c.fill();
    c.strokeStyle=ink(hue-45*v,62,.64-v*.5);c.lineWidth=1;c.stroke();
  }
};

const chiffon:Effect=(c,w,h,r,t,b,m,a,s)=>{
  c.globalCompositeOperation='lighter';
  for(let i=0;i<84;i++){
    const u=i/83-.5,y=u*r, f=sin(t+u*3);
    c.strokeStyle=ink(326+s*3+u*90,66,.23);c.lineWidth=max(.7,r*.005);
    c.beginPath();c.moveTo(-w*.5,y+r*.3*sin(s*.6));
    c.bezierCurveTo(-w*.21,r*(f*1.5+u),-r*.4,-r*(1+b)*cos(t+u),0,y*.3);
    c.bezierCurveTo(r*.4,r*(1+b)*cos(t+u),w*.21,-r*(f*1.5+u),w*.5,-y-r*.3*sin(s*.6));c.stroke();
  }
};

const orrery:Effect=(c,w,h,r,t,b,m,a,s)=>{
  const hue=40+s*2;
  const inner=.32*r, outer=.58*max(w,h);
  const flatten=max(.52,.98*min(w,h)/max(w,h));
  c.rotate((h>w?PI/2:0)-.36+.14*sin(t*.4));
  for(let i=0;i<10;i++){
    c.rotate(.065+.025*sin(t*.4));
    const R=inner+(outer-inner)*i/9,q=t*3/(1+i*.36)+i*2.4;
    c.save();c.scale(1,flatten);c.beginPath();c.arc(0,0,R,0,tau);
    c.strokeStyle=ink(hue+i*6,72,.43);c.lineWidth=max(1,r*.005);c.stroke();c.restore();
    const x=R*cos(q),y=flatten*R*sin(q);
    bloom(c,x,y,r*.13,hue+i*6,.6);
    c.fillStyle=ink(hue+i*6,84);pearl(c,x,y,r*(.016+.014*(i%3)));
  }
  bloom(c,0,0,r*.42,hue,.82);c.fillStyle=ink(hue,94);pearl(c,0,0,r*(.085+.04*b));
};

const opal:Effect=(c,w,h,r,t,b,m,a,s)=>{
  c.globalCompositeOperation='lighter';
  const hue=165+(s%180)*2;
  const count=min(144,Math.ceil(66*max(w,h)/max(1,min(w,h))));
  for(let i=0;i<count;i++){
    const cycle=s/(9+11*(i*.414214%1))+(i*.618034%1);
    const generation=Math.floor(cycle), age=cycle-generation;
    const fade=min(1,age*5,(1-age)*4);
    c.globalAlpha=fade*fade*(3-2*fade);
    // Shift each bubble to a new position only while invisible.
    const seed=i+generation*157, q=i*2.4+s*.14;
    const x=w*((.5+seed*.754877666%1)%1-.5)+r*.11*cos(q);
    const y=h*((.5+seed*.569840296%1)%1-.5)+r*(.09*sin(q)+.32*(.5-age));
    const size=(seed*.324717957+.31)%1;
    const R=max(2,r*(.012+.206*size*size)*(.72+.28*fade)*(1+.12*sin(i*7+t)+.17*m));
    const g=c.createRadialGradient(x,y,0,x,y,R);
    g.addColorStop(0,ink(hue,34,.02));g.addColorStop(R < 12 ? .68 : .84,ink(hue,46,.13));
    g.addColorStop(.97,ink(hue+60,65,.57));g.addColorStop(1,ink(hue,60,0));
    c.fillStyle=g;pearl(c,x,y,R);bloom(c,x-R*.57,y-R*.68,R*.24,hue,.9);
  }
};

const monolith:Effect=(c,w,h,r,t,b,m,a,s)=>{
  const hue=215+35*sin(s*.12);
  const dx=w*.89/45,bar=dx*.79;
  bloom(c,0,0,r*1.5,hue,.37);
  for(let j=0;j<320;j++){
    const u=(j*.61803399)%1,side=j%2?1:-1;
    const p=(j*.42371+t*(.065+.045*sin(j*9)))%1;
    const x=(u-.5)*w*.96+r*.036*sin(j+t*.56+p*5);
    const y=side*r*(.16+p*.97+.11*sin(j*73+t*.34));
    const size=max(.55,r*.0024)*(.8+.55*cos(j*57));
    const light=sin(PI*p)*(.5+.18*sin(j+t*2)+.22*a);
    const tint=hue+85*u;
    if(j%9===0)bloom(c,x,y,size*6,tint,light*.24);
    c.fillStyle=ink(tint,78,light);pearl(c,x,y,size);
  }
  for(let i=0;i<45;i++){
    const u=i/44,x=(i-22)*dx-bar/2,y=r*(.21+(.46+.22*b)*(.5+.5*cos(u*8-t))+.07*sin(i*.7+t));
    const g=c.createLinearGradient(0,-y,0,y);
    g.addColorStop(0,ink(hue+u*85,86));g.addColorStop(.07,ink(hue+u*85,55));
    g.addColorStop(.53,ink(hue+20,6));g.addColorStop(1,ink(hue+u*85,36));
    c.fillStyle=g;c.fillRect(x,-y,bar,2*y);
    c.fillStyle=ink(hue+u*85,88);c.fillRect(x,-y,bar,max(1,r*.007));
  }
};

const chrysalis:Effect=(c,w,h,r,t,b,m,a,s)=>{
  c.rotate(s*.09);
  for(let i=377;i>0;i--){
    const u=sqrt(i/377),q=i*2.39996323+.48*sin(6*u-t);
    c.save();c.rotate(q);c.translate(r*u*.87,0);c.rotate(.7*sin(u*5+t));
    const d=r*(.016+u*.068)*(1+.25*b);
    c.fillStyle=ink(95+s*3+u*115,72-u*36,.85);
    c.beginPath();c.moveTo(-d,0);c.quadraticCurveTo(0,-d,d,0);c.quadraticCurveTo(0,d*.42,-d,0);c.fill();
    c.restore();
  }
};

const cascade:Effect=(c,w,h,r,t,b,m,a,s)=>{
  const hue=185+s*2;
  bloom(c,0,0,r,hue,.17);
  const dx=min(w*.014,r*.05),width=min(dx*.56,r*.024);
  c.lineCap='round';
  for(let i=-31;i<=31;i++){
    const u=Math.abs(i)/31,x=i*dx,tint=hue+u*77;
    const level=u<.5?b+(m-b)*2*u:m+(a-m)*(2*u-1);
    const wave=.68+.22*cos(i*.31-t*2.1)+.1*sin(i*.13+t*1.4);
    const y=r*(.085+.75*(.25+.75*level)*wave*(1-.32*u));
    const peak=y+r*(.055+.022*cos(i*.28-t*2.1+.8));
    const g=c.createLinearGradient(0,-y,0,y);
    g.addColorStop(0,ink(tint+36,88));
    g.addColorStop(.24,ink(tint+17,62,.93));
    g.addColorStop(.5,ink(tint,45,.26));
    g.addColorStop(.76,ink(tint+17,62,.93));
    g.addColorStop(1,ink(tint+36,88));
    c.beginPath();c.moveTo(x,-y);c.lineTo(x,y);
    c.strokeStyle=ink(tint,58,.09);c.lineWidth=width*3;c.stroke();
    c.strokeStyle=g;c.lineWidth=width;c.stroke();
    c.fillStyle=ink(tint+36,87);
    pearl(c,x,-peak,width*.46);pearl(c,x,peak,width*.46);
  }
};

const fibre:Effect=(c,w,h,r,t,b,m,a,s)=>{
  c.globalCompositeOperation='lighter';
  for(let i=0;i<64;i++){
    const u=i/63, phase=u*4+t*.6, hue=320+s*2+u*68;
    c.strokeStyle=ink(hue,60,.18+.18*m);
    c.lineWidth=r*(.002+.003*u);
    c.beginPath();
    for(let j=-64;j<=64;j++){
      const x=j/64, y=sin(x*4+phase)*(.28+.14*b)+cos(7*x-t+u)*.18+u*.44-.22;
      c.lineTo(x*w/2,r*y);
      if(j===Math.floor(128*((s*.16+i*.618)%1))-64){
        c.fillStyle=ink(hue,82,.8);c.fillRect(x*w/2,r*y,r*.009,r*.009);
      }
    }
    c.stroke();
  }
};

const fjord:Effect=(c,w,h,r,t,b,m,a,s)=>{
  const drift=22*sin(s*.08), hue=213+drift;
  bloom(c,0,0,r*1.35,hue+68,.6);
  bloom(c,0,0,r*.7,24+drift*.55,.75);
  c.fillStyle=ink(38+drift*.55,85);pearl(c,0,0,r*(.27+.025*b));
  for(let k=0;k<4;k++){
    c.fillStyle=ink(hue+k*6,27-k*6);
    c.beginPath();c.moveTo(-w/2,r*.18);
    for(let j=-110;j<=110;j++){
      const x=j/110, q=x*13+k*7+t*.03*(k+1);
      const ridge=.52+.16*cos(q)+.06*sin(4*q)+.028*cos(11*q);
      c.lineTo(x*w/2,r*(k*.048-ridge*Math.abs(x)*1.5));
    }
    c.lineTo(w/2,r*.18);c.fill();
  }
  c.fillStyle=ink(hue+4,7);c.fillRect(-w/2,.17*r,w,h);
  for(let j=0;j<135;j++){
    const z=((j/135+s*.026)%1)**2, q=sin(j*128.3+t);
    c.fillStyle=ink(32+drift*.55+q*18,78,(1-z)*(.46+.22*m));
    c.fillRect(r*q*(.12+z*.3)-r*.09,r*(.17+z),r*(.18+.1*sin(j*13)),r*(.002+.01*z));
  }
};

const comet:Effect=(c,w,h,r,t,b,m,a,s)=>{
  c.rotate(-.43);
  c.globalCompositeOperation='lighter';
  c.lineCap='round';
  const hue=185+2*s, head=.48*r, length=r*min(2.85,.65+w/(1.8*r));
  const x=(z:number)=>head-length*z;
  const axis=(z:number)=>r*(.13*sin(t-z*8)+.11*z*sin(t*.71-z*13));
  const spread=(z:number)=>r*z*(.37+.17*m);
  const y=axis(0);
  for(let i=0;i<8;i++){
    const z=i*.11;
    bloom(c,x(z),axis(z),r*(.28+.32*z),hue+85*z,.19*(1-z));
  }

  // Each glint follows the same curve as its parent strand.
  const veil=c.createLinearGradient(head,0,x(1),0);
  veil.addColorStop(0,ink(hue,78,.32));
  veil.addColorStop(.38,ink(hue+32,66,.23));
  veil.addColorStop(1,ink(hue+85,60,0));
  for(let i=0;i<36;i++){
    const phase=i*2.4, lane=sin(i*31);
    const strand=(z:number)=>axis(z)+spread(z)*(
      lane+.42*sin(phase+z*11-t*1.3)+.19*sin(phase*3+z*18-t)
    );
    c.beginPath();c.moveTo(head,y);
    for(let k=1;k<=56;k++)c.lineTo(x(k/56),strand(k/56));
    c.strokeStyle=veil;c.lineWidth=max(.65,r*(.002+.001*(i%3)));c.stroke();

    const z=(i*.618+s*.28)%1;
    c.beginPath();
    for(let k=0;k<=12;k++){
      const u=z+k*(.009+.004*(i%4));
      c.lineTo(x(u),strand(u));
    }
    c.strokeStyle=ink(hue+85*z,78,.68*sin(PI*z));
    c.lineWidth=max(.85,r*.005);c.stroke();
  }
  for(let i=0;i<210;i++){
    const z=(i*.618034+s*(.13+.024*(i%5)))%1;
    const dy=(spread(z)+r*.08)*(sin(i*37)+.61*sin(i*13+t*.65-z*9));
    const shimmer=.64+.36*sin(i+t*3);
    c.fillStyle=ink(hue+85*z,82,(1-z)*shimmer*(.68+.3*a));
    pearl(c,x(z),axis(z)+dy,max(.55,r*(.002+.0013*(i%5))));
  }
  bloom(c,head,y,r*(.62+.25*b),hue+22,.36);
  bloom(c,head,y,r*(.29+.12*b),hue,.86);
  bloom(c,head,y,r*(.13+.07*b),hue-18,.94);
  c.fillStyle='white';pearl(c,head,y,r*(.05+.04*b));
};

const pulsar:Effect=(c,w,h,r,t,b,m,a,s)=>{
  const hue=246+s*1.5, beat=.5+.5*cos(t*3.4);
  const core=r*(.069+.012*beat+.028*b);
  c.rotate(.38+.18*sin(s*.3));
  c.globalCompositeOperation='lighter';
  bloom(c,0,0,r*.95,hue,.17);
  // Project the spinning disk in two halves so the near rim crosses the jets.
  function disk(front:boolean){
    for(let i=0;i<32;i++){
      const u=i/32, radius=r*(.13+.84*u);
      const tilt=.095*sin(t*.65+u*5), depth=.22+.055*sin(s*.42+u*2);
      const color=hue+83*u-28;
      const start=front?0:PI;
      c.beginPath();
      c.ellipse(0,0,radius,radius*depth,tilt,start,start+PI);
      c.lineWidth=max(.65,r*.003);
      c.strokeStyle=ink(color,64,(front ? .32 : .19)*(1-u*u));
      c.stroke();
      const phase=t*(2.3-1.6*u)+i*2.4+start;
      c.beginPath();
      c.ellipse(0,0,radius,radius*depth,tilt,phase,phase+.24+.44*m);
      c.strokeStyle=ink(color,77,.72*(1-u*u));
      c.lineWidth=max(1,r*.005);c.stroke();
    }
  }
  disk(false);
  for(const sign of [-1,1]){
    c.save();
    c.scale(sign,sign);
    const color=hue-49+sign*16;
    c.save();c.scale(.115,1);
    bloom(c,0,r*.42,r*.72,color,.55+.23*b);
    c.restore();
    // Continuous helical filaments with travelling knots of light.
    for(let j=0;j<3;j++){
      const offset=j*tau/3-t*3;
      c.beginPath();
      for(let k=0;k<=48;k++){
        const z=k/48;
        const x=r*(.012+.075*z)*sin(offset+z*15);
        c.lineTo(x,r*z*1.1);
      }
      const fade=c.createLinearGradient(0,0,0,r*1.1);
      fade.addColorStop(0,ink(color,86,.88));
      fade.addColorStop(.38,ink(color,68,.44+.28*m));
      fade.addColorStop(1,ink(color,56,0));
      c.strokeStyle=fade;c.lineWidth=max(.8,r*.005);c.stroke();
      for(let i=0;i<17;i++){
        const z=((i+j*.31)/17+t*.52)%1;
        const x=r*(.012+.075*z)*sin(offset+z*15);
        c.fillStyle=ink(color,85,(1-z)*(.62+.38*a));
        pearl(c,x,r*z*1.1,r*(.006+.008*a)*(1-.65*z));
      }
    }
    c.restore();
  }
  disk(true);
  for(let i=0;i<3;i++){
    const u=(t*.54+i/3)%1;
    c.beginPath();c.arc(0,0,core+r*.48*u,0,tau);
    c.lineWidth=max(.7,r*.006*(1-u));
    c.strokeStyle=ink(hue+36,74,(1-u)**3*(.55+.4*b));c.stroke();
  }
  bloom(c,0,0,core*4,hue,.78);
  bloom(c,0,0,core*1.8,hue-48,.95);
  c.fillStyle='white';pearl(c,0,0,core);
};

const lace:Effect=(c,w,h,r,t,b,m,a,s)=>{
  const hue=190+s*2, breath=sin(t*.62), tip=.85+.045*breath+.055*b;
  bloom(c,0,0,r,hue+42,.19+.08*b);
  c.rotate(s*.055);
  c.globalCompositeOperation='lighter';
  c.lineJoin='round';
  // A pair of mirrored curves leaves an open eye between the threads.
  function petal(root:number,end:number,width:number,color:number,opacity:number){
    const y=r*root, length=r*(end-root), x=r*width;
    c.beginPath();c.moveTo(0,y);
    c.bezierCurveTo(x*.28,y+length*.32,x,y+length*.71,0,r*end);
    c.bezierCurveTo(-x,y+length*.71,-x*.28,y+length*.32,0,y);
    c.strokeStyle=ink(color,71,opacity);
    c.lineWidth=max(.85,r*.0038);c.stroke();
  }
  for(let i=0;i<12;i++){
    c.rotate(tau/12);
    const color=hue+22*sin(i*tau/6+s*.24);
    const width=.31+.026*m-.024*breath;
    for(let k=0;k<4;k++){
      petal(.19+k*.043,tip-k*.074,width-k*.066,color+13*k,k===0?.89:.46);
    }
    // Scalloped border joins adjacent tips with a hanging pearl.
    c.rotate(PI/12);
    const x=r*tip*sin(PI/12),y=r*tip*cos(PI/12),valley=r*(tip-.22+.04*m);
    c.beginPath();c.moveTo(-x,y);
    c.bezierCurveTo(-x*.43,y,-x*.25,valley,0,valley);
    c.bezierCurveTo(x*.25,valley,x*.43,y,x,y);
    c.strokeStyle=ink(color+52,75,.76);c.stroke();
    c.fillStyle=ink(color+42,85);
    pearl(c,0,valley,r*(.009+.009*a));
    petal(.36,tip-.25,.105,color+54,.65);
    c.rotate(-PI/12);
    const flash=(.5+.5*cos(i*PI/3-t*1.6))**6;
    bloom(c,0,r*tip,r*.068,color,.24+.65*flash);
    c.fillStyle=ink(color,88);pearl(c,0,r*tip,r*(.009+.007*flash+.006*a));
  }
  c.rotate(-s*.14);
  for(let i=0;i<6;i++){
    c.rotate(tau/6);
    petal(.055,.34+.04*m,.18,hue+70,.92);
    petal(.095,.26+.03*m,.087,hue+35,.66);
  }
  bloom(c,0,0,r*.18,hue+55,.52);
  c.fillStyle=ink(hue+45,90);pearl(c,0,0,r*(.022+.018*b));
};
const kelp:Effect=(c,w,h,r,t,b,m,a,s)=>{
  bloom(c,0,-r,r*1.9,184+22*sin(.09*s),.35);
  for(let i=0;i<32;i++){
    const x=w*(i*.618%1-.5), height=h*.22+r*(.55+.45*sin(i*47));
    const hue=155+30*sin(i)+22*sin(.09*s);
    c.strokeStyle=ink(hue,30+i,.66);c.fillStyle=ink(hue,38+i,.5);
    c.lineWidth=r*.004;
    c.beginPath();
    for(let j=0;j<18;j++){
      const u=j/17, px=x+r*u*(.15+.09*m)*sin(t*.72+u*4+i), py=h/2-u*height;
      c.lineTo(px,py);
    }
    c.stroke();
    for(let j=2;j<18;j++){
      const u=j/17, px=x+r*u*(.15+.09*m)*sin(t*.72+u*4+i), py=h/2-u*height;
      c.beginPath();c.ellipse(px+(-1)**j*r*.032,py,r*.014,r*.064,(-1)**j*.67,0,tau);c.fill();
    }
    c.fillStyle=ink(hue,85,.68);pearl(c,x+r*.08*sin(i+t),h*(.5-(i*.387+s*.065)%1),r*(.004+.009*a));
  }
};

const knot:Effect=(c,w,h,r,t,b,m,a,s)=>{
  const tilt=.52*sin(s*.24), phase=t*.32, n=320;
  const points=[];
  for(let i=0;i<n;i++){
    const u=tau*i/n, v=2*u+s*.19, q=3*u+phase;
    const d=.55+(.24+.025*m)*cos(q), y=d*sin(v), z=.34*sin(q);
    const depth=y*sin(tilt)+z*cos(tilt), scale=r/(1-.18*depth);
    points.push({x:scale*d*cos(v),y:scale*(y*cos(tilt)-z*sin(tilt)),depth,u,i});
  }
  bloom(c,0,0,r*1.14,238+s*2,.24+.12*b);
  c.lineCap='round';
  // Paint complete cross sections back to front so each pass hides the one below.
  for(const p of points.slice().sort((p,q)=>p.depth-q.depth)){
    const end=points[(p.i+1)%n], dx=end.x-p.x, dy=end.y-p.y;
    const width=r*(.079+.018*b)*(1+.24*p.depth), normal=width/max(.001,sqrt(dx*dx+dy*dy));
    const hue=204+s*2+58*sin(p.u*2-t*.45), light=18*p.depth;
    const glint=(.5+.5*cos(6*p.u-t*2))**8;
    const strand=(offset:number,size:number,l:number)=>{
      const x=-dy*normal*offset,y=dx*normal*offset;
      c.strokeStyle=ink(hue+offset*24,l);
      c.lineWidth=width*size;
      c.beginPath();c.moveTo(p.x+x,p.y+y);c.lineTo(end.x+x,end.y+y);c.stroke();
    };
    strand(0,2,12+light*.45);
    strand(0,1.76,35+light);
    strand(-.2,1.16,57+light+glint*12);
    strand(-.42,.27,min(98,81+light+glint*14+a*6));
    strand(.64,.12,59+light);
  }
};

const moire:Effect=(c,w,h,r,t,b,m,a,s,still)=>{
  const edge=sqrt(w*w+h*h)/2, pitch=max(4,r*.021,edge/180);
  const hue=196+s*2, drift=still?0:r*(.16+.065*b+.06*sin(s*.49));
  bloom(c,0,0,r*1.55,hue+36,.22);
  c.globalCompositeOperation='lighter';
  for(let k=0;k<2;k++){
    const sign=k?1:-1, x=sign*drift*cos(s*.33), y=sign*drift*sin(s*.46);
    const step=pitch*(1+sign*(still?0:.026*sin(s*.38)+.009*m));
    c.lineWidth=pitch*.39;
    c.strokeStyle=ink(hue+72*k,64,.68+.09*a);
    c.beginPath();
    for(let d=step;d<edge+2*drift+step;d+=step){
      c.moveTo(x+d,y);c.arc(x,y,d,0,tau);
    }
    c.stroke();
  }
};

const vortex:Effect=(c,w,h,r,t,b,m,a,s,still)=>{
  const edge=sqrt(w*w+h*h)/2, step=max(r*.037,edge/96);
  const count=Math.ceil(edge/step)+1;
  for(let j=0;j<count;j++){
    const d=(j+.55)*step;
    const offset=still?0:s*.32+j*.18*sin(t*.4);
    c.fillStyle=ink(28+s*2+j*3,62+14*sin(j*.7-t));
    c.beginPath();
    for(let i=0;i<24;i++){
      const u=tau*i/24+offset;
      c.moveTo(d*cos(u),d*sin(u));
      c.arc(0,0,d,u,u+.13);c.arc(0,0,d+step*.94,u+.13,u,true);c.closePath();
    }
    c.fill();
  }
};
export const kineticScenes=[
  {name:'Cascade',draw:cascade},
  {name:'Fibre',draw:fibre},
  {name:'Fjord',draw:fjord},
  {name:'Comet',draw:comet},
  {name:'Pulsar',draw:pulsar},
  {name:'Lace',draw:lace},
  {name:'Kelp',draw:kelp},
  {name:'Knot',draw:knot},
  {name:'Moiré',draw:moire,illusion:true},
  {name:'Vortex',draw:vortex,illusion:true},
  {name:'Phantom Trot',draw:phantom,illusion:true},
  {name:'Roulette',draw:roulette,illusion:true},
  {name:'Parallax',draw:parallax,illusion:true},
  {name:'Platinum',draw:platinum},
  {name:'Dunes',draw:dunes},
  {name:'Chiffon',draw:chiffon},
  {name:'Orrery',draw:orrery},
  {name:'Opal',draw:opal},
  {name:'Monolith',draw:monolith},
  {name:'Chrysalis',draw:chrysalis}
];
