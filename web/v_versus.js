
/* ============================================================
   12c. FRIEND ROOMS: up to 4 phones on one Wi-Fi or hotspot.
   One phone hosts. Each phone moves its own soldier and checks its own shots;
   the host keeps health and score, and tells everyone.
   ============================================================ */
const NET_VERSION = 1, ROOM_MAX = 4, RULES = { own: 'Weapons you own', all: 'All weapons', pistol: 'Pistols only', sniper: 'Snipers only' }, GOALS = [5, 10, 20, 30], MATCH_TIME = 600;
const PEER_KIT = ['meridian_rifle', 'shadow_commando', 'meridian_cqb', 'KESTREL6'], PEER_COL = ['#d9e36b', '#7fd0ff', '#ff9a4a', '#ff8ab0'];
const net = { bridge: window.AndroidLink || null, role: null, me: 0, found: [], room: null, note: '', here: [], load: null, live: false };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), cleanName = s => String(s || '').replace(/[^\p{L}\p{N} _.-]/gu, '').trim().slice(0, 12), myName = () => cleanName(bank.name) || 'Player';
const tell = (m, to = -1) => { if (net.bridge && net.role) net.bridge.send(to, JSON.stringify(m)); };
const allowed = rule => Object.keys(PRICES).filter(id => rule === 'pistol' ? GUNS[id].model === 'ps' : rule === 'sniper' ? GUNS[id].model === 'mk' : rule === 'all' || bank.owned.includes(id));
function fixLoad(){ const ok = allowed(net.room.rule), L = net.load || bank.load.slice(); net.load = [0, 1].map(i => ok.includes(L[i]) ? L[i] : null); for (const i of [0, 1]) if (!net.load[i] || i && net.load[1] === net.load[0]) net.load[i] = ok.find(id => id !== net.load[1 - i]) || ok[0]; }

