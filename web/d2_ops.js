
/* ============================================================
   6b. OPERATIONS: 500 levels and the friend-room arenas.
   Every level is built from its number, so it is the same on every phone.
   ============================================================ */
const OPS = 500, SECTOR = 25, OPS_ID = 100, ARENA_ID = 900;
const isOps = mi => mi >= OPS_ID && mi < ARENA_ID, opsNo = mi => mi - OPS_ID + 1;

// Lighting and weather. o goes to mood()
const MOODS = {
  day:   { time: 'Midday', amb: 'city', env: CAMPAIGN_DATA.missions[1].environment, o: { fogK: .6, lift: [0xc8b08c, .5], amb: 3.4, wash: .7, sunK: 3.1, dir: [.5, .72, .42], sky: { orb: 1.1, size: .9985, cloud: .8 }, env: 'day' } },
  dusk:  { time: 'Dusk', amb: 'forest', env: { skyColor: '#3a4468', fogColor: '#b3714e', fogDensity: .014, ambientLight: .5, directionalLight: { color: '#ffb072', intensity: 1.1 }, weather: 'clear', postTint: 'teal_orange' }, o: { fogK: .7, amb: 4, wash: .55, sunK: 3.4, dir: [-.8, .34, -.4], sky: { topK: 1.2, orb: 1.3, size: .9975, cloud: .7, dir: [-.8, .16, -.5] }, env: 'day' } },
  mist:  { time: 'Dawn', amb: 'forest', env: CAMPAIGN_DATA.missions[3].environment, o: { fogK: .66, lift: [0xb9b4a6, .3], amb: 4.4, wash: .7, sunK: 3.4, dir: [.7, .4, -.45], sky: { orb: 1, size: .998, cloud: .9, dir: [.6, .2, -.75] }, env: 'day', ash: 0xe4e6e2 } },
  snow:  { time: 'Snowfall', amb: 'storm', env: { skyColor: '#8fa3b5', fogColor: '#b8c6d2', fogDensity: .02, ambientLight: .55, directionalLight: { color: '#eaf2ff', intensity: .9 }, weather: 'morning_mist', postTint: 'cold_gray_gold' }, o: { fogK: .8, amb: 3.4, wash: .8, sunK: 2.6, dir: [.4, .7, .5], sky: { orb: .7, size: .999, cloud: 1 }, env: 'day', ash: 0xffffff } },
  night: { time: 'Night rain', amb: 'rain', env: CAMPAIGN_DATA.missions[0].environment, o: { fogK: .62, lift: [0x34495c, .4], amb: 10, wash: .6, sunK: 5, dir: [-.45, .8, .38], sky: { orb: .9, size: .9988, cloud: .9, dir: [.35, .42, -.8] }, env: 'night' } },
  storm: { time: 'Storm', amb: 'storm', env: CAMPAIGN_DATA.missions[2].environment, o: { fogK: .58, lift: [0x43566a, .32], amb: 7, wash: .5, sunK: 3.8, dir: [-.75, .42, -.35], sky: { topK: 1.1, orb: .8, size: .9984, cloud: 1, dir: [-.75, .16, -.6] }, env: 'storm' } },
  under: { time: 'Underground', amb: 'vault', env: { skyColor: '#0b0d10', fogColor: '#1b2024', fogDensity: .02, ambientLight: .34, directionalLight: { color: '#cfe0ea', intensity: .8 }, weather: 'none', postTint: 'cold_gray_gold' }, o: { fogK: .7, lift: [0x3a4248, .4], amb: 9, wash: .85, sunK: .9, dir: [.2, 1, .3], env: 'vault' } }
};
// Terrain: ground, walls, edge of the map, and which pieces are common (letters are explained at PIECES)
const LANDS = {
  port:   { ground: ['asphalt', 0x8d9296], wall: ['rib', 0x5f7a80], edge: 'wall', tint: [0x5f7a6b, 0x8a5a45, 0x4d6a7d, 0xa07a3a], bag: 'cccckkwyTtg' },
  town:   { ground: ['asphalt', 0x8f8a84], wall: ['plaster', 0xc9b08c], edge: 'blocks', tint: [0xd8c4a4, 0xc9a88a, 0xb9b2a4, 0xa9958a], bag: 'bbbbrrrywsk' },
  pines:  { ground: ['mud', 0x6f7560], wall: ['wood', 0x7a6248], edge: 'trees', tint: [0x7a6a52, 0x6d7460, 0x8a7a5a, 0x5f6a58], bag: 'ppppppqqskbT' },
  refinery: { ground: ['asphalt', 0x7f8688], wall: ['rib', 0x7a6a50], edge: 'wall', tint: [0x8a7a55, 0x7d8a86, 0x9c6b3c, 0x5a656b], bag: 'ttttmmcTkw' },
  bunker: { ground: ['tile', 0x8a918f], wall: ['concrete', 0x8b9294], edge: 'indoor', tint: [0x7d8688, 0x5f7f8a, 0x8a7f6a, 0x6b7577], bag: 'iiiimmkkbs' },
  trench: { ground: ['mud', 0x7a6a50], wall: ['concrete', 0x9a9080], edge: 'hills', tint: [0x8a7f6a, 0x6a6f5a, 0x9a8a68, 0x70685a], bag: 'sssswwrrqTo' },
  ice:    { ground: ['mud', 0xdfe8ee], wall: ['concrete', 0xb9c6ce], edge: 'hills', tint: [0xa9bcc8, 0x7f98a8, 0xc8a45a, 0x8fa0a8], bag: 'cckbbqqTsm' },
  desert: { ground: ['mud', 0xc9a878], wall: ['plaster', 0xd2b48c], edge: 'hills', tint: [0xd8bc94, 0xc7a27a, 0xb58f68, 0xa88a64], bag: 'bbbrrsqyTk' },
  rail:   { ground: ['mud', 0x77736a], wall: ['brick', 0x9a7a68], edge: 'wall', tint: [0x7a4a3a, 0x4f6352, 0x6a6a70, 0x9a7a3a], bag: 'llllckwbT' },
  works:  { ground: ['tile', 0x8f8a80], wall: ['brick', 0x8f7262], edge: 'indoor', tint: [0x9c6b3c, 0x5f7a6b, 0x7a6f60, 0x4d6a7d], bag: 'mmmiickkgc' }
};
const SECTORS = [
  ['Harbour Nine', 'port'], ['Ochre Quarter', 'town'], ['Whistling Pines', 'pines'], ['Cinder Works', 'refinery'], ['Lower Vaults', 'bunker'],
  ['Broken Line', 'trench'], ['White Station', 'ice'], ['Salt Road', 'desert'], ['Junction 40', 'rail'], ['Foundry Row', 'works'],
  ['Night Docks', 'port'], ['Old Kargrad', 'town'], ['Wolf Ridge', 'pines'], ['Tank Farm', 'refinery'], ['Silo Ring', 'bunker'],
  ['Mud Kilometre', 'trench'], ['Glacier Post', 'ice'], ['Red Dunes', 'desert'], ['Dead Rail', 'rail'], ['The Last Factory', 'works']
];
const OUTDOOR = ['day', 'dusk', 'mist', 'night', 'storm'], LAND_MOODS = { bunker: ['under'], works: ['under'], ice: ['snow', 'snow', 'mist'], desert: ['day', 'dusk', 'day'] };
const NAME_A = ['Iron', 'Silent', 'Copper', 'Hollow', 'Bitter', 'Amber', 'Granite', 'Crooked', 'Pale', 'Burning', 'Distant', 'Sunken', 'Velvet', 'Rusted', 'Frozen', 'Scarlet', 'Narrow', 'Wandering', 'Thunder', 'Glass', 'Black', 'Restless', 'Golden', 'Final', 'Stolen'];
const NAME_B = ['Lantern', 'Anvil', 'Harvest', 'Compass', 'Falcon', 'Needle', 'Orchard', 'Signal', 'Hammer', 'Ledger', 'River', 'Crown', 'Matchstick', 'Gate', 'Thistle', 'Echo', 'Bell', 'Raven', 'Mirror', 'Cinder'];
const BOSSES = ['Bulwark', 'Ironjaw', 'Gravel', 'Furnace', 'Monolith', 'Hailstone', 'Rampart', 'Sledge', 'Basalt', 'Tollkeeper'];
const threat = n => n < 41 ? 'Easy' : n < 131 ? 'Normal' : n < 271 ? 'Hard' : n < 421 ? 'Extreme' : 'Nightmare';

