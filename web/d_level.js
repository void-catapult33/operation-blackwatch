
/* ============================================================
   5. LEVEL KIT: instanced building blocks, collision, pathfinding
   ============================================================ */
const GEO = { box: new T.BoxGeometry(1, 1, 1), cyl: new T.CylinderGeometry(.5, .5, 1, 14), cone: new T.ConeGeometry(.5, 1, 9), bag: rbox(1, 1, 1, .32, 1), rock: new T.DodecahedronGeometry(.5, 0) };

class Level {
  constructor(){
    this.group = new T.Group(); this.batches = {}; this.col = []; this.lamps = []; this.covers = []; this.tick = []; this.props = []; this.R = seeded(42); this.wet = false; this.stealth = false; this.fires = []; this.zones = {}; this.use = {}; this.vents = [];
    scene.add(this.group);
  }
  // add one instance of a shape. x,z = centre, y = underside
  put(shape, m, x, y, z, w, h, d, o = {}){
    const cylUv = shape === 'cyl' || shape === 'cone', key = shape + '~' + m + (cylUv && m !== 'glow' ? '|c' : '');
    (this.batches[key] = this.batches[key] || []).push([new T.Matrix4().compose(new V3(x, y + h / 2, z), new T.Quaternion().setFromEuler(new T.Euler(o.rx || 0, o.ry || 0, o.rz || 0)), new V3(w, h, d)), new T.Color(o.c === undefined ? 0xffffff : o.c).multiplyScalar(o.b || 1)]);
    if (o.solid !== false && m !== 'glow') { const c = Math.abs(Math.cos(o.ry || 0)), s = Math.abs(Math.sin(o.ry || 0)); return this.block(x, y, z, w * c + d * s, h, w * s + d * c, o); }
  }
  box(m, x, y, z, w, h, d, o){ return this.put('box', m, x, y, z, w, h, d, o); }
  block(x, y, z, w, h, d, o = {}){
    const c = { x0: x - w / 2, x1: x + w / 2, y0: y, y1: y + h, z0: z - d / 2, z1: z + d / 2, ghost: !!o.ghost, metal: !!o.metal, map: o.map !== false, dead: false };
    this.col.push(c); if (o.cover !== false && !o.ghost && y < .3 && h > .75 && h < 6 && w < 14 && d < 14) this.covers.push(c); return c;
  }
  // walls with door gaps: axis 'x' runs along x at a fixed z, axis 'z' along z at a fixed x
  wall(axis, at, a, b, gaps, h, m, o = {}){
    const t = o.t || .5, dh = o.door || 2.7, y = o.y || 0, seg = (p, q, y0, hh) => { if (q - p < .02 || hh <= 0) return; const c = (p + q) / 2; axis === 'x' ? this.box(m, c, y0, at, q - p, hh, t, o) : this.box(m, at, y0, c, t, hh, q - p, o); };
    let p = a; for (const [g0, g1, low = 0] of [...gaps].sort((i, j) => i[0] - j[0])) { seg(p, g0, y, h); seg(g0, g1, y + dh, h - dh); if (low) seg(g0, g1, y, low); p = g1; } seg(p, b, y, h);
  }
  lamp(x, y, z, color, power, o = {}){ this.lamps.push({ p: new V3(x, y, z), c: new T.Color(color), i: power, pulse: o.pulse || 0, ph: this.R() * 6, on: true }); if (o.bulb !== false) this.box('glow', x, y, z, o.w || .5, .1, o.d || .5, { c: color, b: 1.6 }); }
  add(o){ this.group.add(o); return o; }
  crate(x, z, s = 1.2, ry = 0, y = 0, c = 0xb9a582){ this.box('wood', x, y, z, s, s, s, { ry, c }); }
  bags(x, z, len, axis = 'x', rows = 3){ // sandbag wall with a single collider
    const n = Math.round(len / .62); for (let r = 0; r < rows; r++) for (let i = 0; i < n - (r % 2); i++) { const p = (i - (n - 1 - r % 2) / 2) * .62, j = this.R() * .16 - .08, w = .7, d = .46;
      this.put('bag', 'burlap', axis === 'x' ? x + p : x + j * .5, r * .33, axis === 'x' ? z + j * .5 : z + p, axis === 'x' ? w : d, .38, axis === 'x' ? d : w, { ry: j, solid: false, c: r % 2 ? 0xc4b08a : 0xb3a07c }); }
    this.block(x, 0, z, axis === 'x' ? len : .5, rows * .33 + .05, axis === 'x' ? .5 : len);
  }
  barrier(x, z, ry = 0, c = 0xc9c6bd){ this.box('concrete', x, 0, z, 2.4, .35, .7, { ry, c, solid: false }); this.box('concrete', x, .3, z, 2.4, .75, .32, { ry, c, solid: false }); const k = Math.abs(Math.cos(ry)) > .7; this.block(x, 0, z, k ? 2.4 : .7, 1.06, k ? .7 : 2.4); }
  drum(x, z, c = 0x5d6f72){ this.put('cyl', 'rib', x, 0, z, .62, .95, .62, { c, metal: true }); }
  box20(x, z, ry, c){ this.box('rib', x, 0, z, 2.5, 2.6, 6, { ry, c, metal: true }); for (const k of [-1, 1]) { const s = Math.sin(ry), q = Math.cos(ry); this.box('plate', x + s * k * 2.98, 0, z + q * k * 2.98, 2.56, 2.66, .12, { ry, c, solid: false }); } }
  // sliding blast door; go() opens it
  door(axis, x, z, wd, h, open){
    const o = mesh(pack([[rbox(wd, h, .5, .04), [0x565a5a, .4, .7], 0, h / 2, 0], ...[-1, 0, 1].map(i => [rbox(wd * .94, .16, .62, .03), [0x7a5b2c, .6, .3], 0, h / 2 + i * h * .32, 0]), [cyl(.4, .4, .7, 18), M.steel, 0, h / 2, 0, PI / 2]])); o.position.set(x, 0, z); if (axis === 'z') o.rotation.y = PI / 2; this.add(o);
    const c = this.block(x, 0, z, axis === 'x' ? wd : .6, h, axis === 'x' ? .6 : wd, { cover: false }), d = { open: false, t: 0, go: now => { if (d.open) return; d.open = true; c.dead = true; if (this.grid) this.refreshNav(); this.planC = null; if (now) { o.position.y = h - .1; d.t = 1; } else snd.play('door', o.position); } };
    this.tick.push(dt => { if (d.open && d.t < 1) { d.t = Math.min(1, d.t + dt * .6); o.position.y = d.t * (h - .1); } }); if (open) d.go(true); return d;
  }
  // straight stairs climbing along dz or dx from ground to height h
  stairs(x, z, w, h, dx, dz, c = 0x5c666a){ const n = Math.round(h / .3); for (let i = 0; i < n; i++) { const y = (i + 1) * h / n; this.box('plate', x + dx * i * .42, 0, z + dz * i * .42, dx ? .43 : w, y, dz ? .43 : w, { c, cover: false, map: i % 2 === 0, metal: true }); } }
  // raised metal walkway with rails; bullets pass through rails, people do not
  catwalk(x0, x1, z0, z1, h, open = '', c = 0x5c666a){ const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; this.box('plate', cx, h - .14, cz, w, .14, d, { c, cover: false, map: false, metal: true });
    for (let x = x0 + .2; x <= x1; x += Math.max(2.6, w - .4)) for (let z = z0 + .2; z <= z1; z += Math.max(3.4, d < 4 ? d - .4 : 3.6)) this.box('plate', x, 0, z, .16, h - .14, .16, { c, cover: false, map: false });
    for (const [k, ax, at, a, b] of [['n', 'x', z0, x0, x1], ['s', 'x', z1, x0, x1], ['w', 'z', x0, z0, z1], ['e', 'z', x1, z0, z1]]) if (!open.includes(k)) { const len = b - a, m = (a + b) / 2; for (const y of [.5, 1]) this.box('plate', ax === 'x' ? m : at, h + y, ax === 'x' ? at : m, ax === 'x' ? len : .06, .06, ax === 'x' ? .06 : len, { c, solid: false }); this.block(ax === 'x' ? m : at, h, ax === 'x' ? at : m, ax === 'x' ? len : .1, 1.1, ax === 'x' ? .1 : len, { ghost: true, map: false, cover: false }); } }
  zone(name, x, z, r = 3, y = 0){ this.zones[name] = { x, z, r, y }; }
  finish(){
    for (const key in this.batches) { const [shape, m] = key.split('~'), list = this.batches[key], im = new T.InstancedMesh(GEO[shape], mat(m), list.length);
      list.forEach(([mx, c], i) => { im.setMatrixAt(i, mx); im.setColorAt(i, c); }); const glow = m === 'glow'; im.castShadow = !glow; im.receiveShadow = !glow; im.frustumCulled = false; this.group.add(im); }
    this.batches = {}; this.buildNav();
  }
  surfaces(){ const s = []; this.group.traverse(o => { if (o.material && o.material.isMeshStandardMaterial && o.material !== packMat && o.material.map) s.push(o.material); }); return s; }
  dispose(){ scene.remove(this.group); this.group.traverse(o => { if (o.isInstancedMesh) o.dispose(); else if (o.isMesh && o.geometry && !Object.values(GEO).includes(o.geometry)) o.geometry.dispose(); }); }