/* ---- screens ---- */
function openRoom(){ game.mode = 'room'; game.vs = null; drawRoom(); show('room'); el.fade.classList.remove('on'); }
function leaveRoom(note){ if (net.role && net.bridge) net.bridge.stop(); net.role = net.room = null; net.live = false; net.found = []; net.note = note || ''; const was = game.vs; if (was) { was.end(); game.vs = null; clearActors(); game.dirty = true; resetInput(); if (document.pointerLockElement) document.exitPointerLock(); toTitle(); } openRoom(); }
function drawRoom(){
  const P = el.room.querySelector('.panel'), r = net.room, host = net.role === 'host', btn = (id, t, go, off) => `<button class="btn ${go ? 'go' : ''}" data-do="${id}" ${off ? 'disabled' : ''}>${t}</button>`; let h = '';
  if (!net.bridge) h = `<h2>Friend room</h2><p>Rooms connect phones over the same Wi-Fi or hotspot, so they only work in the Android app. Install the app on each phone, then open this screen there.</p><div class="row">${btn('out', 'Back', true)}</div>`;
  else if (!net.role) h = `<h2>Friend room</h2><p>Up to 4 phones on the same Wi-Fi, or joined to one phone's hotspot. No internet needed.</p><label class="f">Your name<input id="rName" maxlength="12" autocomplete="off" value="${esc(bank.name)}" placeholder="Player"></label>${net.note ? `<p class="note">${esc(net.note)}</p>` : ''}<div class="row">${btn('host', 'Create room', true)}${btn('find', 'Find a room')}${btn('out', 'Back')}</div>`;
  else if (net.role === 'find') h = `<h2>Finding rooms</h2><p>${net.note ? esc(net.note) : net.found.length ? 'Tap a room to join it.' : 'Looking on this Wi-Fi. Ask your friend to create a room.'}</p><div class="rooms">${net.found.map((f, i) => `<button data-join="${i}"><b>${esc(f.name)}</b><span>${esc(f.ip)}</span></button>`).join('')}</div><label class="f">Room address<input id="rIp" inputmode="decimal" autocomplete="off" maxlength="15" placeholder="192.168.1.5"></label><div class="row">${btn('ip', 'Join address')}${btn('leave', 'Back')}</div>`;
  else if (!r) h = `<h2>Joining</h2><p>${esc(net.note || 'Connecting to the room.')}</p><div class="row">${btn('leave', 'Cancel')}</div>`;
  else { fixLoad(); const seg = (k, opts) => host ? `<span class="pickr"><button data-step="${k}" data-by="-1" aria-label="Previous">‹</button><b>${opts}</b><button data-step="${k}" data-by="1" aria-label="Next">›</button></span>` : `<b>${opts}</b>`, own = i => `<span class="pickr"><button data-gun="${i}" data-by="-1" aria-label="Previous">‹</button><b>${GUNS[net.load[i]].name}</b><button data-gun="${i}" data-by="1" aria-label="Next">›</button></span>`;
    h = `<h2>${esc(r.players[0].name)}'s room</h2><div class="lobby"><div><h3>Players ${r.players.length} of ${ROOM_MAX}</h3><ul class="who">${r.players.map(p => `<li style="--c:${PEER_COL[p.id]}">${esc(p.name)}${p.id === net.me ? ' (you)' : p.id === 0 ? ' (host)' : ''}</li>`).join('')}</ul>${host ? `<p class="dim">${net.here.length ? 'Address: ' + esc(net.here.join(' or ')) : 'Turn on Wi-Fi or your hotspot, then create the room again.'}</p>` : ''}</div><div><div class="f"><span>Map</span>${seg('arena', ARENAS[r.arena].name)}</div><div class="f"><span>First to</span>${seg('goal', r.goal + ' kills')}</div><div class="f"><span>Weapons</span>${seg('rule', RULES[r.rule])}</div><div class="f"><span>Your slot 1</span>${own(0)}</div><div class="f"><span>Your slot 2</span>${own(1)}</div></div></div><div class="row">${host ? btn('start', r.players.length < 2 ? 'Waiting for a friend' : 'Start match', true, r.players.length < 2) : `<span class="dim">${net.live ? 'Joining the match.' : 'The host starts the match.'}</span>`}${btn('leave', 'Leave room')}</div>`; }
  const f = document.activeElement, keep = f && P.contains(f) && f.id ? [f.id, f.value] : null; P.innerHTML = h; if (keep && $(keep[0])) { const i = $(keep[0]); i.value = keep[1]; i.focus(); }
}
el.room.addEventListener('input', e => { if (e.target.id === 'rName') { bank.name = cleanName(e.target.value); saveBank(); } });
el.room.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.disabled) return; const D = b.dataset, r = net.room; snd.init(); snd.play('click');
  if (D.do === 'out') toTitle(); else if (D.do === 'leave') leaveRoom();
  else if (D.do === 'host') { net.role = 'host'; net.me = 0; net.note = ''; net.here = []; net.live = false; net.room = { arena: 0, goal: 10, rule: 'own', players: [{ id: 0, name: myName() }] }; net.bridge.host(myName()); drawRoom(); }
  else if (D.do === 'find') { net.role = 'find'; net.found = []; net.note = ''; net.bridge.search(); drawRoom(); }
  else if (D.join) join(net.found[+D.join].ip); else if (D.do === 'ip') { const ip = $('rIp').value.trim(); if (/^(\d{1,3}\.){3}\d{1,3}$/.test(ip)) join(ip); else { net.note = 'Type the address shown on the host phone, like 192.168.1.5.'; drawRoom(); } }
  else if (D.step && net.role === 'host') { const by = +D.by, cyc = (a, v) => a[(a.indexOf(v) + by + a.length) % a.length]; if (D.step === 'arena') r.arena = (r.arena + by + ARENAS.length) % ARENAS.length; if (D.step === 'goal') r.goal = cyc(GOALS, r.goal); if (D.step === 'rule') r.rule = cyc(Object.keys(RULES), r.rule); shareRoom(); }
  else if (D.gun) { const i = +D.gun, ok = allowed(r.rule), L = net.load; let k = ok.indexOf(L[i]); for (let n = 0; n < ok.length; n++) { k = (k + +D.by + ok.length) % ok.length; if (ok[k] !== L[1 - i]) break; } L[i] = ok[k]; drawRoom(); }
  else if (D.do === 'start' && r.players.length > 1) { net.live = true; const go = { k: 'go', arena: r.arena, goal: r.goal, rule: r.rule, players: r.players }; tell(go); startMatch(go); }
});
function join(ip){ net.role = 'guest'; net.room = null; net.note = ''; net.bridge.join(ip); drawRoom(); }
function shareRoom(){ tell({ k: 'room', room: net.room, live: net.live }); drawRoom(); }

