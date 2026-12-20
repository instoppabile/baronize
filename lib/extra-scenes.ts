const {sin,cos,PI,abs,max,hypot}=Math;
const turn=2*PI;
type Brush=CanvasRenderingContext2D;
type Effect=(c:Brush,w:number,h:number,r:number,t:number,bass:number,mid:number,high:number,seconds:number,still:boolean,music:import('./music.ts').Music)=>void;

function light(c:Brush,x:number,y:number,r:number,color:string){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);
  g.addColorStop(1,'transparent');
  c.fillStyle=g;
  c.fillRect(x-r,y-r,2*r,2*r);
}
function dot(c:Brush,x:number,y:number,r:number){
  c.beginPath();
  c.arc(x,y,r,0,turn);
  c.fill();
}

// Interpolate adjacent light profiles on a reusable surface, avoiding seams
// from fractional canvas scaling and overlapping columns.
let curtain:HTMLCanvasElement | undefined;
const aurora:Effect=(c,w,h,r,t,b,m,a,seconds=0)=>{
  if(!curtain){
    curtain=document.createElement('canvas');
    curtain.width=480;
    curtain.height=360;
  }
  const sky=curtain.getContext('2d')!;
  const width=curtain.width, height=curtain.height;
  sky.clearRect(0,0,width,height);
  sky.globalCompositeOperation='lighter';
  const drift=60*sin(turn*seconds/90);
  for(let k=0;k<3;k++){
    const hue=[158,191,267][k]+drift;
    const reach=height*(.32+.08*m+.025*cos(t*.27+k));
    const g=sky.createLinearGradient(0,height*.065,0,-reach);
    g.addColorStop(0,'transparent');
    g.addColorStop(.08,'hsla('+hue+',90%,55%,.12)');
    g.addColorStop(.16,'hsla('+hue+',86%,71%,.93)');
    g.addColorStop(.28,'hsla('+(hue+6)+',90%,55%,.58)');
    g.addColorStop(.55,'hsla('+(hue+18)+',85%,48%,.21)');
    g.addColorStop(1,'transparent');
    sky.fillStyle=g;
    for(let x=0;x<width;x++){
      const u=(x/width-.5)*8+k*2+t*.27;
      const fold=sin(u+.68*sin(2*u-t*.39))+.24*cos(3*u+t*.55);
      const y=height*(.5+r/(2*h)*(.52-k*.36+(.39+.12*b)*fold));
      sky.globalAlpha=.6+.17*sin(4*u+t*.34)+.06*cos(12*u-t*.52)+.12*a;
      sky.setTransform(1,0,0,1,0,y);
      sky.fillRect(x,-reach,1,reach+height*.065);
    }
  }
  sky.setTransform(1,0,0,1,0,0);
  c.globalCompositeOperation='lighter';
  light(c,0,0,max(w,h)*.68,'#092344');
  c.imageSmoothingEnabled=true;
  c.drawImage(curtain,-w/2,-h,w,h*2);
};

