const {sin,cos,PI,min,max,sqrt}=Math;
const tau=2*PI;
type Brush=CanvasRenderingContext2D;
type Effect=(c:Brush,w:number,h:number,r:number,t:number,b:number,m:number,a:number,s:number,still:boolean,music?:import('./music.ts').Music)=>void;
const ink=(h:number,l=65,a=1)=>'hsla('+h+',93%,'+l+'%,'+a+')';
function pearl(c:Brush,x:number,y:number,r:number){
  c.beginPath();c.arc(x,y,r,0,tau);c.fill();
}
function bloom(c:Brush,x:number,y:number,r:number,h:number,power=.3){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,ink(h,55,power));g.addColorStop(1,ink(h,35,0));
  c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
}

// Bake the canvas background into the dots so clipped samples replace, never add to, the field.
function dotTile(){
  const tile=document.createElement('canvas');
  tile.width=tile.height=768;
  const g=tile.getContext('2d')!;
  g.fillStyle='#04050b';g.fillRect(0,0,tile.width,tile.height);
  let seed=137;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  const hues=[174,214,267,326];
  for(let i=0;i<6200;i++){
    const x=768*rand(),y=768*rand(),radius=1.6+4.4*rand()**1.5;
    g.fillStyle=ink(hues[Math.floor(rand()*hues.length)],38+rand()*43,.46+rand()*.48);
    for(const dx of x<6?[0,768]:x>762?[0,-768]:[0])
      for(const dy of y<6?[0,768]:y>762?[0,-768]:[0])
        pearl(g,x+dx,y+dy,radius);
  }
  return tile;
}

// Hoof positions traced in the reference sheet's first cell coordinates.
// Near/far hind, near/far fore. Interpolate through the last-to-first seam.
const stride=[
  [90,191,68,181,285,180,275,166],[76,190,73,183,286,174,268,168],
  [75,190,86,181,280,174,253,167],[100,187,86,188,238,174,209,166],
  [137,184,111,190,218,162,192,168],[150,191,142,181,178,180,175,161],
  [173,191,161,182,201,180,193,162],[183,186,171,179,187,177,184,156],
  [174,181,169,170,176,178,179,154],[167,180,163,168,170,177,174,151],
  [163,179,155,168,166,178,170,152],[162,178,155,166,163,177,169,150],
  [162,180,152,169,190,170,183,153],[145,181,171,174,226,157,208,156],
  [98,180,138,174,245,153,222,155],[67,178,90,175,279,162,232,156],
  [59,171,75,167,278,169,256,178],[45,164,64,160,272,177,262,177],
  [52,182,71,175,275,191,252,198],[54,178,70,173,268,191,231,198],
  [57,175,73,180,262,191,225,198],[64,190,83,179,278,182,223,198],
  [82,198,105,196,280,181,233,196],[70,194,103,198,278,188,262,184]
];
// One body pose per cell: lift, poll pitch, reach, rump shift, shoulder shift, tail lift.
const bodyPoses=[
  [0,0,0,0,0,0],[0,-1,1,1,1,1],[-1,-1,2,2,2,3],[-1,0,2,4,3,5],
  [-2,1,1,6,3,6],[-2,1,0,8,2,5],[-3,0,-1,9,1,4],[-5,1,-2,10,0,1],
  [-8,3,-3,11,-2,-2],[-9,4,-4,12,-3,-5],[-10,5,-4,13,-4,-7],[-10,5,-4,13,-4,-8],
  [-9,4,-3,12,-3,-8],[-7,3,-2,9,-2,-6],[-5,2,0,6,0,-4],[-3,1,2,2,2,-1],
  [-1,0,4,-2,4,2],[0,-1,5,-4,5,4],[1,-1,5,-5,5,5],[2,0,4,-5,4,5],
  [3,1,3,-4,3,4],[3,2,2,-3,2,3],[2,2,1,-2,1,2],[1,1,0,-1,0,1]
];
// Smooth isolated tracking jumps in the feet, including across the loop seam.
const gallopPoses=stride.map((feet,i)=>feet.map((x,j)=>{
  const at=(d:number)=>stride[(i+d+stride.length)%stride.length][j];
  return (at(-2)+4*at(-1)+6*x+4*at(1)+at(2))/16;
}).concat(bodyPoses[i]));
let dots:HTMLCanvasElement|undefined;
const galoppo:Effect=(c,w,h,r,t,b,m,a,s,_still,music)=>{
  const tile=dots||(dots=dotTile());
  const scale=min(w/310,r/90);
  const clock=music?music.beats*.5:s*1.04+t*.065;
  const phase=clock*tau;
  // Keep the displacement per frame close to the finer dot spacing.
  const travel=s*39+t*7+.32*a*sin(s*32)+.45*m*sin(s*7);
  const grain=.08;
  c.scale(scale,scale);
  const pattern=c.createPattern(tile,'repeat')!;
  // A reflected sample of the same texture has identical density and brightness.
  // Offset the rows so the two flows never synchronise across the whole figure.
  function field(direction:number){
    c.save();
    c.translate((direction*travel)%(tile.width*grain),direction>0?tile.height*grain*.37:0);
    c.scale(grain,-direction*grain);
    c.fillStyle=pattern;
    const dx=w/(2*scale*grain)+tile.width,dy=h/(scale*grain)+tile.height;
    c.fillRect(-dx,-dy,2*dx,2*dy);
    c.restore();
  }
  field(-1);
  const frame=(clock%1)*stride.length,index=Math.floor(frame);
  // Periodic cubic B-spline keeps both velocity and acceleration continuous.
  const f=frame-index,n=stride.length,g=1-f;
  const pose=gallopPoses[index].map((p,i)=>{
    const prev=gallopPoses[(index+n-1)%n][i];
    const q=gallopPoses[(index+1)%n][i];
    const next=gallopPoses[(index+2)%n][i];
    return (prev*g**3+p*(4-6*f*f+3*f**3)+q*(4-6*g*g+3*g**3)+next*f**3)/6;
  });
  const [bob,nod,reach,rump,shoulder,tail]=pose.slice(8);
  c.save();
  c.translate(-160,-121+bob);
  c.beginPath();
  c.moveTo(117+rump,123);
  c.bezierCurveTo(109+rump,103,130+rump,89,158+rump*.65,96);
  c.bezierCurveTo(217+shoulder,112,213+reach,62+nod,256+reach,55+nod);
  c.save();
  c.translate(reach,nod);
  c.quadraticCurveTo(257,49,263,44);
  c.quadraticCurveTo(265,50,263,56);
  c.lineTo(266,57);c.lineTo(272,47);
  c.quadraticCurveTo(273,55,270,61);
  c.quadraticCurveTo(277,66,277,72);
  c.bezierCurveTo(279,79,284,83,289,90);
  c.quadraticCurveTo(293,95,287,99);
  c.lineTo(284,98);c.quadraticCurveTo(281,103,277,98);
  c.lineTo(275,94);c.lineTo(267,87);
  c.quadraticCurveTo(258,88,255,80);
  c.restore();
  c.quadraticCurveTo(246+reach,83+nod,239+shoulder,111);
  c.bezierCurveTo(247+shoulder,141,203+shoulder,146,170,133+2*cos(phase));
  c.quadraticCurveTo(156,127,146+rump,137);
  c.quadraticCurveTo(121+rump,155,117+rump,123);
  c.closePath();
  // Keep the winding clockwise where the locks overlap the neck and rump.
  for(let i=0;i<7;i++){
    const wave=sin(phase-i*.55),y=46+i*6+5*wave;
    const root=256+reach-i*6,crest=57+nod+i*4.4;
    c.moveTo(root,crest);
    c.lineTo(root-5,crest+6);
    c.bezierCurveTo(225-i*4,40+i*7+nod,210-i*4,y+23,182-i*3,y);
    c.bezierCurveTo(208-i*4,y+13,223-i*4,34+i*7+nod,root,crest);
    c.closePath();
    const end=116-tail+i*6+9*cos(phase-i*.45);
    c.moveTo(129+rump,103);
    c.lineTo(124+rump,111);
    c.bezierCurveTo(91,91+i*6+wave*5,85,end-6,29+i*4,end);
    c.bezierCurveTo(80,end-14,89,84+i*6+wave*5,129,103);
    c.closePath();
  }
  // Taper each limb along its own axis, including the pastern and hoof.
  function segment(x:number,y:number,u:number,v:number,from:number,to:number){
    const angle=Math.atan2(v-y,u-x),dx=sin(angle),dy=-cos(angle);
    c.moveTo(x+dx*from,y+dy*from);
    c.lineTo(u+dx*to,v+dy*to);
    c.lineTo(u-dx*to,v-dy*to);
    c.lineTo(x-dx*from,y-dy*from);
    c.closePath();
  }
  for(let i=0;i<4;i++){
    const hind=i<2,offset=i%2?4:-4;
    const x=(hind?137+rump:219+shoulder)+offset,y=118;
    const u=x+(pose[i*2]-x)*(1+.055*b),v=pose[i*2+1]-bob;
    // Ease into full extension instead of snapping the joint straight.
    const slack=80**2-(u-x)**2-(v-y)**2;
    const bend=.41*sqrt((slack+sqrt(slack*slack+1050**2))*.5);
    const k=(x+u)/2+(hind?-bend:bend),l=(y+v)/2+4;
    const angle=Math.atan2(v-l,u-k);
    const ankleX=u-8*cos(angle),ankleY=v-8*sin(angle);
    const jointX=x+(k-x)*.47+(hind?7:-5),jointY=y+(l-y)*.57;
    segment(x,y,jointX,jointY,11,7);
    segment(jointX,jointY,k,l,7,3.8);
    segment(k,l,ankleX,ankleY,3,1.9);
    segment(ankleX,ankleY,u,v,2.4,1.8);
    segment(u,v,u+5*cos(angle),v+5*sin(angle),2.2,3.6);
    for(const [px,py,radius] of [[jointX,jointY,7],[k,l,3.8],[ankleX,ankleY,3]]){
      c.moveTo(px+radius,py);c.arc(px,py,radius,0,tau);c.closePath();
    }
  }
  c.restore();
  c.clip();
  field(1);
};

