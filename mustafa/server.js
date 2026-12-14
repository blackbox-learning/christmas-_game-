const path = require('path');
const http = require('http');
const express = require('express');
const { Server } = require('socket.io');
const M = require('./map');

const PORT = process.env.PORT || 3000;
const app = express();
const server = http.createServer(app);
const origins = (process.env.CORS_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
const io = new Server(server, { cors: origins.length ? { origin: origins } : undefined, perMessageDeflate: false });
app.use(express.static(path.join(__dirname, 'public')));
app.get('/api/map', (_, res) => res.json(M));
app.get('/healthz', (_, res) => res.send('ok'));

// ---------- helpers ----------
const TICK = 1 / 40, SEND_EVERY = 2; // 40Hz sim, 20Hz snapshots
const PR = 18; // player radius
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const rnd = (a, b) => a + Math.random() * (b - a);
const solidsAll = M.solids;
const solidsVision = M.solids.filter(r => !r.water && !r.low);

function circleRect(p, r, rad) {
  const cx = clamp(p.x, r.x, r.x + r.w), cy = clamp(p.y, r.y, r.y + r.h);
  const dx = p.x - cx, dy = p.y - cy, d2 = dx * dx + dy * dy;
  if (d2 >= rad * rad) return false;
  if (d2 > 0.0001) { const d = Math.sqrt(d2), push = rad - d; p.x += dx / d * push; p.y += dy / d * push; }
  else { // centre inside: push along shallowest axis
    const l = p.x - r.x, rt = r.x + r.w - p.x, t = p.y - r.y, b = r.y + r.h - p.y, m = Math.min(l, rt, t, b);
    if (m === l) p.x = r.x - rad; else if (m === rt) p.x = r.x + r.w + rad; else if (m === t) p.y = r.y - rad; else p.y = r.y + r.h + rad;
  }
  return true;
}
function moveCollide(p, rad, z) {
  for (let i = 0; i < 3; i++) for (const r of solidsAll) { if (r.low && z > 0.3) continue; circleRect(p, r, rad); }
  p.x = clamp(p.x, rad, M.W - rad); p.y = clamp(p.y, rad, M.H - rad);
}
function segRect(x1, y1, x2, y2, r) { // Liang-Barsky
  let t0 = 0, t1 = 1; const dx = x2 - x1, dy = y2 - y1;
  const P = [-dx, dx, -dy, dy], Q = [x1 - r.x, r.x + r.w - x1, y1 - r.y, r.y + r.h - y1];
  for (let i = 0; i < 4; i++) {
    if (P[i] === 0) { if (Q[i] < 0) return false; }
    else { const t = Q[i] / P[i]; if (P[i] < 0) { if (t > t1) return false; if (t > t0) t0 = t; } else { if (t < t0) return false; if (t < t1) t1 = t; } }
  }
  return true;
}
const hasLOS = (a, b) => !solidsVision.some(r => segRect(a.x, a.y, b.x, b.y, r));
const inRect = (p, r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;

// ---------- navigation grid for Santa (BFS) ----------
const CELL = 40, GW = Math.ceil(M.W / CELL), GH = Math.ceil(M.H / CELL);
const blocked = new Uint8Array(GW * GH);
for (let gy = 0; gy < GH; gy++) for (let gx = 0; gx < GW; gx++) {
  const c = { x: gx * CELL + CELL / 2, y: gy * CELL + CELL / 2 };
  for (const r of solidsAll) { if (circleRect({ x: c.x, y: c.y }, r, 26)) { blocked[gy * GW + gx] = 1; break; } }
}
const cellOf = p => ({ gx: clamp(Math.floor(p.x / CELL), 0, GW - 1), gy: clamp(Math.floor(p.y / CELL), 0, GH - 1) });
function nearestFree(gx, gy) {
  if (!blocked[gy * GW + gx]) return [gx, gy];
  for (let r = 1; r < 6; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    const x = gx + dx, y = gy + dy; if (x >= 0 && y >= 0 && x < GW && y < GH && !blocked[y * GW + x]) return [x, y];
  }
  return [gx, gy];
}
function pathNext(from, to) { // returns next waypoint (world coords) toward 'to'
  const s = cellOf(from), t = cellOf(to);
  const [sx, sy] = nearestFree(s.gx, s.gy), [tx, ty] = nearestFree(t.gx, t.gy);
  if (sx === tx && sy === ty) return to;
  const prev = new Int32Array(GW * GH).fill(-1), q = [sy * GW + sx]; prev[q[0]] = q[0];
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  for (let qi = 0; qi < q.length; qi++) {
    const cur = q[qi], cx = cur % GW, cy = (cur / GW) | 0;
    if (cx === tx && cy === ty) break;
    for (const [dx, dy] of dirs) {
      const nx = cx + dx, ny = cy + dy; if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) continue;
      const ni = ny * GW + nx; if (prev[ni] !== -1 || blocked[ni]) continue;
      if (dx && dy && (blocked[cy * GW + nx] || blocked[ny * GW + cx])) continue;
      prev[ni] = cur; q.push(ni);
    }
  }
  const ti = ty * GW + tx; if (prev[ti] === -1) return to;
  let cur = ti, path = [];
  while (cur !== sy * GW + sx) { path.push(cur); cur = prev[cur]; }
  path.reverse();
  const pick = path[Math.min(1, path.length - 1)];
  return { x: (pick % GW) * CELL + CELL / 2, y: ((pick / GW) | 0) * CELL + CELL / 2 };
}

// ---------- rooms ----------
const rooms = new Map();
const genCode = () => { let c; do { c = Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.random() * 24 | 0]).join(''); } while (rooms.has(c)); return c; };
const tok = () => Math.random().toString(36).slice(2) + Date.now().toString(36);
const cleanName = n => String(n || '').replace(/[^\w \-.!]/g, '').trim().slice(0, 14) || 'Elf' + (Math.random() * 90 + 10 | 0);

