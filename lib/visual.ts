const { sin, cos, PI, exp, min, max } = Math;
const tau = PI * 2;
export const scenes = ['Prism EQ','Spectrum','Halo','Silk','Warp','Eclipse','Outrun','Medusa','Hypercube','Nebula','Papillon','Tesla'];
const palettes = [
  ['#51faff','#6384ff','#cc6bff','#ff658f'],
  ['#37ffba','#9cfe58','#ffcd48','#ff583b'],
  ['#ff436f','#ff983d','#fb57fa','#834fff'],
  ['#ffec99','#ff8036','#ff4934','#ffcb75'],
  ['#54eeff','#6150ff','#fe45bb','#ffab52'],
  ['#74ffef','#267fff','#a385ff','#fb83ec'],
  ['#c5ff57','#36cc82','#63fff0','#f4ffce'],
  ['#ffeabe','#7647ff','#81cbff','#ff8adc'],
  ['#ff4a96','#ff7038','#ffca54','#fff4cc'],
  ['#6defff','#416aff','#ae68ff','#ffebff']
];

export function animate(canvas: HTMLCanvasElement, index: number, signal: () => AnalyserNode | null,
  playing: () => boolean, initialPause: boolean) {
  let paused=initialPause;
  const ctx = canvas.getContext('2d')!;
  const scene=index-2;
  const colors = palettes[max(0,scene)];
  const levels=new Float32Array(1024), peaks=new Float32Array(1024);
  const fft=new Float32Array(1024);
  let top=0,bottom=0;
  const bins = new Uint8Array(1024);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let w=0,h=0, frame=0, last=0, age=0, t=0, bass=0, mid=0, high=0, visible=true;
  const stars = Array.from({length:540}, (_,i)=>[i*2.39996,Math.random(),Math.random()]);
  function band(lo:number,hi:number, hz:number) {
    const start=Math.floor(lo/hz), end=min(bins.length,Math.ceil(hi/hz));
    let sum=0;
    for(let i=start;i<end;i++) sum+=bins[i];
    return sum/(255*max(1,end-start));
  }
  function draw(now:number) {
    frame=0;
    if(!visible || !w || !h) return;
    const still=paused || reduced.matches;
    const meter=signal();
    if(!still) frame=requestAnimationFrame(draw);
    if(!still && now-last < (meter||playing()?15:32)) return;
    const dt=min(.05,(now-last)/1000);
    last=now;
    age+=dt;
    const intro=still?0:exp(-age*4);
    if(meter && (!still || age===dt)) {
      if(scene<0) meter.getFloatFrequencyData(fft);
      else meter.getByteFrequencyData(bins);
      const hz=meter.context.sampleRate/meter.fftSize;
      const smooth=(v:number,target:number)=>v+(target-v)*(1-exp(-dt*(target>v?30:6)));
      bass=smooth(bass,band(35,165,hz));
      mid=smooth(mid,band(220,1900,hz));
      high=smooth(high,band(3200,11000,hz));
    } else if(!meter) {
      bins.fill(0);
      bass=.21+.12*sin(t*2); mid=.23+.1*cos(t); high=.16;
    }
    if(!still) t+=dt*(meter ? .42+bass*1.6 : playing()?1:.36)+intro*dt*3;
    // Keep every scene close to its palette, including meters and fixed accents.
    canvas.style.filter=`hue-rotate(${7*sin(t*.13)+2*sin(t*.29)}deg)`;
    ctx.setTransform(canvas.width/w,0,0,canvas.height/h,canvas.width/2,canvas.height/2);
    ctx.globalCompositeOperation='source-over';
    ctx.fillStyle='#04050b';ctx.fillRect(-w/2,-h/2,w,h);
    const safeW=max(1,w*.92), safeH=max(1,h-top-bottom);
    const r=scene===2 ? Math.hypot(w,h)*.69 : min(h,w)*.34;
    const halo=ctx.createRadialGradient(0,0,0,sin(t*.31)*w*.09,cos(t*.42)*h*.06,max(w,h)*.69);
    halo.addColorStop(0,colors[1]+'10');halo.addColorStop(.45,colors[1]+'26');halo.addColorStop(1,'transparent');
    ctx.fillStyle=halo;ctx.fillRect(-w/2,-h/2,w,h);
    ctx.globalCompositeOperation='lighter';
    if(scene<0) {
      ctx.translate(0,(top-bottom)/2);
      drawMeter(ctx,scene===-2,safeW,safeH,t,dt,levels,peaks,fft,meter,intro);
      return;
    }
    if(scene!==9) for(const [a,d,s] of stars) {
      const depth=(d+t*(scene===2 ? .18 : .023))%1;
      const distance=depth*depth*Math.hypot(w,h)*.55+min(w,h)*.1;
      const size=(.35+s*1.45)*(1+high);
      ctx.fillStyle=colors[s>.5?0:2];ctx.globalAlpha=(.15+s*.65)*sin(depth*PI);
      if(scene===0 || scene===1) ctx.globalAlpha*=.28;
      ctx.fillRect(cos(a)*distance,sin(a)*distance,size,size);
    }
    const immersive=scene===2 || scene===4 || scene===7;
    if(!immersive) {
      ctx.translate(0,(top-bottom)/2);
      ctx.scale(1-.62*intro,1-.62*intro);
    }
    if(scene===0 || scene===1) {
      ctx.save();
      drawRibbons(ctx,scene===0,safeW,safeH,t,bass,mid,high,colors,bins);
      ctx.restore();
      ctx.globalAlpha=1;
      return;
    }
    const ink=ctx.createLinearGradient(-r,-r*.45,r,r*.45);
    colors.forEach((c,i)=>ink.addColorStop(i/3,c));
    ctx.strokeStyle=ink;
    ctx.globalAlpha=1;
    if(scene>=3) {
      ctx.save();
      // Half extents include motion and the loudest possible input.
      const bounds=[[2,1.15],[1,1.15],[1.04,1.21],[1.28,1.28],[1.81,1.55],[1.55,1.27],[1,1]];
      const [rx,ry]=bounds[scene-3];
      const unit=scene===4 ? h/2 : scene===7 ? max(w*.51,h*.86) :
        min(safeW/(2*rx),safeH/(2*ry));
      ctx.scale(unit,unit);
      drawScene(ctx,scene,(immersive?w:safeW)/unit,(immersive?h:safeH)/unit,t,bass,mid,high,colors,bins);
      ctx.restore();
      return;
    }
    const layers=64, steps=w<540?144:260;
    for(let j=0;j<layers;j++) {
      const z=(j/layers+t*.16)%1;
      ctx.beginPath();
      for(let i=0;i<=steps;i++) {
        const a=i/steps*tau;
        const radius=r*(.055+.95*z**2)*(1+.115*cos(6*a+t+z*6)+bass*.14);
        const angle=a+z*2-t*.4;
        ctx.lineTo(radius*cos(angle)+w*.12*(1-z)*sin(z*5+t),
          radius*sin(angle)+h*.13*(1-z)*cos(z*4+t));
      }
      ctx.closePath();
      ctx.globalAlpha=min(1,z*10,(1-z)*6)*.8;
      ctx.lineWidth=.6+z*z*2;
      ctx.stroke();
      if(j%5===0) {
        ctx.globalAlpha*=.16;ctx.lineWidth=6+high*8;ctx.stroke();
      }
    }
    ctx.globalAlpha=1;
  }
  function refresh(){
    cancelAnimationFrame(frame);
    frame=requestAnimationFrame(draw);
  }
  const resize=new ResizeObserver(()=>{
    w=canvas.clientWidth;h=canvas.clientHeight;
    const head=canvas.parentElement?.querySelector<HTMLElement>('.vision-head');
    const dock=canvas.parentElement?.querySelector<HTMLElement>('.vision-dock');
    top=head ? head.offsetTop+head.offsetHeight+12 : 65;
    bottom=dock ? h-dock.offsetTop+12 : 76;
    const scale=min(devicePixelRatio,1.75,Math.sqrt(2400000/max(1,w*h)));
    canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
    refresh();
  });
  const visibility=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;refresh();});
  visibility.observe(canvas);resize.observe(canvas);
  reduced.addEventListener('change',refresh);
  return {
    pause(value:boolean){
      paused=value;
      if(value) cancelAnimationFrame(frame);
      else refresh();
    },
    destroy(){
      cancelAnimationFrame(frame);
      canvas.style.removeProperty('filter');
      resize.disconnect();
      visibility.disconnect();
      reduced.removeEventListener('change',refresh);
    }
  };
}

