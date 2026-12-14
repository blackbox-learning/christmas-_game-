'use strict';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const TEAMC = { red: '#ef4444', green: '#35c455' }, DETECT_R = 340, EMOTES = ['😎', '😂', '🎅', '🎁', '❄️', '😡'];
const touch = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window; if (touch) document.body.classList.add('touch');
const cfg = Object.assign({ sound: true, music: true, vm: 50, vs: 80, shake: true, snow: true }, JSON.parse(localStorage.getItem('stp_cfg') || '{}'));
const saveCfg = () => localStorage.setItem('stp_cfg', JSON.stringify(cfg));

// ================= AUDIO (synthesised, no asset files) =================
const Audio_ = (() => {
  let ctx, mGain, sGain, musicOn = false, timer = null, step = 0;
  const init = () => { if (ctx) return; ctx = new (window.AudioContext || window.webkitAudioContext)(); mGain = ctx.createGain(); sGain = ctx.createGain(); mGain.connect(ctx.destination); sGain.connect(ctx.destination); vol(); };
  const vol = () => { if (!ctx) return; mGain.gain.value = cfg.music ? cfg.vm / 100 * .22 : 0; sGain.gain.value = cfg.sound ? cfg.vs / 100 * .5 : 0; };
  const tone = (f, d, type = 'sine', t0 = 0, g = .5, slide = 0, out = sGain) => { if (!ctx) return; const o = ctx.createOscillator(), a = ctx.createGain(), t = ctx.currentTime + t0;
    o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + d);
    a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + .01); a.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(a); a.connect(out); o.start(t); o.stop(t + d + .02); };
  const noise = (d, f = 1800, g = .4) => { if (!ctx) return; const n = ctx.sampleRate * d, b = ctx.createBuffer(1, n, ctx.sampleRate), c = b.getChannelData(0); for (let i = 0; i < n; i++) c[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), a = ctx.createGain(); s.buffer = b; fl.type = 'lowpass'; fl.frequency.value = f; a.gain.value = g; s.connect(fl); fl.connect(a); a.connect(sGain); s.start(); };
  const S = {
    click: () => tone(660, .08, 'triangle', 0, .3), throw: () => { noise(.12, 3000, .25); tone(500, .12, 'sine', 0, .15, 300); }, hit: () => { noise(.2, 1200, .5); tone(160, .15, 'square', 0, .2, -80); },
    pickup: () => { tone(880, .1, 'triangle'); tone(1320, .14, 'triangle', .08); }, deliver: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, .2, 'triangle', i * .09, .35)),
    steal: () => { tone(300, .15, 'sawtooth', 0, .25, 400); tone(700, .12, 'triangle', .12); }, pup: () => [600, 800, 1000, 1400].forEach((f, i) => tone(f, .1, 'sine', i * .05)),
    detect: () => { tone(900, .12, 'square', 0, .2); tone(700, .12, 'square', .14, .2); }, chase: () => { for (let i = 0; i < 4; i++) tone(i % 2 ? 480 : 640, .18, 'sawtooth', i * .2, .2); },
    caught: () => { tone(400, .5, 'sawtooth', 0, .35, -300); noise(.3, 600, .3); }, jump: () => tone(320, .2, 'sine', 0, .25, 380), dash: () => noise(.18, 5000, .3),
    tunnel: () => tone(200, .4, 'sine', 0, .4, 700), win: () => [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, .3, 'triangle', i * .13, .4)), lose: () => [400, 350, 300, 220].forEach((f, i) => tone(f, .35, 'sawtooth', i * .2, .25)),
    block: () => tone(1200, .2, 'triangle', 0, .3, -600), emote: () => tone(1000, .1, 'sine', 0, .2, 300), tick: () => tone(1000, .05, 'square', 0, .15),
  };
  // Public-domain "Jingle Bells" chorus, played with a soft synth
  const mel = [[64, 1], [64, 1], [64, 2], [64, 1], [64, 1], [64, 2], [64, 1], [67, 1], [60, 1.5], [62, .5], [64, 4], [65, 1], [65, 1], [65, 1.5], [65, .5], [65, 1], [64, 1], [64, 1], [64, .5], [64, .5], [64, 1], [62, 1], [62, 1], [64, 1], [62, 2], [67, 2]];
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);
  const next = () => { if (!musicOn) return; const [n, b] = mel[step % mel.length]; tone(hz(n), b * .3, 'triangle', 0, .5, 0, mGain); tone(hz(n - 12), b * .3, 'sine', 0, .3, 0, mGain); step++; timer = setTimeout(next, b * 300); };
  return { init, vol, play: n => { if (ctx && S[n]) S[n](); }, music(on) { init(); if (on && !musicOn) { musicOn = true; next(); } if (!on) { musicOn = false; clearTimeout(timer); } } };
})();
const sfx = n => Audio_.play(n);
document.addEventListener('pointerdown', () => { Audio_.init(); if (cfg.music) Audio_.music(true); }, { once: true });

// ================= ASSETS =================
let MAP, atlas, atlasImg, ground, miniBase; const socket = io();
const loadImg = src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = src; });
const ready = Promise.all([fetch('/api/map').then(r => r.json()), fetch('assets/elf_atlas.json').then(r => r.json()), loadImg('assets/elf_atlas.png')]).then(([m, a, i]) => { MAP = m; atlas = a.frames; atlasImg = i; buildGround(); drawMenuElf(); });
const SC = .56; // atlas px -> world px
function sprite(c, name, x, y, o = {}) { const f = atlas[name], sx = (o.sx || 1) * SC, sy = (o.sy || 1) * SC;
  c.save(); c.translate(x, y); if (o.rot) c.rotate(o.rot); c.scale(o.flip ? -sx : sx, sy); c.globalAlpha = o.a == null ? 1 : o.a;
  c.drawImage(atlasImg, f.x, f.y, f.w, f.h, -f.w / 2, -f.h, f.w, f.h); c.restore(); }
function elfFrame(anim, t) { // choose atlas frame + procedural motion from REAL movement state
  switch (anim) {
    case 'run': return { n: (t * 10 | 0) % 2 ? 'walk' : 'run', bob: Math.abs(Math.sin(t * 10)) * 5, rot: .07, sy: 1 + Math.sin(t * 20) * .02 };
    case 'walk': return { n: (t * 6 | 0) % 2 ? 'rest' : 'walk', bob: Math.abs(Math.sin(t * 6)) * 3, rot: .02, sy: 1 };
    case 'jump': return { n: 'jump', bob: 0, rot: 0, sy: 1 };
    case 'die': return { n: 'die', bob: 0, rot: 0, sy: 1 };
    default: return { n: 'rest', bob: 0, rot: 0, sy: 1 + Math.sin(t * 2.6) * .018 };
  }
}
function drawMenuElf() { const c = $('#menuElf'), x = c.getContext('2d'); let t = 0; (function f() { if (!$('#menu').classList.contains('active')) return setTimeout(f, 300);
  t += .016; x.clearRect(0, 0, 260, 300); const ph = (t / 3 | 0) % 3, anim = ['run', 'idle', 'walk'][ph], fr = elfFrame(anim, t);
  x.save(); x.translate(130, 280 - fr.bob * 2); x.scale(1.9, 1.9); x.fillStyle = '#0003'; x.beginPath(); x.ellipse(0, 0, 38, 9, 0, 0, 7); x.fill(); x.restore();
  sprite(x, fr.n, 130, 280 - fr.bob * 2, { sx: 1.9, sy: 1.9 * fr.sy, flip: true }); requestAnimationFrame(f); })(); }

// ================= STATE / SCREENS =================
const session = { code: null, id: null, token: null }; let lobby = null, G = null; // G = active game
const sSave = () => localStorage.setItem('stp_sess', JSON.stringify(session));
function show(id) { ['menu', 'lobby', 'hud'].forEach(s => $('#' + s).classList.toggle('active', s === id)); if (id !== 'hud') $$('.overlay').forEach(o => o.classList.remove('active')); }
const ov = (id, on) => $('#' + id).classList.toggle('active', on);
$$('[data-close]').forEach(b => b.onclick = () => { sfx('click'); b.closest('.overlay').classList.remove('active'); });
document.addEventListener('pointerdown', e => { const b = e.target.closest('.btn,.abtn,.pbtn'); if (b && !b.disabled) { b.classList.add('pressed'); sfx('click'); } });
const clearPressed = () => $$('.pressed').forEach(b => b.classList.remove('pressed'));
addEventListener('pointerup', clearPressed); addEventListener('pointercancel', clearPressed);

