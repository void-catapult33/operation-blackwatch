
/* ============================================================
   4. EFFECTS: particles, tracers, decals, shells, weather
   ============================================================ */
const tmp = new V3(), tmp2 = new V3(), m4 = new T.Matrix4(), quat = new T.Quaternion(), UP = new V3(0, 1, 0), FWD = new V3(0, 0, 1), ONE = new V3(1, 1, 1);

class Particles {
  constructor(n, additive){
    this.n = n; this.i = 0; this.live = 0; this.p = [];
    const g = this.g = new T.BufferGeometry();
    this.pos = new Float32Array(n * 3); this.col = new Float32Array(n * 4); this.size = new Float32Array(n);
    g.setAttribute('position', new T.BufferAttribute(this.pos, 3).setUsage(T.DynamicDrawUsage));
    g.setAttribute('aCol', new T.BufferAttribute(this.col, 4).setUsage(T.DynamicDrawUsage));
    g.setAttribute('aSize', new T.BufferAttribute(this.size, 1).setUsage(T.DynamicDrawUsage));
    for (let i = 0; i < n; i++) this.p.push({ t: 0, life: 1, v: new V3(), g: 0, drag: 0, s0: 0, s1: 0, a: 1, floor: false });
    this.o = new T.Points(g, new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: additive ? T.AdditiveBlending : T.NormalBlending, uniforms: { k: { value: 400 } },
      vertexShader: 'attribute vec4 aCol; attribute float aSize; uniform float k; varying vec4 c; void main(){ c = aCol; vec4 m = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * m; gl_PointSize = min(aSize * k / max(-m.z, .1), 480.); }',
      fragmentShader: 'varying vec4 c; void main(){ float d = length(gl_PointCoord - .5) * 2.; float a = 1. - smoothstep(.15, 1., d); if (a * c.a < .01) discard; gl_FragColor = vec4(c.rgb, a * c.a);\n#include <colorspace_fragment>\n}'
    }));
    this.o.frustumCulled = false; this.o.renderOrder = additive ? 6 : 5; scene.add(this.o);
  }
  add(x, y, z, vx, vy, vz, color, s0, s1, life, o = {}){
    const i = this.i = (this.i + 1) % this.n, p = this.p[i]; tint.set(color);
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z; p.v.set(vx, vy, vz);
    const b = o.b || 1; this.col[i * 4] = tint.r * b; this.col[i * 4 + 1] = tint.g * b; this.col[i * 4 + 2] = tint.b * b;
    p.t = p.life = life; p.g = o.g || 0; p.drag = o.drag || 0; p.s0 = s0; p.s1 = s1; p.a = o.a || 1; p.floor = !!o.floor; this.live = 1;
  }
  update(dt){
    if (!this.live) return; let any = 0;
    for (let i = 0; i < this.n; i++) { const p = this.p[i]; if (p.t <= 0) continue; p.t -= dt;
      if (p.t <= 0) { this.size[i] = 0; this.col[i * 4 + 3] = 0; any = 1; continue; } any = 1;
      p.v.y -= p.g * dt; if (p.drag) p.v.multiplyScalar(Math.exp(-p.drag * dt));
      const j = i * 3; this.pos[j] += p.v.x * dt; this.pos[j + 1] += p.v.y * dt; this.pos[j + 2] += p.v.z * dt;
      if (p.floor && this.pos[j + 1] < .03) { this.pos[j + 1] = .03; p.v.y *= -.3; p.v.x *= .5; p.v.z *= .5; }
      const f = 1 - p.t / p.life; this.size[i] = lerp(p.s0, p.s1, f); this.col[i * 4 + 3] = p.a * (1 - f * f);
    }
    this.live = any; const a = this.g.attributes; a.position.needsUpdate = a.aCol.needsUpdate = a.aSize.needsUpdate = true;
  }
  clear(){ for (let i = 0; i < this.n; i++) { this.p[i].t = 0; this.size[i] = 0; } this.live = 1; }
}
const tint = new T.Color();
const hot = new Particles(420, true), dull = new Particles(320, false);

// a ring of instances: tracers, bullet holes and shell cases all use this
function instances(geo, material, n, order = 0){
  const m = new T.InstancedMesh(geo, material, n); m.frustumCulled = false; m.renderOrder = order; m4.makeScale(0, 0, 0);
  for (let i = 0; i < n; i++) m.setMatrixAt(i, m4); m.instanceMatrix.setUsage(T.DynamicDrawUsage); scene.add(m); return m;
}
const tracerMesh = instances(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: .85, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }), 32, 6);
const tracers = Array.from({ length: 32 }, () => ({ t: 0, o: new V3(), d: new V3(), len: 0 })); let tracerI = 0;
const holeTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 30); g.addColorStop(0, 'rgba(0,0,0,.95)'); g.addColorStop(.28, 'rgba(12,10,8,.85)'); g.addColorStop(.45, 'rgba(60,55,50,.35)'); g.addColorStop(1, 'rgba(60,55,50,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); })();
const holes = instances(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: holeTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }), 90, 1); let holeI = 0;
const shellMesh = instances(cyl(.006, .006, .032, 6), new T.MeshStandardMaterial({ color: 0xc79a45, metalness: .9, roughness: .3 }), 18);
const shells = Array.from({ length: 18 }, () => ({ t: 0, p: new V3(), v: new V3(), r: 0 })); let shellI = 0;
const blobTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 4, 32, 32, 31); g.addColorStop(0, 'rgba(0,0,0,.7)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); })();
const blobs = instances(new T.PlaneGeometry(1, 1).rotateX(-PI / 2), new T.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false }), 28, 1);

