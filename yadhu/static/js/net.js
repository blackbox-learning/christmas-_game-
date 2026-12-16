import { INTERP_MS, PHYSICS } from "./config.js";

const token =
  sessionStorage.getItem("token") ||
  (Math.random().toString(36).slice(2) + Date.now().toString(36));
sessionStorage.setItem("token", token);

const urlParams = new URLSearchParams(location.search);
const rawInvite = (urlParams.get("room") || "").trim().toUpperCase().slice(0, 4);
const inviteRoom = /^[A-Z2-9]{4}$/.test(rawInvite) ? rawInvite : "";

let currentName = "Player";
let room = inviteRoom || sessionStorage.getItem("room") || "";
let wantCreate = false;
let selectedMode = "team";
let ws = { readyState: 0 };
let offline = true;
let playing = false;
let me = null;
let lastSentKey = "";
let pingMs = null;
let inputSeq = 0;
let lastAckSeq = 0;

const snaps = [];
const pendingInputs = [];
const smoothRemote = new Map();
let prevSnapAt = 0;
let ewmaJitter = 0;

// Client-side predicted state for local player
const pred = {
  ready: false,
  x: 0,
  y: 0,
  vx: 0,
  vy: 0,
  errX: 0,
  errY: 0,
  lastPhase: "",
};

let mapDataRef = null;
let localBoxes = [];
let localCircles = [];

export function setCollisionMap(map) {
  mapDataRef = map;
  localBoxes = [];
  localCircles = [];
  if (!map) return;
  for (const b of map.buildings || []) {
    localBoxes.push({ x: b.x, y: b.y, w: b.w, h: b.h });
  }
  for (const w of map.walls || []) {
    localBoxes.push({ x: w.x, y: w.y, w: w.w, h: w.h });
  }
  for (const lm of map.landmarks || []) {
    localCircles.push({ x: lm.x, y: lm.y, r: lm.r });
  }
  for (const rk of map.rocks || []) {
    localCircles.push({ x: rk.x, y: rk.y, r: rk.r });
  }
  for (const bf of map.bonfires || []) {
    localCircles.push({ x: bf.x, y: bf.y, r: bf.collideR || 22 });
  }
  for (const tr of map.trees || []) {
    localCircles.push({ x: tr.x, y: tr.y, r: Math.min(tr.r, 7.5) });
  }
}

function isOnLakeLocal(x, y) {
  if (!mapDataRef || !mapDataRef.lake) return false;
  const { x: lx, y: ly, rx, ry } = mapDataRef.lake;
  const dx = (x - lx) / rx;
  const dy = (y - ly) / ry;
  return dx * dx + dy * dy <= 1.0;
}

function inSnowdriftLocal(x, y) {
  if (!mapDataRef) return false;
  for (const s of mapDataRef.snowdrifts || []) {
    if (Math.hypot(x - s.x, y - s.y) <= s.r) return true;
  }
  return false;
}

function resolveLocalCollisions(state) {
  if (!mapDataRef) return;
  const R = PHYSICS.playerRadius;
  const b = mapDataRef.bounds || {
    minX: 0,
    minY: 0,
    maxX: mapDataRef.width,
    maxY: mapDataRef.height,
  };
  for (let pass = 0; pass < 2; pass++) {
    state.x = Math.min(b.maxX - R, Math.max(b.minX + R, state.x));
    state.y = Math.min(b.maxY - R, Math.max(b.minY + R, state.y));
    for (let i = 0; i < localBoxes.length; i++) {
      const box = localBoxes[i];
      if (
        state.x + R < box.x ||
        state.x - R > box.x + box.w ||
        state.y + R < box.y ||
        state.y - R > box.y + box.h
      ) {
        continue;
      }
      const cx = Math.min(Math.max(state.x, box.x), box.x + box.w);
      const cy = Math.min(Math.max(state.y, box.y), box.y + box.h);
      const dx = state.x - cx;
      const dy = state.y - cy;
      const d = Math.hypot(dx, dy);
      if (d < R && d > 1e-6) {
        state.x += (dx / d) * (R - d);
        state.y += (dy / d) * (R - d);
      }
    }
    for (let i = 0; i < localCircles.length; i++) {
      const c = localCircles[i];
      const minD = R + c.r;
      const dx = state.x - c.x;
      const dy = state.y - c.y;
      const d = Math.hypot(dx, dy);
      if (d < minD && d > 1e-6) {
        state.x += (dx / d) * (minD - d);
        state.y += (dy / d) * (minD - d);
      }
    }
  }
  state.x = Math.min(b.maxX - R, Math.max(b.minX + R, state.x));
  state.y = Math.min(b.maxY - R, Math.max(b.minY + R, state.y));
}

