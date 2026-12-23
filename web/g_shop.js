
/* ============================================================
   12b. COINS, ARMOURY AND THE 500-LEVEL MAP
   ============================================================ */
const bank = store.get('blackwatch.profile.v1', { coins: 300, owned: ['assault_rifle', 'tactical_pistol'], up: {}, load: ['assault_rifle', 'tactical_pistol'], gear: { armour: 0, pouch: 0 }, done: 0, grades: {}, kit: 0, name: '' });
const saveBank = () => store.set('blackwatch.profile.v1', bank);
// price in coins; upgrades cost a share of it. order is the order in the shop
const PRICES = { assault_rifle: 0, tactical_pistol: 0, suppressed_pistol: 350, wasp_smg: 600, suppressed_rifle: 900, carbine_holo: 1200, hand_cannon: 1500, combat_shotgun: 1700, marksman_rifle: 2100, heavy_assault_rifle: 2700, hornet_smg: 3400, anvil_lmg: 4200, longbow: 5200, breacher_auto: 6000, sentinel_rifle: 7500, tempest_lmg: 10000, spectre: 13000 };
const KIND = { ar: 'Rifle', ps: 'Pistol', sg: 'Shotgun', mk: 'Sniper', sm: 'SMG', lm: 'Machine gun' };
const UPS = { dmg: ['Damage', '+6% damage'], mag: ['Magazine', '+10% rounds'], grip: ['Handling', '6% faster reload, less kick'] }, UP_MAX = 5;
const GEAR = { armour: ['Body armour', 'Each level blocks 7% more damage', 500], pouch: ['Grenade pouch', 'Start each mission with one more grenade', 700] }, GEAR_MAX = { armour: 5, pouch: 2 };
const upOf = (id, k) => (bank.up[id] || {})[k] || 0, upCost = (id, k) => Math.round((150 + PRICES[id] * .22) * (1 + upOf(id, k) * .8) / 10) * 10, gearCost = k => Math.round(GEAR[k][2] * (1 + bank.gear[k] * 1.1) / 10) * 10;
// a weapon with its upgrades; friend matches use the plain version so nobody has an edge
function gunSpec(id, plain){ const g = { ...GUNS[id], id }; if (plain) return g; const d = upOf(id, 'dmg'), m = upOf(id, 'mag'), h = upOf(id, 'grip'); g.dmg *= 1 + d * .06; const k = 1 + m * .1; g.mag = Math.round(g.mag * k); g.start = Math.round(g.start * k); g.max = Math.round(g.max * k); g.reload *= 1 - h * .06; g.kick *= 1 - h * .06; g.side *= 1 - h * .06; g.hip *= 1 - h * .04; return g; }
const armourK = () => 1 - bank.gear.armour * .07, startNades = () => 2 + (game.vs ? 0 : bank.gear.pouch);
bank.load = bank.load.filter(id => GUNS[id] && bank.owned.includes(id)); while (bank.load.length < 2) bank.load.push(bank.owned.find(id => !bank.load.includes(id)));
function pickLoad(m){ if (game.vs) return game.vs.load.map(id => gunSpec(id, true)); return isOps(game.mi) || bank.kit ? bank.load.map(id => gunSpec(id)) : m.loadout.filter(k => GUNS[k]).slice(0, 2).map(k => gunSpec(k, true)); }

function earn(n){ bank.coins += n; saveBank(); drawCoins(); }
const coinSvg = '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8.5" fill="#e0b23c"/><circle cx="10" cy="10" r="6" fill="none" stroke="#8a6414" stroke-width="1.6"/><path d="M10 6.6l3 3.4-3 3.4L7 10z" fill="#8a6414"/></svg>';
const num = n => String(n).replace(/\B(?=(\d{3})+$)/g, ',');
function drawCoins(){ for (const c of document.querySelectorAll('.coins')) c.innerHTML = coinSvg + num(bank.coins); }
// kills pay on every try; finishing pays the level reward, and less on a replay
function payOut(win, s){ if (game.vs) return 0; const paid = game.paid || 0, base = Math.max(0, s.kills * 3 + s.heads * 2 - paid); let n = base; if (win) { const first = isOps(game.mi) ? opsNo(game.mi) > bank.done : !save.best[game.mi], r = isOps(game.mi) ? mission().reward : 300 + game.mi * 100; n += Math.round(r * (first ? 1 : .35)); game.paid = 0; } else game.paid = paid + base; n = Math.round(n * [.8, 1, 1.3][opt.diff]); if (n) earn(n); return n; }