function setBtnState(btn, state, label) {
  if (!btn) return;
  if (!btn.dataset.origText) btn.dataset.origText = btn.textContent;
  btn.classList.remove('is-loading', 'is-success');
  if (state === 'loading') { btn.disabled = true; btn.classList.add('is-loading'); if (label) btn.textContent = label; }
  else if (state === 'success') { btn.disabled = false; btn.classList.add('is-success'); if (label) btn.textContent = label; }
  else { btn.disabled = false; btn.textContent = label || btn.dataset.origText; }
}
const nameVal = () => { const n = $('#nameIn').value.trim(); localStorage.setItem('stp_name', n); return n; };
$('#nameIn').value = localStorage.getItem('stp_name') || '';
$('#btnCreate').onclick = () => { setBtnState($('#btnCreate'), 'loading', 'Creating…'); socket.emit('createRoom', { name: nameVal(), duration: 5 }); };
$('#btnJoin').onclick = () => { setBtnState($('#btnJoin'), 'loading', 'Joining…'); socket.emit('joinRoom', { code: $('#codeIn').value, name: nameVal() }); };
$('#codeIn').addEventListener('keydown', e => e.key === 'Enter' && $('#btnJoin').click());
$('#btnHow').onclick = () => ov('howto', true); $('#btnSet').onclick = () => ov('settings', true);
const tgl = () => { $('#tgSound').classList.toggle('off', !cfg.sound); $('#tgMusic').classList.toggle('off', !cfg.music); $('#tgSound').textContent = (cfg.sound ? '🔊' : '🔇') + ' Sound'; $('#tgMusic').textContent = (cfg.music ? '🎵' : '🔕') + ' Music'; };
$('#tgSound').onclick = () => { cfg.sound = !cfg.sound; Audio_.vol(); saveCfg(); tgl(); }; $('#tgMusic').onclick = () => { cfg.music = !cfg.music; Audio_.init(); Audio_.vol(); Audio_.music(cfg.music); saveCfg(); tgl(); }; tgl();
$('#volMusic').value = cfg.vm; $('#volSfx').value = cfg.vs; $('#shakeChk').checked = cfg.shake; $('#snowChk').checked = cfg.snow;
$('#volMusic').oninput = e => { cfg.vm = +e.target.value; Audio_.vol(); saveCfg(); }; $('#volSfx').oninput = e => { cfg.vs = +e.target.value; Audio_.vol(); saveCfg(); };
$('#shakeChk').onchange = e => { cfg.shake = e.target.checked; saveCfg(); }; $('#snowChk').onchange = e => { cfg.snow = e.target.checked; saveCfg(); };
$('#btnCopy').onclick = () => {
  const t = document.createElement('textarea'); t.value = session.code; document.body.appendChild(t); t.select();
  try { document.execCommand('copy'); } catch (e) { } t.remove();
  $('#btnCopy').textContent = '✔ Copied'; setTimeout(() => $('#btnCopy').textContent = '📋 Copy', 1200);
};
$('#btnLeave').onclick = () => socket.emit('leave'); $('#pLeave').onclick = () => { socket.emit('leave'); };
$('#btnReady').onclick = () => { const me = lobby.players.find(p => p.id === session.id); setBtnState($('#btnReady'), 'loading', 'Updating…'); socket.emit('ready', !me.ready); };
$('#btnStart').onclick = () => { setBtnState($('#btnStart'), 'loading', 'Starting…'); socket.emit('start'); };
$('#btnTeam').onclick = () => socket.emit('switchTeam');
$('#durSel').onchange = e => socket.emit('setDuration', +e.target.value);
$('#btnAgain').onclick = () => { setBtnState($('#btnAgain'), 'loading', 'Starting…'); socket.emit('rematch'); };
$('#btnToLobby').onclick = () => socket.emit('backToLobby');
$('#pResume').onclick = () => ov('pause', false); $('#pSet').onclick = () => ov('settings', true); $('#pCtl').onclick = () => ov('howto', true); $('#pauseBtn').onclick = () => ov('pause', true);

socket.on('connect', () => { const s = JSON.parse(localStorage.getItem('stp_sess') || 'null'); if (s && s.code) socket.emit('reconnectRoom', s); });
socket.on('reconnectFailed', () => { localStorage.removeItem('stp_sess'); G = null; show('menu'); });
socket.on('errorMsg', m => {
  setBtnState($('#btnCreate'), 'idle'); setBtnState($('#btnJoin'), 'idle'); setBtnState($('#btnStart'), 'idle'); setBtnState($('#btnReady'), 'idle'); setBtnState($('#btnAgain'), 'idle');
  $('#menuErr').textContent = m; $('#lobbyErr').textContent = m; setTimeout(() => { $('#menuErr').textContent = ''; $('#lobbyErr').textContent = ''; }, 3500);
});
socket.on('joined', j => {
  setBtnState($('#btnCreate'), 'idle'); setBtnState($('#btnJoin'), 'idle');
  Object.assign(session, j); sSave(); $('#roomCode').textContent = j.code; if (!G) show('lobby');
});
socket.on('left', () => { localStorage.removeItem('stp_sess'); G = null; lobby = null; setBtnState($('#btnCreate'), 'idle'); setBtnState($('#btnJoin'), 'idle'); show('menu'); });
socket.on('lobby', l => { lobby = l; renderLobby(); });
socket.on('toLobby', () => { G = null; setBtnState($('#btnAgain'), 'idle'); show('lobby'); });
function renderLobby() {
  $('#roomCode').textContent = lobby.code; $('#pCount').textContent = lobby.players.length; $('#durSel').value = lobby.duration;
  $('#plist').innerHTML = lobby.players.map(p => `<div class="prow ${p.team}"><div class="av" style="background-image:url(assets/elf/rest.png)"></div><div class="nm">${esc(p.name)}${p.id === session.id ? ' (you)' : ''}</div>${p.host ? '<span class="tag host">👑 Host</span>' : ''}<span class="tag ${p.ready || p.host ? 'ok' : ''}">${!p.online ? 'offline' : p.host ? 'host' : p.ready ? 'Ready' : 'Not ready'}</span><span class="tag">${p.team === 'red' ? '🔴 Red' : '🟢 Green'}</span></div>`).join('');
  const me = lobby.players.find(p => p.id === session.id), isHost = lobby.host === session.id;
  $('#btnStart').style.display = isHost ? '' : 'none'; $('#btnReady').style.display = isHost ? 'none' : ''; $('#durSel').disabled = !isHost;
  setBtnState($('#btnStart'), 'idle');
  if (me) { setBtnState($('#btnReady'), 'idle', me.ready ? '✖ Not ready' : '✔ Ready'); }
}
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ================= GAME START =================
const cv = $('#game'), cx = cv.getContext('2d'), miniCx = $('#mini').getContext('2d'); let W = 0, H = 0, dpr = 1, zoom = 1, vignetteGrad = null;
function resize() { dpr = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; for (const c of [cv, $('#snow')]) { c.width = W * dpr; c.height = H * dpr; } zoom = clamp(W / 1150, .6, 1.25);
  vignetteGrad = cx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .45, W / 2, H / 2, Math.max(W, H) * .8); vignetteGrad.addColorStop(0, 'rgba(10,20,60,0)'); vignetteGrad.addColorStop(1, 'rgba(10,20,60,.35)'); }
addEventListener('resize', resize); resize();
socket.on('gameStart', async info => {
  await ready; $('#resTitle'); ov('results', false); show('hud');
  G = { info, snaps: [], ents: new Map(), me: null, parts: [], pops: [], shake: 0, santa: { x: 1200, y: 300, hx: 1, st: 'patrol' }, last: null, lastDeaths: 0, t0: performance.now(), over: false, names: new Map(info.teams.map(t => [t.id, t])), cam: { x: 1200, y: 800 }, aim: { x: 1, y: 0 }, emoteI: 0,
    pred: { init: false, x: 0, y: 0, vx: 0, vy: 0, face: 1, errX: 0, errY: 0, seq: 0, pending: [], dashT: 0, dx: 1, dy: 0 } };
  banner('GO!', 1200); $('#chatLog').innerHTML = ''; buildEmotes();
});
function banner(t, ms = 1500, col) { const b = $('#banner'); b.textContent = t; b.style.color = col || '#fff'; b.classList.add('show'); setTimeout(() => b.classList.remove('show'), ms); }
function toast(t, ms = 1200) { const e = $('#toast'); e.textContent = t; e.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('show'), ms); }
function buildEmotes() { $('#emoteWheel').innerHTML = EMOTES.map((e, i) => `<button data-e="${i}">${e}</button>`).join(''); $$('#emoteWheel button').forEach(b => b.onclick = () => { sendEmote(+b.dataset.e); $('#emoteWheel').classList.remove('open'); }); }
const sendEmote = e => { socket.emit('act', { t: 'emote', e }); sfx('emote'); };