const helix:Effect=(c,w,h,r,t,b,m,a,seconds,still,music)=>{
  const beat=music?.beats??seconds*2;
  // Axial spin, depth rotation and screen roll share the continuous beat clock.
  const roll=(w>h?-.24:-1.32)+turn*beat/160;
  const tilt=turn*beat/96;
  const spin=turn*beat/32+.055*sin(turn*beat);
  const ct=cos(tilt), st=sin(tilt);
  const zoom=1+.05*sin(turn*beat/16)+.01*cos(turn*beat);
  const radius=r*.42;
  const diagonal=hypot(w,h);
  const camera=diagonal*2;
  // Keep the strand length fixed as its ends swing into view.
  const length=diagonal*.68;
  const step=max(r/25,diagonal/460);
  const count=Math.ceil(length/step);
  const drift=(seconds*6)%360;
  const colors=['hsl('+(186+drift)+',100%,60%)','hsl('+(337+drift)+',100%,63%)'];
  c.rotate(roll);
  c.scale(zoom,zoom);
  c.globalCompositeOperation='lighter';
  light(c,0,0,r*1.6,'#25103c');
  for(let i=-count;i<=count;i++){
    const x=i*step, phase=x*4.25/max(r,step*12)+spin;
    const y=radius*sin(phase), z=radius*cos(phase);
    // Rotate the axial and radial coordinates together before perspective division.
    const near=camera/(camera-x*st-z*ct);
    const far=camera/(camera-x*st+z*ct);
    const x1=(x*ct-z*st)*near, y1=y*near;
    const x2=(x*ct+z*st)*far, y2=-y*far;
    // Reduce additive overlap when looking straight down the helix.
    const opacity=(.24+.76*Math.sqrt(abs(ct)))*Math.min(1,(count-abs(i))/12);
    c.globalAlpha=(.17+.32*m)*opacity;
    c.strokeStyle='hsl('+(254+drift)+',100%,79%)';
    c.lineWidth=max(1,r*.006*near);
    c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke();
    for(let j=0;j<2;j++){
      const depth=.5+.5*(j===0?1:-1)*cos(phase)*ct;
      const scale=j===0?near:far;
      const px=j===0?x1:x2, py=j===0?y1:y2;
      const size=max(.7,r*(.009+.021*depth+.009*a)*scale);
      c.globalAlpha=(.4+.6*depth)*.53*opacity;
      light(c,px,py,size*3,colors[j]);
      c.globalAlpha=(.4+.6*depth)*opacity;
      c.fillStyle=colors[j];
      dot(c,px,py,size);
    }
  }
};

// Reuse soft plasma gradients across all jets, including on legacy TVs.
let plasma:HTMLCanvasElement[]|undefined;
function plasmaSprite(rgb:string){
  const tile=document.createElement('canvas');
  tile.width=tile.height=96;
  const ctx=tile.getContext('2d')!;
  const glow=ctx.createRadialGradient(48,48,0,48,48,48);
  for(const [stop,alpha] of [[0,1],[.22,.81],[.48,.35],[.75,.065],[1,0]]){
    glow.addColorStop(stop,'rgba('+rgb+','+alpha+')');
  }
  ctx.fillStyle=glow;ctx.fillRect(0,0,96,96);
  return tile;
}
const eruptionSeed=Math.random()*10000;
function ejectRocks(c:Brush,r:number,vent:number,time:number,peak=-10){
  // Reconstruct each burst from its launch time so pause and frame skips preserve trajectories.
  for(let n=Math.floor(time/6)+1;n>=0 && n>=Math.floor(time/6)-1;n--){
    const triggered=n>Math.floor(time/6);
    if(triggered && time-peak>3)continue;
    let seed=eruptionSeed+(triggered?peak:n)*97;
    const random=()=>{
      const value=sin(seed++*73.17)*43758.5453;
      return value-Math.floor(value);
    };
    const age=triggered?time-peak:time-6*n-1-3.5*random();
    if(age<0 || age>3)continue;
    const count=2+Math.floor(random()*4);
    const direct=random()<.32;
    for(let i=0;i<count;i++){
      const incoming=direct && i===0;
      const u=(age-i*.075)/ (1.55+random()*.95);
      const start=(random()-.5)*.54;
      const end=incoming?(random()-.5)*.06:(random()-.5)*3.6;
      const depth=incoming?.99:random()*2.2-1.42;
      const height=incoming?.36:.52+random()*.86;
      const radius=.024+random()*.036;
      const spin=(random()-.5)*15;
      if(u<=0 || u>=1)continue;
      const scale=1/(1-depth*u);
      const x=r*(start+(end-start)*u)*scale;
      const rise=incoming?vent+.22*r*(1-u):4*r*height;
      const y=-rise*u*(1-u)*scale;
      const size=r*radius*scale;
      c.save();
      c.globalAlpha=Math.min(1,u*16,(1-u)*(incoming?120:6));
      c.translate(x,y);
      c.rotate(spin*u+i);
      light(c,0,0,size*3.6,'#ff4400');
      c.beginPath();
      for(let k=0;k<9;k++){
        const angle=k*turn/9, d=size*(1+.21*sin(k*57+spin));
        c.lineTo(d*cos(angle),.78*d*sin(angle));
      }
      c.closePath();
      const core=c.createRadialGradient(-size*.24,0,0,0,0,size);
      core.addColorStop(0,'#fff7bc');
      core.addColorStop(.45,'#ffaf18');
      core.addColorStop(.78,'#ee3905');
      core.addColorStop(1,'#65130a');
      c.fillStyle=core;c.fill();
      c.restore();
    }
  }
}

