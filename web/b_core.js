function startGame(THREE){
/* ============================================================
   1. HELPERS, SETTINGS, SAVE DATA
   ============================================================ */
const T = THREE, V3 = T.Vector3, PI = Math.PI;
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const rand = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const pick = a => a[Math.random() * a.length | 0];
const wrap = a => { a = (a + PI) % (2 * PI); return a < 0 ? a + PI : a - PI; };
const smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const dist2 = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
// Seeded random so every level looks the same on every phone
function seeded(s){ return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

const TOUCH = matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && !matchMedia('(pointer: fine)').matches);

// Each preset trades sharpness, shadows and particles for frame rate
const QUALITY = {
  low:    { scale: .75, normal: false, shadow: 0,    rain: 380,  ash: 60,  env: false, lamps: 1, decals: 24, parts: .5 },
  medium: { scale: .85, normal: true, shadow: 1024, rain: 900,  ash: 150, env: true,  lamps: 3, decals: 48, parts: .8 },
  high:   { scale: 1, normal: true, shadow: 2048, rain: 1700, ash: 300, env: true,  lamps: 4, decals: 90, parts: 1 }
};
function guessQuality(){
  if (!TOUCH) return 'high';
  // entry-level phone GPUs start on Low: PowerVR (Infinix Hot 60 has a BXM-8-256), small Mali and Adreno parts
  try { const g = document.createElement('canvas').getContext('webgl'), x = g.getExtension('WEBGL_debug_renderer_info'), n = String(g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER)); const lose = g.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext(); if (/PowerVR|IMG|BXM|Mali-(T|G3|G5[1-7])|Adreno.* (4|5|60|61)\d/i.test(n)) return 'low'; } catch (e) {}
  const mem = navigator.deviceMemory || 4, cores = navigator.hardwareConcurrency || 4;
  return mem <= 3 || cores <= 4 ? 'low' : 'medium';
}
const store = {
  get(k, d){ try { return Object.assign(d, JSON.parse(localStorage.getItem(k) || '{}')); } catch (e) { return d; } },
  set(k, v){ try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
};
const opt = store.get('blackwatch.settings.v1', { q: guessQuality(), sens: 1, ads: .8, vol: .8, bri: 1, auto: TOUCH ? 1 : 0, assist: 1, fps: 0, diff: 1 });
const save = store.get('blackwatch.progress.v1', { unlocked: 0, best: {} });
if (!QUALITY[opt.q]) opt.q = 'medium';
const DIFF = [{ dmg: .55, react: 1.45, name: 'Recruit' }, { dmg: 1, react: 1, name: 'Regular' }, { dmg: 1.5, react: .75, name: 'Veteran' }];

/* ============================================================
   2. SOUND: everything is synthesised with the Web Audio API
   ============================================================ */
const snd = {
  ctx: null, master: null, noise: null, amb: null, heat: 0, next: 0, beat: 0,
  init(){
    if (this.ctx) { if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try {
      const c = this.ctx = new AC();
      this.master = c.createGain(); this.master.gain.value = opt.vol;
      const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5;
      this.master.connect(comp); comp.connect(c.destination);
      // a short feedback delay stands in for echo; far cheaper than convolution
      this.echo = c.createGain(); this.echo.gain.value = .22;
      const d = c.createDelay(.5), f = c.createBiquadFilter(), g = c.createGain();
      d.delayTime.value = .13; f.type = 'lowpass'; f.frequency.value = 1500; g.gain.value = .42;
      this.echo.connect(d); d.connect(f); f.connect(g); g.connect(d); f.connect(this.master);
      const b = this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), a = b.getChannelData(0);
      for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;
      if (this.wantAmb) this.ambience(this.wantAmb);
      c.resume && c.resume().catch(() => {});
    } catch (e) { this.ctx = null; }
  },
  // where a sound sits relative to the listener: volume and left/right pan
  place(p, range){
    if (!p) return { v: 1, pan: 0 };
    const dx = p.x - player.pos.x, dz = p.z - player.pos.z, d = Math.hypot(dx, dz);
    const a = Math.atan2(-dx, -dz) - player.yaw;
    return { v: clamp(1 - d / range, 0, 1) ** 1.6, pan: clamp(-Math.sin(a) * Math.min(d / 4, 1), -1, 1) * .8 };
  },
  out(v, pan, wet){
    const c = this.ctx, g = c.createGain(); g.gain.value = v;
    let end = g;
    if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p); end = p; }
    end.connect(this.master); if (wet) end.connect(this.echo);
    return g;
  },
  hiss(o, t, dur, type, f0, f1, vol, q = .8){
    const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(f1, 20), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
    s.connect(f); f.connect(g); g.connect(o); s.start(t, Math.random() * 1.5, dur + .02);
  },
  tone(o, t, dur, type, f0, f1, vol){
    const c = this.ctx, s = c.createOscillator(), g = c.createGain();
    s.type = type; s.frequency.setValueAtTime(f0, t); s.frequency.exponentialRampToValueAtTime(Math.max(f1, 1), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
    s.connect(g); g.connect(o); s.start(t); s.stop(t + dur + .02);
  },
  play(name, pos, k = 1){
    const c = this.ctx; if (!c || c.state !== 'running' || opt.vol <= 0) return;
    const far = { shot: 95, heavy: 120, boom: 140, supp: 26, step: 13, alert: 40, hitw: 22, hitm: 24 }[name] || 34;
    const w = this.place(pos, far); if (w.v < .012) return;
    const t = c.currentTime + .001, r = rand(.94, 1.06), wet = name === 'shot' || name === 'heavy' || name === 'boom';
    const o = this.out(w.v * k, w.pan, wet);
    switch (name) {
      case 'shot':
        this.hiss(o, t, .05, 'highpass', 2600 * r, 900, .8); this.hiss(o, t, .22, 'lowpass', 2700 * r, 220, .75);
        this.tone(o, t, .13, 'triangle', 175 * r, 42, .85); break;
      case 'heavy':
        this.hiss(o, t, .26, 'lowpass', 1800 * r, 120, .9); this.tone(o, t, .2, 'sawtooth', 120 * r, 30, .6); break;
      case 'supp':
        this.hiss(o, t, .07, 'bandpass', 1500 * r, 500, .8, 1.1); this.hiss(o, t + .035, .04, 'highpass', 3600, 2500, .16);
        this.tone(o, t, .05, 'sine', 210 * r, 80, .4); break;
      case 'shell': for (let i = 0; i < 3; i++) this.tone(o, t + .32 + i * .07 * r, .05, 'sine', 4200 * r - i * 350, 3300, .06 / (i + 1)); break;
      case 'click': this.hiss(o, t, .03, 'bandpass', 2700 * r, 1700, .55, 3); this.tone(o, t, .025, 'square', 900, 400, .1); break;
      case 'mag': this.hiss(o, t, .07, 'bandpass', 900 * r, 480, .8, 2); this.tone(o, t + .02, .05, 'triangle', 240, 110, .35); break;
      case 'bolt': this.hiss(o, t, .05, 'bandpass', 2100, 1300, .6, 2.5); this.hiss(o, t + .09, .05, 'bandpass', 1500, 2500, .7, 2.5); break;
      case 'dry': this.hiss(o, t, .02, 'highpass', 3500, 3000, .35); break;
      case 'step': this.hiss(o, t, .08, 'lowpass', level && level.wet ? 1300 : 700, 160, .26); break;
      case 'hitw': this.hiss(o, t, .06, 'bandpass', rand(1500, 3200), 700, .32, 1.5); break;
      case 'hitm': this.tone(o, t, .1, 'triangle', rand(1700, 2600), 800, .2); this.hiss(o, t, .04, 'highpass', 4200, 2000, .22); break;
      case 'whiz': this.hiss(o, t, .11, 'bandpass', 3800 * r, 1100, .3, 5); break;
      case 'mark': this.hiss(o, t, .025, 'highpass', 5200, 4200, .35); this.tone(o, t, .03, 'square', 1900, 1500, .06); break;
      case 'kill': this.tone(o, t, .07, 'square', 1250, 850, .1); this.tone(o, t + .06, .1, 'square', 760, 500, .1); break;
      case 'hurt': this.hiss(o, t, .12, 'lowpass', 700, 160, .7); this.tone(o, t, .14, 'sine', 150, 58, .6); break;
      case 'beat': this.tone(o, t, .12, 'sine', 62, 40, .7); this.tone(o, t + .17, .12, 'sine', 56, 38, .5); break;
      case 'radio': this.hiss(o, t, .13, 'bandpass', 2300, 1800, .22, 1.2); this.tone(o, t + .02, .06, 'square', 1240, 1240, .055); this.tone(o, t + .1, .05, 'square', 1660, 1660, .05); break;
      case 'over': this.hiss(o, t, .16, 'bandpass', 1900, 1500, .15, 1); this.tone(o, t + .02, .05, 'square', 920, 920, .045); break;
      case 'glitch': for (let i = 0; i < 7; i++) this.hiss(o, t + i * .07, .05, 'bandpass', rand(500, 4000), rand(500, 4000), .32, 3); break;
      case 'alert': this.tone(o, t, .09, 'sawtooth', 340 * r, 430, .22); this.tone(o, t + .1, .16, 'sawtooth', 460 * r, 260, .22); break;
      case 'spot': this.tone(o, t, .22, 'sine', 640, 880, .14); break;
      case 'beep': this.tone(o, t, .07, 'square', 1050, 1050, .07); break;
      case 'done': [660, 880, 1320].forEach((f, i) => this.tone(o, t + i * .09, .16, 'triangle', f, f, .17)); break;
      case 'pin': this.tone(o, t, .06, 'triangle', 2700, 1900, .2); this.hiss(o, t + .06, .05, 'highpass', 3000, 2500, .25); break;
      case 'bounce': this.tone(o, t, .06, 'triangle', 620 * r, 320, .28); break;
      case 'pickup': this.tone(o, t, .06, 'triangle', 520, 780, .24); this.hiss(o, t, .05, 'bandpass', 1700, 1200, .25, 2); break;
      case 'boom':
        this.hiss(o, t, 1.3, 'lowpass', 1500, 55, 1.4); this.hiss(o, t, .12, 'highpass', 1500, 500, .7); this.tone(o, t, .7, 'sine', 105, 22, 1.3); break;
      case 'spin': this.tone(o, t, .7, 'sawtooth', 70, 270, .22); break;
      case 'vent': this.hiss(o, t, 1.1, 'highpass', 2100, 4200, .3); break;
      case 'door': this.hiss(o, t, 1.5, 'lowpass', 400, 130, .8); this.tone(o, t, 1.4, 'sawtooth', 58, 42, .32); break;
      case 'thunder': this.hiss(o, t, 3.2, 'lowpass', 260, 45, 1.1); break;
      case 'horn': this.tone(o, t, .5, 'sawtooth', 390, 390, .1); this.tone(o, t + .55, .5, 'sawtooth', 310, 310, .1); break;
    }
  },
  // story cues named in CAMPAIGN_DATA are built from the same few parts
  cue(name){
    const c = this.ctx; if (!name || !c || c.state !== 'running' || opt.vol <= 0) return; const t = c.currentTime + .01, o = this.out(1, 0, true), beeps = (n, gap, f, v, type = 'square') => { for (let i = 0; i < n; i++) this.tone(o, t + i * gap, gap * .55, type, f, f, v); };
    switch (name) {
      case 'radio_static_cut': case 'shortwave_static_lock': this.play('glitch'); this.tone(o, t + .5, .5, 'sine', 300, 1100, .06); break;
      case 'alarm_klaxon': case 'klaxon_urgent': for (let i = 0; i < 3; i++) { this.tone(o, t + i * .9, .42, 'sawtooth', 390, 400, .11); this.tone(o, t + i * .9 + .45, .4, 'sawtooth', 300, 295, .11); } break;
      case 'uav_lock_tone': beeps(8, .11, 1500, .06); break;
      case 'missile_whistle': this.tone(o, t, 2.4, 'sine', 2300, 420, .1); this.hiss(o, t, 2.4, 'bandpass', 3000, 700, .12, 2); break;
      case 'audio_log_beep': beeps(2, .16, 880, .08, 'triangle'); this.hiss(o, t + .3, .5, 'highpass', 3000, 2000, .05); break;
      case 'pa_feedback': this.tone(o, t, .9, 'sine', 1900, 2350, .07); this.hiss(o, t, .3, 'bandpass', 1200, 900, .16); break;
      case 'pa_echo': this.tone(o, t, .35, 'triangle', 520, 515, .13); this.tone(o, t + .32, .5, 'triangle', 390, 388, .13); break;
      case 'glass_shatter_shot': this.play('shot', null, .6); for (let i = 0; i < 9; i++) this.tone(o, t + .06 + Math.random() * .5, .12, 'triangle', rand(2600, 6000), 2200, .06); this.hiss(o, t + .04, .4, 'highpass', 5200, 3200, .3); break;
      case 'distant_gunfire_radio': for (let i = 0; i < 9; i++) this.hiss(o, t + i * .13 + (i > 4 ? .3 : 0), .08, 'bandpass', 1500, 700, .2, 1.4); break;
      case 'breach_explosion_flatline': this.hiss(o, t, 1.1, 'lowpass', 900, 60, .8); setTimeout(() => this.ctx && this.tone(this.out(1, 0), this.ctx.currentTime, 3.2, 'sine', 980, 980, .07), 6200); break;
      case 'heavy_elevator_thud': this.tone(o, t, .6, 'sine', 80, 26, 1); this.hiss(o, t, .7, 'lowpass', 500, 80, .8); break;
      case 'helmet_vocoder': this.tone(o, t, .8, 'sawtooth', 70, 62, .12); this.tone(o, t, .8, 'square', 141, 120, .05); break;
      case 'smoke_hiss': this.hiss(o, t, 1.6, 'highpass', 2600, 4600, .3); break;
      case 'broadcast_chime': [523, 659, 784].forEach((f, i) => this.tone(o, t + i * .17, .5, 'triangle', f, f, .14)); break;
    }
  },
  ambience(kind){
    this.wantAmb = kind;
    const c = this.ctx; if (!c) return;
    if (this.amb) { const a = this.amb; a.g.gain.linearRampToValueAtTime(0, c.currentTime + .6); setTimeout(() => a.src.forEach(s => { try { s.stop(); } catch (e) {} }), 900); this.amb = null; }
    if (!kind) return;
    const g = c.createGain(), src = []; g.gain.value = 0; g.gain.linearRampToValueAtTime(1, c.currentTime + 1.5); g.connect(this.master);
    const bed = (type, f, v, q = .6) => { const s = c.createBufferSource(), b = c.createBiquadFilter(), a = c.createGain(); s.buffer = this.noise; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; a.gain.value = v; s.connect(b); b.connect(a); a.connect(g); s.start(); src.push(s); };
    const hum = (type, f, v) => { const s = c.createOscillator(), a = c.createGain(); s.type = type; s.frequency.value = f; a.gain.value = v; s.connect(a); a.connect(g); s.start(); src.push(s); };
    if (kind === 'rain') { bed('bandpass', 2500, .055); bed('lowpass', 420, .07); }
    if (kind === 'storm') { bed('bandpass', 2300, .05); bed('lowpass', 300, .16); bed('bandpass', 480, .05, 1.4); }
    if (kind === 'forest') { bed('lowpass', 420, .05); bed('bandpass', 1300, .012, 1.4); }
    if (kind === 'city') { bed('lowpass', 260, .12); bed('bandpass', 700, .012, 2); }
    if (kind === 'vault') { bed('lowpass', 150, .16); hum('sawtooth', 49, .012); hum('sine', 98, .03); }
    this.amb = { g, src };
  },
  // sparse generative score: a low pulse that thickens as the fight heats up
  music(dt, on){
    const c = this.ctx; if (!c || c.state !== 'running') return;
    if (!on) { this.next = 0; return; }
    if (this.next < c.currentTime) this.next = c.currentTime + .05;
    while (this.next < c.currentTime + .12) {
      const t = this.next, i = this.beat++, h = this.heat, step = lerp(.34, .2, h);
      const o = this.out(1, 0, true), root = 55 * [1, 1, 1.189, .891][(i >> 5) % 4];
      if (h > .1 && i % 2 === 0) this.tone(o, t, .17, 'sawtooth', root * (i % 8 === 6 ? 1.5 : 1), root, .05 * h + .012);
      if (h > .35 && i % 4 === 0) this.tone(o, t, .22, 'sine', 95, 34, .34 * h);
      if (h > .55 && i % 2) this.hiss(o, t, .04, 'highpass', 6000, 5000, .035 * h);
      if (i % 32 === 0) { this.tone(o, t, step * 26, 'triangle', root * 2, root * 2, .026); this.tone(o, t, step * 26, 'triangle', root * 2.997, root * 2.997, .014); }
      this.next += step;
    }
  }
};