socket.on('snap', s => { if (!G) return; s.rt = performance.now(); G.snaps.push(s); if (G.snaps.length > 12) G.snaps.shift(); G.last = s; reconcilePred(s); hudUpdate(s); });
socket.on('chat', m => { const d = document.createElement('div'); d.innerHTML = `<span style="color:${TEAMC[m.team]}">${esc(m.name)}:</span> ${esc(m.text)}`; const l = $('#chatLog'); l.appendChild(d); while (l.children.length > 6) l.firstChild.remove(); setTimeout(() => d.remove(), 12000); });
socket.on('fx', f => { if (!G) return; const me = G.me; const near = me ? Math.hypot(f.x - me.x, f.y - me.y) < 700 : true;
  switch (f.t) {
    case 'throw': if (near) sfx('throw'); break;
    case 'splat': burst(f.x, f.y, 8, '#fff', 120); if (near) sfx('hit'); break;
    case 'hit': burst(f.x, f.y - 30, 14, '#cfe8ff', 220); if (f.id === session.id) { G.shake = 10; toast('Ouch!', 600); } break;
    case 'block': burst(f.x, f.y - 30, 12, '#58b6ff', 200); sfx('block'); break;
    case 'pickup': burst(f.x, f.y - 10, 10, '#ffd75a', 160); pop(f.x, f.y - 40, f.v > 1 ? '+' + f.v + '🎁' : '🎁'); if (near) sfx('pickup'); break;
    case 'steal': burst(f.x, f.y - 20, 14, TEAMC[f.team], 200); if (near) sfx('steal'); break;
    case 'deliver': burst(f.x, f.y - 30, 30, '#ffe066', 320); pop(f.x, f.y - 60, '+' + f.pts, TEAMC[f.team], 30); if (near) sfx('deliver'); break;
    case 'pup': burst(f.x, f.y, 16, '#9be7ff', 220); if (f.id === session.id) { sfx('pup'); toast(PUPN[f.k], 1000); } break;
    case 'power': burst(f.x, f.y - 30, 20, '#9be7ff', 240); sfx('pup'); break;
    case 'tunnel': burst(f.x, f.y, 14, '#bda3ff', 200); burst(f.x2, f.y2, 14, '#bda3ff', 200); if (near) sfx('tunnel'); break;
    case 'santa': if (f.s === 'detect') sfx('detect'); if (f.s === 'chase') { sfx('chase'); toast('🎅 Santa is chasing!', 1200); } break;
    case 'caught': burst(f.x, f.y - 30, 24, '#ff5b5b', 260); if (f.id === session.id) { sfx('caught'); G.shake = 18; banner('CAUGHT BY SANTA!', 1600, '#ff6b6b'); } break;
  } });
const PUPN = { speed: '⚡ Speed Boost ready!', power: '❄ Snowball Power ready!', shield: '🛡 Shield ready!', invis: '👻 Invisible for 8s!', golden: '🌟 Golden Gift!', jump: '🦘 Super Jump 12s!' };
socket.on('results', r => { if (!G) return; G.over = true; const mine = lobby?.players.find(p => p.id === session.id)?.team; const won = r.winner === mine;
  setTimeout(() => { sfx(r.winner === 'draw' ? 'pickup' : won ? 'win' : 'lose'); $('#resTitle').textContent = r.winner === 'draw' ? "It's a draw!" : (won ? '🏆 Victory! ' : '😢 Defeat — ') + (r.winner === 'red' ? 'Red' : 'Green') + ' Team wins';
    $('#resScore').innerHTML = `<span style="color:${TEAMC.red}">🎁 ${r.score.red}</span><span>–</span><span style="color:${TEAMC.green}">${r.score.green} 🎁</span>`;
    $('#resTable').innerHTML = '<tr><th>#</th><th>Player</th><th>Score</th><th>Stolen</th><th>Snowballs</th><th>Caught</th></tr>' + r.ranks.map((p, i) => `<tr><td>${i + 1}</td><td style="color:${TEAMC[p.team]}">${esc(p.name)}</td><td>${p.score}</td><td>${p.stolen}</td><td>${p.hits}</td><td>${p.caught}</td></tr>`).join('');
    const host = lobby?.host === session.id; $('#btnAgain').style.display = host ? '' : 'none'; $('#btnToLobby').style.display = host ? '' : 'none'; $('#resNote').textContent = host ? '' : 'Waiting for the host to choose…'; ov('results', true); }, 700); });

// ================= INPUT =================
const keys = new Set(), mouse = { x: 0, y: 0, down: false }, joy = { x: 0, y: 0 }; let lastThrow = 0, sentIn = '', sentAt = 0, chatOpen = false;
addEventListener('keydown', e => {
  if (e.target.id === 'chatIn') { if (e.key === 'Enter') { const v = e.target.value.trim(); if (v) socket.emit('chat', v); e.target.value = ''; e.target.blur(); chatOpen = false; } else if (e.key === 'Escape') { e.target.blur(); chatOpen = false; } return; }
  if (!G || !$('#hud').classList.contains('active')) return;
  const k = e.key.toLowerCase(); if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  if (e.repeat) return; keys.add(k);
  if (k === ' ') act({ t: 'jump' }), sfx('jump'); else if (k === 'shift') doDash(); else if (k === 'e') act({ t: 'interact' }); else if (k === 'q') { sendEmote(G.emoteI++ % 6); }
  else if (k === 'enter') { chatOpen = true; $('#chatIn').focus(); keys.clear(); } else if (k === 'escape') ov('pause', !$('#pause').classList.contains('active'));
  else if (k === '1') act({ t: 'power', k: 'speed' }); else if (k === '2') act({ t: 'power', k: 'power' }); else if (k === '3') act({ t: 'power', k: 'shield' }); else if (k === 'm') $('#miniWrap').classList.toggle('big');
});
addEventListener('keyup', e => keys.delete(e.key.toLowerCase())); addEventListener('blur', () => keys.clear());
const act = a => socket.emit('act', a); const doDash = () => { act({ t: 'dash' }); sfx('dash'); if (G?.pred && G.me?.d && G.me.d.dcd <= 0 && G.me.d.st <= 0) { const { mx, my } = getMoveInput(), l = Math.hypot(mx, my); G.pred.dashT = 0.18; G.pred.dx = l > 0.1 ? mx / l : G.aim.x; G.pred.dy = l > 0.1 ? my / l : G.aim.y; } };
cv.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' || mouse.down) { mouse.x = e.clientX; mouse.y = e.clientY; } });
cv.addEventListener('pointerdown', e => {
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  e.preventDefault();
  mouse.x = e.clientX; mouse.y = e.clientY;
  if (e.pointerType === 'touch') { throwBall(true); }
  else { mouse.down = true; throwBall(); }
});
addEventListener('pointerup', () => mouse.down = false);
addEventListener('pointercancel', () => mouse.down = false);
function aimVec() { const me = G?.me; if (!me) return { x: 1, y: 0 }; if (touch && !mouse.down && !G.tapAim) return G.aim;
  const sx = (me.x - G.cam.x) * zoom + W / 2, sy = (me.y - 40 - G.cam.y) * zoom + H / 2, dx = mouse.x - sx, dy = mouse.y - sy, l = Math.hypot(dx, dy);
  return l > 4 ? { x: dx / l, y: dy / l } : G.aim; }
function throwBall(fromTap) { if (!G || !G.me || performance.now() - lastThrow < 120) return; lastThrow = performance.now(); let a;
  if (fromTap) { const me = G.me, wx = (mouse.x - W / 2) / zoom + G.cam.x, wy = (mouse.y - H / 2) / zoom + G.cam.y, dx = wx - me.x, dy = wy - (me.y - 40), l = Math.hypot(dx, dy) || 1; a = { x: dx / l, y: dy / l }; G.aim = a; }
  else a = touch ? autoAim() : aimVec(); G.aim = a; act({ t: 'throw', ax: a.x, ay: a.y }); }
function autoAim() { const me = G.me, s = G.last; let best = null, bd = 520; if (!s) return G.aim;
  for (const p of s.p) { if (p.id === me.id || G.names.get(p.id)?.team === G.names.get(me.id)?.team || p.cg > 0) continue; const d = Math.hypot(p.x - me.x, p.y - me.y); if (d < bd) { bd = d; best = p; } }
  if (best) { const l = bd || 1; return { x: (best.x - me.x) / l, y: (best.y - me.y) / l }; } return G.aim; }