const caldera:Effect=(c,w,h,r,t,b,m,a,seconds=t,_still,music)=>{
  if(!plasma)plasma=['255,139,22','255,83,6','248,45,3'].map(plasmaSprite);
  const vent=h/2-(h/2-.48*r)/3;
  const span=max(w*.55,1.8*r);
  c.translate(0,vent);
  c.globalCompositeOperation='lighter';
  light(c,0,0,r*(1.3+.23*b),'#731805');
  // Rising ash catches the light from below, then fades into the sky.
  for(let i=0;i<22;i++){
    const u=(i/22+t*.056)%1;
    c.globalAlpha=.23*sin(PI*u);
    light(c,r*(.42*u*u+.25*u*sin(37*i+t*.28)),-r*u*1.72,
      r*(.19+.44*u),u<.42?'#ac4117':'#665258');
  }
  // Fine embers ride the same rolling updraft as the glowing vapour.
  for(let i=0;i<196;i++){
    const u=(i*.618034+t*(.112+.032*sin(i*17)))%1;
    const curl=sin(9*u-t*1.25);
    const drift=.19*u*u+.105*u*curl;
    const spread=.085+u*(.24+.06*cos(13*u-t*1.6));
    const x=r*(drift+spread*(sin(i*71+t*.47)+.4*cos(i*23-8*u)));
    const y=-r*(.06+1.39*u);
    const fade=sin(PI*u)*(1-u);
    if(i%7===0){
      c.globalAlpha=fade*(.31+.12*b);
      light(c,x,y,r*(.105+.25*u),'#ed450d');
    }
    c.globalAlpha=fade*(.95+.38*sin(i*31+t*3.2)+.24*a);
    c.fillStyle=i%4===0?'#ffe6a1':i%3===0?'#ff641c':'#ffb548';
    dot(c,x,y,max(.48,r*(.0034+.0019*cos(i*13))*(1-.5*u)));
  }
  c.globalAlpha=1;
  c.globalCompositeOperation='source-over';
  c.save();
  c.scale(1,.21);
  light(c,0,0,.97*r,'#ff6308');
  c.fillStyle='#ffae26';
  dot(c,0,0,.45*r);
  c.restore();

  // Each clast leaves a different point in the vent and falls behind the rim.
  c.lineCap='round';
  c.globalCompositeOperation='lighter';
  // Overlapping jets break up into droplets above the molten pool.
  for(let j=0;j<39;j++){
    const root=.39*sin(j*17);
    const pulse=.5+.5*sin(t*3.1+j*.73+sin(t*1.7+j));
    const height=(.22+.48*pulse+.26*b)*(1-.98*abs(root));
    for(let k=0;k<15;k++){
      const u=k/15;
      const x=root*(1+.44*u)+u*(.038*sin(j+t*2)+.019*sin(11*u-t*5+j));
      const y=-u*height;
      const size=r*(.053-.046*u)*(.9+.16*sin(j+9*u-t*7));
      const rx=size*(1.85+.22*sin(j+u*7)), ry=size*(2.5+.45*cos(j-t*2+u*5));
      c.globalAlpha=(1-u)*.49;
      c.drawImage(plasma[k<4?0:k<9?1:2],x*r-rx,y*r-ry,2*rx,2*ry);
    }
  }
  for(let i=1;i<=520;i++){
    const speed=.27+.087*sin(i);
    const p=(t*speed+i*.618034)%1;
    const q=max(0,p-(.01+.016*a)*(1+.5*cos(i)));
    const height=(.16+.51*(.27/speed)*(.27/speed))*(.92+.19*b);
    const origin=.391*sin(i*71);
    const vx=sin(i*37)*(.72+.42*m)+origin;
    const wind=.19*sin(t-p/speed);
    const x0=r*(origin+vx*q+wind*q*q);
    const y0=-r*q*(4*height*(1-q)-.58*q);
    const x1=r*(origin+vx*p+wind*p*p);
    const y1=-r*p*(4*height*(1-p)-.58*p);
    const size=max(.7,r*(.007+.005*cos(i*13)));
    c.globalAlpha=(1-p*p)*.95;
    if(i%7===0){
      light(c,x1,y1,size*5,'#ce3505');
      c.fillStyle=p<.48?'#ffcf55':'#f44909';
      dot(c,x1,y1,size*.83);
    }
    c.lineWidth=size;
    c.strokeStyle=p<.19?'#ffe89a':p<.48?'#ff8b21':p<.69?'#ff4710':'#b42409';
    c.beginPath();c.moveTo(x0,y0);c.lineTo(x1,y1);c.stroke();
  }
  c.globalAlpha=.77+.2*b;
  light(c,0,0,r*(.29+.1*m),'#ff7210');
  c.globalAlpha=1;
  c.globalCompositeOperation='source-over';

  ejectRocks(c,r,vent,seconds,music.eruption);
  // A fixed, irregular skyline masks the base of the fountain.
  c.beginPath();
  c.moveTo(-span,h);
  c.lineTo(-span,.46*r+.34*(span-r));
  for(let i=-140;i<=140;i++){
    const x=i/140;
    const d=max(0,abs(x)-.45);
    const rim=.052*cos(x*3.49)+.006*sin(x*131)+.004*cos(x*239);
    const flank=d*(.69-.16*d)+.017*sin(28*d+x)+.009*cos(97*x);
    c.lineTo(x*r,r*(d>0?flank:rim));
  }
  c.lineTo(span,.46*r+.34*(span-r));
  c.lineTo(span,h);c.closePath();
  const rock=c.createLinearGradient(0,-.015*r,0,.21*r);
  rock.addColorStop(0,'#963615');
  rock.addColorStop(.1,'#451811');
  rock.addColorStop(.38,'#1b1013');
  rock.addColorStop(1,'#07070e');
  c.fillStyle=rock;c.fill();
  c.clip();
  for(let j=-16;j<=16;j++){
    const x=j/16;
    c.fillStyle=j%2?'rgba(0,0,6,.47)':'rgba(255,87,20,.055)';
    c.beginPath();c.moveTo(.45*x*r,0);
    c.lineTo(r*(x*.5+.045*sin(j)),r*.27);
    c.lineTo(r*x*1.6,r*.81);
    c.lineTo(r*(x-.13)*.49,r*.28);
    c.closePath();c.fill();
  }
  // Hot pulses accelerate down fixed channels under a darker cooling crust.
  c.globalCompositeOperation='lighter';
  c.lineJoin='round';
  for(let j=0;j<9;j++){
    const offset=-.4+j*.1+.018*sin(j*29);
    const length=.19+.12*cos(j*5)+.07*b;
    const width=.014+.023*(.5+.5*cos(j*13));
    for(let k=0;k<34;k++){
      const y=k*length/34;
      const x=offset*(1+2.6*y)+.011*sin(y*64+j)+.005*sin(y*153+3*j);
      const heat=.5+.5*cos(42*Math.sqrt(y+.01)-t*(4+.6*sin(j))+j);
      const radius=r*width*(1-.63*k/34)*(.76+.24*heat+.12*sin(117*y+j));
      c.globalAlpha=1-k/34;
      c.fillStyle='#771303';
      dot(c,x*r,y*r,radius);
      c.fillStyle=heat>.68?'#ff9b19':'#ed3606';
      dot(c,x*r,y*r,radius*(.28+.32*heat));
    }
  }
};