function stepPhysics(state, dx, dy, sprint, dt, isHolder, hasBoost, isChilled, mode = "krampus", carry = 0) {
  const onIce = isOnLakeLocal(state.x, state.y);
  const inDrift = inSnowdriftLocal(state.x, state.y);

  let speed = PHYSICS.speed;
  if (mode === "team") {
    speed *= PHYSICS.teamKartSpeedMult;
    if (carry > 0) speed *= Math.pow(PHYSICS.teamKartCarrySlow, carry);
  }
  if (isHolder) speed *= PHYSICS.holderSlow;
  else if (sprint) speed *= PHYSICS.sprintMult;
  if (inDrift) speed *= PHYSICS.snowdriftSlow;
  if (onIce) speed *= PHYSICS.iceSpeedMult;
  if (hasBoost) speed *= PHYSICS.boostMult;
  if (isChilled) speed *= PHYSICS.snowballSlowMult;

  const tvx = dx * speed;
  const tvy = dy * speed;
  if (onIce) {
    const alpha = Math.min(1, dt * PHYSICS.iceAccel);
    state.vx += (tvx - state.vx) * alpha;
    state.vy += (tvy - state.vy) * alpha;
  } else {
    state.vx = tvx;
    state.vy = tvy;
  }
  state.x += state.vx * dt;
  state.y += state.vy * dt;
  resolveLocalCollisions(state);
}

let handlers = {
  onInit: () => {},
  onError: () => {},
  onLeave: () => {},
};

function reconcile(snap) {
  const self = snap.p.find((r) => r[0] === me);
  const ph = snap.s[0];
  const meMeta = snap.me;
  if (!self || !meMeta) {
    pred.ready = false;
    return;
  }

  const [ackSeq, stamina, isSpec, , boosted, stunned, , , chilled, dashing, , slipping] = meMeta;
  lastAckSeq = ackSeq;

  // Drop inputs already processed by server
  while (pendingInputs.length && pendingInputs[0].seq <= ackSeq) {
    pendingInputs.shift();
  }

  if (
    !pred.ready ||
    ph !== pred.lastPhase ||
    ph === "intro" ||
    ph === "countdown" ||
    ph === "round_end" ||
    isSpec ||
    stunned ||
    dashing ||
    slipping
  ) {
    pred.x = self[1];
    pred.y = self[2];
    pred.vx = 0;
    pred.vy = 0;
    pred.errX = 0;
    pred.errY = 0;
    pred.ready = true;
    pred.lastPhase = ph;
    pendingInputs.length = 0;
    return;
  }
  pred.lastPhase = ph;

  // Replay unacknowledged local steps from authoritative position
  const sim = { x: self[1], y: self[2], vx: pred.vx, vy: pred.vy };
  const mode = snap.m || "krampus";
  const isHolder = mode !== "team" && snap.g[2] === me;
  const carry = meMeta[12] || 0;
  for (let i = 0; i < pendingInputs.length; i++) {
    const inp = pendingInputs[i];
    const canSprint = inp.sprint && !isHolder && stamina > 2;
    stepPhysics(sim, inp.dx, inp.dy, canSprint, inp.dt, isHolder, Boolean(boosted), Boolean(chilled), mode, carry);
  }

  const dx = sim.x - pred.x;
  const dy = sim.y - pred.y;
  const errDist = Math.hypot(dx, dy);
  if (errDist > 140) {
    pred.x = sim.x;
    pred.y = sim.y;
    pred.errX = 0;
    pred.errY = 0;
  } else if (errDist > 1.5) {
    // Smooth reconciliation offset prevents visual snapping
    pred.errX += pred.x - sim.x;
    pred.errY += pred.y - sim.y;
    pred.x = sim.x;
    pred.y = sim.y;
  }
}

let pingTimer = null;