/* ---- armoury screen: list on the left, the gun itself on the right ---- */
let shopPick = null, shopBack = null, shopSpin = 0;
function openShop(back){ shopBack = back || toTitle; game.mode = 'shop'; if (document.pointerLockElement) document.exitPointerLock(); shopPick = shopPick || bank.load[0]; drawShop(true); show('shop'); el.fade.classList.remove('on'); }
function closeShop(){ const f = shopBack; for (const k in vm.guns) { const g = vm.guns[k]; g.left.visible = g.right.visible = true; } f(); }
const bar = (label, v, w) => `<div class="bar"><span>${label}</span><i><b style="width:${Math.round(clamp(v, .04, 1) * 100)}%"></b></i><em>${w}</em></div>`;
function drawShop(list){
  const S = el.shop, gear = GEAR[shopPick]; drawCoins();
  const cards = Object.keys(PRICES).map(id => { const own = bank.owned.includes(id), at = bank.load.indexOf(id); return `<button data-id="${id}" class="${id === shopPick ? 'cur' : ''}"><b>${GUNS[id].name}</b><span>${KIND[GUNS[id].model]}</span><em class="${own ? 'own' : bank.coins >= PRICES[id] ? 'can' : ''}">${at >= 0 ? 'Slot ' + (at + 1) : own ? 'Owned' : num(PRICES[id])}</em></button>`; }).concat(Object.keys(GEAR).map(k => `<button data-id="${k}" class="${k === shopPick ? 'cur' : ''}"><b>${GEAR[k][0]}</b><span>Gear</span><em class="own">Level ${bank.gear[k]}</em></button>`)).join(''), L = S.querySelector('.list'), y = L.scrollTop; L.innerHTML = cards; if (list) { const c = L.querySelector('.cur'); L.scrollTop = c ? c.offsetTop - 60 : 0; } else L.scrollTop = y;
  const I = S.querySelector('.info'); if (gear) { const lv = bank.gear[shopPick], max = lv >= GEAR_MAX[shopPick], c = gearCost(shopPick); I.innerHTML = `<h3>${gear[0]}</h3><p>${gear[1]}. Not used in friend matches.</p><div class="row"><button class="btn go" data-do="gear" ${max || bank.coins < c ? 'disabled' : ''}>${max ? 'Fully upgraded' : `Level ${lv + 1} for ${num(c)}`}</button></div>`; return; }
  const id = shopPick, g = gunSpec(id), own = bank.owned.includes(id), hit = g.dmg * (g.pellets || 1);
  I.innerHTML = `<h3>${g.name}</h3>${bar('Damage', hit / 200, Math.round(hit))}${bar('Fire rate', g.rpm / 1050, g.rpm)}${bar('Magazine', g.mag / 120, g.mag)}${bar('Accuracy', steady(g), Math.round(steady(g) * 100))}` + (own ? `<div class="ups">${Object.keys(UPS).map(k => { const lv = upOf(id, k), max = lv >= UP_MAX, c = upCost(id, k); return `<button data-up="${k}" title="${UPS[k][1]}" ${max || bank.coins < c ? 'disabled' : ''}><b>${UPS[k][0]} ${lv}/${UP_MAX}</b><span>${max ? 'Maxed' : num(c)}</span></button>`; }).join('')}</div><div class="row">${[0, 1].map(s => `<button class="btn ${bank.load[s] === id ? 'on' : ''}" data-slot="${s}">${bank.load[s] === id ? 'In slot ' + (s + 1) : 'Put in slot ' + (s + 1)}</button>`).join('')}</div>` : `<div class="row"><button class="btn go" data-do="buy" ${bank.coins < PRICES[id] ? 'disabled' : ''}>${bank.coins < PRICES[id] ? `${num(PRICES[id] - bank.coins)} more coins needed` : `Buy for ${num(PRICES[id])}`}</button></div>`);
}
el.shop.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.disabled) return; const D = b.dataset, id = shopPick; snd.init();
  if (D.id) { shopPick = D.id; snd.play('click'); } else if (D.do === 'buy' && bank.coins >= PRICES[id] && !bank.owned.includes(id)) { bank.coins -= PRICES[id]; bank.owned.push(id); snd.play('done'); } else if (D.do === 'gear' && bank.coins >= gearCost(id)) { bank.coins -= gearCost(id); bank.gear[id]++; snd.play('done'); }
  else if (D.up && bank.coins >= upCost(id, D.up)) { bank.coins -= upCost(id, D.up); (bank.up[id] = bank.up[id] || {})[D.up] = upOf(id, D.up) + 1; snd.play('bolt'); } else if (D.slot) { const s = +D.slot, was = bank.load.indexOf(id); if (was >= 0) bank.load[was] = bank.load[s]; bank.load[s] = id; bank.kit = 1; snd.play('bolt'); } else if (b.id === 'shBack') { closeShop(); return; } else return; saveBank(); drawShop(); });
// mostly how tight the aimed shots are, a little how tight they are from the hip
const steady = g => 1 - g.hip / .07 * .15 - Math.min(1, g.aim / .01) * .7;
function shopFrame(dt){ // the gun turns slowly beside its numbers
  const spec = GUNS[shopPick], g = spec && vm.guns[spec.model]; for (const k in vm.guns) vm.guns[k].visible = vm.guns[k] === g; renderer.info.reset(); renderer.setClearColor(0x0b1214, 1); renderer.clear(); if (!g) return; paintGun(g, spec); shopSpin += dt * .6; vm.root.visible = true; g.left.visible = g.right.visible = g.flash.visible = g.flash2.visible = false; g.can.visible = !!spec.can; g.mag.position.copy(g.mag.home);
  const long = { ps: .62, sm: .8, ar: 1.15, sg: 1.2, mk: 1.5, lm: 1.3 }[spec.model]; g.rotation.set(.18, PI / 2 + Math.sin(shopSpin) * .7, 0, 'XYZ'); g.position.set(.52 * long, .27 * long, -long);
  const h = vm.hemi, s = vm.sun, was = [h.intensity, h.color.getHex(), s.intensity, s.color.getHex()]; h.intensity = 4; s.intensity = 4; h.color.set(0xffffff); s.color.set(0xffffff); renderer.render(vm.scene, vm.cam); // the mission's own light comes back afterwards
  h.intensity = was[0]; h.color.setHex(was[1]); s.intensity = was[2]; s.color.setHex(was[3]);
}