/* ============================================================
   3. RENDERER, PROCEDURAL TEXTURES AND MATERIALS
   ============================================================ */
const canvas = $('gl');
const renderer = new T.WebGLRenderer({ canvas, antialias: opt.q !== 'low', powerPreference: 'high-performance', stencil: false });
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.outputColorSpace = T.SRGBColorSpace;
renderer.shadowMap.type = T.PCFShadowMap;
renderer.autoClear = false;
renderer.info.autoReset = false;

const scene = new T.Scene(), camera = new T.PerspectiveCamera(74, 2, .06, 420);
scene.add(camera);
const hemi = new T.HemisphereLight(0xffffff, 0x333333, 1), sun = new T.DirectionalLight(0xffffff, 1);
sun.shadow.bias = -.0006; sun.shadow.normalBias = .04;
scene.add(hemi, sun, sun.target);
// a fixed pool of point lights: moving them is free, adding them recompiles shaders
const lampPool = [], blast = new T.PointLight(0xffb060, 0, 26, 1.8);
scene.add(blast);
for (let i = 0; i < 4; i++) { const l = new T.PointLight(0xffffff, 0, 18, 1.7); lampPool.push(l); scene.add(l); }

// tileable layered noise, the base of every surface below
function noise(size, cells, oct, seed){
  const out = new Float32Array(size * size); let amp = 1, tot = 0;
  for (let o = 0; o < oct; o++, amp *= .5, cells *= 2) {
    const R = seeded(seed + o * 77), g = new Float32Array(cells * cells); for (let i = 0; i < g.length; i++) g[i] = R();
    tot += amp;
    for (let y = 0; y < size; y++) { const fy = y / size * cells, y0 = fy | 0, y1 = (y0 + 1) % cells; let ty = fy - y0; ty = ty * ty * (3 - 2 * ty);
      for (let x = 0; x < size; x++) { const fx = x / size * cells, x0 = fx | 0, x1 = (x0 + 1) % cells; let tx = fx - x0; tx = tx * tx * (3 - 2 * tx);
        out[y * size + x] += amp * lerp(lerp(g[y0 * cells + x0], g[y0 * cells + x1], tx), lerp(g[y1 * cells + x0], g[y1 * cells + x1], tx), ty); } }
  }
  for (let i = 0; i < out.length; i++) out[i] /= tot;
  return out;
}
const S = 256, nA = noise(S, 4, 5, 11), nB = noise(S, 16, 4, 29), nC = noise(S, 64, 2, 53);
// each surface returns [height, brightness, warmth] for a texel; u and v run 0..1
const edge = (x, n, w) => { const f = (x * n) % 1; return Math.min(smooth(0, w, f), smooth(0, w, 1 - f)); };
const SURF = {
  concrete: (u, v, a, b, c) => { const e = Math.min(edge(u, 1, .012), edge(v, 1, .012)); const pit = b < .34 ? .8 : 1; return [e * .8 + b * .25 * pit, (.6 + a * .42 + c * .08 - (1 - e) * .28) * pit, .01]; },
  plaster: (u, v, a, b, c) => { const chip = smooth(.6, .64, a * .75 + b * .3); return [.9 - chip * .7 + c * .1, lerp(.78 + b * .24, .5 + b * .2, chip), lerp(.04, .1, chip)]; },
  brick: (u, v, a, b, c) => { const r = Math.floor(v * 8), e = Math.min(edge(u + (r % 2) / 8, 4, .05), edge(v, 8, .1)), h = Math.sin(r * 91.7 + Math.floor((u + (r % 2) / 8) * 4 % 4) * 37.3) * .5 + .5; return [e * .8 + c * .2, lerp(.62, .5 + h * .28 + b * .14, e), lerp(.02, .16, e)]; },
  asphalt: (u, v, a, b, c) => { const crack = Math.abs(a - .5) < .008 ? 0 : 1; return [c * .5 * crack + b * .2, (.52 + a * .4 + c * .2) * (crack * .4 + .6), 0]; },
  mud: (u, v, a, b, c) => [a * .7 + b * .4, .45 + a * .5 + c * .16, .05],
  rib: (u, v, a, b, c) => { const h = smooth(.2, .45, Math.abs(((u * 8) % 1) - .5) * 2); const rust = smooth(.56, .66, a); return [h, (.62 + h * .28 + b * .1) * lerp(1, .62, rust), rust * .22]; },
  plate: (u, v, a, b, c) => { const e = Math.min(edge(u, 2, .02), edge(v, 2, .02)); const s = smooth(.62, .7, a); return [e, (.7 + b * .22 + c * .06) * (e * .45 + .55) * lerp(1, .7, s), s * .08]; },
  wood: (u, v, a, b, c) => { const e = edge(v, 5, .06), g = Math.sin((v * 90 + a * 14 + Math.floor(v * 5) * 9)) * .5 + .5; return [e * .8 + g * .15, (.55 + g * .16 + b * .24) * (e * .6 + .4), .13]; },
  burlap: (u, v, a, b, c) => { const w = Math.sin(u * 200) * Math.sin(v * 200) * .5 + .5; return [w * .4 + b * .5, .6 + w * .14 + a * .24, .08]; },
  tile: (u, v, a, b, c) => { const e = Math.min(edge(u, 2, .025), edge(v, 2, .025)); return [e, (.62 + a * .3 + c * .06) * (e * .55 + .45), .01]; }
};
function bake(fn){
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = S; return c; };
  const c1 = mk(), c2 = mk(), x1 = c1.getContext('2d'), x2 = c2.getContext('2d'), d1 = x1.createImageData(S, S), d2 = x2.createImageData(S, S), H = new Float32Array(S * S);
  for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i++) {
    const [h, l, w] = fn(x / S, 1 - y / S, nA[i], nB[i], nC[i]); H[i] = h;
    d1.data[i * 4] = clamp(l + w, 0, 1) * 255; d1.data[i * 4 + 1] = clamp(l, 0, 1) * 255; d1.data[i * 4 + 2] = clamp(l - w * .9, 0, 1) * 255; d1.data[i * 4 + 3] = 255;
  }
  for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i++) {
    const dx = (H[y * S + (x + S - 1) % S] - H[y * S + (x + 1) % S]) * 2.2, dy = (H[((y + 1) % S) * S + x] - H[((y + S - 1) % S) * S + x]) * 2.2, n = 127.5 / Math.hypot(dx, dy, 1);
    d2.data[i * 4] = dx * n + 127.5; d2.data[i * 4 + 1] = dy * n + 127.5; d2.data[i * 4 + 2] = n + 127.5; d2.data[i * 4 + 3] = 255;
  }
  x1.putImageData(d1, 0, 0); x2.putImageData(d2, 0, 0);
  const tex = (c, srgb) => { const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };
  return { map: tex(c1, true), normalMap: tex(c2) };
}
const baked = {}; for (const k in SURF) baked[k] = bake(SURF[k]);

