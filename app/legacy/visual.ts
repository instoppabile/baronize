// Inlined under the page nonce. Keep the browser code ES5-compatible.
export const visualScript = String.raw`
function createVisual(){
  var panel=el('visual'), stage=el('stage'), canvas=el('art'), open=el('visualToggle');
  var picker=el('scenePicker'), failure=el('visualFailure'), wide=el('wide'), exit=el('exitArt');
  var ctx, mode=0, running=0, last=0, t=0, distance=0, paused=false, videoFull=false;
  var W=768,H=432, tau=Math.PI*2, sin=Math.sin, cos=Math.cos, peaks=[], stars=[], palette=[];
  var i, bg, spectrum, glow, original='', active=false;
  var rhythm=null, tap=el('tapTempo'), tapTimer;
  function sample(){
    var value=rhythm && rhythm.read(player,Date.now());
    var hidden=!value||!value.running;
    if(tap.hidden!==hidden)tap.hidden=hidden;
    // Slow TV iframes can stop reporting time while audio keeps playing.
    // Use the free-running ambient clock until a fresh sample arrives.
    return hidden && !paused ? null : value;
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
    for(i=0;i<96;i++){
      var a=Math.random()*tau;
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
  function space(warp,dt){
    var speed=.55+.45*sin(t*.27+sin(t*.22));
    distance+=dt*(warp ? 0.38+.20*speed:.075+.31*speed);
    ctx.save();ctx.translate(384+sin(t*.36)*51,216+cos(t*.42)*28);
    ctx.globalCompositeOperation='lighter';
    ctx.globalAlpha=warp ? 0.8:.48;ctx.fillStyle=glow;ctx.fillRect(-95,-95,190,190);
    var hue=(t*8)%360;
    if(warp){
      ctx.rotate(t*.17);
      for(var n=0;n<16;n++){
        var f=(distance+n/16)%1,r=12+510*f*f*f;
        ctx.beginPath();
        for(var s=0;s<=64;s+=2){
          var a=s*tau/64,rad=r*(1+.11*sin(5*a-6*f+t)+.05*cos(3*a+9*f));
          var x=rad*cos(a)+32*f*sin(7*f+t),y=rad*sin(a);
          if(!s)ctx.moveTo(x,y);else ctx.lineTo(x,y);
        }
        ctx.strokeStyle=ink(hue+155*f);ctx.globalAlpha=.12+.54*f;
        ctx.lineWidth=.6+2*f*f;ctx.stroke();
      }
    }
    for(var m=0;m<stars.length;m++){
      var star=stars[m],p=(star[2]+distance)%1;
      var d=5+565*p*p*p,tail=d*(warp ? 0.28:.025+.15*speed)*(.4+star[3]);
      var dx=star[0],dy=star[1];
      ctx.globalAlpha=Math.min(1,p*2)*(.38+.62*star[3]);
      ctx.strokeStyle=star[3]>.76?'#eefbff':ink(hue+(warp?140*star[3]:205+95*star[3]));
      ctx.lineWidth=.65+p*p*(.8+star[3]*1.4);
      ctx.beginPath();ctx.moveTo(dx*d,dy*d);ctx.lineTo(dx*(d+tail+1),dy*(d+tail+1));ctx.stroke();
    }
    ctx.restore();
  }
  function draw(dt){
    var pulse=null;
    try{pulse=sample();}catch(ignore){rhythm=null;}
    if(pulse)dt*=pulse.running ? .65+1.6*Math.exp(-6*((pulse.beat%1+1)%1)):0;
    t+=dt*(paused ? 0.12:1);ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);
    if(mode===0)eq(dt);else if(mode===1)spectral();else space(mode===2,dt*(paused ? 0.12:1));
  }
  var engine=null, shared=null, names=[], loading=false, failed=false;
  var simple=['EQ','Spectral','Warp','Time Traveler'], generation=0, monitor=0;
  var profile=/Tizen[ /][1-4](?:[.; )]|$)/i.test((window.navigator||{}).userAgent||'')?'limited':'full';
  var blocked={}, misses=0, direction=1;
  function stop(){
    generation++;
    if(monitor){clearTimeout(monitor);monitor=0;}
    var old=engine;engine=null;
    if(old)try{old.destroy();}catch(ignore){}
    if(running){clearTimeout(running);running=0;}
    last=0;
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
  function tick(){
    try{
      var now=Date.now();
      draw(last?Math.max(0,Math.min(.12,(now-last)/1000)):0);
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
      if(!paused){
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
    },undefined,profile==='limited');
    if(id!==generation){
      if(instance)try{instance.destroy();}catch(ignore){}
      return;
    }
    engine=instance;
    monitor=setTimeout(check,2000);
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
  return {state:function(n){paused=n===0||n===2;},video:function(v){videoFull=v;sync();}};
}
`;