/* ---- the level map: 20 sectors of 25 ---- */
let opsSec = 0, opsPick = 1;
const opsOpen = () => Math.min(OPS, bank.done + 1);
function openOps(n){ opsPick = n || opsOpen(); opsSec = Math.floor((opsPick - 1) / SECTOR); game.mode = 'ops'; drawOps(); drawCoins(); show('ops'); el.fade.classList.remove('on'); }
function drawOps(){
  const S = el.ops, a = opsSec * SECTOR, open = opsOpen(); S.querySelector('h2').textContent = SECTORS[opsSec][0]; S.querySelector('.where').textContent = `Sector ${opsSec + 1} of ${SECTORS.length}. ${bank.done} of ${OPS} levels done`; $('opPrev').disabled = opsSec === 0; $('opNext').disabled = opsSec === SECTORS.length - 1;
  S.querySelector('.grid').innerHTML = Array.from({ length: SECTOR }, (_, i) => { const n = a + i + 1, g = bank.grades[n]; return `<button data-n="${n}" class="${n === opsPick ? 'cur' : ''} ${g ? 'done' : ''} ${i === SECTOR - 1 ? 'boss' : ''}" ${n > open ? 'disabled' : ''}>${n}<span>${g || (i === SECTOR - 1 ? 'Boss' : '')}</span></button>`; }).join('');
  const m = opsMission(opsPick), locked = opsPick > open, i = S.querySelector('.info'); i.innerHTML = `<h3></h3><p class="${m.challenge.label}"></p><ul></ul><p class="pay">${coinSvg}${num(m.reward)}<span>${bank.grades[opsPick] ? 'first-time reward, paid' : 'reward'}</span></p>`; i.querySelector('h3').textContent = `${m.n}. ${m.title}`; const p = i.querySelector('p'); p.textContent = `${m.challenge.label} · ${m.timeOfDay}`; for (const o of m.objectives) { const li = document.createElement('li'); li.textContent = o.label.replace(/ \(0\/\d+\)/, o.type === 'eliminate' || o.type === 'interact' ? ` (${o.targetCount})` : ''); i.querySelector('ul').append(li); } $('opGo').disabled = locked; $('opGo').textContent = locked ? 'Locked' : 'Play level ' + opsPick;
}
el.ops.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.disabled) return; snd.init(); if (b.dataset.n) { opsPick = +b.dataset.n; snd.play('click'); drawOps(); } else if (b.id === 'opPrev' || b.id === 'opNext') { opsSec += b.id === 'opNext' ? 1 : -1; opsPick = Math.max(opsSec * SECTOR + 1, Math.min((opsSec + 1) * SECTOR, opsOpen())); drawOps(); } else if (b.id === 'opGo') { game.deaths = 0; game.paid = 0; startPlay(OPS_ID + opsPick - 1); } else if (b.id === 'opGuns') openShop(() => openOps(opsPick)); else if (b.id === 'opBack') toTitle(); });
function opsWon(grade, coins, stats){
  const n = opsNo(game.mi), o = 'CBAS', first = n > bank.done; if (!bank.grades[n] || o.indexOf(grade) > o.indexOf(bank.grades[n])) bank.grades[n] = grade; bank.done = Math.max(bank.done, n); game.deaths = 0; saveBank(); el.fade.classList.remove('on'); const all = n === OPS;
  mMenu(all ? 'All 500 levels done' : `Level ${n} complete`, `You earned ${num(coins)} coins${first ? '' : ' for a replay'}.`, stats, false, [...(all ? [] : [['Next level', () => { game.paid = 0; startPlay(game.mi + 1); }, true]]), ['Weapons', () => openShop(() => openOps(Math.min(OPS, n + 1)))], ['Level map', () => openOps(Math.min(OPS, n + 1))], ['Replay', () => { game.paid = 0; startPlay(game.mi); }]]);
}
const quitPlay = () => isOps(game.mi) ? openOps(opsNo(game.mi)) : toTitle();
// story missions come with their own weapons, but you can bring yours
function drawKit(){ for (const b of $('bKit').children) b.classList.toggle('on', +b.dataset.v === bank.kit); }
$('bKit').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; bank.kit = +b.dataset.v; saveBank(); drawKit(); });
$('bOps').onclick = () => { snd.init(); openOps(); }; $('bShop').onclick = () => { snd.init(); openShop(); }; $('bRoom').onclick = () => { snd.init(); openRoom(); };