// Tusi couples. Every pearl actually moves on a straight diameter.
const roulette:Effect=(c,w,h,r,t,b,m,a,s,still,music)=>{
  const R=r*(.83+.065*m), p=s+t*.5+.95*(music?.drive??0);
  const hue=192+(s*6)%360,beat=music?.beats??s*2;
  bloom(c,0,0,r,hue+26);
  for(let i=0;i<24;i++){
    const q=i*PI/24, x=R*cos(q),y=R*sin(q);
    c.strokeStyle=ink(hue+i*3,65,still?.5:.13);
    c.lineWidth=max(.7,r*.003);c.beginPath();c.moveTo(-x,-y);c.lineTo(x,y);c.stroke();
  }
  if(still)return;
  c.globalCompositeOperation='lighter';
  // A slow counter-rotating dial. The travelling highlight crosses a sector per beat.
  const rim=r*.94;
  for(let i=0;i<12;i++){
    const q=(i-beat/4)*tau/12;
    const shine=(.5+.5*cos((i-beat)*tau/12))**12;
    const tone=hue+36+58*sin(i*tau/12);
    c.strokeStyle=ink(tone,68,.24+.54*shine);
    c.lineWidth=max(.8,r*(.003+.005*shine));
    c.beginPath();c.arc(0,0,rim,q+.025,q+tau/12-.025);c.stroke();
    c.fillStyle=ink(tone,82,.6+.4*shine);
    pearl(c,rim*cos(q),rim*sin(q),r*(.007+.006*shine));
    for(let j=1;j<4;j++){
      const angle=q+j*tau/48;
      pearl(c,rim*cos(angle),rim*sin(angle),max(.6,r*.0026));
    }
  }
  // The sliding lights lie on a rolling circle. Trace its recent positions.
  for(let j=0;j<5;j++){
    const angle=p-j*.105;
    c.strokeStyle=ink(hue+42+j*12,72,.25/(1+j));
    c.lineWidth=max(.7,r*.0035);
    c.beginPath();c.arc(R*.5*cos(angle),R*.5*sin(angle),R*.5,0,tau);c.stroke();
  }
  for(let i=0;i<24;i++){
    const q=i*PI/24,d=R*cos(p-q),x=d*cos(q),y=d*sin(q);
    const tone=hue+i*3;
    const tail=R*cos(p-q-.32);
    const trail=c.createLinearGradient(tail*cos(q),tail*sin(q),x,y);
    trail.addColorStop(0,ink(tone,64,0));
    trail.addColorStop(1,ink(tone,72,.62));
    c.strokeStyle=trail;c.lineWidth=max(1,r*.009);
    c.beginPath();c.moveTo(tail*cos(q),tail*sin(q));c.lineTo(x,y);c.stroke();
    bloom(c,x,y,r*(.11+.055*a),tone,.5);
    c.fillStyle=ink(tone,78);pearl(c,x,y,r*(.024+b*.012));
  }
};

