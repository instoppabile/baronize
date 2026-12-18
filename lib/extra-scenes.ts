const {sin,cos,PI,abs,max,hypot}=Math;
const turn=2*PI;
type Brush=CanvasRenderingContext2D;
type Effect=(c:Brush,w:number,h:number,r:number,t:number,bass:number,mid:number,high:number,seconds?:number)=>void;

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

const helix:Effect=(c,w,h,r,t,b,m,a,seconds=0)=>{
  const roll=(w>h?-.24:-1.32)+turn*seconds/108;
  const tilt=.52*sin(turn*seconds/48);
  const spin=turn*seconds/22+.12*sin(t*.7);
  const ct=cos(tilt), st=sin(tilt);
  const radius=r*(.36+.14*b);
  const diagonal=hypot(w,h);
  const camera=diagonal*2;
  // Extend both strands past the clipping edge, even on the receding side.
  const extent=Math.min(w/max(.001,abs(cos(roll))),h/max(.001,abs(sin(roll))));
  const length=Math.min(diagonal,extent*.72+radius*2);
  const step=max(r/25,diagonal/460);
  const count=Math.ceil(length/step);
  const drift=60*sin(turn*seconds/90);
  const colors=['hsl('+(186+drift)+',100%,60%)','hsl('+(337+drift)+',100%,63%)'];
  c.rotate(roll);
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
    c.globalAlpha=.17+.32*m;
    c.strokeStyle='hsl('+(254+drift)+',100%,79%)';
    c.lineWidth=max(1,r*.006*near);
    c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke();
    for(let j=0;j<2;j++){
      const depth=.5+.5*(j===0?1:-1)*cos(phase)*ct;
      const scale=j===0?near:far;
      const px=j===0?x1:x2, py=j===0?y1:y2;
      const size=max(.7,r*(.009+.021*depth+.009*a)*scale);
      c.globalAlpha=(.4+.6*depth)*.53;
      light(c,px,py,size*3,colors[j]);
      c.globalAlpha=.4+.6*depth;
      c.fillStyle=colors[j];
      dot(c,px,py,size);
    }
  }
};

const caldera:Effect=(c,w,h,r,t,b,m,a)=>{
  const vent=.48*r;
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
  c.globalAlpha=1;
  c.globalCompositeOperation='source-over';
  c.save();
  c.scale(1,.21);
  light(c,0,0,.68*r,'#ff6308');
  c.fillStyle='#ffae26';
  dot(c,0,0,.195*r);
  c.restore();

  // Each clast leaves a different point in the vent and falls behind the rim.
  c.lineCap='round';
  c.globalCompositeOperation='lighter';
  for(let i=1;i<=480;i++){
    const speed=.27+.087*sin(i);
    const p=(t*speed+i*.618034)%1;
    const q=max(0,p-(.006+.012*a)*(1+.5*cos(i)));
    const height=(.115+.86*(.27/speed)*(.27/speed)*.5)*(.8+.36*b);
    const origin=.143*sin(i*71);
    const vx=sin(i*37)*(.47+.46*m)+origin;
    const wind=.19*sin(t-p/speed);
    const x0=r*(origin+vx*q+wind*q*q);
    const y0=-r*q*(4*height*(1-q)-.58*q);
    const x1=r*(origin+vx*p+wind*p*p);
    const y1=-r*p*(4*height*(1-p)-.58*p);
    const size=max(.7,r*(.005+.004*cos(i*13)));
    c.globalAlpha=(1-p*p)*.95;
    if(i%9===0) light(c,x1,y1,size*5,'#b52e04');
    c.lineWidth=size;
    c.strokeStyle=p<.19?'#ffe89a':p<.48?'#ff8b21':p<.69?'#ff4710':'#b42409';
    c.beginPath();c.moveTo(x0,y0);c.lineTo(x1,y1);c.stroke();
  }
  c.globalAlpha=.77+.2*b;
  light(c,0,0,r*(.29+.1*m),'#ff7210');
  c.globalAlpha=1;
  c.globalCompositeOperation='source-over';

  // A fixed, irregular skyline masks the base of the fountain.
  c.beginPath();
  c.moveTo(-span,h);
  c.lineTo(-span,.46*r+.34*(span-r));
  for(let i=-140;i<=140;i++){
    const x=i/140;
    const d=max(0,abs(x)-.19);
    const rim=.036*cos(x*8)+.006*sin(x*131)+.004*cos(x*239);
    const flank=d*(.69-.16*d)+.017*sin(28*d+x)+.009*cos(97*x);
    c.lineTo(x*r,r*(d>0?flank:rim));
  }
  c.lineTo(span,.46*r+.34*(span-r));
  c.lineTo(span,h);c.closePath();
  const rock=c.createLinearGradient(0,-.015*r,0,.64*r);
  rock.addColorStop(0,'#963615');
  rock.addColorStop(.1,'#451811');
  rock.addColorStop(.38,'#1b1013');
  rock.addColorStop(1,'#07070e');
  c.fillStyle=rock;c.fill();
  c.clip();
  for(let j=-16;j<=16;j++){
    const x=j/16;
    c.fillStyle=j%2?'rgba(0,0,6,.47)':'rgba(255,87,20,.055)';
    c.beginPath();c.moveTo(.19*x*r,0);
    c.lineTo(r*(x*.5+.045*sin(j)),r*.27);
    c.lineTo(r*x*1.6,r*.81);
    c.lineTo(r*(x-.13)*.49,r*.28);
    c.closePath();c.fill();
  }
  // Narrow, cooling rivulets thread down the front face.
  c.globalCompositeOperation='lighter';
  for(let j=0;j<5;j++){
    const offset=[-.16,-.09,.025,.11,.17][j];
    const length=[.32,.19,.54,.24,.41][j];
    for(let i=0;i<2;i++){
      const lava=c.createLinearGradient(0,0,0,r*length);
      lava.addColorStop(0,i?'#ffb127':'#ac2405');
      lava.addColorStop(.45,'#e42b04');
      lava.addColorStop(1,'transparent');
      c.strokeStyle=lava;
      c.globalAlpha=(i ? .86:.22)*(.86+.14*sin(t*2+j));
      c.lineWidth=max(.7,r*(i ? .005:.024));
      c.beginPath();
      for(let k=0;k<=40;k++){
        const y=k*length/40;
        const x=offset*(1+4*y)+.012*sin(y*51+j)+.005*sin(y*137+3*j);
        c.lineTo(x*r,y*r);
      }
      c.stroke();
    }
  }
};