function drawRibbons(c:CanvasRenderingContext2D,ring:boolean,w:number,h:number,t:number,
  bass:number,mid:number,high:number,p:string[],bins:Uint8Array) {
  const scale=ring ? min(w,h)*.45 : h*.41;
  const span=ring?scale:w/2;
  const steps=w<540?180:320;
  const strands=ring?36:24;
  c.lineJoin='round';
  // Sample the spectrum once along each ribbon and soften the gaps between bins.
  const power=new Float32Array(steps+1);
  for(let i=0;i<=steps;i++){
    const f=i/steps;
    const k=Math.floor(3+240*(ring ? .5-.5*cos(tau*f) : f)**2);
    power[i]=(bins[k-2]+2*bins[k-1]+3*bins[k]+2*bins[k+1]+bins[k+2])/2295;
  }
  if(ring){
    const haze=c.createRadialGradient(0,0,0,0,0,scale);
    haze.addColorStop(0,'#00000000');haze.addColorStop(.64,p[1]);
    haze.addColorStop(1,p[2]+'00');
    c.fillStyle=haze;c.globalAlpha=.16+.12*bass;
    c.fillRect(-scale,-scale,scale*2,scale*2);
  }
  for(let band=0;band<(ring?2:3);band++){
    const shift=band*2.1;
    const ink=c.createLinearGradient(-span,-scale*.35,span,scale*.35);
    for(let k=0;k<4;k++) ink.addColorStop(k/3,p[(k+band)%4]);
    c.strokeStyle=ink;
    // Project a twisting strip. Its edges meet at the folds and catch the light.
    for(let j=0;j<=strands;j++){
      const v=2*j/strands-1;
      c.beginPath();
      for(let i=0;i<=steps;i++){
        const f=i/steps,a=f*tau;
        if(ring){
          const twist=3*a-t+band*PI;
          const center=.63+.1*bass+.09*sin(twist)+.046*cos(5*a+1.3*t)
            +.054*power[i]*sin(12*a-2*t);
          const radius=scale*(center+v*(.094+.055*mid)*cos(2*a+t*.73+shift)
            +.024*v*v*sin(7*a-t));
          const angle=a+.09*v*sin(twist);
          c.lineTo(radius*cos(angle),radius*sin(angle));
        } else {
          const fold=1.6*a-t*.8+shift;
          const wave=(.42+.2*bass)*sin(1.23*a-t+shift)
            +(.13+.07*mid)*cos(2.4*a+t*.67+shift);
          const drape=.23*v*sin(fold)+.09*v*v*cos(2*a+t+shift)
            +.065*power[i]*sin(5*a-t*2+shift+v);
          c.lineTo((2*f-1)*span,scale*sin(PI*f)**.72*(wave+drape));
        }
      }
      if(ring)c.closePath();
      const edge=j===0||j===strands;
      c.globalAlpha=edge ? .64+.24*high : .085+.085*(.5+.5*cos(5*v-t+shift));
      c.lineWidth=edge?1.35:.85;
      c.stroke();
      if(edge){
        c.globalAlpha=.105;c.lineWidth=5+high*4;c.stroke();
        c.globalAlpha=.03;c.lineWidth=14;c.stroke();
      }
    }
  }
}