// Each column is a glass colour, from the deepest shade to the highlight.
// Interpolate corresponding panes together so the gold stays warm.
const glassPalettes=[
  ['151c51','254ca7','288db5','75dfdf','b44376','f6c577'],
  ['291645','633787','ac4275','f38f86','4269af','ffdb9a'],
  ['0b2942','125b70','19988d','83dfbd','5151a5','f6bd70'],
  ['231844','403489','8066cd','d7bafa','247e9b','ffd58a']
].map(row=>row.map(hex=>parseInt(hex,16)));

const roseSeed=Math.random()*turn;
const cathedral:Effect=(c,w,h,r,t,b,m,a,seconds=0,_still,music)=>{
  const cycle=seconds/26, index=Math.floor(cycle)%glassPalettes.length;
  const blend=.5-.5*cos(turn*.5*(cycle%1));
  const glass=glassPalettes[index].map((from,i)=>{
    const to=glassPalettes[(index+1)%glassPalettes.length][i];
    const rgb=[16,8,0].map(k=>Math.round(((from>>k)&255)*(1-blend)+((to>>k)&255)*blend));
    return 'rgb('+rgb.join(',')+')';
  });
  const phase=seconds*.32+t*.045+roseSeed, step=turn/12;
  const lead='#090b1c',gold='#e2b778';
  c.scale(r,r);
  c.lineJoin='round';
  light(c,0,0,1.42,glass[1]);
  // Keep the dust behind the stonework and tint it with the current panes.
  c.save();
  c.globalCompositeOperation='lighter';
  for(let i=0;i<320;i++){
    const seed=i*2.39996323+roseSeed, depth=i*.754877666%1;
    const angle=seed+seconds*(.012+.023*depth)+.032*sin(seed*7+seconds*.35);
    const distance=.992+.88*depth*depth+.023*sin(i*17+seconds*.52);
    const x=distance*cos(angle),y=distance*sin(angle);
    const shimmer=.5+.5*sin(i*13+seconds*(.7+depth)+t*.16);
    const size=max(.65/r,.0014+.0038*(i*.414214%1)**3);
    const color=glass[1+i%5];
    c.globalAlpha=(.36+.5*shimmer+.12*a)*(1-.68*depth);
    c.fillStyle=color;dot(c,x,y,size);
    if(i%7===0){
      c.globalAlpha*=.38;
      light(c,x,y,size*5,color);
    }
  }
  c.restore();
  c.fillStyle=lead;dot(c,0,0,.965);
  function ring(x:number,radius:number,width:number,color:string){
    c.strokeStyle=color;c.lineWidth=width;
    c.beginPath();c.arc(x,0,radius,0,turn);c.stroke();
  }
  function lancet(inner:number,outer:number,width:number){
    const d=outer-inner;
    c.beginPath();c.moveTo(inner,0);
    c.bezierCurveTo(inner+d*.42,-width,outer-d*.28,-width*1.65,outer,0);
    c.bezierCurveTo(outer-d*.28,width*1.65,inner+d*.42,width,inner,0);
    c.closePath();
  }

  // Build one shifting lattice. Reflect the same cut across all 24 half-sectors.
  const nodes=[];
  for(let i=0;i<9;i++){
    const x=.08+i*.108+.05*sin(phase+i*1.21);
    nodes.push([x,.082+.036*music.bands[3]+.062*cos(phase*1.32+i*1.68),.22+.045*sin(i-phase)]);
  }
  // Independent rotations keep adjacent rings moving in opposite directions.
  const spin=seconds*.085+t*.028;
  // Vary the tangent length at each tip from a cut gem to an oval.
  function gem(x:number,rx:number,ry:number,round:number){
    const dx=rx*round,dy=ry*round;
    c.beginPath();c.moveTo(x+rx,0);
    c.bezierCurveTo(x+rx,dy,x+dx,ry,x,ry);
    c.bezierCurveTo(x-dx,ry,x-rx,dy,x-rx,0);
    c.bezierCurveTo(x-rx,-dy,x-dx,-ry,x,-ry);
    c.bezierCurveTo(x+dx,-ry,x+rx,-dy,x+rx,0);
    c.closePath();c.fill();
  }
  function scallop(radius:number,lobes:number,depth:number){
    c.beginPath();
    for(let i=0;i<lobes*12;i++){
      const angle=turn*i/(lobes*12),d=radius+depth*cos(lobes*angle);
      c.lineTo(d*cos(angle),d*sin(angle));
    }
    c.closePath();
  }
  c.save();
  c.rotate(-spin);
  for(let j=0;j<12;j++){
    c.rotate(step);
    lancet(.147,.872,.147);
    c.fillStyle=glass[0];c.fill();
    c.save();c.clip();
    for(let side=0;side<2;side++){
      c.scale(1,-1);
      c.strokeStyle=lead;c.lineWidth=.006;
      for(let i=0;i<8;i++){
        const [x,y,z]=nodes[i], [u,v,q]=nodes[i+1];
        const shade=(i+1)%4;
        c.fillStyle=glass[shade];
        c.beginPath();c.moveTo(x,0);c.lineTo(u,0);c.lineTo(u,v);c.closePath();c.fill();c.stroke();
        c.fillStyle=glass[(i+3)%5];
        c.beginPath();c.moveTo(x,0);c.lineTo(u,v);c.lineTo(x,y);c.closePath();c.fill();c.stroke();
        c.fillStyle=glass[i%2?1:4];
        c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.lineTo(u,q);c.lineTo(x,z);c.closePath();c.fill();c.stroke();
      }
    }
    const focus=.49+.18*sin(phase*.89);
    light(c,focus,0,.21+.04*m,'rgba(255,244,218,.36)');
    c.restore();
    lancet(.147,.872,.147);
    c.strokeStyle=gold;c.lineWidth=.005;c.stroke();
    lancet(.24,.795,.069+.027*cos(phase));
    c.strokeStyle=lead;c.lineWidth=.012;c.stroke();
    c.strokeStyle=glass[5];c.lineWidth=.003;c.stroke();
    c.fillStyle=glass[5];dot(c,focus,0,.021+.007*a);
    ring(focus,.029+.007*a,.008,lead);

    // Quatrefoils between the pointed arches.
    c.save();c.rotate(step/2);c.translate(.745,0);
    c.rotate((j%2?-1:1)*spin*3.4);
    const flower=.34+.18*music.bands[4]+.14*music.snare+.34*sin(phase*2.7+j*PI);
    scallop(.102,4,.013*flower);
    c.fillStyle=glass[0];c.fill();
    c.strokeStyle=gold;c.lineWidth=.005;c.stroke();
    for(let k=0;k<4;k++){
      c.rotate(PI/2);c.fillStyle=glass[k%2?2:4];
      gem(.057+.006*flower,.033+.012*flower,.034-.012*flower,.55-.46*flower);
      c.strokeStyle=glass[3];c.lineWidth=.004;c.stroke();
    }
    c.fillStyle=glass[5];gem(0,.022,.022,.08+.47*flower);c.restore();
  }

  c.restore();
  // The outer diamonds move more slowly than the central flower.
  c.save();
  c.rotate(spin*.58);
  const ripple=.005+.004*music.bands[6]+.005*music.hat+.005*sin(phase*1.9);
  for(const d of [.876,.893,.951,.962]){
    scallop(d,12,ripple);
    c.strokeStyle=gold;c.lineWidth=.005;c.stroke();
  }
  for(let i=0;i<72;i++){
    c.rotate(turn/72);
    c.fillStyle=glass[i%3===0?5:i%2?2:4];
    const wave=.5+.5*cos(phase*2.4-i*step*2);
    gem(.922+ripple*cos((i+1)*step*2),.016+.007*wave,.035-.014*wave,.55*wave);
  }
  c.restore();
  c.fillStyle=lead;dot(c,0,0,.247);
  ring(0,.244,.006,gold);ring(0,.228,.004,glass[3]);
  c.save();
  c.rotate(spin*1.65);
  for(let i=0;i<12;i++){
    const open=.35+.3*music.bands[0]+.35*sin(phase*2.2+i*PI);
    c.rotate(step);lancet(.041,.171+.051*open,.022+.016*open);
    c.fillStyle=glass[i%2?4:2];c.fill();
    c.strokeStyle=glass[5];c.lineWidth=.004;c.stroke();
    c.fillStyle=glass[3];gem(.117+.045*open,.01+.009*open,.01,.55*open);
  }
  light(c,0,0,.135+.046*b,glass[5]);
  const pulse=.5+.5*cos(phase*3.1);
  scallop(.061,6,.012*pulse);
  c.fillStyle=lead;c.fill();c.strokeStyle=gold;c.lineWidth=.004;c.stroke();
  scallop(.038+.009*b,6,.01*pulse);
  c.fillStyle='#fff3ce';c.fill();
  c.restore();
};