/* ---- what the Android app reports ---- */
function link(kind, data){
  if (!net.role) return; const lobby = game.mode === 'room';
  if (kind === 'hosting') { net.here = data ? data.split(' ') : []; if (lobby) drawRoom(); }
  if (kind === 'found' && net.role === 'find') { const i = data.indexOf(' '), ip = i < 0 ? data : data.slice(0, i), name = cleanName(i < 0 ? '' : data.slice(i + 1)) || 'Room', f = net.found.find(q => q.ip === ip); if (f) { if (f.name === name) return; f.name = name; } else net.found.push({ ip, name }); if (lobby) drawRoom(); }
  if (kind === 'failed') { if (net.role === 'host') leaveRoom('The room could not be created. Close other copies of the game and try again.'); else leaveRoom('Could not reach that room. Check that both phones use the same Wi-Fi.'); }
  if (kind === 'open' && net.role === 'guest') tell({ k: 'hi', v: NET_VERSION, name: myName() });
  if (kind === 'closed' && net.role === 'guest') leaveRoom(net.why || 'The room closed.');
  if (kind === 'left' && net.role === 'host') { const id = +data, r = net.room, n = r.players.findIndex(p => p.id === id); if (n < 0) return; r.players.splice(n, 1); if (game.vs) game.vs.gone(id); shareRoom(); }
  if (kind === 'msg') { let from = 0, m; try { if (net.role === 'host') { const i = data.indexOf('|'); from = +data.slice(0, i); data = data.slice(i + 1); } m = JSON.parse(data); } catch (e) { return; } if (m && typeof m === 'object') (net.role === 'host' ? hostGot : guestGot)(m, from); }
}
function hostGot(m, id){
  const r = net.room; if (!r) return; const known = r.players.find(p => p.id === id);
  if (m.k === 'hi') { if (known) return; if (m.v !== NET_VERSION) { tell({ k: 'no', why: 'Both phones need the same version of the game.' }, id); return; } let name = cleanName(m.name) || 'Player'; while (r.players.some(p => p.name === name)) name = name.slice(0, 10) + ' ' + (id + 1); r.players.push({ id, name }); tell({ k: 'you', id }, id); shareRoom(); if (net.live && game.vs) { game.vs.add(r.players[r.players.length - 1]); const go = { k: 'go', arena: r.arena, goal: r.goal, rule: r.rule, players: r.players, late: true }; tell(go, id); tell({ k: 'more', players: r.players }); } return; }
  if (known && game.vs) game.vs.got(m, id);
}
function guestGot(m){
  if (m.k === 'no') { net.why = String(m.why).slice(0, 80); return leaveRoom(net.why); } net.why = '';
  if (m.k === 'you') net.me = m.id; else if (m.k === 'room') { net.room = m.room; net.live = m.live; if (game.mode === 'room') drawRoom(); } else if (m.k === 'go') { net.live = true; if (net.room) Object.assign(net.room, { arena: m.arena, goal: m.goal, rule: m.rule, players: m.players }); startMatch(m); } else if (game.vs) game.vs.got(m, 0);
}
function startMatch(go){ fixLoad(); if (game.vs) game.vs.end(); clearActors(); game.vs = new Match(go); startPlay(ARENA_ID + go.arena); }