const fx = {
  shake: 0, flash: 0,
  spark(p, n, k = 1, color = 0xffb45a){
    const c = Math.ceil(7 * k * QUALITY[opt.q].parts);
    for (let i = 0; i < c; i++) hot.add(p.x, p.y, p.z, n.x * rand(1, 5) + rand(-2.4, 2.4), n.y * rand(1, 5) + rand(-1, 3.4), n.z * rand(1, 5) + rand(-2.4, 2.4), color, .045, .012, rand(.12, .4), { g: 11, b: 2.2, floor: true });
  },
  dust(p, n, color = 0x8d877c, k = 1){
    const c = Math.ceil(4 * k * QUALITY[opt.q].parts);
    for (let i = 0; i < c; i++) dull.add(p.x, p.y, p.z, n.x * rand(.4, 1.6) + rand(-.4, .4), n.y * rand(.4, 1.6) + rand(0, .8), n.z * rand(.4, 1.6) + rand(-.4, .4), color, .08, rand(.35, .7), rand(.35, .8), { drag: 2.4, a: .42 });
  },
  blood(p, d){ for (let i = 0; i < 8 * QUALITY[opt.q].parts; i++) dull.add(p.x, p.y, p.z, d.x * rand(.5, 2.6) + rand(-1, 1), rand(-.5, 1.8), d.z * rand(.5, 2.6) + rand(-1, 1), 0x4a0906, .05, rand(.08, .24), rand(.2, .45), { g: 7, a: .85 }); },
  hole(p, n, s = .11){
    const max = QUALITY[opt.q].decals; holeI = (holeI + 1) % max;
    quat.setFromUnitVectors(FWD, n); m4.compose(tmp.copy(p).addScaledVector(n, .012), quat, tmp2.set(s, s, s)); holes.setMatrixAt(holeI, m4); holes.instanceMatrix.needsUpdate = true;
  },
  tracer(o, d, len){ const t = tracers[tracerI = (tracerI + 1) % 32]; t.o.copy(o); t.d.copy(d); t.len = len; t.t = 0; t.on = true; },
  muzzle(p, k = 1){ hot.add(p.x, p.y, p.z, 0, 0, 0, 0xffc070, .75 * k, .3 * k, .06, { b: 2 }); hot.add(p.x, p.y, p.z, 0, 0, 0, 0xffffff, .3 * k, .1 * k, .05, { b: 2 }); },
  light(p, power, color = 0xffb060){ if (power < blast.intensity) return; blast.position.copy(p); blast.color.set(color); blast.intensity = power; },
  shell(p, v){ const s = shells[shellI = (shellI + 1) % 18]; s.p.copy(p); s.v.copy(v); s.t = 1.6; },
  explode(p, k = 1){
    const q = QUALITY[opt.q].parts;
    for (let i = 0; i < 26 * q; i++) hot.add(p.x, p.y + .2, p.z, rand(-7, 7) * k, rand(1, 9) * k, rand(-7, 7) * k, 0xff9a40, .09, .02, rand(.3, .9), { g: 12, b: 2.4, floor: true });
    for (let i = 0; i < 9 * q; i++) hot.add(p.x + rand(-.6, .6), p.y + rand(0, 1), p.z + rand(-.6, .6), rand(-2, 2), rand(1, 4), rand(-2, 2), i % 2 ? 0xff7a28 : 0xffc46a, 1.2 * k, 3.3 * k, rand(.16, .36), { drag: 4, a: .9 });
    for (let i = 0; i < 12 * q; i++) dull.add(p.x + rand(-1, 1), p.y + rand(.1, 1), p.z + rand(-1, 1), rand(-2, 2), rand(.8, 3), rand(-2, 2), 0x39352f, 1.1 * k, 3.9 * k, rand(1, 2.4), { drag: 1.7, a: .55 });
    this.light(tmp.copy(p).setY(p.y + 1.2), 420 * k); const d = p.distanceTo(player.pos); this.shake = Math.max(this.shake, clamp(1.3 - d / 24, 0, 1) * k);
    snd.play('boom', p);
  },
  update(dt){
    hot.update(dt); dull.update(dt);
    blast.intensity *= Math.exp(-15 * dt); if (blast.intensity < .3) blast.intensity = 0;
    this.shake = Math.max(0, this.shake - dt * 1.9);
    let dirty = false;
    for (let i = 0; i < 32; i++) { const t = tracers[i]; if (!t.on) continue; dirty = true; t.t += dt * 190; const a = Math.min(t.t, t.len), b = Math.max(0, t.t - 7);
      if (b >= t.len) { t.on = false; m4.makeScale(0, 0, 0); } else { quat.setFromUnitVectors(FWD, t.d); m4.compose(tmp.copy(t.o).addScaledVector(t.d, (a + b) / 2), quat, tmp2.set(.022, .022, Math.max(a - b, .05))); }
      tracerMesh.setMatrixAt(i, m4); }
    if (dirty) tracerMesh.instanceMatrix.needsUpdate = true; tracerMesh.visible = dirty;
    dirty = false;
    for (let i = 0; i < 18; i++) { const s = shells[i]; if (s.t <= 0) continue; dirty = true; s.t -= dt; s.v.y -= 10 * dt; s.p.addScaledVector(s.v, dt); s.r += dt * 19; if (s.p.y < .02) { s.p.y = .02; s.v.y *= -.35; s.v.x *= .5; s.v.z *= .5; }
      if (s.t <= 0) m4.makeScale(0, 0, 0); else m4.compose(s.p, quat.setFromAxisAngle(tmp.set(.6, .2, .77), s.r), ONE); shellMesh.setMatrixAt(i, m4); }
    if (dirty) shellMesh.instanceMatrix.needsUpdate = true; shellMesh.visible = dirty;
  },
  reset(){ hot.clear(); dull.clear(); m4.makeScale(0, 0, 0); for (let i = 0; i < 90; i++) holes.setMatrixAt(i, m4); holes.instanceMatrix.needsUpdate = true; tracers.forEach(t => t.on = false); tracerMesh.visible = false; blast.intensity = 0; this.shake = 0; }
};