function newRoom(duration) {
  return { code: genCode(), players: new Map(), host: null, phase: 'lobby', duration: duration === 3 ? 180 : 300, game: null, loop: null, nextId: 1 };
}
function balancedTeam(room) {
  let r = 0, g = 0; room.players.forEach(p => p.team === 'red' ? r++ : g++);
  return r <= g ? 'red' : 'green';
}
function lobbyState(room) {
  return { code: room.code, host: room.host, phase: room.phase, duration: room.duration / 60,
    players: [...room.players.values()].map(p => ({ id: p.id, name: p.name, team: p.team, ready: p.ready, host: p.id === room.host, online: !p.dc })) };
}
const emitLobby = room => io.to(room.code).emit('lobby', lobbyState(room));

function freshStats() { return { stolen: 0, delivered: 0, hits: 0, caught: 0, score: 0 }; }
function addPlayer(room, socket, name) {
  const id = room.nextId++;
  const p = { id, token: tok(), sid: socket.id, name: cleanName(name), team: balancedTeam(room), ready: false, dc: 0,
    x: 0, y: 0, vx: 0, vy: 0, face: 1, seq: 0, in: { mx: 0, my: 0, ax: 1, ay: 0 }, z: 0, zt: 0, carry: [], stats: freshStats(),
    shield: 0, speed: 0, power: 0, inv: 0, sj: 0, stun: 0, caught: 0, throwCd: 0, dashT: 0, dashCd: 0, inventory: { speed: 0, power: 0, shield: 0 }, tunnelCd: 0, emote: null, emoteT: 0 };
  room.players.set(id, p); if (!room.host) room.host = id;
  return p;
}
function spawnPlayer(room, p) {
  const b = M.bases[p.team]; p.x = b.spawn.x + rnd(-30, 30); p.y = b.spawn.y + rnd(-120, 120); p.vx = p.vy = 0; p.stun = 0; p.caught = 0; p.z = 0;
}