const roseSeed=Math.random()*1000;
const cathedral:Effect=(c,w,h,r,t,b,m,a,seconds=0)=>{
  const hue=204+seconds*3;
  c.rotate(.055*t);
  c.scale(r,r);
  c.lineWidth=max(.003,1.1/r);
  light(c,0,0,1.25,'hsl('+hue+',75%,18%)');

  // Keep the tracery fixed while individual rings change independently.
  for(let i=0;i<5;i++){
    const radius=[.115,.35,.64,.915,.96][i];
    c.strokeStyle='hsl('+(hue+i*28)+',75%,70%)';
    c.beginPath();c.arc(0,0,radius,0,turn);c.stroke();
  }
  for(let i=0;i<72;i++){
    const angle=i*turn/72;
    c.fillStyle='hsl('+(hue+45*(i%3))+',94%,'+(48+20*a)+'%)';
    dot(c,.937*cos(angle),.937*sin(angle),.011+.005*b);
  }

  function ring(layer:number,epoch:number,opacity:number){
    if(opacity<=0) return;
    // One seed per design, shared by every sector for radial symmetry.
    function pick(slot:number){
      const n=sin(roseSeed+layer*71.3+epoch*37.7+slot*13.9)*43758.5453;
      return n-Math.floor(n);
    }
    const count=[8,10,12,16][Math.floor(pick(1)*4)]*(layer===2?2:1);
    const inner=[.12,.355,.645][layer];
    const outer=[.345,.635,.91][layer];
    const span=outer-inner;
    const center=inner+span*(.42+.16*pick(2));
    const width=center*sin(PI/count)*(.78+.14*pick(3)+.07*m);
    const style=Math.floor(pick(4)*3);
    const tint=hue+layer*47+pick(5)*55;
    const offset=30+pick(6)*65;
    c.save();
    c.globalAlpha=opacity;
    c.rotate(pick(7)*turn/count+.045*sin(t*.4+layer*2));
    for(let i=0;i<count;i++){
      c.rotate(turn/count);
      const color=tint+(i%2)*offset;
      c.strokeStyle='hsl('+color+',95%,78%)';
      c.fillStyle='hsl('+color+',89%,'+(23+12*a+6*sin(t+layer))+ '%)';
      c.beginPath();
      c.moveTo(inner,0);
      if(style===0){
        // Pointed Gothic arches.
        c.bezierCurveTo(center,-width*1.35,center,-width*1.35,outer,0);
        c.bezierCurveTo(center,width*1.35,center,width*1.35,inner,0);
      }else if(style===1){
        // Faceted panes.
        c.lineTo(center-span*.13,-width*.74);c.lineTo(center+span*.16,-width);
        c.lineTo(outer,0);
        c.lineTo(center+span*.16,width);c.lineTo(center-span*.13,width*.74);
      }else{
        // Paired lobes with a narrow waist.
        for(let side=-1;side<=1;side+=2){
          const start=side<0?inner:outer, end=side<0?outer:inner;
          c.quadraticCurveTo((start+center)/2,side*width*1.45,center,side*width*.38);
          c.quadraticCurveTo((end+center)/2,side*width*1.45,end,0);
        }
      }
      c.closePath();c.fill();c.stroke();
      const jewel=Math.min(width,span*.42)*(.3+.23*pick(8)+.09*b);
      c.fillStyle='hsl('+(color+offset)+',96%,62%)';
      dot(c,center,0,jewel);
      c.stroke();
      if(pick(9)>.42){
        c.fillStyle='#ffedbf';
        dot(c,inner+.21*span,0,.008);
        dot(c,outer-.21*span,0,.008);
      }
    }
    c.restore();
  }

  for(let layer=0;layer<3;layer++){
    const cycle=seconds/[13,17,21][layer]+layer*.29;
    const epoch=Math.floor(cycle);
    const u=max(0,(cycle-epoch-.7)/.3);
    const blend=u*u*(3-2*u);
    ring(layer,epoch,1-blend);
    ring(layer,epoch+1,blend);
  }
  light(c,0,0,.19+.1*b,'#fffacf');
  c.fillStyle='#fff3cd';
  dot(c,0,0,.035+.018*b);
};