/* ---- what happens in level n ---- */
const opsCache = {};
function opsMission(n){
  if (opsCache[n]) return opsCache[n];
  const R = seeded(n * 7919 + 13), pk = a => a[R() * a.length | 0], sec = Math.floor((n - 1) / SECTOR), [place, land] = SECTORS[sec], t = (n - 1) / (OPS - 1), boss = n % SECTOR === 0, spike = n % 5 === 0 ? .06 : 0, k = Math.min(1, t + spike);
  const moodKey = pk(LAND_MOODS[land] || OUTDOOR), M = MOODS[moodKey], objectives = [], waves = [];
  // who shows up depends on how far in you are
  const squad = (count, zone, hot) => {
    const kinds = [['patrol_grunt', Math.max(0, 5 - t * 12)], ['meridian_rifle', 2 + t * 2], ['meridian_cqb', n > 12 ? 1.5 : 0], ['rpg_trooper', n > 45 ? .5 : 0], ['shadow_commando', n > 110 ? 1 + t * 5 : 0]], sum = kinds.reduce((a, b) => a + b[1], 0), got = {};
    let rpg = 0; for (let i = 0; i < count; i++) { let r = R() * sum, w = kinds[1][0]; for (const [id, q] of kinds) if ((r -= q) < 0) { w = id; break; } if (w === 'rpg_trooper' && rpg++ > (t > .5 ? 1 : 0)) w = 'meridian_rifle'; got[w] = (got[w] || 0) + 1; }
    return Object.entries(got).map(([type, c]) => ({ type, count: c, zone: zone + (hot ? '_hot' : '') }));
  };
  const size = f => Math.round((3.5 + k * 8 + R() * 2) * f), add = (o, spawns) => { const i = objectives.length; o.id = `ops_${n}_${i}`; o.at = i; objectives.push(o); if (spawns.length) waves.push({ id: o.id + '_w', trigger: i ? 'obj_complete:' + objectives[i - 1].id : 'mission_start', spawns }); };
  const make = {
    sweep(z){ const c = size(1); add({ type: 'eliminate', targetCount: c, label: `Clear out the enemy squad (0/${c})` }, squad(c, z, objectives.length)); },
    intel(z){ const c = n < 30 ? 2 : 3; add({ type: 'interact', targetCount: c, label: `Copy the enemy files (0/${c})`, targets: Array.from({ length: c }, (_, i) => 'file_' + i) }, squad(size(.8), z, objectives.length)); },
    sabotage(z){ add({ type: 'destroy', targetCount: 1, label: 'Destroy the jammer truck', targets: ['mobile_jammer'] }, squad(size(.8), z, objectives.length)); },
    snipers(z){ const c = 2 + Math.round(k * 2); add({ type: 'eliminate', targetCount: c, targetType: 'shadow_sniper', label: `Take out the snipers (0/${c})` }, [{ type: 'shadow_sniper', count: c, zone: 'perch' }, ...squad(size(.5), z, objectives.length)]); },
    hold(z){ add({ type: 'hold', targetCount: 1, seconds: Math.round(20 + k * 30), zone: 'hold_point', label: 'Take the relay and hold it' }, squad(size(.6), z, objectives.length)); }
  };
  const mains = ['sweep', 'intel', 'sweep']; if (n > 6) mains.push('sabotage'); if (n > 15) mains.push('hold'); if (n > 60) mains.push('snipers');
  if (boss) { if (n > 100) make.sweep('a0'); const here = 'a' + objectives.length; add({ type: 'boss', targetCount: 1, targetType: 'boss_cerberus', label: `Defeat ${BOSSES[sec % 10]}: hit the shoulder vents` }, [{ type: 'boss_cerberus', count: 1, zone: 'boss' }, ...squad(1 + Math.round(k * 2), here, true)]); waves.push({ id: `ops_${n}_p2`, trigger: 'boss_phase:2', spawns: squad(2 + Math.round(k * 2), here, true) }); }
  else { const a = n === 1 ? 'sweep' : pk(mains); make[a]('a0'); if (n > 25 && R() < .35 + t * .4) { const b = pk(mains.filter(q => q !== a && (q !== 'sweep' || a !== 'snipers'))); make[b]('a1'); }
    if (n > 3 && R() < .72) { const timed = n > 20 && R() < .4; add(timed ? { type: 'escape_timer', targetCount: 1, zone: 'exit', timerSeconds: 60, label: 'Reach the exit before the shelling starts' } : { type: 'survive_and_extract', targetCount: 1, zone: 'exit', label: 'Get to the extraction point' }, squad(size(.45), 'a' + objectives.length, true)); } }
  const i = n - 1, title = NAME_A[(i * 7 + Math.floor(i / 25)) % 25] + ' ' + NAME_B[Math.floor(i / 25)];
  const m = opsCache[n] = {
    n, title, location: place, timeOfDay: M.time, sector: sec, land, moodKey, bossName: BOSSES[sec % 10], loadout: ['assault_rifle', 'tactical_pistol'],
    environment: { ...M.env, mobileMaxActiveEnemies: 4 + Math.round(k * 3) },
    challenge: { label: threat(n), hp: .85 + k * .95, bossHp: (.62 + k * 1.15), damage: .7 + k * .52, react: 1.25 - k * .62, error: 1.25 - k * .5, shooters: k < .25 ? 0 : k < .7 ? 1 : 2, regenDelay: 3.5 + k * 2.5, regenRate: 30 - k * 12 },
    reward: Math.round((70 + n * 1.1) * (boss ? 2.5 : 1) * (1 + objectives.length * .12) / 5) * 5, objectives, waves, dialogueTriggers: []
  };
  const lines = { eliminate: 'Clear them out.', interact: 'Copy those files before they burn them.', destroy: 'That jammer blinds every radio we have. Burn it.', hold: 'Take the relay and stay on it until the upload is through.', boss: `${m.bossName} is on site. Stay behind cover while the big gun spins, then hit the vents.` };
  m.briefing = { speaker: n % 2 ? 'KESTREL6' : 'SABLE', text: `${place}, level ${n}. ${lines[objectives[0].targetType === 'shadow_sniper' ? 'snipers' : objectives[0].type] || 'Snipers have the high ground. Move between cover and take them one at a time.'}` };
  return m;
}
const ARENAS = [
  { name: 'Harbour Nine', land: 'port', mood: 'dusk', top: ['1c.k2', 'k.T.c', '.c.w.'] },
  { name: 'Old Kargrad', land: 'town', mood: 'day', top: ['1.b.2', 'r.k.b', '.w.y.'] },
  { name: 'White Station', land: 'ice', mood: 'snow', top: ['1q.c2', '.T.s.', 'b.m.q'] },
  { name: 'Lower Vaults', land: 'bunker', mood: 'under', top: ['1i.i2', '.m.k.', 'i.b.i'] },
  { name: 'Red Dunes', land: 'desert', mood: 'day', top: ['1.r.2', 's.T.b', '.b.q.'] }
];
const arenaMissions = ARENAS.map((a, i) => ({ title: a.name, location: a.name, timeOfDay: MOODS[a.mood].time, moodKey: a.mood, land: a.land, arena: i, loadout: [], environment: { ...MOODS[a.mood].env, mobileMaxActiveEnemies: 0 }, challenge: { label: 'Versus' }, objectives: [{ id: 'vs', type: 'versus', targetCount: 1, label: 'Friend match' }], waves: [], dialogueTriggers: [] }));
const missionOf = mi => mi >= ARENA_ID ? arenaMissions[mi - ARENA_ID] : isOps(mi) ? opsMission(opsNo(mi)) : CAMPAIGN_DATA.missions[mi];