// buttons (Pointer Events: no duplicate touchstart + mousedown)
const hold = (el, fn) => {
  el.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault(); e.stopPropagation();
    el.classList.add('pressed');
    fn();
  });
};
hold($('#bJump'), () => { act({ t: 'jump' }); sfx('jump'); }); hold($('#bInt'), () => act({ t: 'interact' })); hold($('#bDash'), doDash); hold($('#bThrow'), () => throwBall());
$('#bEmote').onclick = () => $('#emoteWheel').classList.toggle('open');
$$('.pbtn').forEach(b => hold(b, () => act({ t: 'power', k: b.dataset.k })));
$('#miniBtn').onclick = () => $('#miniWrap').classList.toggle('big');
// joystick (Pointer Events with pointer capture)
{ const j = $('#joy'), k = $('#knob'); let pid = null;
  const mv = e => { const r = j.getBoundingClientRect(), cx0 = r.left + r.width / 2, cy0 = r.top + r.height / 2; let dx = e.clientX - cx0, dy = e.clientY - cy0; const l = Math.hypot(dx, dy), m = r.width / 2; if (l > m) { dx *= m / l; dy *= m / l; }
    k.style.transform = `translate(${dx}px,${dy}px)`; joy.x = dx / m; joy.y = dy / m; if (Math.hypot(dx, dy) > 10) { const n = Math.hypot(dx, dy); G && (G.aim = { x: dx / n, y: dy / n }); } };
  j.addEventListener('pointerdown', e => { if (pid !== null) return; pid = e.pointerId; j.setPointerCapture(pid); mv(e); e.preventDefault(); });
  j.addEventListener('pointermove', e => { if (e.pointerId === pid) { mv(e); e.preventDefault(); } });
  const end = e => { if (e.pointerId === pid) { pid = null; joy.x = joy.y = 0; k.style.transform = ''; } };
  j.addEventListener('pointerup', end); j.addEventListener('pointercancel', end); }
function getMoveInput() {
  if (!G || chatOpen) return { mx: 0, my: 0 };
  let mx = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
  let my = (keys.has('s') || keys.has('arrowdown') ? 1 : 0) - (keys.has('w') || keys.has('arrowup') ? 1 : 0);
  if (!mx && !my) { mx = joy.x; my = joy.y; }
  const l = Math.hypot(mx, my);
  if (l > 1) { mx /= l; my /= l; }
  return { mx, my };
}
function sendInput(now) {
  if (!G || chatOpen) return;
  const { mx, my } = getMoveInput();
  const a = aimVec();
  const mvAim = touch && (mx || my) ? { x: mx, y: my } : a;
  const s = `${mx.toFixed(2)},${my.toFixed(2)},${mvAim.x.toFixed(2)},${mvAim.y.toFixed(2)}`;
  if (s !== sentIn || ((mx || my) && now - sentAt > 120) || now - sentAt > 1000) {
    sentIn = s; sentAt = now;
    G.pred.seq++;
    socket.emit('input', { mx, my, ax: mvAim.x, ay: mvAim.y, seq: G.pred.seq });
  }
  if (mouse.down && !touch) throwBall();
}

// ================= WORLD DRAWING =================
const hash = n => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
function rr(c, x, y, w, h, r) { c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, r) : c.rect(x, y, w, h); }
function buildGround() {
  ground = document.createElement('canvas'); ground.width = MAP.W; ground.height = MAP.H; const c = ground.getContext('2d');
  let g = c.createLinearGradient(0, 0, MAP.W, MAP.H); g.addColorStop(0, '#f2f6ff'); g.addColorStop(.5, '#e4edff'); g.addColorStop(1, '#d9e4fb'); c.fillStyle = g; c.fillRect(0, 0, MAP.W, MAP.H);
  for (let i = 0; i < 2600; i++) { const x = hash(i) * MAP.W, y = hash(i + 9999) * MAP.H, r = 2 + hash(i + 5) * 9; c.fillStyle = hash(i + 3) > .5 ? 'rgba(255,255,255,.7)' : 'rgba(170,195,240,.3)'; c.beginPath(); c.ellipse(x, y, r * 1.6, r, 0, 0, 7); c.fill(); }
  // paths
  c.strokeStyle = 'rgba(205,190,170,.16)'; c.lineWidth = 90; c.lineCap = 'round'; c.filter = 'blur(14px)'; c.beginPath(); c.moveTo(250, 800); c.lineTo(2150, 800); c.moveTo(1200, 200); c.lineTo(1200, 1000); c.stroke(); c.filter = 'none';
  // plaza
  c.fillStyle = '#9b6a3e'; c.beginPath(); c.ellipse(1200, 810, 190, 120, 0, 0, 7); c.fill(); c.strokeStyle = '#6d4524'; c.lineWidth = 8; c.stroke(); c.fillStyle = '#b3814f'; c.beginPath(); c.ellipse(1200, 810, 160, 98, 0, 0, 7); c.fill();
  // bases
  for (const [t, b] of Object.entries(MAP.bases)) { c.fillStyle = t === 'red' ? 'rgba(226,59,59,.28)' : 'rgba(47,184,79,.28)'; c.beginPath(); c.ellipse(b.x, b.y, b.r + 30, b.r, 0, 0, 7); c.fill(); c.lineWidth = 8; c.strokeStyle = b.color; c.setLineDash([22, 14]); c.stroke(); c.setLineDash([]); }
  // snowman garden + gift storage rugs
  c.fillStyle = 'rgba(200,225,255,.7)'; c.beginPath(); c.ellipse(1200, 310, 150, 70, 0, 0, 7); c.fill(); c.fillStyle = 'rgba(210,180,120,.5)'; rr(c, 1030, 150, 340, 120, 20); c.fill();
  // lake
  const lg = c.createLinearGradient(900, 1100, 1500, 1500); lg.addColorStop(0, '#8fe0ff'); lg.addColorStop(1, '#3a9fd8'); c.fillStyle = lg; rr(c, 892, 1092, 616, 416, 40); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 12; c.stroke();
  c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = 3; for (let i = 0; i < 40; i++) { const x = 920 + hash(i) * 560, y = 1120 + hash(i + 70) * 360; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 30 + hash(i + 2) * 40, y + 6); c.stroke(); }
  for (const b of MAP.bridges) { c.fillStyle = '#7a4c27'; c.fillRect(b.x - 6, b.y - 14, b.w + 12, b.h + 28); for (let y = b.y - 10; y < b.y + b.h + 10; y += 16) { c.fillStyle = y % 32 ? '#b07b46' : '#c48d52'; c.fillRect(b.x, y, b.w, 13); } c.fillStyle = '#5b381c'; c.fillRect(b.x - 8, b.y - 14, 8, b.h + 28); c.fillRect(b.x + b.w, b.y - 14, 8, b.h + 28); }
  // tunnel hatches
  for (const t of MAP.tunnels) for (const p of [t.a, t.b]) { c.fillStyle = '#2a1c3f'; c.beginPath(); c.ellipse(p.x, p.y, 38, 24, 0, 0, 7); c.fill(); c.strokeStyle = '#8f6bd8'; c.lineWidth = 6; c.stroke(); c.fillStyle = '#1a1030'; c.beginPath(); c.ellipse(p.x, p.y, 26, 15, 0, 0, 7); c.fill(); }
  // footprints
  c.fillStyle = 'rgba(150,170,205,.35)'; for (let i = 0; i < 160; i++) { const x = hash(i + 400) * MAP.W, y = hash(i + 800) * MAP.H; c.beginPath(); c.ellipse(x, y, 5, 3, hash(i), 0, 7); c.fill(); }
  // minimap base
  miniBase = document.createElement('canvas'); miniBase.width = 220; miniBase.height = 150; const m = miniBase.getContext('2d'); m.drawImage(ground, 0, 0, 220, 150); m.fillStyle = 'rgba(40,60,90,.8)'; const sx = 220 / MAP.W, sy = 150 / MAP.H;
  MAP.solids.filter(r => !r.water && !r.low).forEach(r => m.fillRect(r.x * sx, r.y * sy, Math.max(2, r.w * sx), Math.max(2, r.h * sy)));
}
function drawHouse(c, r) { const { x, y, w, h } = r, bt = y + h - 64;
  c.fillStyle = '#0003'; c.beginPath(); c.ellipse(x + w / 2, y + h, w * .6, 14, 0, 0, 7); c.fill();
  if (r.kind === 'wall') { c.fillStyle = '#7a4c27'; for (let py = y; py < y + h; py += 26) { c.fillStyle = (py / 26 | 0) % 2 ? '#9b6a3e' : '#8a5a33'; c.fillRect(x, py, w, 24); c.fillStyle = '#fff'; c.fillRect(x - 2, py, w + 4, 5); } return; }
  c.fillStyle = '#9a6538'; c.fillRect(x, bt, w, 64); c.fillStyle = '#7a4c27'; for (let i = 0; i < 4; i++) c.fillRect(x, bt + 8 + i * 16, w, 2);
  for (let wx = x + 22; wx < x + w - 30; wx += 54) { c.fillStyle = '#ffd36a'; c.shadowColor = '#ffb400'; c.shadowBlur = 14; rr(c, wx, bt + 12, 26, 26, 4); c.fill(); c.shadowBlur = 0; c.strokeStyle = '#5b381c'; c.lineWidth = 3; c.stroke(); }
  c.fillStyle = '#5b381c'; rr(c, x + w / 2 - 14, bt + 22, 28, 42, 4); c.fill();
  if (r.kind === 'shop') for (let i = 0; i < w; i += 30) { c.fillStyle = (i / 30 | 0) % 2 ? '#fff' : '#d63c3c'; c.beginPath(); c.moveTo(x + i, bt + 50); c.lineTo(x + i + 30, bt + 50); c.lineTo(x + i + 30, bt + 76); c.arc(x + i + 15, bt + 76, 15, 0, Math.PI); c.closePath(); c.fill(); }
  c.fillStyle = r.roof || '#b5543a'; c.beginPath(); c.moveTo(x + 18, y - 58); c.lineTo(x + w - 18, y - 58); c.lineTo(x + w + 14, bt + 8); c.lineTo(x - 14, bt + 8); c.closePath(); c.fill();
  c.fillStyle = '#fff'; c.beginPath(); c.moveTo(x + 18, y - 58); c.lineTo(x + w - 18, y - 58); c.lineTo(x + w + 2, y - 20); for (let i = w; i >= 0; i -= 24) c.quadraticCurveTo(x + i - 6, y - 4 + (i / 24 % 2 ? 6 : -4), x + i - 12, y - 20); c.closePath(); c.fill();
  c.fillStyle = '#6b3d1e'; c.fillRect(x + w - 50, y - 90, 22, 36); c.fillStyle = '#fff'; c.fillRect(x + w - 53, y - 96, 28, 10); }
