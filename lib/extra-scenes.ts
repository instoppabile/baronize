import { translucent } from './visual-color.ts';
const {sin,cos,PI,abs,max,hypot}=Math;
const turn=2*PI;
type Brush=CanvasRenderingContext2D;
type Effect=(c:Brush,w:number,h:number,r:number,t:number,bass:number,mid:number,high:number)=>void;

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

const aurora:Effect=(c,w,h,r,t,b,m,a)=>{
  c.globalCompositeOperation='lighter';
  light(c,0,0,w*.7,'#092344');
  const step=max(2,w/340);
  for(let k=0;k<3;k++){
    const g=c.createLinearGradient(0,0,0,-h*.64);
    g.addColorStop(0,['#41ffc6','#38caff','#d56eff'][k]);
    g.addColorStop(.14,'#136c89');
    g.addColorStop(1,'transparent');
    c.fillStyle=g;
    for(let x=-w/2;x<w/2;x+=step){
      const u=x/w*9+k*2+t*.38;
      const y=r*(.48-k*.31+(.32+.2*b)*sin(u+sin(2*u-t*.6))+.12*cos(3*u+t));
      c.globalAlpha=(.46+.33*sin(28*u+t)+.2*a);

      // The gradient follows each fold.
      c.translate(0,y);
      c.fillRect(x,0,step+.2,-h*(.45+.18*m+.09*cos(u*5)));
      c.translate(0,-y);
    }
  }
};

const helix:Effect=(c,w,h,r,t,b,m,a)=>{
  c.rotate(w>h?-.24:-1.32);
  c.globalCompositeOperation='lighter';
  light(c,0,0,r*1.6,'#25103c');
  for(let i=-38;i<=38;i++){
    const x=i*r/25, phase=i*.17+t*1.5;
    const y=sin(phase)*r*(.36+.14*b);
    const axis=r*.13*sin(x/r*3+t*.6);
    c.strokeStyle='rgba(152,140,255,'+(.18+.34*m)+')';
    c.lineWidth=max(1,r*.006);
    c.beginPath();c.moveTo(x,axis-y);c.lineTo(x,axis+y);c.stroke();
    for(const side of [-1,1]){
      const z=(1+side*cos(phase))/2;
      const size=r*(.009+.021*z+.009*a);
      const color=side>0?'#33ecff':'#ff428a';
      c.globalAlpha=.4+.6*z;
      light(c,x,axis+y*side,size*3,translucent(color,0x88));
      c.fillStyle=color;
      dot(c,x,axis+y*side,size);
    }
  }
};

const caldera:Effect=(c,w,h,r,t,b,m,a)=>{
  c.globalCompositeOperation='lighter';
  light(c,0,.54*r,r,'#902009');
  c.lineCap='round';
  // Ballistic arcs with different launch speeds and a crosswind.
  for(let i=1;i<=480;i++){
    const p=(t*(.26+.09*sin(i))+i*.618)%1;
    const height=.6+.33*cos(i*71)+.24*b;
    const vx=sin(i*37)*(.18+.6*m);
    const x=(q:number)=>r*(vx*q*1.8+.16*q*q*sin(t-q*3));
    const y=(q:number)=>r*(.63-5*height*q*(1-q));
    const q=max(0,p-.016-.025*a);
    c.globalAlpha=(1-p)*.95;
    c.lineWidth=max(.8,r*(.006+.004*cos(i)));
    c.strokeStyle=p<.24?'#fff095':p<.55?'#ff8b21':'#fa3024';
    c.beginPath();c.moveTo(x(q),y(q));c.lineTo(x(p),y(p));c.stroke();
  }
};

const cathedral:Effect=(c,w,h,r,t,b,m,a)=>{
  c.rotate(.09*t);
  light(c,0,0,r*1.25,'#381451');
  for(let i=0;i<16;i++){
    c.rotate(turn/16);
    for(let j=0;j<5;j++){
      const d=r*(.14+j*.16+.055*sin(t+j)+.08*b);
      const width=d*(.1+.08*m);
      const hue=185+j*34+24*sin(.35*t+i*PI);
      c.fillStyle=`hsla(${hue},95%,55%,${.23+.36*a})`;
      c.strokeStyle=`hsl(${hue},100%,77%)`;
      c.lineWidth=max(.7,r*.004);
      c.beginPath();
      c.moveTo(d-r*.13,0);c.lineTo(d,width);
      c.lineTo(d+r*.14,0);c.lineTo(d,-width);
      c.closePath();c.fill();c.stroke();
    }
  }
  light(c,0,0,r*(.19+.13*b),'#fffacf');
};

const sonar:Effect=(c,w,h,r,t,b,m,a)=>{
  c.globalCompositeOperation='lighter';
  for(let k=0;k<3;k++){
    const x=r*.53*cos(k*turn/3+t*.22), y=r*.42*sin(k*turn/3+t*.37);
    c.strokeStyle=['#29ffb1','#488aff','#ef65ff'][k];
    for(let j=0;j<12;j++){
      const p=((j+t*1.8)%12)/12;
      c.globalAlpha=(1-p)**2*(.55+.45*m);
      c.lineWidth=max(1,r*(.005+.012*b));
      c.beginPath();
      c.ellipse(x,y,p*r*2.35,p*r*1.6,0,0,turn);c.stroke();
    }
    c.globalAlpha=1;
    light(c,x,y,r*(.16+.1*a),'#dcffff');
  }
};

const mosaic:Effect=(c,w,h,r,t,b,m,a)=>{
  const s=max(8,w/46,h/38);
  for(let row=-Math.ceil(h*.65/s);row<=h/s;row++){
    for(let col=-Math.ceil(w/(2*s)+1);col<=w/(2*s);col++){
      const x=col*s+(row%2)*s/2,y=row*s*.87;
      const wave=sin(hypot(col+6*sin(t*.4),row)*.55-t*2)+cos(col*.35+row*.24+t);
      const v=.5+.24*wave;
      const size=s*(.11+.36*v+.08*b);
      c.fillStyle=`hsl(${14+45*v+20*sin(t*.4)+m*30},95%,${6+v*v*(52+22*a)}%)`;
      c.beginPath();
      for(let j=0;j<6;j++){
        const angle=(j+.5)*turn/6+.48*(1-v);
        c.lineTo(x+size*cos(angle),y+size*sin(angle));
      }
      c.closePath();c.fill();
    }
  }
};

const murmuration:Effect=(c,w,h,r,t,b,m,a)=>{
  c.globalCompositeOperation='lighter';
  light(c,0,0,max(w,h)*.6,'#102447');
  for(let i=0;i<640;i++){
    const u=i/640, phase=u*5+t*.56;
    const spread=(.12+.25*b+.13*cos(phase*3))*r;
    const x=w*(u-.5)*.84+spread*sin(i*37+t*.8);
    const y=r*(.38*sin(phase*1.6)+.18*cos(phase*3+t))+spread*cos(i*13+t);
    const wing=max(1,r*(.012+.009*sin(i)+.008*a));
    const flap=wing*sin(t*7+i*.24);
    c.strokeStyle=i%5?'#88cfff':'#ffe6b1';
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
  {name:'Sonar',draw:sonar},
  {name:'Mosaic',draw:mosaic},
  {name:'Murmuration',draw:murmuration}
];