/* ---- another player's soldier ---- */
class Peer {
  constructor(p){ this.id = p.id; this.name = p.name; this.body = new Body(PEER_KIT[p.id % 4]); this.pos = new V3(0, -50, 0); this.y = 0; this.yaw = 0; this.pitch = 0; this.crouch = 0; this.spd = 0; this.dead = true; this.buf = []; this.state = 'combat'; this.type = 'peer'; this.flinch = 0; this.shotT = 0; this.gun = 0; this.hidden = true; this.body.root.visible = false; }
  enter(){ if (!game.npcs.includes(this)) game.npcs.push(this); if (!game.targets.includes(this)) game.targets.push(this); }
  center(){ return new V3(this.pos.x, this.y + (this.crouch > .5 ? .7 : 1.05), this.pos.z); }
  ray(o, d, fat){ return Enemy.prototype.ray.call(this, o, d, fat); }
  push(s){ if (this.buf.length && dist2(this.buf[this.buf.length - 1].x, this.buf[this.buf.length - 1].z, s.x, s.z) > 5) this.buf = []; this.buf.push({ ...s, t: game.t }); if (this.buf.length > 8) this.buf.shift(); }
  hurt(d, part, p, dir, mine){ if (this.dead || !mine) return; const g = gunNow(); if (part === 'head') d = d / g.head * 2; if (part !== 'boom') d *= .7; fx.blood(p, dir); hitMark(false, part === 'head'); this.flinch = 1; game.vs.hit(this.id, d, part === 'head'); }
  set down(v){ if (v === this.dead) return; this.dead = v; if (v) { this.body.fd = Math.random() < .5 ? 1 : -1; this.body.hy = this.body.hips.position.y; this.body.gy = this.y; this.body.fall = 0; } else { this.body.fall = 0; this.body.root.rotation.x = 0; this.buf = []; this.body.root.visible = true; this.hidden = false; } }
  update(dt){
    if (this.hidden) return; const b = this.body, r = b.root; if (this.dead) { if (b.fall < 1) b.die(dt); return; }
    // drawn a tenth of a second late, so movement stays smooth when messages are uneven
    const at = game.t - .11, q = this.buf; if (!q.length) return; let i = q.length - 1; while (i > 0 && q[i].t > at) i--; const a = q[i], c = q[i + 1] || a, k = c === a ? 0 : clamp((at - a.t) / Math.max(c.t - a.t, .001), 0, 1), x = lerp(a.x, c.x, k), z = lerp(a.z, c.z, k), s = Math.hypot(x - this.pos.x, z - this.pos.z) / Math.max(dt, .001); this.spd = damp(this.spd, s > 14 ? 0 : s, 10, dt); this.pos.set(x, 0, z); this.y = lerp(a.y, c.y, k); this.yaw = wrap(a.w + wrap(c.w - a.w) * k); this.pitch = lerp(a.p, c.p, k); this.crouch = a.c; this.flinch = Math.max(0, this.flinch - dt * 4);
    r.position.set(x, this.y, z); r.rotation.set(0, this.yaw, 0); b.pose(Math.max(dt, .001), this.spd, !!a.c, true, this.pitch, this.flinch); b.arms.position.z = damp(b.arms.position.z, -.02, 14, dt);
  }
  shoot(d, gun){ const g = GUNS[gun] || GUNS.assault_rifle, s = Math.sin(this.yaw), c = Math.cos(this.yaw), from = new V3(this.pos.x - s * .85 + c * .06, this.y + (this.crouch ? .98 : 1.36), this.pos.z - c * .85 - s * .06), dir = new V3(...d).normalize(), w = level.ray(from, dir, 90); fx.tracer(from, dir, w); if (!g.quiet) { fx.muzzle(from, 1); if (from.distanceTo(eyePos) < 28) fx.light(from, 26); } snd.play(g.quiet ? 'supp' : g.pellets || g.scope ? 'heavy' : 'shot', from, g.quiet ? .5 : .85); this.body.arms.position.z = .03; const n = level.n.clone(); if (level.hit) fx.spark(from.clone().addScaledVector(dir, w), n, .5); }
  dispose(){ this.body.dispose(); }
}