function drawTree(c, cx, cy, big, t) { const s = big ? 2.3 : .85 + hash(cx) * .4; c.fillStyle = '#0003'; c.beginPath(); c.ellipse(cx, cy + 4, 34 * s, 10 * s, 0, 0, 7); c.fill(); c.fillStyle = '#6b4423'; c.fillRect(cx - 7 * s, cy - 24 * s, 14 * s, 28 * s);
  for (let i = 0; i < 3; i++) { const by = cy - 20 * s - i * 34 * s, hw = (46 - i * 10) * s; c.fillStyle = i % 2 ? '#1f7a3a' : '#2b8f46'; c.beginPath(); c.moveTo(cx, by - 52 * s); c.lineTo(cx + hw, by + 8 * s); c.lineTo(cx - hw, by + 8 * s); c.closePath(); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(cx, by - 52 * s); c.lineTo(cx + hw * .5, by - 20 * s); c.quadraticCurveTo(cx, by - 12 * s, cx - hw * .5, by - 20 * s); c.closePath(); c.fill(); }
  const n = big ? 26 : 7; for (let i = 0; i < n; i++) { const a = hash(cx + i) * 6.28, rr_ = hash(cx + i * 3) * 40 * s, ly = cy - 40 * s - hash(cx + i * 7) * 90 * s; const on = Math.sin(t * 3 + i) > -.3; c.fillStyle = on ? ['#ff5b5b', '#ffd75a', '#6bd0ff', '#8dff8d'][i % 4] : '#7a6'; c.shadowColor = c.fillStyle; c.shadowBlur = on ? 8 : 0; c.beginPath(); c.arc(cx + Math.cos(a) * rr_ * (1 - (cy - ly) / (160 * s)), ly, 2.6 * (big ? 1.4 : 1), 0, 7); c.fill(); } c.shadowBlur = 0;
  if (big) { c.fillStyle = '#ffd75a'; c.shadowColor = '#ffd75a'; c.shadowBlur = 20; c.beginPath(); for (let i = 0; i < 10; i++) { const r_ = i % 2 ? 9 : 20; c.lineTo(cx + Math.sin(i * .628) * r_, cy - 300 - Math.cos(i * .628) * r_); } c.fill(); c.shadowBlur = 0; } }
function drawCrate(c, r) { c.fillStyle = '#0003'; c.beginPath(); c.ellipse(r.x + r.w / 2, r.y + r.h, r.w * .6, 9, 0, 0, 7); c.fill(); c.fillStyle = '#a77041'; c.fillRect(r.x, r.y - 30, r.w, r.h + 30); c.strokeStyle = '#6b4423'; c.lineWidth = 4; c.strokeRect(r.x + 2, r.y - 28, r.w - 4, r.h + 26); c.beginPath(); c.moveTo(r.x, r.y - 30); c.lineTo(r.x + r.w, r.y + r.h); c.stroke(); c.fillStyle = '#fff'; rr(c, r.x - 3, r.y - 38, r.w + 6, 14, 6); c.fill(); }
function drawSnowman(c, r) { const x = r.cx, y = r.cy + 10; c.fillStyle = '#0003'; c.beginPath(); c.ellipse(x, y, 30, 9, 0, 0, 7); c.fill(); for (const [dy, rad] of [[-18, 26], [-58, 20], [-88, 15]]) { c.fillStyle = '#fff'; c.strokeStyle = '#c3d3ee'; c.lineWidth = 2; c.beginPath(); c.arc(x, y + dy, rad, 0, 7); c.fill(); c.stroke(); }
  c.fillStyle = '#222'; c.fillRect(x - 14, y - 118, 28, 18); c.fillRect(x - 20, y - 102, 40, 5); c.fillStyle = '#e03a3a'; c.fillRect(x - 17, y - 76, 34, 7); c.fillStyle = '#ff8a2a'; c.beginPath(); c.moveTo(x, y - 90); c.lineTo(x + 18, y - 87); c.lineTo(x, y - 84); c.fill(); c.fillStyle = '#111'; c.fillRect(x - 7, y - 94, 3, 3); c.fillRect(x + 4, y - 94, 3, 3); }