function drawScene(c:CanvasRenderingContext2D,scene:number,w:number,h:number,t:number,
  bass:number,mid:number,high:number,p:string[],bins:Uint8Array) {
  function stroke(alpha:number,width=.006) {
    c.globalAlpha=alpha;
    c.lineWidth=width;
    c.stroke();
  }
  function glow(x:number,y:number,r:number,color:string,opacity:number) {
    const light=c.createRadialGradient(x,y,0,x,y,r);
    light.addColorStop(0,color);light.addColorStop(1,color+'00');
    c.fillStyle=light;c.globalAlpha=opacity;c.fillRect(x-r,y-r,2*r,2*r);
  }
  if(scene===3) {
    // A black disc occludes the rear half of a tilted accretion disc.
    const core=.49+bass*.105;
    c.rotate(-.23+.07*sin(t));
    glow(0,0,1.32,p[1],.68);
    for(const front of [false,true]) {
      if(front) {
        c.globalCompositeOperation='source-over';c.globalAlpha=1;
        c.fillStyle='#030207';c.beginPath();c.arc(0,0,core,0,tau);c.fill();
        c.globalCompositeOperation='lighter';
        c.strokeStyle=p[0];stroke(.96,.014);stroke(.25,.06);
      }
      for(let j=0;j<90;j++) {
        const u=j/90, radius=.62+u*1.35;
        c.beginPath();
        for(let i=0;i<=120;i++){
          const a=PI*i/120+(front?0:PI);
          const x=radius*cos(a), y=radius*sin(a)*.14;
          const bend=front ? .04 : -.59-mid*.18;
          c.lineTo(x,y+bend*exp(-x*x*3)*(1-u)+.013*sin(a*8-t*4+j*.27));
        }
        c.strokeStyle=p[j%3];stroke((1-u)*(.22+.16*sin(j*4+t*3)),.008);
      }
    }
    glow(-core,0,.24,p[0],.78+high*.2);
  } else if(scene===4) {
    const horizon=.16, sun=min(w*.41,.48+bass*.09);
    const sky=c.createLinearGradient(0,-1,0,1);
    sky.addColorStop(0,'#24105c');
    sky.addColorStop(.46,'#a01571');
    sky.addColorStop(.58,'#ff5537');
    sky.addColorStop(.62,'#441261');
    sky.addColorStop(1,'#0b133e');
    c.fillStyle=sky;c.globalAlpha=.58;c.fillRect(-w/2,-1,w,2);
    glow(0,-.3,1.28,p[2],.55);
    const sunset=c.createLinearGradient(0,-1,0,horizon);
    sunset.addColorStop(0,'#ffec70');sunset.addColorStop(1,'#ff147f');
    c.fillStyle=sunset;c.globalAlpha=1;
    for(let i=0;i<24;i++){
      const y=(i+.5)/12-1, x=sun*Math.sqrt(1-y*y);
      c.fillRect(-x,horizon-sun*2+i*sun/12,2*x,sun/12*(1.02-.65*(i/24)**2));
    }
    for(let j=0;j<40;j++){
      const z=((j+t*4)%40)/37;
      c.beginPath();
      for(let i=0;i<=144;i++){
        const x=w*(i/144-.5), a=Math.abs(x);
        const ridge=(1-exp(-a*a*1.7))*(.4+.18*sin(5*x+z*9+t)+.11*cos(11*x-z*5)+mid*.3);
        c.lineTo(x,horizon+z*z*(h*.5-horizon)-ridge*max(0,1-z));
      }
      c.strokeStyle=j%3===0?p[0]:p[2];stroke(.34+.38*z,.006+z*.007);
    }
    c.strokeStyle=p[1];
    for(let i=-14;i<=14;i++){
      c.beginPath();c.moveTo(0,horizon);c.lineTo(i*w/26,h*.5);stroke(.46);
    }
  } else if(scene===5) {
    c.translate(0,-.27+.09*sin(t*2));
    const size=.68+.16*sin(t*2)+bass*.14;
    glow(0,-.17,.82,p[1],.38);
    for(let j=0;j<64;j++){
      const a=j*2.4, x=cos(a)*size;
      c.beginPath();
      for(let i=0;i<=90;i++){
        const u=i/90;
        c.lineTo(x*(1-u*.77)+u*(.21*sin(u*7-t*2)+.085*cos(a+u*16-t*3)),
          .08*sin(a)+u*(1.25-.43*Math.abs(x)+.11*sin(j*33)));
      }
      c.strokeStyle=p[j%4];stroke(.16+.09*sin(a+t),.005+high*.004);
      c.beginPath();
      for(let i=0;i<=70;i++){
        const b=i*PI/140;
        c.lineTo(x*sin(b),-.64*cos(b)+sin(a)*.13*sin(b)+.055*cos(a*9+t)*sin(b)**6);
      }
      stroke(.36,.008);
      c.beginPath();c.ellipse(0,-.64*cos(j/64*PI/2),size*sin(j/64*PI/2),.12*sin(j/64*PI/2),0,0,tau);
      stroke(.14);
    }
  } else if(scene===6) {
    const points:number[][]=[];
    for(let i=0;i<16;i++){
      const v:number[]=[1,2,4,8].map(bit=>i&bit?1:-1);
      const rotate=(a:number,b:number,q:number)=>{
        const x=v[a],y=v[b];v[a]=x*cos(q)-y*sin(q);v[b]=x*sin(q)+y*cos(q);
      };
      rotate(0,3,t*.7);rotate(1,2,t*.53+.4);rotate(0,1,t*.31);rotate(2,3,mid+.5);
      const k=(.38+.08*bass)/(1-.21*v[3]-.12*v[2]);
      points.push([v[0]*k,v[1]*k,k]);
    }
    points.forEach(([x,y,k],i)=>{
      glow(x,y,.09+high*.1,p[0],.84);
      for(const bit of [1,2,4,8]) if(!(i&bit)){
        const [X,Y]=points[i|bit];
        c.strokeStyle=p[bit%4];c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);
        stroke(min(1,k*1.7),.012*k);stroke(.1,.04);
        const u=(t*.6+i*.17)%1;glow(x+(X-x)*u,y+(Y-y)*u,.039,p[3],.95);
      }
    });
  } else if(scene===7) {
    c.rotate((h>w?PI/2:0)-.38+.12*sin(t*.4));
    glow(0,0,1.35,p[2],.22);
    for(let i=1;i<=5600;i++){
      const u=(i*.618034)%1, d=.04+u*u*1.62;
      const a=i%3*tau/3+u*5+t*.24+sin(t*.38)/(.55+d)+.3*sin(i*72.314);
      const x=d*cos(a), y=d*sin(a)*(.56+mid*.17)+.13*sin(i*27.42+t)*u;
      const size=(.002+.006*(.5+.5*cos(i*11+t*4)))*(1+high);
      if(i%91===0) glow(x,y,.19,p[i%3],.09);
      c.globalAlpha=.32+.5*(1-u);c.fillStyle=p[i%4];c.fillRect(x,y,size,size);
    }
    glow(0,0,.44+bass*.25,p[1],.72);glow(0,0,.23,p[0],1);
  } else if(scene===8) {
    for(const side of [-1,1]){
      c.save();c.scale(side*(.85+.17*sin(t*3)+bass*.11),1);
      for(let j=0;j<86;j++){
        const u=j/86;
        c.beginPath();
        for(let i=0;i<=128;i++){
          const a=i*PI/128;
          const d=(exp(cos(a))-2*cos(4*a)+sin(a/12)**5)*(.105+.23*u);
          c.lineTo(d*sin(a)*(1+.06*sin(8*a+t*3+u*5)),-d*cos(a)+.11+.08*sin(u*9+t)*sin(a));
        }
        c.strokeStyle=p[Math.floor(u*4)];stroke(.16+.13*sin(u*25-t*2),.006+high*.006);
      }
      c.restore();
    }
    glow(0,0,.2,p[2],.74);
  } else {
    // Plasma globe. The contact points glide along the inside of the glass.
    const pulse=.5+.5*sin(t*2.4);
    glow(0,0,1.95,'#4520bf',.32+bass*.2);
    const glass=c.createRadialGradient(0,0,0,0,0,.98);
    glass.addColorStop(0,'#471282');
    glass.addColorStop(.64,'#100528');
    glass.addColorStop(.92,'#251152');
    glass.addColorStop(.985,'#6434ac');
    glass.addColorStop(1,'#a8baff');
    c.fillStyle=glass;c.globalAlpha=.78;
    c.beginPath();c.arc(0,0,.98,0,tau);c.fill();
    c.strokeStyle=p[2];stroke(.1,.065);stroke(.32,.006);
    c.save();
    c.clip();
    c.lineCap='round';c.lineJoin='round';
    for(let j=0;j<4;j++){
      const seed=j*2.37, phase=t*.94+seed;
      const angle=j*PI/2+t*.19+.38*sin(phase)+.12*cos(seed+t*.51);
      const power=.48+.38*cos(phase)+.13*mid;
      c.save();c.rotate(angle);
      const plasma=c.createLinearGradient(0,0,.97,0);
      plasma.addColorStop(0,'#ff509c');
      plasma.addColorStop(.38,'#954bff');
      plasma.addColorStop(.76,'#4e78ff');
      plasma.addColorStop(1,'#ff4bb6');
      c.beginPath();
      for(let i=0;i<=72;i++){
        const u=i/72;
        const bend=.21*sin(phase+u*4)+.043*cos(14*u-t*2+seed)
          +(.009+high*.012)*sin(32*u+t*4+seed);
        c.lineTo(.97*u,sin(PI*u)*bend);
      }
      c.strokeStyle=plasma;
      stroke(power*.08,.21);stroke(power*.14,.12);
      stroke(power*.26,.062);stroke(power*.54,.027);
      c.strokeStyle='#e3ccff';stroke(power*.88,.007+high*.005);
      glow(.97,0,.36,'#d32191',power*.83);
      glow(.97,0,.12,'#ff549c',power);
      c.scale(1,2.4);glow(.97,0,.045,p[3],power);
      c.restore();
    }
    c.restore();
    glow(0,0,.61+.14*bass,'#892aff',.47);
    glow(0,0,.32+.08*bass,'#ff3488',.72+.17*pulse);
    const core=.135+.035*bass;
    const electrode=c.createRadialGradient(-.04,-.05,0,0,0,core);
    electrode.addColorStop(0,'#fffaff');
    electrode.addColorStop(.55,'#ffb3da');
    electrode.addColorStop(.88,'#ff448d');
    electrode.addColorStop(1,'#ffeaff');
    c.globalCompositeOperation='source-over';c.globalAlpha=1;
    c.fillStyle=electrode;c.beginPath();c.arc(0,0,core,0,tau);c.fill();
    c.globalCompositeOperation='lighter';
    c.strokeStyle='#c4eaff';
    c.beginPath();c.arc(0,0,.92,3.68,4.35);stroke(.14,.021);
    c.beginPath();c.arc(0,0,.94,3.83,4.24);stroke(.44,.008);
  }
}