const rainSeed=Math.random()*1000;
const rainFields=new WeakMap<Brush,{
  last:number,step:number,intensity:number,credit:number,id:number,
  impacts:{born:number,id:number}[]
}>();
const drops:Effect=(c,w,h,r,t,b,m,a,seconds,still,music)=>{
  c.globalCompositeOperation='lighter';
  // One moving film palette for the whole surface, including older ripples.
  const hue=(156+seconds*3)%360;
  const shimmer=9+7*sin(seconds*.21);
  const glow='hsl('+hue+',90%,18%)';
  const tint='hsla('+hue+',95%,62%,';
  const crestColor='hsl('+hue+',95%,79%)';
  const pearlColor='hsl('+hue+',100%,86%)';
  light(c,0,0,max(w,h)*.69,'hsl('+hue+',68%,9%)');
  const step=Math.floor(music.beats*2);
  let rain=rainFields.get(c);
  if(!rain || seconds<rain.last){
    rain={last:seconds,step,intensity:0,credit:0,id:0,impacts:[{born:seconds-.08,id:0}]};
    rainFields.set(c,rain);
  }
  const dt=still?0:Math.min(.15,seconds-rain.last);
  rain.last=seconds;
  const presence=Math.pow(b*m*a,1/3);
  const strength=Math.min(1,1.6*music.level+.7*music.energy+.65*presence);
  rain.intensity+=(strength-rain.intensity)*(1-Math.exp(-dt*(strength>rain.intensity?1.5:.65)));
  // Start with one impact every four beats. Fill the beats before adding offbeats.
  const u=Math.min(1,seconds/24);
  const density=.25+u*u*(3-2*u)*(.16+1.59*rain.intensity);
  if(dt && step!==rain.step){
    rain.step=step;
    rain.credit+=step%2===0 ? Math.min(1,density) : max(0,density-1);
    if(rain.credit>=1){
      rain.credit-=1;
      rain.impacts.push({born:seconds-dt*.5,id:++rain.id});
    }
  }
  // Existing ripples keep their own clock through tempo changes and quiet passages.
  while(rain.impacts.length && seconds-rain.impacts[0].born>=9.4)rain.impacts.shift();
  const unit=max(r,Math.min(w,h)*.31);
  for(const {born,id} of rain.impacts){
    const seed=rainSeed+id*71.37;
    const random=(slot:number)=>{
      const value=sin(seed+slot*137.53)*43758.5453;
      return value-Math.floor(value);
    };
    const age=seconds-born;
    const life=6.8+2.6*random(1);
    if(age<=0 || age>=life) continue;
    const p=age/life;
    const x=(random(2)-.5)*w*.93;
    const y=(random(3)-.5)*h*.82;
    const size=.68+.54*random(4);
    const radius=unit*size*(.018+.94*p);
    const fade=(1-p)*(1-p)*Math.min(1,age*4);
    c.save();
    c.translate(x,y);
    c.scale(1,.54+.15*(y/h+.5));
    c.globalAlpha=fade*(.84+.08*b);
    light(c,0,0,unit*size*(.19+.45*p),glow);

    // Diffuse shoulders and a thin crest on each travelling wave.
    for(let j=0;j<3;j++){
      const crest=radius-unit*size*j*.081;
      if(crest<=0) continue;
      const blur=unit*size*(.026+.048*p);
      const outer=crest+blur;
      const wave=c.createRadialGradient(0,0,max(0,crest-blur),0,0,outer);
      const center=crest<blur?crest/outer:.5;
      wave.addColorStop(0,tint+'0)');
      wave.addColorStop(center*.72,'hsla('+(hue-shimmer)+',95%,62%,.21)');
      wave.addColorStop(center,crestColor);
      wave.addColorStop(center+.065,'hsla('+(hue+shimmer)+',95%,68%,.48)');
      wave.addColorStop(center+.24,tint+'.13)');
      wave.addColorStop(1,tint+'0)');
      c.globalAlpha=fade*(.91+.06*m)*(1-j*.28)*Math.min(1,crest/blur);
      c.fillStyle=wave;
      c.fillRect(-outer,-outer,2*outer,2*outer);
    }
    if(age<1.6){
      c.globalAlpha=fade*(1-age/1.6)*(.9+.08*a);
      light(c,0,0,unit*.087*size,pearlColor);
    }
    c.restore();
  }
};