// Weather lives in the vertex shader: positions wrap around the camera, so the CPU does nothing
const weather = {
  rain: null, ash: null,
  build(){
    const R = seeded(5), n = 1700, a = new Float32Array(n * 6), e = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { const x = R(), y = R(), z = R(); a.set([x, y, z, x, y, z], i * 6); e[i * 2 + 1] = 1; }
    const wrapGL = 'vec3 w(vec3 p, vec3 v, vec3 b){ return mod(p * b + v * t - eye, b) - b * .5 + eye; }';
    let g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(a, 3)); g.setAttribute('e', new T.BufferAttribute(e, 1));
    const roofs = Array.from({ length: 4 }, () => new T.Vector4());
    this.rain = new T.LineSegments(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, eye: { value: new V3() }, roof: { value: roofs } },
      vertexShader: `attribute float e; uniform float t; uniform vec3 eye; uniform vec4 roof[4]; varying float a; ${wrapGL}
        void main(){ vec3 p = w(position, vec3(-1.6, -19., .8), vec3(26., 15., 26.)); a = e * .34;
          for (int i = 0; i < 4; i++) if (p.x > roof[i].x && p.x < roof[i].y && p.z > roof[i].z && p.z < roof[i].w) a = 0.;
          p += e * vec3(-.045, -.52, .022); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
      fragmentShader: 'varying float a; void main(){ gl_FragColor = vec4(.68, .78, .88, a); }' }));
    const f = new Float32Array(300 * 3); for (let i = 0; i < f.length; i++) f[i] = R();
    g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(f, 3));
    this.ash = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, eye: { value: new V3() }, k: { value: 400 }, col: { value: new T.Color(0xd8d0c4) } },
      vertexShader: `uniform float t, k; uniform vec3 eye; varying float a; ${wrapGL}
        void main(){ vec3 p = w(position, vec3(.9, -.55, .5), vec3(24., 11., 24.)); p.x += sin(t * 1.3 + position.y * 40.) * .4; vec4 m = viewMatrix * vec4(p, 1.); a = smoothstep(.4, 2., -m.z) * .6; gl_Position = projectionMatrix * m; gl_PointSize = k * .035 / max(-m.z, .3); }`,
      fragmentShader: 'uniform vec3 col; varying float a; void main(){ if (length(gl_PointCoord - .5) > .5) discard; gl_FragColor = vec4(col, a); }' }));
    for (const o of [this.rain, this.ash]) { o.frustumCulled = false; o.renderOrder = 4; o.visible = false; scene.add(o); }
  },
  set(kind, roofs = [], ashColor = 0xd8d0c4){ this.rain.visible = kind === 'rain'; this.ash.visible = kind === 'ash'; this.ash.material.uniforms.col.value.set(ashColor); this.rain.material.uniforms.roof.value.forEach((v, i) => v.set(...(roofs[i] || [1, 0, 1, 0]))); this.density(); },
  density(){ this.rain.geometry.setDrawRange(0, QUALITY[opt.q].rain * 2); this.ash.geometry.setDrawRange(0, QUALITY[opt.q].ash); },
  update(t){ for (const o of [this.rain, this.ash]) if (o.visible) { o.material.uniforms.t.value = t % 600; o.material.uniforms.eye.value.copy(camera.position); } }
};
weather.build();