io.on('connection', socket => {
  let room = null, me = null;
  const join = (r, p) => { room = r; me = p; p.sid = socket.id; p.dc = 0; socket.join(r.code); socket.emit('joined', { code: r.code, id: p.id, token: p.token }); emitLobby(r); if (r.game) socket.emit('gameStart', gameInit(r)); };

  socket.on('createRoom', ({ name, duration } = {}) => {
    leave(); const r = newRoom(duration); rooms.set(r.code, r); join(r, addPlayer(r, socket, name));
  });
  socket.on('joinRoom', ({ code, name } = {}) => {
    code = String(code || '').toUpperCase().trim(); const r = rooms.get(code);
    if (!r) return socket.emit('errorMsg', 'Room not found. Check the code.');
    if (r.phase !== 'lobby') return socket.emit('errorMsg', 'That match already started.');
    if (r.players.size >= 6) return socket.emit('errorMsg', 'Room is full (6/6).');
    leave(); join(r, addPlayer(r, socket, name));
  });
  socket.on('reconnectRoom', ({ code, token } = {}) => {
    const r = rooms.get(String(code || '').toUpperCase()); if (!r) return socket.emit('reconnectFailed');
    const p = [...r.players.values()].find(x => x.token === token); if (!p) return socket.emit('reconnectFailed');
    join(r, p);
  });
  socket.on('ready', v => { if (!me || room.phase !== 'lobby') return; me.ready = !!v; emitLobby(room); });
  socket.on('setDuration', m => { if (!me || room.host !== me.id || room.phase !== 'lobby') return; room.duration = m === 3 ? 180 : 300; emitLobby(room); });
  socket.on('switchTeam', () => { if (!me || room.phase !== 'lobby') return; const t = me.team === 'red' ? 'green' : 'red';
    const cnt = [...room.players.values()].filter(p => p.team === t).length; if (cnt < 3) { me.team = t; emitLobby(room); } });
  socket.on('start', () => {
    if (!me || room.host !== me.id || room.phase !== 'lobby') return;
    const others = [...room.players.values()].filter(p => p.id !== me.id);
    if (others.some(p => !p.ready && !p.dc)) return socket.emit('errorMsg', 'Waiting for all players to be ready.');
    startGame(room);
  });
  socket.on('backToLobby', () => { if (!me || room.host !== me.id) return; resetToLobby(room); });
  socket.on('rematch', () => { if (!me || room.host !== me.id || room.phase !== 'results') return; resetToLobby(room); startGame(room); });
  socket.on('input', i => { if (!me || !i) return; const mx = +i.mx || 0, my = +i.my || 0, l = Math.hypot(mx, my) || 1;
    me.in.mx = l > 1 ? mx / l : mx; me.in.my = l > 1 ? my / l : my; // normalise diagonals
    if (i.seq != null) me.seq = i.seq | 0;
    const al = Math.hypot(+i.ax || 0, +i.ay || 0); if (al > 0.01) { me.in.ax = i.ax / al; me.in.ay = i.ay / al; } });
  socket.on('act', a => { if (room && room.game && me) handleAct(room, me, a || {}); });
  socket.on('chat', t => { if (!room || !me) return; t = String(t || '').slice(0, 100); if (t) io.to(room.code).emit('chat', { name: me.name, team: me.team, text: t }); });
  socket.on('leave', leave);
  socket.on('disconnect', () => { if (!me || !room) return; me.dc = Date.now(); me.in.mx = me.in.my = 0; emitLobby(room);
    const r = room, p = me; setTimeout(() => { if (p.dc && Date.now() - p.dc >= 29000) removePlayer(r, p); }, 30000); });
  function leave() { if (room && me) { removePlayer(room, me); socket.leave(room.code); socket.emit('left'); } room = null; me = null; }
});
function removePlayer(room, p) {
  if (!room.players.has(p.id)) return;
  if (room.game) { dropAll(room, p); }
  room.players.delete(p.id);
  if (room.host === p.id) room.host = [...room.players.values()].find(x => !x.dc)?.id || null;
  if (![...room.players.values()].some(x => !x.dc)) { clearInterval(room.loop); rooms.delete(room.code); return; }
  emitLobby(room);
}