const mosaic:Effect=(c,w,h,r,t,b,m,a,seconds=0)=>{
  const baseHue=14+3*(seconds%120);
  const s=max(8,w/46,h/38);
  for(let row=-Math.ceil(h*.65/s);row<=h/s;row++){
    for(let col=-Math.ceil(w/(2*s)+1);col<=w/(2*s);col++){
      const x=col*s+(row%2)*s/2,y=row*s*.87;
      const wave=sin(hypot(col+6*sin(t*.4),row)*.55-t*2)+cos(col*.35+row*.24+t);
      const v=.5+.24*wave;
      const size=s*(.11+.36*v+.08*b);
      c.fillStyle=`hsl(${baseHue+45*v+20*sin(t*.4)+m*30},95%,${6+v*v*(52+22*a)}%)`;
      c.beginPath();
      for(let j=0;j<6;j++){
        const angle=(j+.5)*turn/6+.48*(1-v);
        c.lineTo(x+size*cos(angle),y+size*sin(angle));
      }
      c.closePath();c.fill();
    }
  }
};

const flocks=new WeakMap<Brush,{last:number,time:number,tempo:number,bass:number,mid:number,high:number}>();
const murmuration:Effect=(c,w,h,r,_t,b,m,a,seconds,still,music)=>{
  let flock=flocks.get(c);
  if(!flock || seconds<flock.last){
    flock={last:seconds,time:0,tempo:120,bass:0,mid:0,high:0};
    flocks.set(c,flock);
  }
  const dt=still?0:Math.min(.15,seconds-flock.last);
  flock.last=seconds;
  // Follow the tempo over several beats, keeping individual kicks out of the trajectory.
  flock.tempo+=(music.bpm-flock.tempo)*(1-Math.exp(-dt*.65));
  flock.bass+=(b-flock.bass)*(1-Math.exp(-dt*1.35));
  const blend=1-Math.exp(-dt*2.2);
  flock.mid+=(m-flock.mid)*blend;
  flock.high+=(a-flock.high)*blend;
  flock.time+=dt*(.34+.42*flock.tempo/120);
  const t=flock.time;
  const shift=360*(seconds%300)/300;
  const cool='hsl('+(204.2+shift)+',100%,76.67%)';
  const warm='hsl('+(40.77+shift)+',100%,84.71%)';
  c.globalCompositeOperation='source-over';
  c.fillStyle='hsl('+(231.43+shift)+',46.67%,2.94%)';
  c.fillRect(-w,-h,2*w,2*h);
  c.globalCompositeOperation='lighter';
  light(c,0,0,max(w,h)*.6,'hsl('+(218.18+shift)+',63.22%,17.06%)');
  for(let i=0;i<640;i++){
    const u=i/640, phase=u*5+t*.56;
    const spread=(.16+.095*flock.bass+.105*cos(phase*3))*r;
    const x=w*(u-.5)*.84+spread*sin(i*37+t*.8);
    const y=r*(.38*sin(phase*1.6)+.15*cos(phase*3+t*.32))+spread*cos(i*13+t);
    const wing=max(1,r*(.012+.009*sin(i)+.008*flock.high));
    const flap=wing*sin(t*7+i*.24);
    c.strokeStyle=i%5?cool:warm;
    c.globalAlpha=.32+.36*flock.mid+.26*abs(sin(i));
    c.lineWidth=max(.8,wing*.29);
    c.beginPath();c.moveTo(x-wing,y-flap);c.lineTo(x,y);c.lineTo(x+wing,y-flap);c.stroke();
  }
};

export const extraScenes=[
  {name:'Aurora',draw:aurora},
  {name:'Helix',draw:helix},
  {name:'Caldera',draw:caldera},
  {name:'Cathedral',draw:cathedral},
  {name:'Drops',draw:drops},
  {name:'Mosaic',draw:mosaic},
  {name:'Murmuration',draw:murmuration}
];