function openSocket() {
  const proto = location.protocol === "https:" ? "wss" : "ws";
  const q = wantCreate
    ? `&create=1&mode=${encodeURIComponent(selectedMode)}`
    : "&room=" + encodeURIComponent(room);
  ws = new WebSocket(
    `${proto}://${location.host}/ws?name=${encodeURIComponent(currentName)}&token=${token}${q}`
  );
  ws.onopen = () => {
    offline = false;
    lastSentKey = "";
    pingMs = null;
    if (pingTimer) clearInterval(pingTimer);
    pingTimer = setInterval(() => {
      if (ws.readyState === 1) {
        ws.send(JSON.stringify({ ping: performance.now() }));
      }
    }, 2000);
    ws.send(JSON.stringify({ ping: performance.now() }));
  };
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.pong !== undefined) {
      pingMs = Math.max(0, Math.round(performance.now() - m.pong));
      return;
    }
    if (m.error) {
      playing = false;
      room = "";
      sessionStorage.removeItem("room");
      if (pingTimer) clearInterval(pingTimer);
      handlers.onError(m.error);
      return;
    }
    if (m.you) {
      me = m.you;
      room = m.room;
      wantCreate = false;
      pred.ready = false;
      snaps.length = 0;
      pendingInputs.length = 0;
      smoothRemote.clear();
      prevSnapAt = 0;
      ewmaJitter = 0;
      sessionStorage.setItem("room", room);
      handlers.onInit(m);
      return;
    }
    const recvAt = performance.now();
    if (prevSnapAt > 0) {
      const gap = recvAt - prevSnapAt;
      const excess = Math.max(0, Math.min(250, gap - 50));
      ewmaJitter = ewmaJitter * 0.85 + excess * 0.15;
    }
    prevSnapAt = recvAt;
    const snap = {
      t: recvAt,
      m: m.m || "krampus",
      p: m.p,
      g: m.g,
      s: m.s,
      h: m.h,
      ts: m.ts || null,
      rts: m.rts || null,
      tb: m.tb || null,
      tg: m.tg || null,
      wc: m.wc || null,
      fb: m.fb !== undefined ? m.fb : null,
      b: m.b || null,
      k: m.k || null,
      sh: m.sh || null,
      sb: m.sb || null,
      bg: m.bg || null,
      ne: m.ne || null,
      ev: m.ev || null,
      me: m.me || null,
      sl: m.sl || null,
      z: m.z || null,
      pu: m.pu || null,
    };
    snaps.push(snap);
    if (snaps.length > 30) snaps.shift();
    reconcile(snap);
  };
  ws.onclose = () => {
    offline = true;
    if (pingTimer) {
      clearInterval(pingTimer);
      pingTimer = null;
    }
    if (playing) setTimeout(openSocket, 1000);
  };
}

export function connect({ name, create, roomCode, mode, onInit, onError, onLeave }) {
  currentName = name;
  wantCreate = create;
  if (mode) selectedMode = mode;
  if (!create) room = roomCode;
  if (onInit) handlers.onInit = onInit;
  if (onError) handlers.onError = onError;
  if (onLeave) handlers.onLeave = onLeave;
  playing = true;
  openSocket();
}

export function leaveRoom() {
  playing = false;
  room = "";
  me = null;
  pred.ready = false;
  snaps.length = 0;
  pendingInputs.length = 0;
  smoothRemote.clear();
  sessionStorage.removeItem("room");
  if (pingTimer) {
    clearInterval(pingTimer);
    pingTimer = null;
  }
  if (ws && ws.readyState === 1) {
    try {
      ws.send(JSON.stringify({ leave: 1 }));
      ws.close();
    } catch {}
  }
  handlers.onLeave();
}

export function sendStart() {
  if (ws.readyState === 1) {
    ws.send(JSON.stringify({ start: 1 }));
  }
}

export function sendMove(dx, dz, sprint) {
  const key = `${dx.toFixed(2)},${dz.toFixed(2)},${sprint ? 1 : 0}`;
  const moving = dx !== 0 || dz !== 0;
  if ((key !== lastSentKey || moving) && ws.readyState === 1) {
    inputSeq += 1;
    ws.send(
      JSON.stringify({
        seq: inputSeq,
        dx: +dx.toFixed(2),
        dy: +dz.toFixed(2),
        sprint: sprint ? 1 : 0,
      })
    );
    lastSentKey = key;
  }
}

export function sendDash(dx, dz) {
  if (ws.readyState === 1) {
    ws.send(JSON.stringify({ dash: 1, dx: +dx.toFixed(2), dy: +dz.toFixed(2) }));
  }
}