/* ---- building pieces: each fits a 10 m square and leaves its edge free, so every level stays connected ---- */
const PIECES = {
  '.'(){}, o(L, x, z, R, P){ if (R() < .5) L.barrier(x, z, R() < .5 ? 0 : PI / 2, P.tint[2]); },
  c(L, x, z, R, P){ const s = R() < .5, a = P.tint[R() * 4 | 0], b = P.tint[R() * 4 | 0]; if (s) { L.box20(x - 1.7, z, 0, a); if (R() < .7) L.box20(x + 1.5, z + (R() < .5 ? .7 : -.7), 0, b); } else { L.box20(x, z - 1.7, PI / 2, a); if (R() < .7) L.box20(x + (R() < .5 ? .7 : -.7), z + 1.5, PI / 2, b); } if (R() < .35) L.box('rib', x - (s ? 1.7 : 0), 2.62, z - (s ? 0 : 1.7), s ? 2.5 : 6, 2.6, s ? 6 : 2.5, { c: b, map: false }); },
  k(L, x, z, R){ const n = 2 + R() * 3 | 0; for (let i = 0; i < n; i++) { const a = i * 2.1 + R(), r = i ? 1.7 + R() * .8 : 0, s = 1 + R() * .5; L.crate(x + Math.cos(a) * r, z + Math.sin(a) * r, s, R() * .5); } L.crate(x + .1, z, .9, .3, 1.2); },
  w(L, x, z, R, P){ const v = R() < .5; for (const i of [-1, 1]) v ? L.barrier(x + i * 1.9, z + i * (R() * 1.6), 0, P.tint[2]) : L.barrier(x + i * (R() * 1.6), z + i * 1.9, PI / 2, P.tint[2]); if (R() < .5) L.drum(x, z, P.tint[1]); },
  s(L, x, z, R){ const f = R() < .5 ? 1 : -1; L.bags(x, z + 1.7 * f, 5); L.bags(x - 2.8, z, 2.5, 'z'); if (R() < .6) L.bags(x + 2.8, z + .3, 2.5, 'z'); if (R() < .5) L.crate(x + .6, z - .4 * f, 1, R()); },
  // a room with two doors and two windows
  b(L, x, z, R, P){ const [m] = P.wall, c = P.tint[R() * 4 | 0], w = 3.7, dr = [[x - 1.1, x + 1.1]], dz = [[z - 1.1, z + 1.1]], wx = [[x - 1.2, x + 1.2, 1.1]], wz = [[z - 1.2, z + 1.2, 1.1]], ns = R() < .5, h = 3.3, o = { c, t: .4, door: 2.4 }; L.wall('x', z - w, x - w, x + w, ns ? dr : wx, h, m, o); L.wall('x', z + w, x - w, x + w, ns ? dr : wx, h, m, o); L.wall('z', x - w, z - w, z + w, ns ? wz : dz, h, m, o); L.wall('z', x + w, z - w, z + w, ns ? wz : dz, h, m, o); L.box('concrete', x, h, z, w * 2 + .7, .3, w * 2 + .7, { c: 0x9a948a, cover: false, map: false }); if (P.edge !== 'indoor' && R() < .5) L.box(m, x + 1, h + .3, z - .8, 4.4, 2.6, 4.6, { c, cover: false, map: false }); L.crate(x - 2.6, z - 2.6, 1.1, .1); if (R() < .4 && L.lamps.length < 16) L.lamp(x, 3.05, z, 0xffd9a0, 16); },
  // broken walls
  r(L, x, z, R, P){ const [m] = P.wall, c = P.tint[R() * 4 | 0]; L.box(m, x - 3.4, 0, z - .6, .45, 1.2 + R() * 2.2, 5, { c }); L.box(m, x - .9, 0, z - 3.2, 4.6, 1 + R() * 1.8, .45, { c }); L.box(m, x + 3, 0, z + 1.4, .45, .9 + R() * 1.5, 3.4, { c }); L.box(m, x + .8, 0, z + 3.2, 2.4, 1 + R() * .5, .45, { c }); for (let i = 0; i < 5; i++) L.box(m, x + R() * 5 - 2.5, 0, z + R() * 5 - 2.5, .5 + R() * .6, .2 + R() * .3, .5 + R() * .5, { ry: R() * 3, c, solid: false }); },
  t(L, x, z, R, P){ const two = R() < .5, c = P.tint[R() * 4 | 0]; for (const i of two ? [-1, 1] : [0]) { const r = two ? 2.7 : 4.4, h = 3 + R() * 2.4; L.put('cyl', 'rib', x + i * 2, 0, z + i * .8, r, h, r, { c, metal: true, solid: false }); L.block(x + i * 2, 0, z + i * .8, r * .86, h, r * .86, { metal: true }); L.put('cyl', 'plate', x + i * 2, h, z + i * .8, r * .85, .25, r * .85, { c: 0x5a656b, solid: false }); } if (two) L.box('plate', x, 2.4, z, 4, .22, .22, { c: 0xb98a2f, solid: false }); },
  m(L, x, z, R, P){ const c = P.tint[R() * 4 | 0], h = R() < .5 ? 1.15 : 2.3; L.box('plate', x - 1.7, 0, z, 1.8, h, 5.6, { c }); L.box('plate', x + 1.9, 0, z + .8, 1.7, 1.1, 3.8, { c: P.tint[2] }); L.box('glow', x - .78, h * .6, z + 1, .04, .16, 1.4, { c: 0x6fe0b0, b: .9 }); if (h > 2) L.put('cyl', 'plate', x - 1.7, h, z, .5, 2, .5, { c: 0x6b6f70, solid: false }); },
  i(L, x, z, R, P){ for (const [i, j] of [[-1, -1], [1, 1], [1, -1], [-1, 1]]) if (R() < .8) L.box('concrete', x + i * 2.3, 0, z + j * 2.3, 1.1, 5, 1.1, { c: P.wall[1] }); if (R() < .5) L.crate(x, z, 1.2, R()); },
  p(L, x, z, R){ for (let i = 0, n = 3 + R() * 2 | 0; i < n; i++) { const a = i * 6.28 / n + R() * .8, r = 1.6 + R() * 2.2; tree(L, x + Math.cos(a) * r, z + Math.sin(a) * r, 8 + R() * 5, true, R); } if (R() < .4) L.put('rock', 'concrete', x, -.2, z, 2, 1.5, 1.8, { c: 0x747a6c, ry: R() * 3 }); },
  q(L, x, z, R, P){ const s = 2 + R() * 1.6, c = P.edge === 'hills' ? P.tint[3] : 0x747a6c; L.put('rock', 'concrete', x - 1, -.35, z, s * 1.35, s, s * 1.2, { c, ry: R() * 6, solid: false }); L.block(x - 1, 0, z, s * 1.15, s * .55, s, {}); L.put('rock', 'concrete', x + 2.2, -.2, z + 1.4, 1.7, 1.4, 1.6, { c, ry: R() * 6, solid: false }); L.block(x + 2.2, 0, z + 1.4, 1.4, .9, 1.3); },
  // truck wreck
  y(L, x, z, R, P){ const c = P.tint[R() * 4 | 0]; L.box('rib', x, .7, z + 1, 2.4, 1.9, 4, { c, solid: false }); L.box('plate', x, .55, z - 2.3, 2.2, 1.5, 1.8, { c, solid: false }); for (const [a, b] of [[-1, -2.2], [1, -2.2], [-1, 2], [1, 2]]) L.put('cyl', 'asphalt', x + a, .05, z + b, 1, .4, 1, { rz: PI / 2, c: 0x33373a, solid: false }); L.block(x, 0, z, 2.4, 2.5, 6.4, { metal: true }); if (R() < .4) fire(L, x, 2.4, z - 2, .8); },
  // rail wagon
  l(L, x, z, R, P){ const c = P.tint[R() * 4 | 0]; L.box('rib', x + (R() - .5) * 3, .55, z, 2.7, 2.5, 7.4, { c, solid: false }); const b = L.batches['box~rib'], e = b[b.length - 1][0].elements[12]; L.block(e, 0, z, 2.7, 3, 7.4, { metal: true }); for (const s of [-2.4, 2.4]) L.box('plate', e, 0, z + s, 2.2, .55, 1.6, { c: 0x2c3032, solid: false }); L.crate(e + (e > x ? -2.6 : 2.6), z + 1.5, 1.1, R()); },
  // raised firing post with stairs
  T(L, x, z, R, P){ L.box('concrete', x + 1.6, 0, z, 3.8, 2.4, 3.8, { c: P.wall[1], cover: false }); L.stairs(x - 3.4, z, 1.6, 2.4, 1, 0); for (const s of [-1, 1]) L.box('rib', x + 1.6, 2.4, z + s * 1.8, 3.8, .45, .18, { c: P.tint[1], cover: false, map: false }); L.box('rib', x + 3.4, 2.4, z, .18, .45, 3.8, { c: P.tint[1], cover: false, map: false }); (L.perches = L.perches || []).push([x + 1.6, z]); },
  g(L, x, z, R, P){ L.barrier(x, z, 0, P.tint[2]); L.boom.push([x + 1.8, z + 1.2]); if (R() < .5) L.boom.push([x + 2.4, z + .4]); }
};
function tree(L, x, z, h, solid, R){ L.put('cyl', 'wood', x, 0, z, .6, h * .5, .6, { c: 0x5a4a3c, solid, map: false, cover: false }); for (let k = 0; k < 3; k++) L.put('cone', 'mud', x, h * (.3 + k * .2), z, h * (.42 - k * .1), h * .34, h * (.42 - k * .1), { c: [0x3a5140, 0x43594a, 0x4f6753][k], ry: k + x, solid: false }); }