// Environment materials. UVs come from world size, so one unit box can be a wall or a crate
// without stretching, and surfaces darken near the ground for cheap contact shading.
function envMat(surf, meters, p, cyl){
  const m = new T.MeshStandardMaterial({ ...baked[surf], ...p });
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vWY;').replace('#include <uv_vertex>', `#include <uv_vertex>
      vWY = 9.;
      #ifdef USE_INSTANCING
        vec3 iS = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)), lp = position * iS, an = abs(normal), iT = instanceMatrix[3].xyz;
        vec2 wuv = ${cyl ? 'vec2(uv.x * 3.14 * iS.x, lp.y + iT.y)' : 'an.y > .7 ? lp.xz + iT.xz : (an.x > an.z ? vec2(lp.z + iT.z, lp.y + iT.y) : vec2(lp.x + iT.x, lp.y + iT.y))'};
        wuv *= ${(1 / meters).toFixed(4)};
        #ifdef USE_MAP
          vMapUv = wuv;
        #endif
        #ifdef USE_NORMALMAP
          vNormalMapUv = wuv;
        #endif
        vWY = (instanceMatrix * vec4(position, 1.)).y;
      #endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vWY;')
      .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= mix(.5, 1., smoothstep(-.1, 1.5, vWY));');
  };
  m.customProgramCacheKey = () => surf + meters + (cyl ? 'c' : 'b');
  return m;
}
const MATDEF = {
  concrete: ['concrete', 3, { roughness: .92 }], plaster: ['plaster', 4, { roughness: .95 }], brick: ['brick', 1.6, { roughness: .9 }],
  rib: ['rib', 2.4, { roughness: .55, metalness: .45 }], plate: ['plate', 2, { roughness: .45, metalness: .7 }], wood: ['wood', 1.4, { roughness: .85 }],
  burlap: ['burlap', 1.2, { roughness: 1 }], tile: ['tile', 2, { roughness: .5, metalness: .1 }], asphalt: ['asphalt', 6, { roughness: .9 }], mud: ['mud', 7, { roughness: .95 }]
};
const mats = {};
const mat = key => mats[key] || (mats[key] = (() => {
  const [k, cyl] = key.split('|');
  if (k === 'glow') return new T.MeshBasicMaterial({ toneMapped: false });
  return envMat(...MATDEF[k], !!cyl);
})());

