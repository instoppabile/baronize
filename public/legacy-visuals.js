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
    var started = false;
    var time = 0, beat = 0, nextPhrase = 0;
    var tempo = 128, targetTempo = 128, energy = .85, targetEnergy = .85;
    var tone = .45, targetTone = .45;
    var kick = 0, snare = 0, hat = 0, step = -1;
    var phases = Array.from({ length: 8 }, function () { return random() * Math.PI * 2; });
    return function (dt, bins, fft, sync, drums) {
        var _a;
        if (sync && !sync.running) {
            energy = started ? energy * Math.exp(-dt * 5) : 0;
            kick *= Math.exp(-dt * 8);
            snare *= Math.exp(-dt * 15);
            hat *= Math.exp(-dt * 24);
            time += dt;
        }
        else if (sync) {
            time = sync.time;
            beat = ((sync.beat % 128) + 128) % 128;
            var phrase = (beat % 32) / 32;
            energy = .82 + .18 * phrase;
            tone = .5 + .4 * Math.sin(beat * Math.PI / 32);
            kick = Math.exp(-4.8 * (beat % 1));
            snare = Math.exp(-7 * ((beat + 1) % 2));
            var subdivision = phrase > .875 ? 4 : 2;
            hat = Math.exp(-5 * ((beat * subdivision) % 1)) * (Math.floor(beat * subdivision) % 2 ? 1 : .65);
        }
        else {
            time += dt;
            if (time >= nextPhrase) {
                targetTempo = 116 + random() * 32;
                targetEnergy = .77 + random() * .23;
                targetTone = random();
                nextPhrase = time + 4 + random() * 6;
            }
            var drift = 1 - Math.exp(-dt * .7);
            tempo += (targetTempo - tempo) * drift;
            energy += (targetEnergy - energy) * drift;
            tone += (targetTone - tone) * drift;
            beat += dt * tempo / 60;
            kick *= Math.exp(-dt * 8);
            snare *= Math.exp(-dt * 15);
            hat *= Math.exp(-dt * 24);
            var tick = Math.floor(beat * 4);
            if (tick !== step) {
                step = tick;
                if (tick % 4 === 0)
                    kick = .86 + random() * .14;
                if (tick % 8 === 4 || random() < .06)
                    snare = .45 + random() * .55;
                if (tick % 2 === 0 || random() < .22)
                    hat = .3 + random() * .7;
            }
        }
        started = true;
        if (drums) {
            drums.beat = (sync === null || sync === void 0 ? void 0 : sync.running) ? sync.beat : beat;
            drums.bpm = (_a = sync === null || sync === void 0 ? void 0 : sync.bpm) !== null && _a !== void 0 ? _a : tempo;
            drums.kick = kick * energy;
            drums.snare = snare * energy;
            drums.hat = hat * energy;
        }
        var breathe = .93 + .07 * Math.sin(time * .95 + phases[0]);
        var bass = Math.min(1, energy * (.23 + .77 * kick) * breathe);
        var mid = Math.min(1, energy * (.36 + .46 * snare + .18 * Math.sin(time * 3.2 + phases[1])));
        var high = Math.min(1, energy * (.19 + .76 * hat));
        for (var i = 0; i < bins.length; i++) {
            var hz = Math.max(20, i * 48000 / 2048);
            var octave = Math.log2(hz / 55);
            var low = Math.exp(-(Math.pow((octave - .5), 2)) * 1.6) * bass;
            var body = Math.exp(-(Math.pow((octave - 3 - tone), 2)) * .3) * mid;
            var air = Math.exp(-(Math.pow((octave - 7), 2)) * .7) * high;
            var harmonics = 0;
            for (var j = 0; j < 4; j++)
                harmonics += Math.pow((.5 + .5 * Math.sin(octave * (5 + j * 3) + time * (1.7 + j * .45) + phases[j + 2])), 6) / 4;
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
exports.createMusic = createMusic;
var edges = [20, 60, 150, 500, 2000, 4000, 8000, 16000];
var max = Math.max, min = Math.min, exp = Math.exp;
function createMusic(withColumns) {
    if (withColumns === void 0) { withColumns = true; }
    var bands = new Float32Array(7), previous = new Float32Array(7);
    var onset = new Float32Array(7), floor = new Float32Array(7);
    var columns = new Float32Array(45);
    var frame = { bands: bands, columns: columns, bpm: 120, beats: 0, kick: 0, snare: 0, hat: 0, speed: .42, attack: 0, energy: 0, level: 0, drive: 0, eruption: -10 };
    var lastSnare = -1, lastHat = -1;
    var time = 0, last = -10, peak = .45, flux = .03, lowFlux = .03, tempo = 120;
    var intervals = [];
    return function (bins, hz, dt, beat, bpm, drums) {
        if (dt <= 0)
            return frame;
        time += dt;
        function mean(lo, hi) {
            var start = max(1, Math.ceil(lo / hz)), end = min(bins.length, max(start + 1, Math.ceil(hi / hz)));
            var sum = 0;
            for (var j = start; j < end; j++)
                sum += bins[j];
            return sum / (255 * max(1, end - start));
        }
        var rise = 0, low = 0, total = 0;
        peak = max(.25, peak * exp(-dt * .32));
        for (var i = 0; i < 7; i++) {
            var v = mean(edges[i], edges[i + 1]), delta = max(0, v - previous[i]);
            previous[i] = v;
            onset[i] = max(0, delta - .009 - 1.6 * floor[i]);
            floor[i] += (delta - floor[i]) * (1 - exp(-dt * 3));
            peak = max(peak, v);
            rise += delta / 7;
            if (i < 2)
                low += delta * .5;
        }
        var gain = min(2, .92 / peak);
        for (var i = 0; i < 7; i++) {
            var target_1 = previous[i] * gain;
            bands[i] += (target_1 - bands[i]) * (1 - exp(-dt * (target_1 > bands[i] ? 36 : 7)));
            total += bands[i] / 7;
        }
        var lo = hz;
        for (var i = 0; withColumns && i < 45; i++) {
            var hi = max(Math.round(lo / hz) + 1, Math.round(Math.pow((16000 / hz), ((i + 1) / 45)))) * hz;
            var target_2 = mean(lo - hz * .001, hi - hz * .001) * gain;
            columns[i] += (target_2 - columns[i]) * (1 - exp(-dt * (target_2 > columns[i] ? 30 : 6)));
            lo = hi;
        }
        frame.level = total / gain;
        frame.energy += (total - frame.energy) * (1 - exp(-dt * (total < .001 ? 3 : 2)));
        frame.attack = max(frame.attack * exp(-dt * 13), min(1, max(0, rise - flux * 1.35) * 9));
        var body = onset[2] + .35 * onset[3];
        var crack = onset[4] + .35 * onset[5];
        var snap = min(body, crack) * gain;
        var shimmer = (.55 * onset[5] + .45 * onset[6] - .32 * onset[4]) * gain;
        frame.snare *= exp(-dt * 12);
        frame.hat *= exp(-dt * 23);
        if (snap > .025 && time - lastSnare > .095) {
            frame.snare = min(1, snap * 6);
            lastSnare = time;
        }
        if (shimmer > .019 && time - lastHat > .052) {
            frame.hat = min(1, shimmer * 6);
            lastHat = time;
        }
        frame.kick *= exp(-dt * 8);
        if (drums) {
            frame.kick = drums.kick;
            frame.snare = drums.snare;
            frame.hat = drums.hat;
            beat = drums.beat;
            bpm = drums.bpm;
        }
        else if (low > max(.035, lowFlux * 1.75) && time - last > .24) {
            var gap = time - last;
            if (gap > 1.5)
                intervals.length = 0;
            else {
                intervals.push(gap);
                if (intervals.length > 7)
                    intervals.shift();
                var sorted = intervals.slice().sort(function (a, b) { return a - b; });
                var period = sorted[Math.floor(sorted.length / 2)];
                while (period < .315)
                    period *= 2;
                while (period > .92)
                    period /= 2;
                if (sorted.length >= 2)
                    tempo = 60 / period;
            }
            last = time;
            frame.kick = min(1, low * gain * 5);
        }
        if (frame.kick > .68 && time - frame.eruption > 7)
            frame.eruption = time;
        lowFlux += (low - lowFlux) * (1 - exp(-dt * 3));
        flux += (rise - flux) * (1 - exp(-dt * 3));
        frame.bpm += ((bpm !== null && bpm !== void 0 ? bpm : tempo) - frame.bpm) * (1 - exp(-dt * 4));
        var target = beat !== null && beat !== void 0 ? beat : (time - last) * frame.bpm / 60;
        var error = target - (frame.beats + dt * frame.bpm / 60);
        var correction = beat === undefined && time - last > 1 ? 0 : error - Math.round(error);
        frame.beats += dt * (frame.bpm / 60 + max(-.38, min(.38, correction * 3)));
        var pace = max(.7, min(1.45, frame.bpm / 120));
        var speed = .42 + pace * (.53 * bands[1] + .58 * frame.energy + 1.12 * frame.kick + .37 * frame.snare + .055 * frame.hat);
        frame.speed += (min(2.55, speed) - frame.speed) * (1 - exp(-dt * (speed > frame.speed ? 35 : 10)));
        frame.drive += dt * (frame.kick + .32 * frame.snare + .05 * frame.hat + .4 * bands[3] + .28 * frame.energy);
        return frame;
    };
}

})(modules['./music.ts']={});
(function(exports){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.extraScenes = void 0;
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
var curtain;
var aurora = function (c, w, h, r, t, b, m, a, seconds) {
    if (seconds === void 0) { seconds = 0; }
    if (!curtain) {
        curtain = document.createElement('canvas');
        curtain.width = 480;
        curtain.height = 360;
    }
    var sky = curtain.getContext('2d');
    var width = curtain.width, height = curtain.height;
    sky.clearRect(0, 0, width, height);
    sky.globalCompositeOperation = 'lighter';
    var drift = 60 * sin(turn * seconds / 90);
    for (var k = 0; k < 3; k++) {
        var hue = [158, 191, 267][k] + drift;
        var reach = height * (.32 + .08 * m + .025 * cos(t * .27 + k));
        var g = sky.createLinearGradient(0, height * .065, 0, -reach);
        g.addColorStop(0, 'transparent');
        g.addColorStop(.08, 'hsla(' + hue + ',90%,55%,.12)');
        g.addColorStop(.16, 'hsla(' + hue + ',86%,71%,.93)');
        g.addColorStop(.28, 'hsla(' + (hue + 6) + ',90%,55%,.58)');
        g.addColorStop(.55, 'hsla(' + (hue + 18) + ',85%,48%,.21)');
        g.addColorStop(1, 'transparent');
        sky.fillStyle = g;
        for (var x = 0; x < width; x++) {
            var u = (x / width - .5) * 8 + k * 2 + t * .27;
            var fold = sin(u + .68 * sin(2 * u - t * .39)) + .24 * cos(3 * u + t * .55);
            var y = height * (.5 + r / (2 * h) * (.52 - k * .36 + (.39 + .12 * b) * fold));
            sky.globalAlpha = .6 + .17 * sin(4 * u + t * .34) + .06 * cos(12 * u - t * .52) + .12 * a;
            sky.setTransform(1, 0, 0, 1, 0, y);
            sky.fillRect(x, -reach, 1, reach + height * .065);
        }
    }
    sky.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = 'lighter';
    light(c, 0, 0, max(w, h) * .68, '#092344');
    c.imageSmoothingEnabled = true;
    c.drawImage(curtain, -w / 2, -h, w, h * 2);
};
var helix = function (c, w, h, r, t, b, m, a, seconds, still, music) {
    var _a;
    var beat = (_a = music === null || music === void 0 ? void 0 : music.beats) !== null && _a !== void 0 ? _a : seconds * 2;
    var roll = (w > h ? -.24 : -1.32) + turn * beat / 160;
    var tilt = turn * beat / 96;
    var spin = turn * beat / 32 + .055 * sin(turn * beat);
    var ct = cos(tilt), st = sin(tilt);
    var zoom = 1 + .05 * sin(turn * beat / 16) + .01 * cos(turn * beat);
    var radius = r * .42;
    var diagonal = hypot(w, h);
    var camera = diagonal * 2;
    var length = diagonal * .68;
    var step = max(r / 25, diagonal / 460);
    var count = Math.ceil(length / step);
    var drift = (seconds * 6) % 360;
    var colors = ['hsl(' + (186 + drift) + ',100%,60%)', 'hsl(' + (337 + drift) + ',100%,63%)'];
    c.rotate(roll);
    c.scale(zoom, zoom);
    c.globalCompositeOperation = 'lighter';
    light(c, 0, 0, r * 1.6, '#25103c');
    for (var i = -count; i <= count; i++) {
        var x = i * step, phase = x * 4.25 / max(r, step * 12) + spin;
        var y = radius * sin(phase), z = radius * cos(phase);
        var near = camera / (camera - x * st - z * ct);
        var far = camera / (camera - x * st + z * ct);
        var x1 = (x * ct - z * st) * near, y1 = y * near;
        var x2 = (x * ct + z * st) * far, y2 = -y * far;
        var opacity = (.24 + .76 * Math.sqrt(abs(ct))) * Math.min(1, (count - abs(i)) / 12);
        c.globalAlpha = (.17 + .32 * m) * opacity;
        c.strokeStyle = 'hsl(' + (254 + drift) + ',100%,79%)';
        c.lineWidth = max(1, r * .006 * near);
        c.beginPath();
        c.moveTo(x1, y1);
        c.lineTo(x2, y2);
        c.stroke();
        for (var j = 0; j < 2; j++) {
            var depth = .5 + .5 * (j === 0 ? 1 : -1) * cos(phase) * ct;
            var scale = j === 0 ? near : far;
            var px = j === 0 ? x1 : x2, py = j === 0 ? y1 : y2;
            var size = max(.7, r * (.009 + .021 * depth + .009 * a) * scale);
            c.globalAlpha = (.4 + .6 * depth) * .53 * opacity;
            light(c, px, py, size * 3, colors[j]);
            c.globalAlpha = (.4 + .6 * depth) * opacity;
            c.fillStyle = colors[j];
            dot(c, px, py, size);
        }
    }
};
var plasma;
function plasmaSprite(rgb) {
    var tile = document.createElement('canvas');
    tile.width = tile.height = 96;
    var ctx = tile.getContext('2d');
    var glow = ctx.createRadialGradient(48, 48, 0, 48, 48, 48);
    for (var _i = 0, _a = [[0, 1], [.22, .81], [.48, .35], [.75, .065], [1, 0]]; _i < _a.length; _i++) {
        var _b = _a[_i], stop = _b[0], alpha = _b[1];
        glow.addColorStop(stop, 'rgba(' + rgb + ',' + alpha + ')');
    }
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 96, 96);
    return tile;
}
var eruptionSeed = Math.random() * 10000;
function ejectRocks(c, r, vent, time, peak) {
    if (peak === void 0) { peak = -10; }
    var _loop_1 = function (n) {
        var triggered = n > Math.floor(time / 6);
        if (triggered && time - peak > 3)
            return "continue";
        var seed = eruptionSeed + (triggered ? peak : n) * 97;
        var random = function () {
            var value = sin(seed++ * 73.17) * 43758.5453;
            return value - Math.floor(value);
        };
        var age = triggered ? time - peak : time - 6 * n - 1 - 3.5 * random();
        if (age < 0 || age > 3)
            return "continue";
        var count = 2 + Math.floor(random() * 4);
        var direct = random() < .32;
        for (var i = 0; i < count; i++) {
            var incoming = direct && i === 0;
            var u = (age - i * .075) / (1.55 + random() * .95);
            var start = (random() - .5) * .54;
            var end = incoming ? (random() - .5) * .06 : (random() - .5) * 3.6;
            var depth = incoming ? .99 : random() * 2.2 - 1.42;
            var height = incoming ? .36 : .52 + random() * .86;
            var radius = .024 + random() * .036;
            var spin = (random() - .5) * 15;
            if (u <= 0 || u >= 1)
                continue;
            var scale = 1 / (1 - depth * u);
            var x = r * (start + (end - start) * u) * scale;
            var rise = incoming ? vent + .22 * r * (1 - u) : 4 * r * height;
            var y = -rise * u * (1 - u) * scale;
            var size = r * radius * scale;
            c.save();
            c.globalAlpha = Math.min(1, u * 16, (1 - u) * (incoming ? 120 : 6));
            c.translate(x, y);
            c.rotate(spin * u + i);
            light(c, 0, 0, size * 3.6, '#ff4400');
            c.beginPath();
            for (var k = 0; k < 9; k++) {
                var angle = k * turn / 9, d = size * (1 + .21 * sin(k * 57 + spin));
                c.lineTo(d * cos(angle), .78 * d * sin(angle));
            }
            c.closePath();
            var core = c.createRadialGradient(-size * .24, 0, 0, 0, 0, size);
            core.addColorStop(0, '#fff7bc');
            core.addColorStop(.45, '#ffaf18');
            core.addColorStop(.78, '#ee3905');
            core.addColorStop(1, '#65130a');
            c.fillStyle = core;
            c.fill();
            c.restore();
        }
    };
    for (var n = Math.floor(time / 6) + 1; n >= 0 && n >= Math.floor(time / 6) - 1; n--) {
        _loop_1(n);
    }
}
var caldera = function (c, w, h, r, t, b, m, a, seconds, _still, music) {
    if (seconds === void 0) { seconds = t; }
    if (!plasma)
        plasma = ['255,139,22', '255,83,6', '248,45,3'].map(plasmaSprite);
    var vent = h / 2 - (h / 2 - .48 * r) / 3;
    var span = max(w * .55, 1.8 * r);
    c.translate(0, vent);
    c.globalCompositeOperation = 'lighter';
    light(c, 0, 0, r * (1.3 + .23 * b), '#731805');
    for (var i = 0; i < 22; i++) {
        var u = (i / 22 + t * .056) % 1;
        c.globalAlpha = .23 * sin(PI * u);
        light(c, r * (.42 * u * u + .25 * u * sin(37 * i + t * .28)), -r * u * 1.72, r * (.19 + .44 * u), u < .42 ? '#ac4117' : '#665258');
    }
    for (var i = 0; i < 196; i++) {
        var u = (i * .618034 + t * (.112 + .032 * sin(i * 17))) % 1;
        var curl = sin(9 * u - t * 1.25);
        var drift = .19 * u * u + .105 * u * curl;
        var spread = .085 + u * (.24 + .06 * cos(13 * u - t * 1.6));
        var x = r * (drift + spread * (sin(i * 71 + t * .47) + .4 * cos(i * 23 - 8 * u)));
        var y = -r * (.06 + 1.39 * u);
        var fade = sin(PI * u) * (1 - u);
        if (i % 7 === 0) {
            c.globalAlpha = fade * (.31 + .12 * b);
            light(c, x, y, r * (.105 + .25 * u), '#ed450d');
        }
        c.globalAlpha = fade * (.95 + .38 * sin(i * 31 + t * 3.2) + .24 * a);
        c.fillStyle = i % 4 === 0 ? '#ffe6a1' : i % 3 === 0 ? '#ff641c' : '#ffb548';
        dot(c, x, y, max(.48, r * (.0034 + .0019 * cos(i * 13)) * (1 - .5 * u)));
    }
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
    c.save();
    c.scale(1, .21);
    light(c, 0, 0, .97 * r, '#ff6308');
    c.fillStyle = '#ffae26';
    dot(c, 0, 0, .45 * r);
    c.restore();
    c.lineCap = 'round';
    c.globalCompositeOperation = 'lighter';
    for (var j = 0; j < 39; j++) {
        var root = .39 * sin(j * 17);
        var pulse = .5 + .5 * sin(t * 3.1 + j * .73 + sin(t * 1.7 + j));
        var height = (.22 + .48 * pulse + .26 * b) * (1 - .98 * abs(root));
        for (var k = 0; k < 15; k++) {
            var u = k / 15;
            var x = root * (1 + .44 * u) + u * (.038 * sin(j + t * 2) + .019 * sin(11 * u - t * 5 + j));
            var y = -u * height;
            var size = r * (.053 - .046 * u) * (.9 + .16 * sin(j + 9 * u - t * 7));
            var rx = size * (1.85 + .22 * sin(j + u * 7)), ry = size * (2.5 + .45 * cos(j - t * 2 + u * 5));
            c.globalAlpha = (1 - u) * .49;
            c.drawImage(plasma[k < 4 ? 0 : k < 9 ? 1 : 2], x * r - rx, y * r - ry, 2 * rx, 2 * ry);
        }
    }
    for (var i = 1; i <= 520; i++) {
        var speed = .27 + .087 * sin(i);
        var p = (t * speed + i * .618034) % 1;
        var q = max(0, p - (.01 + .016 * a) * (1 + .5 * cos(i)));
        var height = (.16 + .51 * (.27 / speed) * (.27 / speed)) * (.92 + .19 * b);
        var origin = .391 * sin(i * 71);
        var vx = sin(i * 37) * (.72 + .42 * m) + origin;
        var wind = .19 * sin(t - p / speed);
        var x0 = r * (origin + vx * q + wind * q * q);
        var y0 = -r * q * (4 * height * (1 - q) - .58 * q);
        var x1 = r * (origin + vx * p + wind * p * p);
        var y1 = -r * p * (4 * height * (1 - p) - .58 * p);
        var size = max(.7, r * (.007 + .005 * cos(i * 13)));
        c.globalAlpha = (1 - p * p) * .95;
        if (i % 7 === 0) {
            light(c, x1, y1, size * 5, '#ce3505');
            c.fillStyle = p < .48 ? '#ffcf55' : '#f44909';
            dot(c, x1, y1, size * .83);
        }
        c.lineWidth = size;
        c.strokeStyle = p < .19 ? '#ffe89a' : p < .48 ? '#ff8b21' : p < .69 ? '#ff4710' : '#b42409';
        c.beginPath();
        c.moveTo(x0, y0);
        c.lineTo(x1, y1);
        c.stroke();
    }
    c.globalAlpha = .77 + .2 * b;
    light(c, 0, 0, r * (.29 + .1 * m), '#ff7210');
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
    ejectRocks(c, r, vent, seconds, music.eruption);
    c.beginPath();
    c.moveTo(-span, h);
    c.lineTo(-span, .46 * r + .34 * (span - r));
    for (var i = -140; i <= 140; i++) {
        var x = i / 140;
        var d = max(0, abs(x) - .45);
        var rim = .052 * cos(x * 3.49) + .006 * sin(x * 131) + .004 * cos(x * 239);
        var flank = d * (.69 - .16 * d) + .017 * sin(28 * d + x) + .009 * cos(97 * x);
        c.lineTo(x * r, r * (d > 0 ? flank : rim));
    }
    c.lineTo(span, .46 * r + .34 * (span - r));
    c.lineTo(span, h);
    c.closePath();
    var rock = c.createLinearGradient(0, -.015 * r, 0, .21 * r);
    rock.addColorStop(0, '#963615');
    rock.addColorStop(.1, '#451811');
    rock.addColorStop(.38, '#1b1013');
    rock.addColorStop(1, '#07070e');
    c.fillStyle = rock;
    c.fill();
    c.clip();
    for (var j = -16; j <= 16; j++) {
        var x = j / 16;
        c.fillStyle = j % 2 ? 'rgba(0,0,6,.47)' : 'rgba(255,87,20,.055)';
        c.beginPath();
        c.moveTo(.45 * x * r, 0);
        c.lineTo(r * (x * .5 + .045 * sin(j)), r * .27);
        c.lineTo(r * x * 1.6, r * .81);
        c.lineTo(r * (x - .13) * .49, r * .28);
        c.closePath();
        c.fill();
    }
    c.globalCompositeOperation = 'lighter';
    c.lineJoin = 'round';
    for (var j = 0; j < 9; j++) {
        var offset = -.4 + j * .1 + .018 * sin(j * 29);
        var length = .19 + .12 * cos(j * 5) + .07 * b;
        var width = .014 + .023 * (.5 + .5 * cos(j * 13));
        for (var k = 0; k < 34; k++) {
            var y = k * length / 34;
            var x = offset * (1 + 2.6 * y) + .011 * sin(y * 64 + j) + .005 * sin(y * 153 + 3 * j);
            var heat = .5 + .5 * cos(42 * Math.sqrt(y + .01) - t * (4 + .6 * sin(j)) + j);
            var radius = r * width * (1 - .63 * k / 34) * (.76 + .24 * heat + .12 * sin(117 * y + j));
            c.globalAlpha = 1 - k / 34;
            c.fillStyle = '#771303';
            dot(c, x * r, y * r, radius);
            c.fillStyle = heat > .68 ? '#ff9b19' : '#ed3606';
            dot(c, x * r, y * r, radius * (.28 + .32 * heat));
        }
    }
};
var glassPalettes = [
    ['151c51', '254ca7', '288db5', '75dfdf', 'b44376', 'f6c577'],
    ['291645', '633787', 'ac4275', 'f38f86', '4269af', 'ffdb9a'],
    ['0b2942', '125b70', '19988d', '83dfbd', '5151a5', 'f6bd70'],
    ['231844', '403489', '8066cd', 'd7bafa', '247e9b', 'ffd58a']
].map(function (row) { return row.map(function (hex) { return parseInt(hex, 16); }); });
var roseSeed = Math.random() * turn;
var cathedral = function (c, w, h, r, t, b, m, a, seconds, _still, music) {
    if (seconds === void 0) { seconds = 0; }
    var cycle = seconds / 26, index = Math.floor(cycle) % glassPalettes.length;
    var blend = .5 - .5 * cos(turn * .5 * (cycle % 1));
    var glass = glassPalettes[index].map(function (from, i) {
        var to = glassPalettes[(index + 1) % glassPalettes.length][i];
        var rgb = [16, 8, 0].map(function (k) { return Math.round(((from >> k) & 255) * (1 - blend) + ((to >> k) & 255) * blend); });
        return 'rgb(' + rgb.join(',') + ')';
    });
    var phase = seconds * .32 + t * .045 + roseSeed, step = turn / 12;
    var lead = '#090b1c', gold = '#e2b778';
    c.scale(r, r);
    c.lineJoin = 'round';
    light(c, 0, 0, 1.42, glass[1]);
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (var i = 0; i < 320; i++) {
        var seed = i * 2.39996323 + roseSeed, depth = i * .754877666 % 1;
        var angle = seed + seconds * (.012 + .023 * depth) + .032 * sin(seed * 7 + seconds * .35);
        var distance = .992 + .88 * depth * depth + .023 * sin(i * 17 + seconds * .52);
        var x = distance * cos(angle), y = distance * sin(angle);
        var shimmer = .5 + .5 * sin(i * 13 + seconds * (.7 + depth) + t * .16);
        var size = max(.65 / r, .0014 + .0038 * Math.pow((i * .414214 % 1), 3));
        var color = glass[1 + i % 5];
        c.globalAlpha = (.36 + .5 * shimmer + .12 * a) * (1 - .68 * depth);
        c.fillStyle = color;
        dot(c, x, y, size);
        if (i % 7 === 0) {
            c.globalAlpha *= .38;
            light(c, x, y, size * 5, color);
        }
    }
    c.restore();
    c.fillStyle = lead;
    dot(c, 0, 0, .965);
    function ring(x, radius, width, color) {
        c.strokeStyle = color;
        c.lineWidth = width;
        c.beginPath();
        c.arc(x, 0, radius, 0, turn);
        c.stroke();
    }
    function lancet(inner, outer, width) {
        var d = outer - inner;
        c.beginPath();
        c.moveTo(inner, 0);
        c.bezierCurveTo(inner + d * .42, -width, outer - d * .28, -width * 1.65, outer, 0);
        c.bezierCurveTo(outer - d * .28, width * 1.65, inner + d * .42, width, inner, 0);
        c.closePath();
    }
    var nodes = [];
    for (var i = 0; i < 9; i++) {
        var x = .08 + i * .108 + .05 * sin(phase + i * 1.21);
        nodes.push([x, .082 + .036 * music.bands[3] + .062 * cos(phase * 1.32 + i * 1.68), .22 + .045 * sin(i - phase)]);
    }
    var spin = seconds * .085 + t * .028;
    function gem(x, rx, ry, round) {
        var dx = rx * round, dy = ry * round;
        c.beginPath();
        c.moveTo(x + rx, 0);
        c.bezierCurveTo(x + rx, dy, x + dx, ry, x, ry);
        c.bezierCurveTo(x - dx, ry, x - rx, dy, x - rx, 0);
        c.bezierCurveTo(x - rx, -dy, x - dx, -ry, x, -ry);
        c.bezierCurveTo(x + dx, -ry, x + rx, -dy, x + rx, 0);
        c.closePath();
        c.fill();
    }
    function scallop(radius, lobes, depth) {
        c.beginPath();
        for (var i = 0; i < lobes * 12; i++) {
            var angle = turn * i / (lobes * 12), d = radius + depth * cos(lobes * angle);
            c.lineTo(d * cos(angle), d * sin(angle));
        }
        c.closePath();
    }
    c.save();
    c.rotate(-spin);
    for (var j = 0; j < 12; j++) {
        c.rotate(step);
        lancet(.147, .872, .147);
        c.fillStyle = glass[0];
        c.fill();
        c.save();
        c.clip();
        for (var side = 0; side < 2; side++) {
            c.scale(1, -1);
            c.strokeStyle = lead;
            c.lineWidth = .006;
            for (var i = 0; i < 8; i++) {
                var _a = nodes[i], x = _a[0], y = _a[1], z = _a[2], _b = nodes[i + 1], u = _b[0], v = _b[1], q = _b[2];
                var shade = (i + 1) % 4;
                c.fillStyle = glass[shade];
                c.beginPath();
                c.moveTo(x, 0);
                c.lineTo(u, 0);
                c.lineTo(u, v);
                c.closePath();
                c.fill();
                c.stroke();
                c.fillStyle = glass[(i + 3) % 5];
                c.beginPath();
                c.moveTo(x, 0);
                c.lineTo(u, v);
                c.lineTo(x, y);
                c.closePath();
                c.fill();
                c.stroke();
                c.fillStyle = glass[i % 2 ? 1 : 4];
                c.beginPath();
                c.moveTo(x, y);
                c.lineTo(u, v);
                c.lineTo(u, q);
                c.lineTo(x, z);
                c.closePath();
                c.fill();
                c.stroke();
            }
        }
        var focus = .49 + .18 * sin(phase * .89);
        light(c, focus, 0, .21 + .04 * m, 'rgba(255,244,218,.36)');
        c.restore();
        lancet(.147, .872, .147);
        c.strokeStyle = gold;
        c.lineWidth = .005;
        c.stroke();
        lancet(.24, .795, .069 + .027 * cos(phase));
        c.strokeStyle = lead;
        c.lineWidth = .012;
        c.stroke();
        c.strokeStyle = glass[5];
        c.lineWidth = .003;
        c.stroke();
        c.fillStyle = glass[5];
        dot(c, focus, 0, .021 + .007 * a);
        ring(focus, .029 + .007 * a, .008, lead);
        c.save();
        c.rotate(step / 2);
        c.translate(.745, 0);
        c.rotate((j % 2 ? -1 : 1) * spin * 3.4);
        var flower = .34 + .18 * music.bands[4] + .14 * music.snare + .34 * sin(phase * 2.7 + j * PI);
        scallop(.102, 4, .013 * flower);
        c.fillStyle = glass[0];
        c.fill();
        c.strokeStyle = gold;
        c.lineWidth = .005;
        c.stroke();
        for (var k = 0; k < 4; k++) {
            c.rotate(PI / 2);
            c.fillStyle = glass[k % 2 ? 2 : 4];
            gem(.057 + .006 * flower, .033 + .012 * flower, .034 - .012 * flower, .55 - .46 * flower);
            c.strokeStyle = glass[3];
            c.lineWidth = .004;
            c.stroke();
        }
        c.fillStyle = glass[5];
        gem(0, .022, .022, .08 + .47 * flower);
        c.restore();
    }
    c.restore();
    c.save();
    c.rotate(spin * .58);
    var ripple = .005 + .004 * music.bands[6] + .005 * music.hat + .005 * sin(phase * 1.9);
    for (var _i = 0, _c = [.876, .893, .951, .962]; _i < _c.length; _i++) {
        var d = _c[_i];
        scallop(d, 12, ripple);
        c.strokeStyle = gold;
        c.lineWidth = .005;
        c.stroke();
    }
    for (var i = 0; i < 72; i++) {
        c.rotate(turn / 72);
        c.fillStyle = glass[i % 3 === 0 ? 5 : i % 2 ? 2 : 4];
        var wave = .5 + .5 * cos(phase * 2.4 - i * step * 2);
        gem(.922 + ripple * cos((i + 1) * step * 2), .016 + .007 * wave, .035 - .014 * wave, .55 * wave);
    }
    c.restore();
    c.fillStyle = lead;
    dot(c, 0, 0, .247);
    ring(0, .244, .006, gold);
    ring(0, .228, .004, glass[3]);
    c.save();
    c.rotate(spin * 1.65);
    for (var i = 0; i < 12; i++) {
        var open = .35 + .3 * music.bands[0] + .35 * sin(phase * 2.2 + i * PI);
        c.rotate(step);
        lancet(.041, .171 + .051 * open, .022 + .016 * open);
        c.fillStyle = glass[i % 2 ? 4 : 2];
        c.fill();
        c.strokeStyle = glass[5];
        c.lineWidth = .004;
        c.stroke();
        c.fillStyle = glass[3];
        gem(.117 + .045 * open, .01 + .009 * open, .01, .55 * open);
    }
    light(c, 0, 0, .135 + .046 * b, glass[5]);
    var pulse = .5 + .5 * cos(phase * 3.1);
    scallop(.061, 6, .012 * pulse);
    c.fillStyle = lead;
    c.fill();
    c.strokeStyle = gold;
    c.lineWidth = .004;
    c.stroke();
    scallop(.038 + .009 * b, 6, .01 * pulse);
    c.fillStyle = '#fff3ce';
    c.fill();
    c.restore();
};
var rainSeed = Math.random() * 1000;
var rainFields = new WeakMap();
var drops = function (c, w, h, r, t, b, m, a, seconds, still, music) {
    c.globalCompositeOperation = 'lighter';
    var hue = (156 + seconds * 3) % 360;
    var shimmer = 9 + 7 * sin(seconds * .21);
    var glow = 'hsl(' + hue + ',90%,18%)';
    var tint = 'hsla(' + hue + ',95%,62%,';
    var crestColor = 'hsl(' + hue + ',95%,79%)';
    var pearlColor = 'hsl(' + hue + ',100%,86%)';
    light(c, 0, 0, max(w, h) * .69, 'hsl(' + hue + ',68%,9%)');
    var step = Math.floor(music.beats * 2);
    var rain = rainFields.get(c);
    if (!rain || seconds < rain.last) {
        rain = { last: seconds, step: step, intensity: 0, credit: 0, id: 0, impacts: [{ born: seconds - .08, id: 0 }] };
        rainFields.set(c, rain);
    }
    var dt = still ? 0 : Math.min(.15, seconds - rain.last);
    rain.last = seconds;
    var presence = Math.pow(b * m * a, 1 / 3);
    var strength = Math.min(1, 1.6 * music.level + .7 * music.energy + .65 * presence);
    rain.intensity += (strength - rain.intensity) * (1 - Math.exp(-dt * (strength > rain.intensity ? 1.5 : .65)));
    var u = Math.min(1, seconds / 24);
    var density = .25 + u * u * (3 - 2 * u) * (.16 + 1.59 * rain.intensity);
    if (dt && step !== rain.step) {
        rain.step = step;
        rain.credit += step % 2 === 0 ? Math.min(1, density) : max(0, density - 1);
        if (rain.credit >= 1) {
            rain.credit -= 1;
            rain.impacts.push({ born: seconds - dt * .5, id: ++rain.id });
        }
    }
    while (rain.impacts.length && seconds - rain.impacts[0].born >= 9.4)
        rain.impacts.shift();
    var unit = max(r, Math.min(w, h) * .31);
    var _loop_2 = function (born, id) {
        var seed = rainSeed + id * 71.37;
        var random = function (slot) {
            var value = sin(seed + slot * 137.53) * 43758.5453;
            return value - Math.floor(value);
        };
        var age = seconds - born;
        var life = 6.8 + 2.6 * random(1);
        if (age <= 0 || age >= life)
            return "continue";
        var p = age / life;
        var x = (random(2) - .5) * w * .93;
        var y = (random(3) - .5) * h * .82;
        var size = .68 + .54 * random(4);
        var radius = unit * size * (.018 + .94 * p);
        var fade = (1 - p) * (1 - p) * Math.min(1, age * 4);
        c.save();
        c.translate(x, y);
        c.scale(1, .54 + .15 * (y / h + .5));
        c.globalAlpha = fade * (.84 + .08 * b);
        light(c, 0, 0, unit * size * (.19 + .45 * p), glow);
        for (var j = 0; j < 3; j++) {
            var crest = radius - unit * size * j * .081;
            if (crest <= 0)
                continue;
            var blur = unit * size * (.026 + .048 * p);
            var outer = crest + blur;
            var wave = c.createRadialGradient(0, 0, max(0, crest - blur), 0, 0, outer);
            var center = crest < blur ? crest / outer : .5;
            wave.addColorStop(0, tint + '0)');
            wave.addColorStop(center * .72, 'hsla(' + (hue - shimmer) + ',95%,62%,.21)');
            wave.addColorStop(center, crestColor);
            wave.addColorStop(center + .065, 'hsla(' + (hue + shimmer) + ',95%,68%,.48)');
            wave.addColorStop(center + .24, tint + '.13)');
            wave.addColorStop(1, tint + '0)');
            c.globalAlpha = fade * (.91 + .06 * m) * (1 - j * .28) * Math.min(1, crest / blur);
            c.fillStyle = wave;
            c.fillRect(-outer, -outer, 2 * outer, 2 * outer);
        }
        if (age < 1.6) {
            c.globalAlpha = fade * (1 - age / 1.6) * (.9 + .08 * a);
            light(c, 0, 0, unit * .087 * size, pearlColor);
        }
        c.restore();
    };
    for (var _i = 0, _a = rain.impacts; _i < _a.length; _i++) {
        var _b = _a[_i], born = _b.born, id = _b.id;
        _loop_2(born, id);
    }
};
var mosaic = function (c, w, h, r, t, b, m, a, seconds) {
    if (seconds === void 0) { seconds = 0; }
    var baseHue = 14 + 3 * (seconds % 120);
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
var flocks = new WeakMap();
var murmuration = function (c, w, h, r, _t, b, m, a, seconds, still, music) {
    var flock = flocks.get(c);
    if (!flock || seconds < flock.last) {
        flock = { last: seconds, time: 0, tempo: 120, bass: 0, mid: 0, high: 0 };
        flocks.set(c, flock);
    }
    var dt = still ? 0 : Math.min(.15, seconds - flock.last);
    flock.last = seconds;
    flock.tempo += (music.bpm - flock.tempo) * (1 - Math.exp(-dt * .65));
    flock.bass += (b - flock.bass) * (1 - Math.exp(-dt * 1.35));
    var blend = 1 - Math.exp(-dt * 2.2);
    flock.mid += (m - flock.mid) * blend;
    flock.high += (a - flock.high) * blend;
    flock.time += dt * (.34 + .42 * flock.tempo / 120);
    var t = flock.time;
    var shift = 360 * (seconds % 300) / 300;
    var cool = 'hsl(' + (204.2 + shift) + ',100%,76.67%)';
    var warm = 'hsl(' + (40.77 + shift) + ',100%,84.71%)';
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = 'hsl(' + (231.43 + shift) + ',46.67%,2.94%)';
    c.fillRect(-w, -h, 2 * w, 2 * h);
    c.globalCompositeOperation = 'lighter';
    light(c, 0, 0, max(w, h) * .6, 'hsl(' + (218.18 + shift) + ',63.22%,17.06%)');
    for (var i = 0; i < 640; i++) {
        var u = i / 640, phase = u * 5 + t * .56;
        var spread = (.16 + .095 * flock.bass + .105 * cos(phase * 3)) * r;
        var x = w * (u - .5) * .84 + spread * sin(i * 37 + t * .8);
        var y = r * (.38 * sin(phase * 1.6) + .15 * cos(phase * 3 + t * .32)) + spread * cos(i * 13 + t);
        var wing = max(1, r * (.012 + .009 * sin(i) + .008 * flock.high));
        var flap = wing * sin(t * 7 + i * .24);
        c.strokeStyle = i % 5 ? cool : warm;
        c.globalAlpha = .32 + .36 * flock.mid + .26 * abs(sin(i));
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
Object.defineProperty(exports, "__esModule", { value: true });
exports.kineticScenes = void 0;
exports.attachCheetah = attachCheetah;
var sin = Math.sin, cos = Math.cos, PI = Math.PI, min = Math.min, max = Math.max, sqrt = Math.sqrt;
var tau = 2 * PI;
var ink = function (h, l, a) {
    if (l === void 0) { l = 65; }
    if (a === void 0) { a = 1; }
    return 'hsla(' + h + ',93%,' + l + '%,' + a + ')';
};
function pearl(c, x, y, r) {
    c.beginPath();
    c.arc(x, y, r, 0, tau);
    c.fill();
}
function bloom(c, x, y, r, h, power) {
    if (power === void 0) { power = .3; }
    var g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, ink(h, 55, power));
    g.addColorStop(1, ink(h, 35, 0));
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
}
function dotTile() {
    var tile = document.createElement('canvas');
    tile.width = tile.height = 768;
    var g = tile.getContext('2d');
    g.fillStyle = '#04050b';
    g.fillRect(0, 0, tile.width, tile.height);
    var seed = 137;
    var rand = function () { return (seed = seed * 16807 % 2147483647) / 2147483647; };
    var hues = [174, 214, 267, 326];
    for (var i = 0; i < 6200; i++) {
        var x = 768 * rand(), y = 768 * rand(), radius = 1.6 + 4.4 * Math.pow(rand(), 1.5);
        g.fillStyle = ink(hues[Math.floor(rand() * hues.length)], 38 + rand() * 43, .46 + rand() * .48);
        for (var _i = 0, _a = x < 6 ? [0, 768] : x > 762 ? [0, -768] : [0]; _i < _a.length; _i++) {
            var dx = _a[_i];
            for (var _b = 0, _c = y < 6 ? [0, 768] : y > 762 ? [0, -768] : [0]; _b < _c.length; _b++) {
                var dy = _c[_b];
                pearl(g, x + dx, y + dy, radius);
            }
        }
    }
    return tile;
}
var stride = [
    [90, 191, 68, 181, 285, 180, 275, 166], [76, 190, 73, 183, 286, 174, 268, 168],
    [75, 190, 86, 181, 280, 174, 253, 167], [100, 187, 86, 188, 238, 174, 209, 166],
    [137, 184, 111, 190, 218, 162, 192, 168], [150, 191, 142, 181, 178, 180, 175, 161],
    [173, 191, 161, 182, 201, 180, 193, 162], [183, 186, 171, 179, 187, 177, 184, 156],
    [174, 181, 169, 170, 176, 178, 179, 154], [167, 180, 163, 168, 170, 177, 174, 151],
    [163, 179, 155, 168, 166, 178, 170, 152], [162, 178, 155, 166, 163, 177, 169, 150],
    [162, 180, 152, 169, 190, 170, 183, 153], [145, 181, 171, 174, 226, 157, 208, 156],
    [98, 180, 138, 174, 245, 153, 222, 155], [67, 178, 90, 175, 279, 162, 232, 156],
    [59, 171, 75, 167, 278, 169, 256, 178], [45, 164, 64, 160, 272, 177, 262, 177],
    [52, 182, 71, 175, 275, 191, 252, 198], [54, 178, 70, 173, 268, 191, 231, 198],
    [57, 175, 73, 180, 262, 191, 225, 198], [64, 190, 83, 179, 278, 182, 223, 198],
    [82, 198, 105, 196, 280, 181, 233, 196], [70, 194, 103, 198, 278, 188, 262, 184]
];
var bodyPoses = [
    [0, 0, 0, 0, 0, 0], [0, -1, 1, 1, 1, 1], [-1, -1, 2, 2, 2, 3], [-1, 0, 2, 4, 3, 5],
    [-2, 1, 1, 6, 3, 6], [-2, 1, 0, 8, 2, 5], [-3, 0, -1, 9, 1, 4], [-5, 1, -2, 10, 0, 1],
    [-8, 3, -3, 11, -2, -2], [-9, 4, -4, 12, -3, -5], [-10, 5, -4, 13, -4, -7], [-10, 5, -4, 13, -4, -8],
    [-9, 4, -3, 12, -3, -8], [-7, 3, -2, 9, -2, -6], [-5, 2, 0, 6, 0, -4], [-3, 1, 2, 2, 2, -1],
    [-1, 0, 4, -2, 4, 2], [0, -1, 5, -4, 5, 4], [1, -1, 5, -5, 5, 5], [2, 0, 4, -5, 4, 5],
    [3, 1, 3, -4, 3, 4], [3, 2, 2, -3, 2, 3], [2, 2, 1, -2, 1, 2], [1, 1, 0, -1, 0, 1]
];
var gallopPoses = stride.map(function (feet, i) { return feet.map(function (x, j) {
    var at = function (d) { return stride[(i + d + stride.length) % stride.length][j]; };
    return (at(-2) + 4 * at(-1) + 6 * x + 4 * at(1) + at(2)) / 16;
}).concat(bodyPoses[i]); });
var dots;
var galoppo = function (c, w, h, r, t, b, m, a, s, _still, music) {
    var tile = dots || (dots = dotTile());
    var scale = min(w / 310, r / 90);
    var clock = music ? music.beats * .5 : s * 1.04 + t * .065;
    var phase = clock * tau;
    var travel = s * 39 + t * 7 + .32 * a * sin(s * 32) + .45 * m * sin(s * 7);
    var grain = .08;
    c.scale(scale, scale);
    var pattern = c.createPattern(tile, 'repeat');
    function field(direction) {
        c.save();
        c.translate((direction * travel) % (tile.width * grain), direction > 0 ? tile.height * grain * .37 : 0);
        c.scale(grain, -direction * grain);
        c.fillStyle = pattern;
        var dx = w / (2 * scale * grain) + tile.width, dy = h / (scale * grain) + tile.height;
        c.fillRect(-dx, -dy, 2 * dx, 2 * dy);
        c.restore();
    }
    field(-1);
    var frame = (clock % 1) * stride.length, index = Math.floor(frame);
    var f = frame - index, n = stride.length, g = 1 - f;
    var pose = gallopPoses[index].map(function (p, i) {
        var prev = gallopPoses[(index + n - 1) % n][i];
        var q = gallopPoses[(index + 1) % n][i];
        var next = gallopPoses[(index + 2) % n][i];
        return (prev * Math.pow(g, 3) + p * (4 - 6 * f * f + 3 * Math.pow(f, 3)) + q * (4 - 6 * g * g + 3 * Math.pow(g, 3)) + next * Math.pow(f, 3)) / 6;
    });
    var _a = pose.slice(8), bob = _a[0], nod = _a[1], reach = _a[2], rump = _a[3], shoulder = _a[4], tail = _a[5];
    c.save();
    c.translate(-160, -121 + bob);
    c.beginPath();
    c.moveTo(117 + rump, 123);
    c.bezierCurveTo(109 + rump, 103, 130 + rump, 89, 158 + rump * .65, 96);
    c.bezierCurveTo(217 + shoulder, 112, 213 + reach, 62 + nod, 256 + reach, 55 + nod);
    c.save();
    c.translate(reach, nod);
    c.quadraticCurveTo(257, 49, 263, 44);
    c.quadraticCurveTo(265, 50, 263, 56);
    c.lineTo(266, 57);
    c.lineTo(272, 47);
    c.quadraticCurveTo(273, 55, 270, 61);
    c.quadraticCurveTo(277, 66, 277, 72);
    c.bezierCurveTo(279, 79, 284, 83, 289, 90);
    c.quadraticCurveTo(293, 95, 287, 99);
    c.lineTo(284, 98);
    c.quadraticCurveTo(281, 103, 277, 98);
    c.lineTo(275, 94);
    c.lineTo(267, 87);
    c.quadraticCurveTo(258, 88, 255, 80);
    c.restore();
    c.quadraticCurveTo(246 + reach, 83 + nod, 239 + shoulder, 111);
    c.bezierCurveTo(247 + shoulder, 141, 203 + shoulder, 146, 170, 133 + 2 * cos(phase));
    c.quadraticCurveTo(156, 127, 146 + rump, 137);
    c.quadraticCurveTo(121 + rump, 155, 117 + rump, 123);
    c.closePath();
    for (var i = 0; i < 7; i++) {
        var wave = sin(phase - i * .55), y = 46 + i * 6 + 5 * wave;
        var root = 256 + reach - i * 6, crest = 57 + nod + i * 4.4;
        c.moveTo(root, crest);
        c.lineTo(root - 5, crest + 6);
        c.bezierCurveTo(225 - i * 4, 40 + i * 7 + nod, 210 - i * 4, y + 23, 182 - i * 3, y);
        c.bezierCurveTo(208 - i * 4, y + 13, 223 - i * 4, 34 + i * 7 + nod, root, crest);
        c.closePath();
        var end = 116 - tail + i * 6 + 9 * cos(phase - i * .45);
        c.moveTo(129 + rump, 103);
        c.lineTo(124 + rump, 111);
        c.bezierCurveTo(91, 91 + i * 6 + wave * 5, 85, end - 6, 29 + i * 4, end);
        c.bezierCurveTo(80, end - 14, 89, 84 + i * 6 + wave * 5, 129, 103);
        c.closePath();
    }
    function segment(x, y, u, v, from, to) {
        var angle = Math.atan2(v - y, u - x), dx = sin(angle), dy = -cos(angle);
        c.moveTo(x + dx * from, y + dy * from);
        c.lineTo(u + dx * to, v + dy * to);
        c.lineTo(u - dx * to, v - dy * to);
        c.lineTo(x - dx * from, y - dy * from);
        c.closePath();
    }
    for (var i = 0; i < 4; i++) {
        var hind = i < 2, offset = i % 2 ? 4 : -4;
        var x = (hind ? 137 + rump : 219 + shoulder) + offset, y = 118;
        var u = x + (pose[i * 2] - x) * (1 + .055 * b), v = pose[i * 2 + 1] - bob;
        var slack = Math.pow(80, 2) - Math.pow((u - x), 2) - Math.pow((v - y), 2);
        var bend = .41 * sqrt((slack + sqrt(slack * slack + Math.pow(1050, 2))) * .5);
        var k = (x + u) / 2 + (hind ? -bend : bend), l = (y + v) / 2 + 4;
        var angle = Math.atan2(v - l, u - k);
        var ankleX = u - 8 * cos(angle), ankleY = v - 8 * sin(angle);
        var jointX = x + (k - x) * .47 + (hind ? 7 : -5), jointY = y + (l - y) * .57;
        segment(x, y, jointX, jointY, 11, 7);
        segment(jointX, jointY, k, l, 7, 3.8);
        segment(k, l, ankleX, ankleY, 3, 1.9);
        segment(ankleX, ankleY, u, v, 2.4, 1.8);
        segment(u, v, u + 5 * cos(angle), v + 5 * sin(angle), 2.2, 3.6);
        for (var _i = 0, _b = [[jointX, jointY, 7], [k, l, 3.8], [ankleX, ankleY, 3]]; _i < _b.length; _i++) {
            var _c = _b[_i], px = _c[0], py = _c[1], radius = _c[2];
            c.moveTo(px + radius, py);
            c.arc(px, py, radius, 0, tau);
            c.closePath();
        }
    }
    c.restore();
    c.clip();
    field(1);
};
var roulette = function (c, w, h, r, t, b, m, a, s, still, music) {
    var _a, _b;
    var R = r * (.83 + .065 * m), p = s + t * .5 + .95 * ((_a = music === null || music === void 0 ? void 0 : music.drive) !== null && _a !== void 0 ? _a : 0);
    var hue = 192 + (s * 6) % 360, beat = (_b = music === null || music === void 0 ? void 0 : music.beats) !== null && _b !== void 0 ? _b : s * 2;
    bloom(c, 0, 0, r, hue + 26);
    for (var i = 0; i < 24; i++) {
        var q = i * PI / 24, x = R * cos(q), y = R * sin(q);
        c.strokeStyle = ink(hue + i * 3, 65, still ? .5 : .13);
        c.lineWidth = max(.7, r * .003);
        c.beginPath();
        c.moveTo(-x, -y);
        c.lineTo(x, y);
        c.stroke();
    }
    if (still)
        return;
    c.globalCompositeOperation = 'lighter';
    var rim = r * .94;
    for (var i = 0; i < 12; i++) {
        var q = (i - beat / 4) * tau / 12;
        var shine = Math.pow((.5 + .5 * cos((i - beat) * tau / 12)), 12);
        var tone = hue + 36 + 58 * sin(i * tau / 12);
        c.strokeStyle = ink(tone, 68, .24 + .54 * shine);
        c.lineWidth = max(.8, r * (.003 + .005 * shine));
        c.beginPath();
        c.arc(0, 0, rim, q + .025, q + tau / 12 - .025);
        c.stroke();
        c.fillStyle = ink(tone, 82, .6 + .4 * shine);
        pearl(c, rim * cos(q), rim * sin(q), r * (.007 + .006 * shine));
        for (var j = 1; j < 4; j++) {
            var angle = q + j * tau / 48;
            pearl(c, rim * cos(angle), rim * sin(angle), max(.6, r * .0026));
        }
    }
    for (var j = 0; j < 5; j++) {
        var angle = p - j * .105;
        c.strokeStyle = ink(hue + 42 + j * 12, 72, .25 / (1 + j));
        c.lineWidth = max(.7, r * .0035);
        c.beginPath();
        c.arc(R * .5 * cos(angle), R * .5 * sin(angle), R * .5, 0, tau);
        c.stroke();
    }
    for (var i = 0; i < 24; i++) {
        var q = i * PI / 24, d = R * cos(p - q), x = d * cos(q), y = d * sin(q);
        var tone = hue + i * 3;
        var tail = R * cos(p - q - .32);
        var trail = c.createLinearGradient(tail * cos(q), tail * sin(q), x, y);
        trail.addColorStop(0, ink(tone, 64, 0));
        trail.addColorStop(1, ink(tone, 72, .62));
        c.strokeStyle = trail;
        c.lineWidth = max(1, r * .009);
        c.beginPath();
        c.moveTo(tail * cos(q), tail * sin(q));
        c.lineTo(x, y);
        c.stroke();
        bloom(c, x, y, r * (.11 + .055 * a), tone, .5);
        c.fillStyle = ink(tone, 78);
        pearl(c, x, y, r * (.024 + b * .012));
    }
};
var parallax = function (c, w, h, r, t, b, m, a, s, still) {
    var p = .55 * s + .4 * t, R = r * (.72 + .08 * b);
    var hue = 280 + (s * 6) % 360;
    bloom(c, 0, 0, r * 1.35, hue);
    c.rotate(.28 * sin(s * .4));
    c.globalCompositeOperation = 'lighter';
    for (var i = 0; i < 12; i++) {
        var angle = i * tau / 12 + s * .084 + .13 * sin(i * 31 + s * .19);
        var orbit = r * (.78 + .07 * cos(i * 13 + s * .24));
        var width = r * (.37 + .11 * sin(i * 47 + s * .28));
        bloom(c, orbit * cos(angle), orbit * sin(angle), width, hue + 65 * sin(angle), .064 + .027 * sin(i * 19 + s * .35) + .014 * b);
    }
    for (var i = 0; i < 96; i++) {
        var depth = (i * .618033989) % 1;
        var age = (i * .754877666 + s * (.034 + .046 * depth)) % 1;
        var angle = i * 2.39996323 + s * (.036 + .074 * depth) + .13 * sin(i + age * tau);
        var d = r * (.75 + age * (.48 + .85 * depth));
        c.fillStyle = ink(hue + 65 * sin(angle), 81, Math.pow(sin(PI * age), 2) * (.22 + .42 * depth + .09 * a));
        pearl(c, d * cos(angle), d * sin(angle), max(.55, r * (.0013 + .0025 * depth)));
    }
    c.globalCompositeOperation = 'source-over';
    for (var i = 0; i < 1300; i++) {
        var y = i / 650 - 1, u = (i * .618033989 % 1);
        var angle = u * tau + p + .23 * m * cos(y * PI), ring = sqrt(1 - y * y);
        var x = still ? 2 * u - 1 : sin(angle) * ring, z = still ? 0 : cos(angle) * ring;
        c.fillStyle = ink(hue + y * 65, 74 + 9 * z, .71 + .27 * z);
        pearl(c, x * R, y * R, max(.75, r * (.005 + .002 * a) * (1 + .24 * z)));
    }
};
var platinum = function (c, w, h, r, t, b, m, a, s) {
    c.globalCompositeOperation = 'lighter';
    var hue = 201 + 29 * sin(tau * s / 34), phase = t * .62;
    bloom(c, 0, 0, r * 1.12, hue + 15, .105 + .055 * b);
    c.rotate(s * .075);
    var x = r * cos(s * .16), y = r * sin(s * .16);
    var glint = .5 + .24 * sin(phase * .75);
    function finish(alpha) {
        var g = c.createLinearGradient(-x, -y, x, y);
        g.addColorStop(0, 'hsla(' + hue + ',65%,57%,' + alpha + ')');
        g.addColorStop(glint - .19, 'hsla(' + hue + ',74%,76%,' + alpha + ')');
        g.addColorStop(glint, 'rgba(239,246,255,' + alpha * (1.35 + .3 * a) + ')');
        g.addColorStop(glint + .2, 'hsla(' + (hue + 42) + ',61%,78%,' + alpha + ')');
        g.addColorStop(1, 'hsla(' + (hue + 26) + ',57%,52%,' + alpha + ')');
        return g;
    }
    var silk = finish(.21), silver = finish(.49), haze = finish(.035);
    for (var j = 0; j < 68; j++) {
        var v = j / 67, edge = j === 0 || j === 67;
        c.beginPath();
        for (var i = 0; i <= 200; i++) {
            var q = tau * i / 200;
            var d = r * (.62 + .08 * b + (.2 + .04 * m) * cos(q * 3 + phase + v * 3.2) + .066 * sin(q * 5 - s * .6 + v));
            c.lineTo(d * cos(q) + r * .115 * sin(q * 2 + v * 4 + phase * .4), d * sin(q) * (.74 + .22 * v));
        }
        c.closePath();
        if (j % 8 === 0) {
            c.strokeStyle = haze;
            c.lineWidth = r * .038;
            c.stroke();
        }
        c.strokeStyle = edge ? silver : silk;
        c.lineWidth = max(.75, r * (edge ? .004 : .0026));
        c.stroke();
    }
};
var dunes = function (c, w, h, r, t, b, m, a, s, _still, music) {
    var _a;
    var hue = 14 + 22 * sin(s * .09);
    bloom(c, 0, -r * .25, r * 1.6, hue, .68);
    c.fillStyle = ink(hue + 25, 82);
    pearl(c, 0, -r * .27, r * (.32 + b * .04));
    for (var i = 0; i < 32; i++) {
        var v = i / 31;
        var wave = .085 * b * sin(((_a = music === null || music === void 0 ? void 0 : music.beats) !== null && _a !== void 0 ? _a : t) * tau - v * 8);
        c.beginPath();
        for (var j = 0; j <= 96; j++) {
            var x = j / 96 - .5;
            c.lineTo(x * w, r * (.02 + v + wave + (.14 + .065 * m) * sin(x * 9 + t + v * 6) + .07 * cos(x * 17 - s * .4 + v * 5)));
        }
        c.lineTo(w, h * 2);
        c.lineTo(-w, h * 2);
        c.closePath();
        c.fillStyle = ink(hue - 65 * v, 4 + 19 * (1 - v));
        c.fill();
        c.strokeStyle = ink(hue - 45 * v, 62, .64 - v * .5);
        c.lineWidth = 1;
        c.stroke();
        if (i % 3 === 0) {
            c.fillStyle = ink(hue + 20, 80, .08 + .65 * a);
            for (var j = 0; j < 14; j++) {
                var x = ((j * .618 + i * .171 + s * .035) % 1) - .5;
                var y = .02 + v + wave + (.14 + .065 * m) * sin(x * 9 + t + v * 6) + .07 * cos(x * 17 - s * .4 + v * 5);
                pearl(c, x * w, r * (y - (.04 + .14 * a) * (.5 + .5 * sin(j * 9 + s * 3))), .6 + a);
            }
        }
    }
};
var chiffon = function (c, w, h, r, t, b, m, a, s) {
    c.globalCompositeOperation = 'lighter';
    for (var i = 0; i < 84; i++) {
        var u = i / 83 - .5, y = u * r, f = sin(t + u * 3) + .19 * m * sin(u * 13 + s * 2);
        var hue = 370 + 42 * sin(tau * s / 32 + u * 1.65);
        c.strokeStyle = ink(hue, 66 + 22 * a, .23 + .24 * a * (.5 + .5 * cos(u * 32 - t * 5)));
        c.lineWidth = max(.7, r * .005);
        c.beginPath();
        c.moveTo(-w * .5, y + r * .3 * sin(s * .6));
        c.bezierCurveTo(-w * .21, r * (f * 1.5 + u), -r * .4, -r * (1 + b) * cos(t + u), 0, y * .3);
        c.bezierCurveTo(r * .4, r * (1 + b) * cos(t + u), w * .21, -r * (f * 1.5 + u), w * .5, -y - r * .3 * sin(s * .6));
        c.stroke();
    }
};
var orrery = function (c, w, h, r, t, b, m, a, s, _still, music) {
    var _a, _b;
    var hue = 40 + s * 2;
    var inner = .32 * r, outer = .58 * max(w, h);
    var flatten = max(.52, .98 * min(w, h) / max(w, h));
    c.rotate((h > w ? PI / 2 : 0) - .36 + .14 * sin(t * .4));
    for (var i = 0; i < 10; i++) {
        c.rotate(.065 + .025 * sin(t * .4));
        var R = inner + (outer - inner) * i / 9, q = (t * 3 + 1.6 * ((_a = music === null || music === void 0 ? void 0 : music.drive) !== null && _a !== void 0 ? _a : 0) + .16 * m) / (1 + i * .36) + i * 2.4;
        c.save();
        c.scale(1, flatten);
        c.beginPath();
        c.arc(0, 0, R, 0, tau);
        c.strokeStyle = ink(hue + i * 6, 72, .43);
        c.lineWidth = max(1, r * .005);
        c.stroke();
        c.restore();
        var x = R * cos(q), y = flatten * R * sin(q);
        bloom(c, x, y, r * (.13 + .095 * a), hue + i * 6, .48 + .4 * a);
        c.fillStyle = ink(hue + i * 6, 84);
        pearl(c, x, y, r * (.016 + .014 * (i % 3)));
    }
    bloom(c, 0, 0, r * .42, hue, .82);
    c.fillStyle = ink(hue, 94);
    pearl(c, 0, 0, r * (.085 + .04 * b + .034 * ((_b = music === null || music === void 0 ? void 0 : music.kick) !== null && _b !== void 0 ? _b : 0)));
};
function opalBubble(initial) {
    if (initial === void 0) { initial = false; }
    var life = 8 + Math.random() * 12;
    var giant = Math.random() < .055;
    var size = giant ? .42 + .33 * Math.random() : .014 + .19 * Math.pow(Math.random(), 2);
    return { life: life, age: initial ? life * .32 : .12, palette: Math.floor(Math.random() * 3),
        u: (Math.random() - .5) * (giant ? .77 : 1), v: (Math.random() - .5) * (giant ? .7 : 1), phase: Math.random() * tau, size: size, growTime: life * (.38 + .6 * Math.random()), burst: -1, x: 0, y: 0, radius: 0 };
}
var opalPalettes = [[174, 195], [252, 282], [332, 378]];
var opalFields = new WeakMap();
var opal = function (c, w, h, r, t, b, m, a, s, still) {
    c.globalCompositeOperation = 'lighter';
    var shift = (s % 180) * 2;
    var count = min(88, Math.ceil(40 * max(w, h) / max(1, min(w, h))));
    var level = .8 * b + .2 * m;
    var field = opalFields.get(c);
    if (!field || s < field.last) {
        field = { last: s, time: 0, level: level, from: 1, target: count, start: 0, duration: 32 + Math.random() * 16,
            hold: 4 + Math.random() * 5, bubbles: [opalBubble(true)] };
        opalFields.set(c, field);
    }
    var dt = still ? 0 : min(.1, s - field.last);
    field.last = s;
    field.time += dt;
    c.save();
    c.fillStyle = ink(174 + shift, 82);
    for (var i = 0; i < count * 3; i++) {
        var seed = i * 2.39996323, depth = (i * .754877666) % 1;
        var rise = (i * .56984029 + field.time * (.006 + .012 * depth)) % 1;
        var x = w * ((i * .61803399) % 1 - .5) + r * .046 * sin(seed + field.time * .32);
        var y = h * (.5 - rise);
        var glow = .5 + .5 * sin(seed * 13 + field.time * (.6 + depth));
        c.globalAlpha = (.15 + .32 * glow + .08 * a) * min(1, rise * 12, (1 - rise) * 12);
        pearl(c, x, y, max(.6, r * .0018) * (1 + 1.35 * Math.pow(depth, 3)));
    }
    c.restore();
    var hit = dt > 0 && level > field.level + .045;
    field.level += (level - field.level) * (1 - Math.exp(-dt * 9));
    var bubbles = field.bubbles;
    if (field.from === 1)
        field.target = count;
    if (field.time >= field.start + field.duration + field.hold) {
        field.from = min(count, field.target);
        field.target = 5 + Math.floor(Math.random() * (count - 4));
        field.start = field.time;
        field.duration = 9 + Math.random() * 15;
        field.hold = 3 + Math.random() * 8;
    }
    var progress = min(1, (field.time - field.start) / field.duration);
    var desired = min(count, Math.round(field.from + (field.target - field.from) * progress * progress * (3 - 2 * progress)));
    var live = 0, swelling = 0;
    for (var _i = 0, bubbles_1 = bubbles; _i < bubbles_1.length; _i++) {
        var p = bubbles_1[_i];
        if (p.burst < 0)
            live++;
        else if (p.age + dt - p.burst < .09)
            swelling++;
    }
    if (dt)
        while (live + swelling < desired) {
            bubbles.push(opalBubble());
            live++;
        }
    var _loop_1 = function (i) {
        var p = bubbles[i];
        p.age += dt;
        if (p.age < 0)
            return out_i_1 = i, "continue";
        var palette = opalPalettes[p.palette];
        var hue = palette[0] + shift, rim = palette[1] + shift;
        if (p.burst < 0 && dt && (live > desired || (p.age >= p.life && (hit || p.age > p.life + 2)))) {
            p.burst = p.age;
            live--;
        }
        var elapsed = p.age - p.burst;
        if (p.burst >= 0 && elapsed >= .09) {
            var d = elapsed - .09;
            if (d >= 1.15) {
                bubbles.splice(i--, 1);
                return out_i_1 = i, "continue";
            }
            var n = 12 + Math.floor(p.size * 110);
            for (var j = 0; j < n; j++) {
                var angle = p.phase + tau * j / n + .12 * sin(j * 91);
                var progress_1 = min(1, d / (.72 + .43 * cos(j * 37)));
                var distance = p.radius + (p.radius * .55 + r * .04) * (1 - Math.exp(-5 * d)) * (1 + .55 * sin(j * 73));
                c.globalAlpha = Math.pow((1 - progress_1), 2);
                c.fillStyle = ink(rim, 85, .88);
                pearl(c, p.x + distance * cos(angle), p.y + distance * sin(angle) + r * .05 * d * d, max(.65, r * .003) * (1 + .5 * cos(j * 47)));
            }
            return out_i_1 = i, "continue";
        }
        var fade = min(1, p.age / 1.6);
        c.globalAlpha = fade * fade * (3 - 2 * fade);
        var time = field.time, q = p.phase + time * (.54 - .28 * p.size + .13 * p.v);
        var breeze = .075 * sin(time * .34 + 2 * p.v);
        var x = p.x = w * p.u * .91 + r * (breeze + .114 * cos(q) + .031 * sin(2.17 * q));
        var rise = p.age / p.life;
        var y = p.y = h * (.34 + .32 * p.v - (.63 + .1 * cos(p.phase)) * rise)
            + r * (.043 * sin(1.47 * q) + .016 * cos(q * 2.6));
        var swell = p.burst < 0 ? 0 : .14 * elapsed / .09;
        var growth = min(1, p.age / p.growTime);
        var radius = .009 + (p.size - .009) * growth * growth * (3 - 2 * growth);
        var R = p.radius = max(2, r * radius * (1 + .026 * sin(p.phase + t) + .075 * field.level + swell));
        c.save();
        c.translate(x, y);
        var stretch = 1 + (.022 + .026 * field.level) * sin(2.3 * q + t * .42);
        c.rotate(.24 * sin(q));
        c.scale(stretch, 1 / stretch);
        var g = c.createRadialGradient(0, 0, 0, 0, 0, R);
        g.addColorStop(0, ink(hue, 82, .008));
        g.addColorStop(.72, ink(hue, 65, .036));
        g.addColorStop(.9, ink(hue, 72, .12));
        g.addColorStop(.976, ink(rim, 80, R < 12 ? .65 : .31));
        g.addColorStop(1, ink(rim, 90, 0));
        c.fillStyle = g;
        pearl(c, 0, 0, R);
        if (R >= 9) {
            var angle = q * .73 + .32 * sin(q * 1.6);
            var dx = R * cos(angle), dy = R * sin(angle);
            var film = c.createLinearGradient(-dx, -dy, dx, dy);
            film.addColorStop(0, ink(hue - 49, 70, .84));
            film.addColorStop(.23, ink(hue, 78, .36));
            film.addColorStop(.51, ink(rim + 76, 64, .18));
            film.addColorStop(.78, ink(rim + 122, 76, .58));
            film.addColorStop(1, ink(rim, 84, .86));
            var arc = function (radius, start, end, width) {
                c.beginPath();
                c.arc(0, 0, R * radius, start, end);
                c.lineWidth = max(.7, R * width);
                c.stroke();
            };
            c.strokeStyle = film;
            arc(.985, 0, tau, .018);
            c.lineCap = 'round';
            arc(.908, angle - .66, angle + .66, .042);
            if (R > 22) {
                arc(.86, angle + 2.55, angle + 3.68, .016);
                c.strokeStyle = ink(rim, 92, .42);
                arc(.94, .54, 1.52, .012);
            }
            c.strokeStyle = 'rgba(255,255,255,.82)';
            arc(.815, 3.83, 4.27, .048);
            arc(.837, 4.39, 4.49, .027);
            pearl(c, -R * .69, -R * .37, max(.8, .037 * R));
        }
        c.restore();
        out_i_1 = i;
    };
    var out_i_1;
    for (var i = 0; i < bubbles.length; i++) {
        _loop_1(i);
        i = out_i_1;
    }
};
var monolith = function (c, w, h, r, t, b, m, a, s, _still, music) {
    var _a;
    var hue = 215 + 35 * sin(s * .12);
    var dx = w * .89 / 45, bar = dx * .79;
    bloom(c, 0, 0, r * 1.5, hue, .37);
    for (var j = 0; j < 320; j++) {
        var u = (j * .61803399) % 1, side = j % 2 ? 1 : -1;
        var p = (j * .42371 + t * (.065 + .045 * sin(j * 9))) % 1;
        var x = (u - .5) * w * .96 + r * .036 * sin(j + t * .56 + p * 5);
        var y = r * (.16 + p * .97 + .11 * sin(j * 73 + t * .34));
        var size = max(.55, r * .0024) * (.8 + .55 * cos(j * 57));
        var light = sin(PI * p) * (.5 + .18 * sin(j + t * 2) + .22 * a);
        var tint = hue + 85 * u;
        if (j % 9 === 0)
            bloom(c, x, y, size * 6, tint, light * .24);
        c.fillStyle = ink(tint, 78, light);
        pearl(c, x, y, size);
    }
    for (var i = 0; i < 45; i++) {
        var u = i / 44, x = (i - 22) * dx - bar / 2, y = r * (.13 + .62 * ((_a = music === null || music === void 0 ? void 0 : music.columns[i]) !== null && _a !== void 0 ? _a : b) + .06 * (1 + cos(u * 8 - t)) + .07 * m);
        var g = c.createLinearGradient(0, -y, 0, y);
        g.addColorStop(0, ink(hue + u * 85, 86));
        g.addColorStop(.07, ink(hue + u * 85, 55));
        g.addColorStop(.53, ink(hue + 20, 6));
        g.addColorStop(1, ink(hue + u * 85, 36));
        c.fillStyle = g;
        c.fillRect(x, -y, bar, 2 * y);
        c.fillStyle = ink(hue + u * 85, 88);
        c.fillRect(x, -y, bar, max(1, r * .007));
    }
};
var chrysalis = function (c, w, h, r, t, b, m, a, s, _still, music) {
    var _a;
    c.rotate(s * .09);
    for (var i = 377; i > 0; i--) {
        var u = sqrt(i / 377), q = i * 2.39996323 + .48 * sin(6 * u - t) + .21 * m * sin(9 * u - t * 2);
        c.save();
        c.rotate(q);
        c.translate(r * u * .87, 0);
        c.rotate(.7 * sin(u * 5 + t));
        var d = r * (.016 + u * .068) * (1 + .25 * b + .25 * b * cos(u * 9 - ((_a = music === null || music === void 0 ? void 0 : music.beats) !== null && _a !== void 0 ? _a : t) * tau));
        c.fillStyle = ink(95 + s * 3 + u * 115, 72 - u * 36 + 14 * a, .85);
        c.beginPath();
        c.moveTo(-d, 0);
        c.quadraticCurveTo(0, -d, d, 0);
        c.quadraticCurveTo(0, d * .42, -d, 0);
        c.fill();
        c.restore();
    }
};
var cascade = function (c, w, h, r, t, b, m, a, s) {
    var hue = 185 + s * 2;
    bloom(c, 0, 0, r, hue, .17);
    var dx = w * .89 / 63, width = dx * .56;
    c.lineCap = 'round';
    for (var i = -31; i <= 31; i++) {
        var u = Math.abs(i) / 31, x = i * dx, tint = hue + u * 77;
        var level = u < .5 ? b + (m - b) * 2 * u : m + (a - m) * (2 * u - 1);
        var wave = .68 + .22 * cos(i * .31 - t * 2.1) + .1 * sin(i * .13 + t * 1.4);
        var y = r * (.085 + .75 * (.25 + .75 * level) * wave * (1 - .32 * u));
        var peak = y + r * (.055 + .022 * cos(i * .28 - t * 2.1 + .8));
        var g = c.createLinearGradient(0, -y, 0, y);
        g.addColorStop(0, ink(tint + 36, 88));
        g.addColorStop(.24, ink(tint + 17, 62, .93));
        g.addColorStop(.5, ink(tint, 45, .26));
        g.addColorStop(.76, ink(tint + 17, 62, .93));
        g.addColorStop(1, ink(tint + 36, 88));
        c.beginPath();
        c.moveTo(x, -y);
        c.lineTo(x, y);
        c.strokeStyle = ink(tint, 58, .09);
        c.lineWidth = width * 3;
        c.stroke();
        c.strokeStyle = g;
        c.lineWidth = width;
        c.stroke();
        c.fillStyle = ink(tint + 36, 87);
        pearl(c, x, -peak, width * .46);
        pearl(c, x, peak, width * .46);
    }
};
var fibre = function (c, w, h, r, t, b, m, a, s, _still, music) {
    var _a, _b;
    c.globalCompositeOperation = 'lighter';
    for (var i = 0; i < 64; i++) {
        var u = i / 63, phase = u * 4 + t * .6, hue = 320 + s * 2 + u * 68;
        c.strokeStyle = ink(hue, 60, .18 + .18 * m);
        c.lineWidth = r * (.002 + .003 * u);
        c.beginPath();
        for (var j = -64; j <= 64; j++) {
            var x = j / 64, y = sin(x * 4 + phase) * (.28 + .14 * b) + cos(7 * x - t + u) * .18 + u * .44 - .22;
            c.lineTo(x * w / 2, r * y);
            if (j === Math.floor(128 * ((s * .16 + ((_a = music === null || music === void 0 ? void 0 : music.drive) !== null && _a !== void 0 ? _a : 0) * .16 + i * .618) % 1)) - 64) {
                c.fillStyle = ink(hue, 82, .55 + .45 * a);
                var size = r * (.009 + .016 * a + .016 * ((_b = music === null || music === void 0 ? void 0 : music.attack) !== null && _b !== void 0 ? _b : 0));
                c.fillRect(x * w / 2, r * y, size, size);
            }
        }
        c.stroke();
    }
};
var fjord = function (c, w, h, r, t, b, m, a, s) {
    var cycle = s % 101;
    var altitude = .5 + .5 * cos(PI * min(36, cycle, max(0, 77 - cycle)) / 36);
    var daylight = min(1, altitude * 3);
    var dawn = cycle >= 77 ? .5 + .5 * cos(PI * (cycle - 77) / 24) :
        .5 - .5 * cos(PI * min(1, max(0, (cycle - 36) / 5)));
    var tint = 1 - 2 * dawn;
    var hue = 222 + 28 * tint + 12 * (1 - daylight);
    var sunHue = 36 - 20 * (1 - altitude) + 12 * dawn;
    var sunY = r * (.27 - .69 * altitude);
    var sky = c.createLinearGradient(0, -h / 2, 0, 0);
    sky.addColorStop(0, ink(224 + 19 * tint, 5 + 8 * daylight));
    sky.addColorStop(.58, ink(243 + 31 * tint, 10 + daylight * (16 - 5 * tint)));
    sky.addColorStop(.86, ink(335 + 19 * tint, 14 + daylight * (36 - 8 * tint)));
    sky.addColorStop(1, ink(sunHue, 13 + daylight * (54 - 9 * tint), daylight));
    c.fillStyle = ink(260, 13);
    c.fillRect(-w / 2, -h / 2, w, h);
    c.fillStyle = sky;
    c.fillRect(-w / 2, -h / 2, w, h);
    bloom(c, 0, sunY, r * 1.35, 310 + 32 * tint, .09 + .26 * daylight);
    bloom(c, 0, sunY, r * .72, sunHue, .76 * daylight);
    if (altitude > 0) {
        c.fillStyle = ink(sunHue, 72 + 16 * altitude + 5 * dawn * (1 - altitude));
        pearl(c, 0, sunY, r * (.27 + .025 * b * altitude));
    }
    for (var k = 0; k < 4; k++) {
        c.fillStyle = ink(hue + k * 6, (27 - k * 6) * (.44 + .56 * daylight));
        c.beginPath();
        c.moveTo(-w / 2, r * .18);
        for (var j = -110; j <= 110; j++) {
            var x = j / 110, q = x * 13 + k * 7 + t * .03 * (k + 1);
            var ridge = .52 + .16 * cos(q) + .06 * sin(4 * q) + .028 * cos(11 * q);
            c.lineTo(x * w / 2, r * (k * .048 - ridge * Math.abs(x) * 1.5));
        }
        c.lineTo(w / 2, r * .18);
        c.fill();
    }
    c.fillStyle = ink(hue + 4, 3 + 5 * daylight);
    c.fillRect(-w / 2, .17 * r, w, h);
    for (var j = 0; j < 135; j++) {
        var z = Math.pow(((j / 135 + s * .026) % 1), 2), q = sin(j * 128.3 + t);
        c.fillStyle = ink(sunHue + q * 18, 78, daylight * (1 - z) * (.39 + .22 * m + .37 * a * (.5 + .5 * sin(j * 12 + s * 9))));
        c.fillRect(r * q * (.12 + z * .3) - r * .09, r * (.17 + z), r * (.18 + .1 * sin(j * 13)), r * (.002 + .01 * z));
    }
};
var comet = function (c, w, h, r, t, b, m, a, s) {
    c.rotate(-.43);
    c.globalCompositeOperation = 'lighter';
    c.lineCap = 'round';
    var hue = 185 + 2 * s, head = .48 * r, length = r * min(2.85, .65 + w / (1.8 * r));
    var x = function (z) { return head - length * z; };
    var axis = function (z) { return r * (.13 * sin(t - z * 8) + .11 * z * sin(t * .71 - z * 13)); };
    var spread = function (z) { return r * z * (.37 + .17 * m); };
    var y = axis(0);
    for (var i = 0; i < 8; i++) {
        var z = i * .11;
        bloom(c, x(z), axis(z), r * (.28 + .32 * z), hue + 85 * z, .19 * (1 - z));
    }
    var veil = c.createLinearGradient(head, 0, x(1), 0);
    veil.addColorStop(0, ink(hue, 78, .32));
    veil.addColorStop(.38, ink(hue + 32, 66, .23));
    veil.addColorStop(1, ink(hue + 85, 60, 0));
    var _loop_2 = function (i) {
        var phase = i * 2.4, lane = sin(i * 31);
        var strand = function (z) { return axis(z) + spread(z) * (lane + .42 * sin(phase + z * 11 - t * 1.3) + .19 * sin(phase * 3 + z * 18 - t)); };
        c.beginPath();
        c.moveTo(head, y);
        for (var k = 1; k <= 56; k++)
            c.lineTo(x(k / 56), strand(k / 56));
        c.strokeStyle = veil;
        c.lineWidth = max(.65, r * (.002 + .001 * (i % 3)));
        c.stroke();
        var z = (i * .618 + s * .28) % 1;
        c.beginPath();
        for (var k = 0; k <= 12; k++) {
            var u = z + k * (.009 + .004 * (i % 4));
            c.lineTo(x(u), strand(u));
        }
        c.strokeStyle = ink(hue + 85 * z, 78, .68 * sin(PI * z));
        c.lineWidth = max(.85, r * .005);
        c.stroke();
    };
    for (var i = 0; i < 36; i++) {
        _loop_2(i);
    }
    for (var i = 0; i < 210; i++) {
        var z = (i * .618034 + s * (.13 + .024 * (i % 5))) % 1;
        var dy = (spread(z) + r * .08) * (sin(i * 37) + .61 * sin(i * 13 + t * .65 - z * 9));
        var shimmer = .64 + .36 * sin(i + t * 3);
        c.fillStyle = ink(hue + 85 * z, 82, (1 - z) * shimmer * (.68 + .3 * a));
        pearl(c, x(z), axis(z) + dy, max(.55, r * (.002 + .0013 * (i % 5))));
    }
    bloom(c, head, y, r * (.62 + .25 * b), hue + 22, .36);
    bloom(c, head, y, r * (.29 + .12 * b), hue, .86);
    bloom(c, head, y, r * (.13 + .07 * b), hue - 18, .94);
    c.fillStyle = 'white';
    pearl(c, head, y, r * (.05 + .04 * b));
};
var pulsar = function (c, w, h, r, t, b, m, a, s) {
    var hue = 246 + s * 1.5, beat = .5 + .5 * cos(t * 3.4);
    var core = r * (.069 + .012 * beat + .028 * b);
    c.rotate(.38 + .18 * sin(s * .3));
    c.globalCompositeOperation = 'lighter';
    bloom(c, 0, 0, r * .95, hue, .17);
    function disk(front) {
        for (var i = 0; i < 32; i++) {
            var u = i / 32, radius = r * (.13 + .84 * u);
            var tilt = .095 * sin(t * .65 + u * 5), depth = .22 + .055 * sin(s * .42 + u * 2);
            var color = hue + 83 * u - 28;
            var start = front ? 0 : PI;
            c.beginPath();
            c.ellipse(0, 0, radius, radius * depth, tilt, start, start + PI);
            c.lineWidth = max(.65, r * .003);
            c.strokeStyle = ink(color, 64, (front ? .32 : .19) * (1 - u * u));
            c.stroke();
            var phase = t * (2.3 - 1.6 * u) + i * 2.4 + start;
            c.beginPath();
            c.ellipse(0, 0, radius, radius * depth, tilt, phase, phase + .24 + .44 * m);
            c.strokeStyle = ink(color, 77, .72 * (1 - u * u));
            c.lineWidth = max(1, r * .005);
            c.stroke();
        }
    }
    disk(false);
    for (var _i = 0, _a = [-1, 1]; _i < _a.length; _i++) {
        var sign = _a[_i];
        c.save();
        c.scale(sign, sign);
        var color = hue - 49 + sign * 16;
        c.save();
        c.scale(.115, 1);
        bloom(c, 0, r * .42, r * .72, color, .55 + .23 * b);
        c.restore();
        for (var j = 0; j < 3; j++) {
            var offset = j * tau / 3 - t * 3;
            c.beginPath();
            for (var k = 0; k <= 48; k++) {
                var z = k / 48;
                var x = r * (.012 + .075 * z) * sin(offset + z * 15);
                c.lineTo(x, r * z * 1.1);
            }
            var fade = c.createLinearGradient(0, 0, 0, r * 1.1);
            fade.addColorStop(0, ink(color, 86, .88));
            fade.addColorStop(.38, ink(color, 68, .44 + .28 * m));
            fade.addColorStop(1, ink(color, 56, 0));
            c.strokeStyle = fade;
            c.lineWidth = max(.8, r * .005);
            c.stroke();
            for (var i = 0; i < 17; i++) {
                var z = ((i + j * .31) / 17 + t * .52) % 1;
                var x = r * (.012 + .075 * z) * sin(offset + z * 15);
                c.fillStyle = ink(color, 85, (1 - z) * (.62 + .38 * a));
                pearl(c, x, r * z * 1.1, r * (.006 + .008 * a) * (1 - .65 * z));
            }
        }
        c.restore();
    }
    disk(true);
    for (var i = 0; i < 3; i++) {
        var u = (t * .54 + i / 3) % 1;
        c.beginPath();
        c.arc(0, 0, core + r * .48 * u, 0, tau);
        c.lineWidth = max(.7, r * .006 * (1 - u));
        c.strokeStyle = ink(hue + 36, 74, Math.pow((1 - u), 3) * (.55 + .4 * b));
        c.stroke();
    }
    bloom(c, 0, 0, core * 4, hue, .78);
    bloom(c, 0, 0, core * 1.8, hue - 48, .95);
    c.fillStyle = 'white';
    pearl(c, 0, 0, core);
};
var lace = function (c, w, h, r, t, b, m, a, s) {
    var hue = 190 + s * 2, breath = sin(t * .62), tip = .85 + .045 * breath + .055 * b;
    bloom(c, 0, 0, r, hue + 42, .19 + .08 * b);
    c.rotate(s * .055);
    c.globalCompositeOperation = 'lighter';
    c.lineJoin = 'round';
    function petal(root, end, width, color, opacity) {
        var y = r * root, length = r * (end - root), x = r * width;
        c.beginPath();
        c.moveTo(0, y);
        c.bezierCurveTo(x * .28, y + length * .32, x, y + length * .71, 0, r * end);
        c.bezierCurveTo(-x, y + length * .71, -x * .28, y + length * .32, 0, y);
        c.strokeStyle = ink(color, 71, opacity);
        c.lineWidth = max(.85, r * .0038);
        c.stroke();
    }
    for (var i = 0; i < 12; i++) {
        c.rotate(tau / 12);
        var color = hue + 22 * sin(i * tau / 6 + s * .24);
        var width = .31 + .026 * m - .024 * breath;
        for (var k = 0; k < 4; k++) {
            petal(.19 + k * .043, tip - k * .074, width - k * .066, color + 13 * k, k === 0 ? .89 : .46);
        }
        c.rotate(PI / 12);
        var x = r * tip * sin(PI / 12), y = r * tip * cos(PI / 12), valley = r * (tip - .22 + .04 * m);
        c.beginPath();
        c.moveTo(-x, y);
        c.bezierCurveTo(-x * .43, y, -x * .25, valley, 0, valley);
        c.bezierCurveTo(x * .25, valley, x * .43, y, x, y);
        c.strokeStyle = ink(color + 52, 75, .76);
        c.stroke();
        c.fillStyle = ink(color + 42, 85);
        pearl(c, 0, valley, r * (.009 + .009 * a));
        petal(.36, tip - .25, .105, color + 54, .65);
        c.rotate(-PI / 12);
        var flash = Math.pow((.5 + .5 * cos(i * PI / 3 - t * 1.6)), 6);
        bloom(c, 0, r * tip, r * .068, color, .24 + .65 * flash);
        c.fillStyle = ink(color, 88);
        pearl(c, 0, r * tip, r * (.009 + .007 * flash + .006 * a));
    }
    c.rotate(-s * .14);
    for (var i = 0; i < 6; i++) {
        c.rotate(tau / 6);
        petal(.055, .34 + .04 * m, .18, hue + 70, .92);
        petal(.095, .26 + .03 * m, .087, hue + 35, .66);
    }
    bloom(c, 0, 0, r * .18, hue + 55, .52);
    c.fillStyle = ink(hue + 45, 90);
    pearl(c, 0, 0, r * (.022 + .018 * b));
};
var kelpBubbles = Array.from({ length: 32 }, function () { return ({
    offset: Math.random(), speed: .048 + .036 * Math.random(), phase: tau * Math.random()
}); });
var kelp = function (c, w, h, r, t, b, m, a, s, _still, music) {
    var _a;
    var phase = ((_a = music === null || music === void 0 ? void 0 : music.beats) !== null && _a !== void 0 ? _a : s * 2) * tau / 8;
    bloom(c, 0, -r, r * 1.9, 184 + 22 * sin(.09 * s), .35);
    var _loop_3 = function (i) {
        var x = w * (i * .618 % 1 - .5), height = h * .22 + r * (.55 + .45 * sin(i * 47));
        var hue = 155 + 30 * sin(i) + 22 * sin(.09 * s);
        var tip = phase + .32 * sin(i * 47);
        var bend = function (u) { return x + r * u * (.145 * cos(tip + (1 - u) * 1.6) + .055 * sin(phase * 2 + u * 4 + i)); };
        c.strokeStyle = ink(hue, 30 + i, .66);
        c.fillStyle = ink(hue, 38 + i, .5);
        c.lineWidth = r * .004;
        c.beginPath();
        for (var j = 0; j < 18; j++) {
            var u = j / 17, px = bend(u), py = h / 2 - u * height;
            c.lineTo(px, py);
        }
        c.stroke();
        for (var j = 2; j < 18; j++) {
            var u = j / 17, px = bend(u), py = h / 2 - u * height;
            c.beginPath();
            c.ellipse(px + Math.pow((-1), j) * r * .032, py, r * .014, r * .064, Math.pow((-1), j) * .67, 0, tau);
            c.fill();
        }
        var bubble = kelpBubbles[i];
        var travel = bubble.offset + s * bubble.speed, cycle = Math.floor(travel);
        var rise = travel - cycle, seed = bubble.phase + cycle * 71.37;
        var scale = .94 + .30 * sin(seed * 3.79);
        var drift = .11 * cos(phase + .24 * sin(seed)) + .028 * sin(seed + rise * 12);
        c.fillStyle = ink(hue, 85, .68);
        pearl(c, x + r * (drift + .085 * sin(seed * 7)), h * (.52 - 1.04 * rise), r * (.007 + .002 * a) * scale);
    };
    for (var i = 0; i < 32; i++) {
        _loop_3(i);
    }
};
var knot = function (c, w, h, r, t, b, m, a, s) {
    var tilt = .52 * sin(s * .24), phase = t * .32, hue = 204 + (s * 6) % 360;
    var sections = 48, steps = 8, n = sections * steps;
    var points = [], order = [];
    for (var i = 0; i < n; i++) {
        var u = tau * i / n, v = 2 * u + s * .19, q = 3 * u + phase;
        var d = .55 + (.24 + .025 * m) * cos(q), y = d * sin(v), z = .34 * sin(q);
        var depth = y * sin(tilt) + z * cos(tilt), scale = r / (1 - .18 * depth);
        var pulse = Math.pow((.5 + .5 * cos(3 * u - t * 1.9)), 12);
        var width = scale * (.069 + .013 * b + .014 * pulse) * (.84 + .16 * cos(6 * u - t * .6));
        points.push({ x: scale * d * cos(v), y: scale * (y * cos(tilt) - z * sin(tilt)), depth: depth, u: u, width: width, pulse: pulse, nx: 0, ny: 0 });
        if (i % steps === steps / 2)
            order.push({ start: i - steps / 2, depth: depth });
    }
    for (var i = 0; i < n; i++) {
        var p = points[i], prev = points[(i + n - 1) % n], next = points[(i + 1) % n];
        var dx = next.x - prev.x, dy = next.y - prev.y;
        var scale = p.width / max(.001, sqrt(dx * dx + dy * dy));
        p.nx = -dy * scale;
        p.ny = dx * scale;
    }
    bloom(c, 0, 0, r * 1.16, hue + 34, .13 + .07 * b);
    c.lineJoin = 'round';
    c.lineCap = 'butt';
    var fibres = r < 250 ? 9 : 15;
    for (var _i = 0, _a = order.sort(function (x, y) { return x.depth - y.depth; }); _i < _a.length; _i++) {
        var section = _a[_i];
        var start = section.start, mid = points[start + steps / 2];
        var tint = hue + 37 * sin(2 * mid.u - t * .42);
        var light = mid.depth * 24 + mid.pulse * (16 + 8 * a);
        c.globalCompositeOperation = 'source-over';
        c.beginPath();
        for (var side = 1; side >= -1; side -= 2) {
            for (var j = 0; j <= steps; j++) {
                var p = points[(start + (side === 1 ? j : steps - j)) % n];
                c.lineTo(p.x + side * 1.17 * p.nx, p.y + side * 1.17 * p.ny);
            }
        }
        c.closePath();
        c.fillStyle = ink(tint, 6 + mid.depth * 5);
        c.fill();
        c.globalCompositeOperation = 'lighter';
        for (var k = -1; k < fibres; k++) {
            var veil = k < 0, v = veil ? 0 : 2 * k / (fibres - 1) - 1;
            c.beginPath();
            for (var j = 0; j <= steps; j++) {
                var p = points[(start + j) % n];
                var offset = veil ? 0 : v + .145 * (1 - v * v) * sin(5 * p.u - t * 1.25 + v * 4);
                var x = p.x + p.nx * offset, y = p.y + p.ny * offset;
                if (j === 0)
                    c.moveTo(x, y);
                else
                    c.lineTo(x, y);
            }
            var edge = Math.abs(v) > .99;
            var glint = Math.pow((.5 + .5 * cos(3 * mid.u - t * 1.9 - v * 2)), 8);
            c.lineWidth = veil ? mid.width * 2.15 : max(.65, r * (edge ? .0036 : .0022));
            c.strokeStyle = veil ? ink(tint, 44, .13 + .17 * mid.pulse) :
                ink(tint + v * 39, min(96, 49 + light + glint * 24 + (edge ? 12 : 0)), edge ? .88 : .58 + .32 * glint);
            c.stroke();
        }
    }
};
var moire = function (c, w, h, r, t, b, m, a, s, still) {
    var edge = sqrt(w * w + h * h) / 2, pitch = max(4, r * .021, edge / 180);
    var hue = 196 + (s * 3) % 360, drift = still ? 0 : r * (.16 + .065 * b + .06 * sin(s * .49));
    bloom(c, 0, 0, r * 1.55, hue, .22);
    c.globalCompositeOperation = 'lighter';
    for (var k = 0; k < 2; k++) {
        var sign = k ? 1 : -1, x = sign * drift * cos(s * .33), y = sign * drift * sin(s * .46);
        var step = pitch * (1 + sign * (still ? 0 : .026 * sin(s * .38) + .009 * m));
        c.lineWidth = pitch * .39;
        var film = c.createRadialGradient(x, y, 0, x, y, max(w, h) * .5);
        for (var j = 0; j <= 12; j++) {
            film.addColorStop(j / 12, ink((hue + 18 * k + 12 * j) % 360, 60, .68 + .09 * a));
        }
        c.strokeStyle = film;
        c.beginPath();
        for (var d = step; d < edge + 2 * drift + step; d += step) {
            c.moveTo(x + d, y);
            c.arc(x, y, d, 0, tau);
        }
        c.stroke();
    }
};
var vortex = function (c, w, h, r, t, b, m, a, s, still, music) {
    var _a, _b;
    var edge = sqrt(w * w + h * h) / 2, step = max(r * .037, edge / 96);
    var count = Math.ceil(edge / step) + 1;
    for (var j = 0; j < count; j++) {
        var wave = still ? 0 : sin(j * .32 - ((_a = music === null || music === void 0 ? void 0 : music.beats) !== null && _a !== void 0 ? _a : t) * tau);
        var d = (j + .55 + .27 * b * wave) * step;
        var offset = still ? 0 : s * .32 + j * .18 * sin(t * .4) + (j % 2 ? 1 : -1) * (.35 * ((_b = music === null || music === void 0 ? void 0 : music.drive) !== null && _b !== void 0 ? _b : 0) + .045 * m);
        c.fillStyle = ink(28 + s * 2 + j * 3, 60 + 14 * sin(j * .7 - t) + 12 * a * (.5 + .5 * wave));
        c.beginPath();
        for (var i = 0; i < 24; i++) {
            var u = tau * i / 24 + offset;
            c.moveTo(d * cos(u), d * sin(u));
            c.arc(0, 0, d, u, u + .13);
            c.arc(0, 0, d + step * .94, u + .13, u, true);
            c.closePath();
        }
        c.fill();
    }
};
var turns = [8, 4, 16, 4];
function turnProgress(distance, length) {
    var d = min(distance, length - distance);
    var fraction = (d < .5 ? d * d : d - .25) / (length - .5);
    return distance < length / 2 ? fraction : 1 - fraction;
}
function rememberCheetah(clip, width) {
    var _a;
    var video = clip.video, frames = clip.frames;
    var time = Math.floor(video.currentTime * 24) / 24 + clip.elapsed - video.currentTime;
    if (frames.length && time - frames[frames.length - 1].time < .02)
        return;
    try {
        var frame = frames.length >= 100 ? frames.shift() : (_a = clip.pool.pop()) !== null && _a !== void 0 ? _a : { image: document.createElement('canvas'), time: time };
        var image = frame.image;
        if (image.width !== width || image.height !== Math.round(width * video.videoHeight / video.videoWidth)) {
            image.width = width;
            image.height = Math.round(width * video.videoHeight / video.videoWidth);
        }
        var ctx = image.getContext('2d', { alpha: false });
        if (!ctx)
            throw Error('Frame cache unavailable');
        ctx.drawImage(video, 0, 0, width, image.height);
        frame.time = time;
        frames.push(frame);
    }
    catch (_b) {
        clip.disabled = true;
        clip.pool.length = 0;
        frames.length = 0;
    }
}
var clips = new WeakMap();
function attachCheetah(c, refresh, fail) {
    var video = document.createElement('video');
    video.muted = true;
    video.loop = true;
    video.playsInline = true;
    video.onloadeddata = refresh;
    video.onerror = fail;
    clips.set(c, { video: video, last: 0, elapsed: 0, rate: 1, minRate: .1, maxRate: 2.6, kick: 0, snare: 0, hat: 0,
        level: 0, multiplier: 1, turn: 0, nextTurn: 32, clock: 0, beat: 0, frames: [], pool: [], replay: false, disabled: false });
    video.src = '/cheetah.mp4';
    return {
        pause: function () { video.pause(); },
        destroy: function () {
            clips.delete(c);
            video.onerror = video.onloadeddata = null;
            video.pause();
            video.removeAttribute('src');
            video.load();
        }
    };
}
function drawCheetahSpeedLines(c, w, width, height, unit, elapsed, pulse) {
    var headX = width * .275;
    var clock = elapsed / .28;
    var stride = w * .30;
    var latest = Math.floor(clock);
    c.fillStyle = '#fff';
    var size = max(1, unit * 1.25);
    var launchOffset = function (id) {
        var seed = sin(id * 12.9898) * 43758.5453;
        return max(0, seed - Math.floor(seed) - .4);
    };
    for (var age = 0; age < 8 && age <= latest; age++) {
        var id = latest - age;
        for (var lane = 0; lane < 2; lane++) {
            var lower = lane === 1;
            if (lower && age >= 4)
                continue;
            var row = (id * 3) % 4;
            var origin = lower
                ? -width * (.185 + .022 * row + .12 * launchOffset(id + 101))
                : headX - width * .35 * launchOffset(id);
            var travel = (clock - id - lane * .5) * stride;
            var reach = origin + w / 2 + width * (.01 + .04 * ((id * 7 + 3) % 13) / 12);
            var length = min(travel, reach);
            var left = origin - travel;
            if (length <= 0 || left + length <= -w / 2)
                continue;
            var lineY = -height * (lower ? .231 - .013 * row : .245 + .095 * ((id * 5) % 8) / 7);
            c.globalAlpha = .72 + .25 * pulse;
            c.fillRect(left, lineY - size / 2, length, size);
        }
    }
    var bottom = -.192;
    var floorY = .173;
    var startX = -width * .42;
    var cycleLength = 2 * (startX + w / 2) + .012 * width;
    for (var row = 0; row < 5; row++) {
        var cycle = clock * stride / cycleLength + (row * 2 % 5) / 5;
        var pass = Math.floor(cycle);
        var origin = startX - width * .065 * launchOffset(pass * 5 + row + 211);
        var lineY = height * (bottom + (floorY - bottom) * (row + 1) / 5);
        var reach = origin + w / 2 + .012 * width;
        var travel = (cycle - pass) * cycleLength;
        var length = min(travel, reach);
        if (origin - travel + length <= -w / 2)
            continue;
        c.globalAlpha = .72 + .25 * pulse;
        c.fillRect(origin - travel, lineY - size / 2, length, size);
    }
}
var cheetah = function (c, w, h, r, t, b, m, a, seconds, still, music) {
    var _a, _b, _c, _d, _e, _f;
    var clip = clips.get(c);
    if (!clip)
        return;
    var video = clip.video;
    var dt = still ? 0 : min(.15, max(0, seconds - clip.clock));
    clip.clock = seconds;
    var ready = video.readyState >= 2 && video.videoWidth && video.videoHeight;
    var frames = clip.frames;
    if (ready && !still) {
        var previous = clip.beat;
        var tempo = max(60, min(190, (_a = music === null || music === void 0 ? void 0 : music.bpm) !== null && _a !== void 0 ? _a : 120));
        var beat = music ? music.beats : previous + dt * tempo / 60;
        clip.beat = beat;
        var beats = max(0, beat - previous);
        var decay = Math.exp(-beats / 2.5);
        clip.kick = max(clip.kick * decay, (_b = music === null || music === void 0 ? void 0 : music.kick) !== null && _b !== void 0 ? _b : 0);
        clip.snare = max(clip.snare * decay, (_c = music === null || music === void 0 ? void 0 : music.snare) !== null && _c !== void 0 ? _c : 0);
        clip.hat = max(clip.hat * decay, (_d = music === null || music === void 0 ? void 0 : music.hat) !== null && _d !== void 0 ? _d : 0);
        var groove = min(1, 1.65 * Math.pow(clip.kick * clip.snare * clip.hat, 1 / 3));
        var fullness = min(1, .24 * (b + m + a) + 1.08 * Math.pow(b * m * a, 1 / 3));
        clip.level += (fullness * (.56 + .64 * groove) - clip.level) * (1 - Math.exp(-beats / 2));
        var length = turns[clip.turn];
        if (beat >= clip.nextTurn + (clip.replay ? 2 * length : 0) && (clip.replay || previous >= clip.nextTurn)) {
            clip.replay = false;
            while (frames.length)
                clip.pool.push(frames.pop());
            clip.nextTurn += 2 * length + 32;
            clip.turn = (clip.turn + 1) % turns.length;
        }
        var leg = turns[clip.turn];
        if (Math.floor(beat / 8) !== Math.floor(previous / 8)) {
            var level = clip.level;
            clip.multiplier = level < .04 ? 0 : level < .22 ? .25 : level < .42 ? .5 :
                level < .7 ? 1 : level < .95 ? 1.5 : 2;
        }
        if (!clip.replay) {
            var position = video.currentTime || 0;
            var delta = position - clip.last;
            if (delta < 0 && Number.isFinite(video.duration))
                delta += video.duration;
            clip.elapsed += max(0, delta);
            clip.last = position;
            var loop = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 4;
            var until = clip.nextTurn - beat;
            var multiple = until <= leg + 8 && !clip.disabled ? min(8 / leg, clip.multiplier) : clip.multiplier;
            var base = loop * tempo / 480;
            var brake = until < .5 && frames.length >= 6 ? max(0, 2 * until) : 1;
            var target = max(.1, min(2.6, base * multiple) * brake);
            var smoothing = beats / (brake < 1 ? .12 : .7);
            var change = (target - clip.rate) * (1 - Math.exp(-smoothing));
            clip.rate += max(-2 * dt, min(2 * dt, change));
            var rate = max(clip.minRate, min(clip.maxRate, clip.rate < .104 ? .1 : clip.rate));
            if (Math.abs(video.playbackRate - rate) > .004 || (rate === .1 && video.playbackRate !== rate)) {
                try {
                    video.playbackRate = rate;
                }
                catch (_g) {
                    if (rate < 1)
                        clip.minRate = max(.25, video.playbackRate);
                    else
                        clip.maxRate = video.playbackRate;
                }
            }
            if (until <= leg && !clip.disabled && clip.multiplier > 0) {
                rememberCheetah(clip, min(video.videoWidth, r < 300 ? 320 : 480));
                if (until <= 0 && frames.length >= 6)
                    clip.replay = true;
            }
        }
    }
    if (still || clip.replay) {
        if (!video.paused)
            video.pause();
    }
    else if (video.paused && !video.error) {
        (_e = video.play()) === null || _e === void 0 ? void 0 : _e.catch(function () { });
    }
    if (!ready)
        return;
    var scale = min(w / video.videoWidth, h / video.videoHeight);
    var width = video.videoWidth * scale, height = video.videoHeight * scale;
    var x = -width / 2, y = -height / 2;
    c.save();
    var motion = clip.elapsed;
    if (clip.replay) {
        var last = frames[frames.length - 1].time;
        var length = turns[clip.turn], phase = clip.beat - clip.nextTurn;
        var rewind = turnProgress(min(phase, 2 * length - phase), length);
        var cursor = last - (last - frames[0].time) * rewind;
        motion -= last - cursor;
        var index = 1;
        while (index < frames.length - 1 && frames[index].time < cursor)
            index++;
        var left = frames[index - 1], right = frames[index];
        c.drawImage(left.image, x, y, width, height);
        c.globalAlpha = max(0, min(1, (cursor - left.time) / (right.time - left.time)));
        c.drawImage(right.image, x, y, width, height);
        c.globalAlpha = 1;
    }
    else
        c.drawImage(video, x, y, width, height);
    var kick = (_f = music === null || music === void 0 ? void 0 : music.kick) !== null && _f !== void 0 ? _f : 0;
    var pulse = min(1, .6 * b + .7 * kick);
    var unit = height / 540;
    c.globalCompositeOperation = 'lighter';
    var mist = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    mist.addColorStop(0, 'rgba(255,255,255,1)');
    mist.addColorStop(.38, 'rgba(255,255,255,.55)');
    mist.addColorStop(.75, 'rgba(255,255,255,.09)');
    mist.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = '#fff';
    for (var i = 0; i < 200; i++) {
        var wake = i >= 144;
        var grain = (i * 67 % 149) / 149;
        var cycle = motion / (1.65 + 1.55 * grain) + i * .618034;
        var age = cycle % 1;
        var seed = i * 137 + Math.floor(cycle) * 71;
        var lift = .5 + .5 * sin(seed * 1.73);
        var source = i % 5 < 2 ? .265 : i % 5 < 4 ? -.105 : -.29;
        var px = wake
            ? -.39 + .031 * sin(seed * 3.1) - age * (.045 + .032 * grain) + .006 * age * sin(seed + age * 8)
            : source + .055 * sin(seed * 3.1) - age * (.12 + .22 * grain) + .014 * age * sin(seed + age * 8);
        var py = .173 + .013 * cos(seed) - (.055 + .135 * lift) * (2 * age - age * age)
            + .012 * age * sin(seed * 2 + age * 9);
        var fade = min(1, age * 9) * (1 - age * age);
        if (i % 7 === 0) {
            var spread = height * (.038 + .074 * age + .017 * grain);
            c.save();
            c.translate(px * width, py * height);
            c.rotate(-.11 + .24 * sin(seed + age * 3));
            c.scale(spread * (wake ? 1.32 : 1.75), spread * (.43 + .44 * age));
            c.globalAlpha = fade * (1 - .65 * age) * (.13 + .06 * pulse) * (wake ? .74 : 1);
            c.fillStyle = mist;
            c.fillRect(-1, -1, 2, 2);
            c.restore();
        }
        c.globalAlpha = fade * (.22 + .39 * grain + .13 * pulse) * (wake ? .78 : 1);
        pearl(c, px * width, py * height, max(.55, unit * (.52 + .92 * grain * grain)));
    }
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'multiply';
    var travel = 18 * seconds + 30 * sin(.2 * seconds) + 8 * sin(.5 * seconds);
    var hue = 173 + travel + 30 * sin(.13 * seconds + .65 * sin(.19 * seconds));
    var span = 195 + 105 * cos(tau * seconds / 96);
    var tint = c.createLinearGradient(x, 0, x + width, 0);
    var light = min(72, 52 + 14 * pulse + 4 * a);
    for (var i = 0; i <= 14; i++)
        tint.addColorStop(i / 14, ink((hue + span * (i / 14 - .5)) % 360, light));
    c.fillStyle = tint;
    c.fillRect(-w / 2, y, w, height);
    c.restore();
};
exports.kineticScenes = [
    { name: 'Cascade', draw: cascade },
    { name: 'Fibre', draw: fibre },
    { name: 'Fjord', draw: fjord },
    { name: 'Comet', draw: comet },
    { name: 'Pulsar', draw: pulsar },
    { name: 'Lace', draw: lace },
    { name: 'Kelp', draw: kelp },
    { name: 'Knot', draw: knot },
    { name: 'Moiré', draw: moire, illusion: true },
    { name: 'Vortex', draw: vortex, illusion: true },
    { name: 'Phantom Gallop', draw: galoppo, illusion: true, freezeFrame: true },
    { name: 'Roulette', draw: roulette, illusion: true },
    { name: 'Parallax', draw: parallax, illusion: true },
    { name: 'Platinum', draw: platinum },
    { name: 'Dunes', draw: dunes },
    { name: 'Chiffon', draw: chiffon },
    { name: 'Orrery', draw: orrery },
    { name: 'Opal', draw: opal },
    { name: 'Monolith', draw: monolith },
    { name: 'Chrysalis', draw: chrysalis },
    { name: 'Cheetah', draw: cheetah, freezeFrame: true }
];

})(modules['./kinetic-scenes.ts']={});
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
var music_ts_1 = require("./music.ts");
var visual_color_ts_1 = require("./visual-color.ts");
var ambient_ts_1 = require("./ambient.ts");
var kinetic_scenes_ts_1 = require("./kinetic-scenes.ts");
var extra_scenes_ts_1 = require("./extra-scenes.ts");
var extraScenes = __spreadArray(__spreadArray([], extra_scenes_ts_1.extraScenes, true), kinetic_scenes_ts_1.kineticScenes, true);
var sin = Math.sin, cos = Math.cos, PI = Math.PI, exp = Math.exp, min = Math.min, max = Math.max;
var tau = PI * 2;
var hueDrift = { degrees: 14, seconds: 36 };
var prism = ['#ac65ff', '#456aff', '#00e8ff', '#22ffa4', '#e6fb49', '#ff8035', '#ff3283'];
function createWarpPalette(report) {
    var hold = function () { return 2 + Math.random() * 6; };
    var fade = 5;
    var start = Math.floor(Math.random() * prism.length), remaining = hold();
    report === null || report === void 0 ? void 0 : report(prism[start]);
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
var rendererNames = __spreadArray(__spreadArray([], originals, true), extraScenes.map(function (effect) { return effect.name; }), true);
exports.scenes = [
    'Prism EQ', 'Spectrum', 'Monolith', 'Cascade',
    'Silk', 'Chiffon', 'Platinum', 'Aurora', 'Fibre',
    'Dunes', 'Caldera', 'Outrun', 'Fjord',
    'Warp', 'Space Traveller', 'Nebula', 'Eclipse', 'Orrery', 'Comet', 'Pulsar',
    'Halo', 'Cathedral', 'Mosaic', 'Chrysalis', 'Lace',
    'Papillon', 'Murmuration', 'Medusa', 'Cheetah', 'Opal', 'Drops', 'Kelp',
    'Tesla', 'Helix', 'Tesseract', 'Knot',
    'Parallax', 'Roulette', 'Phantom Gallop', 'Moiré', 'Vortex'
];
var rendererIds = exports.scenes.map(function (name) { return rendererNames.indexOf(name); });
if (rendererNames.length !== exports.scenes.length || rendererNames.some(function (name) { return exports.scenes.indexOf(name) < 0; })) {
    throw new Error('Scene picker and renderers are out of sync');
}
var palettes = [
    ['#51faff', '#6384ff', '#cc6bff', '#ff658f'],
    ['#37ffba', '#9cfe58', '#ffcd48', '#ff583b'],
    ['#ff436f', '#ff983d', '#fb57fa', '#834fff'],
    ['#ffec99', '#ff8036', '#ff4934', '#ffcb75'],
    ['#54eeff', '#6150ff', '#fe45bb', '#ffab52'],
    ['#74ffef', '#267fff', '#a385ff', '#fb83ec'],
    ['#c5ff57', '#36cc82', '#63fff0', '#f4ffce'],
    ['#80edff', '#3746cd', '#ee89ff', '#ffffff'],
    ['#f5eee4', '#909fb6', '#cfdaec', '#e1c4b8'],
    ['#ff4a96', '#ff7038', '#ffca54', '#fff4cc'],
    ['#6defff', '#416aff', '#ae68ff', '#ffebff']
];
function hueHex(hue, lightness, saturation) {
    if (saturation === void 0) { saturation = .94; }
    var amplitude = saturation * Math.min(lightness, 1 - lightness);
    function channel(offset) {
        var k = (offset + hue / 30) % 12;
        return Math.round(255 * (lightness - amplitude * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
    }
    return '#' + (0x1000000 + channel(0) * 65536 + channel(8) * 256 + channel(4)).toString(16).slice(1);
}
function tesseractPalette(seconds) {
    var shift = seconds * 6 % 360;
    return [hueHex(81 + shift, .67, 1), hueHex(150 + shift, .506, .595), hueHex(174 + shift, .694, 1),
        hueHex(73 + shift, .904, 1), hueHex(255 + shift, .73, 1)];
}
function teslaPalette(seconds) {
    function tone(phase, lightness) {
        return hueHex(274 + 56 * cos(turnTesla + phase), lightness);
    }
    var turnTesla = tau * seconds / 72;
    return [
        tone(PI, .66), tone(1.7, .58), tone(.9, .71), tone(0, .92),
        tone(0, .62), tone(1.55, .62), tone(PI, .61), tone(-.72, .62),
        tone(1.7, .22), tone(2.1, .075), tone(1.95, .15), tone(1.65, .39),
        tone(PI, .85), tone(-.72, .46), tone(0, .83), tone(1.55, .9)
    ];
}
function animate(canvas, index, signal, playing, initialPause, onFailure, tv, rhythm, onInitialColor, limited, volumeSource) {
    var _a, _b, _c;
    if (onFailure === void 0) { onFailure = function () { }; }
    if (tv === void 0) { tv = false; }
    if (limited === void 0) { limited = false; }
    var volumeScale = 1;
    var paused = initialPause;
    var hueTime = 0;
    var ctx = canvas.getContext('2d');
    if (!ctx)
        throw new Error('Canvas unavailable');
    var pixels = limited ? [384 * 216, 512 * 288] : [768 * 432, 960 * 540, 1280 * 720, 1920 * 1080];
    var density = limited ? [.10, .16] : [.25, .45, .7, 1];
    var quality = limited ? 1 : tv ? 2 : 3, slow = 0, fast = 0, stopped = false;
    var renderer = rendererIds[index];
    var scene = renderer - 2;
    var extra = extraScenes[renderer - originals.length];
    var clip = (extra === null || extra === void 0 ? void 0 : extra.name) === 'Cheetah' ? (0, kinetic_scenes_ts_1.attachCheetah)(ctx, refresh, fail) : null;
    var warpPalette = scene === 2 ? createWarpPalette(onInitialColor) : null;
    var warpTempo = 120, warpFlow = .5, warpEnergy = 0;
    var levels = new Float32Array(1024), peaks = new Float32Array(1024);
    var fft = new Float32Array(1024);
    var top = 0, bottom = 0;
    var bins = new Uint8Array(1024);
    var ambient = (0, ambient_ts_1.createAmbient)();
    var drums = { kick: 0, snare: 0, hat: 0, bpm: 120, beat: 0 };
    var analyse = (0, music_ts_1.createMusic)(scene === 0 || (extra === null || extra === void 0 ? void 0 : extra.name) === 'Monolith');
    var haloLight = scene === 0 ? createHaloLight(onInitialColor) : null;
    var silkTint = scene === 1 ? createSilkTint() : null;
    var school = scene === 5 ? createSchool() : null;
    var eclipse = scene === 3 ? createEclipsePath() : null;
    var flight = scene === 9 ? { beats: 0, tempo: 120, bass: 0, mid: 0, high: 0, cells: new Float32Array(13) } : null;
    var swimSpeed = .42, bellPulse = 0;
    var nebula = scene === 8 ? createNebula(tv ? min(960, canvas.clientWidth) : canvas.clientWidth, function () { return density[quality]; }) : null;
    var travel = scene === 7 ? createTraveller(function () { return density[quality]; }, onInitialColor) : null;
    var reduced = typeof matchMedia === 'undefined' ? null : matchMedia('(prefers-reduced-motion: reduce)');
    var painted = false;
    var w = 0, h = 0, frame = 0, last = 0, age = 0, t = 0, lowLevel = 0, midLevel = 0, highLevel = 0, visible = true;
    var stars = Array.from({ length: limited ? 100 : 540 }, function (_, i) { return [i * 2.39996, Math.random(), Math.random()]; });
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
        var _b, _c, _d;
        frame = 0;
        if (!visible || !w || !h) {
            clip === null || clip === void 0 ? void 0 : clip.pause();
            return;
        }
        var still = paused || !!(reduced === null || reduced === void 0 ? void 0 : reduced.matches);
        var meter = signal();
        if (!still)
            frame = requestAnimationFrame(draw);
        var elapsed = now - last;
        if (!still && last && elapsed < (limited ? [80, 62][quality] : tv ? [48, 39, 32, 15][quality] : meter || playing() ? 15 : 32))
            return;
        if (!still && last && !document.hidden) {
            slow = elapsed > (limited ? (quality ? 125 : 190) : tv && quality > 0 ? [100, 80, 60, 30][quality] : 125) ? slow + 1 : 0;
            fast = elapsed < [57, 54, 38, 20][quality] ? fast + 1 : 0;
            if (slow >= 8) {
                if (!tv || quality === 0)
                    return fail();
                quality--;
                slow = fast = 0;
                measure();
            }
            else if (tv && !limited && quality < 3 && fast >= 300) {
                quality++;
                slow = fast = 0;
                measure();
            }
        }
        var sync = meter ? null : rhythm === null || rhythm === void 0 ? void 0 : rhythm();
        var dt = min(limited ? .12 : .05, (now - last) / 1000);
        var colors = scene === 6 ? tesseractPalette(hueTime) : scene === 10 ? teslaPalette(hueTime) : warpPalette ? warpPalette(still ? 0 : dt) : palettes[max(0, scene)];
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
            lowLevel = smooth(lowLevel, band(35, 165, hz));
            midLevel = smooth(midLevel, band(220, 1900, hz));
            highLevel = smooth(highLevel, band(3200, 11000, hz));
        }
        else if (!meter) {
            (_a = ambient(still ? 0 : dt, bins, fft, sync, drums), lowLevel = _a.bass, midLevel = _a.mid, highLevel = _a.high);
        }
        var music = analyse(bins, meter ? meter.context.sampleRate / meter.fftSize : 48000 / 2048, still ? 0 : dt, undefined, undefined, meter ? undefined : drums);
        var bass = min(1, .79 * lowLevel + .49 * music.kick);
        var mid = min(1, .82 * midLevel + .42 * music.snare);
        var high = min(1, .73 * highLevel + .54 * music.hat);
        if (!still) {
            if (flight) {
                flight.tempo += (music.bpm - flight.tempo) * (1 - exp(-dt * 1.6));
                var advance = dt * flight.tempo / 60;
                var error = music.beats - flight.beats - advance;
                flight.beats += advance + dt * max(-.24, min(.24, error * 1.4));
                t += dt * (.58 + .22 * flight.tempo / 120);
                var blend = 1 - exp(-dt * 3);
                flight.bass += (bass - flight.bass) * blend;
                flight.mid += (mid - flight.mid) * blend;
                flight.high += (high - flight.high) * blend;
                for (var i = 0; i < flight.cells.length; i++) {
                    flight.cells[i] += (bins[3 + i * i] / 255 - flight.cells[i]) * blend;
                }
            }
            else if (school) {
                bellPulse += (bass - bellPulse) * (1 - exp(-dt * (bass > bellPulse ? 7 : 3.5)));
                swimSpeed += (music.speed + .2 * lowLevel - swimSpeed) * (1 - exp(-dt * 3));
                t += dt * swimSpeed;
            }
            else if (warpPalette) {
                warpTempo += (music.bpm - warpTempo) * (1 - exp(-dt * .9));
                warpEnergy += (music.energy - warpEnergy) * (1 - exp(-dt * 2));
                warpFlow = .5 + .5 * sin(tau * music.beats / 64);
                t += dt * (warpTempo / 120) * (.42 + 1.35 * warpFlow);
            }
            else
                t += dt * (music.speed + .34 * lowLevel) + intro * dt * 3;
        }
        if (!still)
            hueTime += dt;
        var haloState = haloLight;
        var hue = (extra === null || extra === void 0 ? void 0 : extra.name) === 'Phantom Gallop' ? hueTime * 6 : haloState ? 0 : scene === 6 || scene === 10 || extra || warpPalette || travel || school || scene === 1 ? 0 : hueDrift.degrees * sin(tau * hueTime / hueDrift.seconds);
        if (!limited)
            canvas.style.filter = "hue-rotate(".concat(hue.toFixed(2), "deg)");
        ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, canvas.width / 2, canvas.height / 2);
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = clip ? '#000' : '#04050b';
        ctx.fillRect(-w / 2, -h / 2, w, h);
        var safeW = max(1, w * .92), safeH = max(1, h - top - bottom);
        if (extra) {
            ctx.save();
            ctx.globalAlpha = 1;
            if (extra.name !== 'Opal' && extra.name !== 'Vortex' && extra.name !== 'Moiré')
                ctx.translate(0, (top - bottom) / 2);
            painted = true;
            extra.draw(ctx, w, clip || extra.name === 'Caldera' ? safeH : h, min(safeW, safeH) / 2, t, bass, mid, high, hueTime, still, music);
            ctx.restore();
            return;
        }
        var r = scene === 2 ? Math.hypot(w, h) * .69 : min(h, w) * .34;
        if (travel || nebula) {
            ctx.save();
            if (nebula)
                nebula(ctx, w, h, t, bass, .4 * mid + .6 * music.bands[3], high, colors);
            else
                travel === null || travel === void 0 ? void 0 : travel(ctx, w, h, still ? 0 : dt, music.beats, mid, high);
            ctx.restore();
            return;
        }
        if (haloState) {
            ctx.save();
            ctx.translate(0, (top - bottom) / 2);
            ctx.scale(1 - .62 * intro, 1 - .62 * intro);
            drawHalo(ctx, haloState, safeW, safeH, t, bass, mid, high, hueTime, music.columns, limited ? 80 : quality < 2 ? 112 : 176);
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
            for (var i = 0; i < min(stars.length, 540 * density[quality]); i++) {
                var _e = stars[i], a = _e[0], d = _e[1], s = _e[2];
                var depth = (d + t * (scene === 2 ? .18 : .023)) % 1;
                var distance = depth * depth * Math.hypot(w, h) * .55 + min(w, h) * .1;
                var size = (.35 + s * 1.45) * (1 + (warpPalette ? warpEnergy : (_b = flight === null || flight === void 0 ? void 0 : flight.high) !== null && _b !== void 0 ? _b : high));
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
            if (scene === 6) {
                try {
                    var player = volumeSource === null || volumeSource === void 0 ? void 0 : volumeSource();
                    var volume = ((_c = player === null || player === void 0 ? void 0 : player.isMuted) === null || _c === void 0 ? void 0 : _c.call(player)) ? 0 : (_d = player === null || player === void 0 ? void 0 : player.getVolume) === null || _d === void 0 ? void 0 : _d.call(player);
                    if (typeof volume === 'number' && Number.isFinite(volume))
                        volumeScale = max(0, min(1, volume / 75));
                }
                catch (_f) { }
                if (!volumeScale)
                    return;
            }
            ctx.save();
            var bounds = [[1, 1], [1, 1.15], [1.04, 1.21], [1.28, 1.28], [1, 1], [1.81, 1.55], [1.55, 1.27], [1, 1]];
            var _g = bounds[scene - 3], rx = _g[0], ry = _g[1];
            var unit = scene === 4 ? h / 2 :
                min(safeW / (2 * rx), safeH / (2 * ry));
            ctx.scale(unit * volumeScale, unit * volumeScale);
            if (school)
                school(ctx, safeW / unit, safeH / unit, unit * canvas.width / w, still ? 0 : dt, t, bellPulse, mid, high, colors, bins);
            else if (flight)
                drawScene(ctx, scene, safeW / unit, safeH / unit, t, flight.bass, flight.mid, flight.high, colors, bins, 174, 0, flight);
            else
                drawScene(ctx, scene, (immersive ? w : safeW) / unit, (immersive ? h : safeH) / unit, t, bass, mid, high, colors, bins, 174, eclipse === null || eclipse === void 0 ? void 0 : eclipse(hueTime));
            ctx.restore();
            return;
        }
        var layers = 80, steps = w < 540 ? 144 : 200;
        for (var j = 0; j < layers; j++) {
            var mix = j % 4 === 0 ? 1 : j % 2 === 0 ? min(1, warpFlow * 2) : max(0, warpFlow * 2 - 1);
            if (mix < .001)
                continue;
            var opacity = mix * mix * (3 - 2 * mix);
            var z = (j / layers + t * .16) % 1;
            ctx.beginPath();
            for (var i = 0; i <= steps; i++) {
                var a = i / steps * tau;
                var radius = r * (.055 + (.97 + .08 * warpEnergy) * Math.pow(z, 2)) * (1 + .115 * cos(6 * a + t + z * 6) + warpEnergy * .06);
                var angle = a + z * 2 - t * .4;
                ctx.lineTo(radius * cos(angle) + w * .12 * (1 - z) * sin(z * 5 + t), radius * sin(angle) + h * .13 * (1 - z) * cos(z * 4 + t));
            }
            ctx.closePath();
            ctx.globalAlpha = min(1, z * 10, (1 - z) * 6) * .8 * opacity;
            ctx.lineWidth = .6 + z * z * 2;
            ctx.stroke();
            if (j % 5 === 0) {
                ctx.globalAlpha *= .16;
                ctx.lineWidth = 6 + warpEnergy * 8;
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
        painted = false;
        w = canvas.clientWidth;
        h = canvas.clientHeight;
        if (limited) {
            var ratio = min(1, 640 / max(w, 1), 360 / max(h, 1));
            w = Math.round(w * ratio);
            h = Math.round(h * ratio);
        }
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
    var resize = limited || typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(resizeCanvas);
    var visibility = limited || typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(function (_a) {
        var entry = _a[0];
        visible = entry.isIntersecting;
        refresh();
    });
    function destroy() {
        var _a;
        stopped = true;
        clip === null || clip === void 0 ? void 0 : clip.destroy();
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
                clip === null || clip === void 0 ? void 0 : clip.pause();
            if (value && extra && 'freezeFrame' in extra && extra.freezeFrame) {
                if (painted)
                    cancelAnimationFrame(frame);
                return;
            }
            if (value && !(extra && 'illusion' in extra && extra.illusion))
                cancelAnimationFrame(frame);
            else
                refresh();
        },
        destroy: destroy
    };
}
function createNebula(width, density) {
    var grid = new Float32Array(65536);
    for (var i = 0; i < grid.length; i++)
        grid[i] = Math.random() - .5;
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
            var flux = fall * (.055 + .84 * Math.pow(arm, 3) + .18 * arm) * exp(1.95 * f);
            var bulge = exp(-r * 4.8);
            var emission = Math.pow(max(0, sin(phase + 2 * f + 3 * r)), 6) * max(0, f + .15);
            var light = flux / (1 + .67 * flux) + .035 * fall / (1 + 2 * flux);
            g.data[k] = light * (120 + 205 * bulge + 78 * emission);
            g.data[k + 1] = light * (138 + 133 * bulge - 12 * emission);
            g.data[k + 2] = light * (173 + 61 * bulge - 19 * emission);
            g.data[k + 3] = 255;
            var copper = .5 + .5 * sin(phase + 3 * f + 4 * r);
            m.data[k] = light * (103 + 73 * copper + 176 * bulge);
            m.data[k + 1] = light * (157 - 25 * copper + 123 * bulge);
            m.data[k + 2] = light * (170 - 42 * copper + 77 * bulge);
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
        c.scale(1, .74 + .045 * sin(t * .32) + .135 * mid);
        c.rotate(t * .115);
        c.globalCompositeOperation = 'lighter';
        var tint = .5 - .5 * cos(t * .17), brightness = .82 + .08 * mid;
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
            var blink = .51 + .24 * sin(phase + t * (1 + s * 2));
            var size = (.55 + Math.pow(s, 5) * 1.45 + high * .32) / unit;
            if (s > .98)
                flare(x, y, .012 + .016 * high, p[2], blink * .72);
            c.fillStyle = s > .75 ? p[0] : p[2];
            c.globalAlpha = blink;
            c.fillRect(x, y, size, size);
        }
        c.restore();
        c.rotate(-t * .115);
        flare(0, 0, .31 + .10 * bass, p[3], .16);
        flare(0, 0, .092 + .04 * bass, p[0], .48);
        c.scale(1, .028);
        flare(0, 0, .42 + .22 * high, p[0], .14);
    };
}
function createTraveller(density, report) {
    var field = Array.from({ length: 1000 }, function (_, i) {
        var a = i * 2.399963;
        return { x: cos(a), y: sin(a), depth: Math.random(), size: Math.random() };
    });
    var duration = function () { return 32 + 16 * Math.floor(Math.random() * 3); };
    var hue = Math.random() * 360;
    report === null || report === void 0 ? void 0 : report('hsl(' + hue + ',76%,80%)');
    var distance = 0, start = 1, span = duration(), accelerating = true, voice = 0, lightLevel = 0;
    return function (c, w, h, dt, beat, mid, high) {
        while (beat >= start + span) {
            start += span;
            span = duration();
            accelerating = !accelerating;
        }
        var progress = max(0, beat - start) / span;
        var speed = .62 + (accelerating ? -.44 : .44) * cos(PI * progress);
        var blend = 1 - exp(-dt * 2.5);
        voice += (mid - voice) * blend;
        lightLevel += (high - lightLevel) * blend;
        distance = (distance + speed * dt) % 1;
        hue = (hue + dt * 5) % 360;
        var spread = 22 + speed * 10;
        var tint = function (offset, saturation, luminance, alpha) {
            if (alpha === void 0) { alpha = 1; }
            return 'hsla(' + (hue + offset * spread + 360) % 360 + ',' + saturation + '%,' + luminance + '%,' + alpha + ')';
        };
        var trails = [tint(-1, 68, 70), tint(0, 76, 80), tint(1, 72, 67),
            tint(.45, 65, 76), tint(-.25, 44, 92)];
        c.globalCompositeOperation = 'lighter';
        var radius = min(w, h) * .56;
        var light = c.createRadialGradient(0, 0, 0, 0, 0, radius);
        light.addColorStop(0, tint(-.25, 48, 96));
        light.addColorStop(.014, tint(0, 78, 80, .74));
        light.addColorStop(.08, tint(.45, 72, 55, .45));
        light.addColorStop(.36, tint(1, 60, 36, .16));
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
            var tail = max(0, u - speed * (.045 + .08 * size + .085 * voice));
            var r = 1.55 * near * u / (1 + near - u);
            var back = 1.55 * near * tail / (1 + near - tail);
            var width = (.55 + size * u * 1.65) / min(w, h) * 2;
            c.beginPath();
            c.moveTo(x * back, y * back);
            c.lineTo(x * r, y * r);
            c.strokeStyle = trails[i % trails.length];
            var alpha = min(1, u * 7) * min(1, .25 + .55 * size + .24 * lightLevel);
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
function createHaloLight(report) {
    var light = document.createElement('canvas');
    var palette = ['#00eaff', '#1760ff', '#912aff', '#ff1945', '#ff8200', '#ffed00', '#00ff63'];
    report === null || report === void 0 ? void 0 : report(palette[0]);
    return { light: light, colors: palette, dirty: true };
}
function drawHalo(c, state, w, h, t, bass, mid, high, seconds, columns, count) {
    var radius = min(w, h) * (.156 + .011 * bass + .003 * sin(t * 1.6));
    var rotation = t * .21;
    var phase = rotation - seconds * tau / 22.5;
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
    c.save();
    c.lineCap = 'round';
    var width = 4.65 / count;
    for (var layer = 0; layer < 2; layer++) {
        c.beginPath();
        for (var i = 0; i < count; i++) {
            var u = Math.abs(2 * i / count - 1) * (columns.length - 1);
            var k = Math.floor(u);
            var level = min(1, columns[k] + (u - k) * (columns[min(k + 1, columns.length - 1)] - columns[k]));
            var angle = rotation + tau * i / count;
            var x = cos(angle), y = sin(angle);
            var tip = 1.18 + 1.50 * level;
            var start = layer ? tip + .078 : 1.115;
            var end = layer ? start + .016 + .035 * high : tip;
            c.moveTo(start * x, start * y);
            c.lineTo(end * x, end * y);
        }
        c.lineWidth = width * (layer ? .78 : 1);
        c.globalAlpha = layer ? .68 + .32 * high : .86;
        c.stroke();
        if (!layer) {
            c.lineWidth = width * 2.7;
            c.globalAlpha = .105 + .065 * bass;
            c.stroke();
            c.strokeStyle = 'white';
            c.lineWidth = width * .22;
            c.globalAlpha = .24 + .24 * mid;
            c.stroke();
            c.strokeStyle = haloSpectrum(c, phase, colors);
        }
    }
    c.restore();
    c.save();
    c.lineJoin = 'round';
    for (var j = 1; j <= 3; j++) {
        var time = t - j * .38;
        var spread = .118 + .012 * sin(time * 1.6) + .012 * bass;
        var blur = .014 * j * j + .012;
        c.beginPath();
        for (var i = 0; i < 180; i++) {
            var a = i * tau / 180;
            var wave = sin(3 * a - time * 1.3 + 2) + .44 * sin(7 * a + time * 1.7 - 3);
            var veil = .5 + .5 * cos(2 * a + time * .71 + 1);
            var d = 1 - j * spread + (.022 + .048 * mid) * wave * veil;
            c.lineTo(d * cos(a), d * sin(a));
        }
        c.closePath();
        for (var k = 1; k <= 8; k++) {
            c.lineWidth = max(1 / radius, blur * k / 4);
            c.globalAlpha = (.52 + .16 * high) * (Math.pow(.64, (j - 1))) * (9 - k) / 36;
            c.stroke();
        }
    }
    c.restore();
    var steps = 360;
    for (var j = 0; j < 20; j++) {
        var v = j / 19;
        c.beginPath();
        for (var i = 0; i < steps; i++) {
            var a = i * tau / steps;
            var wave = sin(3 * a - t * 1.3 + v * 4) + .44 * sin(7 * a + t * 1.7 - v * 6);
            var veil = .5 + .5 * cos(2 * a + t * .71 + v * 2);
            var r = 1 + (.014 + .028 * mid) * wave * veil * sin(PI * v);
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
        return 18 + 12 * (split ? fade : 1 - fade);
    };
}
function drawSilk(c, w, h, t, bass, mid, high, colorSeconds, separation) {
    var x = w * .5, y = h * (.293 + .046 * bass), time = t * .38;
    var hue = 185 + 360 * (colorSeconds % 120) / 120;
    var threads = min(176, max(72, Math.ceil(h * .4 * 2 / 3)));
    for (var layer = 0; layer < 3; layer++) {
        var a = time + layer * tau / 3, sign = layer === 1 ? -1 : 1;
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
function createEclipsePath() {
    var approach = 24, hold = 14;
    var departure = approach + hold, reach = 0, leg = 0;
    return function (seconds) {
        if (seconds < approach)
            return .5 + .5 * cos(PI * seconds / approach);
        if (seconds < departure)
            return 0;
        if (!leg) {
            reach = .1 + .65 * Math.random();
            leg = 8 + 16 * reach;
        }
        var elapsed = seconds - departure;
        if (elapsed >= 2 * leg) {
            departure += 2 * leg + hold;
            leg = 0;
            return 0;
        }
        return reach * (.5 - .5 * cos(PI * elapsed / leg));
    };
}
function drawScene(c, scene, w, h, t, bass, mid, high, p, bins, medusaHue, excursion, flight) {
    if (medusaHue === void 0) { medusaHue = 174; }
    if (excursion === void 0) { excursion = 0; }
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
        var tilt = -.63 + .14 * sin(t * .31);
        c.rotate(tilt);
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
            var length = (.08 + .21 * x * x + .17 * plume + .05 * bass) * (.73 + .27 * sin(i * 73));
            var curl = .13 * sin(5 * a + t * .38);
            c.beginPath();
            c.moveTo(sun * x, sun * y);
            for (var k = 1; k <= 8; k++) {
                var u = k / 8, r = sun + length * u, bend = curl * u * u;
                c.lineTo(r * x - y * bend, r * y + x * bend);
            }
            stroke((.018 + .024 * mid) * (.6 + .4 * sin(i * 31)), .005 + .006 * plume);
        }
        for (var j = 0; j < 3; j++) {
            var cycle = t / (13 + j * 3.7) + .22 + j * .36;
            var event = Math.floor(cycle), seed = event * 17 + j * 31;
            var age = (cycle - event) / (.46 + .17 * sin(seed + 1));
            if (age >= 1)
                continue;
            var life = sin(PI * age), size = Math.pow((.5 + .5 * cos(seed + 1.6)), 2);
            var rise = (.055 + .16 * size) * life * (1 + .15 * mid);
            var width = .018 + .035 * size, drift = .032 * sin(seed + age * PI) * life;
            c.save();
            c.rotate(j * 2.4 + event * 3.88 + .035 * sin(t * .4 + j));
            c.beginPath();
            c.moveTo(.607, -width);
            c.bezierCurveTo(sun + rise, drift - 2 * width, sun + rise * .83, drift + 2 * width, .607, width);
            c.strokeStyle = '#ff3216';
            stroke(.27 * life, .016 + .013 * size);
            c.strokeStyle = '#ff8652';
            stroke(.82 * life, .003 + .003 * size);
            c.restore();
        }
        c.fillStyle = '#fff9de';
        c.globalAlpha = 1;
        c.beginPath();
        c.arc(0, 0, sun, 0, tau);
        c.fill();
        c.globalCompositeOperation = 'source-over';
        c.fillStyle = '#030207';
        var travel = (sun + moon) * excursion;
        var contact = exp(-6 * excursion);
        c.beginPath();
        c.arc(-travel * cos(tilt) - offset * contact, travel * sin(tilt), moon, 0, tau);
        c.fill();
        c.globalCompositeOperation = 'lighter';
        c.strokeStyle = '#fff1bd';
        stroke(.08 + .76 * contact, .004);
        stroke(.18 * contact, .018);
        var flare = (.25 + offset * 7 + .25 * high) * contact;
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
        var size = .68 + .16 * sin(t * 2) + bass * .09;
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
                c.lineTo(x * (1 - u * .77) + u * ((.18 + .16 * mid) * sin(u * 7 - t * 2) + .085 * cos(a + u * 16 - t * 3)), .08 * sin(a) + u * (1.25 - .43 * Math.abs(x) + .11 * sin(j * 33)));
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
                    var color = bridge ? p[2] : i & 8 ? p[0] : p[4];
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
    else if (scene === 9 && flight) {
        var phase = flight.beats * tau / 4;
        var beat = phase - .24 * sin(phase);
        var bank = .052 * cos(t * .62) + .016 * cos(t * 1.37);
        c.lineCap = 'round';
        c.translate(.12 * sin(t * .62) + .025 * sin(t * 1.37), .055 * sin(t * .83) + .022 * sin(beat - .6));
        c.rotate(bank);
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
                var flap = .5 + .5 * cos(beat - (upper ? 0 : .44) - side * bank);
                c.scale(.72 + .27 * flap + .035 * bass, 1);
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
                    var power = flight.cells[i];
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
        var _k = typeof c.getTransform === 'function' ? c.getTransform() :
            { a: c.canvas.width / w, d: c.canvas.height / h, e: c.canvas.width / 2, f: c.canvas.height / 2 }, sx = _k.a, sy = _k.d, cx = _k.e, cy = _k.f;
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