// Orthographic projection, equal brightness on both sides for reversible depth.
const parallax:Effect=(c,w,h,r,t,b,m,a,s,still)=>{
  const p=.55*s+.4*t,R=r*(.72+.08*b);
  const hue=280+(s*6)%360;
  bloom(c,0,0,r*1.35,hue);
  c.rotate(.28*sin(s*.4));
  // Diffuse light around the limb, leaving the centre clear.
  c.globalCompositeOperation='lighter';
  for(let i=0;i<12;i++){
    const angle=i*tau/12+s*.084+.13*sin(i*31+s*.19);
    const orbit=r*(.78+.07*cos(i*13+s*.24));
    const width=r*(.37+.11*sin(i*47+s*.28));
    bloom(c,orbit*cos(angle),orbit*sin(angle),width,hue+65*sin(angle),
      .064+.027*sin(i*19+s*.35)+.014*b);
  }
  // Slow, staggered grains drift away from the surface at different depths.
  for(let i=0;i<96;i++){
    const depth=(i*.618033989)%1;
    const age=(i*.754877666+s*(.034+.046*depth))%1;
    const angle=i*2.39996323+s*(.036+.074*depth)+.13*sin(i+age*tau);
    const d=r*(.75+age*(.48+.85*depth));
    c.fillStyle=ink(hue+65*sin(angle),81,sin(PI*age)**2*(.22+.42*depth+.09*a));
    pearl(c,d*cos(angle),d*sin(angle),max(.55,r*(.0013+.0025*depth)));
  }
  c.globalCompositeOperation='source-over';
  for(let i=0;i<1300;i++){
    const y=i/650-1,u=(i*.618033989%1);
    const angle=u*tau+p+.23*m*cos(y*PI),ring=sqrt(1-y*y);
    const x=still?2*u-1:sin(angle)*ring,z=still?0:cos(angle)*ring;
    c.fillStyle=ink(hue+y*65,74+9*z,.71+.27*z);
    pearl(c,x*R,y*R,max(.75,r*(.005+.002*a)*(1+.24*z)));
  }
};

