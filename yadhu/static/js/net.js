import { INTERP_MS } from "./config.js";

const token =
  sessionStorage.getItem("token") ||
  (Math.random().toString(36).slice(2) + Date.now().toString(36));
sessionStorage.setItem("token", token);

let currentName = "Player";
let room = sessionStorage.getItem("room") || "";
let wantCreate = false;
let ws = { readyState: 0 };
let offline = true;
let playing = false;
let me = null;
let lastSent = "";
const snaps = [];

let handlers = {
  onInit: () => {},
  onError: () => {},
};

function openSocket() {
  const proto = location.protocol === "https:" ? "wss" : "ws";
  const q = wantCreate ? "&create=1" : "&room=" + encodeURIComponent(room);
  ws = new WebSocket(
    `${proto}://${location.host}/ws?name=${encodeURIComponent(currentName)}&token=${token}${q}`
  );
  ws.onopen = () => {
    offline = false;
    lastSent = "";
  };
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.error) {
      playing = false;
      room = "";
      sessionStorage.removeItem("room");
      handlers.onError(m.error);
      return;
    }
    if (m.you) {
      me = m.you;
      room = m.room;
      wantCreate = false;
      sessionStorage.setItem("room", room);
      handlers.onInit(m);
      return;
    }
    snaps.push({
      t: performance.now(),
      p: m.p,
      g: m.g,
      s: m.s,
      h: m.h,
      sl: m.sl || null,
      z: m.z || null,
      pu: m.pu || null,
    });
    if (snaps.length > 30) snaps.shift();
  };
  ws.onclose = () => {
    offline = true;
    if (playing) setTimeout(openSocket, 1000);
  };
}

export function connect({ name, create, roomCode, onInit, onError }) {
  currentName = name;
  wantCreate = create;
  if (!create) room = roomCode;
  if (onInit) handlers.onInit = onInit;
  if (onError) handlers.onError = onError;
  playing = true;
  openSocket();
}

export function sendStart() {
  if (ws.readyState === 1) {
    ws.send(JSON.stringify({ start: 1 }));
  }
}

export function sendMove(dx, dz) {
  const s = JSON.stringify({ dx: +dx.toFixed(2), dy: +dz.toFixed(2) });
  if (s !== lastSent && ws.readyState === 1) {
    ws.send(s);
    lastSent = s;
  }
}

export function samplePlayers() {
  if (!snaps.length) return [];
  const rt = performance.now() - INTERP_MS;
  let a = snaps[0];
  let b = snaps[0];
  for (let i = 0; i < snaps.length; i++) {
    if (snaps[i].t <= rt) {
      a = snaps[i];
      b = snaps[i + 1] || snaps[i];
    }
  }
  const k = b.t === a.t ? 0 : Math.min(1, Math.max(0, (rt - a.t) / (b.t - a.t)));
  const prev = new Map(a.p.map((r) => [r[0], r]));
  return b.p.map(([id, x, y, n, c]) => {
    const q = prev.get(id);
    return {
      id,
      name: n,
      color: c,
      x: q ? q[1] + (x - q[1]) * k : x,
      z: q ? q[2] + (y - q[2]) * k : y,
    };
  });
}

export function latestSnapshot() {
  return snaps.length ? snaps[snaps.length - 1] : null;
}

export function getSessionState() {
  return { me, room, playing, offline, wsReady: ws.readyState === 1 };
}
