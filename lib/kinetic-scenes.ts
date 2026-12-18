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

// Two independently seeded strips share identical continuous scanlines.
// Only the motion of the glints carries the silhouette.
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
const phantom:Effect=(c,w,h,r,t,b,m,a,s)=>{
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
  field(strips[0],-travel);
  c.save();
  c.translate(0,bob);
  c.beginPath();
  // Croup, withers, arched neck, ears and muzzle, clockwise.
  c.moveTo(-83,-12);
  c.bezierCurveTo(-78,-69,-24,-23,18,-41);
  c.save();
  c.translate(reach,nod);
  c.bezierCurveTo(41,-46,50,-84,84,-68);
  c.lineTo(91,-81);c.lineTo(92,-68);c.lineTo(100,-76);c.lineTo(97,-63);
  c.bezierCurveTo(108,-59,108,-44,121,-32);
  c.quadraticCurveTo(122,-20,110,-22);
  c.lineTo(89,-36);c.quadraticCurveTo(73,-32,76,-47);
  c.restore();
  c.bezierCurveTo(65,-40+nod,69,-4,45,5);
  c.bezierCurveTo(6,23,-23,3,-50,5);
  c.quadraticCurveTo(-78,12,-83,-12);c.closePath();
  for(let i=0;i<9;i++){
    const y=-32+i*2.1, wave=sin(phase-i*.19)*6+3*sin(2*phase-i*.4);
    const root=3*sin(phase+.6), tip=wave+10*sin(phase-1.6)+8;
    c.moveTo(-71,y+6);c.bezierCurveTo(-94,y-14+root,-114,y+38+wave,-144+i*2,y+12+tip);
    c.bezierCurveTo(-114,y+29+wave,-96,y-22+root,-71,y);c.closePath();
    c.moveTo(81-i*4+reach,-65+i*2+nod);
    c.lineTo(72-i*4,-53+i*2);
    c.lineTo(35-i*4,-60+i*3+wave*.4);
    c.quadraticCurveTo(56-i*4,-81+i*3,81-i*4+reach,-65+i*2+nod);c.closePath();
  }
  // Diagonal pairs alternate. Each hoof travels at constant speed in
  // stance, with a brief suspension before the other pair lands.
  for(const front of [true,false])for(const side of [0,1]){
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
    c.moveTo(x-15,-16);c.lineTo(x+14,-16);
    c.quadraticCurveTo(x+15,0,elbow+8,9);
    c.lineTo(joint+4,jy-3);
    c.quadraticCurveTo(joint+6,jy,joint+4*nx,jy+4*ny);
    c.lineTo(ankle+3*nx,ay+3*ny);c.lineTo(ankle+4,ay-1);
    c.lineTo(foot+5,y-6);
    c.lineTo(foot+9,y-4*lift);c.lineTo(foot-3,y);
    c.lineTo(ankle-3,ay+2);
    c.lineTo(ankle-3*nx,ay-3*ny);c.lineTo(joint-4*nx,jy-4*ny);
    c.quadraticCurveTo(joint-6,jy,joint-4,jy-3);
    c.lineTo(elbow-8,10);
    c.quadraticCurveTo(x-16,3,x-15,-16);c.closePath();
  }
  c.clip();c.translate(0,-bob);
  field(strips[1],travel);
  c.restore();
  // Tint both textures in a single pass so the mask has no colour edge.
  c.globalCompositeOperation='multiply';
  c.fillStyle=ink(36+s*2,74);
  c.fillRect(-w/scale,-h/scale,2*w/scale,2*h/scale);
  c.globalCompositeOperation='source-over';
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
  c.rotate(s*.11);
  for(let j=0;j<68;j++){
    const v=j/67;
    c.strokeStyle=ink(175+s*2+115*v,55+27*cos(v*13+t),.44);
    c.lineWidth=max(.65,r*.004);c.beginPath();
    for(let i=0;i<=200;i++){
      const q=tau*i/200,d=r*(.56+.21*cos(q*3+t+v*3)+.09*sin(q*5-s)+.1*b);
      c.lineTo(d*cos(q)+r*.14*sin(q*2+v*4),d*sin(q)*(.7+.24*v));
    }
    c.closePath();c.stroke();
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
  c.rotate(-.43);
  for(let i=0;i<10;i++){
    c.rotate(.095+.07*sin(t*.4));
    const R=r*(.2+i*.08),q=t*3/(1+i*.36)+i*2.4;
    c.save();c.scale(1,.52);c.beginPath();c.arc(0,0,R,0,tau);
    c.strokeStyle=ink(hue+i*6,72,.43);c.lineWidth=max(1,r*.005);c.stroke();c.restore();
    const x=R*cos(q),y=.52*R*sin(q);
    bloom(c,x,y,r*.13,hue+i*6,.6);
    c.fillStyle=ink(hue+i*6,84);pearl(c,x,y,r*(.016+.014*(i%3)));
  }
  bloom(c,0,0,r*.42,hue,.82);c.fillStyle=ink(hue,94);pearl(c,0,0,r*(.085+.04*b));
};

const opal:Effect=(c,w,h,r,t,b,m,a,s)=>{
  c.globalCompositeOperation='lighter';
  for(let i=0;i<32;i++){
    const q=i*2.4+s*.14,d=r*(.62+.19*cos(i+t*.45));
    const x=d*cos(q),y=d*sin(q),R=r*(.07+.15*(.5+.5*sin(i*7+t))+.04*m);
    const hue=165+s*4+i*5,g=c.createRadialGradient(x,y,0,x,y,R);
    g.addColorStop(0,ink(hue,34,.02));g.addColorStop(.84,ink(hue,46,.13));
    g.addColorStop(.97,ink(hue+60,65,.57));g.addColorStop(1,ink(hue,60,0));
    c.fillStyle=g;pearl(c,x,y,R);bloom(c,x-R*.57,y-R*.68,R*.24,hue,.9);
  }
};

const monolith:Effect=(c,w,h,r,t,b,m,a,s)=>{
  const hue=215+35*sin(s*.12);
  bloom(c,0,0,r*1.5,hue,.37);
  for(let i=0;i<45;i++){
    const u=i/44,x=(u-.5)*r*1.6,y=r*(.21+(.46+.22*b)*(.5+.5*cos(u*8-t))+.07*sin(i*.7+t));
    const g=c.createLinearGradient(0,-y,0,y);
    g.addColorStop(0,ink(hue+u*85,86));g.addColorStop(.07,ink(hue+u*85,55));
    g.addColorStop(.53,ink(hue+20,6));g.addColorStop(1,ink(hue+u*85,36));
    c.fillStyle=g;c.fillRect(x,-y,r*.031,2*y);
    c.fillStyle=ink(hue,88);c.fillRect(x,-y,r*.031,max(1,r*.007));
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
  // A mirrored bank of segmented meters with floating peak markers.
  const dx=min(w*.019,r*.064);
  for(let i=-22;i<=22;i++){
    const u=Math.abs(i)/22, level=u<.33?b:u<.68?m:a;
    const n=Math.floor(3+22*(.25+.75*level)*(.72+.28*cos(i*.53-3*t))* (1-.32*u));
    for(let j=0;j<=n+2;j++){
      if(j===n || j===n+1)continue;
      c.fillStyle=ink(hue+u*85+j*2,j>n?88:52+j);
      for(const sign of [-1,1])c.fillRect((i-.38)*dx,sign*(j+.65)*r*.034,.76*dx,sign*r*.025);
    }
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
  for(let i=0;i<230;i++){
    const z=((i*.618+s*.28)%1), hue=185+2*s+z*85;
    const x=r*(.48-2*z), y=r*(.13*sin(t-z*6)+z*(.36+.2*m)*sin(i*31));
    c.strokeStyle=ink(hue,72,(1-z)*.64);c.lineWidth=r*(.002+.004*(i%3));
    c.beginPath();c.moveTo(x,y);c.lineTo(x-r*z*.18,y+r*z*.05*cos(i));c.stroke();
  }
  const y=r*.13*sin(t);
  bloom(c,r*.48,y,r*(.44+.25*b),185+2*s,.85);
  c.fillStyle='white';pearl(c,r*.48,y,r*(.05+.04*b));
};

const pulsar:Effect=(c,w,h,r,t,b,m,a,s)=>{
  c.rotate(.38+.18*sin(s*.3));
  const hue=246+s*1.5;
  c.globalCompositeOperation='lighter';
  for(let i=0;i<48;i++){
    const u=i/48;
    c.strokeStyle=ink(hue+90*u,65,.2+.2*m);c.lineWidth=r*.004;
    c.beginPath();c.ellipse(0,0,r*(.23+.72*u),r*(.06+.19*u),.12*sin(t+u*5),0,tau);c.stroke();
    for(const sign of [-1,1]){
      const z=(u+s*.56)%1;
      c.fillStyle=ink(hue+70,78,1-z);
      pearl(c,r*z*.09*sin(i*31+t),sign*r*z,r*.018*(1-z));
    }
  }
  bloom(c,0,0,r*(.4+b*.38),hue,.9);
  c.fillStyle='white';pearl(c,0,0,r*.092);
};

const lace:Effect=(c,w,h,r,t,b,m,a,s)=>{
  c.rotate(s*.055);c.globalCompositeOperation='lighter';
  for(let i=0;i<24;i++){
    c.rotate(tau/24);
    for(let k=0;k<5;k++){
      const d=r*(.8+.08*b+.06*sin(t+k*.8)), l=r*(.1+.08*cos(t*.6+k));
      c.strokeStyle=ink(25+s*2+k*12,68,.46);c.lineWidth=r*.003;
      c.beginPath();c.moveTo(0,r*.12);
      c.bezierCurveTo(l,r*.47,-l,d,0,d);
      c.bezierCurveTo(l,d,-l,r*.47,0,r*.12);c.stroke();
    }
    c.fillStyle=ink(42+s*2,85);pearl(c,0,r*.96,r*(.006+.009*a));
  }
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
  const beads=[];
  for(let i=0;i<360;i++){
    const u=tau*i/360, v=2*u+s*.28, d=.57+.24*cos(3*u+t*.36);
    const y=d*sin(v), z=.31*sin(3*u+t*.36), tilt=.8*sin(s*.24);
    beads.push({x:d*cos(v),y:y*cos(tilt)-z*sin(tilt),z:y*sin(tilt)+z*cos(tilt),u});
  }
  beads.sort((p,q)=>p.z-q.z);
  for(const p of beads){
    const size=r*(.054+.024*p.z+.016*b), hue=195+2*s+64*sin(p.u*3-t);
    c.fillStyle=ink(hue,38+25*p.z);pearl(c,p.x*r,p.y*r,size);
    c.fillStyle=ink(hue,74+20*p.z);pearl(c,p.x*r-size*.32,p.y*r-size*.32,size*.33);
  }
};

const moire:Effect=(c,w,h,r,t,b,m,a,s,still)=>{
  c.lineWidth=r*.006;
  for(let k=0;k<2;k++){
    const x=still?0:(k?1:-1)*r*(.14+.07*b)*sin(s*.85);
    c.strokeStyle=ink(185+65*k+s*2,72,.72);
    c.beginPath();
    for(let j=1;j<=54;j++){
      const d=r*j*.014;c.moveTo(x+d,0);c.arc(x,0,d,0,tau);
    }
    c.stroke();
  }
};

const vortex:Effect=(c,w,h,r,t,b,m,a,s,still)=>{
  // Staggering successive rings creates spirals from independent sectors.
  for(let j=0;j<16;j++){
    const d=r*(.1+j*.052);
    const offset=still?0:s*.32+j*.18*sin(t*.4);
    for(let i=0;i<24;i++){
      const u=tau*i/24+offset;
      c.fillStyle=ink(28+s*2+j*3,62+14*sin(j*.7-t));
      c.beginPath();c.arc(0,0,d,u,u+.13);c.arc(0,0,d+r*.049,u+.13,u,true);c.fill();
    }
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
  {name:'Phantom Trot',draw:phantom},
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
