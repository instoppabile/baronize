(function(){ "use strict"; var modules={}; function require(id){return modules[id];}
(function(exports){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createRhythm = createRhythm;
function createRhythm() {
    var owner = null, key = '', bpm = 120, offset = 0, taps = [];
    var last = -1, position = 0, stamp = 0, speed = 1, running = false;
    function read(player, now) {
        try {
            if (!player)
                return null;
            var data = player.getVideoData ? player.getVideoData() : {};
            var title = data.title || '', id = (data.video_id || '') + '|' + title;
            var seconds = player.getCurrentTime(), state = player.getPlayerState();
            if (!isFinite(seconds) || seconds < 0 || [0, 1, 2, 3].indexOf(state) < 0)
                return null;
            var rate = (player.getPlaybackRate && player.getPlaybackRate()) || 1;
            if (player !== owner || id !== key) {
                owner = player;
                key = id;
                taps = [];
                offset = 0;
                last = -1;
                var match = /\b(\d{2,3}(?:\.\d+)?)\s*bpm\b|\bbpm\s*[:=-]?\s*(\d{2,3})\b/i.exec(title);
                var value = match ? Number(match[1] || match[2]) : 0;
                bpm = value >= 40 && value <= 240 ? value : 120;
            }
            if (seconds !== last || running !== (state === 1) || speed !== rate) {
                if (last >= 0 && (seconds < last || Math.abs(seconds - last - (now - stamp) * speed / 1000) > .6 || speed !== rate))
                    taps = [];
                position = last = seconds;
                stamp = now;
                speed = rate;
                running = state === 1;
                if (!running)
                    taps = [];
            }
            var time = position + (running ? Math.min(.35, Math.max(0, now - stamp) / 1000) * speed : 0);
            return { beat: (time - offset) * bpm / 60, time: time, running: running && now - stamp < 400, bpm: bpm };
        }
        catch (error) {
            return null;
        }
    }
    function tap(player, now) {
        var sample = read(player, now);
        if (!sample || !sample.running)
            return '';
        var instant = now * speed / 1000;
        var gap = instant - taps[taps.length - 1];
        if (gap < .24 || gap > 1.51)
            taps = [];
        taps.push(instant);
        if (taps.length < 4)
            return taps.length + '/4';
        bpm = Math.min(240, Math.max(40, Math.round(180 / (instant - taps[0]))));
        offset = sample.time;
        taps = [];
        return bpm + ' BPM';
    }
    return { read: read, tap: tap };
}

})(modules['./rhythm.ts']={});
(function(exports){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.translucent = translucent;
function translucent(hex, alpha) {
    var rgb = parseInt(hex.slice(1), 16);
    return 'rgba(' + (rgb >> 16) + ',' + ((rgb >> 8) & 255) + ',' + (rgb & 255) + ',' + alpha / 255 + ')';
}

})(modules['./visual-color.ts']={});
(function(exports){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createAmbient = createAmbient;
function createAmbient(random) {
    if (random === void 0) { random = Math.random; }
    var time = 0, beat = 0, nextPhrase = 0;
    var tempo = 110, targetTempo = 110, energy = .6, targetEnergy = .6;
    var tone = .45, targetTone = .45;
    var kick = 0, snare = 0, hat = 0, step = -1;
    var phases = Array.from({ length: 8 }, function () { return random() * Math.PI * 2; });
    return function (dt, bins, fft, sync) {
        if (sync) {
            time = sync.time;
            beat = ((sync.beat % 128) + 128) % 128;
            var phrase = (beat % 32) / 32;
            energy = sync.running ? .65 + .32 * phrase : 0;
            tone = .5 + .4 * Math.sin(beat * Math.PI / 32);
            kick = Math.exp(-6 * (beat % 1));
            snare = Math.exp(-9 * ((beat + 1) % 2));
            var subdivision = phrase > .875 ? 4 : 2;
            hat = Math.exp(-5 * ((beat * subdivision) % 1));
        }
        else {
            time += dt;
            if (time >= nextPhrase) {
                targetTempo = 78 + random() * 64;
                targetEnergy = .22 + random() * .73;
                targetTone = random();
                nextPhrase = time + 8 + random() * 16;
            }
            var drift = 1 - Math.exp(-dt * .35);
            tempo += (targetTempo - tempo) * drift;
            energy += (targetEnergy - energy) * drift;
            tone += (targetTone - tone) * drift;
            beat += dt * tempo / 60;
            kick *= Math.exp(-dt * 10);
            snare *= Math.exp(-dt * 15);
            hat *= Math.exp(-dt * 24);
            var tick = Math.floor(beat * 4);
            if (tick !== step) {
                step = tick;
                if (tick % 4 === 0 && random() < .9)
                    kick = .65 + random() * .35;
                if (tick % 8 === 4 || random() < .06)
                    snare = .45 + random() * .55;
                if (tick % 2 === 0 || random() < .22)
                    hat = .3 + random() * .7;
            }
        }
        var breathe = .78 + .22 * Math.sin(time * .39 + phases[0]);
        var bass = Math.min(1, energy * (.16 + .72 * kick) * breathe);
        var mid = Math.min(1, energy * (.24 + .4 * snare + .16 * Math.sin(time * 1.7 + phases[1])));
        var high = Math.min(1, energy * (.12 + .65 * hat));
        for (var i = 0; i < bins.length; i++) {
            var hz = Math.max(20, i * 48000 / 2048);
            var octave = Math.log2(hz / 55);
            var low = Math.exp(-(Math.pow((octave - .5), 2)) * 1.6) * bass;
            var body = Math.exp(-(Math.pow((octave - 3 - tone), 2)) * .3) * mid;
            var air = Math.exp(-(Math.pow((octave - 7), 2)) * .7) * high;
            var harmonics = 0;
            for (var j = 0; j < 4; j++)
                harmonics += Math.pow((.5 + .5 * Math.sin(octave * (5 + j * 3) + time * (1 + j * .27) + phases[j + 2])), 6) / 4;
            var value = Math.min(1, (low + body + air) * (.35 + .9 * harmonics));
            bins[i] = Math.round(value * 255);
            fft[i] = -96 + 90 * Math.sqrt(value);
        }
        return { bass: bass, mid: mid, high: high };
    };
}

})(modules['./ambient.ts']={});
(function(exports){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.extraScenes = void 0;
var visual_color_ts_1 = require("./visual-color.ts");
var sin = Math.sin, cos = Math.cos, PI = Math.PI, abs = Math.abs, max = Math.max, hypot = Math.hypot;
var turn = 2 * PI;
function light(c, x, y, r, color) {
    var g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'transparent');
    c.fillStyle = g;
    c.fillRect(x - r, y - r, 2 * r, 2 * r);
}
function dot(c, x, y, r) {
    c.beginPath();
    c.arc(x, y, r, 0, turn);
    c.fill();
}
// Interpolate adjacent light profiles on a reusable surface, avoiding seams
// from fractional canvas scaling and overlapping columns.
var curtain;
var aurora=function(c,w,h,r,t,b,m,a,seconds){
  if(seconds===undefined) seconds=0;
  if(!curtain){
    curtain=document.createElement('canvas');
    curtain.width=480;
    curtain.height=360;
  }
  var sky=curtain.getContext('2d');
  var width=curtain.width, height=curtain.height;
  sky.clearRect(0,0,width,height);
  sky.globalCompositeOperation='lighter';
  var drift=60*sin(turn*seconds/90);
  for(var k=0;k<3;k++){
    var hue=[158,191,267][k]+drift;
    var reach=height*(.32+.08*m+.025*cos(t*.27+k));
    var g=sky.createLinearGradient(0,height*.065,0,-reach);
    g.addColorStop(0,'transparent');
    g.addColorStop(.08,'hsla('+hue+',90%,55%,.12)');
    g.addColorStop(.16,'hsla('+hue+',86%,71%,.93)');
    g.addColorStop(.28,'hsla('+(hue+6)+',90%,55%,.58)');
    g.addColorStop(.55,'hsla('+(hue+18)+',85%,48%,.21)');
    g.addColorStop(1,'transparent');
    sky.fillStyle=g;
    for(var x=0;x<width;x++){
      var u=(x/width-.5)*8+k*2+t*.27;
      var fold=sin(u+.68*sin(2*u-t*.39))+.24*cos(3*u+t*.55);
      var y=height*(.5+r/(2*h)*(.52-k*.36+(.39+.12*b)*fold));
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

var helix=function(c,w,h,r,t,b,m,a,seconds){
  if(seconds===undefined) seconds=0;
  var roll=(w>h?-.24:-1.32)+turn*seconds/108;
  var tilt=.52*sin(turn*seconds/48);
  var spin=turn*seconds/22+.12*sin(t*.7);
  var ct=cos(tilt), st=sin(tilt);
  var radius=r*(.36+.14*b);
  var diagonal=hypot(w,h);
  var camera=diagonal*2;
  // Extend both strands past the clipping edge, even on the receding side.
  var extent=Math.min(w/max(.001,abs(cos(roll))),h/max(.001,abs(sin(roll))));
  var length=Math.min(diagonal,extent*.72+radius*2);
  var step=max(r/25,diagonal/460);
  var count=Math.ceil(length/step);
  var drift=60*sin(turn*seconds/90);
  var colors=['hsl('+(186+drift)+',100%,60%)','hsl('+(337+drift)+',100%,63%)'];
  c.rotate(roll);
  c.globalCompositeOperation='lighter';
  light(c,0,0,r*1.6,'#25103c');
  for(var i=-count;i<=count;i++){
    var x=i*step, phase=x*4.25/max(r,step*12)+spin;
    var y=radius*sin(phase), z=radius*cos(phase);
    // Rotate the axial and radial coordinates together before perspective division.
    var near=camera/(camera-x*st-z*ct);
    var far=camera/(camera-x*st+z*ct);
    var x1=(x*ct-z*st)*near, y1=y*near;
    var x2=(x*ct+z*st)*far, y2=-y*far;
    c.globalAlpha=.17+.32*m;
    c.strokeStyle='hsl('+(254+drift)+',100%,79%)';
    c.lineWidth=max(1,r*.006*near);
    c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke();
    for(var j=0;j<2;j++){
      var depth=.5+.5*(j===0?1:-1)*cos(phase)*ct;
      var scale=j===0?near:far;
      var px=j===0?x1:x2, py=j===0?y1:y2;
      var size=max(.7,r*(.009+.021*depth+.009*a)*scale);
      c.globalAlpha=(.4+.6*depth)*.53;
      light(c,px,py,size*3,colors[j]);
      c.globalAlpha=.4+.6*depth;
      c.fillStyle=colors[j];
      dot(c,px,py,size);
    }
  }
};

var caldera = function (c,w,h,r,t,b,m,a) {
  var vent=.48*r;
  var span=max(w*.55,1.8*r);
  c.translate(0,vent);
  c.globalCompositeOperation='lighter';
  light(c,0,0,r*(1.3+.23*b),'#731805');
  // Rising ash catches the light from below, then fades into the sky.
  for(var i=0;i<22;i++){
    var u=(i/22+t*.056)%1;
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
  for(var i=1;i<=480;i++){
    var speed=.27+.087*sin(i);
    var p=(t*speed+i*.618034)%1;
    var q=max(0,p-(.006+.012*a)*(1+.5*cos(i)));
    var height=(.115+.86*(.27/speed)*(.27/speed)*.5)*(.8+.36*b);
    var origin=.143*sin(i*71);
    var vx=sin(i*37)*(.47+.46*m)+origin;
    var wind=.19*sin(t-p/speed);
    var x0=r*(origin+vx*q+wind*q*q);
    var y0=-r*q*(4*height*(1-q)-.58*q);
    var x1=r*(origin+vx*p+wind*p*p);
    var y1=-r*p*(4*height*(1-p)-.58*p);
    var size=max(.7,r*(.005+.004*cos(i*13)));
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
  for(var i=-140;i<=140;i++){
    var x=i/140;
    var d=max(0,abs(x)-.19);
    var rim=.036*cos(x*8)+.006*sin(x*131)+.004*cos(x*239);
    var flank=d*(.69-.16*d)+.017*sin(28*d+x)+.009*cos(97*x);
    c.lineTo(x*r,r*(d>0?flank:rim));
  }
  c.lineTo(span,.46*r+.34*(span-r));
  c.lineTo(span,h);c.closePath();
  var rock=c.createLinearGradient(0,-.015*r,0,.64*r);
  rock.addColorStop(0,'#963615');
  rock.addColorStop(.1,'#451811');
  rock.addColorStop(.38,'#1b1013');
  rock.addColorStop(1,'#07070e');
  c.fillStyle=rock;c.fill();
  c.clip();
  for(var j=-16;j<=16;j++){
    var x=j/16;
    c.fillStyle=j%2?'rgba(0,0,6,.47)':'rgba(255,87,20,.055)';
    c.beginPath();c.moveTo(.19*x*r,0);
    c.lineTo(r*(x*.5+.045*sin(j)),r*.27);
    c.lineTo(r*x*1.6,r*.81);
    c.lineTo(r*(x-.13)*.49,r*.28);
    c.closePath();c.fill();
  }
  // Narrow, cooling rivulets thread down the front face.
  c.globalCompositeOperation='lighter';
  for(var j=0;j<5;j++){
    var offset=[-.16,-.09,.025,.11,.17][j];
    var length=[.32,.19,.54,.24,.41][j];
    for(var i=0;i<2;i++){
      var lava=c.createLinearGradient(0,0,0,r*length);
      lava.addColorStop(0,i?'#ffb127':'#ac2405');
      lava.addColorStop(.45,'#e42b04');
      lava.addColorStop(1,'transparent');
      c.strokeStyle=lava;
      c.globalAlpha=(i ? .86:.22)*(.86+.14*sin(t*2+j));
      c.lineWidth=max(.7,r*(i ? .005:.024));
      c.beginPath();
      for(var k=0;k<=40;k++){
        var y=k*length/40;
        var x=offset*(1+4*y)+.012*sin(y*51+j)+.005*sin(y*137+3*j);
        c.lineTo(x*r,y*r);
      }
      c.stroke();
    }
  }
};

var roseSeed=Math.random()*1000;
var cathedral = function (c,w,h,r,t,b,m,a,seconds) {
  if(seconds===undefined) seconds=0;
  var hue=204+seconds*3;
  c.rotate(.055*t);
  c.scale(r,r);
  c.lineWidth=max(.003,1.1/r);
  light(c,0,0,1.25,'hsl('+hue+',75%,18%)');

  // Keep the tracery fixed while individual rings change independently.
  for(var i=0;i<5;i++){
    var radius=[.115,.35,.64,.915,.96][i];
    c.strokeStyle='hsl('+(hue+i*28)+',75%,70%)';
    c.beginPath();c.arc(0,0,radius,0,turn);c.stroke();
  }
  for(var i=0;i<72;i++){
    var angle=i*turn/72;
    c.fillStyle='hsl('+(hue+45*(i%3))+',94%,'+(48+20*a)+'%)';
    dot(c,.937*cos(angle),.937*sin(angle),.011+.005*b);
  }

  function ring(layer       ,epoch       ,opacity       ){
    if(opacity<=0) return;
    // One seed per design, shared by every sector for radial symmetry.
    function pick(slot       ){
      var n=sin(roseSeed+layer*71.3+epoch*37.7+slot*13.9)*43758.5453;
      return n-Math.floor(n);
    }
    var count=[8,10,12,16][Math.floor(pick(1)*4)]*(layer===2?2:1);
    var inner=[.12,.355,.645][layer];
    var outer=[.345,.635,.91][layer];
    var span=outer-inner;
    var center=inner+span*(.42+.16*pick(2));
    var width=center*sin(PI/count)*(.78+.14*pick(3)+.07*m);
    var style=Math.floor(pick(4)*3);
    var tint=hue+layer*47+pick(5)*55;
    var offset=30+pick(6)*65;
    c.save();
    c.globalAlpha=opacity;
    c.rotate(pick(7)*turn/count+.045*sin(t*.4+layer*2));
    for(var i=0;i<count;i++){
      c.rotate(turn/count);
      var color=tint+(i%2)*offset;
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
        for(var side=-1;side<=1;side+=2){
          var start=side<0?inner:outer, end=side<0?outer:inner;
          c.quadraticCurveTo((start+center)/2,side*width*1.45,center,side*width*.38);
          c.quadraticCurveTo((end+center)/2,side*width*1.45,end,0);
        }
      }
      c.closePath();c.fill();c.stroke();
      var jewel=Math.min(width,span*.42)*(.3+.23*pick(8)+.09*b);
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

  for(var layer=0;layer<3;layer++){
    var cycle=seconds/[13,17,21][layer]+layer*.29;
    var epoch=Math.floor(cycle);
    var u=max(0,(cycle-epoch-.7)/.3);
    var blend=u*u*(3-2*u);
    ring(layer,epoch,1-blend);
    ring(layer,epoch+1,blend);
  }
  light(c,0,0,.19+.1*b,'#fffacf');
  c.fillStyle='#fff3cd';
  dot(c,0,0,.035+.018*b);
};

var rainSeed=Math.random()*1000;
var drops = function (c,w,h,r,t,b,m,a,seconds) {
  if(seconds===undefined) seconds=0;
  c.globalCompositeOperation='lighter';
  light(c,0,0,max(w,h)*.69,'#081b30');
  // Sample a rolling window of impacts, including rain before the first frame.
  // Positions and expansion depend only on elapsed time, never on a beat.
  var interval=.62;
  var latest=Math.floor(seconds/interval);
  var unit=max(r,Math.min(w,h)*.31);
  for(var id=latest-16;id<=latest;id++){
    var seed=rainSeed+id*71.37;
    var random=function(slot){
      var value=sin(seed+slot*137.53)*43758.5453;
      return value-Math.floor(value);
    };
    var age=seconds-(id+.94*random(0))*interval;
    var life=6.8+2.6*random(1);
    if(age<=0 || age>=life) continue;
    var p=age/life;
    var x=(random(2)-.5)*w*.93;
    var y=(random(3)-.5)*h*.82;
    var hue=(156+seconds*3+120*((id%3+3)%3))%360;
    var size=.68+.54*random(4);
    var radius=unit*size*(.018+.94*p);
    var fade=(1-p)*(1-p)*Math.min(1,age*4);
    c.save();
    c.translate(x,y);
    c.scale(1,.54+.15*(y/h+.5));
    c.globalAlpha=fade*(.84+.08*b);
    light(c,0,0,unit*size*(.19+.45*p),'hsl('+hue+',90%,18%)');

    // Diffuse shoulders and a thin crest on each travelling wave.
    for(var j=0;j<3;j++){
      var crest=radius-unit*size*j*.081;
      if(crest<=0) continue;
      var blur=unit*size*(.026+.048*p);
      var outer=crest+blur;
      var wave=c.createRadialGradient(0,0,max(0,crest-blur),0,0,outer);
      var center=crest<blur?crest/outer:.5;
      var tint='hsla('+hue+',95%,62%,';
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

var mosaic = function (c, w, h, r, t, b, m, a, seconds) {
    var baseHue = 14 + 3 * ((seconds || 0) % 120);
    var s = max(8, w / 46, h / 38);
    for (var row = -Math.ceil(h * .65 / s); row <= h / s; row++) {
        for (var col = -Math.ceil(w / (2 * s) + 1); col <= w / (2 * s); col++) {
            var x = col * s + (row % 2) * s / 2, y = row * s * .87;
            var wave = sin(hypot(col + 6 * sin(t * .4), row) * .55 - t * 2) + cos(col * .35 + row * .24 + t);
            var v = .5 + .24 * wave;
            var size = s * (.11 + .36 * v + .08 * b);
            c.fillStyle = "hsl(".concat(baseHue + 45 * v + 20 * sin(t * .4) + m * 30, ",95%,").concat(6 + v * v * (52 + 22 * a), "%)");
            c.beginPath();
            for (var j = 0; j < 6; j++) {
                var angle = (j + .5) * turn / 6 + .48 * (1 - v);
                c.lineTo(x + size * cos(angle), y + size * sin(angle));
            }
            c.closePath();
            c.fill();
        }
    }
};
var murmuration = function (c,w,h,r,t,b,m,a,seconds) {
  if(seconds===undefined) seconds=0;
  var shift=360*(seconds%300)/300;
  var cool='hsl('+(204.2+shift)+',100%,76.67%)';
  var warm='hsl('+(40.77+shift)+',100%,84.71%)';
  c.globalCompositeOperation='source-over';
  c.fillStyle='hsl('+(231.43+shift)+',46.67%,2.94%)';
  c.fillRect(-w,-h,2*w,2*h);
    c.globalCompositeOperation = 'lighter';
    light(c, 0, 0, max(w, h) * .6, 'hsl('+(218.18+shift)+',63.22%,17.06%)');
    for (var i = 0; i < 640; i++) {
        var u = i / 640, phase = u * 5 + t * .56;
        var spread = (.12 + .25 * b + .13 * cos(phase * 3)) * r;
        var x = w * (u - .5) * .84 + spread * sin(i * 37 + t * .8);
        var y = r * (.38 * sin(phase * 1.6) + .18 * cos(phase * 3 + t)) + spread * cos(i * 13 + t);
        var wing = max(1, r * (.012 + .009 * sin(i) + .008 * a));
        var flap = wing * sin(t * 7 + i * .24);
        c.strokeStyle = i % 5 ? cool:warm;
        c.globalAlpha = .32 + .36 * m + .26 * abs(sin(i));
        c.lineWidth = max(.8, wing * .29);
        c.beginPath();
        c.moveTo(x - wing, y - flap);
        c.lineTo(x, y);
        c.lineTo(x + wing, y - flap);
        c.stroke();
    }
};
exports.extraScenes = [
    { name: 'Aurora', draw: aurora },
    { name: 'Helix', draw: helix },
    { name: 'Caldera', draw: caldera },
    { name: 'Cathedral', draw: cathedral },
    { name: 'Drops', draw: drops },
    { name: 'Mosaic', draw: mosaic },
    { name: 'Murmuration', draw: murmuration }
];

})(modules['./extra-scenes.ts']={});
(function(exports){
"use strict";
var __spreadArray = (this && this.__spreadArray) || function (to, from, pack) {
    if (pack || arguments.length === 2) for (var i = 0, l = from.length, ar; i < l; i++) {
        if (ar || !(i in from)) {
            if (!ar) ar = Array.prototype.slice.call(from, 0, i);
            ar[i] = from[i];
        }
    }
    return to.concat(ar || Array.prototype.slice.call(from));
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.scenes = void 0;
exports.animate = animate;
var visual_color_ts_1 = require("./visual-color.ts");
var ambient_ts_1 = require("./ambient.ts");
var extra_scenes_ts_1 = require("./extra-scenes.ts");
var sin = Math.sin, cos = Math.cos, PI = Math.PI, exp = Math.exp, min = Math.min, max = Math.max;
var tau = PI * 2;
var hueDrift = { degrees: 14, seconds: 36 };
var prism = ['#ac65ff', '#456aff', '#00e8ff', '#22ffa4', '#e6fb49', '#ff8035', '#ff3283'];
function createWarpPalette() {
    var hold = function () { return 2 + Math.random() * 6; };
    var fade = 5;
    var start = Math.floor(Math.random() * prism.length), remaining = hold();
    var colors = ['', '', ''];
    return function (dt) {
        remaining -= dt;
        var u = min(1, max(0, -remaining / fade));
        var blend = u * u * (3 - 2 * u);
        var _loop_1 = function (i) {
            var a = prism[(start + i) % prism.length], b = prism[(start + i + 1) % prism.length];
            colors[i] = u === 0 ? a : '#' + [1, 3, 5].map(function (k) {
                var from = parseInt(a.slice(k, k + 2), 16), to = parseInt(b.slice(k, k + 2), 16);
                return ('0' + Math.round(from + (to - from) * blend).toString(16)).slice(-2);
            }).join('');
        };
        for (var i = 0; i < 3; i++) {
            _loop_1(i);
        }
        if (u === 1) {
            start = (start + 1) % prism.length;
            remaining = hold();
        }
        return colors;
    };
}
var originals = ['Prism EQ', 'Spectrum', 'Halo', 'Silk', 'Warp', 'Eclipse', 'Outrun', 'Medusa', 'Tesseract', 'Space Traveller', 'Nebula', 'Papillon', 'Tesla'];
exports.scenes = __spreadArray(__spreadArray([], originals, true), extra_scenes_ts_1.extraScenes.map(function (effect) { return effect.name; }), true);
var palettes = [
    ['#51faff', '#6384ff', '#cc6bff', '#ff658f'],
    ['#37ffba', '#9cfe58', '#ffcd48', '#ff583b'],
    ['#ff436f', '#ff983d', '#fb57fa', '#834fff'],
    ['#ffec99', '#ff8036', '#ff4934', '#ffcb75'],
    ['#54eeff', '#6150ff', '#fe45bb', '#ffab52'],
    ['#74ffef', '#267fff', '#a385ff', '#fb83ec'],
    ['#c5ff57', '#36cc82', '#63fff0', '#f4ffce'],
    ['#80edff', '#3746cd', '#ee89ff', '#ffffff'],
    ['#fff0d6', '#809dc5', '#d1e4ff', '#ffca8e'],
    ['#ff4a96', '#ff7038', '#ffca54', '#fff4cc'],
    ['#6defff', '#416aff', '#ae68ff', '#ffebff']
];
// Phase-shifted sweeps keep the glass, electrode and sparks in the same gamut.
// Return hex so the TV canvas can reuse translucent() for gradient stops.
function teslaPalette(seconds       ){
  function tone(phase       ,lightness       ){
    var hue=274+56*cos(turnTesla+phase);
    var amplitude=.94*Math.min(lightness,1-lightness);
    function channel(offset       ){
      var k=(offset+hue/30)%12;
      return Math.round(255*(lightness-amplitude*Math.max(-1,Math.min(k-3,9-k,1))));
    }
    return '#'+(0x1000000+channel(0)*65536+channel(8)*256+channel(4)).toString(16).slice(1);
  }
  var turnTesla=tau*seconds/72;
  return [
    tone(PI,.66),tone(1.7,.58),tone(.9,.71),tone(0,.92),
    tone(0,.62),tone(1.55,.62),tone(PI,.61),tone(-.72,.62),
    tone(1.7,.22),tone(2.1,.075),tone(1.95,.15),tone(1.65,.39),
    tone(PI,.85),tone(-.72,.46),tone(0,.83),tone(1.55,.9)
  ];
}

function animate(canvas, index, signal, playing, initialPause, onFailure, tv, rhythm) {
    var _a, _b, _c;
    if (onFailure === void 0) { onFailure = function () { }; }
    if (tv === void 0) { tv = false; }
    var paused = initialPause;
    var hueTime = 0;
    var ctx = canvas.getContext('2d');
    if (!ctx)
        throw new Error('Canvas unavailable');
    var pixels = [768 * 432, 960 * 540, 1280 * 720, 1920 * 1080];
    var density = [.25, .45, .7, 1];
    var quality = tv ? 2 : 3, slow = 0, fast = 0, stopped = false;
    var scene = index - 2;
    var extra = extra_scenes_ts_1.extraScenes[index - originals.length];
    var warpPalette = scene === 2 ? createWarpPalette() : null;
    var levels = new Float32Array(1024), peaks = new Float32Array(1024);
    var fft = new Float32Array(1024);
    var top = 0, bottom = 0;
    var bins = new Uint8Array(1024);
    var ambient = (0, ambient_ts_1.createAmbient)();
    var haloLight = scene === 0 ? createHaloCycle() : null;
    var silkTint = scene === 1 ? createSilkTint() : null;
    var school = scene === 5 ? createSchool() : null;
    var nebula = scene === 8 ? createNebula(tv ? min(960, canvas.clientWidth) : canvas.clientWidth, function () { return density[quality]; }) : null;
    var travel = scene === 7 ? createTraveller(function () { return density[quality]; }) : null;
    var reduced = typeof matchMedia === 'undefined' ? null : matchMedia('(prefers-reduced-motion: reduce)');
    var w = 0, h = 0, frame = 0, last = 0, age = 0, t = 0, bass = 0, mid = 0, high = 0, visible = true;
    var stars = Array.from({ length: 540 }, function (_, i) { return [i * 2.39996, Math.random(), Math.random()]; });
    function band(lo, hi, hz) {
        var start = Math.floor(lo / hz), end = min(bins.length, Math.ceil(hi / hz));
        var sum = 0;
        for (var i = start; i < end; i++)
            sum += bins[i];
        return sum / (255 * max(1, end - start));
    }
    function draw(now) {
        if (stopped)
            return;
        try {
            render(now);
        }
        catch (_a) {
            fail();
        }
    }
    function render(now) {
        var _a;
        frame = 0;
        if (!visible || !w || !h)
            return;
        var still = paused || !!(reduced === null || reduced === void 0 ? void 0 : reduced.matches);
        var meter = signal();
        if (!still)
            frame = requestAnimationFrame(draw);
        var elapsed = now - last;
        if (!still && elapsed < (tv ? [48, 39, 32, 15][quality] : meter || playing() ? 15 : 32))
            return;
        if (!still && last && !document.hidden) {
            slow = elapsed > (tv && quality > 0 ? [100, 80, 60, 30][quality] : 125) ? slow + 1 : 0;
            fast = elapsed < [57, 54, 38, 20][quality] ? fast + 1 : 0;
            if (slow >= 8) {
                if (!tv || quality === 0)
                    return fail();
                quality--;
                slow = fast = 0;
                measure();
            }
            else if (tv && quality < 3 && fast >= 300) {
                quality++;
                slow = fast = 0;
                measure();
            }
        }
        var sync = meter ? null : rhythm === null || rhythm === void 0 ? void 0 : rhythm();
        var dt = sync && !sync.running ? 0 : min(.05, (now - last) / 1000);
        var colors = scene===10 ? teslaPalette(hueTime) : warpPalette ? warpPalette(still ? 0 : dt) : palettes[max(0, scene)];
        last = now;
        age += dt;
        var intro = still || !dt ? 0 : exp(-age * 4);
        if (meter && (!still || age === dt)) {
            if (scene < 0)
                meter.getFloatFrequencyData(fft);
            else
                meter.getByteFrequencyData(bins);
            var hz = meter.context.sampleRate / meter.fftSize;
            var smooth = function (v, target) { return v + (target - v) * (1 - exp(-dt * (target > v ? 30 : 6))); };
            bass = smooth(bass, band(35, 165, hz));
            mid = smooth(mid, band(220, 1900, hz));
            high = smooth(high, band(3200, 11000, hz));
        }
        else if (!meter) {
            (_a = ambient(still ? 0 : dt, bins, fft, sync), bass = _a.bass, mid = _a.mid, high = _a.high);
        }
        if (!still)
            t += dt * (.42 + bass * 1.6) + intro * dt * 3;
        if (!still)
            hueTime += dt;
        var hue = scene===10 || extra || warpPalette || school || scene === 0 || scene === 1 ? 0 : hueDrift.degrees * sin(tau * hueTime / hueDrift.seconds);
        canvas.style.filter = "hue-rotate(".concat(hue.toFixed(2), "deg)");
        ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, canvas.width / 2, canvas.height / 2);
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = '#04050b';
        ctx.fillRect(-w / 2, -h / 2, w, h);
        var safeW = max(1, w * .92), safeH = max(1, h - top - bottom);
        if (extra) {
            ctx.save();
            ctx.globalAlpha = 1;
            ctx.translate(0, (top - bottom) / 2);
            extra.draw(ctx, w, h, min(safeW, safeH) / 2, t, bass, mid, high, hueTime);
            ctx.restore();
            return;
        }
        var r = scene === 2 ? Math.hypot(w, h) * .69 : min(h, w) * .34;
        if (travel || nebula) {
            ctx.save();
            if (nebula)
                nebula(ctx, w, h, t, bass, mid, high, colors);
            else
                travel === null || travel === void 0 ? void 0 : travel(ctx, w, h, still ? 0 : dt, high, colors);
            ctx.restore();
            return;
        }
        if (haloLight) {
            ctx.save();
            ctx.translate(0, (top - bottom) / 2);
            ctx.scale(1 - .62 * intro, 1 - .62 * intro);
            drawHalo(ctx, haloLight(still ? 0 : dt), safeW, safeH, t, bass, mid, high, hueTime);
            ctx.restore();
            return;
        }
        var halo = ctx.createRadialGradient(0, 0, 0, sin(t * .31) * w * .09, cos(t * .42) * h * .06, max(w, h) * .69);
        var glow = function (alpha) { return (0, visual_color_ts_1.translucent)(colors[1], alpha); };
        halo.addColorStop(0, glow(0x10));
        halo.addColorStop(.45, glow(0x26));
        halo.addColorStop(1, 'transparent');
        ctx.fillStyle = halo;
        ctx.fillRect(-w / 2, -h / 2, w, h);
        ctx.globalCompositeOperation = 'lighter';
        if (scene < 0) {
            ctx.translate(0, (top - bottom) / 2);
            drawMeter(ctx, scene === -2, safeW, safeH, t, dt, levels, peaks, fft, meter, intro);
            return;
        }
        if (scene !== 10)
            for (var i = 0; i < stars.length * density[quality]; i++) {
                var _b = stars[i], a = _b[0], d = _b[1], s = _b[2];
                var depth = (d + t * (scene === 2 ? .18 : .023)) % 1;
                var distance = depth * depth * Math.hypot(w, h) * .55 + min(w, h) * .1;
                var size = (.35 + s * 1.45) * (1 + high);
                ctx.fillStyle = colors[s > .5 ? 0 : 2];
                ctx.globalAlpha = (.15 + s * .65) * sin(depth * PI);
                if (scene === 1)
                    ctx.globalAlpha *= .28;
                ctx.fillRect(cos(a) * distance, sin(a) * distance, size, size);
            }
        var immersive = scene === 2 || scene === 4;
        if (!immersive) {
            ctx.translate(0, (top - bottom) / 2);
            ctx.scale(1 - .62 * intro, 1 - .62 * intro);
        }
        if (silkTint) {
            ctx.save();
            drawSilk(ctx, safeW, safeH, t, bass, mid, high, hueTime, silkTint(still ? 0 : dt));
            ctx.restore();
            ctx.globalAlpha = 1;
            return;
        }
        var ink = warpPalette ? ctx.createLinearGradient(-w * .36, 0, w * .36, 0) : ctx.createLinearGradient(-r, -r * .45, r, r * .45);
        colors.forEach(function (c, i) { return ink.addColorStop(i / (colors.length - 1), c); });
        ctx.strokeStyle = ink;
        ctx.globalAlpha = 1;
        if (scene >= 3) {
            ctx.save();
            var bounds = [[1, 1], [1, 1.15], [1.04, 1.21], [1.28, 1.28], [1, 1], [1.81, 1.55], [1.55, 1.27], [1, 1]];
            var _c = bounds[scene - 3], rx = _c[0], ry = _c[1];
            var unit = scene === 4 ? h / 2 :
                min(safeW / (2 * rx), safeH / (2 * ry));
            ctx.scale(unit, unit);
            if (school)
                school(ctx, safeW / unit, safeH / unit, unit * canvas.width / w, still ? 0 : dt, t, bass, mid, high, colors, bins);
            else
                drawScene(ctx, scene, (immersive ? w : safeW) / unit, (immersive ? h : safeH) / unit, t, bass, mid, high, colors, bins);
            ctx.restore();
            return;
        }
        var layers = 64, steps = w < 540 ? 144 : 260;
        for (var j = 0; j < layers; j++) {
            var z = (j / layers + t * .16) % 1;
            ctx.beginPath();
            for (var i = 0; i <= steps; i++) {
                var a = i / steps * tau;
                var radius = r * (.055 + .95 * Math.pow(z, 2)) * (1 + .115 * cos(6 * a + t + z * 6) + bass * .14);
                var angle = a + z * 2 - t * .4;
                ctx.lineTo(radius * cos(angle) + w * .12 * (1 - z) * sin(z * 5 + t), radius * sin(angle) + h * .13 * (1 - z) * cos(z * 4 + t));
            }
            ctx.closePath();
            ctx.globalAlpha = min(1, z * 10, (1 - z) * 6) * .8;
            ctx.lineWidth = .6 + z * z * 2;
            ctx.stroke();
            if (j % 5 === 0) {
                ctx.globalAlpha *= .16;
                ctx.lineWidth = 6 + high * 8;
                ctx.stroke();
            }
        }
        ctx.globalAlpha = 1;
    }
    function refresh() {
        if (stopped)
            return;
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(draw);
    }
    var head = (_a = canvas.parentElement) === null || _a === void 0 ? void 0 : _a.querySelector('.vision-head');
    var controls = (_b = canvas.parentElement) === null || _b === void 0 ? void 0 : _b.querySelector('.vision-bottom');
    function measure() {
        w = canvas.clientWidth;
        h = canvas.clientHeight;
        top = head ? head.offsetTop + head.offsetHeight + 12 : tv ? 0 : 65;
        bottom = controls ? h - controls.offsetTop + 12 : tv ? 0 : 76;
        var scale = min(window.devicePixelRatio || 1, 1.75, Math.sqrt((tv ? pixels[quality] : 2400000) / max(1, w * h)));
        canvas.width = Math.round(w * scale);
        canvas.height = Math.round(h * scale);
    }
    function resizeCanvas() {
        if (stopped)
            return;
        try {
            measure();
            refresh();
        }
        catch (_a) {
            fail();
        }
    }
    var resize = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(resizeCanvas);
    var visibility = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(function (_a) {
        var entry = _a[0];
        visible = entry.isIntersecting;
        refresh();
    });
    function destroy() {
        var _a;
        stopped = true;
        cancelAnimationFrame(frame);
        canvas.style.removeProperty('filter');
        resize === null || resize === void 0 ? void 0 : resize.disconnect();
        visibility === null || visibility === void 0 ? void 0 : visibility.disconnect();
        window.removeEventListener('resize', resizeCanvas);
        canvas.removeEventListener('contextlost', fail);
        (_a = reduced === null || reduced === void 0 ? void 0 : reduced.removeEventListener) === null || _a === void 0 ? void 0 : _a.call(reduced, 'change', refresh);
    }
    function fail() {
        if (stopped)
            return;
        destroy();
        onFailure();
    }
    try {
        visibility === null || visibility === void 0 ? void 0 : visibility.observe(canvas);
        resize === null || resize === void 0 ? void 0 : resize.observe(canvas);
        if (head)
            resize === null || resize === void 0 ? void 0 : resize.observe(head);
        if (controls)
            resize === null || resize === void 0 ? void 0 : resize.observe(controls);
        if (!resize)
            window.addEventListener('resize', resizeCanvas);
        canvas.addEventListener('contextlost', fail);
        (_c = reduced === null || reduced === void 0 ? void 0 : reduced.addEventListener) === null || _c === void 0 ? void 0 : _c.call(reduced, 'change', refresh);
        resizeCanvas();
    }
    catch (_d) {
        fail();
    }
    return {
        resize: resizeCanvas,
        pause: function (value) {
            paused = value;
            if (value)
                cancelAnimationFrame(frame);
            else
                refresh();
        },
        destroy: destroy
    };
}
function createNebula(width, density) {
    var grid = Float32Array.from({ length: 65536 }, function () { return Math.random() - .5; });
    function noise(x, y) {
        var i = Math.floor(x), j = Math.floor(y);
        var u = x - i, v = y - j;
        u *= u * (3 - 2 * u);
        v *= v * (3 - 2 * v);
        var k = (i + j * 256) & 65535;
        return (grid[k] * (1 - u) + grid[(k + 1) & 65535] * u) * (1 - v)
            + (grid[(k + 256) & 65535] * (1 - u) + grid[(k + 257) & 65535] * u) * v;
    }
    var n = width > 0 && width < 560 ? 512 : 768;
    function sheet() {
        var layer = document.createElement('canvas');
        layer.width = layer.height = n;
        return layer.getContext('2d');
    }
    var gas = sheet(), mist = sheet(), dust = sheet();
    var g = gas.createImageData(n, n), m = mist.createImageData(n, n), d = dust.createImageData(n, n);
    for (var j = 0; j < n; j++)
        for (var i = 0; i < n; i++) {
            var x = (i - n / 2) * 3 / n, y = (j - n / 2) * 3 / n, r = Math.sqrt(x * x + y * y);
            if (r > 1.49)
                continue;
            var a = Math.atan2(y, x), k = (j * n + i) * 4;
            var u = 5 * x + noise(3 * x, 3 * y) * 1.6, v = 5 * y + noise(3 * y, 3 * x + 12) * 1.6;
            var f = 0, amp = 1;
            for (var b = 0; b < 7; b++) {
                f += amp * noise(u, v);
                var q = 1.65 * u - 1.23 * v;
                v = 1.23 * u + 1.65 * v;
                u = q;
                amp *= .62;
            }
            var phase = 2 * a - 6.3 * Math.log(.16 + r) + 1.55 * f + .5 * sin(3 * a + 4 * r);
            var arm = .5 + .5 * cos(phase);
            var fall = min(1, (1.49 - r) * 3.2);
            var flux = fall * (.11 + .78 * Math.pow(arm, 3) + .24 * arm) * exp(1.95 * f);
            var bulge = exp(-r * 4.8);
            var emission = Math.pow(max(0, sin(phase + 2 * f + 3 * r)), 6) * max(0, f + .15);
            var light = flux / (1 + .44 * flux) + .105 * fall / (1 + 2 * flux);
            g.data[k] = light * (104 + 325 * bulge + 136 * emission);
            g.data[k + 1] = light * (140 + 167 * bulge - 25 * emission);
            g.data[k + 2] = light * (194 + 12 * bulge - 39 * emission);
            g.data[k + 3] = 255;
            var copper = .5 + .5 * sin(phase + 3 * f + 4 * r);
            m.data[k] = light * (63 + 155 * copper + 300 * bulge);
            m.data[k + 1] = light * (184 - 54 * copper + 136 * bulge);
            m.data[k + 2] = light * (191 - 112 * copper + 46 * bulge);
            m.data[k + 3] = 255;
            d.data[k] = 25;
            d.data[k + 1] = 16;
            d.data[k + 2] = 13;
            d.data[k + 3] = fall * min(215, max(0, 480 * (f + .23))) * Math.pow((.5 + .5 * cos(phase + 1.1)), 3);
        }
    gas.putImageData(g, 0, 0);
    mist.putImageData(m, 0, 0);
    dust.putImageData(d, 0, 0);
    var stars = Array.from({ length: 2100 }, function (_, i) {
        var r = 1.55 * Math.random(), a = 3.15 * Math.log(.16 + r) + PI * (i % 2) + Math.pow((Math.random() - .5), 3) * 10;
        return { x: r * cos(a), y: r * sin(a), s: Math.random(), phase: Math.random() * tau };
    });
    return function (c, w, h, t, bass, mid, high, p) {
        var unit = max(w, h) * .69 * (1 + .045 * bass);
        c.scale(unit, unit);
        c.rotate((h > w ? PI / 2 : 0) - .32 + .09 * sin(t * .23));
        c.scale(1, .74 + .045 * sin(t * .32) + .03 * mid);
        c.rotate(t * .115);
        c.globalCompositeOperation = 'lighter';
        var tint = .5 - .5 * cos(t * .27), brightness = .88 + .12 * mid;
        c.globalAlpha = brightness * (1 - tint);
        c.drawImage(gas.canvas, -1.5, -1.5, 3, 3);
        c.globalAlpha = brightness * tint;
        c.drawImage(mist.canvas, -1.5, -1.5, 3, 3);
        c.save();
        c.rotate(.17 * sin(t * .45) + .06 * mid);
        c.globalCompositeOperation = 'source-over';
        c.globalAlpha = .58;
        c.drawImage(dust.canvas, -1.5, -1.5, 3, 3);
        c.restore();
        function flare(x, y, r, color, power) {
            var light = c.createRadialGradient(x, y, 0, x, y, r);
            light.addColorStop(0, '#ffffff');
            light.addColorStop(.14, color);
            light.addColorStop(1, (0, visual_color_ts_1.translucent)(color, 0));
            c.globalAlpha = power;
            c.fillStyle = light;
            c.fillRect(x - r, y - r, 2 * r, 2 * r);
        }
        c.save();
        c.rotate(.14 * sin(t * .48));
        for (var i = 0; i < stars.length * density(); i++) {
            var _a = stars[i], x = _a.x, y = _a.y, s = _a.s, phase = _a.phase;
            var blink = .64 + .32 * sin(phase + t * (1 + s * 2));
            var size = (.6 + Math.pow(s, 5) * 1.65 + high * .6) / unit;
            if (s > .98)
                flare(x, y, .012 + .016 * high, p[2], blink * .72);
            c.fillStyle = s > .75 ? p[0] : p[2];
            c.globalAlpha = blink;
            c.fillRect(x, y, size, size);
        }
        c.restore();
        c.rotate(-t * .115);
        flare(0, 0, .31 + .14 * bass, p[3], .28);
        flare(0, 0, .092 + .065 * bass, p[0], .68);
        c.scale(1, .028);
        flare(0, 0, .42 + .32 * high, p[0], .26);
    };
}
function createTraveller(density) {
    var field = Array.from({ length: 1000 }, function (_, i) {
        var a = i * 2.399963;
        return { x: cos(a), y: sin(a), depth: Math.random(), size: Math.random() };
    });
    var duration = function () { return 18 + Math.random() * 12; };
    var hue = Math.random() * 360;
    var distance = 0, elapsed = 0, span = duration(), accelerating = true;
    return function (c, w, h, dt, high, p) {
        elapsed += dt;
        if (elapsed >= span) {
            elapsed -= span;
            span = duration();
            accelerating = !accelerating;
        }
        var speed = .62 + (accelerating ? -.44 : .44) * cos(PI * elapsed / span);
        distance = (distance + speed * dt) % 1;
        hue = (hue + dt * (4 + speed * 8)) % 360;
        var spread = 36 + speed * 24;
        var trails = [-1, 0, 1, 2].map(function (offset) {
            return "hsl(".concat(hue + offset * spread, ",100%,").concat(offset === 0 ? 78 : 65, "%)");
        });
        trails.push(p[3]);
        c.globalCompositeOperation = 'lighter';
        var radius = min(w, h) * .56;
        var light = c.createRadialGradient(0, 0, 0, 0, 0, radius);
        light.addColorStop(0, '#eaffff');
        light.addColorStop(.014, "hsla(".concat(hue, ",100%,77%,.74)"));
        light.addColorStop(.08, "hsla(".concat(hue + spread, ",92%,53%,.45)"));
        light.addColorStop(.36, "hsla(".concat(hue + 2 * spread, ",78%,36%,.16)"));
        light.addColorStop(1, 'transparent');
        c.fillStyle = light;
        c.fillRect(-radius, -radius, 2 * radius, 2 * radius);
        c.scale(w / 2, h / 2);
        var count = (w < 600 ? 500 : field.length) * density();
        c.lineCap = 'round';
        for (var i = 0; i < count; i++) {
            var _a = field[i], x = _a.x, y = _a.y, depth = _a.depth, size = _a.size;
            var u = (depth + distance) % 1;
            var near = .18 + .23 * size;
            var tail = max(0, u - speed * (.045 + .08 * size));
            var r = 1.55 * near * u / (1 + near - u);
            var back = 1.55 * near * tail / (1 + near - tail);
            var width = (.55 + size * u * 1.65) / min(w, h) * 2;
            c.beginPath();
            c.moveTo(x * back, y * back);
            c.lineTo(x * r, y * r);
            c.strokeStyle = trails[i % trails.length];
            var alpha = min(1, u * 7) * (.25 + .55 * size + .18 * high);
            if (size > .72) {
                c.lineWidth = width * 4;
                c.globalAlpha = alpha * .12;
                c.stroke();
            }
            c.lineWidth = width;
            c.globalAlpha = alpha;
            c.stroke();
        }
    };
}
function createHaloCycle() {
    var light = document.createElement('canvas');
    var palette = ['#00eaff', '#1760ff', '#912aff', '#ff1945', '#ff8200', '#ffed00', '#00ff63'];
    var first = Math.floor(Math.random() * palette.length);
    var count = 1, direction = 1;
    var hold = function () { return 3 + Math.random() * 6; };
    var fade = function () { return 2 + Math.random() * 3; };
    var elapsed = -hold(), duration = fade();
    var state = { light: light, colors: palette.map(function () { return palette[first]; }), dirty: true };
    return function (dt) {
        elapsed += dt;
        if (elapsed <= 0)
            return state;
        var u = min(1, elapsed / duration);
        var blend = u * u * (3 - 2 * u);
        var n = direction > 0 ? count : count - 1;
        var colors = state.colors;
        var base = palette[first], next = palette[(first + n) % palette.length];
        var amount = direction > 0 ? blend : 1 - blend;
        colors[n] = '#' + [1, 3, 5].map(function (k) {
            var a = parseInt(base.slice(k, k + 2), 16), b = parseInt(next.slice(k, k + 2), 16);
            return ('0' + Math.round(a + (b - a) * amount).toString(16)).slice(-2);
        }).join('');
        state.dirty = true;
        if (u === 1) {
            count += direction;
            if (count === 1 || count === palette.length)
                direction *= -1;
            elapsed = -hold();
            duration = fade();
        }
        return state;
    };
}
function drawHalo(c, state, w, h, t, bass, mid, high, seconds) {
    var radius = min(w, h) * (.362 + .046 * bass + .009 * sin(t * 1.6));
    var phase = seconds * tau / 120;
    c.scale(radius, radius);
    c.globalCompositeOperation = 'lighter';
    var extent = 1.65;
    var light = state.light, colors = state.colors;
    var size = 384;
    if (state.dirty) {
        if (light.width !== size || light.height !== size)
            light.width = light.height = size;
        var g = light.getContext('2d');
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.clearRect(0, 0, size, size);
        g.globalCompositeOperation = 'source-over';
        g.translate(size / 2, size / 2);
        g.scale(size / (2 * extent), size / (2 * extent));
        var bloom = g.createRadialGradient(0, 0, 0, 0, 0, extent);
        for (var i = 0; i <= 128; i++) {
            var d = Math.abs(i * extent / 128 - 1);
            var alpha = .69 * exp(-d * 23) + .31 * exp(-d * 6);
            bloom.addColorStop(i / 128, "rgba(255,255,255,".concat(alpha, ")"));
        }
        g.fillStyle = bloom;
        g.fillRect(-extent, -extent, 2 * extent, 2 * extent);
        g.globalCompositeOperation = 'source-in';
        g.fillStyle = haloSpectrum(g, 0, colors);
        state.dirty = false;
        g.fillRect(-extent, -extent, 2 * extent, 2 * extent);
    }
    c.save();
    c.rotate(phase);
    c.globalAlpha = .72 + .28 * bass;
    c.drawImage(light, -extent, -extent, 2 * extent, 2 * extent);
    c.restore();
    c.strokeStyle = haloSpectrum(c, phase, colors);
    var steps = 360;
    for (var j = 0; j < 20; j++) {
        var v = j / 19;
        c.beginPath();
        for (var i = 0; i < steps; i++) {
            var a = i * tau / steps;
            var wave = sin(3 * a - t * 1.3 + v * 4) + .44 * sin(7 * a + t * 1.7 - v * 6);
            var veil = .5 + .5 * cos(2 * a + t * .71 + v * 2);
            var r = 1 + (.022 + .048 * mid) * wave * veil * sin(PI * v);
            c.lineTo(r * cos(a), r * sin(a));
        }
        c.closePath();
        c.lineWidth = max(.75 / radius, .004);
        c.globalAlpha = .19 + .12 * high;
        c.stroke();
    }
    c.beginPath();
    c.arc(0, 0, 1, 0, tau);
    c.globalAlpha = 1;
    c.lineWidth = max(1.6 / radius, .014);
    c.stroke();
    c.strokeStyle = 'white';
    c.globalAlpha = .65 + .35 * high;
    c.lineWidth = max(.8 / radius, .005);
    c.stroke();
}
function haloSpectrum(c, phase, colors) {
    var spectrum = typeof c.createConicGradient === 'function'
        ? c.createConicGradient(phase, 0, 0)
        : c.createLinearGradient(-cos(phase), -sin(phase), cos(phase), sin(phase));
    for (var i = 0; i <= colors.length; i++)
        spectrum.addColorStop(i / colors.length, colors[i % colors.length]);
    return spectrum;
}
function createSilkTint() {
    var elapsed = 0, duration = 6 + Math.random() * 6, split = false;
    return function (dt) {
        elapsed += dt;
        if (elapsed >= duration) {
            elapsed -= duration;
            duration = 6 + Math.random() * 6;
            split = !split;
        }
        var u = min(1, elapsed / 5);
        var fade = u * u * (3 - 2 * u);
        return 72 * (split ? fade : 1 - fade);
    };
}
function drawSilk(c, w, h, t, bass, mid, high, colorSeconds, separation) {
    var x = w * .5, y = h * (.293 + .046 * bass), time = t * .38;
    var hue = 185 + 360 * (colorSeconds % 120) / 120;
    var threads = min(264, max(108, Math.ceil(h * .4)));
    for (var layer = 0; layer < 2; layer++) {
        var a = time + layer * 2.7, sign = layer ? -1 : 1;
        var tint = hue + layer * separation;
        var ink = c.createLinearGradient(-x, 0, x, 0);
        for (var _i = 0, _a = [0, 1 / 7, 6 / 7, 1]; _i < _a.length; _i++) {
            var f = _a[_i];
            ink.addColorStop(f, "hsla(".concat(tint, ",92%,60%,").concat(min(1, f * 7, (1 - f) * 7), ")"));
        }
        c.strokeStyle = ink;
        var center = .28 * sin(a * .81), lift = .55 + .19 * cos(a);
        var bend = .42 * sin(a * .73) + .14 * mid;
        for (var i = 0; i <= threads; i++) {
            var u = i / threads, v = 2 * u - 1;
            var fold = sin(v * 2.6 + a), curl = cos(v * 2.2 - a * .76);
            var cx = x * (center + .26 * v + .12 * fold);
            var cy = sign * y * (.21 * sin(a) + .43 * fold + .16 * v);
            var dx = x * (.28 + bend * curl), dy = sign * y * (lift + .38 * curl + .24 * v);
            c.beginPath();
            c.moveTo(-x, sign * y * (.35 * sin(a) + .65 * v));
            c.bezierCurveTo(-x * .52, sign * y * (-1.25 + .7 * v + .3 * curl), cx - dx, cy - dy, cx, cy);
            c.bezierCurveTo(cx + dx, cy + dy, x * .54, sign * y * (1.25 - .7 * v + .3 * fold), x, sign * y * (.38 * cos(a) - .62 * v));
            var shine = exp(-110 * Math.pow((u - .5 - .32 * sin(a)), 2));
            c.globalAlpha = (.065 + .095 * sin(PI * u) + (.12 + .1 * high) * shine);
            c.lineWidth = max(.75, h * .0035);
            c.stroke();
        }
    }
}
function pickFormation() {
    var roll = Math.random();
    return roll < .70 ? 1 : roll < .85 ? 2 : roll < .95 ? 4 : 9;
}
function createFormation() {
    var hold = function () { return 8 + Math.random() * 10; };
    var transition = function () { return 1.8 + Math.random() * 1.4; };
    var count = 1, target = 1, spread = 0, remaining = hold(), duration = 0;
    var average = 0, previous = 0, sinceBeat = 0;
    var hue = 174, startHue = hue, shift = 0;
    return function (dt, energy) {
        if (!dt)
            return { count: count, spread: spread, hue: hue };
        sinceBeat += dt;
        average += (energy - average) * (1 - exp(-dt * 3));
        var beat = sinceBeat > .25 && energy > average + .035 && energy > previous + .12 * dt;
        if (beat)
            sinceBeat = 0;
        previous = energy;
        if (duration === 0) {
            remaining -= dt;
            if (remaining <= 0 && (beat || remaining <= -2.5)) {
                target = pickFormation();
                if (count === target)
                    remaining = hold();
                else
                    duration = transition();
            }
        }
        if (duration > 0) {
            var merging = count !== target && count !== 1;
            if (spread === (merging ? 1 : 0)) {
                startHue = hue;
                shift = 75 + Math.random() * 90;
            }
            if (merging) {
                spread = max(0, spread - dt / duration);
                if (spread === 0) {
                    count = 1;
                    duration = target === 1 ? 0 : transition();
                }
            }
            else {
                count = target;
                spread = min(1, spread + dt / duration);
                if (spread === 1)
                    duration = 0;
            }
            var progress = merging ? 1 - spread : spread;
            hue = (startHue + shift * progress * progress * (3 - 2 * progress)) % 360;
            if (duration === 0)
                remaining = hold();
        }
        return { count: count, spread: spread, hue: hue };
    };
}
function createSchool() {
    var layer = document.createElement('canvas');
    var ink = layer.getContext('2d');
    var advance = createFormation();
    return function (ctx, w, h, pixels, dt, t, bass, mid, high, p, bins) {
        var _a = advance(dt, bass + .24 * mid), count = _a.count, spread = _a.spread, hue = _a.hue;
        if (!spread)
            return drawScene(ctx, 5, w, h, t, bass, mid, high, p, bins, hue);
        var side = max(1, Math.ceil(2.56 * pixels));
        if (layer.width !== side || layer.height !== side)
            layer.width = layer.height = side;
        ink.setTransform(1, 0, 0, 1, 0, 0);
        ink.clearRect(0, 0, side, side);
        ink.setTransform(side / 2.56, 0, 0, side / 2.56, side / 2, side / 2);
        ink.globalCompositeOperation = 'lighter';
        drawScene(ink, 5, w, h, t, bass, mid, high, p, bins, hue);
        var cols = count === 2 ? (w >= h ? 2 : 1) : Math.sqrt(count);
        var rows = count / cols;
        var ease = spread * spread * (3 - 2 * spread);
        var target = min(.94, w / (2.08 * cols), h / (2.42 * rows));
        var size = 2.56 * (1 + (target - 1) * ease);
        var dx = min(w / cols, 3.4 * target), dy = min(h / rows, 3.4 * target);
        ctx.globalAlpha = (1 + (count - 1) * Math.pow(ease, 2)) / count;
        for (var i = 0; i < count; i++) {
            var x = (i % cols - (cols - 1) / 2) * dx * ease;
            var y = (Math.floor(i / cols) - (rows - 1) / 2) * dy * ease;
            ctx.drawImage(layer, x - size / 2, y - size / 2, size, size);
        }
    };
}
function drawScene(c, scene, w, h, t, bass, mid, high, p, bins, medusaHue) {
    if (medusaHue === void 0) { medusaHue = 174; }
    function stroke(alpha, width) {
        if (width === void 0) { width = .006; }
        c.globalAlpha = alpha;
        c.lineWidth = width;
        c.stroke();
    }
    function glow(x, y, r, color, opacity) {
        var light = c.createRadialGradient(x, y, 0, x, y, r);
        light.addColorStop(0, color);
        light.addColorStop(1, (0, visual_color_ts_1.translucent)(color, 0));
        c.fillStyle = light;
        c.globalAlpha = opacity;
        c.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    if (scene === 3) {
        var sun = .615, moon = .625, offset = .007 + .062 * Math.pow((.5 + .5 * cos(t * .46)), 3);
        c.rotate(-.63 + .14 * sin(t * .31));
        glow(0, 0, 2.4, p[1], .17 + .16 * bass);
        var corona = c.createRadialGradient(0, 0, sun, 0, 0, 1.68);
        corona.addColorStop(0, '#fffada');
        corona.addColorStop(.025, (0, visual_color_ts_1.translucent)('#ffb454', 0xbb));
        corona.addColorStop(.12, (0, visual_color_ts_1.translucent)('#ff6425', 0x54));
        corona.addColorStop(.42, (0, visual_color_ts_1.translucent)('#ed4011', 0x15));
        corona.addColorStop(1, (0, visual_color_ts_1.translucent)('#ff5210', 0x00));
        c.fillStyle = corona;
        c.globalAlpha = .84;
        c.fillRect(-1.68, -1.68, 3.36, 3.36);
        for (var i = 0; i < 640; i++) {
            var a = i * tau / 640, x = cos(a), y = sin(a);
            var plume = Math.pow((.5 + .5 * cos(7 * a + sin(11 * a + t * .43) + .4 * sin(t))), 3);
            var length = (.13 + .34 * x * x + .48 * plume + .26 * bass) * (.73 + .27 * sin(i * 73));
            var curl = .13 * sin(5 * a + t * .38);
            c.beginPath();
            c.moveTo(sun * x, sun * y);
            for (var k = 1; k <= 8; k++) {
                var u = k / 8, r = sun + length * u, bend = curl * u * u;
                c.lineTo(r * x - y * bend, r * y + x * bend);
            }
            stroke((.028 + .045 * mid) * (.6 + .4 * sin(i * 31)), .006 + .012 * plume);
        }
        for (var j = 0; j < 12; j++) {
            c.save();
            c.rotate(j * 2.4 + .035 * sin(t + j));
            var rise = .04 + (.045 + .09 * mid) * (.5 + .5 * sin(t * 1.6 + j * 7));
            c.beginPath();
            c.moveTo(.60, -.04);
            c.bezierCurveTo(.62 + rise, -.12, .62 + rise, .09, .60, .025);
            c.strokeStyle = '#ff3216';
            stroke(.32, .026);
            stroke(.8, .005);
            c.restore();
        }
        c.fillStyle = '#fff9de';
        c.globalAlpha = 1;
        c.beginPath();
        c.arc(0, 0, sun, 0, tau);
        c.fill();
        c.globalCompositeOperation = 'source-over';
        c.fillStyle = '#030207';
        c.beginPath();
        c.arc(-offset, 0, moon, 0, tau);
        c.fill();
        c.globalCompositeOperation = 'lighter';
        c.strokeStyle = '#fff1bd';
        stroke(.84, .004);
        stroke(.18, .018);
        var flare = .25 + offset * 7 + .25 * high;
        glow(sun, 0, .36 + .22 * bass, '#ff8b36', flare);
        glow(sun, 0, .095, '#ffffff', flare);
        c.scale(1, .026);
        glow(sun, 0, 1.36, '#ffcc83', flare * .64);
    }
    else if (scene === 4) {
        var horizon = .16, sun = min(w * .41, .48 + bass * .09);
        var dusk = .7 * sin(t * .17) + .3 * sin(t * .073);
        var neon = sin(t * .132);
        var sky = c.createLinearGradient(0, -1, 0, 1);
        sky.addColorStop(0, "hsl(".concat(256 + 17 * dusk, ",70%,21%)"));
        sky.addColorStop(.46, "hsl(".concat(320 + 24 * dusk, ",77%,36%)"));
        sky.addColorStop(.58, "hsl(".concat(9 + 16 * dusk, ",100%,61%)"));
        sky.addColorStop(.62, '#441261');
        sky.addColorStop(1, '#0b133e');
        c.fillStyle = sky;
        c.globalAlpha = .58;
        c.fillRect(-w / 2, -1, w, 2);
        glow(0, -.3, 1.28, p[2], .55);
        var sunset = c.createLinearGradient(0, -1, 0, horizon);
        sunset.addColorStop(0, "hsl(".concat(49 + 8 * dusk, ",100%,72%)"));
        sunset.addColorStop(1, "hsl(".concat(333 + 20 * dusk, ",100%,54%)"));
        c.fillStyle = sunset;
        c.globalAlpha = 1;
        for (var i = 0; i < 24; i++) {
            var y = (i + .5) / 12 - 1, x = sun * Math.sqrt(1 - y * y);
            c.fillRect(-x, horizon - sun * 2 + i * sun / 12, 2 * x, sun / 12 * (1.02 - .65 * Math.pow((i / 24), 2)));
        }
        var cyan = "hsl(".concat(184 + 13 * neon, ",100%,66%)");
        var pink = "hsl(".concat(323 + 19 * neon, ",100%,64%)");
        for (var j = 0; j < 40; j++) {
            var z = ((j + t * 4) % 40) / 37;
            c.beginPath();
            for (var i = 0; i <= 144; i++) {
                var x = w * (i / 144 - .5), a = Math.abs(x);
                var ridge = (1 - exp(-a * a * 1.7)) * (.4 + .18 * sin(5 * x + z * 9 + t) + .11 * cos(11 * x - z * 5) + mid * .3);
                c.lineTo(x, horizon + z * z * (h * .5 - horizon) - ridge * max(0, 1 - z));
            }
            c.strokeStyle = j % 3 === 0 ? cyan : pink;
            stroke(.34 + .38 * z, .006 + z * .007);
        }
        c.strokeStyle = "hsl(".concat(241 + 18 * neon, ",100%,65%)");
        for (var i = -14; i <= 14; i++) {
            c.beginPath();
            c.moveTo(0, horizon);
            c.lineTo(i * w / 26, h * .5);
            stroke(.46);
        }
    }
    else if (scene === 5) {
        c.translate(0, -.27 + .09 * sin(t * 2));
        var size = .68 + .16 * sin(t * 2) + bass * .14;
        var hue = medusaHue;
        var iridescence = c.createLinearGradient(0, -.66, 0, 1.3);
        for (var i = 0; i <= 6; i++) {
            var tone = hue + i * 28 + 24 * sin(-i * .94);
            iridescence.addColorStop(i / 6, "hsl(".concat(tone, ",100%,").concat(60 + 10 * cos(i), "%)"));
        }
        glow(0, -.17, .82, p[1], .24);
        for (var j = 0; j < 64; j++) {
            var a = j * 2.4, x = cos(a) * size;
            c.beginPath();
            for (var i = 0; i <= 90; i++) {
                var u = i / 90;
                c.lineTo(x * (1 - u * .77) + u * (.21 * sin(u * 7 - t * 2) + .085 * cos(a + u * 16 - t * 3)), .08 * sin(a) + u * (1.25 - .43 * Math.abs(x) + .11 * sin(j * 33)));
            }
            c.strokeStyle = iridescence;
            stroke(.16 + .09 * sin(a + t), .005 + high * .004);
            c.beginPath();
            for (var i = 0; i <= 70; i++) {
                var b = i * PI / 140;
                c.lineTo(x * sin(b), -.64 * cos(b) + sin(a) * .13 * sin(b) + .055 * cos(a * 9 + t) * Math.pow(sin(b), 6));
            }
            stroke(.36, .008);
            c.beginPath();
            c.ellipse(0, -.64 * cos(j / 64 * PI / 2), size * sin(j / 64 * PI / 2), .12 * sin(j / 64 * PI / 2), 0, 0, tau);
            stroke(.14);
        }
    }
    else if (scene === 6) {
        var phase = t * .42, turn_1 = phase - .41 * sin(2 * phase);
        var opening = Math.pow(sin(turn_1), 2);
        var points_2 = [];
        var _loop_2 = function (i) {
            var v = [1, 2, 4, 8].map(function (bit) { return i & bit ? 1 : -1; });
            var rotate = function (a, b, q) {
                var x = v[a], y = v[b];
                v[a] = x * cos(q) - y * sin(q);
                v[b] = x * sin(q) + y * cos(q);
            };
            rotate(0, 3, turn_1);
            rotate(2, 3, opening * (.42 + .3 * mid) * sin(.74 * t));
            rotate(0, 2, .56 + .33 * sin(.32 * t));
            rotate(1, 2, -.38 + .19 * cos(.49 * t));
            rotate(0, 1, .21 * sin(.39 * t));
            var depth = .35 * v[3] + .09 * v[2];
            var k = (.355 + .06 * bass) / (1 - depth);
            points_2.push([v[0] * k, v[1] * k, depth]);
        };
        for (var i = 0; i < 16; i++) {
            _loop_2(i);
        }
        var left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
        for (var _i = 0, points_1 = points_2; _i < points_1.length; _i++) {
            var _a = points_1[_i], x = _a[0], y = _a[1];
            left = min(left, x);
            right = max(right, x);
            top = min(top, y);
            bottom = max(bottom, y);
        }
        var zoom = min(w / (right - left), h / (bottom - top)) * (.88 + .08 * bass);
        c.scale(zoom, zoom);
        c.translate(-(left + right) / 2, -(top + bottom) / 2);
        glow(0, 0, .68 + .46 * bass, p[1], .22 + .26 * opening);
        for (var _b = 0, _c = [1, 2, 4]; _b < _c.length; _b++) {
            var a = _c[_b];
            for (var b = a * 2; b <= 8; b *= 2) {
                for (var i = 0; i < 16; i++)
                    if (!(i & (a | b))) {
                        c.beginPath();
                        for (var _d = 0, _e = [i, i | a, i | a | b, i | b]; _d < _e.length; _d++) {
                            var n = _e[_d];
                            c.lineTo(points_2[n][0], points_2[n][1]);
                        }
                        c.closePath();
                        c.fillStyle = b === 8 ? p[2] : i & 8 ? p[0] : p[1];
                        c.globalAlpha = b === 8 ? .012 + .032 * opening : .035 + .025 * mid;
                        c.fill();
                    }
            }
        }
        c.lineCap = 'round';
        points_2.forEach(function (_a, i) {
            var x = _a[0], y = _a[1], d = _a[2];
            for (var _i = 0, _b = [1, 2, 4, 8]; _i < _b.length; _i++) {
                var bit = _b[_i];
                if (!(i & bit)) {
                    var _c = points_2[i | bit], X = _c[0], Y = _c[1], D = _c[2], near = .5 + .33 * (d + D);
                    var bridge = bit === 8;
                    var color = bridge ? p[2] : i & 8 ? p[0] : '#9775ff';
                    c.strokeStyle = color;
                    c.beginPath();
                    c.moveTo(x, y);
                    c.lineTo(X, Y);
                    stroke(.07 + .08 * near, .038 + .015 * bass);
                    stroke(.34 + .6 * near, .005 + .008 * near);
                    if (bridge) {
                        var u = .5 - .5 * cos(2 * turn_1);
                        glow(x + (X - x) * u, y + (Y - y) * u, .045 + .055 * high, p[3], .85);
                    }
                }
            }
            glow(x, y, .065 + .08 * high, i & 8 ? p[0] : p[2], .54 + .4 * high);
            glow(x, y, .021 + .012 * high, p[3], .98);
        });
    }
    else if (scene === 9) {
        var beat = t * 2.35 + .48 * sin(t * 1.7);
        c.lineCap = 'round';
        c.translate(0, .045 * sin(beat));
        glow(0, 0, 1.52, '#ae1862', .21 + .12 * bass);
        for (var _f = 0, _g = [-1, 1]; _f < _g.length; _f++) {
            var side = _g[_f];
            c.save();
            c.scale(side, 1);
            for (var i = 0; i < 100; i++) {
                var u = (i * .41421356 + t * .19) % 1, a = i * 2.4;
                var x = (.54 + u * .88) * (.8 + .2 * cos(a)), y = .69 * sin(a) - u * .42;
                var r = .004 + .009 * (.5 + .5 * cos(i * 71 + t * 4));
                c.globalAlpha = sin(u * PI) * (.35 + .55 * high);
                c.fillStyle = p[i % 4];
                c.fillRect(x, y, r, r);
            }
            var _loop_3 = function (upper) {
                c.save();
                var flap = .5 + .5 * cos(beat - (upper ? 0 : .55));
                c.scale(.69 + .3 * flap + .09 * bass, 1);
                c.rotate((flap - .5) * .11);
                var count = upper ? 13 : 10;
                var silk = c.createLinearGradient(0, 0, upper ? 1.26 : .73, upper ? -.74 : .64);
                [p[0], '#b62eff', p[0], p[1], p[2], p[3]].forEach(function (color, i) { return silk.addColorStop(i / 5, color); });
                function point(u, v) {
                    var a = upper ? -1.31 + 1.53 * u : .13 + 1.24 * u;
                    var length = upper ? .53 + .92 * Math.pow(sin(PI * u), .76) + .31 * u + .27 * exp(-(Math.pow((u - .34), 2)) / .012) : .81 + .32 * sin(PI * u) - .12 * u;
                    var radius = v * (length + .034 * Math.pow(sin(PI * count * u), 2));
                    var curve = a + (upper ? -.31 : .27) * (1 - v) + .036 * v * sin(8 * u - 3 * t);
                    return [radius * cos(curve), radius * sin(curve) * (upper ? .76 : .93)];
                }
                for (var i = 0; i < count; i++) {
                    var power = bins[3 + i * i] / 255;
                    var wave = Math.pow((.5 + .5 * cos(i * .51 - t * 3)), 4);
                    c.beginPath();
                    for (var j = 0; j <= 32; j++) {
                        var a = j * PI / 16;
                        var v = .51 - .48 * cos(a);
                        var _q = point((i + .5 + .46 * sin(a)) / count, v), x_1 = _q[0], y_1 = _q[1];
                        c.lineTo(x_1, y_1);
                    }
                    c.closePath();
                    c.fillStyle = silk;
                    c.strokeStyle = silk;
                    c.globalAlpha = .12 + .21 * wave + .15 * power;
                    c.fill();
                    stroke(.16, .021);
                    stroke(.57 + .36 * wave, .005);
                    var _r = point((i + .5) / count, .88), x_2 = _r[0], y_2 = _r[1];
                    glow(x_2, y_2, .055 + .035 * wave, p[1], .46);
                    c.fillStyle = p[3];
                    c.globalAlpha = .64 + .32 * high;
                    c.beginPath();
                    c.arc(x_2, y_2, .011 + .009 * power, 0, tau);
                    c.fill();
                }
                for (var j = 0; j < 7; j++) {
                    c.beginPath();
                    for (var i = 0; i <= 120; i++) {
                        var _s = point(i / 120, 1 - j * .012), x_3 = _s[0], y_3 = _s[1];
                        c.lineTo(x_3, y_3);
                    }
                    c.strokeStyle = j === 0 ? p[3] : silk;
                    stroke(j === 0 ? .85 : .22, .004);
                }
                var _t = point(upper ? .51 : .59, .63), x = _t[0], y = _t[1];
                c.save();
                c.translate(x, y);
                c.rotate(upper ? -.64 : .94);
                c.scale(1, .74);
                c.globalCompositeOperation = 'source-over';
                c.globalAlpha = .96;
                c.fillStyle = '#160923';
                c.beginPath();
                c.arc(0, 0, .142, 0, tau);
                c.fill();
                c.globalCompositeOperation = 'lighter';
                for (var i = 0; i < 4; i++) {
                    c.beginPath();
                    c.arc(0, 0, .14 - i * .019, 0, tau);
                    c.strokeStyle = p[3 - i];
                    stroke(.8, .006 + i * .003);
                }
                glow(-.022, -.018, .068 + .024 * mid, '#995bff', .92);
                glow(-.033, -.027, .03, '#ffffff', 1);
                c.restore();
                if (!upper)
                    for (var i = 0; i < 9; i++) {
                        var _u = point(.39 + i * .012, .94), x_4 = _u[0], y_4 = _u[1];
                        c.beginPath();
                        c.moveTo(x_4, y_4);
                        c.bezierCurveTo(.76, 1.04, .42 + i * .012, .92, .43 + .12 * sin(beat - .8), 1.12);
                        c.strokeStyle = p[i % 3];
                        stroke(.49, .005);
                    }
                c.restore();
            };
            for (var _h = 0, _j = [false, true]; _h < _j.length; _h++) {
                var upper = _j[_h];
                _loop_3(upper);
            }
            c.beginPath();
            c.moveTo(0, -.17);
            c.bezierCurveTo(.05, -.48, .08, -.73, .26, -.86);
            c.strokeStyle = p[3];
            stroke(.84, .006);
            glow(.26, -.86, .036, p[2], 1);
            c.restore();
        }
        glow(0, 0, .27, p[0], .78);
        for (var i = 0; i < 14; i++) {
            var y = -.18 + i * .039;
            glow(0, y, .057 - i * .002, p[2], .94);
            glow(0, y, .026 - i * .001, p[3], 1);
        }
    }
    else {
        var pulse = .5 + .5 * sin(t * 2.4);
        glow(0, 0, 1.95, p[11], .32 + bass * .2);
        var _k = c.getTransform(), sx = _k.a, sy = _k.d, cx = _k.e, cy = _k.f;
        var arcs = Array.from({ length: 4 }, function (_, j) {
            var seed = j * 2.37, phase = t * .94 + seed;
            var angle = j * PI / 2 + t * .19 + .38 * sin(phase) + .12 * cos(seed + t * .51);
            var power = .52 + .28 * cos(phase) + .18 * mid;
            return { seed: seed, phase: phase, angle: angle, power: power, wave: (t * .83 + j * .25) % 1 };
        });
        c.save();
        c.lineCap = 'round';
        c.lineJoin = 'round';
        var _loop_4 = function (angle, phase, power, wave) {
            var x = cos(angle), y = sin(angle);
            var dx = (x > 0 ? c.canvas.width - cx : cx) / (sx * Math.abs(x));
            var dy = (y > 0 ? c.canvas.height - cy : cy) / (sy * Math.abs(y));
            var end = min(dx, dy), span = end - .97;
            if (span <= 0)
                return "continue";
            c.save();
            c.rotate(angle);
            var bend = function (u) { return sin(PI * u) * min(span * .19, .28) * (.61 * sin(phase + u * 5) + .24 * sin(13 * u - t * 2 + phase)
                + (.08 + .12 * high) * cos(34 * u + t * 4) + .04 * sin(76 * u - phase * 3)); };
            var arc = c.createLinearGradient(.97, 0, end, 0);
            arc.addColorStop(0, p[7]);
            arc.addColorStop(.4, p[5]);
            arc.addColorStop(.82, p[6]);
            arc.addColorStop(1, p[12]);
            c.strokeStyle = arc;
            c.beginPath();
            for (var i = 0; i <= 80; i++)
                c.lineTo(.97 + span * i / 80, bend(i / 80));
            stroke(power * .08, .18);
            stroke(power * .18, .078);
            stroke(power * .52, .024);
            c.strokeStyle = p[15];
            stroke(power * .92, .005 + .006 * high);
            var u = (wave - .6) / .4;
            if (u > 0)
                glow(.97 + span * u, bend(u), .14 + .09 * bass, p[0], power * .75);
            c.restore();
            c.save();
            c.translate(end * x, end * y);
            if (dx < dy)
                c.rotate(PI / 2);
            glow(0, 0, .34 + .21 * bass, p[6], power);
            c.scale(1, .21);
            glow(0, 0, .55 + .23 * mid, p[0], power * .78);
            glow(0, 0, .16, '#ffffff', power);
            c.restore();
        };
        for (var _l = 0, arcs_1 = arcs; _l < arcs_1.length; _l++) {
            var _m = arcs_1[_l], angle = _m.angle, phase = _m.phase, power = _m.power, wave = _m.wave;
            _loop_4(angle, phase, power, wave);
        }
        c.restore();
        var glass = c.createRadialGradient(0, 0, 0, 0, 0, .98);
        glass.addColorStop(0, p[8]);
        glass.addColorStop(.64, p[9]);
        glass.addColorStop(.92, p[10]);
        glass.addColorStop(.985, p[11]);
        glass.addColorStop(1, p[12]);
        c.fillStyle = glass;
        c.globalAlpha = .78;
        c.beginPath();
        c.arc(0, 0, .98, 0, tau);
        c.fill();
        c.strokeStyle = p[2];
        stroke(.1, .065);
        stroke(.32, .006);
        c.save();
        c.clip();
        c.lineCap = 'round';
        c.lineJoin = 'round';
        var _loop_5 = function (seed, phase, angle, power, wave) {
            c.save();
            c.rotate(angle);
            var plasma = c.createLinearGradient(0, 0, .97, 0);
            plasma.addColorStop(0, p[4]);
            plasma.addColorStop(.38, p[5]);
            plasma.addColorStop(.76, p[6]);
            plasma.addColorStop(1, p[7]);
            var axis = function (u) { return sin(PI * u) * (.21 * sin(phase + u * 4) + .043 * cos(14 * u - t * 2 + seed)
                + (.009 + high * .012) * sin(32 * u + t * 4 + seed)); };
            var progress = min(1, wave / .6);
            glow(.97 * progress, axis(progress), .18 + .13 * bass, p[0], power * .6 * min(1, progress * 4));
            for (var strand = -2; strand <= 2; strand++) {
                c.beginPath();
                for (var i = 0; i <= 48; i++) {
                    var u = i / 48;
                    c.lineTo(.97 * u, axis(u) + strand * .036 * sin(PI * u) * sin(7 * u - phase + strand * .5));
                }
                c.strokeStyle = plasma;
                stroke(power * .12, .045);
                stroke(power * .36, .004);
            }
            c.beginPath();
            for (var i = 0; i <= 72; i++) {
                var u = i / 72;
                c.lineTo(.97 * u, axis(u));
            }
            c.strokeStyle = plasma;
            stroke(power * .08, .21);
            stroke(power * .14, .12);
            stroke(power * .26, .062);
            stroke(power * .54, .027);
            c.strokeStyle = p[15];
            stroke(power * .88, .007 + high * .005);
            glow(.97, 0, .36, p[13], power * .83);
            glow(.97, 0, .12, p[7], power);
            c.strokeStyle = p[7];
            c.beginPath();
            c.arc(0, 0, .97, -.19, .19);
            stroke(power * .34, .035);
            c.beginPath();
            c.arc(0, 0, .97, -.075, .075);
            stroke(power, .009);
            c.scale(1, 2.4);
            glow(.97, 0, .045, p[3], power);
            c.restore();
        };
        for (var _o = 0, arcs_2 = arcs; _o < arcs_2.length; _o++) {
            var _p = arcs_2[_o], seed = _p.seed, phase = _p.phase, angle = _p.angle, power = _p.power, wave = _p.wave;
            _loop_5(seed, phase, angle, power, wave);
        }
        c.restore();
        var sheen = c.createRadialGradient(-.36, -.59, 0, -.36, -.59, .48);
        sheen.addColorStop(0, (0, visual_color_ts_1.translucent)(p[12], 0x48));
        sheen.addColorStop(1, (0, visual_color_ts_1.translucent)(p[12], 0x00));
        c.globalAlpha = .68;
        c.fillStyle = sheen;
        c.beginPath();
        c.ellipse(-.35, -.61, .39, .115, -.54, 0, tau);
        c.fill();
        c.strokeStyle = p[0];
        c.beginPath();
        c.arc(0, 0, .945, .52, 1.26);
        stroke(.28, .009);
        glow(0, 0, .61 + .14 * bass, p[5], .47);
        glow(0, 0, .32 + .08 * bass, p[4], .72 + .17 * pulse);
        var core = .135 + .035 * bass;
        var electrode = c.createRadialGradient(-.04, -.05, 0, 0, 0, core);
        electrode.addColorStop(0, p[3]);
        electrode.addColorStop(.55, p[14]);
        electrode.addColorStop(.88, p[4]);
        electrode.addColorStop(1, p[3]);
        c.globalCompositeOperation = 'source-over';
        c.globalAlpha = 1;
        c.fillStyle = electrode;
        c.beginPath();
        c.arc(0, 0, core, 0, tau);
        c.fill();
        c.globalCompositeOperation = 'lighter';
        c.strokeStyle = p[12];
        c.beginPath();
        c.arc(0, 0, .92, 3.68, 4.35);
        stroke(.14, .021);
        c.beginPath();
        c.arc(0, 0, .94, 3.83, 4.24);
        stroke(.44, .008);
    }
}
function drawMeter(c, eq, w, h, t, dt, levels, peaks, fft, meter, intro) {
    c.save();
    c.globalCompositeOperation = 'source-over';
    var left = -w / 2 + (eq ? 10 : 38), right = w / 2 - 14, width = right - left;
    var base = h / 2 - 24, height = max(1, h - 40);
    var xAt = function (hz) { return left + width * Math.log10(hz / 20) / 3; };
    var rainbow = c.createLinearGradient(left, 0, right, 0);
    prism.forEach(function (color, i) { return rainbow.addColorStop(i / 6, color); });
    var n = eq ? min(96, max(18, Math.floor(width / 13))) : max(1, min(1024, Math.ceil(width)));
    var hz = meter ? meter.context.sampleRate / meter.fftSize : 48000 / 2048;
    c.font = '11px monospace';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineWidth = 1;
    for (var _i = 0, _a = (w < 480 ? [20, 100, 1000, 20000] : [20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000]); _i < _a.length; _i++) {
        var f = _a[_i];
        var x = xAt(f);
        c.fillStyle = '#9daec6';
        c.fillText(f >= 1000 ? f / 1000 + 'k' : String(f), x, base + 16);
        if (!eq) {
            c.fillStyle = (0, visual_color_ts_1.translucent)('#adcbff', 0x22);
            c.fillRect(x, base - height, 1, height);
        }
    }
    if (!eq) {
        c.textAlign = 'right';
        for (var d = 0; d <= 96; d += height < 180 ? 24 : 12) {
            var y = base - height * (1 - d / 96);
            c.fillStyle = '#a5b4ce';
            c.fillText(d === 0 ? '0 dB' : '-' + d, left - 6, y);
            c.fillStyle = (0, visual_color_ts_1.translucent)('#adcbff', 0x22);
            c.fillRect(left, y, width, 1);
        }
        c.textAlign = 'left';
        c.fillStyle = '#a5b4ce';
        c.fillText('Hz', left - 24, base + 16);
    }
    var step = width / n;
    for (var i = 0; i < n; i++) {
        var u = (i + .5) / n;
        var target = 0;
        {
            var lo = 20 * Math.pow(1000, (i / n)) / hz, hi = 20 * Math.pow(1000, ((i + 1) / n)) / hz;
            var center = (lo + hi) / 2, k = Math.floor(center);
            var db = function (bin) { var _a; return max(-96, (_a = fft[bin]) !== null && _a !== void 0 ? _a : -96); };
            var value = db(k) + (db(k + 1) - db(k)) * (center - k);
            for (var j = Math.ceil(lo); j < hi && j < fft.length; j++)
                value = max(value, db(j));
            target = min(1, max(0, 1 + value / 96));
        }
        levels[i] += (target - levels[i]) * (1 - exp(-dt * (target > levels[i] ? 38 : 7)));
        peaks[i] = max(levels[i], peaks[i] - dt * .17);
    }
    var yAt = function (v) { return base - height * v * (1 - intro); };
    if (eq) {
        var rows = min(64, max(10, Math.floor(height / 8))), pitch = height / rows;
        c.fillStyle = rainbow;
        for (var i = 0; i < n; i++) {
            var x = left + i * step, bar = step * .76;
            var count = Math.floor(levels[i] * rows * (1 - intro));
            c.globalAlpha = .13;
            c.fillRect(x, yAt(levels[i]), bar, base - yAt(levels[i]));
            for (var j = 0; j < count; j++) {
                c.globalAlpha = .54 + .46 * j / count;
                c.fillRect(x, base - (j + 1) * pitch, bar, pitch * .76);
            }
            c.globalAlpha = 1;
            if (peaks[i] > .01)
                c.fillRect(x, yAt(peaks[i]) - 3, bar, 2);
        }
    }
    else {
        var trace = function (data) {
            c.beginPath();
            for (var i = 0; i < n; i++)
                c.lineTo(left + (i + .5) * step, yAt(data[i]));
        };
        c.lineJoin = 'round';
        trace(peaks);
        c.strokeStyle = (0, visual_color_ts_1.translucent)('#cbeaff', 0x88);
        c.lineWidth = 1;
        c.stroke();
        trace(levels);
        c.strokeStyle = rainbow;
        c.lineWidth = 2;
        c.stroke();
        c.globalAlpha = .15;
        c.lineWidth = 7;
        c.stroke();
        c.lineTo(right, base);
        c.lineTo(left, base);
        c.closePath();
        c.globalAlpha = .37;
        c.fillStyle = rainbow;
        c.fill();
        var shade = c.createLinearGradient(0, base - height, 0, base);
        shade.addColorStop(0, (0, visual_color_ts_1.translucent)('#04050b', 0x00));
        shade.addColorStop(1, (0, visual_color_ts_1.translucent)('#04050b', 0xde));
        c.globalAlpha = 1;
        c.fillStyle = shade;
        c.fill();
    }
    c.restore();
}

})(modules['./visual.ts']={});
window.BaronRhythm=modules['./rhythm.ts'].createRhythm;window.BaronVisuals=modules['./visual.ts'];})();