function drawFence(c, r) { const hz = r.w > r.h; c.fillStyle = '#b07b46'; if (hz) { c.fillRect(r.x, r.y - 6, r.w, 5); c.fillRect(r.x, r.y + 5, r.w, 5); for (let x = r.x; x <= r.x + r.w; x += 30) { c.fillRect(x, r.y - 20, 8, 34); c.fillStyle = '#fff'; c.fillRect(x - 1, r.y - 24, 10, 6); c.fillStyle = '#b07b46'; } } else { for (let y = r.y; y <= r.y + r.h; y += 30) { c.fillRect(r.x - 2, y - 20, 8, 28); c.fillStyle = '#fff'; c.fillRect(r.x - 3, y - 24, 10, 6); c.fillStyle = '#b07b46'; } c.fillRect(r.x, r.y - 12, 5, r.h + 6); } }
function drawBush(c, r) { for (let i = 0; i < 6; i++) { const x = r.x + (i + .5) * r.w / 6, y = r.y + r.h * .6 - (i % 2) * 10; c.fillStyle = i % 2 ? '#2f8f4b' : '#3aa65a'; c.beginPath(); c.arc(x, y - 14, 26, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.85)'; c.beginPath(); c.arc(x, y - 36, 12, Math.PI, 0); c.fill(); } for (let i = 0; i < 4; i++) { c.fillStyle = '#e83b3b'; c.beginPath(); c.arc(r.x + 14 + i * r.w / 4.4, r.y + 20 + (i % 2) * 12, 3, 0, 7); c.fill(); } }
function drawGift(c, x, y, kind, t, scale = 1) { const col = kind === 'g' ? ['#ffd13a', '#ff9a1a'] : kind === 'r' ? ['#b45cff', '#6a1fd0'] : ((x * 7 | 0) % 2 ? ['#ff5555', '#c22'] : ['#4aa3ff', '#1f6fd0']); const bob = Math.sin(t * 3 + x) * 3, s = 24 * scale;
  c.save(); c.translate(x, y); c.fillStyle = '#0003'; c.beginPath(); c.ellipse(0, 2, s * .8, 7, 0, 0, 7); c.fill(); c.translate(0, bob - 6);
  if (kind !== 'n') { c.shadowColor = col[0]; c.shadowBlur = 22; } c.fillStyle = col[0]; rr(c, -s / 2, -s, s, s, 4); c.fill(); c.shadowBlur = 0; c.fillStyle = col[1]; c.fillRect(-s / 2, -s * .5, s, s * .15); c.fillStyle = kind === 'g' ? '#fff' : '#ffe066'; c.fillRect(-3, -s, 6, s); c.fillRect(-s / 2, -s * .52, s, 5);
  c.beginPath(); c.ellipse(-6, -s - 3, 7, 5, -.5, 0, 7); c.ellipse(6, -s - 3, 7, 5, .5, 0, 7); c.fill(); if (kind !== 'n') { c.fillStyle = '#fff'; for (let i = 0; i < 3; i++) { const a = t * 2 + i * 2.1; c.globalAlpha = .5 + Math.sin(t * 5 + i) * .4; c.beginPath(); c.arc(Math.cos(a) * s, -s / 2 + Math.sin(a) * s * .7, 2.2, 0, 7); c.fill(); } } c.restore(); }
const PUPI = { speed: ['⚡', '#ffd23a'], power: ['❄', '#7ad7ff'], shield: ['🛡', '#58a6ff'], invis: ['👻', '#cdb5ff'], golden: ['🌟', '#ffe066'], jump: ['🦘', '#8dff8d'] };
function drawPup(c, u, t) { const [ic, col] = PUPI[u.k], bob = Math.sin(t * 3 + u.x) * 5; c.save(); c.translate(u.x, u.y - 22 + bob); c.fillStyle = '#0003'; c.beginPath(); c.ellipse(0, 24 - bob, 14, 5, 0, 0, 7); c.fill(); c.shadowColor = col; c.shadowBlur = 24; c.fillStyle = col + 'cc'; c.beginPath(); c.arc(0, 0, 19, 0, 7); c.fill(); c.shadowBlur = 0; c.strokeStyle = '#fff'; c.lineWidth = 3; c.stroke(); c.font = '22px serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(ic, 0, 2); c.restore(); }
function drawSanta(c, s, t, moving) { const bob = moving ? Math.abs(Math.sin(t * 8)) * 4 : 0, f = s.f > 0 ? 1 : -1; c.save(); c.translate(s.x, s.y); c.fillStyle = '#0003'; c.beginPath(); c.ellipse(0, 4, 30, 9, 0, 0, 7); c.fill(); c.translate(0, -bob);
  c.fillStyle = '#7a4c27'; c.beginPath(); c.ellipse(-f * 28, -34, 20, 24, .3 * f, 0, 7); c.fill(); c.fillStyle = '#222'; c.fillRect(-14, -8, 12, 12); c.fillRect(2, -8, 12, 12);
  c.fillStyle = '#d82a2a'; rr(c, -26, -64, 52, 62, 22); c.fill(); c.fillStyle = '#fff'; c.fillRect(-26, -12, 52, 8); c.fillStyle = '#222'; c.fillRect(-26, -34, 52, 8); c.fillStyle = '#ffd75a'; c.fillRect(-6, -35, 12, 10);
  c.fillStyle = '#f2c9a0'; c.beginPath(); c.arc(0, -74, 17, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(0, -64, 16, 0, Math.PI); c.fill(); c.fillStyle = '#111'; c.fillRect(f * 4 - 6, -79, 3, 3); c.fillRect(f * 4 + 3, -79, 3, 3);
  c.fillStyle = '#d82a2a'; c.beginPath(); c.moveTo(-18, -82); c.quadraticCurveTo(0, -112, 22 * f, -88); c.lineTo(18, -80); c.closePath(); c.fill(); c.fillStyle = '#fff'; c.fillRect(-19, -86, 38, 9); c.beginPath(); c.arc(22 * f, -90, 7, 0, 7); c.fill(); c.restore(); }
function drawStash(c, b, n, t) { for (let i = 0; i < n; i++) drawGift(c, b.x - 40 + (i % 3) * 40 + (i > 2 ? 20 : 0), b.y - 20 + Math.floor(i / 3) * 34, i % 2 ? 'n' : 'n', t + i, .9); }

// ================= PARTICLES =================
function burst(x, y, n, col, sp) { if (!G) return; for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = Math.random() * sp; G.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, l: .5 + Math.random() * .4, m: .9, c: col, r: 2 + Math.random() * 3 }); } }
function pop(x, y, t, col = '#fff', size = 22) { G && G.pops.push({ x, y, t, col, l: 1.1, size }); }
const flakes = Array.from({ length: 110 }, () => ({ x: Math.random(), y: Math.random(), s: .5 + Math.random() * 1.8, d: Math.random() * 6 }));

// ================= CLIENT PREDICTION & SNAPSHOT SAMPLING =================
const PR = 18;
function circleRect(p, r, rad) {
  const cx_ = clamp(p.x, r.x, r.x + r.w), cy_ = clamp(p.y, r.y, r.y + r.h);
  const dx = p.x - cx_, dy = p.y - cy_, d2 = dx * dx + dy * dy;
  if (d2 >= rad * rad) return false;
  if (d2 > 0.0001) { const d = Math.sqrt(d2), push = rad - d; p.x += dx / d * push; p.y += dy / d * push; }
  else {
    const l = p.x - r.x, rt = r.x + r.w - p.x, t = p.y - r.y, b = r.y + r.h - p.y, m = Math.min(l, rt, t, b);
    if (m === l) p.x = r.x - rad; else if (m === rt) p.x = r.x + r.w + rad; else if (m === t) p.y = r.y - rad; else p.y = r.y + r.h + rad;
  }
  return true;
}
function moveCollide(p, rad, z) {
  if (!MAP) return;
  for (let i = 0; i < 3; i++) for (const r of MAP.solids) { if (r.low && z > 0.3) continue; circleRect(p, r, rad); }
  p.x = clamp(p.x, rad, MAP.W - rad); p.y = clamp(p.y, rad, MAP.H - rad);
}
function stepPred(p, mx, my, dt, sp) {
  if (sp && (sp.cg > 0 || sp.st > 0)) { p.vx = 0; p.vy = 0; return; }
  const speedMult = sp && sp.sp > 0 ? 1.45 : 1;
  const carryMult = sp ? (1 - 0.12 * sp.c) : 1;
  const speed = 230 * speedMult * carryMult;
  let vx = mx * speed, vy = my * speed;
  if (p.dashT > 0) { p.dashT = Math.max(0, p.dashT - dt); vx = p.dx * 640; vy = p.dy * 640; }
  p.vx = vx; p.vy = vy;
  p.x += vx * dt; p.y += vy * dt;
  moveCollide(p, PR, sp ? sp.z : 0);
  if (Math.abs(mx) > 0.2) p.face = mx > 0 ? 1 : -1;
}
function reconcilePred(s) {
  const sp = s.p.find(p => p.id === session.id);
  if (!sp || !G.pred) return;
  const pr = G.pred;
  if (!pr.init) { pr.x = sp.x; pr.y = sp.y; pr.face = sp.f; pr.init = true; return; }
  const ackSeq = sp.seq || 0;
  pr.pending = pr.pending.filter(inp => inp.seq > ackSeq);
  const sim = { x: sp.x, y: sp.y, vx: sp.vx, vy: sp.vy, face: sp.f, dashT: sp.dd ? 0.1 : 0, dx: pr.dx, dy: pr.dy };
  for (const inp of pr.pending) stepPred(sim, inp.mx, inp.my, inp.dt, sp);
  const prevVisX = pr.x + pr.errX, prevVisY = pr.y + pr.errY;
  pr.x = sim.x; pr.y = sim.y;
  const errDist = Math.hypot(prevVisX - sim.x, prevVisY - sim.y);
  if (errDist > 120) { pr.errX = 0; pr.errY = 0; }
  else { pr.errX = prevVisX - sim.x; pr.errY = prevVisY - sim.y; }
}

const INTERP_MS = 75;
function sample(id, now) { const sn = G.snaps; if (!sn.length) return null; const rt = now - INTERP_MS; let a = null, b = null, art = 0, brt = 0;
  for (let i = sn.length - 1; i >= 0; i--) { const p = sn[i].p.find(q => q.id === id); if (!p) continue; if (sn[i].rt <= rt) { a = p; art = sn[i].rt; const np = sn[i + 1]?.p.find(q => q.id === id); if (np) { b = np; brt = sn[i + 1].rt; } break; } b = p; brt = sn[i].rt; }
  if (!a) return b ? { ...b } : null; if (!b) { const dt = Math.min(.1, (rt - art) / 1000); return { ...a, x: a.x + a.vx * dt, y: a.y + a.vy * dt }; }
  const k = clamp((rt - art) / Math.max(1, brt - art), 0, 1); return { ...b, x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k) }; }
function sampleSanta(now) { const sn = G.snaps, rt = now - INTERP_MS; let a = null, b = null; for (let i = sn.length - 1; i >= 0; i--) { if (sn[i].rt <= rt) { a = sn[i]; b = sn[i + 1]; break; } b = sn[i]; } if (!a) return sn.length ? { ...sn[0].santa } : null; if (!b) return { ...a.santa };
  const k = clamp((rt - a.rt) / Math.max(1, b.rt - a.rt), 0, 1); return { ...b.santa, x: lerp(a.santa.x, b.santa.x, k), y: lerp(a.santa.y, b.santa.y, k) }; }