function drawMeter(c:CanvasRenderingContext2D,eq:boolean,w:number,h:number,t:number,dt:number,
  levels:Float32Array,peaks:Float32Array,fft:Float32Array,meter:AnalyserNode|null,intro:number) {
  c.save();
  c.globalCompositeOperation='source-over';
  const left=-w/2+(eq?10:38), right=w/2-14, width=right-left;
  const base=h/2-24, height=max(1,h-40);
  const xAt=(hz:number)=>left+width*Math.log10(hz/20)/3;
  const rainbow=c.createLinearGradient(left,0,right,0);
  ['#ac65ff','#456aff','#00e8ff','#22ffa4','#e6fb49','#ff8035','#ff3283'].forEach((color,i)=>rainbow.addColorStop(i/6,color));
  const n=eq ? min(96,max(18,Math.floor(width/13))) : max(1,min(1024,Math.ceil(width)));
  const hz=meter ? meter.context.sampleRate/meter.fftSize : 0;
  c.font='11px monospace';c.textAlign='center';c.textBaseline='middle';
  c.lineWidth=1;
  for(const f of (w<480?[20,100,1000,20000]:[20,50,100,200,500,1000,2000,5000,10000,20000])){
    const x=xAt(f);
    c.fillStyle='#9daec6';c.fillText(f>=1000?f/1000+'k':String(f),x,base+16);
    if(!eq){c.fillStyle='#adcbff22';c.fillRect(x,base-height,1,height);}
  }
  if(!eq){
    c.textAlign='right';
    for(let d=0;d<=96;d+=height<180?24:12){
      const y=base-height*(1-d/96);
      c.fillStyle='#a5b4ce';c.fillText(d===0?'0 dB':'-'+d,left-6,y);
      c.fillStyle='#adcbff22';c.fillRect(left,y,width,1);
    }
    c.textAlign='left';c.fillStyle='#a5b4ce';c.fillText('Hz',left-24,base+16);
  }
  const step=width/n;
  for(let i=0;i<n;i++){
    const u=(i+.5)/n;
    let target=0;
    if(meter){
      // Max dB per log band. Interpolate when a band is narrower than one FFT bin.
      const lo=20*1000**(i/n)/hz, hi=20*1000**((i+1)/n)/hz;
      const center=(lo+hi)/2, k=Math.floor(center);
      const db=(bin:number)=>max(-96,fft[bin]??-96);
      let value=db(k)+(db(k+1)-db(k))*(center-k);
      for(let j=Math.ceil(lo);j<hi && j<fft.length;j++) value=max(value,db(j));
      target=min(1,max(0,1+value/96));
    } else {
      const beat=(.5+.5*cos(t*6))**5;
      const contour=.51+.16*sin(8*u+t)+.095*cos(37*u-t*2)+.08*sin(u*82+t*3)
        +beat*.22*exp(-((u-.17)**2)*60)+.052*cos(291*u+t*4)+.034*sin(663*u-t*5);
      target=min(.98,max(.025,contour*(.54+.46*sin(PI*u))));
    }
    levels[i]+=(target-levels[i])*(1-exp(-dt*(target>levels[i]?38:7)));
    peaks[i]=max(levels[i],peaks[i]-dt*.17);
  }
  const yAt=(v:number)=>base-height*v*(1-intro);
  if(eq){
    const rows=min(64,max(10,Math.floor(height/8))), pitch=height/rows;
    c.fillStyle=rainbow;
    for(let i=0;i<n;i++){
      const x=left+i*step, bar=step*.76;
      const count=Math.floor(levels[i]*rows*(1-intro));
      c.globalAlpha=.13;
      c.fillRect(x,yAt(levels[i]),bar,base-yAt(levels[i]));
      for(let j=0;j<count;j++){
        c.globalAlpha=.54+.46*j/count;
        c.fillRect(x,base-(j+1)*pitch,bar,pitch*.76);
      }
      c.globalAlpha=1;
      if(peaks[i]>.01) c.fillRect(x,yAt(peaks[i])-3,bar,2);
    }
  } else {
    const trace=(data:Float32Array)=>{
      c.beginPath();
      for(let i=0;i<n;i++) c.lineTo(left+(i+.5)*step,yAt(data[i]));
    };
    c.lineJoin='round';
    trace(peaks);c.strokeStyle='#cbeaff88';c.lineWidth=1;c.stroke();
    trace(levels);c.strokeStyle=rainbow;c.lineWidth=2;c.stroke();
    c.globalAlpha=.15;c.lineWidth=7;c.stroke();
    c.lineTo(right,base);c.lineTo(left,base);c.closePath();
    c.globalAlpha=.37;c.fillStyle=rainbow;c.fill();
    const shade=c.createLinearGradient(0,base-height,0,base);
    shade.addColorStop(0,'#04050b00');shade.addColorStop(1,'#04050bde');
    c.globalAlpha=1;c.fillStyle=shade;c.fill();
  }
  c.restore();
}
