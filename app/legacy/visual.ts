// Inlined under the page nonce. Keep the browser code ES5-compatible.
export const visualScript = String.raw`
function createVisual(){
  var panel=el('visual'), stage=el('stage'), canvas=el('art'), open=el('visualToggle');
  var picker=el('scenePicker'), failure=el('visualFailure'), wide=el('wide'), exit=el('exitArt');
  var ctx, mode=0, running=0, last=0, t=0, distance=0, paused=true, releaseStart=null, videoFull=false;
  var W=768,H=432, tau=Math.PI*2, sin=Math.sin, cos=Math.cos, peaks=[], stars=[], palette=[];
  var i, bg, spectrum, glow, original='', active=false;
  var rhythm=null, tap=el('tapTempo'), tapTimer;
  function sample(){
    var value=rhythm && rhythm.read(player,Date.now());
    var hidden=paused||!value||!value.running;
    if(tap.hidden!==hidden)tap.hidden=hidden;
    // Slow TV iframes can stop reporting time while audio keeps playing.
    // Use the free-running ambient clock until a fresh sample arrives.
    if(paused)return {running:false,time:0,beat:0,bpm:value?value.bpm:120};
    return hidden ? null : value;
  }
  tap.onclick=function(){
    if(!rhythm)return;
    tap.textContent=rhythm.tap(player,Date.now())||'Tap ×4';
    clearTimeout(tapTimer);
    tapTimer=setTimeout(function(){tap.textContent='Tap ×4';},1800);
  };
  function init(){
    if(ctx)return true;
    try{ctx=canvas.getContext('2d',{alpha:false});}catch(e){}
    if(!ctx)ctx=canvas.getContext('2d');
    if(!ctx)return false;
    ctx.scale(canvas.width/W,canvas.height/H);
    for(i=0;i<64;i++)peaks.push(0);
    for(i=0;i<192;i++){
      var a=i*2.399963;
      stars.push([cos(a),sin(a),Math.random(),Math.random()]);
    }
    for(i=0;i<360;i+=3)palette.push('hsl('+i+',96%,66%)');
    bg=ctx.createRadialGradient(384,216,2,384,216,425);
    bg.addColorStop(0,'#1b163d');bg.addColorStop(.52,'#080d21');bg.addColorStop(1,'#020309');
    glow=ctx.createRadialGradient(0,0,0,0,0,95);
    glow.addColorStop(0,'#ffffff');glow.addColorStop(.06,'#96edff');
    glow.addColorStop(.32,'rgba(62,115,255,.32)');glow.addColorStop(1,'rgba(105,50,255,0)');
    spectrum=ctx.createLinearGradient(0,0,W,0);
    ['#db4bff','#7c67ff','#35caff','#36ffbe','#ceff64','#ff9d42','#ff407c'].forEach(function(color,n){spectrum.addColorStop(n/6,color);});
    return true;
  }
  function ink(h){return palette[Math.floor((h+720)%360/3)];}
  function level(x){
    var beat=Math.pow(.5+.5*cos(t*11.4+sin(t*.72)*1.5),6);
    var roll=sin(17*x+t*2.7+sin(t*1.7))+sin(32*x-t*3.1)+.6*sin(68*x+t*4);
    return Math.max(.035,Math.min(.96,(.42+.115*roll+.24*beat*(1-x)+.10*sin(t*5+x*8))*(1-.35*x)));
  }
  function eq(dt){
    for(var n=0;n<56;n++){
      var x=21+n*13,v=level(n/56)*335;
      peaks[n]=Math.max(v,peaks[n]-dt*83);
      ctx.fillStyle=ink(290-310*n/56+28*sin(.23*t));
      ctx.fillRect(x,355-v,10,v);
      ctx.globalAlpha=.22;ctx.fillRect(x,362,10,v*.19);ctx.globalAlpha=1;
      ctx.fillStyle='#edfff8';ctx.fillRect(x,348-peaks[n],10,3);
    }
    ctx.fillStyle='rgba(4,5,16,.65)';
    for(var y=355;y>15;y-=9)ctx.fillRect(0,y,W,2);
  }
  function spectral(){
    ctx.fillStyle='#20253c';
    for(var k=1;k<10;k++)ctx.fillRect(0,k*42,W,1);
    for(k=1;k<25;k++)ctx.fillRect(k*32,0,1,H);
    for(var j=2;j>=0;j--){
      ctx.beginPath();ctx.moveTo(0,H);
      for(var n=0;n<=256;n+=2){
        var x=n/256,z=level(x+j*.015),noise=sin(n*4.9+t*8)*sin(n*1.25-t*5);
        var y=361-325*z+noise*32+sin(n*.66+t*9)*11-j*12;
        ctx.lineTo(n*3,y);
      }
      ctx.strokeStyle=spectrum;ctx.lineWidth=j?1:2.5;
      ctx.globalAlpha=j ? 0.24:1;ctx.stroke();
      ctx.lineTo(W,H);ctx.closePath();ctx.fillStyle=spectrum;
      ctx.globalAlpha=j ? 0.045:.28;ctx.fill();ctx.globalAlpha=1;
    }
  }
  var colorTime=0, rim=[], prism=[273,228,185,155,68,22,336];
  function warpColor(pos){
    var k=Math.floor(pos),u=Math.max(0,2*(pos-k)-1);
    var a=prism[k%7],b=prism[(k+1)%7];
    return ink(a+((b-a+540)%360-180)*u*u*(3-2*u));
  }
  var warpTempo=120,warpBeat=0,warpFlow=.5;
  function warp(){
    // Cache the unit circle and its sixth harmonic for all tunnel layers.
    if(!rim.length)for(var i=0;i<48;i++){
      var a=i*tau/48;
      rim.push([cos(a),sin(a),cos(6*a),sin(6*a)]);
    }
    ctx.save();ctx.translate(384,216);
    var color=colorTime*.1,low=.27,mid=.32,high=.3;
    var left=warpColor(color),right=warpColor(color+2);
    var gradient=ctx.createLinearGradient(-276,0,276,0);
    gradient.addColorStop(0,left);gradient.addColorStop(.5,warpColor(color+1));gradient.addColorStop(1,right);
    for(var m=0;m<stars.length;m++){
      var star=stars[m],p=(star[2]+t*.18)%1,d=43+485*p*p,size=(.65+star[3]*1.6)*(1+high);
      ctx.fillStyle=star[3]>.5?left:right;ctx.globalAlpha=(.15+star[3]*.65)*sin(p*Math.PI);
      ctx.fillRect(star[0]*d,star[1]*d,size,size);
    }
    ctx.strokeStyle=gradient;
    for(var j=0;j<48;j++){
      var mix=j%4===0 ? 1 : j%2===0 ? Math.min(1,warpFlow*2) : Math.max(0,warpFlow*2-1);
      if(mix<.001)continue;
      var z=(j/48+t*.16)%1,r=608*(.055+(.95+.12*mid)*z*z);
      var x=92*(1-z)*sin(z*5+t),y=56*(1-z)*cos(z*4+t);
      var c=cos(z*2-t*.4),s=sin(z*2-t*.4),u=.115*cos(t+z*6),v=.115*sin(t+z*6);
      ctx.beginPath();
      for(i=0;i<rim.length;i++){
        var q=rim[i],rad=r*(1+low*.14+q[2]*u-q[3]*v);
        ctx.lineTo(x+rad*(q[0]*c-q[1]*s),y+rad*(q[1]*c+q[0]*s));
      }
      ctx.closePath();ctx.globalAlpha=.8*Math.min(1,z*10,(1-z)*6)*mix*mix*(3-2*mix);
      ctx.lineWidth=1+2*z*z;ctx.stroke();
      if(j%4===0){ctx.globalAlpha*=.16;ctx.lineWidth=6+high*8;ctx.stroke();}
    }
    ctx.restore();
  }
  var spaceBeat=0;
  function space(dt,pulse){
    var rate=(pulse&&pulse.bpm||120)/60;
    var error=pulse&&pulse.running ? pulse.beat-spaceBeat-dt*rate : 0;
    spaceBeat+=dt*(rate+Math.max(-.38,Math.min(.38,(error-Math.round(error))*3)));
    var speed=.55-.45*cos(Math.PI*Math.max(0,spaceBeat-1)/48);
    distance+=dt*(.075+.31*speed);
    ctx.save();ctx.translate(384+sin(t*.36)*51,216+cos(t*.42)*28);
    ctx.globalCompositeOperation='lighter';
    ctx.globalAlpha=.48;ctx.fillStyle=glow;ctx.fillRect(-95,-95,190,190);
    var hue=(colorTime*8)%360;
    for(var m=0;m<stars.length;m++){
      var star=stars[m],p=(star[2]+distance)%1;
      var d=5+565*p*p*p,tail=d*(.12+.40*speed)*(.4+star[3]);
      var dx=star[0],dy=star[1];
      if(Math.abs(dx*d)>438||Math.abs(dy*d)>248)continue;
      ctx.globalAlpha=Math.min(1,p*2)*(.38+.62*star[3]);
      ctx.strokeStyle=star[3]>.76?'#eefbff':ink(hue+190+(44+20*speed)*star[3]);
      ctx.lineWidth=.65+p*p*(.8+star[3]*1.4);
      ctx.beginPath();ctx.moveTo(dx*d,dy*d);ctx.lineTo(dx*(d+tail+1),dy*(d+tail+1));ctx.stroke();
    }
    ctx.restore();
  }
  function neon(h,width,alpha){
    ctx.strokeStyle=ink(h);ctx.lineWidth=width+6;ctx.globalAlpha=alpha*.13;ctx.stroke();
    ctx.lineWidth=width;ctx.globalAlpha=alpha;ctx.stroke();
  }
  function silk(){
    for(var j=0;j<12;j++){
      ctx.beginPath();
      for(var x=-384;x<=384;x+=12){
        ctx.lineTo(x,106*sin(x*.01+t*1.6+j*.19)+54*cos(x*.016-t*2-j*.11)+5*(j-6));
      }
      neon(160+j*10+colorTime*11,2,.75);
    }
  }
  function halo(){
    for(var n=0;n<80;n++){
      var a=tau*n/80+t*.21,r=86+124*level(Math.abs(n-40)/40);
      ctx.beginPath();ctx.moveTo(81*cos(a),81*sin(a));ctx.lineTo(r*cos(a),r*sin(a));
      ctx.strokeStyle=ink(colorTime*16+n*4.5);ctx.lineWidth=5;ctx.stroke();
    }
    ctx.beginPath();ctx.arc(0,0,74,0,tau);neon(180+colorTime*16,3,1);
  }
  function outrun(){
    var h=310+32*sin(colorTime*.17);
    ctx.fillStyle=ink(h+65);
    for(var y=-84;y<84;y+=7){
      var w=Math.sqrt(84*84-y*y);
      ctx.fillRect(-w,y-76,2*w,y<0?7:5-y*.035);
    }
    ctx.beginPath();
    for(var j=-12;j<=12;j++){ctx.moveTo(j*8,10);ctx.lineTo(j*95,216);}
    for(j=0;j<14;j++){
      var f=((j+t*3)%14)/14;
      y=10+206*f*f;ctx.moveTo(-384,y);ctx.lineTo(384,y);
    }
    neon(h,2,.9);
    ctx.beginPath();ctx.moveTo(-384,9);ctx.lineTo(384,9);neon(h-115,3,1);
  }
  function orrery(){
    for(var j=0;j<6;j++){
      var a=t*(j%2?-.8:1)+j*1.4,r=126+34*j,h=165+j*27+colorTime*9;
      ctx.save();ctx.rotate(.48*sin(t*.32+j));
      ctx.beginPath();
      for(var n=0;n<=60;n++)ctx.lineTo(r*cos(tau*n/60),r*.36*sin(tau*n/60));
      neon(h,1.6,.65);
      ctx.beginPath();ctx.arc(r*cos(a),r*.36*sin(a),6+6*level(j/6),0,tau);
      ctx.fillStyle=ink(h);ctx.globalAlpha=1;ctx.fill();ctx.restore();
    }
  }
  function cathedral(){
    for(var j=0;j<7;j++){
      var sides=6+j*2,r=35+j*42,spin=t*(j%2?-.38:.32);
      ctx.beginPath();
      for(var n=0;n<2*sides;n++){
        var a=spin+n*Math.PI/sides,d=n%2?r:r*(.72+.1*sin(t*2+j));
        ctx.lineTo(d*cos(a),d*sin(a));
      }
      ctx.closePath();neon(265+j*25+colorTime*10,3,.9);
    }
  }
  var accents=[silk,halo,outrun,orrery,cathedral];
  function draw(dt){
    var pulse=null;
    try{pulse=sample();}catch(ignore){rhythm=null;}
    // Keep hue changes smooth through beat accents and ambient speed ramps.
    colorTime+=dt;
    if(mode===2){
      warpTempo+=((pulse&&pulse.bpm||120)-warpTempo)*(1-Math.exp(-dt*.9));
      warpBeat+=dt*warpTempo/60;
      warpFlow=.5+.5*sin(tau*warpBeat/64);
      dt*=warpTempo/120*(.42+1.35*warpFlow);
    }else if(mode!==3&&pulse)dt*=pulse.running ? .65+1.6*Math.exp(-6*((pulse.beat%1+1)%1)):1;
    // Time Traveler already ramps its own speed. Preserve the two meters.
    if(mode>=4){
      var amount=(mode===7||mode===8) ? .32 : .18;
      dt*=1+amount*sin(colorTime*.38+sin(colorTime*.19));
    }
    t+=dt;ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);
    if(mode===0)eq(dt);else if(mode===1)spectral();else if(mode===2)warp();else if(mode===3)space(dt,pulse);
    else{
      ctx.save();ctx.translate(384,216);
      if(mode!==6){ctx.fillStyle=glow;ctx.fillRect(-95,-95,190,190);}
      accents[mode-4]();
      ctx.restore();
    }
  }
  var engine=null, shared=null, names=[], loading=false, failed=false, restartMonitor=null;
  var simple=['EQ','Spectral','Warp','Time Traveler','Silk','Halo','Outrun','Orrery','Cathedral'], generation=0, monitor=0;
  var profile=/Tizen[ /][1-4](?:[.; )]|$)/i.test((window.navigator||{}).userAgent||'')?'limited':'full';
  var blocked={}, misses=0, direction=1;
  function stop(){
    generation++;
    restartMonitor=null;
    if(monitor){clearTimeout(monitor);monitor=0;}
    var old=engine;engine=null;
    if(old)try{old.destroy();}catch(ignore){}
    if(running){clearTimeout(running);running=0;}
    last=0;releaseStart=null;
  }
  function freshCanvas(){
    var next=canvas.cloneNode(false);
    next.width=512;next.height=288;
    canvas.parentNode.replaceChild(next,canvas);
    canvas=next;canvas.onclick=clickCanvas;
  }
  function catalog(list){
    names=list;picker.textContent='';
    for(var j=0;j<names.length;j++){
      var option=document.createElement('option');
      option.textContent=(j<9?'0':'')+(j+1)+' / '+names[j];
      picker.appendChild(option);
    }
  }
  function fail(){
    stop();
    if(shared){
      if(profile==='full'){
        profile='limited';
        choose(mode);
        return;
      }
      blocked[mode]=true;
      if(++misses<3){
        for(var offset=1;offset<names.length;offset++){
          var candidate=(mode+offset*direction+names.length)%names.length;
          if(!blocked[candidate]){choose(candidate);return;}
        }
      }
      profile='basic';
      shared=null;
      freshCanvas();
      catalog(simple);
      choose(0);
      return;
    }
    failed=true;
    failure.hidden=false;
    if(stage.contains(document.activeElement))failure.focus();
  }
  function audible(){
    if(paused)return false;
    try{
      if(player&&player.isMuted&&player.isMuted())return false;
      if(player&&player.getVolume&&player.getVolume()===0)return false;
    }catch(ignore){}
    return true;
  }
  function tick(){
    try{
      var now=Date.now(), motion=1;
      running=0;
      if(audible())releaseStart=null;
      else{
        if(releaseStart===null)releaseStart=now;
        var progress=Math.min(1,Math.max(0,(now-releaseStart)/2000));
        if(!last||progress===1){
          if(!last)draw(0);
          if(!paused)running=setTimeout(tick,250);
          return;
        }
        motion=1-progress*progress*(3-2*progress);
      }
      draw(last?Math.max(0,Math.min(.12,(now-last)/1000))*motion:0);
      last=now;
      running=setTimeout(tick,Math.max(10,55-(Date.now()-now)));
    }catch(e){fail();}
  }
  // Sample a thumbnail only during startup. A canvas readback can be costly on TV.
  function hasImage(){
    if(!canvas.width||!canvas.height)return false;
    try{
      var probe=document.createElement('canvas');
      probe.width=32;probe.height=18;
      var c=probe.getContext('2d');
      c.drawImage(canvas,0,0,32,18);
      var pixels=c.getImageData(0,0,32,18).data;
      for(var j=4;j<pixels.length;j+=4){
        if(Math.abs(pixels[j]-pixels[0])+Math.abs(pixels[j+1]-pixels[1])+Math.abs(pixels[j+2]-pixels[2])>8)return true;
      }
      return false;
    }catch(ignore){return true;}
  }
  function modern(){
    var id=generation, frames=0, blanks=0, visible=false;
    function broken(){if(id===generation)fail();}
    function check(){
      if(id!==generation)return;
      if(document.hidden||stage.hidden||videoFull)return;
      if(audible()){
        if(!visible)visible=hasImage();
        if(!visible&&++blanks>=2)return broken();
        var still=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if(!frames&&!still)return broken();
        if(visible)misses=0;
      }
      frames=0;
      monitor=setTimeout(check,2000);
    }
    var instance=shared.animate(canvas,mode,function(){return null;},function(){return !paused;},false,broken,true,function(){
      frames++;return sample();
    },undefined,profile==='limited',function(){return player;});
    if(id!==generation){
      if(instance)try{instance.destroy();}catch(ignore){}
      return;
    }
    engine=instance;
    restartMonitor=function(){
      if(monitor)clearTimeout(monitor);
      frames=0;
      monitor=setTimeout(check,2000);
    };
    restartMonitor();
  }
  function ready(){
    if(!loading)return;
    loading=false;
    shared=Array.from&&Math.hypot&&Math.log2&&Math.log10&&window.BaronVisuals;
    if(!shared||!shared.scenes||!shared.scenes.length||typeof shared.animate!=='function')shared=null;
    try{if(window.BaronRhythm)rhythm=window.BaronRhythm();}catch(ignore){}
    if(!shared){profile='basic';freshCanvas();}
    catalog(shared?shared.scenes:simple);
    choose(mode);
  }
  function load(){
    if(loading)return;
    loading=true;
    var script=document.createElement('script');
    script.src='/legacy-visuals.js';
    script.onload=script.onerror=ready;
    try{document.head.appendChild(script);}catch(ignore){ready();return;}
    setTimeout(ready,4000);
  }
  function sync(){
    stop();
    if(stage.hidden||document.hidden||videoFull||failed)return;
    try{
      if(!names.length){load();return;}
      if(shared)modern();
      else if(init())tick();
      else fail();
    }catch(e){fail();}
  }
  function choose(n){
    if(!names.length)return;
    stop();
    if(shared)freshCanvas();
    failed=false;failure.hidden=true;
    mode=(n+names.length)%names.length;
    canvas.setAttribute('data-profile',profile);
    picker.selectedIndex=mode;
    canvas.setAttribute('aria-label',names[mode]+' - Ambient');
    sync();
    if(active)canvas.focus();
  }
  picker.onchange=function(){choose(picker.selectedIndex);};
  function change(step){
    direction=step;
    for(var j=1;j<=names.length;j++){
      var target=(mode+j*step+names.length)%names.length;
      if(!shared||!blocked[target]){choose(target);return;}
    }
  }
  el('scenePrev').onclick=function(){change(-1);};
  el('sceneNext').onclick=function(){change(1);};
  failure.onclick=function(){choose(mode+1);if(!active)picker.focus();};
  open.onclick=function(){
    stage.hidden=!stage.hidden;
    open.setAttribute('aria-expanded',stage.hidden?'false':'true');
    if(!stage.hidden){panel.scrollIntoView(true);picker.focus();}
    sync();
  };
  function back(){
    if(!active)return;
    active=false;stage.className='';document.documentElement.style.overflow=original;
    var leave=document.exitFullscreen||document.webkitExitFullscreen;
    if(leave&&(document.fullscreenElement||document.webkitFullscreenElement)===stage){
      try{leave.call(document);}catch(e){}
    }
    if(engine&&engine.resize)engine.resize();
    wide.focus();
  }
  function changed(){
    if(active&&!(document.fullscreenElement||document.webkitFullscreenElement))back();
  }
  wide.onclick=function(){
    original=document.documentElement.style.overflow;document.documentElement.style.overflow='hidden';
    active=true;stage.className='large';canvas.focus();if(engine)engine.resize();
    var fn=stage.requestFullscreen||stage.webkitRequestFullscreen;
    try{if(fn){var result=fn.call(stage);if(result&&result.catch)result.catch(function(){});}}catch(e){}
  };
  exit.onclick=back;
  function clickCanvas(){if(active)back();else choose(mode+1);}
  canvas.onclick=clickCanvas;
  document.addEventListener('keydown',function(e){
    var code=e.keyCode;
    if(failed&&code===13&&(active||e.target===picker)){
      e.preventDefault();failure.click();return;
    }
    if(active&&(code===27||code===10009||code===461||code===8||code===13)){
      e.preventDefault();back();return;
    }
    if(code===48&&e.target.tagName!=='INPUT'&&!tap.hidden&&!videoFull&&!stage.hidden){
      e.preventDefault();if(!e.repeat)tap.click();return;
    }
    if(!active&&!panel.contains(e.target))return;
    if(e.target===tap)return;
    if(!stage.hidden&&(code===37||code===39)&&(active||stage.contains(e.target))){
      e.preventDefault();choose(mode+(code===37?-1:1));if(!active)picker.focus();
    }
  });
  document.addEventListener('fullscreenchange',changed);
  document.addEventListener('webkitfullscreenchange',changed);
  document.addEventListener('visibilitychange',sync);
  function state(n){
    var wasPaused=paused;
    paused=n!==1;
    if(paused){tap.hidden=true;return;}
    if(stage.hidden||document.hidden||videoFull||failed)return;
    // Let the first frame arrive before checking for a stalled TV renderer.
    if(wasPaused&&restartMonitor)restartMonitor();
    if(engine&&engine.wake)engine.wake();
    else if(!shared&&ctx&&!running){last=0;tick();}
  }
  return {state:state,video:function(v){if(videoFull!==v){videoFull=v;sync();}}};
}
`;