/* ---- one match ---- */
class Match {
  constructor(go){ this.host = net.role === 'host'; this.go = go; this.load = net.load.slice(); this.goal = go.goal; this.left = MATCH_TIME; this.heard = performance.now(); this.tick = 0; this.shots = []; this.over = false; this.mine = null; this.players = new Map(); this.peers = new Map(); this.started = false; this.menuOn = false; for (const p of go.players) this.add(p); }
  add(p){ if (this.players.has(p.id)) return; const s = { id: p.id, name: cleanName(p.name) || 'Player', hp: 100, kills: 0, deaths: 0, dead: true, wait: 0, safe: 0, hurtT: -9, x: 0, y: 0, z: 0, w: 0, p: 0, c: 0, heard: performance.now(), shots: [] }; this.players.set(p.id, s); if (p.id !== net.me) { const q = new Peer(s); this.peers.set(p.id, q); if (this.started) q.enter(); } }
  gone(id){ const s = this.players.get(id); if (!s) return; this.players.delete(id); const q = this.peers.get(id); if (q) { q.gone = q.dead = true; q.dispose(); game.npcs = game.npcs.filter(n => n !== q); this.peers.delete(id); } toast(s.name + ' left', 2); if (this.host) { tell({ k: 'left', id }); if (this.players.size < 2 && !this.over) this.finish(); } }
  end(){ for (const q of this.peers.values()) q.dispose(); }
  get self(){ return this.players.get(net.me); }
  // first frame after the arena is ready
  begin(){ this.started = true; for (const q of this.peers.values()) q.enter(); player.dead = true; player.pos.y = -20; if (this.host) for (const s of this.players.values()) s.wait = .2; }
  safest(id){ let best = null, bd = -1; for (const s of level.arenaSpawns) { let d = 99 + rand(4); for (const o of this.players.values()) if (o.id !== id && !o.dead) d = Math.min(d, dist2(s[0], s[1], o.x, o.z) + rand(3)); if (d > bd) { bd = d; best = s; } } return best; }
  place(x, z, yaw){ const s = this.self; Object.assign(player, { hp: 100, dead: false, yaw, pitch: 0, vx: 0, vz: 0, vy: 0, crouch: false, eye: 1.66, ads: 0, recP: 0, recY: 0, bloom: 0, nades: 2, hurtT: -99 }); player.pos.set(x, 0, z); arms.ammo = arms.load.map(g => ({ in: g.mag, res: g.start })); Object.assign(arms, { reload: 0, swap: 0, next: 0 }); camera.rotation.z = 0; if (s) { s.dead = false; s.x = x; s.z = z; } hudAmmo(); hudButtons(); toast('First to ' + this.goal + ' kills', 1.6); }
  fired(d){ if (this.shots.length < 6) this.shots.push([+d.x.toFixed(3), +d.y.toFixed(3), +d.z.toFixed(3)]); const s = this.self; if (this.host && s) s.safe = 0; }
  threw(p, v){ const m = { k: 'n', id: net.me, p: p.toArray().map(q => +q.toFixed(2)), v: v.toArray().map(q => +q.toFixed(2)) }; tell(m); }
  hit(id, d, head){ if (this.host) this.damage(id, 0, d, head); else tell({ k: 'h', t: id, d: Math.round(d), h: head ? 1 : 0 }); }
  selfHit(d){ if (player.dead || this.over) return; if (this.host) this.damage(net.me, net.me, d); else tell({ k: 'h', t: net.me, d: Math.round(d), h: 0 }); }
  // host only from here to finish()
  damage(id, by, d, head){
    const s = this.players.get(id), b = this.players.get(by); d = +d; if (!s || !b || s.dead || s.safe > 0 || this.over || !(d > 0)) return; s.hp -= Math.min(d, 250); s.hurtT = game.t; if (id === net.me) this.felt(b, s); else tell({ k: 'ow', by }, id); if (s.hp > 0) return;
    s.hp = 0; s.dead = true; s.deaths++; s.wait = 3; if (id === by) b.kills = Math.max(0, b.kills - 1); else b.kills++; const m = { k: 'kill', a: by, b: id, h: head ? 1 : 0 }; tell(m); this.killed(m); if (b.kills >= this.goal) this.finish();
  }
  finish(){ if (this.over) return; const m = { k: 'end', list: this.board() }; tell(m); this.result(m.list); }
  board(){ return [...this.players.values()].sort((a, b) => b.kills - a.kills || a.deaths - b.deaths).map(s => [s.id, s.name, s.kills, s.deaths]); }
  // both sides
  felt(by){ player.hurtT = game.t; snd.play('hurt'); fx.shake = Math.max(fx.shake, .25); const q = this.peers.get(by.id); if (q) hudDamage(q.pos); if (navigator.vibrate) try { navigator.vibrate(18); } catch (e) {} }
  killed(m){ const a = this.players.get(m.a), b = this.players.get(m.b); if (!a || !b) return; if (m.b === net.me) { player.dead = true; player.hp = 0; player.ads = 0; resetInput(); toast(m.a === m.b ? 'You took yourself out' : `${a.name} got you`, 2.6); snd.play('glitch'); } else { const q = this.peers.get(m.b); if (q) q.down = true; if (m.a === net.me) { hitMark(true, m.h); toast(`You got ${b.name}${m.h ? ' with a headshot' : ''}`, 1.8); } else toast(`${a.name} got ${b.name}`, 1.6); } }
  spawn(m){ if (m.id === net.me) this.place(m.x, m.z, m.w); else { const q = this.peers.get(m.id); if (q) { q.down = false; q.pos.set(m.x, 0, m.z); q.push({ x: m.x, y: 0, z: m.z, w: m.w, p: 0, c: 0 }); } } }
  got(m, id){
    this.heard = performance.now(); if (!this.started) { if (m.k === 'end' && !this.host) this.late = m.list; return; } // the match can end while this phone still loads the map
    const f = v => Number.isFinite(+v) ? +v : 0;
    if (this.host) { const s = this.players.get(id); if (!s) return; s.heard = performance.now();
      if (m.k === 's' && !s.dead) { Object.assign(s, { x: f(m.x), y: f(m.y), z: f(m.z), w: f(m.w), p: f(m.p), c: m.c ? 1 : 0, g: GUNS[m.g] ? m.g : 'assault_rifle' }); const q = this.peers.get(id); if (q) q.push(s); if (Array.isArray(m.f) && m.f.length) { s.safe = 0; const l = m.f.slice(0, 6).filter(Array.isArray); s.shots.push(...l); if (q) l.forEach(d => q.shoot(d, s.g)); } }
      if (m.k === 'h') this.damage(+m.t, id, f(m.d), m.h); if (m.k === 'n' && Array.isArray(m.p) && Array.isArray(m.v) && !s.dead) { tell({ k: 'n', id, p: m.p, v: m.v }); addNade(new V3(...m.p.map(f)), new V3(...m.v.map(f)), false); } return; }
    if (m.k === 'w') { this.left = m.t; for (const [i, x, y, z, w, p, c, g, hp, dead, kills, deaths, shots] of m.ps) { const s = this.players.get(i); if (!s) continue; s.kills = kills; s.deaths = deaths; s.dead = !!dead; if (i === net.me) { if (!player.dead) player.hp = Math.max(1, hp); continue; } const q = this.peers.get(i); if (!q) continue; if (!dead && q.dead) { q.down = false; q.pos.set(x, 0, z); } if (!dead) { q.push({ x, y, z, w, p, c }); for (const d of shots) q.shoot(d, g); } else if (!q.dead) q.down = true; } }
    if (m.k === 'kill') this.killed(m); if (m.k === 'sp') this.spawn(m); if (m.k === 'ow') this.felt({ id: m.by }); if (m.k === 'n' && m.id !== net.me) addNade(new V3(...m.p), new V3(...m.v), false); if (m.k === 'left') { if (m.id === net.me) tell({ k: 'hi', v: NET_VERSION, name: myName() }); else this.gone(m.id); } /* back after a phone call or a locked screen */ if (m.k === 'more') for (const p of m.players) this.add(p); if (m.k === 'end') this.result(m.list);
  }
  update(dt){
    if (!this.started) this.begin(); if (this.late) this.result(this.late); if (this.over) return; this.left -= dt; const me = this.self; game.marks = []; for (const q of this.peers.values()) if (!q.dead && !q.hidden && level.sees(eyePos, tmp3.set(q.pos.x, q.y + 1.5, q.pos.z))) game.marks.push({ x: q.pos.x, z: q.pos.z, y: q.y + 2.25, t: q.name });
    if (this.host) { for (const s of this.players.values()) { s.safe = Math.max(0, s.safe - dt); if (s.dead) { if ((s.wait -= dt) <= 0) { const p = this.safest(s.id), m = { k: 'sp', id: s.id, x: p[0], z: p[1], w: p[2] }; Object.assign(s, { dead: false, hp: 100, safe: 2, x: p[0], y: 0, z: p[1], w: p[2] }); tell(m); this.spawn(m); } } else if (s.hp < 100 && game.t - s.hurtT > 5) s.hp = Math.min(100, s.hp + 20 * dt); if (s.id && performance.now() - s.heard > 12000) { net.room.players = net.room.players.filter(p => p.id !== s.id); this.gone(s.id); } } if (me && !me.dead) { Object.assign(me, { x: player.pos.x, y: player.pos.y, z: player.pos.z, w: player.yaw, p: player.pitch, c: player.crouch ? 1 : 0, g: gunNow().id }); player.hp = me.hp; } if (this.left <= 0) { this.finish(); return; } }
    else { const quiet = performance.now() - this.heard; if (quiet > 15000) { leaveRoom('Lost the connection to the host.'); return; } if (quiet > 2500) toast('Waiting for the host', .5); }
    if ((this.tick -= dt) <= 0) { this.tick = .05; const r = v => +v.toFixed(2); if (this.host) { me.shots = this.shots; tell({ k: 'w', t: Math.round(this.left), ps: [...this.players.values()].map(s => { const l = s.shots; s.shots = []; return [s.id, r(s.x), r(s.y), r(s.z), r(s.w), r(s.p), s.c, s.g || 'assault_rifle', Math.ceil(s.hp), s.dead ? 1 : 0, s.kills, s.deaths, l]; }) }); this.shots = []; } else if (!player.dead) { tell({ k: 's', x: r(player.pos.x), y: r(player.pos.y), z: r(player.pos.z), w: r(player.yaw), p: r(player.pitch), c: player.crouch ? 1 : 0, g: gunNow().id, f: this.shots }); this.shots = []; } else tell({ k: 's' }); }
    const T_ = Math.max(0, Math.round(this.left)); arenaMissions[game.mi - ARENA_ID].objectives[0].label = this.board().map(q => `${q[0] === net.me ? 'You' : q[1]} ${q[2]}`).join('   '); game.tip = `First to ${this.goal}. ${Math.floor(T_ / 60)}:${String(T_ % 60).padStart(2, '0')} left`;
  }
  menu(on){ if (this.over) return; this.menuOn = on; resetInput(); if (!on) { show(null); goFull(); lockMouse(); return; } if (document.pointerLockElement) document.exitPointerLock(); mMenu('Match menu', 'The match keeps going while this is open.', null, true, [['Resume', () => this.menu(false), true], ['Leave match', () => leaveRoom()]]); }
  result(list){
    if (this.over) return; this.over = true; net.live = false; if (net.role === 'host' && net.room) shareRoom(); game.mode = 'end'; resetInput(); if (document.pointerLockElement) document.exitPointerLock(); const won = list[0] && list[0][0] === net.me, tie = list[1] && list[0][2] === list[1][2] && list[0][3] === list[1][3], mine = list.find(q => q[0] === net.me) || [0, '', 0, 0], coins = mine[2] + mine[3] ? mine[2] * 10 + (won && !tie ? 150 : 40) : 0; earn(coins); snd.play(won ? 'done' : 'glitch');
    const back = () => { const v = game.vs; game.vs = null; if (v) v.end(); clearActors(); game.dirty = true; toTitle(); openRoom(); }; mMenu(tie ? 'It is a draw' : won ? 'You win' : `${list[0][1]} wins`, coins ? `You earned ${coins} coins.` : 'Nobody fought, so there are no coins this time.', list.map(q => [`${q[2]} / ${q[3]}`, `${esc(q[1])}: kills / deaths`]), false, [['Back to room', back, true], ['Leave room', () => leaveRoom()]]);
  }
}