// Characters, guns and props share ONE material. Colour, roughness, metalness and glow
// are stored per vertex, so a whole gun or torso is a single draw call.
const packMat = new T.MeshStandardMaterial({ vertexColors: true });
packMat.onBeforeCompile = s => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aPbr; varying vec3 vPbr;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvPbr = aPbr;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPbr;')
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vPbr.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vPbr.y;')
    .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vColor.rgb * vPbr.z;');
};

const geoCache = {};
// box with softened edges, so highlights catch on corners
function rbox(w, h, d, r = .012, seg = 1){
  const g = new T.BoxGeometry(w, h, d, seg + 2, seg + 2, seg + 2), p = g.attributes.position, n = g.attributes.normal, v = new V3(), q = new V3();
  r = Math.min(r, w / 2.1, h / 2.1, d / 2.1);
  const snap = (x, half) => { const a = Math.abs(x) / half; return a > .99 ? x : Math.sign(x) * (a < .01 ? 0 : half - r); };
  for (let i = 0; i < p.count; i++) {
    v.set(snap(p.getX(i), w / 2), snap(p.getY(i), h / 2), snap(p.getZ(i), d / 2));
    q.set(clamp(v.x, -w / 2 + r, w / 2 - r), clamp(v.y, -h / 2 + r, h / 2 - r), clamp(v.z, -d / 2 + r, d / 2 - r));
    v.sub(q); if (v.lengthSq() > 1e-9) { v.normalize(); n.setXYZ(i, v.x, v.y, v.z); p.setXYZ(i, q.x + v.x * r, q.y + v.y * r, q.z + v.z * r); } else p.setXYZ(i, q.x, q.y, q.z);
  }
  return g;
}
const cyl = (r0, r1, h, n = 12) => new T.CylinderGeometry(r0, r1, h, n), ball = (r, a = 12, b = 9) => new T.SphereGeometry(r, a, b);
const M = { // colour, roughness, metalness, glow
  gun: [0x23272a, .42, .75], gun2: [0x383d40, .5, .6], steel: [0x7d8488, .3, .95], poly: [0x2c302c, .75, .05], tan: [0x8a7a5c, .8, .05], brass: [0xc79a45, .28, .95],
  skin: [0xb08262, .7, 0], glove: [0x2a2d2b, .9, 0], black: [0x101314, .6, .2], lume: [0xd9e36b, .5, 0, 1.6], red: [0xff3a22, .5, 0, 3], glass: [0x203a44, .08, .6]
};
// merge a list of [geometry, material, x,y,z, rx,ry,rz, sx,sy,sz] into one geometry
function pack(list){
  const P = [], N = [], C = [], B = [], I = [], m = new T.Matrix4(), e = new T.Euler(), q = new T.Quaternion(), v = new V3(), nm = new T.Matrix3(), col = new T.Color();
  for (const [g, mt, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx] of list) {
    m.compose(new V3(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), new V3(sx, sy, sz)); nm.getNormalMatrix(m); col.setHex(mt[0]);
    const base = P.length / 3, p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(m); P.push(v.x, v.y, v.z);
      v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z);
      C.push(col.r, col.g, col.b); B.push(mt[1], mt[2], mt[3] || 0);
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) I.push(g.index.getX(i) + base); else for (let i = 0; i < p.count; i++) I.push(i + base);
  }
  const g = new T.BufferGeometry(), f = (a, n) => new T.Float32BufferAttribute(a, n);
  g.setAttribute('position', f(P, 3)); g.setAttribute('normal', f(N, 3)); g.setAttribute('color', f(C, 3)); g.setAttribute('aPbr', f(B, 3)); g.setIndex(I);
  return g;
}
// capsule between two points, for arms and legs
function limb(a, b, r, mt){
  const A = new V3(...a), D = new V3(...b).sub(A), L = D.length(), g = new T.CapsuleGeometry(r, L, 3, 9);
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new V3(0, 1, 0), D.clone().normalize())); A.addScaledVector(D, .5);
  return [g, mt, A.x, A.y, A.z];
}
const mesh = (g, m = packMat) => { const o = new T.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o; };