const platinum:Effect=(c,w,h,r,t,b,m,a,s)=>{
  c.globalCompositeOperation='lighter';
  const hue=201+29*sin(tau*s/34),phase=t*.62;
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

const dunes:Effect=(c,w,h,r,t,b,m,a,s,_still,music)=>{
  const hue=14+22*sin(s*.09);
  bloom(c,0,-r*.25,r*1.6,hue,.68);
  c.fillStyle=ink(hue+25,82);pearl(c,0,-r*.27,r*(.32+b*.04));
  for(let i=0;i<32;i++){
    const v=i/31;
    const wave=.085*b*sin((music?.beats??t)*tau-v*8);
    c.beginPath();
    for(let j=0;j<=96;j++){
      const x=j/96-.5;
      c.lineTo(x*w,r*(.02+v+wave+(.14+.065*m)*sin(x*9+t+v*6)+.07*cos(x*17-s*.4+v*5)));
    }
    c.lineTo(w,h*2);c.lineTo(-w,h*2);c.closePath();
    c.fillStyle=ink(hue-65*v,4+19*(1-v));c.fill();
    c.strokeStyle=ink(hue-45*v,62,.64-v*.5);c.lineWidth=1;c.stroke();
    if(i%3===0){
      c.fillStyle=ink(hue+20,80,.08+.65*a);
      for(let j=0;j<14;j++){
        const x=((j*.618+i*.171+s*.035)%1)-.5;
        const y=.02+v+wave+(.14+.065*m)*sin(x*9+t+v*6)+.07*cos(x*17-s*.4+v*5);
        pearl(c,x*w,r*(y-(.04+.14*a)*(.5+.5*sin(j*9+s*3))),.6+a);
      }
    }
  }
};

const chiffon:Effect=(c,w,h,r,t,b,m,a,s)=>{
  c.globalCompositeOperation='lighter';
  for(let i=0;i<84;i++){
    const u=i/83-.5,y=u*r, f=sin(t+u*3)+.19*m*sin(u*13+s*2);
    // Let the warm colour wave travel across the folds from rose to gold.
    const hue=370+42*sin(tau*s/32+u*1.65);
    c.strokeStyle=ink(hue,66+22*a,.23+.24*a*(.5+.5*cos(u*32-t*5)));c.lineWidth=max(.7,r*.005);
    c.beginPath();c.moveTo(-w*.5,y+r*.3*sin(s*.6));
    c.bezierCurveTo(-w*.21,r*(f*1.5+u),-r*.4,-r*(1+b)*cos(t+u),0,y*.3);
    c.bezierCurveTo(r*.4,r*(1+b)*cos(t+u),w*.21,-r*(f*1.5+u),w*.5,-y-r*.3*sin(s*.6));c.stroke();
  }
};

const orrery:Effect=(c,w,h,r,t,b,m,a,s,_still,music)=>{
  const hue=40+s*2;
  const inner=.32*r, outer=.58*max(w,h);
  const flatten=max(.52,.98*min(w,h)/max(w,h));
  c.rotate((h>w?PI/2:0)-.36+.14*sin(t*.4));
  for(let i=0;i<10;i++){
    c.rotate(.065+.025*sin(t*.4));
    const R=inner+(outer-inner)*i/9,q=(t*3+1.6*(music?.drive??0)+.16*m)/(1+i*.36)+i*2.4;
    c.save();c.scale(1,flatten);c.beginPath();c.arc(0,0,R,0,tau);
    c.strokeStyle=ink(hue+i*6,72,.43);c.lineWidth=max(1,r*.005);c.stroke();c.restore();
    const x=R*cos(q),y=flatten*R*sin(q);
    bloom(c,x,y,r*(.13+.095*a),hue+i*6,.48+.4*a);
    c.fillStyle=ink(hue+i*6,84);pearl(c,x,y,r*(.016+.014*(i%3)));
  }
  bloom(c,0,0,r*.42,hue,.82);c.fillStyle=ink(hue,94);pearl(c,0,0,r*(.085+.04*b+.034*(music?.kick??0)));
};

function opalBubble(initial=false){
  const life=8+Math.random()*12;
  const giant=Math.random()<.055;
  const size=giant?.42+.33*Math.random():.014+.19*Math.random()**2;
  return {life,age:initial?life*.32:.12,palette:Math.floor(Math.random()*3),
    u:(Math.random()-.5)*(giant?.77:1),v:(Math.random()-.5)*(giant?.7:1),phase:Math.random()*tau,
    size,growTime:life*(.38+.6*Math.random()),burst:-1,x:0,y:0,radius:0};
}
// Body and rim hues for water opal, lavender and rose gold.
const opalPalettes=[[174,195],[252,282],[332,378]];
const opalFields=new WeakMap<Brush,{last:number,time:number,level:number,from:number,target:number,start:number,duration:number,hold:number,bubbles:ReturnType<typeof opalBubble>[]}>();
const opal:Effect=(c,w,h,r,t,b,m,a,s,still)=>{
  c.globalCompositeOperation='lighter';
  const shift=(s%180)*2;
  const count=min(88,Math.ceil(40*max(w,h)/max(1,min(w,h))));
  const level=.8*b+.2*m;
  let field=opalFields.get(c);
  if(!field || s<field.last){
    field={last:s,time:0,level,from:1,target:count,start:0,duration:32+Math.random()*16,
      hold:4+Math.random()*5,bubbles:[opalBubble(true)]};
    opalFields.set(c,field);
  }
  const dt=still?0:min(.1,s-field.last);
  field.last=s;
  field.time+=dt;
  // Slow suspended dust behind the bubbles, distinct from the short burst spray.
  c.save();
  c.fillStyle=ink(174+shift,82);
  for(let i=0;i<count*3;i++){
    const seed=i*2.39996323,depth=(i*.754877666)%1;
    const rise=(i*.56984029+field.time*(.006+.012*depth))%1;
    const x=w*((i*.61803399)%1-.5)+r*.046*sin(seed+field.time*.32);
    const y=h*(.5-rise);
    const glow=.5+.5*sin(seed*13+field.time*(.6+depth));
    c.globalAlpha=(.15+.32*glow+.08*a)*min(1,rise*12,(1-rise)*12);
    pearl(c,x,y,max(.6,r*.0018)*(1+1.35*depth**3));
  }
  c.restore();
  const hit=dt>0 && level>field.level+.045;
  field.level+=(level-field.level)*(1-Math.exp(-dt*9));
  const bubbles=field.bubbles;
  if(field.from===1)field.target=count;
  if(field.time>=field.start+field.duration+field.hold){
    field.from=min(count,field.target);
    field.target=5+Math.floor(Math.random()*(count-4));
    field.start=field.time;
    field.duration=9+Math.random()*15;
    field.hold=3+Math.random()*8;
  }
  const progress=min(1,(field.time-field.start)/field.duration);
  const desired=min(count,Math.round(field.from+(field.target-field.from)*progress*progress*(3-2*progress)));
  // Keep the spray alive independently of the number of intact bubbles.
  let live=0,swelling=0;
  for(const p of bubbles){
    if(p.burst<0)live++;
    else if(p.age+dt-p.burst<.09)swelling++;
  }
  if(dt)while(live+swelling<desired){
    bubbles.push(opalBubble());
    live++;
  }
  for(let i=0;i<bubbles.length;i++){
    const p=bubbles[i];
    p.age+=dt;
    if(p.age<0)continue;
    const palette=opalPalettes[p.palette];
    const hue=palette[0]+shift, rim=palette[1]+shift;
    // Wait for a rising beat, with a timed swell during quiet passages.
    if(p.burst<0 && dt && (live>desired || (p.age>=p.life && (hit || p.age>p.life+2)))){
      p.burst=p.age;
      live--;
    }
    const elapsed=p.age-p.burst;
    if(p.burst>=0 && elapsed>=.09){
      const d=elapsed-.09;
      if(d>=1.15){bubbles.splice(i--,1);continue;}
      const n=12+Math.floor(p.size*110);
      for(let j=0;j<n;j++){
        const angle=p.phase+tau*j/n+.12*sin(j*91);
        const progress=min(1,d/(.72+.43*cos(j*37)));
        const distance=p.radius+(p.radius*.55+r*.04)*(1-Math.exp(-5*d))*(1+.55*sin(j*73));
        c.globalAlpha=(1-progress)**2;
        c.fillStyle=ink(rim,85,.88);
        pearl(c,p.x+distance*cos(angle),p.y+distance*sin(angle)+r*.05*d*d,
          max(.65,r*.003)*(1+.5*cos(j*47)));
      }
      continue;
    }
    const fade=min(1,p.age/1.6);
    c.globalAlpha=fade*fade*(3-2*fade);
    // A shared breeze carries the bubbles, with slower drift for larger films.
    const time=field.time, q=p.phase+time*(.54-.28*p.size+.13*p.v);
    const breeze=.075*sin(time*.34+2*p.v);
    const x=p.x=w*p.u*.91+r*(breeze+.114*cos(q)+.031*sin(2.17*q));
    const rise=p.age/p.life;
    const y=p.y=h*(.34+.32*p.v-(.63+.1*cos(p.phase))*rise)
      +r*(.043*sin(1.47*q)+.016*cos(q*2.6));
    const swell=p.burst<0?0:.14*elapsed/.09;
    const growth=min(1,p.age/p.growTime);
    const radius=.009+(p.size-.009)*growth*growth*(3-2*growth);
    const R=p.radius=max(2,r*radius*(1+.026*sin(p.phase+t)+.075*field.level+swell));
    c.save();
    c.translate(x,y);
    const stretch=1+(.022+.026*field.level)*sin(2.3*q+t*.42);
    c.rotate(.24*sin(q));
    c.scale(stretch,1/stretch);
    const g=c.createRadialGradient(0,0,0,0,0,R);
    g.addColorStop(0,ink(hue,82,.008));
    g.addColorStop(.72,ink(hue,65,.036));
    g.addColorStop(.9,ink(hue,72,.12));
    g.addColorStop(.976,ink(rim,80,R<12?.65:.31));
    g.addColorStop(1,ink(rim,90,0));
    c.fillStyle=g;pearl(c,0,0,R);
    if(R>=9){
      // Thin-film colour shifts around the rim, independently of the light source.
      const angle=q*.73+.32*sin(q*1.6);
      const dx=R*cos(angle),dy=R*sin(angle);
      const film=c.createLinearGradient(-dx,-dy,dx,dy);
      film.addColorStop(0,ink(hue-49,70,.84));
      film.addColorStop(.23,ink(hue,78,.36));
      film.addColorStop(.51,ink(rim+76,64,.18));
      film.addColorStop(.78,ink(rim+122,76,.58));
      film.addColorStop(1,ink(rim,84,.86));
      const arc=(radius:number,start:number,end:number,width:number)=>{
        c.beginPath();c.arc(0,0,R*radius,start,end);
        c.lineWidth=max(.7,R*width);c.stroke();
      };
      c.strokeStyle=film;
      arc(.985,0,tau,.018);
      c.lineCap='round';
      arc(.908,angle-.66,angle+.66,.042);
      if(R>22){
        arc(.86,angle+2.55,angle+3.68,.016);
        c.strokeStyle=ink(rim,92,.42);
        arc(.94,.54,1.52,.012);
      }
      c.strokeStyle='rgba(255,255,255,.82)';
      arc(.815,3.83,4.27,.048);
      arc(.837,4.39,4.49,.027);
      pearl(c,-R*.69,-R*.37,max(.8,.037*R));
    }
    c.restore();
  }
};

const monolith:Effect=(c,w,h,r,t,b,m,a,s,_still,music)=>{
  const hue=215+35*sin(s*.12);
  const dx=w*.89/45,bar=dx*.79;
  bloom(c,0,0,r*1.5,hue,.37);
  for(let j=0;j<320;j++){
    const u=(j*.61803399)%1,side=j%2?1:-1;
    const p=(j*.42371+t*(.065+.045*sin(j*9)))%1;
    const x=(u-.5)*w*.96+r*.036*sin(j+t*.56+p*5);
    const y=r*(.16+p*.97+.11*sin(j*73+t*.34));
    const size=max(.55,r*.0024)*(.8+.55*cos(j*57));
    const light=sin(PI*p)*(.5+.18*sin(j+t*2)+.22*a);
    const tint=hue+85*u;
    if(j%9===0)bloom(c,x,y,size*6,tint,light*.24);
    c.fillStyle=ink(tint,78,light);pearl(c,x,y,size);
  }
  for(let i=0;i<45;i++){
    const u=i/44,x=(i-22)*dx-bar/2,y=r*(.13+.62*(music?.columns[i]??b)+.06*(1+cos(u*8-t))+.07*m);
    const g=c.createLinearGradient(0,-y,0,y);
    g.addColorStop(0,ink(hue+u*85,86));g.addColorStop(.07,ink(hue+u*85,55));
    g.addColorStop(.53,ink(hue+20,6));g.addColorStop(1,ink(hue+u*85,36));
    c.fillStyle=g;c.fillRect(x,-y,bar,2*y);
    c.fillStyle=ink(hue+u*85,88);c.fillRect(x,-y,bar,max(1,r*.007));
  }
};

const chrysalis:Effect=(c,w,h,r,t,b,m,a,s,_still,music)=>{
  c.rotate(s*.09);
  for(let i=377;i>0;i--){
    const u=sqrt(i/377),q=i*2.39996323+.48*sin(6*u-t)+.21*m*sin(9*u-t*2);
    c.save();c.rotate(q);c.translate(r*u*.87,0);c.rotate(.7*sin(u*5+t));
    const d=r*(.016+u*.068)*(1+.25*b+.25*b*cos(u*9-(music?.beats??t)*tau));
    c.fillStyle=ink(95+s*3+u*115,72-u*36+14*a,.85);
    c.beginPath();c.moveTo(-d,0);c.quadraticCurveTo(0,-d,d,0);c.quadraticCurveTo(0,d*.42,-d,0);c.fill();
    c.restore();
  }
};

const cascade:Effect=(c,w,h,r,t,b,m,a,s)=>{
  const hue=185+s*2;
  bloom(c,0,0,r,hue,.17);
  const dx=w*.89/63,width=dx*.56;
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

const fibre:Effect=(c,w,h,r,t,b,m,a,s,_still,music)=>{
  c.globalCompositeOperation='lighter';
  for(let i=0;i<64;i++){
    const u=i/63, phase=u*4+t*.6, hue=320+s*2+u*68;
    c.strokeStyle=ink(hue,60,.18+.18*m);
    c.lineWidth=r*(.002+.003*u);
    c.beginPath();
    for(let j=-64;j<=64;j++){
      const x=j/64, y=sin(x*4+phase)*(.28+.14*b)+cos(7*x-t+u)*.18+u*.44-.22;
      c.lineTo(x*w/2,r*y);
      if(j===Math.floor(128*((s*.16+(music?.drive??0)*.16+i*.618)%1))-64){
        c.fillStyle=ink(hue,82,.55+.45*a);const size=r*(.009+.016*a+.016*(music?.attack??0));c.fillRect(x*w/2,r*y,size,size);
      }
    }
    c.stroke();
  }
};

const fjord:Effect=(c,w,h,r,t,b,m,a,s)=>{
  // The centre of the distant ridge is y=0. Park the whole disc below it.
  const cycle=s%101;
  const altitude=.5+.5*cos(PI*min(36,cycle,max(0,77-cycle))/36);
  const daylight=min(1,altitude*3);
  // Hold the sun high for 24 seconds while morning turns into evening.
  const dawn=cycle>=77 ? .5+.5*cos(PI*(cycle-77)/24) :
    .5-.5*cos(PI*min(1,max(0,(cycle-36)/5)));
  const tint=1-2*dawn;
  const hue=222+28*tint+12*(1-daylight);
  const sunHue=36-20*(1-altitude)+12*dawn;
  const sunY=r*(.27-.69*altitude);
  const sky=c.createLinearGradient(0,-h/2,0,0);
  sky.addColorStop(0,ink(224+19*tint,5+8*daylight));
  sky.addColorStop(.58,ink(243+31*tint,10+daylight*(16-5*tint)));
  sky.addColorStop(.86,ink(335+19*tint,14+daylight*(36-8*tint)));
  sky.addColorStop(1,ink(sunHue,13+daylight*(54-9*tint),daylight));
  c.fillStyle=ink(260,13);c.fillRect(-w/2,-h/2,w,h);
  c.fillStyle=sky;c.fillRect(-w/2,-h/2,w,h);
  bloom(c,0,sunY,r*1.35,310+32*tint,.09+.26*daylight);
  bloom(c,0,sunY,r*.72,sunHue,.76*daylight);
  if(altitude>0){
    c.fillStyle=ink(sunHue,72+16*altitude+5*dawn*(1-altitude));
    pearl(c,0,sunY,r*(.27+.025*b*altitude));
  }
  for(let k=0;k<4;k++){
    c.fillStyle=ink(hue+k*6,(27-k*6)*(.44+.56*daylight));
    c.beginPath();c.moveTo(-w/2,r*.18);
    for(let j=-110;j<=110;j++){
      const x=j/110, q=x*13+k*7+t*.03*(k+1);
      const ridge=.52+.16*cos(q)+.06*sin(4*q)+.028*cos(11*q);
      c.lineTo(x*w/2,r*(k*.048-ridge*Math.abs(x)*1.5));
    }
    c.lineTo(w/2,r*.18);c.fill();
  }
  c.fillStyle=ink(hue+4,3+5*daylight);c.fillRect(-w/2,.17*r,w,h);
  for(let j=0;j<135;j++){
    const z=((j/135+s*.026)%1)**2, q=sin(j*128.3+t);
    c.fillStyle=ink(sunHue+q*18,78,daylight*(1-z)*(.39+.22*m+.37*a*(.5+.5*sin(j*12+s*9))));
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
const kelpBubbles=Array.from({length:32},()=>({
  offset:Math.random(),speed:.048+.036*Math.random(),phase:tau*Math.random()
}));
const kelp:Effect=(c,w,h,r,t,b,m,a,s,_still,music)=>{
  // Four beats in each direction, with a small lag along the fronds.
  const phase=(music?.beats??s*2)*tau/8;
  bloom(c,0,-r,r*1.9,184+22*sin(.09*s),.35);
  for(let i=0;i<32;i++){
    const x=w*(i*.618%1-.5), height=h*.22+r*(.55+.45*sin(i*47));
    const hue=155+30*sin(i)+22*sin(.09*s);
    const tip=phase+.32*sin(i*47);
    const bend=(u:number)=>x+r*u*(.145*cos(tip+(1-u)*1.6)+.055*sin(phase*2+u*4+i));
    c.strokeStyle=ink(hue,30+i,.66);c.fillStyle=ink(hue,38+i,.5);
    c.lineWidth=r*.004;
    c.beginPath();
    for(let j=0;j<18;j++){
      const u=j/17, px=bend(u), py=h/2-u*height;
      c.lineTo(px,py);
    }
    c.stroke();
    for(let j=2;j<18;j++){
      const u=j/17, px=bend(u), py=h/2-u*height;
      c.beginPath();c.ellipse(px+(-1)**j*r*.032,py,r*.014,r*.064,(-1)**j*.67,0,tau);c.fill();
    }
    const bubble=kelpBubbles[i];
    const travel=bubble.offset+s*bubble.speed,cycle=Math.floor(travel);
    const rise=travel-cycle,seed=bubble.phase+cycle*71.37;
    // Keep the size stable during each ascent. Reseed only beyond the edge.
    const scale=.94+.30*sin(seed*3.79);
    const drift=.11*cos(phase+.24*sin(seed))+.028*sin(seed+rise*12);
    c.fillStyle=ink(hue,85,.68);
    pearl(c,x+r*(drift+.085*sin(seed*7)),h*(.52-1.04*rise),r*(.007+.002*a)*scale);
  }
};

const knot:Effect=(c,w,h,r,t,b,m,a,s)=>{
  const tilt=.52*sin(s*.24), phase=t*.32, hue=204+(s*6)%360;
  const sections=48, steps=8, n=sections*steps;
  const points=[], order=[];
  for(let i=0;i<n;i++){
    const u=tau*i/n, v=2*u+s*.19, q=3*u+phase;
    const d=.55+(.24+.025*m)*cos(q), y=d*sin(v), z=.34*sin(q);
    const depth=y*sin(tilt)+z*cos(tilt), scale=r/(1-.18*depth);
    const pulse=(.5+.5*cos(3*u-t*1.9))**12;
    const width=scale*(.069+.013*b+.014*pulse)*(.84+.16*cos(6*u-t*.6));
    points.push({x:scale*d*cos(v),y:scale*(y*cos(tilt)-z*sin(tilt)),depth,u,width,pulse,nx:0,ny:0});
    if(i%steps===steps/2)order.push({start:i-steps/2,depth});
  }
  // Shared normals keep adjacent lengths of fibre aligned across the loop seam.
  for(let i=0;i<n;i++){
    const p=points[i], prev=points[(i+n-1)%n], next=points[(i+1)%n];
    const dx=next.x-prev.x, dy=next.y-prev.y;
    const scale=p.width/max(.001,sqrt(dx*dx+dy*dy));
    p.nx=-dy*scale;p.ny=dx*scale;
  }
  bloom(c,0,0,r*1.16,hue+34,.13+.07*b);
  c.lineJoin='round';
  c.lineCap='butt';
  const fibres=r<250?9:15;
  for(const section of order.sort((x,y)=>x.depth-y.depth)){
    const start=section.start, mid=points[start+steps/2];
    const tint=hue+37*sin(2*mid.u-t*.42);
    const light=mid.depth*24+mid.pulse*(16+8*a);
    // A tapered dark backing masks the distant fibres at crossings.
    c.globalCompositeOperation='source-over';
    c.beginPath();
    for(let side=1;side>=-1;side-=2){
      for(let j=0;j<=steps;j++){
        const p=points[(start+(side===1?j:steps-j))%n];
        c.lineTo(p.x+side*1.17*p.nx,p.y+side*1.17*p.ny);
      }
    }
    c.closePath();c.fillStyle=ink(tint,6+mid.depth*5);c.fill();
    c.globalCompositeOperation='lighter';
    for(let k=-1;k<fibres;k++){
      const veil=k<0, v=veil?0:2*k/(fibres-1)-1;
      c.beginPath();
      for(let j=0;j<=steps;j++){
        const p=points[(start+j)%n];
        const offset=veil?0:v+.145*(1-v*v)*sin(5*p.u-t*1.25+v*4);
        const x=p.x+p.nx*offset,y=p.y+p.ny*offset;
        if(j===0)c.moveTo(x,y);else c.lineTo(x,y);
      }
      const edge=Math.abs(v)>.99;
      const glint=(.5+.5*cos(3*mid.u-t*1.9-v*2))**8;
      c.lineWidth=veil?mid.width*2.15:max(.65,r*(edge?.0036:.0022));
      c.strokeStyle=veil?ink(tint,44,.13+.17*mid.pulse):
        ink(tint+v*39,min(96,49+light+glint*24+(edge?12:0)),edge?.88:.58+.32*glint);
      c.stroke();
    }
  }
};

const moire:Effect=(c,w,h,r,t,b,m,a,s,still)=>{
  const edge=sqrt(w*w+h*h)/2, pitch=max(4,r*.021,edge/180);
  const hue=196+(s*3)%360, drift=still?0:r*(.16+.065*b+.06*sin(s*.49));
  bloom(c,0,0,r*1.55,hue,.22);
  c.globalCompositeOperation='lighter';
  for(let k=0;k<2;k++){
    const sign=k?1:-1, x=sign*drift*cos(s*.33), y=sign*drift*sin(s*.46);
    const step=pitch*(1+sign*(still?0:.026*sin(s*.38)+.009*m));
    c.lineWidth=pitch*.39;
    // Two 144° gradients offset by 18° cover 45% of the hue wheel together.
    const film=c.createRadialGradient(x,y,0,x,y,max(w,h)*.5);
    for(let j=0;j<=12;j++){
      film.addColorStop(j/12,ink((hue+18*k+12*j)%360,60,.68+.09*a));
    }
    c.strokeStyle=film;
    c.beginPath();
    for(let d=step;d<edge+2*drift+step;d+=step){
      c.moveTo(x+d,y);c.arc(x,y,d,0,tau);
    }
    c.stroke();
  }
};

const vortex:Effect=(c,w,h,r,t,b,m,a,s,still,music)=>{
  const edge=sqrt(w*w+h*h)/2, step=max(r*.037,edge/96);
  const count=Math.ceil(edge/step)+1;
  for(let j=0;j<count;j++){
    const wave=still?0:sin(j*.32-(music?.beats??t)*tau);
    const d=(j+.55+.27*b*wave)*step;
    const offset=still?0:s*.32+j*.18*sin(t*.4)+(j%2?1:-1)*(.35*(music?.drive??0)+.045*m);
    c.fillStyle=ink(28+s*2+j*3,60+14*sin(j*.7-t)+12*a*(.5+.5*wave));
    c.beginPath();
    for(let i=0;i<24;i++){
      const u=tau*i/24+offset;
      c.moveTo(d*cos(u),d*sin(u));
      c.arc(0,0,d,u,u+.13);c.arc(0,0,d+step*.94,u+.13,u,true);c.closePath();
    }
    c.fill();
  }
};
// Two full speed waves, then a slower reverse and return.
// Each entry pairs a forward passage with an equally long rewind.
const turns=[8,4,16,4];
function turnProgress(distance:number,length:number){
  // Ease only the outer half-beats, keeping the middle at constant velocity.
  const d=min(distance,length-distance);
  const fraction=(d<.5 ? d*d : d-.25)/(length-.5);
  return distance<length/2 ? fraction : 1-fraction;
}
type CheetahFrame={image:HTMLCanvasElement,time:number};
type Clip={
  video:HTMLVideoElement,last:number,elapsed:number,rate:number,minRate:number,maxRate:number,motion:number,
  kick:number,snare:number,hat:number,level:number,multiplier:number,turn:number,nextTurn:number,
  clock:number,beat:number,frames:CheetahFrame[],pool:CheetahFrame[],replay:boolean,disabled:boolean
};
// Reuse a bounded set of low-resolution frames across turns.
function rememberCheetah(clip:Clip,width:number){
  const {video,frames}=clip;
  const time=Math.floor(video.currentTime*24)/24+clip.elapsed-video.currentTime;
  if(frames.length && time-frames[frames.length-1].time<.02)return;
  try{
    const frame=frames.length>=100?frames.shift()!:clip.pool.pop()??{image:document.createElement('canvas'),time};
    const image=frame.image;
    if(image.width!==width || image.height!==Math.round(width*video.videoHeight/video.videoWidth)){
      image.width=width;
      image.height=Math.round(width*video.videoHeight/video.videoWidth);
    }
    const ctx=image.getContext('2d',{alpha:false});
    if(!ctx)throw Error('Frame cache unavailable');
    ctx.drawImage(video,0,0,width,image.height);
    frame.time=time;
    frames.push(frame);
  }catch{
    clip.disabled=true;
    clip.pool.length=0;
    frames.length=0;
  }
}
const clips=new WeakMap<Brush,Clip>();
export function attachCheetah(c:Brush,refresh:()=>void,fail:()=>void){
  const video=document.createElement('video');
  video.muted=true;
  video.loop=true;
  video.playsInline=true;
  video.onloadeddata=refresh;
  video.onerror=fail;
  const clip:Clip={video,last:0,elapsed:0,rate:1,minRate:.1,maxRate:2.6,motion:1,kick:0,snare:0,hat:0,
    level:0,multiplier:1,turn:0,nextTurn:32,clock:0,beat:0,frames:[],pool:[],replay:false,disabled:false};
  clips.set(c,clip);
  video.src='/cheetah.mp4';
  return {
    setMotion(value:number){clip.motion=value;},
    pause(){video.pause();},
    destroy(){
      clips.delete(c);
      video.onerror=video.onloadeddata=null;
      video.pause();
      video.removeAttribute('src');
      video.load();
    }
  };
}
// Optional Cheetah speed lines. Uncomment the call after the dust pass to restore all three groups.
function drawCheetahSpeedLines(c:Brush,w:number,width:number,height:number,unit:number,elapsed:number,pulse:number){
  const headX=width*.275;
  // A shared launch clock keeps the spacing steady even when the beat changes.
  const clock=elapsed/.28;
  const stride=w*.30;
  const latest=Math.floor(clock);
  c.fillStyle='#fff';
  const size=max(1,unit*1.25);
  // Keep each random start fixed until the line leaves the screen.
  const launchOffset=(id:number)=>{
    const seed=sin(id*12.9898)*43758.5453;
    return max(0,seed-Math.floor(seed)-.4);
  };
  // Interleave four shorter lanes above the tail, below the main group.
  for(let age=0;age<8 && age<=latest;age++){
    const id=latest-age;
    for(let lane=0;lane<2;lane++){
      const lower=lane===1;
      if(lower && age>=4)continue;
      const row=(id*3)%4;
      const origin=lower
        ? -width*(.185+.022*row+.12*launchOffset(id+101))
        : headX-width*.35*launchOffset(id);
      const travel=(clock-id-lane*.5)*stride;
      const reach=origin+w/2+width*(.01+.04*((id*7+3)%13)/12);
      const length=min(travel,reach);
      const left=origin-travel;
      if(length<=0 || left+length<=-w/2)continue;
      const lineY=-height*(lower ? .231-.013*row : .245+.095*((id*5)%8)/7);
      c.globalAlpha=.72+.25*pulse;
      c.fillRect(left,lineY-size/2,length,size);
    }
  }
  // Size the cycle for the longest path so shorter lines exit before relaunch.
  const bottom=-.192;
  const floorY=.173;
  const startX=-width*.42;
  const cycleLength=2*(startX+w/2)+.012*width;
  for(let row=0;row<5;row++){
    const cycle=clock*stride/cycleLength+(row*2%5)/5;
    const pass=Math.floor(cycle);
    const origin=startX-width*.065*launchOffset(pass*5+row+211);
    const lineY=height*(bottom+(floorY-bottom)*(row+1)/5);
    const reach=origin+w/2+.012*width;
    const travel=(cycle-pass)*cycleLength;
    const length=min(travel,reach);
    if(origin-travel+length<=-w/2)continue;
    c.globalAlpha=.72+.25*pulse;
    c.fillRect(origin-travel,lineY-size/2,length,size);
  }
}

const cheetah:Effect=(c,w,h,r,t,b,m,a,seconds,still,music)=>{
  const clip=clips.get(c);
  if(!clip)return;
  const {video}=clip;
  const dt=still?0:min(.15,max(0,seconds-clip.clock));
  clip.clock=seconds;
  const ready=video.readyState>=2 && video.videoWidth && video.videoHeight;
  const {frames}=clip;
  if(ready && !still){
    const previous=clip.beat;
    const tempo=max(60,min(190,music?.bpm??120));
    // Follow the same continuous, kick-corrected clock used by the other scenes.
    const beat=music ? music.beats : previous+dt*tempo/60;
    clip.beat=beat;
    const beats=max(0,beat-previous);
    const decay=Math.exp(-beats/2.5);
    clip.kick=max(clip.kick*decay,music?.kick??0);
    clip.snare=max(clip.snare*decay,music?.snare??0);
    clip.hat=max(clip.hat*decay,music?.hat??0);
    const groove=min(1,1.65*Math.pow(clip.kick*clip.snare*clip.hat,1/3));
    const fullness=min(1,.24*(b+m+a)+1.08*Math.pow(b*m*a,1/3));
    clip.level+=(fullness*(.56+.64*groove)-clip.level)*(1-Math.exp(-beats/2));
    const length=turns[clip.turn];
    if(beat>=clip.nextTurn+(clip.replay ? 2*length : 0) && (clip.replay || previous>=clip.nextTurn)){
      clip.replay=false;
      while(frames.length)clip.pool.push(frames.pop()!);
      clip.nextTurn+=2*length+32;
      clip.turn=(clip.turn+1)%turns.length;
    }
    const leg=turns[clip.turn];
    if(Math.floor(beat/8)!==Math.floor(previous/8)){
      const level=clip.level;
      clip.multiplier=level<.04 ? 0 : level<.22 ? .25 : level<.42 ? .5 :
        level<.7 ? 1 : level<.95 ? 1.5 : 2;
    }
    if(!clip.replay){
      const position=video.currentTime||0;
      let delta=position-clip.last;
      if(delta<0 && Number.isFinite(video.duration))delta+=video.duration;
      clip.elapsed+=max(0,delta);
      clip.last=position;
      // One source loop per eight beats at normal pace. Limit the captured
      // passage to one loop so a long rewind stays within the frame budget.
      const loop=Number.isFinite(video.duration) && video.duration>0 ? video.duration : 4;
      const until=clip.nextTurn-beat;
      const multiple=until<=leg+8 && !clip.disabled ? min(8/leg,clip.multiplier) : clip.multiplier;
      const base=loop*tempo/480;
      const brake=until<.5 && frames.length>=6 ? max(0,2*until) : 1;
      const target=max(.1,min(2.6,base*multiple)*brake);
      const smoothing=beats/(brake<1 ? .12 : .7);
      const change=(target-clip.rate)*(1-Math.exp(-smoothing));
      clip.rate+=max(-2*dt,min(2*dt,change));
      const rate=max(clip.minRate,min(clip.maxRate,clip.rate<.104 ? .1 : clip.rate*clip.motion));
      if(Math.abs(video.playbackRate-rate)>.004 || (rate===.1 && video.playbackRate!==rate)){
        try{video.playbackRate=rate;}catch{
          // A rejected slow rate must not disable later accelerations.
          if(rate<1)clip.minRate=max(.25,video.playbackRate);
          else clip.maxRate=video.playbackRate;
        }
      }
      if(until<=leg && !clip.disabled && clip.multiplier>0){
        rememberCheetah(clip,min(video.videoWidth,r<300?320:480));
        if(until<=0 && frames.length>=6)clip.replay=true;
      }
    }
  }
  if(still || clip.replay){
    if(!video.paused)video.pause();
  }else if(video.paused && !video.error){
    video.play()?.catch(()=>{});
  }
  if(!ready)return;
  const scale=min(w/video.videoWidth,h/video.videoHeight);
  const width=video.videoWidth*scale,height=video.videoHeight*scale;
  const x=-width/2,y=-height/2;
  c.save();
  let motion=clip.elapsed;
  if(clip.replay){
    // Zero velocity at both turns. Return to the exact paused frame before resuming.
    const last=frames[frames.length-1].time;
    const length=turns[clip.turn],phase=clip.beat-clip.nextTurn;
    const rewind=turnProgress(min(phase,2*length-phase),length);
    const cursor=last-(last-frames[0].time)*rewind;
    motion-=last-cursor;
    let index=1;
    while(index<frames.length-1 && frames[index].time<cursor)index++;
    const left=frames[index-1],right=frames[index];
    c.drawImage(left.image,x,y,width,height);
    c.globalAlpha=max(0,min(1,(cursor-left.time)/(right.time-left.time)));
    c.drawImage(right.image,x,y,width,height);
    c.globalAlpha=1;
  }else c.drawImage(video,x,y,width,height);
  // Tint the mist, dust and footage in one pass.
  const kick=music?.kick??0;
  const pulse=min(1,.6*b+.7*kick);
  const unit=height/540;
  c.globalCompositeOperation='lighter';
  // Follow the two paw strikes and the wake already visible in the footage.
  // Stagger lifetimes independently of the video loop.
  const mist=c.createRadialGradient(0,0,0,0,0,1);
  mist.addColorStop(0,'rgba(255,255,255,1)');
  mist.addColorStop(.38,'rgba(255,255,255,.55)');
  mist.addColorStop(.75,'rgba(255,255,255,.09)');
  mist.addColorStop(1,'rgba(255,255,255,0)');
  c.fillStyle='#fff';
  for(let i=0;i<200;i++){
    const wake=i>=144;
    const grain=(i*67%149)/149;
    const cycle=motion/(1.65+1.55*grain)+i*.618034;
    const age=cycle%1;
    const seed=i*137+Math.floor(cycle)*71;
    const lift=.5+.5*sin(seed*1.73);
    // Keep the extra wake left of the tail, including its lateral drift.
    const source=i%5<2?.265:i%5<4?-.105:-.29;
    const px=wake
      ? -.39+.031*sin(seed*3.1)-age*(.045+.032*grain)+.006*age*sin(seed+age*8)
      : source+.055*sin(seed*3.1)-age*(.12+.22*grain)+.014*age*sin(seed+age*8);
    const py=.173+.013*cos(seed)-(.055+.135*lift)*(2*age-age*age)
      +.012*age*sin(seed*2+age*9);
    const fade=min(1,age*9)*(1-age*age);
    // Anchor expanding wisps to a subset of grains so they retrace the same path in reverse.
    if(i%7===0){
      const spread=height*(.038+.074*age+.017*grain);
      c.save();
      c.translate(px*width,py*height);
      c.rotate(-.11+.24*sin(seed+age*3));
      c.scale(spread*(wake?1.32:1.75),spread*(.43+.44*age));
      c.globalAlpha=fade*(1-.65*age)*(.13+.06*pulse)*(wake?.74:1);
      c.fillStyle=mist;
      c.fillRect(-1,-1,2,2);
      c.restore();
    }
    c.globalAlpha=fade*(.22+.39*grain+.13*pulse)*(wake?.78:1);
    pearl(c,px*width,py*height,max(.55,unit*(.52+.92*grain*grain)));
  }
  // drawCheetahSpeedLines(c,w,width,height,unit,motion,pulse);
  c.globalAlpha=1;
  c.globalCompositeOperation='multiply';
  // Only the colour clock drives these phases. Travel stays between 8 and 28 deg/s.
  const travel=18*seconds+30*sin(.2*seconds)+8*sin(.5*seconds);
  const hue=173+travel+30*sin(.13*seconds+.65*sin(.19*seconds));
  // A full palette breath takes 96 seconds, independent of playback direction.
  const span=195+105*cos(tau*seconds/96);
  const tint=c.createLinearGradient(x,0,x+width,0);
  const light=min(72,52+14*pulse+4*a);
  for(let i=0;i<=14;i++)tint.addColorStop(i/14,ink((hue+span*(i/14-.5))%360,light));
  c.fillStyle=tint;
  c.fillRect(-w/2,y,w,height);
  c.restore();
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
  {name:'Phantom Gallop',draw:galoppo,illusion:true,freezeFrame:true},
  {name:'Roulette',draw:roulette,illusion:true},
  {name:'Parallax',draw:parallax,illusion:true},
  {name:'Platinum',draw:platinum},
  {name:'Dunes',draw:dunes},
  {name:'Chiffon',draw:chiffon},
  {name:'Orrery',draw:orrery},
  {name:'Opal',draw:opal},
  {name:'Monolith',draw:monolith},
  {name:'Chrysalis',draw:chrysalis},
  {name:'Cheetah',draw:cheetah,freezeFrame:true}
];
