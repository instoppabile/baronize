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

// The two fields slide in opposite directions. Removing the moving mask
// leaves a continuous engraving with no trace of the animal.
const phantom:Effect=(c,w,h,r,t,b,m,a,s,still)=>{
  const scale=min(w/310,r/100), hue=32+s*2;
  bloom(c,0,0,r*1.6,hue-34,.21);
  c.scale(scale,scale);
  const phase=s*6.4+t*1.6, bob=2*cos(2*phase);
  const field=(inside:boolean)=>{
    const g=c.createLinearGradient(-130,-70,120,65);
    g.addColorStop(0,ink(hue-48,inside?70:40));
    g.addColorStop(.52,ink(hue,inside?88:56));
    g.addColorStop(1,ink(hue+20,inside?65:35));
    c.strokeStyle=g;c.lineWidth=inside?2.45:1.15;
    c.globalAlpha=inside?1:.43;
    c.beginPath();
    const span=w/scale/2, height=h/scale;
    for(let x=-span-height*.25+(s*34%5)*(inside?1:-1);x<span+height*.25+6;x+=5){
      c.moveTo(x-height*.24,height);c.lineTo(x+height*.24,-height);
    }
    c.stroke();
  };
  field(false);
  if(still)return;
  c.translate(0,bob);
  c.beginPath();
  // Croup, withers, arched neck, ears and muzzle, clockwise.
  c.moveTo(-83,-12);
  c.bezierCurveTo(-78,-69,-24,-23,18,-41);
  c.bezierCurveTo(41,-46,46,-84,84,-68);
  c.lineTo(91,-81);c.lineTo(92,-68);c.lineTo(100,-76);c.lineTo(97,-63);
  c.bezierCurveTo(108,-59,108,-44,121,-32);
  c.quadraticCurveTo(122,-20,110,-22);
  c.lineTo(89,-36);c.quadraticCurveTo(73,-32,76,-47);
  c.bezierCurveTo(65,-40,69,-4,45,5);
  c.bezierCurveTo(6,23,-23,3,-50,5);
  c.quadraticCurveTo(-78,12,-83,-12);c.closePath();
  for(let i=0;i<9;i++){
    const y=-32+i*2.4, wave=sin(phase+i*.31)*7;
    c.moveTo(-71,y);c.bezierCurveTo(-96,y-29,-118,y+32+wave,-144+i*2,y+12+wave);
    c.bezierCurveTo(-114,y+40+wave,-94,y-18,-71,y+6);c.closePath();
    c.moveTo(81-i*4,-65+i*2);
    c.quadraticCurveTo(56-i*4,-81+i*3,35-i*4,-60+i*3+wave*.4);
    c.lineTo(72-i*4,-53+i*2);c.closePath();
  }
  // Opposite diagonal pairs share a stride. Hooves travel backwards
  // on the ground, then fold up under the knee during recovery.
  for(const front of [true,false])for(const side of [0,1]){
    const p=phase+side*PI+(front?0:PI),lift=max(0,sin(p));
    const x=front?39:-60, foot=x-35*cos(p), y=73-bob-30*lift;
    const knee=x-17*cos(p)+(front?14+17*lift:-15), ky=33-17*lift;
    c.moveTo(x-13,-15);c.lineTo(x+13,-15);
    c.quadraticCurveTo(x+12,9,knee+4,ky);
    c.lineTo(foot+2,y-9);c.lineTo(foot+9,y);c.lineTo(foot-3,y);
    c.lineTo(foot-4,y-8);c.lineTo(knee-5,ky+2);
    c.quadraticCurveTo(x-16,9,x-13,-15);c.closePath();
  }
  c.clip();c.translate(0,-bob);
  c.globalAlpha=1;c.fillStyle='#100914';c.fillRect(-160,-110,320,220);field(true);
};

// Tusi couples. Every pearl actually moves on a straight diameter.
const roulette:Effect=(c,w,h,r,t,b,m,a,s,still)=>{
  const R=r*.87, p=s+t*.5;
  bloom(c,0,0,r,218);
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
  bloom(c,0,0,r*.42,hue,.82);c.fillStyle='#fffade';pearl(c,0,0,r*(.085+.04*b));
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
    g.addColorStop(.53,'#08091c');g.addColorStop(1,ink(hue+u*85,36));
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

export const kineticScenes=[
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