  /* ---- collision ---- */
  // distance along a ray to the nearest wall; hit normal is left in this.n
  ray(o, d, max, sight){
    let best = max, hit = null, ax = 0; const ix = 1 / (d.x || 1e-9), iy = 1 / (d.y || 1e-9), iz = 1 / (d.z || 1e-9);
    for (const c of this.col) { if (c.ghost || c.dead) continue;
      const a = (c.x0 - o.x) * ix, b = (c.x1 - o.x) * ix, e = (c.y0 - o.y) * iy, f = (c.y1 - o.y) * iy, g = (c.z0 - o.z) * iz, h = (c.z1 - o.z) * iz;
      const nx = a < b ? a : b, fx_ = a < b ? b : a, ny = e < f ? e : f, fy = e < f ? f : e, nz = g < h ? g : h, fz = g < h ? h : g;
      const n = Math.max(nx, ny, nz), x = Math.min(fx_, fy, fz); if (n > x || x < 0 || n >= best || n < 0) continue;
      best = n; hit = c; ax = n === nx ? 0 : n === ny ? 1 : 2; if (sight) return n;
    }
    if (d.y < 0 && !sight) { const t = -o.y * iy; if (t < best && t > 0) { const x = o.x + d.x * t, z = o.z + d.z * t; if (!this.pit || !this.pit(x, z)) { best = t; hit = this.ground; ax = 1; } } }
    this.hit = hit; this.n = this.n || new V3(); this.n.set(ax === 0 ? -Math.sign(d.x) : 0, ax === 1 ? -Math.sign(d.y) : 0, ax === 2 ? -Math.sign(d.z) : 0); return hit ? best : max;
  }
  sees(a, b){ const d = tmpS.subVectors(b, a), l = d.length(); d.multiplyScalar(1 / l); return this.ray(a, d, l, true) >= l; }
  // push a circle out of every wall it overlaps
  // highest surface a walker at height y can stand on (lets stairs and catwalks work)
  floor(x, z, y){ let f = 0; for (const c of this.col) if (!c.dead && !c.ghost && c.y1 > f && c.y1 <= y + .5 && x > c.x0 - .12 && x < c.x1 + .12 && z > c.z0 - .12 && z < c.z1 + .12) f = c.y1; return f; }
  push(p, r, h = 1.7, y = 0){
    for (let k = 0; k < 2; k++) for (const c of this.col) { if (c.dead || c.y0 > y + h - .05 || c.y1 < y + .48) continue; if (p.x < c.x0 - r || p.x > c.x1 + r || p.z < c.z0 - r || p.z > c.z1 + r) continue;
      const cx = clamp(p.x, c.x0, c.x1), cz = clamp(p.z, c.z0, c.z1), dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz);
      if (d >= r) continue; if (d > 1e-5) { p.x = cx + dx / d * r; p.z = cz + dz / d * r; }
      else { const l = p.x - c.x0, q = c.x1 - p.x, u = p.z - c.z0, v = c.z1 - p.z, m = Math.min(l, q, u, v); if (m === l) p.x = c.x0 - r; else if (m === q) p.x = c.x1 + r; else if (m === u) p.z = c.z0 - r; else p.z = c.z1 + r; } }
    const b = this.bounds; p.x = clamp(p.x, b[0] + r, b[1] - r); p.z = clamp(p.z, b[2] + r, b[3] - r);
  }
  /* ---- navigation: a 1 m grid searched with A* ---- */
  buildNav(){
    const [x0, x1, z0, z1] = this.bounds; this.W = Math.ceil(x1 - x0); this.H = Math.ceil(z1 - z0); this.grid = new Uint8Array(this.W * this.H); this.refreshNav();
    // candidate firing positions: points beside each piece of cover
    this.spots = []; const seen = new Set();
    for (const c of this.covers) { const w = c.x1 - c.x0, d = c.z1 - c.z0, low = c.y1 < 1.45, o = .62;
      const sp = (x, z) => { const k = (x * 1.3 | 0) + ',' + (z * 1.3 | 0); if (seen.has(k) || !this.free(x, z)) return; seen.add(k); this.spots.push({ x, z, low, by: null }); };
      for (let i = 0, n = Math.max(1, Math.round(w / 1.6)); i < n; i++) { const x = c.x0 + (i + .5) * w / n; sp(x, c.z0 - o); sp(x, c.z1 + o); }
      for (let i = 0, n = Math.max(1, Math.round(d / 1.6)); i < n; i++) { const z = c.z0 + (i + .5) * d / n; sp(c.x0 - o, z); sp(c.x1 + o, z); } }
  }
  refreshNav(){
    if (!this.grid) return;
    const [x0, , z0] = this.bounds, r = .36; this.grid.fill(0);
    for (const c of this.col) { if (c.dead || c.y0 > 1.5 || c.y1 < .48) continue;
      // thin walls still claim at least one full cell
      const cx = (c.x0 + c.x1) / 2, cz = (c.z0 + c.z1) / 2, hx = Math.max((c.x1 - c.x0) / 2 + r, .51), hz = Math.max((c.z1 - c.z0) / 2 + r, .51);
      for (let j = Math.max(0, Math.ceil(cz - hz - z0 - .5)); j <= Math.min(this.H - 1, Math.floor(cz + hz - z0 - .5)); j++) for (let i = Math.max(0, Math.ceil(cx - hx - x0 - .5)); i <= Math.min(this.W - 1, Math.floor(cx + hx - x0 - .5)); i++) this.grid[j * this.W + i] = 1; }
  }
  cell(x, z){ const i = Math.floor(x - this.bounds[0]), j = Math.floor(z - this.bounds[2]); return i < 0 || j < 0 || i >= this.W || j >= this.H ? -1 : j * this.W + i; }
  free(x, z){ const c = this.cell(x, z); return c >= 0 && !this.grid[c]; }
  nearFree(x, z){ if (this.free(x, z)) return this.cell(x, z); for (let r = 1; r < 6; r++) for (let a = 0; a < 12; a++) { const u = x + Math.cos(a * PI / 6) * r, v = z + Math.sin(a * PI / 6) * r; if (this.free(u, v)) return this.cell(u, v); } return -1; }
  clear(ax, az, bx, bz){ const d = dist2(ax, az, bx, bz), n = Math.ceil(d / .35), px = -(bz - az) / (d || 1) * .3, pz = (bx - ax) / (d || 1) * .3; for (let i = 0; i <= n; i++) { const x = lerp(ax, bx, i / n), z = lerp(az, bz, i / n); if (!this.free(x + px, z + pz) || !this.free(x - px, z - pz)) return false; } return true; }
  path(ax, az, bx, bz){
    if (this.clear(ax, az, bx, bz)) return [[bx, bz]];
    const W = this.W, N = W * this.H, s = this.nearFree(ax, az), e = this.nearFree(bx, bz); if (s < 0 || e < 0) return null;
    if (!this.gc) { this.gc = new Float32Array(N); this.from = new Int32Array(N); this.st = new Uint8Array(N); } const G = this.gc, F = this.from, D = this.st; G.fill(1e9); D.fill(0);
    const ex = e % W, ez = e / W | 0, heap = [], key = []; // binary heap of cells ordered by estimated cost
    const push = (c, k) => { let i = heap.length; heap.push(c); key.push(k); while (i) { const p = i - 1 >> 1; if (key[p] <= k) break; heap[i] = heap[p]; key[i] = key[p]; i = p; } heap[i] = c; key[i] = k; };
    const pop = () => { const r = heap[0], c = heap.pop(), k = key.pop(), n = heap.length; if (n) { let i = 0; for (;;) { let j = i * 2 + 1; if (j >= n) break; if (j + 1 < n && key[j + 1] < key[j]) j++; if (key[j] >= k) break; heap[i] = heap[j]; key[i] = key[j]; i = j; } heap[i] = c; key[i] = k; } return r; };
    G[s] = 0; F[s] = -1; push(s, 0); let ok = false;
    while (heap.length) { const c = pop(); if (c === e) { ok = true; break; } if (D[c]) continue; D[c] = 1; const x = c % W, z = c / W | 0;
      for (let dz = -1; dz < 2; dz++) for (let dx = -1; dx < 2; dx++) { if (!dx && !dz) continue; const i = x + dx, j = z + dz; if (i < 0 || j < 0 || i >= W || j >= this.H) continue; const n = j * W + i; if (this.grid[n] || D[n]) continue;
        if (dx && dz && (this.grid[z * W + i] || this.grid[j * W + x])) continue; const g = G[c] + (dx && dz ? 1.414 : 1); if (g < G[n]) { G[n] = g; F[n] = c; push(n, g + Math.hypot(i - ex, j - ez)); } } }
    if (!ok) return null;
    const pts = []; for (let c = e; c >= 0; c = F[c]) pts.push([c % W + .5 + this.bounds[0], (c / W | 0) + .5 + this.bounds[2]]); pts.reverse(); if (this.free(bx, bz)) pts.push([bx, bz]);
    const out = []; let i = 0; while (i < pts.length - 1) { let j = Math.min(pts.length - 1, i + 14); while (j > i + 1 && !this.clear(pts[i][0], pts[i][1], pts[j][0], pts[j][1])) j--; out.push(pts[j]); i = j; } return out;
  }
  // top-down plan of the level, used by the radar and the briefing map
  plan(){
    if (this.planC) return this.planC; const k = this.pk = 4, [x0, x1, z0, z1] = this.bounds, c = document.createElement('canvas'); c.width = (x1 - x0) * k; c.height = (z1 - z0) * k; const g = c.getContext('2d');
    for (const b of this.col) if (b.map && !b.dead && b.y0 < 2) { g.fillStyle = b.ghost ? 'rgba(236,231,216,.22)' : b.y1 > 2 ? 'rgba(236,231,216,.5)' : 'rgba(236,231,216,.28)'; g.fillRect((b.x0 - x0) * k, (b.z0 - z0) * k, Math.max(1, (b.x1 - b.x0) * k), Math.max(1, (b.z1 - b.z0) * k)); }
    return this.planC = c;
  }
}
const tmpS = new V3();
Level.prototype.ground = { ground: true };

function groundPlane(L, m, x0, x1, z0, z1, c){
  const g = new T.PlaneGeometry(x1 - x0, z1 - z0), uv = g.attributes.uv, k = MATDEF[m][1]; g.rotateX(-PI / 2); for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (x1 - x0) / k, uv.getY(i) * (z1 - z0) / k);
  const mt = new T.MeshStandardMaterial({ ...baked[m], ...MATDEF[m][2], color: c }); const o = new T.Mesh(g, mt); o.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2); o.receiveShadow = true; L.add(o); return o;
}
// Lighting mood: colours come from the mission's environment block, scaled for ACES exposure
function mood(env, o){
  const fog = new T.Color(env.fogColor), top = new T.Color(env.skyColor), sunC = new T.Color(env.directionalLight.color);
  scene.fog = new T.FogExp2(fog, env.fogDensity * (o.fogK || .8)); if (o.lift) scene.fog.color.lerp(new T.Color(o.lift[0]), o.lift[1]); scene.background = o.sky ? null : scene.fog.color.clone(); sky.visible = !!o.sky;
  hemi.color.copy(top).lerp(new T.Color(0xffffff), o.wash || .6); hemi.groundColor.copy(fog).lerp(new T.Color(0x6a6058), .4); hemi.intensity = hemi.base = hemi.raw = env.ambientLight * (o.amb || 4);
  sun.color.copy(sunC); sun.intensity = sun.base = env.directionalLight.intensity * (o.sunK || 2.8); sun.dir = new V3(...o.dir).normalize();
  if (o.sky) { const u = sky.material.uniforms; u.top.value.copy(top).multiplyScalar(o.sky.topK || 1); u.low.value.copy(scene.fog.color); u.orb.value.copy(sunC).multiplyScalar(o.sky.orb || 1); u.size.value = o.sky.size; u.star.value = o.sky.star || 0; u.cloud.value = o.sky.cloud; u.dir.value.set(...(o.sky.dir || o.dir)); u.bolt.value = 0; }
  scene.userData.env = o.env; scene.userData.tint = env.postTint; const wk = { heavy_rain: 'rain', storm_rain: 'rain', floating_ash: 'ash', morning_mist: 'ash', vent_steam: 'ash' }[env.weather]; weather.set(wk, o.roofs, o.ash); applyQuality();
}
// a burning drum or wreck
function fire(L, x, y, z, k = 1){ L.fires.push({ x, y, z, k, t: 0 }); L.lamps.push({ p: new V3(x, y + 1.2, z), c: new T.Color(0xff8a3a), i: 26 * k, pulse: 9, ph: L.R() * 6, on: true }); }

/* ============================================================
   6. THE FIVE LEVELS
   ============================================================ */