// ================= HUD =================
let lastTime = -1, lastStatusHtml = '';
function hudUpdate(s) {
  $('#sRed').textContent = s.score.red; $('#sGreen').textContent = s.score.green; const m = Math.floor(s.time / 60), sec = s.time % 60; $('#timer').textContent = `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`; $('#timer').classList.toggle('low', s.time <= 30);
  if (s.time !== lastTime && s.time <= 10 && s.time > 0) sfx('tick'); lastTime = s.time;
  const me = s.p.find(p => p.id === session.id); if (!me) return; const team = G.names.get(session.id)?.team;
  $('#carry').textContent = me.c; $('#deliv').textContent = `Team: ${s.score[team]} · Stash left: ${s.stash[team === 'red' ? 'green' : 'red']}`;
  $$('.pbtn').forEach(b => { const k = b.dataset.k, n = me.inv[k]; b.querySelector('em').textContent = n; b.classList.toggle('empty', !n); b.classList.toggle('active', (k === 'speed' && me.sp > 0) || (k === 'power' && me.pw > 0) || (k === 'shield' && me.sh > 0)); });
  const ch = []; if (me.sp > 0) ch.push(`⚡ ${me.sp | 0}s`); if (me.pw > 0) ch.push(`❄ ${me.pw | 0}s`); if (me.sh > 0) ch.push(`🛡 ${me.sh | 0}s`); if (me.iv > 0) ch.push(`👻 ${me.iv | 0}s`); if (me.sj > 0) ch.push(`🦘 ${me.sj | 0}s`);
  const statusHtml = `<span class="chip t-${team}">${team === 'red' ? '🔴 Red' : '🟢 Green'} team</span><span class="chip">Score ${me.sc}</span>` + ch.map(x => `<span class="chip">${x}</span>`).join('');
  if (statusHtml !== lastStatusHtml) { lastStatusHtml = statusHtml; $('#status').innerHTML = statusHtml; }
  $('#m2').classList.toggle('done', me.sc > 0); $('#m3').classList.toggle('done', me.sc > 0 && s.p.every(p => p.sc <= me.sc)); $('#m1').classList.toggle('done', me.c > 0 || me.sc > 0);
  $('#dashCd').style.height = (me.dcd / 1.6 * 100) + '%';
}
function drawMini(now) { const c = miniCx, s = G.last; c.drawImage(miniBase, 0, 0); if (!s) return; const X = 220 / MAP.W, Y = 150 / MAP.H;
  for (const [t, b] of Object.entries(MAP.bases)) { c.strokeStyle = b.color; c.lineWidth = 2; c.strokeRect((b.x - 40) * X, (b.y - 90) * Y, 80 * X + 10, 180 * Y); }
  for (const t of MAP.tunnels) for (const p of [t.a, t.b]) { c.fillStyle = '#7a4bd0'; c.fillRect(p.x * X - 2, p.y * Y - 2, 4, 4); }
  c.fillStyle = '#ffd23a'; for (const g of s.pr) c.fillRect(g.x * X - 1.5, g.y * Y - 1.5, 3, 3); c.fillStyle = '#4cd'; for (const u of s.pu) c.fillRect(u.x * X - 1.5, u.y * Y - 1.5, 3, 3);
  for (const p of s.p) { if (p.cg > 0) continue; const tm = G.names.get(p.id)?.team; c.fillStyle = TEAMC[tm]; c.beginPath(); c.arc(p.x * X, p.y * Y, p.id === session.id ? 4 : 3, 0, 7); c.fill(); if (p.id === session.id) { c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.stroke(); } }
  c.fillStyle = '#fff'; c.beginPath(); c.arc(s.santa.x * X, s.santa.y * Y, 5, 0, 7); c.fill(); c.fillStyle = '#d22'; c.beginPath(); c.arc(s.santa.x * X, s.santa.y * Y, 3.5, 0, 7); c.fill(); }