// ---------- game ----------
function startGame(room) {
  room.phase = 'playing';
  const g = room.game = { time: room.duration, tick: 0, score: { red: 0, green: 0 }, stash: { red: 5, green: 5 }, stashT: 0,
    presents: [], balls: [], pups: [], nextId: 1, ended: false,
    santa: { x: 1200, y: 300, face: 1, state: 'patrol', wp: 0, idleT: 0, detectT: 0, target: null, lastSeen: null, loseT: 0, catchCd: 0, pathT: 0, next: null } };
  M.presentSpawns.forEach(([x, y, k], i) => g.presents.push({ id: g.nextId++, x, y, v: k === 'g' ? 3 : k === 'r' ? 5 : 1, kind: k, spawn: i, alive: true, respawn: 0 }));
  M.powerSpawns.forEach(([x, y], i) => g.pups.push({ id: g.nextId++, x, y, type: null, respawn: 2 + i * 1.5 }));
  room.players.forEach(p => { p.stats = freshStats(); p.carry = []; p.inventory = { speed: 0, power: 0, shield: 0 }; p.shield = p.speed = p.power = p.inv = p.sj = 0; spawnPlayer(room, p); });
  io.to(room.code).emit('gameStart', gameInit(room));
  clearInterval(room.loop); room.loop = setInterval(() => step(room), TICK * 1000);
}
const gameInit = room => ({ duration: room.duration, teams: [...room.players.values()].map(p => ({ id: p.id, team: p.team, name: p.name })) });
function resetToLobby(room) {
  clearInterval(room.loop); room.game = null; room.phase = 'lobby'; room.players.forEach(p => { p.ready = false; p.carry = []; });
  io.to(room.code).emit('toLobby'); emitLobby(room);
}
function dropPresent(room, p, item, off = 30) {
  const g = room.game, a = rnd(0, 6.28);
  g.presents.push({ id: g.nextId++, x: clamp(p.x + Math.cos(a) * off, 30, M.W - 30), y: clamp(p.y + Math.sin(a) * off, 30, M.H - 30), v: item.v, kind: item.v >= 5 ? 'r' : item.v >= 3 ? 'g' : 'n', alive: true, spawn: -1, stolen: item.stolen, free: 0.6 });
}
function dropAll(room, p) { p.carry.forEach(it => dropPresent(room, p, it, 45)); p.carry = []; }

const POW = ['speed', 'power', 'shield', 'invis', 'golden', 'jump'];
function handleAct(room, p, a) {
  const g = room.game; if (g.ended || p.caught > 0 || p.dc) return;
  if (a.t === 'jump') { if (p.z === 0 && p.stun <= 0) { p.zt = 0.0001; p.jumpDur = p.sj > 0 ? 1.0 : 0.6; } }
  else if (a.t === 'dash') { if (p.dashCd <= 0 && p.stun <= 0) { p.dashT = 0.18; p.dashCd = 1.6; const l = Math.hypot(p.in.mx, p.in.my); p.dx = l > 0.1 ? p.in.mx / l : p.in.ax; p.dy = l > 0.1 ? p.in.my / l : p.in.ay; } }
  else if (a.t === 'throw') {
    if (p.throwCd > 0 || p.stun > 0) return;
    let ax = +a.ax, ay = +a.ay; const l = Math.hypot(ax, ay); if (!(l > 0.01)) { ax = p.in.ax; ay = p.in.ay; } else { ax /= l; ay /= l; }
    p.throwCd = 0.45; p.face = ax >= 0 ? 1 : -1;
    g.balls.push({ id: g.nextId++, x: p.x + ax * 26, y: p.y - 10 + ay * 26, vx: ax * 720, vy: ay * 720, owner: p.id, team: p.team, life: 1.3, power: p.power > 0 });
    io.to(room.code).emit('fx', { t: 'throw', x: p.x, y: p.y, id: p.id });
  }
  else if (a.t === 'interact') interact(room, p);
  else if (a.t === 'power') {
    const k = a.k; if (!['speed', 'power', 'shield'].includes(k) || p.inventory[k] <= 0) return;
    p.inventory[k]--; if (k === 'speed') p.speed = 5; if (k === 'power') p.power = 8; if (k === 'shield') p.shield = 5;
    io.to(room.code).emit('fx', { t: 'power', x: p.x, y: p.y, k });
  }
  else if (a.t === 'emote') { p.emote = clamp(a.e | 0, 0, 5); p.emoteT = 2.2; }
}
function interact(room, p) {
  const g = room.game; if (p.carry.length >= 3) return;
  let best = null, bd = 70;
  for (const pr of g.presents) if (pr.alive && !pr.free) { const d = dist(p, pr); if (d < bd) { bd = d; best = pr; } }
  if (best) return pickup(room, p, best);
  const enemy = p.team === 'red' ? 'green' : 'red', eb = M.bases[enemy];
  if (g.stash[enemy] > 0 && dist(p, eb) < eb.r + 60) {
    g.stash[enemy]--; p.carry.push({ v: 1, stolen: true }); p.stats.stolen++; io.to(room.code).emit('fx', { t: 'steal', x: p.x, y: p.y, team: p.team });
  }
}
function pickup(room, p, pr) {
  if (p.carry.length >= 3) return; pr.alive = false; pr.respawn = pr.spawn >= 0 ? 20 : 0;
  p.carry.push({ v: pr.v, stolen: !!pr.stolen }); io.to(room.code).emit('fx', { t: 'pickup', x: pr.x, y: pr.y, v: pr.v });
}