// sky: gradient, sun or moon, stars and drifting cloud in a single shader
const sky = new T.Mesh(new T.SphereGeometry(380, 24, 14), new T.ShaderMaterial({
  side: T.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: new T.Color() }, low: { value: new T.Color() }, orb: { value: new T.Color() }, dir: { value: new V3(0, 1, 0) }, size: { value: .999 }, star: { value: 0 }, cloud: { value: .5 }, nz: { value: null }, t: { value: 0 }, bolt: { value: 0 } },
  vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }',
  fragmentShader: `varying vec3 d; uniform vec3 top, low, orb, dir; uniform float size, star, cloud, t, bolt; uniform sampler2D nz;
    void main(){ vec3 n = normalize(d); float h = max(n.y, 0.); vec3 c = mix(low, top, pow(h, .55));
      vec2 p = n.xz / (h + .18); float cl = texture2D(nz, p * .07 + t * .0012).r * .6 + texture2D(nz, p * .19 - t * .002).r * .4;
      cl = smoothstep(.5, .78, cl) * smoothstep(0., .2, h) * cloud;
      float a = dot(n, normalize(dir)); c += orb * (smoothstep(size, size + .0006, a) * 2.2 * (1. - cl * .8) + pow(max(a, 0.), 60.) * .3 + pow(max(a, 0.), 8.) * .1);
      if (star > 0.) { vec3 g = floor(n * 130.); float r = fract(sin(dot(g, vec3(12.98, 78.23, 37.7))) * 43758.5); c += step(.9965, r) * star * (1. - cl) * h; }
      c = mix(c, low * 1.25 + orb * .06, cl * .75) + bolt * vec3(.5, .6, .8) * (.35 + cl);
      gl_FragColor = vec4(c, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` }));
sky.material.uniforms.nz.value = baked.mud.map; sky.frustumCulled = false; sky.renderOrder = -1; scene.add(sky);

// reflections for metal: a tiny lit room rendered once into an environment map
const pmrem = new T.PMREMGenerator(renderer), envMaps = {};
function envFor(key, top, mid, low, lampColor){
  if (envMaps[key]) return envMaps[key];
  const s = new T.Scene(), add = (g, c, x, y, z, k = 1) => { const m = new T.Mesh(g, new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide })); m.position.set(x, y, z); s.add(m); return m; };
  add(new T.SphereGeometry(40, 16, 10), mid, 0, 0, 0); add(new T.SphereGeometry(38, 16, 6, 0, PI * 2, 0, 1.05), top, 0, 0, 0); add(new T.SphereGeometry(37, 16, 6, 0, PI * 2, 1.75, 1.4), low, 0, 0, 0);
  add(new T.BoxGeometry(9, 5, 1), lampColor, 14, 16, -18, 5); add(new T.BoxGeometry(1, 3, 12), lampColor, -22, 7, 5, 2.5); add(new T.BoxGeometry(7, 1, 7), lampColor, 2, 24, 8, 3);
  return envMaps[key] = pmrem.fromScene(s, .03).texture;
}