// ================= MAIN LOOP =================
let prev = performance.now(), snowCx = $('#snow').getContext('2d');
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.05, (now - prev) / 1000); prev = now; if (!G || !MAP || !$('#hud').classList.contains('active')) return;
  sendInput(now); const t = now / 1000, snap = G.last; if (!snap) return;
  // entities
  const list = [];
  for (const sp of snap.p) { let e = G.ents.get(sp.id); if (!e) G.ents.set(sp.id, e = { id: sp.id, ft: 0, face: sp.f, x: sp.x, y: sp.y });
    if (sp.id === session.id) {
      const pr = G.pred;
      if (!pr.init) { pr.x = sp.x; pr.y = sp.y; pr.face = sp.f; pr.init = true; }
      const { mx, my } = getMoveInput();
      stepPred(pr, mx, my, dt, sp);
      pr.pending.push({ seq: pr.seq, mx, my, dt });
      if (pr.pending.length > 90) pr.pending.shift();
      const decay = Math.min(1, dt * 16);
      pr.errX = lerp(pr.errX, 0, decay);
      pr.errY = lerp(pr.errY, 0, decay);
      e.x = pr.x + pr.errX; e.y = pr.y + pr.errY;
      e.face = pr.face;
      e.speed = Math.hypot(pr.vx, pr.vy);
    } else {
      const s = sample(sp.id, now) || sp;
      e.x = s.x; e.y = s.y;
      e.face = sp.f;
      e.speed = Math.hypot(sp.vx, sp.vy);
    }
    e.d = sp; e.team = G.names.get(sp.id)?.team; e.name = G.names.get(sp.id)?.name; e.ft += dt;
    e.anim = sp.cg > 0 ? 'die' : sp.z > .05 ? 'jump' : e.speed > 185 ? 'run' : e.speed > 25 ? 'walk' : 'idle'; if (e.anim !== e.pa) { e.pa = e.anim; e.ft = 0; } list.push(e); if (sp.id === session.id) G.me = e; }
  const me = G.me; if (!me) return; const ss = sampleSanta(now) || snap.santa; const sm = Math.hypot(ss.x - G.santa.x, ss.y - G.santa.y); if (sm > .3) G.santa.hx = ss.x - G.santa.x; G.santa.x = ss.x; G.santa.y = ss.y; G.santa.st = ss.s; G.santa.moving = sm > .3;
  G.cam.x = lerp(G.cam.x, clamp(me.x, W / 2 / zoom, MAP.W - W / 2 / zoom), .15); G.cam.y = lerp(G.cam.y, clamp(me.y - 30, H / 2 / zoom, MAP.H - H / 2 / zoom), .15);
  const c = cx; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.fillStyle = '#cfe0ff'; c.fillRect(0, 0, W, H);
  let shx = 0, shy = 0; if (G.shake > .5 && cfg.shake) { shx = (Math.random() - .5) * G.shake; shy = (Math.random() - .5) * G.shake; G.shake *= .88; } else G.shake = 0;
  c.save(); c.translate(W / 2 + shx, H / 2 + shy); c.scale(zoom, zoom); c.translate(-G.cam.x, -G.cam.y); c.drawImage(ground, 0, 0);
  const vx0 = G.cam.x - W / 2 / zoom - 200, vx1 = G.cam.x + W / 2 / zoom + 200, vy0 = G.cam.y - H / 2 / zoom - 350, vy1 = G.cam.y + H / 2 / zoom + 200;
  // base stash piles + rings under everything
  for (const [tm, b] of Object.entries(MAP.bases)) drawStash(c, b, snap.stash[tm], t);
  // tunnel glow
  for (const tu of MAP.tunnels) for (const p of [tu.a, tu.b]) { c.fillStyle = `rgba(150,110,255,${.25 + Math.sin(t * 3) * .12})`; c.beginPath(); c.ellipse(p.x, p.y, 46 + Math.sin(t * 3) * 4, 28, 0, 0, 7); c.fill(); }
  // santa vision ring + cone (faint)
  { const sx = G.santa.x, sy = G.santa.y, active = G.santa.st === 'chase' || G.santa.st === 'detect'; c.save(); c.strokeStyle = active ? 'rgba(255,70,70,.35)' : 'rgba(255,255,255,.18)'; c.setLineDash([14, 14]); c.lineWidth = 3; c.beginPath(); c.ellipse(sx, sy, DETECT_R, DETECT_R * .62, 0, 0, 7); c.stroke(); c.setLineDash([]);
    const d = G.santa.hx > 0 ? 0 : Math.PI; c.fillStyle = active ? 'rgba(255,60,60,.22)' : 'rgba(255,90,90,.10)'; c.beginPath(); c.moveTo(sx, sy - 30); c.arc(sx, sy - 30, 230, d - .45, d + .45); c.closePath(); c.fill(); c.restore(); }
  // drawables
  const D = []; const add = (y, fn) => D.push([y, fn]);
  for (const r of MAP.solids) { if (r.water || r.x > vx1 || r.x + r.w < vx0 || r.y > vy1 + 200 || r.y + r.h < vy0) continue;
    if (r.kind === 'house' || r.kind === 'shop' || r.kind === 'wall') add(r.y + r.h, () => drawHouse(c, r)); else if (r.kind === 'tree') add(r.cy, () => drawTree(c, r.cx, r.cy, false, t)); else if (r.kind === 'xmastree') add(r.cy, () => drawTree(c, r.cx, r.cy, true, t));
    else if (r.kind === 'crate') add(r.y + r.h, () => drawCrate(c, r)); else if (r.kind === 'snowman') add(r.cy, () => drawSnowman(c, r)); else if (r.kind === 'fence') add(r.y + r.h, () => drawFence(c, r)); }
  for (const b of MAP.bushes) add(b.y + b.h, () => drawBush(c, b));
  for (const g of snap.pr) add(g.y, () => drawGift(c, g.x, g.y, g.k, t)); for (const u of snap.pu) add(u.y, () => drawPup(c, u, t));
  for (const b of snap.balls) add(b.y, () => { c.fillStyle = '#0003'; c.beginPath(); c.ellipse(b.x, b.y + 12, 7, 3, 0, 0, 7); c.fill(); const r = b.pw ? 11 : 8; const gr = c.createRadialGradient(b.x - 2, b.y - 2, 1, b.x, b.y, r); gr.addColorStop(0, '#fff'); gr.addColorStop(1, b.pw ? '#7ad7ff' : '#cfe0ff'); c.fillStyle = gr; c.beginPath(); c.arc(b.x, b.y, r, 0, 7); c.fill(); if (G.parts.length < 400 && Math.random() < .8) G.parts.push({ x: b.x, y: b.y, vx: (Math.random() - .5) * 30, vy: (Math.random() - .5) * 30, l: .3, m: .3, c: '#fff', r: 3 }); });
  add(G.santa.y, () => drawSanta(c, { x: G.santa.x, y: G.santa.y, f: G.santa.hx }, t, G.santa.moving));
  for (const e of list) add(e.y, () => drawElf(c, e, t));
  D.sort((a, b) => a[0] - b[0]); for (const [, fn] of D) fn();
  // santa state marker
  if (G.santa.st === 'detect' || G.santa.st === 'chase') { c.font = '900 34px sans-serif'; c.textAlign = 'center'; c.fillStyle = G.santa.st === 'chase' ? '#ff3b3b' : '#ffd23a'; c.strokeStyle = '#000'; c.lineWidth = 4; const q = G.santa.st === 'chase' ? '!' : '?'; c.strokeText(q, G.santa.x, G.santa.y - 128); c.fillText(q, G.santa.x, G.santa.y - 128); }
  // aim indicator
  if (me.d.cg <= 0) { const a = aimVec(), ox = me.x, oy = me.y - 40; c.save(); c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 3; c.setLineDash([4, 12]); c.lineCap = 'round'; c.beginPath(); c.moveTo(ox + a.x * 36, oy + a.y * 36); c.lineTo(ox + a.x * 300, oy + a.y * 300); c.stroke(); c.setLineDash([]);
    const ex = ox + a.x * 300, ey = oy + a.y * 300; c.beginPath(); c.arc(ex, ey, 14, 0, 7); c.moveTo(ex - 20, ey); c.lineTo(ex + 20, ey); c.moveTo(ex, ey - 20); c.lineTo(ex, ey + 20); c.stroke(); c.restore(); }
  // particles
  for (let i = G.parts.length - 1; i >= 0; i--) { const p = G.parts[i]; p.l -= dt; if (p.l <= 0) { G.parts.splice(i, 1); continue; } p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; c.globalAlpha = clamp(p.l / p.m, 0, 1); c.fillStyle = p.c; c.beginPath(); c.arc(p.x, p.y, p.r, 0, 7); c.fill(); } c.globalAlpha = 1;
  for (let i = G.pops.length - 1; i >= 0; i--) { const p = G.pops[i]; p.l -= dt; if (p.l <= 0) { G.pops.splice(i, 1); continue; } p.y -= 40 * dt; c.globalAlpha = clamp(p.l, 0, 1); c.font = `900 ${p.size}px sans-serif`; c.textAlign = 'center'; c.strokeStyle = '#000'; c.lineWidth = 5; c.strokeText(p.t, p.x, p.y); c.fillStyle = p.col; c.fillText(p.t, p.x, p.y); } c.globalAlpha = 1;
  c.restore();
  // vignette
  if (vignetteGrad) { c.fillStyle = vignetteGrad; c.fillRect(0, 0, W, H); }
  if (me.d.cg > 0) { c.fillStyle = 'rgba(120,0,0,.25)'; c.fillRect(0, 0, W, H); c.fillStyle = '#fff'; c.font = '900 40px sans-serif'; c.textAlign = 'center'; c.fillText(`Respawning in ${Math.ceil(me.d.cg)}…`, W / 2, H * .3); }
  drawMini(now); snow(dt, t);
}
function drawElf(c, e, t) { const d = e.d, mine = e.id === session.id, fr = elfFrame(e.anim, e.ft), lift = d.z * 58, enemyInvis = d.iv > 0 && !mine && e.team !== G.names.get(session.id)?.team;
  const hid = MAP.bushes.some(b => e.x > b.x && e.x < b.x + b.w && e.y > b.y && e.y < b.y + b.h); let al = enemyInvis ? .06 : d.iv > 0 ? .35 : hid && !mine ? .55 : 1; if (d.cg > 0) al = .55 + Math.sin(t * 12) * .2;
  c.save(); c.globalAlpha = al; c.fillStyle = '#0004'; c.beginPath(); c.ellipse(e.x, e.y + 2, 24 - lift * .1, 8, 0, 0, 7); c.fill();
  c.strokeStyle = TEAMC[e.team]; c.lineWidth = mine ? 6 : 5; c.beginPath(); c.ellipse(e.x, e.y, 30, 12, 0, 0, 7); c.stroke(); if (mine) { c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 2; c.beginPath(); c.ellipse(e.x, e.y, 34, 14, 0, 0, 7); c.stroke(); }
  if (d.dd) for (let i = 1; i < 5; i++) sprite(c, 'run', e.x - Math.sign(d.vx || 1) * i * 14, e.y - lift, { flip: d.f > 0, a: .18 * (5 - i) / 4 * al });
  const wob = d.st ? Math.sin(t * 40) * .15 : 0;
  sprite(c, fr.n, e.x, e.y - fr.bob - lift, { flip: d.f > 0, sy: fr.sy * (e.anim === 'jump' ? 1.06 : 1), rot: wob + fr.rot * d.f * (e.anim === 'run' ? 1 : 0), a: al });
  if (d.sh > 0) { c.strokeStyle = `rgba(110,200,255,${.6 + Math.sin(t * 8) * .2})`; c.fillStyle = 'rgba(110,200,255,.2)'; c.lineWidth = 4; c.beginPath(); c.arc(e.x, e.y - 40 - lift, 52, 0, 7); c.fill(); c.stroke(); }
  if (d.sp > 0 && e.speed > 50 && Math.random() < .5) G.parts.push({ x: e.x, y: e.y - 4, vx: -d.vx * .1, vy: -20, l: .35, m: .35, c: '#ffe066', r: 3 });
  if (e.anim === 'run' && Math.random() < .25) G.parts.push({ x: e.x, y: e.y, vx: (Math.random() - .5) * 30, vy: -20, l: .4, m: .4, c: '#fff', r: 3 });
  for (let i = 0; i < d.c; i++) { const a = i * .9 + t * 2; c.save(); c.translate(e.x, e.y - 96 - lift - i * 14); c.fillStyle = ['#ff5b5b', '#4aa3ff', '#ffd23a'][i]; c.fillRect(-9, -9, 18, 18); c.fillStyle = '#fff'; c.fillRect(-2, -9, 4, 18); c.restore(); }
  c.globalAlpha = al; c.textAlign = 'center'; c.font = '800 15px "Baloo 2",sans-serif'; c.lineWidth = 4; c.strokeStyle = '#000b'; c.strokeText(e.name || '', e.x, e.y - 100 - lift - d.c * 14); c.fillStyle = mine ? '#ffe066' : '#fff'; c.fillText(e.name || '', e.x, e.y - 100 - lift - d.c * 14);
  if (d.e != null) { const by = e.y - 128 - lift - d.c * 14; c.fillStyle = '#fff'; c.beginPath(); c.arc(e.x, by, 22, 0, 7); c.fill(); c.font = '26px serif'; c.textBaseline = 'middle'; c.fillText(EMOTES[d.e], e.x, by + 2); c.textBaseline = 'alphabetic'; }
  if (d.dc) { c.font = '700 13px sans-serif'; c.fillStyle = '#ffb3b3'; c.fillText('reconnecting…', e.x, e.y + 24); }
  c.restore(); }
function snow(dt, t) { const c = snowCx; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H); if (!cfg.snow) return; c.fillStyle = 'rgba(255,255,255,.85)'; for (const f of flakes) { f.y += dt * .05 * f.s; f.x += Math.sin(t + f.d) * dt * .01; if (f.y > 1) { f.y = -.02; f.x = Math.random(); } c.beginPath(); c.arc(f.x * W, f.y * H, f.s * 1.6, 0, 7); c.fill(); } }
requestAnimationFrame(frame);
// menu snow too
document.addEventListener('visibilitychange', () => { if (document.hidden) keys.clear(); });
window.__game = () => ({ G, session, lobby });