function step(room) {
  const g = room.game; if (!g) return; g.tick++;
  if (!g.ended) { g.time -= TICK; if (g.time <= 0) { g.time = 0; return endGame(room); } }
  const players = [...room.players.values()];
  // ---- players ----
  for (const p of players) {
    p.throwCd = Math.max(0, p.throwCd - TICK); p.dashCd = Math.max(0, p.dashCd - TICK); p.stun = Math.max(0, p.stun - TICK);
    p.tunnelCd = Math.max(0, p.tunnelCd - TICK); p.emoteT = Math.max(0, p.emoteT - TICK); if (p.emoteT <= 0) p.emote = null;
    for (const k of ['shield', 'speed', 'power', 'inv', 'sj']) p[k] = Math.max(0, p[k] - TICK);
    if (p.caught > 0) { p.caught -= TICK; p.vx = p.vy = 0; if (p.caught <= 0) spawnPlayer(room, p); continue; }
    if (p.zt > 0) { p.zt += TICK; const k = p.zt / p.jumpDur; if (k >= 1) { p.zt = 0; p.z = 0; } else p.z = Math.sin(k * Math.PI) * (p.sj > 0 || p.jumpDur > 0.9 ? 1.6 : 1); }
    let sp = 230 * (p.speed > 0 ? 1.45 : 1) * (1 - 0.12 * p.carry.length); let mx = p.in.mx, my = p.in.my;
    if (p.stun > 0) { mx = my = 0; }
    let vx = mx * sp, vy = my * sp;
    if (p.dashT > 0) { p.dashT -= TICK; vx = p.dx * 640; vy = p.dy * 640; }
    if (p.kbT > 0) { p.kbT -= TICK; vx += p.kx; vy += p.ky; p.kx *= 0.9; p.ky *= 0.9; }
    p.vx = vx; p.vy = vy; p.x += vx * TICK; p.y += vy * TICK; moveCollide(p, PR, p.z);
    if (Math.abs(mx) > 0.2) p.face = mx > 0 ? 1 : -1;
    // delivery
    const b = M.bases[p.team];
    if (p.carry.length && dist(p, b) < b.r) {
      let pts = 0; p.carry.forEach(it => pts += it.v + (it.stolen ? 1 : 0)); g.score[p.team] += pts; p.stats.score += pts; p.stats.delivered += p.carry.length;
      if (g.stash[p.team] < 5) g.stash[p.team] = Math.min(5, g.stash[p.team] + p.carry.length);
      io.to(room.code).emit('fx', { t: 'deliver', x: p.x, y: p.y, pts, team: p.team }); p.carry = [];
    }
    // tunnels
    if (p.tunnelCd <= 0) for (const t of M.tunnels) for (const [s, e] of [[t.a, t.b], [t.b, t.a]]) if (dist(p, s) < 36) {
      p.x = e.x + (e.x > 1200 ? -50 : 50); p.y = e.y; p.tunnelCd = 2; io.to(room.code).emit('fx', { t: 'tunnel', x: s.x, y: s.y, x2: e.x, y2: e.y }); }
    // power-ups pickup
    for (const u of g.pups) if (u.type && dist(p, u) < 34) {
      u.type = null; u.respawn = 14; io.to(room.code).emit('fx', { t: 'pup', x: u.x, y: u.y, k: u.k, id: p.id });
      if (u.k === 'speed' || u.k === 'power' || u.k === 'shield') p.inventory[u.k] = Math.min(2, p.inventory[u.k] + 1);
      else if (u.k === 'invis') p.inv = 8; else if (u.k === 'jump') p.sj = 12;
      else if (u.k === 'golden' && p.carry.length < 3) p.carry.push({ v: 3, stolen: false });
    }
  }
  // auto-collect (walk over free presents)
  for (const pr of g.presents) { if (!pr.alive) { if (pr.respawn > 0 && (pr.respawn -= TICK) <= 0) pr.alive = true; continue; } if (pr.free) pr.free = Math.max(0, pr.free - TICK); }
  g.presents = g.presents.filter(pr => pr.alive || pr.spawn >= 0);
  for (const p of players) if (p.caught <= 0 && p.carry.length < 3 && p.stun <= 0) for (const pr of g.presents) if (pr.alive && !pr.free && dist(p, pr) < 28) { pickup(room, p, pr); if (p.carry.length >= 3) break; }
  // power-up spawns
  for (const u of g.pups) if (!u.type && (u.respawn -= TICK) <= 0) { u.k = POW[Math.random() * POW.length | 0]; u.type = u.k; }
  // stash restock
  g.stashT += TICK; if (g.stashT > 20) { g.stashT = 0; for (const t of ['red', 'green']) if (g.stash[t] < 5) g.stash[t]++; }
  // ---- snowballs (server-validated) ----
  for (const b of g.balls) {
    b.life -= TICK; b.x += b.vx * TICK; b.y += b.vy * TICK;
    if (b.life <= 0 || b.x < 0 || b.y < 0 || b.x > M.W || b.y > M.H) { b.dead = true; continue; }
    for (const r of solidsVision) if (b.x > r.x - 6 && b.x < r.x + r.w + 6 && b.y > r.y - 6 && b.y < r.y + r.h + 6) { b.dead = true; io.to(room.code).emit('fx', { t: 'splat', x: b.x, y: b.y }); break; }
    if (b.dead) continue;
    for (const p of players) {
      if (p.team === b.team || p.caught > 0 || p.z > 0.7 || dist(p, { x: b.x, y: b.y + 10 }) > PR + 8) continue;
      b.dead = true; io.to(room.code).emit('fx', { t: 'splat', x: b.x, y: b.y });
      const owner = room.players.get(b.owner);
      if (p.shield > 0) { io.to(room.code).emit('fx', { t: 'block', x: p.x, y: p.y }); break; }
      const l = Math.hypot(b.vx, b.vy) || 1, kb = b.power ? 520 : 300;
      p.kx = b.vx / l * kb; p.ky = b.vy / l * kb; p.kbT = 0.25; p.stun = b.power ? 0.7 : 0.35;
      if (owner) owner.stats.hits++;
      if (p.carry.length) { dropPresent(room, p, p.carry.pop()); if (b.power) while (p.carry.length) dropPresent(room, p, p.carry.pop(), 50); }
      io.to(room.code).emit('fx', { t: 'hit', x: p.x, y: p.y, id: p.id }); break;
    }
  }
  g.balls = g.balls.filter(b => !b.dead);
  santaStep(room, players);
  if (g.tick % SEND_EVERY === 0) io.to(room.code).volatile.emit('snap', snapshot(room, players));
}

