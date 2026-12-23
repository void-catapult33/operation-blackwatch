// Android back button: pause, step back through menus, and leave only from the title
function back(){ if (game.vs && game.mode === 'play') { game.vs.menu(!game.vs.menuOn); return true; } if (game.mode === 'end' && game.vs) return true; if (game.mode === 'shop') { closeShop(); return true; } if (game.mode === 'ops') { toTitle(); return true; } if (game.mode === 'room') { if (net.role) leaveRoom(); else toTitle(); return true; } if (game.mode === 'play') { pause(true); return true; } if (game.mode === 'pause') { pause(false); return true; } if (game.mode === 'title') { if (el.menu.hidden) return false; show('title'); return true; } if (game.mode === 'brief') $('bBack').click(); return true; }
// the Android app reports the camera cut-out here, in CSS pixels
function insets(l, r){ const s = document.documentElement.style; s.setProperty('--sl', l + 'px'); s.setProperty('--sr', r + 'px'); }
const BW = window.BLACKWATCH = { back, insets, link, net, bank, opsMission, openOps, openShop, openRoom, drawCoins, vm, OPS_ID, ARENA_ID, GUNS, game, player, arms, input, opt, view, frame, simulate, startPlay, loadMission, toTitle, toBrief, pause, applyQuality, ending, snd, renderer, camera, scene, talk, manual: false, get level(){ return level; } };
if (/[?&]manual\b/.test(location.search)) BW.manual = true;
syncSet(); layout(); toTitle(); layout(); requestAnimationFrame(loop);
}