const LEVELS = [
/* ---------- Mission 1: border listening post, night, rain ---------- */
function(env){
  const L = new Level(), R = L.R; L.bounds = [-40, 40, -50, 52]; L.wet = L.stealth = true;
  mood(env, { fogK: .72, lift: [0x34495c, .4], amb: 9, wash: .6, sunK: 4.6, dir: [-.45, .8, .38], sky: { orb: .9, size: .9988, cloud: .9, dir: [.35, .42, -.8] }, env: 'night', roofs: [[-12.6, 12.6, -41.6, -24.6]] });
  const g = groundPlane(L, 'mud', -90, 90, -100, 90, 0x5e6660); g.material.roughness = .62;
  const yard = groundPlane(L, 'asphalt', -35, 35, -43, 37, 0x77808a); yard.position.y = .015; yard.material.roughness = .3; yard.material.metalness = .15;
  // treeline outside the fence
  for (let i = 0; i < 150; i++) { const a = R() * PI * 2, r = 47 + R() * 32, x = Math.cos(a) * r, z = Math.sin(a) * r * 1.12, h = 7 + R() * 7; if (Math.abs(x) < 41 && z > -52 && z < 43) continue; pine(x, z, h); }
  for (const [x, z, h] of [[-32, 45, 9], [-27, 49, 11], [-12, 47, 8], [-4, 44, 10], [8, 48, 9], [18, 45, 11], [28, 47, 8], [-37, 41, 8]]) pine(x, z, h);
  function pine(x, z, h){ L.put('cyl', 'wood', x, 0, z, .5, h * .4, .5, { c: 0x4d4238, map: false, cover: false }); for (let k = 0; k < 3; k++) L.put('cone', 'mud', x, h * (.2 + k * .22), z, h * (.46 - k * .11), h * .4, h * (.46 - k * .11), { c: 0x27382f, solid: false, ry: k }); }
  for (const [x, z, s] of [[-24, 43, 1.7], [-16, 42, 1.4], [6, 42, 1.8]]) L.put('rock', 'concrete', x, -.2, z, s * 1.4, s, s * 1.2, { c: 0x6d7573, ry: x });
  // chain-link fence: bodies are stopped, bullets and sight are not
  const fence = (ax, at, a, b) => { const len = b - a, c = (a + b) / 2, n = Math.round(len / 3.2); ax === 'x' ? L.block(c, 0, at, len, 3, .2, { ghost: true }) : L.block(at, 0, c, .2, 3, len, { ghost: true });
    for (let i = 0; i <= n; i++) { const p = a + len * i / n; L.put('cyl', 'plate', ax === 'x' ? p : at, 0, ax === 'x' ? at : p, .1, 3.1, .1, { c: 0x68727a, solid: false }); }
    const pl = new T.Mesh(new T.PlaneGeometry(len, 2.7), new T.MeshStandardMaterial({ map: meshTex(len / 1.1, 2.7 / 1.1), alphaTest: .35, side: T.DoubleSide, color: 0x97a4ad, roughness: .5, metalness: .4 })); pl.position.set(ax === 'x' ? c : at, 1.4, ax === 'x' ? at : c); if (ax === 'z') pl.rotation.y = PI / 2; L.add(pl);
    for (const y of [2.95, .1]) L.box('plate', ax === 'x' ? c : at, y, ax === 'x' ? at : c, ax === 'x' ? len : .06, .06, ax === 'x' ? .06 : len, { c: 0x68727a, solid: false }); };
  fence('x', 38, -36, -22.4); fence('x', 38, -19.6, 24); fence('x', 38, 32, 36); fence('z', -36, -44, 38); fence('z', 36, -44, 38); fence('x', -44, -36, 36);
  // the panel you cut to get in
  const panel = new T.Mesh(new T.PlaneGeometry(2.8, 2.7), new T.MeshStandardMaterial({ map: meshTex(2.5, 2.5), alphaTest: .35, side: T.DoubleSide, color: 0xbfcad0 })); panel.position.set(-21, 1.4, 38); L.add(panel);
  const gate = L.block(-21, 0, 38, 2.8, 3, .2, { ghost: true }); L.openBreach = () => { gate.dead = true; panel.rotation.set(-1.4, 0, .3); panel.position.set(-21, .3, 36.7); L.refreshNav(); };
  // operations building, open inside
  const oc = 0x8e9896; L.wall('x', -25, -12, 12, [[-1.6, 1.6], [-9, -6.4, 1.1], [6.4, 9, 1.1]], 4, 'concrete', { c: oc }); L.blast = [L.door('x', 0, -25, 3.2, 2.7), L.door('z', -12, -31.5, 3, 2.7), L.door('z', 12, -35.5, 3, 2.7)]; L.wall('x', -41, -12, 12, [], 4, 'concrete', { c: oc }); L.wall('z', -12, -41, -25, [[-33, -30]], 4, 'concrete', { c: oc }); L.wall('z', 12, -41, -25, [[-37, -34]], 4, 'concrete', { c: oc });
  L.wall('x', -33, -11.8, 11.8, [[-1.6, 1.6], [7, 9.6]], 4, 'plaster', { c: 0x9aa39d, t: .3 }); L.box('concrete', 0, 4, -33, 25.5, .5, 17.5, { c: 0x6c7577 }); groundPlane(L, 'tile', -12, 12, -41, -25, 0x8a918f).position.y = .03;
  for (const [x, z] of [[-6, -29], [6, -29], [-6, -37], [6, -37]]) { L.lamp(x, 3.75, z, 0xe8f0e0, 16, { w: 1.6, d: .3 }); }
  for (const [x, z] of [[-4, -29], [4, -30], [-8, -36.5], [8, -37]]) { L.box('plate', x, 0, z, 2.6, .85, 1.1, { c: 0x6b7577 }); L.box('plate', x, .85, z, .7, .5, .08, { c: 0x30383a, solid: false }); L.box('glow', x, .9, z + .05, .6, .4, .03, { c: 0x5fc3b0, b: .8 }); }
  for (let i = 0; i < 4; i++) { L.box('plate', -10.8, 0, -39.6 + i * 1.3, .9, 2.2, 1.1, { c: 0x3d4648 }); L.box('glow', -10.32, 1.3, -39.6 + i * 1.3, .03, .1, .7, { c: 0x6fe0a0 }); }
  L.box('plate', 0, 0, -39.6, 3.4, 1, 1, { c: 0x46505a }); L.box('glow', 0, 1.15, -39.9, 2.8, 1.1, .06, { c: 0x83d8d0, b: .9 }); L.box('plate', 0, 1.05, -40, 3, 1.3, .1, { c: 0x1d2326, solid: false });
  L.crate(9.8, -27, 1.2); L.crate(-9.6, -27, 1.1, .3);
  // roof mast and dish
  const dish = L.add(new T.Group()); dish.position.set(4, 4.5, -34); const dg = pack([[cyl(.25, .4, 2.4), M.gun2, 0, 1.2, 0], [new T.SphereGeometry(2.6, 18, 8, 0, PI * 2, 0, .95), [0xaab4b8, .4, .5], 0, 2.4, 1.6, -PI / 2 + .35], [new T.SphereGeometry(2.55, 18, 8, 0, PI * 2, 0, .95).scale(1, 1, 1), [0x7f8a90, .5, .5], 0, 2.42, 1.63, -PI / 2 + .35], [cyl(.05, .05, 2.4), M.steel, 0, 3.2, 1, PI / 2 - .35], [ball(.14), M.red, 0, 3.6, 2.1]]); const dm = mesh(dg, packSide()); dish.add(dm); L.tick.push(dt => dish.rotation.y += dt * .5);
  // barracks and generator house (closed)
  const house = (x, z, w, d, h, c) => { L.box('concrete', x, 0, z, w, h, d, { c, cover: false }); L.box('rib', x, h, z, w + .8, .3, d + .8, { c: 0x59656b, solid: false }); L.box('plate', x + (x < 0 ? w / 2 : -w / 2), 0, z, .14, 2.2, 1.2, { c: 0x4e5a5e, solid: false }); for (let i = -1; i < 2; i++) for (const s of [-1, 1]) L.box('glow', x + i * w * .3, 1.5, z + s * (d / 2 + .02), 1.2, .8, .05, { c: i === s ? 0xe8b96a : 0x2b3a42, b: i === s ? .9 : .6 }); };
  house(-28, 13, 9, 13, 3.6, 0x87918f); house(28, -36, 9, 9, 3.4, 0x87918f);
  // containers and cover
  L.box20(-14, 22, 0, 0x5f7a6b); L.box20(-10.8, 20.5, 0, 0x8a5a45); L.box20(8, 26, PI / 2, 0x4d6a7d); L.box20(19, 27, 0, 0x8a5a45); L.box20(-20, -12, PI / 2, 0x4d6a7d); L.box20(-20, -20, PI / 2, 0x5f7a6b); L.box20(15, 4, PI / 2, 0x5f7a6b); L.box20(15, -10, 0, 0x8a5a45); L.box20(29, 3, 0, 0x4d6a7d); L.box20(-4, 8, PI / 2, 0x6f7469);
  for (const [x, z, s, r] of [[-22, 29, 1.3, .2], [-5, 29, 1.2, 0], [-4, 27.6, 1, .4], [2, 18, 1.3, .1], [24, 20, 1.2, 0], [-8, -2, 1.2, .3], [-9.4, -2.4, 1, 0], [9, -17, 1.3, .2], [-28, -30, 1.2, 0], [-26.7, -30.4, 1, .3], [21, -20, 1.2, .1], [30, 21, 1.1, .2], [-31, -2, 1.2, 0]]) L.crate(x, z, s, r, 0, 0x9d9078);
  for (const [x, z] of [[-17, 31], [-17.8, 30.4], [5, 12], [12, 16], [24, -14], [-13, -8], [-32, -14]]) L.drum(x, z);
  L.bags(-3, -19, 3.7); L.bags(6, -19.5, 3.1); L.bags(-27, 1, 3.1); L.bags(23, 12, 3.1, 'z'); L.bags(-10, 13, 3.1); L.bags(20, -30, 3.1, 'z'); L.barrier(3, 0, .0); L.barrier(-22, -36); L.barrier(-29, -39);
  // supply truck
  const truck = (x, z, ry) => { const s = Math.sin(ry), c = Math.cos(ry), at = (a, b) => [x + a * c + b * s, z - a * s + b * c]; let p = at(0, 1); L.box('rib', p[0], .8, p[1], 2.4, 1.9, 4.4, { ry, c: 0x59665c, solid: false }); p = at(0, -2.4); L.box('plate', p[0], .6, p[1], 2.3, 1.6, 1.8, { ry, c: 0x4a5650, solid: false }); p = at(0, -2.7); L.box('glow', p[0], 1.5, p[1], 2.1, .55, 1.5, { ry, c: 0x1c2a30 }); for (const [a, b] of [[-1, -2.3], [1, -2.3], [-1, 1], [1, 1], [-1, 2.3], [1, 2.3]]) { p = at(a, b); L.put('cyl', 'asphalt', p[0], .05, p[1], 1, .4, 1, { rz: PI / 2, ry, c: 0x33373a, solid: false, y: 0 }); } const k = Math.abs(c) > .7; L.block(x, 0, z, k ? 2.4 : 6.6, 2.6, k ? 6.6 : 2.4); };
  truck(-1, -9, .0); truck(27, 29, PI / 2);
  // watchtowers with searchlights
  L.lights = []; for (const [x, z, a, sp] of [[32, -8, 2.2, .24], [-32, -24, -.6, -.2]]) { for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) L.box('plate', x + i * 1.2, 0, z + j * 1.2, .2, 5, .2, { c: 0x5a656b, cover: false }); L.box('plate', x, 5, z, 3.2, .2, 3.2, { c: 0x5a656b }); L.wall('x', z - 1.5, x - 1.6, x + 1.6, [], .95, 'rib', { y: 5.2, t: .1, c: 0x68747a }); L.wall('x', z + 1.5, x - 1.6, x + 1.6, [], .95, 'rib', { y: 5.2, t: .1, c: 0x68747a }); L.wall('z', x - 1.5, z - 1.6, z + 1.6, [], .95, 'rib', { y: 5.2, t: .1, c: 0x68747a }); L.wall('z', x + 1.5, z - 1.6, z + 1.6, [], .95, 'rib', { y: 5.2, t: .1, c: 0x68747a }); L.box('rib', x, 7.9, z, 3.6, .15, 3.6, { c: 0x4c585e, solid: false }); for (const i of [-1, 1]) for (const j of [-1, 1]) L.box('plate', x + i * 1.5, 5.2, z + j * 1.5, .1, 2.7, .1, { solid: false, c: 0x5a656b });
    const len = 24, cone = new T.Mesh(new T.ConeGeometry(3.6, len, 20, 1, true).translate(0, -len / 2, 0).rotateX(-PI / 2), beamMat()); cone.position.set(x, 7.6, z); L.add(cone); const spot = new T.Mesh(new T.CircleGeometry(4, 24).rotateX(-PI / 2), new T.MeshBasicMaterial({ color: 0xbfd6e6, transparent: true, opacity: .2, blending: T.AdditiveBlending, depthWrite: false, fog: false })); L.add(spot);
    const s = { x, z, a, sp, sx: 0, sz: 0, on: true, t: 0 }; L.lights.push(s); L.tick.push(dt => { s.t += dt; const b = a + Math.sin(s.t * sp) * 1.1, r = 17 + Math.sin(s.t * .31) * 4; s.sx = x - Math.sin(b) * r; s.sz = z - Math.cos(b) * r; spot.position.set(s.sx, .06, s.sz); cone.lookAt(s.sx, 0, s.sz); }); }
  // light poles
  for (const [x, z, on] of [[-20, 24, 1], [2, 30, 1], [20, 14, 1], [-24, -5, 1], [5, -15, 1], [22, -24, 1], [-27, -37, 1]]) { L.put('cyl', 'plate', x, 0, z, .16, 5.6, .16, { c: 0x5c676d, map: false, cover: false }); L.box('plate', x + .5, 5.5, z, 1.2, .1, .14, { solid: false, c: 0x5c676d }); if (on) L.lamp(x + .9, 5.36, z, 0xffd9a0, 46); }
  // the three jammers
  L.jam = [['jammer_west', -27, -8], ['jammer_tower', 26, 9], ['jammer_depot', 20, -26]].map(([id, x, z]) => { const o = mesh(pack([[rbox(1.3, 1.1, .9, .05), [0x4a5552, .5, .4], 0, .55, 0], [rbox(1.1, .5, .06, .02), M.black, 0, .75, .46], [cyl(.06, .09, 4.4, 8), M.steel, 0, 3.2, 0], [rbox(1.9, .06, .06), M.steel, 0, 5, 0], [rbox(1.4, .06, .06), M.steel, 0, 4.4, 0], [rbox(.06, .06, 1.5), M.steel, 0, 4.7, 0], [cyl(.02, .02, .8, 5), M.steel, .9, 5.3, 0], [cyl(.02, .02, .8, 5), M.steel, -.9, 5.3, 0]])); o.position.set(x, 0, z); L.add(o); const led = new T.Mesh(ball(.13, 10, 8), new T.MeshBasicMaterial({ color: 0xff3020, toneMapped: false })); led.position.set(0, 5.5, 0); o.add(led); const p2 = new T.Mesh(new T.BoxGeometry(.7, .1, .02), led.material); p2.position.set(0, .8, .5); o.add(p2); L.block(x, 0, z, 1.4, 1.2, 1);
    const lamp = { p: new V3(x, 2.4, z + 1), c: new T.Color(0xff3020), i: 14, pulse: 3, ph: x, on: true }; L.lamps.push(lamp); let t = x; const j = { x, z, off: false, kill(){ j.off = true; led.material.color.set(0x5fe08a); lamp.c.set(0x5fe08a); lamp.pulse = 0; lamp.i = 5; } }; L.tick.push(dt => { t += dt; if (!j.off) led.scale.setScalar(Math.sin(t * 6) > 0 ? 1.2 : .5); }); L.use[id] = { x, z: z + 1.1, hold: 1.6, verb: 'Disable jammer', done: j.kill }; return j; });
  L.boom = [[10, 20], [-15, -3], [24, 24], [10, -13]];
  L.tick.push(dt => { L.th = (L.th === undefined ? 6 : L.th) - dt; if (L.th < 0) { L.th = rand(11, 26); L.bolt = 1; setTimeout(() => snd.play('thunder', null, .8), 700); } L.bolt = Math.max(0, (L.bolt || 0) - dt * 2.4); const b = L.bolt > .75 || (L.bolt > .35 && L.bolt < .55) ? L.bolt : 0; sky.material.uniforms.bolt.value = b * .8; hemi.intensity = hemi.base + b * 3.4; });
  // fuel depot: tanks with a high catwalk beside them
  for (const x of [27.5, 32]) { L.put('cyl', 'rib', x, 0, -17.5, 3.6, 3.4, 3.6, { c: 0x7d8a86, metal: true }); L.put('cyl', 'plate', x, 3.4, -17.5, 3.2, .3, 3.2, { c: 0x5a656b, solid: false }); }
  L.catwalk(9, 24, -21.6, -19.8, 3, 'w'); L.stairs(4.6, -20.7, 1.8, 3, 1, 0); L.box('rib', 20.5, 3, -20.9, 2, 1.05, .12, { c: 0x68747a, cover: false });
  // main gate and guard hut; reinforcements arrive here
  L.barrier(25, 41, 0); L.barrier(31.4, 41.4, 0); L.box('concrete', 34, 0, 34.8, 2.6, 2.7, 2.6, { c: 0x87918f }); L.box('glow', 34, 1.3, 33.45, 1.6, .8, .06, { c: 0xe8b96a, b: .9 });
  // cliff edge with a rope winch: the way out
  for (let i = 0; i < 12; i++) L.put('rock', 'concrete', -38 + R() * 3, -.4, 40 + i * .95, 1.6 + R(), 1 + R() * 1.3, 1.6, { c: 0x59625f, ry: R() * 3 }); const winch = mesh(pack([[rbox(1, .5, .8, .04), M.gun2, 0, .25, 0], [cyl(.2, .2, .7, 14), M.tan, 0, .65, 0, 0, 0, PI / 2], [rbox(.1, 1.6, .1), M.steel, -.6, .8, 0], [ball(.1), M.lume, -.6, 1.65, 0]])); winch.position.set(-34.6, 0, 47); L.add(winch); L.lamps.push({ p: new V3(-34, 1.9, 46.6), c: new T.Color(0xb8e04a), i: 14, pulse: 2, ph: 0, on: true });
  L.zone('courtyard_entry', -11, 26.5, 3.4); L.zone('cliff_lz', -32.5, 46, 3.6); L.use.bunker_terminal = { x: 0, z: -38.3, hold: 2.6, verb: 'Extract drive' }; L.start = [-20, 48, 0];
  L.spawns = { courtyard: [{ x: -20, z: 26, patrol: [[-20, 16], [0, 15], [0, 25], [-22, 26]] }, { x: 22, z: -12, patrol: [[23, -18], [23, 0], [10, 0], [10, -15]] }, { x: 29, z: -12, patrol: [[25, -24], [31, -24], [31, -12], [24, -12]] }, { x: -24, z: -4, patrol: [[-24, -2], [-10, -5], [-10, -21], [-25, -25]] }], watchtower: [{ x: 32, z: -8, y: 5.2, yaw: 2.4 }, { x: -32, z: -24, y: 5.2, yaw: -2 }], bunker_hall: [{ x: -7, z: -31, yaw: PI }, { x: 7.6, z: -31, yaw: PI }, { x: 3, z: -35.6, yaw: PI }], main_gate: [[28, 42], [26, 44], [30, 44], [27, 46], [29.5, 47], [25, 46], [31, 46], [28, 49]] };
  L.onStep = (i, now) => { if (i >= 1) L.openBreach(); if (i >= 2) L.blast.forEach(d => d.go(now)); }; L.openBreach();
  L.fly = [[[-30, 7, 46], [2, 1, 0]], [[-12, 3.4, 33], [6, 2, -30]]]; L.finish(); return L;
},
/* ---------- Mission 2: ruined river city, hazy day ---------- */
function(env){
  const L = new Level(), R = L.R; L.bounds = [-26, 26, -84, 62];
  mood(env, { fogK: .6, lift: [0xc8b08c, .5], amb: 3.4, wash: .7, sunK: 3.1, dir: [.5, .72, .42], sky: { orb: 1.1, size: .9985, cloud: .8 }, env: 'day' });
  groundPlane(L, 'asphalt', -60, 60, -42, 90, 0x8f8a84); L.pit = (x, z) => z < -42 && Math.abs(x) > 7.5;
  for (const s of [-1, 1]) L.box('concrete', s * 10, 0, 10, 3.4, .16, 104, { c: 0xbdb5a6, solid: false }); // pavements
  for (let z = 56; z > -38; z -= 5) L.box('plaster', 0, 0, z, .18, .02, 2.2, { c: 0xe5ddca, solid: false });
  const WALLC = [0xd8c4a4, 0xc9a88a, 0xb9b2a4, 0xc7b79a, 0xa9958a];
  // a block of flats: solid upper floors, windows, balconies and a broken skyline
  const block = (x0, x1, z0, z1, h, c, o = {}) => { const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, y0 = o.open ? 3.4 : 0; L.box(o.m || 'plaster', cx, y0, cz, w, h - y0, d, { c, cover: false, map: !o.open }); L.box('concrete', cx, h, cz, w + .5, .35, d + .5, { c: 0xa79f90, solid: false });
    for (let i = 0; i < 9; i++) { const s = .6 + R() * 2.3; L.box(o.m || 'plaster', x0 + R() * w, h - .4, z0 + R() * d, s, s * (.5 + R()), s, { ry: R(), rz: R() * .5 - .25, c, solid: false }); }
    for (const [face, dir] of [[x1, 1], [x0, -1]]) for (let y = o.open ? 4.4 : 1.2; y < h - 2; y += 3) for (let z = z0 + 1.6; z < z1 - 1; z += 2.7) { const r = R(); L.box('plate', face, y, z, .08, 1.6, 1.15, { c: r < .3 ? 0x1b1d1e : 0x3a474e, solid: false }); L.box('concrete', face + dir * .06, y - .14, z, .3, .13, 1.5, { c: 0xb7ae9d, solid: false }); if (r > .84 && y > 3) { L.box('concrete', face + dir * .55, y - .3, z, 1.1, .14, 2.1, { c: 0xada390, solid: false }); L.box('plate', face + dir * 1.05, y - .16, z, .05, .85, 2.1, { c: 0x49524f, solid: false }); } else if (r < .12) L.box('asphalt', face + dir * .03, y + 1.4, z, .1, 1.5, 1.7, { c: 0x2b2825, solid: false }); }
    for (const [face, dir] of [[z1, 1], [z0, -1]]) for (let y = o.open ? 4.4 : 1.2; y < h - 2; y += 3) for (let x = x0 + 1.6; x < x1 - 1; x += 2.8) L.box('plate', x, y, face + dir * .01, 1.15, 1.6, .08, { c: R() < .4 ? 0x1b1d1e : 0x3a474e, solid: false }); };
  // left side, right side; alleys run behind both rows so either team can flank
  block(-19, -11.6, 36, 60, 13, WALLC[0]); block(-19, -11.6, 10, 30, 11, WALLC[1], { open: true }); block(-19, -11.6, -14, 4, 15, WALLC[2], { m: 'brick' }); block(-19, -11.6, -36, -20, 10, WALLC[3]);
  block(11.6, 19, 42, 60, 11, WALLC[4], { m: 'brick' }); block(11.6, 19, 16, 36, 15, WALLC[0]); block(11.6, 19, -8, 10, 12, WALLC[3], { open: true }); block(11.6, 19, -36, -14, 13, WALLC[1]);
  for (const s of [-1, 1]) { for (let i = 0; i < 6; i++) block(s > 0 ? 23.6 : -34, s > 0 ? 34 : -23.6, 44 - i * 17, 60.5 - i * 17, 9 + R() * 9, WALLC[(i + (s > 0 ? 2 : 0)) % 5], { m: i % 2 ? 'brick' : 'plaster' }); L.block(s * 25, 0, 10, 2.8, 8, 106, { ghost: true, map: false }); }
  // open ground floors: cafe on the left, arcade on the right
  const room = (x0, x1, z0, z1, c, st) => { L.wall('z', st > 0 ? x1 : x0, z0, z1, [[z0 + 2, z0 + 4.8], [z0 + 7, z0 + 10, 1], [z0 + 12, z0 + 14.8]], 3.4, 'plaster', { c }); L.wall('z', st > 0 ? x0 : x1, z0, z1, [[z0 + 8, z0 + 11]], 3.4, 'plaster', { c }); L.wall('x', z0, x0, x1, [[x0 + 2.4, x0 + 5.2]], 3.4, 'plaster', { c }); L.wall('x', z1, x0, x1, [[x0 + 2.4, x0 + 5.2]], 3.4, 'plaster', { c }); };
  room(-19, -11.6, 10, 30, WALLC[1], 1); room(11.6, 19, -8, 10, WALLC[3], -1);
  L.box('wood', -16.4, 0, 21, 1, 1.1, 5, { c: 0x8d6d4e }); L.box('wood', -13.6, 0, 27, 1.3, .85, 1.3, { c: 0x8d6d4e }); L.crate(15.5, 5, 1.2, .2); L.crate(17, -2, 1.1); L.box('wood', 14, 0, -3, 1, 1.1, 3.4, { c: 0x8d6d4e });
  L.lamp(-15, 3.2, 20, 0xffd9a0, 10); L.lamp(15, 3.2, 1, 0xffd9a0, 10);
  // wrecked cars, a bus and barricades
  const car = (x, z, ry, c, burnt) => { const s = Math.sin(ry), q = Math.cos(ry), at = (a, b) => [x + a * q + b * s, z - a * s + b * q]; L.box('plate', x, .32, z, 1.8, .62, 4.2, { ry, c, solid: false }); let p = at(0, .2); L.box('plate', p[0], .9, p[1], 1.55, .55, 2.1, { ry, c: burnt ? 0x24211f : 0x2c3a42, solid: false }); L.box('plate', p[0], 1.43, p[1], 1.45, .07, 1.8, { ry, c, solid: false }); for (const [a, b] of [[-.85, -1.35], [.85, -1.35], [-.85, 1.35], [.85, 1.35]]) { p = at(a, b); L.put('cyl', 'asphalt', p[0], .12, p[1], .64, .24, .64, { rz: PI / 2, ry, c: 0x2a2a2a, solid: false }); } const k = Math.abs(q), j = Math.abs(s); L.block(x, 0, z, 1.8 * k + 4 * j, 1.35, 4 * k + 1.8 * j, { metal: true }); };
  car(-5.4, 47, .15, 0x8d3b30); car(4.6, 40, -.3, 0x3a3532, true); car(5.6, 28, .1, 0x5a7482); car(-6, 7, .2, 0x3a3532, true); car(5, 3, 1.4, 0xb8a06a); car(6, -21, .25, 0x8d3b30);
  L.box('plate', -1.6, .45, 21, 9.6, 2.5, 2.5, { ry: .16, c: 0xb58a3c, solid: false }); L.box('glow', -1.6, 1.7, 21, 9.3, .8, 2.54, { ry: .16, c: 0x1d2628 }); L.box('plate', -1.6, 2.95, 21, 9.4, .12, 2.3, { ry: .16, c: 0x8c6b30, solid: false }); L.block(-1.6, 0, 21, 9.6, 3, 3, { metal: true }); for (const [x, z] of [[-5, 22.8], [2, 21.6], [-5, 20.2], [2, 19.2]]) L.put('cyl', 'asphalt', x, .05, z, .95, .3, .95, { rx: PI / 2, c: 0x262626, solid: false });
  // the second bus lies along the left kerb and is hollow: a covered route towards the nest
  { const x = -5.6, z = -18.5, l = 11, c = 0x7d8f86; for (const s of [-1, 1]) { L.box('plate', x + s * 1.4, 0, z, .14, 1.15, l, { c, metal: true, cover: false }); L.box('plate', x + s * 1.4, 2.35, z, .14, .5, l, { c, solid: false }); for (let i = 0; i < 6; i++) L.box('plate', x + s * 1.4, 1.1, z - l / 2 + .1 + i * (l - .2) / 5, .14, 1.3, .14, { c: 0x4c5552, solid: false }); L.put('cyl', 'asphalt', x + s * 1.35, 0, z - 3.6, .95, .3, .95, { rz: PI / 2, c: 0x262626, solid: false }); L.put('cyl', 'asphalt', x + s * 1.35, 0, z + 3.6, .95, .3, .95, { rz: PI / 2, c: 0x262626, solid: false }); } L.box('plate', x, 2.85, z, 2.94, .12, l, { c: 0x66776f, metal: true }); for (let i = 0; i < 4; i++) L.box('burlap', x - .95, 0, z - 3.6 + i * 2.1, .7, .45, .6, { c: 0x43505a, solid: false }); }
  // balcony gun positions over the market
  for (const s of [-1, 1]) { const z = s < 0 ? 18 : 26; L.box('concrete', s * 10.6, 3.7, z, 2.1, .18, 4.4, { c: 0xada390, cover: false, map: false }); for (const [a, b, w, d] of [[9.6, z, .1, 4.4], [10.6, z - 2.15, 2, .1], [10.6, z + 2.15, 2, .1]]) L.box('rib', s * a, 3.88, b, w, .6, d, { c: 0x6f6a5c, cover: false, map: false }); }
  // market stalls
  for (const [x, z, c] of [[-9.6, 12, 0xa8452f], [9.4, 29.5, 0x3f6f73], [-9.4, 45, 0xb98a35]]) { L.box('wood', x, 0, z, 1.6, .95, 2.6, { c: 0x9a7b58 }); for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) L.box('wood', x + i * .85, 0, z + j * 1.3, .08, 2.4, .08, { solid: false }); L.box('burlap', x, 2.35, z, 2.3, .06, 3.1, { rz: x < 0 ? -.16 : .16, c, solid: false }); }
  for (const [x, z, r] of [[-2, 52, 0], [2.4, 52.4, .1], [-7, 34, 0], [0, 33.5, .1], [7.6, 14, 0], [-1.5, 12, -.1], [-8, -3, 0], [1.5, -4, .1], [7.8, -8, 0], [1, -17, 0]]) L.barrier(x, z, r);
  L.bags(3.5, 34, 3.1); L.bags(-3.5, -4.4, 2.5); L.bags(4, -13, 3.1); L.bags(-9, 16, 2.5, 'z'); L.bags(9, -24, 2.5); L.bags(-21, 7, 2.5); L.bags(21.4, -11, 2.5); L.bags(21.3, 13, 2.5); L.bags(-21.3, -17, 2.5);
  for (const [x, z, s] of [[-9.6, 39, 1.3], [9.4, 45, 1.2], [9.8, 22, 1.2], [-21.6, 26, 1.2], [21.5, 26, 1.3], [-21.4, -6, 1.2], [21.6, 0, 1.2], [-9.4, -8, 1.2], [21.2, -26, 1.3], [-21.4, -30, 1.2]]) L.crate(x, z, s, R());
  // rubble spills
  for (const [x, z, n, r] of [[-10, 32.6, 26, 2.6], [10.4, 12.8, 26, 2.6], [-10, -17, 24, 2.4], [9.6, 39, 18, 2], [-6, 26, 12, 2], [5, -30, 14, 2.6], [-21, -40, 14, 2]]) for (let i = 0; i < n; i++) { const a = R() * 6.3, q = R() * r, s = .2 + R() * .6 * (1.3 - q / r); L.put(i % 3 ? 'rock' : 'box', 'concrete', x + Math.cos(a) * q, -.08 * s, z + Math.sin(a) * q, s * 1.3, s * .7, s, { ry: a, rz: R() * .5, c: pick2(R, WALLC), solid: false }); }
  // street furniture
  for (const [x, z, lean] of [[-8.7, 50, 0], [8.7, 33, .12], [-8.7, 14, 0], [8.7, -3, -.5], [-8.7, -20, 0]]) { L.put('cyl', 'plate', x, 0, z, .16, 6.4, .16, { c: 0x4c5552, rz: lean, map: false, cover: false, solid: !lean }); if (!lean) L.box('plate', x + (x < 0 ? .7 : -.7), 6.2, z, 1.5, .12, .25, { c: 0x4c5552, solid: false }); }
  // turret nest closing the street
  L.wall('x', -34, -11.6, -3.4, [], 2.6, 'concrete', { c: 0xbfb8aa, t: .8 }); L.wall('x', -34, 3.4, 7, [], 2.6, 'concrete', { c: 0xbfb8aa, t: .8 }); L.bags(0, -32.2, 6.2, 'x', 3); L.bags(-3.2, -34, 3, 'z', 3); L.bags(3.2, -34, 3, 'z', 3); L.box('rib', 0, 3.1, -35.5, 7.4, .15, 4.4, { c: 0x6a7264 }); for (const x of [-3.4, 3.4]) L.box('wood', x, 0, -37.4, .2, 3.1, .2, { solid: false }); L.nest = { x: 0, z: -34 };
  L.wall('x', -39.5, -24, -8, [], 2.4, 'concrete', { c: 0xbfb8aa }); L.wall('x', -39.5, 8, 24, [], 2.4, 'concrete', { c: 0xbfb8aa });
  // the bridge: deck, broken parapets, trusses, river
  const water = new T.Mesh(new T.PlaneGeometry(260, 160).rotateX(-PI / 2), new T.MeshStandardMaterial({ color: 0x5c6a62, roughness: .16, metalness: .5, normalMap: baked.mud.normalMap })); water.position.set(0, -8, -122); water.material.normalMap.repeat.set(1, 1); L.add(water);
  L.box('concrete', 0, -9, -41.6, 120, 8.95, .8, { c: 0xa9a294, solid: false }); L.box('concrete', 0, -1.2, -50, 15, 1.2, 17, { c: 0xb7b0a2, solid: false }); L.box('concrete', 0, -1.2, -75, 15, 1.2, 18, { c: 0xb7b0a2, solid: false }); L.box('concrete', -4.4, -1.2, -62.2, 5.6, 1.2, 8.4, { c: 0xa49d90, solid: false }); L.box('concrete', 4.6, -5.2, -62, 6, 1, 9, { c: 0x9c9588, rx: .55, solid: false });
  L.block(3.6, -1, -62.2, 7.8, 2, 7.4, { ghost: true, cover: false }); L.pit = (x, z) => z < -42 && (Math.abs(x) > 7.5 || (x > -1.6 && z < -58.5 && z > -66));
  for (const s of [-1, 1]) { L.block(s * 17, 0, -63, 19.2, 3, 44, { ghost: true, map: false, cover: false }); for (let z = -43; z > -83; z -= 2.5) { if (s > 0 && z < -57 && z > -67) continue; L.box('concrete', s * 7.3, 0, z, .3, 1, 2.1 + (R() < .25 ? -1 : 0), { c: 0xb7b0a2, solid: false }); } for (const z of [-46, -54, -70, -78]) { L.box('rib', s * 7.6, -1, z, .5, 9, .5, { c: 0x6f5a48, solid: false }); L.box('rib', s * 7.6, 3, z - 4, .35, 9.6, .35, { rx: .78, c: 0x6f5a48, solid: false }); } L.box('rib', s * 7.6, 7.6, -50, .5, .5, 14, { c: 0x6f5a48, solid: false }); L.box('rib', s * 7.6, 7.6, -74, .5, .5, 14, { c: 0x6f5a48, solid: false }); }
  for (const z of [-46, -54, -70, -78]) L.box('rib', 0, 7.7, z, 15.4, .4, .4, { c: 0x6f5a48, solid: false }); for (const [x, z] of [[-6, -47], [6, -52], [-5, -74], [5, -72]]) L.box('concrete', x, -10, z, 2.6, 9.5, 3, { c: 0x9c9588, solid: false });
  L.barrier(-4.6, -45); L.barrier(3, -47.5); L.bags(-2, -51, 3.1); L.barrier(4.6, -55); L.bags(-5, -57, 2.5); L.barrier(-4.5, -68); L.bags(1.8, -69.5, 3.1); L.barrier(5.4, -72); L.crate(-5.6, -74, 1.2, .2); L.crate(5.8, -66.9, 1.1);
  // the convoy: an armoured carrier with its rear doors blown open and an empty cradle
  { const x = 2.4, z = -78, c = 0x5d6450; L.box('plate', x, .7, z, 2.8, 2.1, 5.4, { c, solid: false }); L.box('plate', x, .6, z - 3.4, 2.7, 1.5, 1.6, { c: 0x515846, solid: false }); L.box('glow', x, 1.5, z - 3.7, 2.3, .5, 1.1, { c: 0x1c2628 }); L.box('asphalt', x, .9, z + 2.68, 2.3, 1.7, .08, { c: 0x201d1a, solid: false }); for (const s of [-1, 1]) { L.box('plate', x + s * 1.9, .85, z + 3.1, 1.2, 1.8, .1, { ry: s * -.7, c, solid: false }); for (const k of [-3.4, -1.2, 1.7]) L.put('cyl', 'asphalt', x + s * 1.35, 0, z + k, 1.15, .4, 1.15, { rz: PI / 2, c: 0x242424, solid: false }); } L.block(x, 0, z - .7, 2.9, 2.8, 7, { metal: true }); fire(L, x - .6, 2.7, z - 2.6, 1.3); L.crate(-2.4, -79.5, 1.1, .3); L.box('plate', 0.2, 0, -80.6, 1.2, .5, .8, { ry: .3, c: 0x3d4642, solid: false }); }
  L.zone('convoy_wreck', 1.4, -73.4, 3.4); L.zone('bridge_south_exit', 0, -40.5, 4.5); L.start = [0, 58, 0];
  L.npc = { LIEUTENANT: { x: .4, z: -75.6, yaw: PI, sit: true } };
  L.spawns = { market_square: [{ x: -4, z: 30, alert: false }, { x: 6, z: 20 }, { x: -14, z: 15 }, { x: 4, z: 9 }, { x: -7, z: 24 }, { x: 8, z: 36 }], market_balcony: [{ x: -10.7, z: 18, y: 3.88 }, { x: 10.7, z: 26, y: 3.88 }], bridge_entry: [[0, -34]], bridge_bus_flank: [[-9, -27], [8.6, -21], [15, -4], [4, -29]], bridge_mid: [[-4, -58.5], [-3, -55], [4, -52]], convoy_wreck: [[-4, -70], [4, -73], [-3, -77], [5.6, -69]] };
  L.supply = [['frag', -8.9, -13], ['frag', 9.4, -17], ['ammo', 9.2, -14.5], ['ammo', -9.4, 33.4], ['med', -16, 13], ['frag', 14.4, 8.5], ['ammo', -21.6, -20], ['med', -6, -46.4]];
  // skyline beyond the river
  for (let i = 0; i < 34; i++) { const a = (i / 33 - .5) * 2.5, r = 170 + R() * 50, h = 12 + R() * 42; L.box('plaster', Math.sin(a) * r, -8, -42 - Math.cos(a) * r, 12 + R() * 12, h, 12, { ry: a, c: 0x8f8577, solid: false }); }
  fire(L, 4.6, .9, 40, 1.2); fire(L, -6, .9, 7, 1.1); fire(L, -14.2, 11.3, 20, 2.4); fire(L, 15, 13, -26, 2.6);
  L.boom = [[8, 37], [-8.4, 24], [8.6, 7], [-7.5, -26], [5.5, -44.5], [-21, 14]];
  L.fly = [[[6, 9, 60], [-2, 3, 10]], [[-3, 3, 36], [1, 2, -34]]]; L.finish(); return L;
},
/* ---------- Mission 3: offshore relay rig, storm at dusk ---------- */
function(env){
  const L = new Level(), R = L.R; L.bounds = [-26, 26, -60, 50]; L.wet = true;
  mood(env, { fogK: .62, lift: [0x43566a, .32], amb: 6.2, wash: .5, sunK: 3.6, dir: [-.75, .42, -.35], sky: { topK: 1.1, orb: .8, size: .9984, cloud: 1, dir: [-.75, .16, -.6] }, env: 'storm', roofs: [[-16.6, 16.6, -46, 12.4]] });
  // sea far below, and the deck standing over it on legs
  const sea = new T.Mesh(new T.PlaneGeometry(700, 700, 40, 40).rotateX(-PI / 2), new T.MeshStandardMaterial({ color: 0x1c2f3a, roughness: .3, metalness: .35, normalMap: baked.mud.normalMap })), sp = sea.geometry.attributes.position; for (let i = 0; i < sea.geometry.attributes.uv.count; i++) sea.geometry.attributes.uv.setXY(i, sp.getX(i) / 26, sp.getZ(i) / 26); sea.position.y = -19; L.add(sea); let st = 0; L.tick.push(dt => { st += dt; for (let i = 0; i < sp.count; i++) sp.setY(i, Math.sin(sp.getX(i) * .06 + st * 1.1) * 1.2 + Math.sin(sp.getZ(i) * .09 - st * .8) * 1); sp.needsUpdate = true; sea.material.normalMap.offset.y = st * .02; });
  const dk = groundPlane(L, 'plate', -26, 26, -60, 50, 0x67747a); dk.material.roughness = .32; dk.material.metalness = .5; L.box('rib', 0, -2.4, -5, 52, 2.3, 110, { c: 0x4d4238, solid: false }); for (const x of [-20, 20]) for (const z of [-50, -8, 38]) L.put('cyl', 'rib', x, -30, z, 5, 28, 5, { c: 0x8a5a2c, solid: false });
  // perimeter: rails with an invisible stop
  for (const [ax, at, a, b] of [['x', 49.6, -26, 26], ['x', -59.6, -26, 26], ['z', -25.6, -60, 50], ['z', 25.6, -60, 50]]) { const l = b - a, m = (a + b) / 2; for (const y of [.55, 1.1]) L.box('plate', ax === 'x' ? m : at, y, ax === 'x' ? at : m, ax === 'x' ? l : .07, .07, ax === 'x' ? .07 : l, { c: 0xb98a2f, solid: false }); for (let p = a; p <= b; p += 3) L.box('plate', ax === 'x' ? p : at, 0, ax === 'x' ? at : p, .08, 1.15, .08, { c: 0xb98a2f, solid: false }); L.block(ax === 'x' ? m : at, 0, ax === 'x' ? at : m, ax === 'x' ? l : .3, 2.6, ax === 'x' ? .3 : l, { ghost: true, cover: false }); }
  const C = 0x8b9698, w = (ax, at, a, b, g = [], h = 4.2, o = {}) => L.wall(ax, at, a, b, g, h, 'rib', { c: C, t: .5, metal: true, ...o }), ceil = (x0, x1, z0, z1, h) => L.box('plate', (x0 + x1) / 2, h, (z0 + z1) / 2, x1 - x0 + .6, .3, z1 - z0 + .6, { c: 0x525b5e, map: false });
  // lower deck
  L.box20(-7, 34, 0, 0xa0522f); L.box20(7.5, 37, PI / 2, 0x3f6a78); L.box20(9, 24, 0, 0xa8862f); L.box20(-9.5, 21, PI / 2, 0x3f6a78); L.box20(-9.5, 21, PI / 2, 0x3f6a78);
  for (const [x, z, s] of [[1, 36, 1.2], [2.2, 35.2, 1], [-1.5, 28, 1.3], [4, 19, 1.2], [-3.5, 17, 1.2], [12, 31, 1.2]]) L.crate(x, z, s, R(), 0, 0x9aa09a); for (const [x, z] of [[-3, 40], [4, 29.6], [4.8, 29.2], [-13, 27.5], [11.4, 17]]) L.drum(x, z, 0x3f6a78); L.barrier(0, 23.4, 0, 0xc4a24a); L.barrier(-4.5, 30, PI / 2, 0xc4a24a); L.barrier(4, 41, 0, 0xc4a24a);
  L.catwalk(13, 16, 14, 34, 3, 's'); L.stairs(14.5, 38.2, 1.8, 3, 0, -1); L.catwalk(-16, -13, 14, 32, 3, ''); L.catwalk(-13, 13, 13.6, 15.4, 3, 'ew');
  // crane and pipe racks, for silhouette
  L.box('rib', -20.5, 0, 24, 2.2, 16, 2.2, { c: 0xb98a2f }); L.box('rib', -12, 15, 24, 26, 1.2, 1.2, { c: 0xb98a2f, solid: false }); L.box('plate', -4, 6, 24, .1, 9, .1, { c: 0x2c3032, solid: false }); L.box20(-4, 24, .3, 0xa0522f); const hung = L.batches['box~rib'].pop(); hung[0].elements[13] += 6; L.batches['box~rib'].push(hung); L.col.pop(); L.covers.pop(); L.batches['box~plate'].splice(-2);
  for (const x of [-15, -13.6, 14, 15.2]) L.put('cyl', 'plate', x, 4.7, -1, .5, 26, .5, { rx: PI / 2, c: 0x7a6a50, solid: false }); L.box('rib', 14, 4.6, -34, 1.4, 22, 1.4, { c: 0x9c9f98, solid: false }); L.box('glow', 14, 26.8, -34, .7, .7, .7, { c: 0xff3020, b: 2 });
  // refinery block: a spine corridor with plant rooms either side, control tower room to the east
  w('x', 12, -16, 16, [[-1.6, 1.6], [-12.8, -10]]); w('z', -16, -45, 12, [[-32, -29]]); w('z', 16, -45, 12); w('z', -2.6, -14, 12, [[4, 7], [-9, -6]], 4.2, { t: .3 }); w('z', 2.6, -14, 12, [[6, 9]], 4.2, { t: .3 }); w('x', -1, 2.6, 16, [[8, 11]], 4.2, { t: .3 }); w('x', -2, -16, -2.6, [[-11, -8]], 4.2, { t: .3 }); w('x', -14, -16, 16, [[-1.8, 1.8]], 5); ceil(-16, 16, -14, 12, 4.2);
  L.air = L.door('x', 0, 12, 3.2, 2.7); for (const [x, z] of [[-10, 6], [-6.5, 8.8], [-12, -8], [-6, -6], [7, 3], [12, 7]]) { L.put('cyl', 'rib', x, 0, z, 1.9, 3.2, 1.9, { c: 0x8a7a55, metal: true, cover: false }); L.put('cyl', 'plate', x, 3.1, z, .5, 1.1, .5, { c: 0x6b6f70, solid: false }); L.block(x, 0, z, 1.8, 1.4, 1.8, { map: false }); } for (const [x, z] of [[-13.6, 2], [5, 9.8], [13.6, 2], [-4.4, -11.8]]) L.crate(x, z, 1.1, R(), 0, 0x9aa09a);
  for (const [x, z] of [[0, 8], [0, 0], [0, -9], [-9, 4], [-9, -8], [9, 5]]) L.lamp(x, 4, z, z < 0 ? 0xffb070 : 0xdfeadf, 15, { w: 1.4, d: .2, pulse: z === -9 ? 7 : 0 }); L.vents = [[2.2, 2], [-14.8, -5], [-7, 3.4], [-19, 0]];
  L.box('plate', 14.6, 0, -8, 1.1, .95, 6, { c: 0x4a5558 }); for (let i = 0; i < 4; i++) L.box('glow', 15.3, 1.2, -10.2 + i * 1.5, .06, .8, 1.2, { c: [0xe8a04a, 0x62c9b4, 0x62c9b4, 0xe8a04a][i], b: .9 }); L.box('plate', 6, 0, -7.5, 1.1, .95, 3, { c: 0x4a5558 }); L.lamp(10, 4, -7.5, 0xbfe6dd, 16, { w: 1.4, d: .2 }); L.use.control_console = { x: 13.2, z: -8, hold: 2.4, verb: 'Disable defenses' };
  // server vault
  L.vault = L.door('x', 0, -14, 3.6, 2.7); w('x', -45, -16, 16, [], 6); ceil(-16, 16, -45, -14, 6); for (const x of [-7, 7]) for (const z of [-22, -37]) L.box('glow', x, 5.92, z, 3.2, .1, 3.2, { c: 0x5a7486, b: .8 });
  for (const z of [-19.5, -24.5, -34.5, -39.5]) for (const x of [-11, 11]) for (let i = -1; i < 2; i++) { const a = x + i * 1.5; L.box('plate', a, 0, z, 1.45, 2.3, 1, { c: 0x353c40, metal: true, cover: i !== 0 }); for (const s of [-1, 1]) for (let k = 0; k < 4; k++) L.box('glow', a - .3 + R() * .5, .5 + k * .45, z + s * .51, .2 + R() * .5, .05, .03, { c: R() < .24 ? 0xffb048 : 0x62c9b4, b: .9 }); }
  L.barrier(-4, -22); L.barrier(4, -22); L.crate(-5, -29, 1.2, .2, 0, 0x9aa09a); L.crate(5.4, -31, 1.2, .1, 0, 0x9aa09a); L.lamp(0, 5.8, -20, 0xbfe0ea, 26, { w: 2, d: .3 }); L.lamp(-8, 5.8, -30, 0xff8a50, 22, { pulse: 3 }); L.lamp(8, 5.8, -30, 0xff8a50, 22, { pulse: 3 }); L.lamp(0, 5.8, -40, 0xbfe0ea, 30, { w: 2, d: .3 });
  L.box('plate', 0, 0, -36, 3.6, 1, 1.2, { c: 0x3d484c }); L.box('glow', 0, 1.15, -36.2, 3, .8, .06, { c: 0x83d8d0, b: .8 }); L.box('plate', 0, .3, -44.2, 9, 3.6, .3, { c: 0x2c3437, solid: false }); for (let i = 0; i < 5; i++) L.box('glow', -3.6 + i * 1.8, 1.5, -44, 1.5, 1.4, .06, { c: i % 2 ? 0x4aa79c : 0x34606a, b: .8 }); L.use.m3_drive = { x: 0, z: -34.6, hold: 1.1, verb: 'Take the drive' };
  L.npc = { KOVAC: { x: -3.1, z: -35.4, yaw: 2.7 }, KESTREL6: { x: 2.6, z: -29.5, yaw: .25, armed: true, late: true } };
  // west gangway: the way out to the boat
  L.exit = L.door('z', -16, -30.5, 3, 2.7); for (const [x, z] of [[-21.8, -24], [-19, -12], [-22.4, -2], [-18.8, 7]]) L.crate(x, z, 1.2, R(), 0, 0x9aa09a); L.barrier(-20.5, -18, 0, 0xc4a24a); L.barrier(-22, 13, 0, 0xc4a24a); L.barrier(-18.6, 33, 0, 0xc4a24a); L.drum(-23.6, 18, 0xa8452f); for (const z of [-26, -8, 9, 40]) { L.put('cyl', 'plate', -24.8, 0, z, .14, 4.4, .14, { c: 0x5c676d, cover: false }); L.lamp(-24.4, 4.3, z, 0xffc080, 34); } for (const [x, z] of [[12, 40], [-11, 16.5], [0, 31]]) L.lamp(x, 5.4, z, 0xffc080, 44, { bulb: x !== 0 });
  const boat = mesh(pack([...[-1, 1].map(s => [new T.CapsuleGeometry(.34, 3.8, 4, 12), [0x23282a, .8, 0], s * .85, .4, 0, PI / 2]), [new T.CapsuleGeometry(.32, 1.2, 4, 12), [0x23282a, .8, 0], 0, .46, -2.1, 0, 0, PI / 2], [rbox(1.5, .12, 4, .03), M.gun2, 0, .25, 0], [rbox(.6, .9, .6, .05), M.gun, 0, .7, .5], [rbox(.4, .8, .5, .06), M.black, 0, .8, 2.3]])); boat.position.set(-23, .5, 43.5); L.add(boat); for (const z of [41.5, 45.5]) { L.box('plate', -24.6, 0, z, .16, 3.2, .16, { c: 0xb98a2f, cover: false }); L.box('plate', -23.8, 3.1, z, 1.8, .14, .14, { c: 0xb98a2f, solid: false }); }
  L.zone('refinery_airlock', 0, 14.5, 3.4); L.zone('server_vault', 0, -30, 4.5); L.zone('zodiac_dock', -21.5, 42, 3.4); L.start = [0, 46, 0];
  L.spawns = { lower_deck: [{ x: -2, z: 26, patrol: [[-2, 25], [6, 27], [6, 21]] }, { x: 6, z: 20 }, { x: -11, z: 25 }, { x: 2, z: 16.5 }], catwalks: [{ x: 14.5, z: 20, y: 3, yaw: PI }, { x: -14.5, z: 24, y: 3, yaw: PI }, { x: 0, z: 14.4, y: 3, yaw: PI }], refinery_corridor: [{ x: 0, z: -4 }, { x: -7, z: 3 }, { x: 9, z: 4 }, { x: -8, z: -10 }], control_tower: [{ x: 8, z: -11 }, { x: 11, z: -4 }, { x: 5, z: -4 }], vault_skylights: [[-7, -19], [7, -19], [-5, -41.5], [6, -41.5], [-13, -27], [13, -29]], escape_stairwell: [[-20, -20], [-22, -6], [-20, 6], [-21, 20], [-20, 30]] };
  L.supply = [['ammo', 14.5, 32], ['med', -10, 14], ['frag', -14, 20], ['ammo', 14.4, -12.4], ['med', 3.6, -12.8], ['ammo', -14.6, 10.4], ['ammo', -14.2, -43], ['frag', 14.2, -43], ['med', 14.2, -16], ['ammo', -23.8, 1.6]];
  L.onStep = (i, now) => { if (i >= 1) L.air.go(now); if (i >= 2) L.vault.go(now); }; L.onEvent = (e, now) => { if (e === 'dialogue:m3_ambush') L.exit.go(now); };
  L.boom = [[11.6, 28.5], [-12.6, 18], [-11.5, 10], [-19, -5], [-23, 24]]; L.tick.push(dt => { L.th = (L.th === undefined ? 5 : L.th) - dt; if (L.th < 0) { L.th = rand(9, 20); L.bolt = 1; setTimeout(() => snd.play('thunder', null, .9), 500); } L.bolt = Math.max(0, (L.bolt || 0) - dt * 2.4); const b = L.bolt > .75 || (L.bolt > .35 && L.bolt < .55) ? L.bolt : 0; sky.material.uniforms.bolt.value = b * .7; hemi.intensity = hemi.base + b * 2.6; });
  L.fly = [[[-22, 9, 49], [4, 1, 8]], [[0, 3.4, -17], [0, 1.4, -40]]]; L.finish(); return L;
},
/* ---------- Mission 4: pine ridge and abandoned airfield, dawn mist ---------- */
function(env){
  const L = new Level(), R = L.R; L.bounds = [-36, 36, -68, 68];
  mood(env, { fogK: .72, lift: [0xb9b4a6, .3], amb: 4.4, wash: .7, sunK: 3.4, dir: [.7, .4, -.45], sky: { orb: 1, size: .998, cloud: .9, dir: [.6, .2, -.75] }, env: 'day', ash: 0xe4e6e2 });
  groundPlane(L, 'mud', -110, 110, -120, 120, 0x6f7560); const tar = groundPlane(L, 'asphalt', -34, 34, -66, 3, 0x9a9d98); tar.position.y = .015;
  // a line of ground lights down the old runway, plus faded paint
  for (let z = -2; z > -64; z -= 7) L.box('plaster', 2, .015, z, .35, .012, 3.4, { c: 0xd9d3bd, solid: false }); for (const s of [-1, 1]) for (let z = -3; z > -64; z -= 10) L.box('plate', 2 + s * 7.5, 0, z, .24, .16, .24, { c: 0x54595a, solid: false });
  // pines: trunks are real cover, branches start above head height
  const keep = (x, z) => [[0, 62, 4], [18, 31, 5], [-3, 21, 5], [27, 11, 5], [-17, 30, 4.4], [-17, 45, 4.4], [-17, 16, 4.4], [0, 6, 4]].every(([a, b, r]) => dist2(x, z, a, b) > r), spots = [];
  const pine = (x, z, h, solid) => { L.put('cyl', 'wood', x, 0, z, .62, h * .55, .62, { c: 0x5a4a3c, solid, map: false, cover: false }); for (let k = 0; k < 4; k++) L.put('cone', 'mud', x, h * (.3 + k * .17), z, h * (.42 - k * .085), h * .3, h * (.42 - k * .085), { c: [0x3a5140, 0x43594a, 0x4a6150, 0x526a58][k], ry: k + x, solid: false }); };
  for (let i = 0, n = 0; i < 900 && n < 92; i++) { const x = -33 + R() * 66, z = 7 + R() * 58; if (!keep(x, z) || x > -21.5 && x < -12.5 || spots.some(s => dist2(s[0], s[1], x, z) < 3.4)) continue; spots.push([x, z]); pine(x, z, 9 + R() * 6, true); n++; }
  for (let i = 0; i < 130; i++) { const a = R() * PI * 2, r = 44 + R() * 34, x = Math.cos(a) * r, z = Math.sin(a) * r * 1.75; if (Math.abs(x) < 38 && Math.abs(z) < 70) continue; pine(x, z, 10 + R() * 8, false); }
  for (let i = 0; i < 70; i++) { const x = -34 + R() * 68, z = 6 + R() * 58; L.put('cone', 'mud', x, 0, z, .7 + R(), .5 + R() * .5, .7 + R(), { c: 0x5d6b48, ry: R() * 6, solid: false }); }
  // creek bed: water between two broken banks, a covered way forward on the left
  const wt = new T.Mesh(new T.PlaneGeometry(4.6, 60).rotateX(-PI / 2), new T.MeshStandardMaterial({ color: 0x4f605c, roughness: .14, metalness: .4, normalMap: baked.mud.normalMap })); wt.position.set(-17, .03, 36); L.add(wt); L.tick.push(dt => { wt.material.normalMap.offset.y += dt * .03; });
  for (const s of [-1, 1]) for (let z = 10; z < 62; z += 2.3) { if (s > 0 && [17, 31, 45].some(g => Math.abs(z - g) < 2.2)) continue; const k = 1.1 + R() * .5; L.put('rock', 'concrete', -17 + s * (3.6 + R() * .4), -.35, z, 2.4, k + .35, 2.9, { c: 0x747a6c, ry: R() * 6, solid: false }); L.block(-17 + s * 3.7, 0, z, 1.5, k * .8, 2.3); }
  // ridge outcrops where the sniper teams lie up
  L.perch = [[18, 31, 2.4], [-3, 21, 2.7], [27, 11, 2.5]]; for (const [x, z, h] of L.perch) { L.put('rock', 'concrete', x, -.8, z, 6.2, h + 1.2, 5.6, { c: 0x7d8276, ry: x, solid: false }); L.put('rock', 'concrete', x + 1.8, -.6, z + 1.3, 4, h * .9, 4, { c: 0x6c7268, ry: z, solid: false }); L.block(x, 0, z, 4, h, 3.6, { cover: false }); L.bags(x, z + 1.35, 2.5); for (let k = 0; k < 11; k++) L.batches['bag~burlap'][L.batches['bag~burlap'].length - 1 - k][0].elements[13] += h; const c = L.col[L.col.length - 1]; c.y0 = h; c.y1 = h + .8; L.covers.pop(); }
  for (const [x, z, s] of [[7, 52, 2], [-6, 44, 2.2], [9, 41, 1.9], [-7, 33, 1.9], [22, 47, 2.1], [6, 27, 2], [13, 15, 2.2], [-27, 22, 2], [28, 26, 1.9], [4, 11, 1.8]]) { L.put('rock', 'concrete', x, -.3, z, s * 1.35, s * .85, s * 1.1, { c: 0x7a8074, ry: x, solid: false }); L.block(x, 0, z, s * 1.05, s * .62, s * .9); } for (const [x, z, r] of [[2, 36, .3], [15, 55, -.4], [-28, 38, .1]]) { L.put('cyl', 'wood', x, 0, z, .75, 5, .75, { rz: PI / 2, ry: r, c: 0x5a4a3c, solid: false }); L.block(x, 0, z, 4.8, .8, .9); }
  // perimeter fence with a wide gap
  for (const [a, b] of [[-36, -20], [-14, -3.5], [3.5, 36]]) { L.block((a + b) / 2, 0, 3.4, b - a, 2.6, .2, { ghost: true, cover: false }); const pl = new T.Mesh(new T.PlaneGeometry(b - a, 2.4), new T.MeshStandardMaterial({ map: meshTex((b - a) / 1.1, 2.2), alphaTest: .35, side: T.DoubleSide, color: 0xa7a69c, roughness: .6 })); pl.position.set((a + b) / 2, 1.25, 3.4); L.add(pl); for (let x = a; x <= b; x += 3.2) L.put('cyl', 'plate', x, 0, 3.4, .1, 2.7, .1, { c: 0x7d7f78, solid: false }); }
  // hangars: curved roofs over plain walls; the left one is open
  const hangar = (x, z, wd, dp, open, c) => { const x0 = x - wd / 2, x1 = x + wd / 2, z0 = z - dp / 2, z1 = z + dp / 2, o = { c, t: .4, metal: true, door: 3.8 }; L.wall('x', z1, x0, x1, open ? [[x - 5, x + 5]] : [], 4.4, 'rib', o); L.wall('x', z0, x0, x1, open ? [[x + 4, x + 7]] : [], 4.4, 'rib', { ...o, door: 2.7 }); L.wall('z', x0, z0, z1, [], 4.4, 'rib', o); L.wall('z', x1, z0, z1, open ? [[z - 2, z + 2]] : [], 4.4, 'rib', { ...o, door: 2.9 }); const m = new T.MeshStandardMaterial({ ...baked.rib, color: c, roughness: .6, metalness: .3, side: T.DoubleSide }), rf = new T.Mesh(new T.CylinderGeometry(wd / 2 + .2, wd / 2 + .2, dp + .6, 28, 1, true, 0, PI).rotateZ(PI / 2).rotateY(PI / 2).scale(1, .42, 1), m); const uv = rf.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i) * dp / 2.4, uv.getX(i) * 9); rf.position.set(x, 4.3, z); rf.castShadow = true; L.add(rf); for (const q of [z0, z1]) { const e = new T.Mesh(new T.CircleGeometry(wd / 2, 26, 0, PI).scale(1, .42, 1), m); e.position.set(x, 4.35, q); L.add(e); } };
  hangar(-20, -17, 20, 21, true, 0x9aa79c); hangar(24, -13, 17, 17, false, 0xa59a86);
  L.box('wood', -21, 0, -25, 3.2, .85, 1.1, { c: 0x8d7a5c }); const card = mesh(pack([[rbox(.42, .06, .3, .01), M.gun2, 0, .03, 0], [rbox(.2, .02, .13, .004), [0x7fe0d0, .4, 0, 2], 0, .07, 0]])); card.position.set(-21, .86, -24.8); L.add(card); L.lamp(-21, 4.2, -23.4, 0xffd9a0, 34, { w: 1.6, d: .3 }); L.lamp(-19, 5, -13, 0xffd9a0, 26, { w: 1.6, d: .3 }); L.use.hangar_keycard = { x: -21, z: -23.6, hold: 1.6, verb: 'Take the key', done: () => { card.visible = false; } }; for (const [x, z, s] of [[-26, -10, 1.3], [-24.8, -10.4, 1], [-14, -21, 1.2], [-27, -20, 1.3], [-12.5, -9.6, 1.1]]) L.crate(x, z, s, R()); L.bags(-17, -15.5, 2.5);
  // derelict transport aircraft on the tarmac
  const pc = [0x8f9890, .5, .4]; const plane = mesh(pack([[new T.CapsuleGeometry(1.5, 11, 6, 18), pc, 0, 2.2, 0, PI / 2], [rbox(19, .3, 2.8, .1), pc, 0, 3.4, -.6], [rbox(6.4, .2, 1.5, .06), pc, 0, 2.9, 6.2], [rbox(.24, 3, 1.9, .06), pc, 0, 4.4, 6.3, -.2], ...[-4.2, 4.2].map(x => [new T.CapsuleGeometry(.55, 1.8, 4, 12), [0x6e756e, .5, .5], x, 2.9, -1.5, PI / 2]), [rbox(1.7, .5, .5, .1), M.glass, 0, 2.75, -6.5], [cyl(.45, .45, .4, 14), M.black, -1.5, .45, 1, 0, 0, PI / 2], [cyl(.45, .45, .4, 14), M.black, 1.5, .45, 1, 0, 0, PI / 2]])); plane.position.set(17, 0, -33); plane.rotation.y = -1.15; L.add(plane); L.block(15.5, 0, -33.6, 5.5, 1.35, 3.4); L.block(20, 0, -31.5, 4.5, 1.35, 3.2);
  for (const [x, z, r] of [[-3, -8, 0], [6, -12, .0], [0, -20, 0], [9, -22, 0], [-4, -31, 0], [6, -40, 0], [-6, -44, 0], [2, -50, 0], [12, -47, 0]]) L.barrier(x, z, r); for (const [x, z, s] of [[11, -8, 1.3], [-7, -14, 1.2], [3, -29, 1.2], [-12, -36, 1.3], [-13.2, -35.2, 1], [18, -44, 1.2], [-9, -53, 1.2], [9, -56, 1.3]]) L.crate(x, z, s, R()); L.bags(-2, -37.5, 3.1); L.bags(-16, -47, 3.1); L.box20(-24, -40, .0, 0x7a5a48); L.box20(-20.5, -52, PI / 2, 0x5a6d70); for (const [x, z] of [[8, -5], [-6, -24.5], [22, -40]]) L.drum(x, z);
  // control shack with a flat roof, and the road out
  L.box('concrete', 24, 0, -52, 7, 3.2, 6, { c: 0xa09d92, cover: false }); L.box('concrete', 24, 3.2, -52, 7.6, .2, 6.6, { c: 0x7d7b72, map: false, cover: false }); L.box('plate', 20.46, 1.2, -52, .08, 1, 3, { c: 0x2b3a40, solid: false }); L.box('rib', 24, 3.4, -49, 6, .55, .12, { c: 0x7d7b72, cover: false, map: false }); L.put('cyl', 'plate', 26.5, 3.4, -53.5, .14, 7, .14, { c: 0x6b6f6a, solid: false });
  for (const [a, b] of [[-36, -4.5], [4.5, 36]]) L.wall('x', -62, a, b, [], 2.6, 'concrete', { c: 0xa09d92 }); { const x = 0, z = -65.2; L.box('rib', x, .7, z, 2.3, 1.7, 4, { ry: PI / 2, c: 0x59665c, solid: false }); L.box('plate', x - 2.9, .6, z, 1.7, 1.6, 2.2, { c: 0x4a5650, solid: false }); for (const k of [-3, -.9, 1.3]) for (const s of [-1, 1]) L.put('cyl', 'asphalt', x + k, .02, z + s * 1.05, .95, .35, .95, { rx: PI / 2, c: 0x2a2a2a, solid: false }); L.block(x - .6, 0, z, 6.4, 2.4, 2.5, { cover: false }); L.lamps.push({ p: new V3(0, 2, -63), c: new T.Color(0xb8e04a), i: 14, pulse: 2, ph: 0, on: true }); }
  L.zone('forest_extraction_road', 0, -60.6, 3.6); L.start = [0, 63, 0]; L.jammer = [8, -33];
  L.spawns = { treeline_ridge: L.perch.map(([x, z, h]) => ({ x, z, y: h, yaw: PI })), creek_patrol: [{ x: -17, z: 33, patrol: [[-17, 40], [-17, 18]] }, { x: 8, z: 32, patrol: [[8, 36], [-6, 28], [10, 24]] }, { x: -17, z: 12, patrol: [[-17, 12], [2, 13]] }], airfield_hangars: [{ x: -17, z: -11 }, { x: -24, z: -20 }, { x: -7, z: -18 }, { x: 5, z: -10 }, { x: -14, z: -26 }], tarmac_flank: [[-10, -40], [14, -50], [2, -46], [-18, -34], [20, -46], [-4, -56]], control_shack: [{ x: 24, z: -50.4, y: 3.4 }] };
  L.spawns.airfield_overwatch = [{ x: -24, z: -40, y: 2.6 }, { x: 22.4, z: -51, y: 3.4 }];
  L.supply = [['ammo', 4, 45], ['med', -9, 45], ['frag', -17, 25], ['ammo', 24, 28], ['ammo', -28.4, -25], ['med', -11.4, -25.5], ['frag', -28.4, -8], ['ammo', 10, -20], ['med', -13, -44], ['ammo', 20, -47.5], ['frag', 4.6, -3]];
  L.boom = [[9.5, -9], [-8.5, -30], [13, -40], [-14, -49]]; L.fly = [[[3, 5, 64], [-8, 2.5, 24]], [[14, 6, 0], [-12, 1, -34]]]; L.finish(); return L;
},
/* ---------- Mission 5: the Deep Vault, emergency lighting ---------- */
function(env){
  const L = new Level(), R = L.R; L.bounds = [-26, 26, -93, 54];
  mood(env, { fogK: .75, lift: [0x4a241e, .4], amb: 7, wash: .8, sunK: .8, dir: [.2, 1, .3], env: 'vault', ash: 0x8f6a5c });
  groundPlane(L, 'tile', -26, 26, -93, 54, 0x7d7a78);
  const C = 0x9a918c, w = (ax, at, a, b, g = [], h = 5, o = {}) => L.wall(ax, at, a, b, g, h, 'concrete', { c: C, t: .8, ...o }), ceil = (x0, x1, z0, z1, h) => L.box('concrete', (x0 + x1) / 2, h, (z0 + z1) / 2, x1 - x0 + 1, .5, z1 - z0 + 1, { c: 0x6a6260, map: false });
  // spinning red beacon: a lamp that pulses and a visible glass dome
  const beacon = (x, y, z) => { L.lamp(x, y, z, 0xff2a18, 46, { pulse: 4, w: .3, d: .3 }); L.box('plate', x, y + .1, z, .44, .1, .44, { c: 0x2a2624, solid: false }); };
  // entry tunnel
  w('z', -4, 38, 53); w('z', 4, 38, 53); w('x', 53, -4, 4); ceil(-4, 4, 38, 53, 4); for (let z = 40; z < 53; z += 4) { L.box('plate', -3.6, 0, z, .3, 4, .5, { c: 0x4d4745, solid: false }); L.box('plate', 3.6, 0, z, .3, 4, .5, { c: 0x4d4745, solid: false }); } beacon(0, 3.8, 45); L.crate(-2.6, 50, 1.1); L.lamp(0, 3.85, 51, 0xe8e0d0, 9, { w: 1.4, d: .2 });
  // hall A: loading bay
  w('x', 38, -15, 15, [[-1.8, 1.8]]); w('z', -15, 20, 38); w('z', 15, 20, 38); w('x', 20, -15, 15, [[-1.8, 1.8]], 5, { door: 3.2 }); ceil(-15, 15, 20, 38, 5);
  for (const x of [-7.5, 7.5]) for (const z of [25, 32.5]) L.box('concrete', x, 0, z, 1.3, 5, 1.3, { c: 0xa89f99 });
  L.crate(-3.4, 33, 1.2, .1); L.crate(4, 30.5, 1.3); L.crate(4.2, 29.1, 1, .3); L.barrier(0, 27.5); L.barrier(-10.5, 28.5); L.barrier(10.5, 25); L.box20(12, 32.5, 0, 0x6d5148); L.drum(-12.6, 35.8, 0x7d6a48); L.bags(-3, 23.2, 2.5); beacon(-7.5, 4.8, 28.7); beacon(8, 4.8, 28.7); beacon(0, 4.8, 22.5);
  L.door('x', 0, 20, 3.6, 3.2, true);
  // connecting tunnel, then the server hall
  w('z', -2.4, 12, 20); w('z', 2.4, 12, 20); ceil(-2.4, 2.4, 12, 20, 4); L.lamp(0, 3.85, 16, 0xe8e0d0, 7, { w: 1.2, d: .2 });
  w('x', 12, -19, 19, [[-1.8, 1.8]]); w('z', -19, -16, 12); w('z', 19, -16, 12); w('x', -16, -19, 19, [[-2.2, 2.2]], 5, { door: 3.6 }); ceil(-19, 19, -16, 12, 5);
  for (const z of [7.5, 2.5, -2.5, -7.5]) for (const [x, n] of [[-14, 3], [-6, 3], [6, 3], [14, 3]]) { if (z === 2.5 && x === -6 || z === -7.5 && x === 6) continue; for (let i = 0; i < n; i++) { const a = x + (i - 1) * 1.55; L.box('plate', a, 0, z, 1.5, 2.3, 1, { c: 0x3b3f42, cover: i !== 1, metal: true }); for (const s of [-1, 1]) for (let k = 0; k < 4; k++) L.box('glow', a - .3 + R() * .5, .5 + k * .45, z + s * .51, .2 + R() * .5, .05, .03, { c: R() < .24 ? 0xff5038 : 0x62c9b4, b: .9 }); } }
  L.barrier(-6, 2.5); L.barrier(6, -7.5); L.crate(0, 5, 1.2, .3); L.barrier(0, -4.5); L.crate(-17, -12, 1.2); L.crate(17.2, 10, 1.2); L.bags(-3.4, -11.5, 2.5); L.bags(3.6, -11.5, 2.5); for (const [x, z] of [[-10, 5], [10, 5], [-10, -5], [10, -5], [0, -10]]) beacon(x, 4.8, z);
  for (const x of [-16, -10, 10, 16]) L.box('rib', x, 4.3, -2, .5, .4, 27, { c: 0x54504e, solid: false });
  // vault door and the vault
  L.doorB = L.door('x', 0, -16, 4.4, 3.6);
  w('z', -2.8, -23, -16); w('z', 2.8, -23, -16); ceil(-2.8, 2.8, -23, -16, 4);
  w('x', -23, -21, 21, [[-2.2, 2.2]], 9, { door: 3.6 }); w('z', -21, -63, -23, [[-54, -51], [-34, -31]], 9); w('z', 21, -63, -23, [[-54, -51], [-34, -31]], 9); w('x', -63, -21, 21, [[-2.2, 2.2]], 9, { door: 3.6 }); ceil(-21, 21, -63, -23, 9);
  for (const [s, z] of [[-1, -52.5], [-1, -32.5], [1, -52.5]]) L.box('plate', s * 21.2, 0, z, .3, 2.7, 3, { c: 0x6a4a34 }); L.lift = L.door('z', 21, -32.5, 3, 2.7); L.box('concrete', 24.6, 0, -32.5, .4, 3.4, 4, { c: C }); for (const k of [-34.5, -30.5]) L.box('concrete', 23, 0, k, 3.6, 3.4, .4, { c: C }); L.box('concrete', 23, 3.3, -32.5, 3.6, .3, 4, { c: C }); L.lamp(23, 3.1, -32.5, 0xffb060, 16);
  for (const a of [.4, 1.18, 1.96, 2.74, 3.54, 4.32, 5.1, 5.88]) { const x = Math.cos(a) * 12.5, z = -43 + Math.sin(a) * 12.5; L.box('concrete', x, 0, z, 1.7, 9, 1.7, { c: 0xa89f99 }); L.box('glow', x, 3, z, 1.74, .1, 1.74, { c: 0xff3a22, b: .8 }); }
  for (const [x, z, r] of [[-6, -29, 0], [6, -29, 0], [-15.6, -36, PI / 2], [15.6, -36, PI / 2], [-15.6, -50, PI / 2], [15.6, -50, PI / 2], [-7, -56, 0], [7, -56, 0]]) L.barrier(x, z, r); L.crate(-18.6, -26, 1.3); L.crate(18.6, -26, 1.3); L.crate(-18.6, -60, 1.3); L.crate(18.6, -60, 1.3); L.bags(0, -31.5, 3.1);
  // the PALISADE core
  L.put('cyl', 'plate', 0, 0, -43, 7, 1, 7, { c: 0x4d4a4a, solid: false }); L.block(0, 0, -43, 5.6, 1, 5.6, { metal: true }); L.put('cyl', 'plate', 0, 8, -43, 6, 1, 6, { c: 0x4d4a4a, solid: false }); L.block(0, 1, -43, 2.6, 8, 2.6, { metal: true, cover: false });
  const core = new T.Mesh(new T.CylinderGeometry(1.25, 1.25, 7, 24), new T.MeshBasicMaterial({ color: 0xff4a2a, toneMapped: false })); core.position.set(0, 4.5, -43); L.add(core); const rings = L.add(mesh(pack([0, 1, 2, 3].map(i => [new T.TorusGeometry(1.8, .16, 8, 30), M.gun2, 0, 1.9 + i * 1.7, 0, PI / 2]).concat([0, 1, 2].map(i => [rbox(.24, 7, .3), M.gun2, Math.cos(i * 2.1) * 1.8, 4.5, Math.sin(i * 2.1) * 1.8]))))); rings.position.set(0, 0, -43); L.lamps.push({ p: new V3(0, 5, -39.6), c: new T.Color(0xff5a38), i: 70, pulse: 1.5, ph: 0, on: true }, { p: new V3(0, 5, -46.6), c: new T.Color(0xff5a38), i: 70, pulse: 1.5, ph: 0, on: true }); L.core = core; let ct = 0; L.coreDead = false;
  L.tick.push(dt => { ct += dt; rings.rotation.y += dt * (L.coreDead ? .05 : .7); const b = L.coreDead ? .08 : .75 + Math.sin(ct * 3) * .25; core.material.color.setRGB(1.3 * b, .32 * b, .18 * b); });
  L.lamp(-18, 6, -42, 0xff2a18, 50, { pulse: 4 }); L.lamp(18, 6, -42, 0xff2a18, 50, { pulse: 4 }); beacon(-9, 7, -26); beacon(9, 7, -26); beacon(0, 7, -60);
  // balconies over the core, used by phase-two reinforcements
  L.catwalk(-20.6, -17.8, -47, -39, 4, 'w'); L.catwalk(17.8, 20.6, -47, -39, 4, 'e');
  // launch deck: control stage looking onto the silo
  L.doorC = L.door('x', 0, -63, 4.4, 3.6); w('z', -13, -91, -63, [], 8); w('z', 13, -91, -63, [], 8); w('x', -91, -13, 13, [], 8); ceil(-13, 13, -91, -63, 8);
  L.box('glow', 0, 1.6, -90.5, 15, 4.6, .1, { c: 0x5a1d12, b: 1.1 }); for (let x = -7.5; x <= 7.5; x += 3) L.box('plate', x, 1.4, -90.3, .3, 5, .3, { c: 0x2e2c2b, solid: false }); L.put('cyl', 'plate', 0, .8, -90.2, 2.2, 5, .4, { c: 0xa09a94, solid: false }); L.box('concrete', 0, 0, -86.3, 12, .36, 6.4, { c: 0x857c77, cover: false, map: false });
  for (const [x, z] of [[-9.6, -70], [9.6, -70], [-9.6, -78], [9.6, -78]]) { L.box('concrete', x, 0, z, 1.3, 8, 1.3, { c: 0xa89f99 }); beacon(x * .82, 5.6, z); } L.barrier(-4, -71); L.barrier(4, -71); L.barrier(0, -76.4); L.lamp(0, 7.6, -84, 0xffe0c8, 60, { w: 3, d: .3 });
  const ks = mesh(pack([[rbox(1.7, 1.05, .8, .05), M.gun2, 0, .52, 0], [rbox(1.5, .5, .06, .02), [0x7fd8c8, .4, 0, 1.2], 0, 1.3, -.2, -.25], [cyl(.16, .18, .1, 16), M.black, 0, 1.08, .16], [cyl(.12, .12, .1, 16), M.red, 0, 1.15, .16]])); ks.position.set(4, .36, -86.6); L.add(ks); L.block(4, 0, -86.6, 1.7, 1.5, .8, { cover: false });
  L.zone('core_chamber_entry', 0, -26, 4.5); L.zone('launch_deck', 0, -71, 8); L.use.aegis_killswitch = { x: 4, z: -85.4, hold: 2, verb: 'Hit kill-switch' }; L.use.thorne_standoff = { x: 0, z: -84.4 }; L.start = [0, 51, 0];
  L.spawns = { bunker_corridor: [{ x: 0, z: 30, alert: false }, { x: -8, z: 27, alert: false }, { x: 9, z: 24, alert: false }, { x: -10, z: 9 }, { x: 10, z: 0 }, { x: 0, z: -8 }], core_elevator: [[23, -32.5]], server_pillars: [[-9, -33], [9, -54]], core_catwalk: [{ x: -19, z: -43, y: 4 }, { x: 19, z: -43, y: 4 }, { x: -12, z: -57 }] };
  L.spawns.launch_guard = [[-8, -72], [8, -72], [-6, -80], [7, -80]];
  L.supply = [['ammo', 13.5, 21.4], ['med', -13.6, 21.4], ['frag', 13, 37], ['ammo', -17.8, 10.6], ['ammo', 17.8, -14.6], ['med', -17.8, -14.6], ['frag', 0, -20], ['ammo', -19.6, -24.4], ['med', 19.6, -24.4], ['ammo', 19.6, -61.6], ['med', -19.6, -61.6], ['frag', 16, -60.6], ['frag', -16, -28]];
  L.onStep = (i, now) => { if (i >= 1) L.lift.go(now); if (i >= 2) L.doorC.go(now); }; L.gate = () => { if (!L.doorB.open && player.pos.z < -11 && !game.enemies.some(e => !e.dead && e.pos.z > -16)) L.doorB.go(); return !L.doorB.open; };
  L.vents = [[-3.5, 43], [14, 21], [-18, -8], [18, 6], [-20, -28], [20, -57], [2.2, 14], [-12, -66]];
  L.boom = [[-11.5, 24], [13, 28.4], [-17, 9.5], [17, -12], [-17.5, -30], [17.5, -57]];
  L.fly = [[[2.5, 3, 37], [-2, 1.5, 20]], [[13, 5, -28], [0, 2.5, -46]]]; L.finish(); return L;
}];
const pick2 = (R, a) => a[R() * a.length | 0];
function meshTex(u, v){ // chain link
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.strokeStyle = '#fff'; x.lineWidth = 3.4; x.beginPath(); for (const k of [-64, -32, 0, 32, 64]) { x.moveTo(k, 0); x.lineTo(k + 64, 64); x.moveTo(k + 64, 0); x.lineTo(k, 64); } x.stroke();
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(u, v); t.anisotropy = 4; return t;
}
let _side; function packSide(){ if (!_side) { _side = packMat.clone(); _side.onBeforeCompile = packMat.onBeforeCompile; _side.side = T.DoubleSide; } return _side; }
function beamMat(){ return new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, vertexShader: 'varying float h; void main(){ h = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying float h; void main(){ gl_FragColor = vec4(.6, .75, .9, h * h * .09); }' }); }