export function sendThrow(tx, tz) {
  if (ws.readyState === 1) {
    ws.send(JSON.stringify({ throw: 1, tx: +tx.toFixed(2), ty: +tz.toFixed(2) }));
  }
}

export function stepLocalPrediction(dx, dz, sprint, dt) {
  const gs = latestSnapshot();
  if (!gs || !pred.ready || !gs.me) return;
  const ph = gs.s[0];
  const [, stamina, isSpec, , boosted, stunned, , , chilled, dashing, , slipping] = gs.me;
  if (ph === "intro" || ph === "countdown" || ph === "round_end" || isSpec || stunned || dashing || slipping) {
    return;
  }
  const mode = gs.m || "krampus";
  const isHolder = mode !== "team" && gs.g[2] === me;
  const carry = gs.me[12] || 0;
  const canSprint = sprint && !isHolder && stamina > 2;
  stepPhysics(pred, dx, dz, canSprint, dt, isHolder, Boolean(boosted), Boolean(chilled), mode, carry);
  pendingInputs.push({ seq: inputSeq, dx, dy: dz, sprint: canSprint, dt });
  if (pendingInputs.length > 60) pendingInputs.shift();

  // Decay visual reconciliation error smoothly
  const decay = Math.max(0, 1 - dt * 14);
  pred.errX *= decay;
  pred.errY *= decay;
}

export function samplePlayers(dt = 0.016) {
  if (!snaps.length) return [];
  const delay = Math.min(250, Math.max(INTERP_MS, 110 + ewmaJitter * 2.0));
  const rt = performance.now() - delay;
  let a = snaps[0];
  let b = snaps[0];
  for (let i = 0; i < snaps.length; i++) {
    if (snaps[i].t <= rt) {
      a = snaps[i];
      b = snaps[i + 1] || snaps[i];
    }
  }

  let k = 0;
  let extrap = false;
  if (b.t > a.t) {
    k = Math.min(1, Math.max(0, (rt - a.t) / (b.t - a.t)));
  } else if (snaps.length >= 2 && rt > b.t) {
    // Brief internet packet hiccup: extrapolate gently up to 160ms using latest velocity
    a = snaps[snaps.length - 2];
    b = snaps[snaps.length - 1];
    const dtSnap = Math.max(16, b.t - a.t);
    const over = Math.min(160, rt - b.t);
    k = 1 + over / dtSnap;
    extrap = true;
  }

  const prev = new Map(a.p.map((r) => [r[0], r]));
  const seenRemote = new Set();
  const res = b.p.map(([id, x, y, n, c, flags, team, carry, hp]) => {
    if (id === me && pred.ready) {
      return {
        id,
        name: n,
        color: c,
        flags: flags || 0,
        team: team || 0,
        carry: carry || 0,
        hp: hp !== undefined ? hp : 100,
        x: pred.x + pred.errX,
        z: pred.y + pred.errY,
      };
    }
    seenRemote.add(id);
    const q = prev.get(id);
    let tx = q ? q[1] + (x - q[1]) * k : x;
    let tz = q ? q[2] + (y - q[2]) * k : y;
    if (extrap && q && Math.hypot(x - q[1], y - q[2]) > 180) {
      // Never extrapolate across a portal warp or round respawn
      tx = x;
      tz = y;
    }
    let sm = smoothRemote.get(id);
    if (!sm || Math.hypot(tx - sm.x, tz - sm.z) > 180) {
      sm = { x: tx, z: tz };
      smoothRemote.set(id, sm);
    } else {
      const alpha = Math.min(1, dt * 18);
      sm.x += (tx - sm.x) * alpha;
      sm.z += (tz - sm.z) * alpha;
    }
    return {
      id,
      name: n,
      color: c,
      flags: flags || 0,
      team: team || 0,
      carry: carry || 0,
      hp: hp !== undefined ? hp : 100,
      x: sm.x,
      z: sm.z,
    };
  });
  for (const id of smoothRemote.keys()) {
    if (!seenRemote.has(id)) smoothRemote.delete(id);
  }
  return res;
}

export function latestSnapshot() {
  return snaps.length ? snaps[snaps.length - 1] : null;
}

export function getSessionState() {
  return {
    me,
    room,
    inviteRoom,
    playing,
    offline,
    pingMs,
    lastAckSeq,
    wsReady: ws.readyState === 1,
  };
}