const rainSeed=Math.random()*1000;
const drops:Effect=(c,w,h,r,t,b,m,a,seconds=0)=>{
  c.globalCompositeOperation='lighter';
  light(c,0,0,max(w,h)*.69,'#081b30');
  // Sample a rolling window of impacts, including rain before the first frame.
  // Positions and expansion depend only on elapsed time, never on a beat.
  const interval=.62;
  const latest=Math.floor(seconds/interval);
  const unit=max(r,Math.min(w,h)*.31);
  for(let id=latest-16;id<=latest;id++){
    const seed=rainSeed+id*71.37;
    const random=(slot:number)=>{
      const value=sin(seed+slot*137.53)*43758.5453;
      return value-Math.floor(value);
    };
    const age=seconds-(id+.94*random(0))*interval;
    const life=6.8+2.6*random(1);
    if(age<=0 || age>=life) continue;
    const p=age/life;
    const x=(random(2)-.5)*w*.93;
    const y=(random(3)-.5)*h*.82;
    const hue=(156+seconds*3+120*((id%3+3)%3))%360;
    const size=.68+.54*random(4);
    const radius=unit*size*(.018+.94*p);
    const fade=(1-p)*(1-p)*Math.min(1,age*4);
    c.save();
    c.translate(x,y);
    c.scale(1,.54+.15*(y/h+.5));
    c.globalAlpha=fade*(.84+.08*b);
    light(c,0,0,unit*size*(.19+.45*p),'hsl('+hue+',90%,18%)');

    // Diffuse shoulders and a thin crest on each travelling wave.
    for(let j=0;j<3;j++){
      const crest=radius-unit*size*j*.081;
      if(crest<=0) continue;
      const blur=unit*size*(.026+.048*p);
      const outer=crest+blur;
      const wave=c.createRadialGradient(0,0,max(0,crest-blur),0,0,outer);
      const center=crest<blur?crest/outer:.5;
      const tint='hsla('+hue+',95%,62%,';
      wave.addColorStop(0,tint+'0)');
      wave.addColorStop(center*.72,tint+'.21)');
      wave.addColorStop(center,'hsl('+hue+',95%,79%)');
      wave.addColorStop(center+.065,tint+'.48)');
      wave.addColorStop(center+.24,tint+'.13)');
      wave.addColorStop(1,tint+'0)');
      c.globalAlpha=fade*(.91+.06*m)*(1-j*.28)*Math.min(1,crest/blur);
      c.fillStyle=wave;
      c.fillRect(-outer,-outer,2*outer,2*outer);
    }
    if(age<1.6){
      c.globalAlpha=fade*(1-age/1.6)*(.9+.08*a);
      light(c,0,0,unit*.087*size,'hsl('+hue+',100%,86%)');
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

const murmuration:Effect=(c,w,h,r,t,b,m,a,seconds=0)=>{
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
    const spread=(.12+.25*b+.13*cos(phase*3))*r;
    const x=w*(u-.5)*.84+spread*sin(i*37+t*.8);
    const y=r*(.38*sin(phase*1.6)+.18*cos(phase*3+t))+spread*cos(i*13+t);
    const wing=max(1,r*(.012+.009*sin(i)+.008*a));
    const flap=wing*sin(t*7+i*.24);
    c.strokeStyle=i%5?cool:warm;
    c.globalAlpha=.32+.36*m+.26*abs(sin(i));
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