function visibleTo(s, p) {
  const d = dist(s, p); if (p.caught > 0) return false;
  if (p.inv > 0 && d > 70) return false;
  if (M.bushes.some(b => inRect(p, b)) && d > 90) return false;      // hiding in a bush
  if (d > DETECT_R) return false;
  return hasLOS(s, p);
}
const DETECT_R = +process.env.SANTA_DETECT_RADIUS || 340;
function santaStep(room, players) {
  const g = room.game, s = g.santa; s.catchCd = Math.max(0, s.catchCd - TICK);
  const seen = players.filter(p => visibleTo(s, p)).sort((a, b) => dist(s, a) - dist(s, b));
  const go = (tgt, speed) => {
    s.pathT -= TICK; if (s.pathT <= 0 || !s.next) { s.next = hasLOS(s, tgt) && dist(s, tgt) < 120 ? tgt : pathNext(s, tgt); s.pathT = 0.2; }
    const dx = s.next.x - s.x, dy = s.next.y - s.y, d = Math.hypot(dx, dy) || 1;
    if (d > 4) { s.x += dx / d * speed * TICK; s.y += dy / d * speed * TICK; if (Math.abs(dx) > 2) s.face = dx > 0 ? 1 : -1; }
    moveCollide(s, 22, 0);
  };
  const changed = st => { if (s.state !== st) { s.state = st; io.to(room.code).emit('fx', { t: 'santa', s: st, x: s.x, y: s.y }); } };
  switch (s.state) {
    case 'patrol': {
      const wp = { x: M.santaPatrol[s.wp][0], y: M.santaPatrol[s.wp][1] }; go(wp, 110); s.wpT = (s.wpT || 0) + TICK;
      if (dist(s, wp) < 40 || s.wpT > 14) { s.wpT = 0; s.wp = (s.wp + 1) % M.santaPatrol.length; s.idleT = rnd(1, 2.5); s.next = null; changed('idle'); }
      if (seen.length) { s.target = seen[0].id; s.detectT = 0.5; changed('detect'); }
      break; }
    case 'idle': s.idleT -= TICK; if (seen.length) { s.target = seen[0].id; s.detectT = 0.5; changed('detect'); } else if (s.idleT <= 0) changed('patrol'); break;
    case 'detect': s.detectT -= TICK; // brief "?!" moment before chase
      if (!seen.length) { changed('return'); break; }
      if (s.detectT <= 0) { s.target = seen[0].id; s.loseT = 0; changed('chase'); } break;
    case 'chase': {
      const t = room.players.get(s.target); const vis = t && seen.includes(t);
      if (vis) { s.lastSeen = { x: t.x, y: t.y }; s.loseT = 0; } else s.loseT += TICK;
      if (!vis && seen.length) { s.target = seen[0].id; s.loseT = 0; }
      const tgt = vis ? t : s.lastSeen; if (!tgt) { changed('return'); break; }
      go(tgt, 205);
      if (!vis && (s.loseT > 2.5 || dist(s, s.lastSeen) < 30)) { changed('return'); break; } // lost sight
      if (vis && dist(s, t) < 44 && s.catchCd <= 0) { s.state = 'catch'; s.catchT = 1.0; catchPlayer(room, t); io.to(room.code).emit('fx', { t: 'santa', s: 'catch', x: s.x, y: s.y }); }
      break; }
    case 'catch': s.catchT -= TICK; if (s.catchT <= 0) { s.catchCd = 1; changed('return'); } break;
    case 'return': { const wp = { x: M.santaPatrol[s.wp][0], y: M.santaPatrol[s.wp][1] }; go(wp, 130);
      if (seen.length) { s.target = seen[0].id; s.detectT = 0.4; changed('detect'); } else if (dist(s, wp) < 60) { s.next = null; changed('patrol'); } break; }
  }
}
function catchPlayer(room, p) {
  dropAll(room, p); p.caught = 3.5; p.stats.caught++; p.in.mx = p.in.my = 0;
  io.to(room.code).emit('fx', { t: 'caught', x: p.x, y: p.y, id: p.id });
}
function snapshot(room, players) {
  const g = room.game, s = g.santa;
  return { t: Date.now(), time: Math.ceil(g.time), score: g.score, stash: g.stash,
    p: players.map(p => ({ id: p.id, seq: p.seq, x: Math.round(p.x), y: Math.round(p.y), vx: Math.round(p.vx), vy: Math.round(p.vy), f: p.face, z: +p.z.toFixed(2), c: p.carry.length,
      sh: +p.shield.toFixed(1), sp: +p.speed.toFixed(1), pw: +p.power.toFixed(1), iv: +p.inv.toFixed(1), sj: +p.sj.toFixed(1), cg: +p.caught.toFixed(1), st: p.stun > 0 ? 1 : 0, dc: p.dc ? 1 : 0,
      inv: p.inventory, e: p.emote, dd: p.dashT > 0 ? 1 : 0, cd: +p.throwCd.toFixed(2), dcd: +p.dashCd.toFixed(1), sc: p.stats.score })),
    santa: { x: Math.round(s.x), y: Math.round(s.y), f: s.face, s: s.state },
    balls: g.balls.map(b => ({ id: b.id, x: Math.round(b.x), y: Math.round(b.y), pw: b.power ? 1 : 0 })),
    pr: g.presents.filter(x => x.alive).map(x => ({ id: x.id, x: x.x, y: x.y, k: x.kind })),
    pu: g.pups.filter(u => u.type).map(u => ({ id: u.id, x: u.x, y: u.y, k: u.type })) };
}
function endGame(room) {
  const g = room.game; if (g.ended) return; g.ended = true; room.phase = 'results'; clearInterval(room.loop);
  const winner = g.score.red === g.score.green ? 'draw' : g.score.red > g.score.green ? 'red' : 'green';
  const ranks = [...room.players.values()].map(p => ({ id: p.id, name: p.name, team: p.team, ...p.stats })).sort((a, b) => b.score - a.score || b.stolen - a.stolen);
  io.to(room.code).emit('results', { winner, score: g.score, ranks }); emitLobby(room);
}
const os = require('os');
server.listen(PORT, '0.0.0.0', () => {
  console.log(`STEAL THE PRESENTS running on http://localhost:${PORT}`);
  for (const list of Object.values(os.networkInterfaces()))
    for (const i of list)
      if (i.family === 'IPv4' && !i.internal)
        console.log(`  LAN: http://${i.address}:${PORT}   <- open this on your other devices`);
});
module.exports = { server, io, _t: { rooms, hasLOS, visibleTo, M } };