// ground, sky and the edge of the map
function frameLand(L, m, hx, hz, R){
  const P = LANDS[m.land], M = MOODS[m.moodKey], indoor = P.edge === 'indoor'; L.bounds = [-hx, hx, -hz, hz]; L.wet = M.amb === 'rain' || M.amb === 'storm' && m.moodKey !== 'snow'; L.boom = []; mood(m.environment, M.o); const far = indoor ? 2 : 70; groundPlane(L, P.ground[0], -hx - far, hx + far, -hz - far, hz + far, P.ground[1]);
  const [wm, wc] = P.wall, ring = (h, t, mt = wm, c = wc) => { for (const s of [-1, 1]) { L.box(mt, 0, 0, s * (hz + t / 2), hx * 2 + t * 2, h, t, { c, cover: false }); L.box(mt, s * (hx + t / 2), 0, 0, t, h, hz * 2, { c, cover: false }); } };
  if (indoor) { ring(5, .6); L.box('concrete', 0, 5, 0, hx * 2 + 2, .3, hz * 2 + 2, { c: 0xb4bcbe, cover: false, map: false }); for (let z = -hz + 8; z < hz; z += 14) for (let x = -hx + 9; x < hx; x += 18) L.lamp(x, 4.85, z, R() < .2 ? 0xffb070 : 0xe0ece8, 24, { w: 1.8, d: .3, pulse: R() < .08 ? 7 : 0 }); return P; }
  if (P.edge === 'wall') { ring(3.6, .5); for (let i = 0; i < 14; i++) { const s = i % 2 ? 1 : -1, z = -hz + R() * hz * 2; L.box('rib', s * (hx + 9 + R() * 18), 0, z, 5 + R() * 8, 6 + R() * 12, 5 + R() * 8, { c: P.tint[i % 4], solid: false }); } }
  if (P.edge === 'blocks') { ring(3, .5); for (let i = 0; i < 22; i++) { const a = i / 22 * PI * 2, x = Math.cos(a) * (hx + 12 + R() * 6), z = Math.sin(a) * (hz + 12 + R() * 6), h = 7 + R() * 11; L.box(i % 3 ? 'plaster' : 'brick', x, 0, z, 9 + R() * 4, h, 9 + R() * 4, { c: P.tint[i % 4], solid: false }); for (let y = 1.6; y < h - 1; y += 3) L.box('plate', x * .985, y, z * .985, 9.6, .9, 9.6, { c: 0x3a474e, solid: false }); } }
  if (P.edge === 'trees') { for (let i = 0; i < 90; i++) { const a = R() * PI * 2, r = 1.06 + R() * .7; tree(L, Math.cos(a) * r * hx * 1.42, Math.sin(a) * r * hz * 1.42, 9 + R() * 7, false, R); } }
  if (P.edge === 'hills') { for (let i = 0; i < 44; i++) { const a = i / 44 * PI * 2, q = Math.max(Math.abs(Math.cos(a)) / hx, Math.abs(Math.sin(a)) / hz), r = 1 / q + 4 + R() * 3, s = 8 + R() * 8; L.put('rock', 'mud', Math.cos(a) * r, -s * .3, Math.sin(a) * r, s * 1.5, s, s * 1.5, { c: m.land === 'ice' ? 0xd5e0e8 : P.ground[1], ry: R() * 6, solid: false }); } }
  if (m.moodKey === 'night' || m.moodKey === 'storm') for (let z = -hz + 9; z < hz; z += 20) for (const s of [-1, 1]) { L.put('cyl', 'plate', s * (hx - 1), 0, z, .16, 5.6, .16, { c: 0x5c676d, solid: false }); L.lamp(s * (hx - 1.6), 5.4, z, 0xffd9a0, 46); }
  return P;
}
function relayProp(L, x, z, c = 0xff9a40){ const o = mesh(pack([[rbox(1, 1, .7, .05), [0x4a5552, .5, .4], 0, .5, 0], [rbox(.8, .5, .06, .02), M.black, 0, 1.25, 0, -.2], [rbox(.7, .4, .02), [c, .5, 0, 1.6], 0, 1.26, .035, -.2], [cyl(.03, .04, 2, 7), M.steel, .38, 1.9, -.2], [ball(.08), M.red, .38, 2.9, -.2]])); o.position.set(x, 0, z); L.add(o); L.block(x, 0, z, 1, 1.1, .8, { cover: false }); }

function opsLevel(m){
  const n = m.n, k = (n - 1) / (OPS - 1), boss = m.objectives.some(o => o.type === 'boss');
  for (let go = 0; go < 6; go++) { // a layout that fails its own checks is rolled again
    const L = new Level(), R = L.R = seeded(n * 104729 + go * 977), cols = 5 + (R() * 2 | 0), rows = 6 + Math.min(3, Math.round(k * 2 + R() * 1.4)), C = 10, hx = cols * C / 2 + 1, hz = rows * C / 2 + 1, P = frameLand(L, m, hx, hz, R);
    const at = (c, r) => [(c - (cols - 1) / 2) * C, ((rows - 1) / 2 - r) * C], cells = {}, key = (c, r) => c + ',' + r, put = (c, r, ch) => { cells[key(c, r)] = ch; }, mid = (cols - 1) / 2 | 0, sc = Math.min(cols - 1, Math.max(0, mid + (R() * 3 | 0) - 1)), free = (r0, r1) => { for (let i = 0; i < 60; i++) { const c = R() * cols | 0, r = r0 + (R() * (r1 - r0 + 1) | 0); if (!cells[key(c, r)]) return [c, r]; } return [mid, r1]; };
    put(sc, 0, '.'); L.start = [...at(sc, 0).map((v, i) => i ? v + 2.5 : v), 0]; const pts = [], last = rows - 1;
    // objective areas move away from the start; the exit can be anywhere on the far half
    for (const o of m.objectives) { const i = o.at, r0 = Math.min(last, 2 + i * 2), r1 = Math.min(last, 3 + i * 2); let c = free(o.zone === 'exit' ? Math.max(2, last - 2) : r0, o.zone === 'exit' ? last : r1); put(...c, '.'); pts.push(at(...c));
      if (o.type === 'interact') o.targets.forEach((id, j) => { const q = free(Math.max(1, r0 - 1), last); put(...q, '.'); const [x, z] = at(...q); relayProp(L, x, z, 0x62c9b4); const lamp = { p: new V3(x, 1.8, z + .6), c: new T.Color(0x62c9b4), i: 14, pulse: 2, ph: j, on: true }; L.lamps.push(lamp); L.use[id] = { x, z: z + 1.1, hold: 1.4, verb: 'Copy files', done(){ lamp.on = false; } }; });
      if (o.type === 'destroy') { const [x, z] = pts[i]; L.jammer = [x, z]; }
      if (o.type === 'hold') { const [x, z] = pts[i]; relayProp(L, x, z); L.zone('hold_point', x, z, 5.5); L.lamps.push({ p: new V3(x, 2.2, z), c: new T.Color(0xff9a40), i: 18, pulse: 2, ph: 0, on: true }); }
      if (o.zone === 'exit') { const [x, z] = pts[i]; L.zone('exit', x, z, 3.2); L.put('cyl', 'glow', x, .02, z, 5.6, .03, 5.6, { c: 0x5d6b2a, b: .7 }); L.lamps.push({ p: new V3(x, 1.8, z), c: new T.Color(0xb8e04a), i: 22, pulse: 2, ph: 0, on: true }); }
      if (o.type === 'boss') { const [c0, r] = c, side = c0 < cols - 1 ? 1 : -1; put(c0 + side, r, 'i'); if (r > 0 && !cells[key(c0, r - 1)]) put(c0, r - 1, 'i'); } }
    const towers = m.objectives.some(o => o.targetType === 'shadow_sniper') ? 4 : 0; for (let i = 0; i < towers; i++) put(...free(2, last), 'T');
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const ch = cells[key(c, r)] || (R() < .1 ? 'o' : P.bag[R() * P.bag.length | 0]), [x, z] = at(c, r); PIECES[r === 0 && Math.abs(c - sc) < 2 && 'bT'.includes(ch) ? 'k' : ch](L, x + (ch === '.' ? 0 : (R() - .5) * .8), z + (ch === '.' ? 0 : (R() - .5) * .8), R, P); }
    if (k > .02) { const [x, z] = at(...free(1, last)); L.supplyAt = [x, z]; }
    { const [x, z] = L.start; L.bags(x - 1.7, z - 2.6, 3.1); L.bags(x + 2.3, z - 1.8, 2.5); } // something to duck behind when you arrive
    L.finish(); L.supply = [];
    // spots enemies use: on open floor, reachable from the start, out of sight of where you will be
    const S = L.start, ok = (x, z) => L.free(x, z) && L.free(x + .8, z) && L.free(x - .8, z), spot = (x, z, r0, r1, from, far, hide) => { for (let i = 0; i < 90; i++) { const a = R() * PI * 2, d = r0 + R() * (r1 - r0), u = clamp(x + Math.cos(a) * d, -hx + 2, hx - 2), v = clamp(z + Math.sin(a) * d, -hz + 2, hz - 2); if (!ok(u, v) || dist2(u, v, ...from) < far || dist2(u, v, S[0], S[1]) < 19) continue; if (hide && i < 55 && L.sees(tmp.set(from[0], 1.6, from[1]).clone(), tmp2.set(u, 1.5, v))) continue; if (L.path(S[0], S[1], u, v)) return [u, v]; } return null; };
    let good = pts.every(([x, z]) => L.path(S[0], S[1], x, z + (L.jammer ? 3.4 : 1.6)) !== null) && Object.values(L.use).every(u => L.path(S[0], S[1], u.x, u.z)); L.spawns = { perch: [] };
    pts.forEach(([x, z], i) => { const from = i ? pts[i - 1] : [S[0], S[1]], list = [], hot = []; for (let j = 0; j < 12; j++) { const a = spot(x, z, 3, 17, from, i ? 14 : 25, false) || spot(x, z, 3, 22, from, i ? 14 : 21, false), b = spot(x, z, 6, 26, from, 15, true); if (a) { const w = R() < .65 ? spot(...a, 5, 13, from, 10, false) : null; list.push({ x: a[0], z: a[1], alert: false, patrol: w ? [w, a] : null }); } if (b) hot.push({ x: b[0], z: b[1], alert: true }); } if (list.length < 4 || hot.length < 4) good = false; L.spawns['a' + i] = list; L.spawns['a' + i + '_hot'] = hot; });
    for (const [x, z] of L.perches || []) if (dist2(x, z, S[0], S[1]) > 22) L.spawns.perch.push({ x, z, y: 2.4, alert: false }); while (L.spawns.perch.length < 4) { const a = spot(0, 0, 4, hz, [S[0], S[1]], 26, false); if (!a) break; L.spawns.perch.push({ x: a[0], z: a[1], hold: true, alert: false }); }
    if (boss) { const i = m.objectives.findIndex(o => o.type === 'boss'), b = spot(...pts[i], 0, 9, [S[0], S[1]], 22, false); if (b) { L.spawns.boss = [b]; L.bossEnter = b; } else good = false; }
    const sup = L.supplyAt && L.nearFree(...L.supplyAt); if (sup >= 0 && sup !== null && sup !== undefined) L.supply.push(['ammo', sup % L.W + .5 + L.bounds[0], (sup / L.W | 0) + .5 + L.bounds[2], 20]); for (let i = 0; i < 2; i++) { const a = spot(0, 0, 4, hz, [S[0], S[1]], 12, false); if (a) L.supply.push([i ? 'med' : 'ammo', ...a, 20]); }
    L.boom = L.boom.filter(([x, z]) => dist2(x, z, S[0], S[1]) > 8);
    const esc = m.objectives.find(o => o.type === 'escape_timer'); if (esc) { const i = esc.at, f = i ? pts[i - 1] : [S[0], S[1]], e = pts[i], pth = L.path(f[0], f[1] + (L.jammer ? 3.4 : 1.6), e[0], e[1]); let len = 0, a = f; for (const q of pth || []) { len += dist2(...a, ...q); a = q; } esc.timerSeconds = Math.round(len / 3.6 + 32 - k * 8); }
    if (!good && go < 5) { L.dispose(); continue; }
    L.rolls = go; L.good = good; L.fly = [[[S[0] - 9, P.edge === 'indoor' ? 4 : 9, hz - 3], [0, 1, 0]], [[hx - 4, P.edge === 'indoor' ? 3.4 : 6.5, -hz + 8], [0, 1, 4]]]; return L;
  }
}
function arenaLevel(m){
  const L = new Level(), R = L.R = seeded(4242 + m.arena), a = ARENAS[m.arena], C = 10, P = frameLand(L, m, 26, 26, R), rows = a.top.slice(), flip = s => [...s].reverse().join('').replace('1', '4').replace('2', '3'); rows.push(flip(a.top[1]), flip(a.top[0])); L.arenaSpawns = [];
  // the lower half is the upper half turned round, so nobody gets a better side
  rows.forEach((row, r) => [...row].forEach((ch, c) => { const x = (c - 2) * C, z = (r - 2) * C; if ('1234'.includes(ch)) { L.arenaSpawns.push([x, z, Math.atan2(x, z)]); return; } const sd = seeded(m.arena * 100 + (r < 2 || r === 2 && c <= 2 ? r * 5 + c : (4 - r) * 5 + 4 - c)); PIECES[ch](L, x, z, sd, P); }));
  for (const [x, z] of [[0, -20], [0, 20], [-20, 0], [20, 0]]) L.arenaSpawns.push([x, z, Math.atan2(x, z)]);
  L.finish(); L.boom = []; L.arenaSpawns = L.arenaSpawns.map(([x, z, y]) => { const c = L.nearFree(x, z); return c < 0 ? null : [c % L.W + .5 + L.bounds[0], (c / L.W | 0) + .5 + L.bounds[2], y]; }).filter(Boolean); L.start = L.arenaSpawns[0]; L.spawns = {}; L.supply = [['ammo', 5, 5, 20], ['ammo', -5, -5, 20], ['frag', 5, -5, 20], ['frag', -5, 5, 20]].map(([k, x, z, t]) => { const c = L.nearFree(x, z); return [k, c % L.W + .5 + L.bounds[0], (c / L.W | 0) + .5 + L.bounds[2], t]; }); L.fly = [[[-20, P.edge === 'indoor' ? 4 : 11, 22], [0, 1, 0]], [[20, P.edge === 'indoor' ? 4 : 9, -20], [0, 1, 0]]]; return L;
}
