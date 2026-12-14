import { QUALITY_PRESETS } from "./config.js";

const home = document.getElementById("home");
const nameInput = document.getElementById("nameInput");
const codeInput = document.getElementById("codeInput");
const homeMsg = document.getElementById("homeMsg");
const roomTag = document.getElementById("roomTag");
const qualityBtn = document.getElementById("qualityBtn");
const qualityOpts = Array.from(document.querySelectorAll(".qopt"));
const perfStatsEl = document.getElementById("perfStats");
const hud = document.getElementById("hud");
const center = document.getElementById("center");
const board = document.getElementById("board");
const minimap = document.getElementById("minimap");
const mmCtx = minimap.getContext("2d");
export const hintEl = document.getElementById("hint");

const mmss = (s) => Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
let showPerf = false;
let prevPhase = "lobby";
let goBannerUntil = 0;

// Cached offscreen static backdrop for the minimap
let mapBackdrop = null;
let cachedMapRef = null;

function ensureMinimapBackdrop(map) {
  if (!map || (mapBackdrop && cachedMapRef === map)) return;
  cachedMapRef = map;
  mapBackdrop = document.createElement("canvas");
  mapBackdrop.width = minimap.width;
  mapBackdrop.height = minimap.height;
  const ctx = mapBackdrop.getContext("2d");
  const sx = minimap.width / map.width;
  const sy = minimap.height / map.height;

  ctx.fillStyle = "#102133";
  ctx.fillRect(0, 0, minimap.width, minimap.height);

  // Roads
  ctx.strokeStyle = "rgba(170, 196, 224, 0.25)";
  ctx.lineCap = "round";
  for (const p of map.paths || []) {
    ctx.lineWidth = Math.max(2, p.width * sx);
    ctx.beginPath();
    ctx.moveTo(p.x1 * sx, p.y1 * sy);
    ctx.lineTo(p.x2 * sx, p.y2 * sy);
    ctx.stroke();
  }

  // Frozen lake
  if (map.lake) {
    ctx.fillStyle = "rgba(88, 165, 224, 0.55)";
    ctx.beginPath();
    ctx.ellipse(
      map.lake.x * sx,
      map.lake.y * sy,
      map.lake.rx * sx,
      map.lake.ry * sy,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }

  // Buildings & landmarks
  for (const b of map.buildings || []) {
    ctx.fillStyle =
      b.type === "church"
        ? "#b7c9db"
        : b.type === "mill"
        ? "#d1a878"
        : "rgba(140, 162, 186, 0.65)";
    ctx.fillRect(b.x * sx, b.y * sy, Math.max(2, b.w * sx), Math.max(2, b.h * sy));
  }
  for (const lm of map.landmarks || []) {
    if (lm.type === "well") {
      ctx.fillStyle = "#95b0ca";
      ctx.beginPath();
      ctx.arc(lm.x * sx, lm.y * sy, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function updateMinimap(map, gs, me, yaw, lastPulseMs) {
  if (!gs || !map) {
    minimap.style.display = "none";
    return;
  }
  const ph = gs.s[0];
  const visible = ph === "intro" || ph === "countdown" || ph === "playing" || ph === "round_end";
  minimap.style.display = visible ? "block" : "none";
  if (!visible) return;

  ensureMinimapBackdrop(map);
  mmCtx.clearRect(0, 0, minimap.width, minimap.height);
  mmCtx.drawImage(mapBackdrop, 0, 0);

  const sx = minimap.width / map.width;
  const sy = minimap.height / map.height;
  const now = performance.now();

  // Search zone circle (when unheld)
  const [gx, gy, holderId] = gs.g;
  if (ph === "playing" && !holderId && gs.z) {
    const [zx, zy, zr] = gs.z;
    const pulse = 0.55 + Math.sin(now * 0.005) * 0.25;
    mmCtx.fillStyle = "rgba(72, 232, 184, 0.16)";
    mmCtx.strokeStyle = `rgba(88, 245, 196, ${pulse})`;
    mmCtx.lineWidth = 1.6;
    mmCtx.beginPath();
    mmCtx.arc(zx * sx, zy * sy, zr * sx, 0, Math.PI * 2);
    mmCtx.fill();
    mmCtx.stroke();
  }

  // Exact gift marker ONLY if revealed or held
  if (ph === "playing" && gx !== null && gy !== null) {
    mmCtx.fillStyle = "#ffd64f";
    mmCtx.strokeStyle = "#ffffff";
    mmCtx.lineWidth = 1;
    mmCtx.beginPath();
    mmCtx.arc(gx * sx, gy * sy, holderId ? 3.5 : 4, 0, Math.PI * 2);
    mmCtx.fill();
    mmCtx.stroke();
  }

  // Periodic holder pulse ping ring on minimap
  if (ph === "playing" && holderId && gs.pu && lastPulseMs > 0) {
    const age = (now - lastPulseMs) / 1000;
    if (age >= 0 && age < 4.0) {
      const u = age / 4.0;
      mmCtx.strokeStyle = `rgba(255, 222, 96, ${1 - u})`;
      mmCtx.lineWidth = 2;
      mmCtx.beginPath();
      mmCtx.arc(gs.pu[1] * sx, gs.pu[2] * sy, 4 + u * 26, 0, Math.PI * 2);
      mmCtx.stroke();
    }
  }

  // Own position & facing direction ONLY (never draw other players)
  const self = gs.p.find((r) => r[0] === me);
  if (self) {
    const px = self[1] * sx;
    const py = self[2] * sy;
    const dirAngle = Math.atan2(-Math.cos(yaw), -Math.sin(yaw));
    mmCtx.save();
    mmCtx.translate(px, py);
    mmCtx.rotate(dirAngle);
    mmCtx.fillStyle = "#ff5964";
    mmCtx.strokeStyle = "#ffffff";
    mmCtx.lineWidth = 1.2;
    mmCtx.beginPath();
    mmCtx.moveTo(6, 0);
    mmCtx.lineTo(-4, -3.5);
    mmCtx.lineTo(-2.5, 0);
    mmCtx.lineTo(-4, 3.5);
    mmCtx.closePath();
    mmCtx.fill();
    mmCtx.stroke();
    mmCtx.restore();
  }
}

export function syncQualityUI(q) {
  const label = QUALITY_PRESETS[q]?.label || "Medium";
  qualityBtn.textContent = `Quality: ${label}`;
  for (const btn of qualityOpts) {
    btn.classList.toggle("active", btn.dataset.q === q);
  }
}

export function initUI({ initialRoom, initialQuality, onQualityChange, onEnter }) {
  nameInput.value = localStorage.getItem("name") || "";
  codeInput.value = initialRoom || "";
  syncQualityUI(initialQuality);

  const cycleOrder = ["low", "medium", "high"];
  let currentQ = initialQuality;

  function selectQuality(q) {
    currentQ = onQualityChange(q);
    syncQualityUI(currentQ);
  }

  for (const btn of qualityOpts) {
    btn.onclick = () => selectQuality(btn.dataset.q);
  }
  qualityBtn.onclick = (e) => {
    e.stopPropagation();
    const next = cycleOrder[(cycleOrder.indexOf(currentQ) + 1) % cycleOrder.length];
    selectQuality(next);
  };

  addEventListener("keydown", (e) => {
    if (e.code === "F3") {
      e.preventDefault();
      showPerf = !showPerf;
      perfStatsEl.style.display = showPerf ? "block" : "none";
    }
  });

  function enter(create) {
    const name = nameInput.value.trim() || "Player";
    localStorage.setItem("name", name);
    const code = codeInput.value.trim().toUpperCase();
    if (!create && code.length !== 4) {
      homeMsg.textContent = "Enter the 4-letter room code.";
      return;
    }
    homeMsg.textContent = "";
    home.style.display = "none";
    onEnter({ name, create, roomCode: code });
  }

  document.getElementById("createBtn").onclick = () => enter(true);
  document.getElementById("joinBtn").onclick = () => enter(false);
  nameInput.addEventListener("keydown", (e) => {
    e.stopPropagation();
    if (e.code === "Enter") codeInput.focus();
  });
  codeInput.addEventListener("keydown", (e) => {
    e.stopPropagation();
    if (e.code === "Enter") enter(false);
  });
  document.getElementById("howBtn").onclick = () => {
    const h = document.getElementById("how");
    h.style.display = h.style.display === "block" ? "none" : "block";
  };
}

export function updatePerfStats(fps, stats) {
  if (!showPerf) return;
  perfStatsEl.textContent = `${Math.round(fps)} fps | calls: ${stats.calls} | tris: ${stats.triangles} | ${stats.quality}`;
}

export function showError(msg) {
  roomTag.textContent = "";
  homeMsg.textContent = msg;
  home.style.display = "flex";
  document.exitPointerLock();
}

export function showRoom(room) {
  roomTag.textContent = "Room: " + room;
}

export function updateHUD(gs, me, room, playing, offline, onIntroStart) {
  let phase = "lobby";
  if (gs) {
    const [gx, , holderId] = gs.g;
    const [ph, round, total, left, msg, scoreList] = gs.s;
    const isHost = gs.h === me;
    phase = ph;

    if (ph === "intro" && prevPhase !== "intro" && onIntroStart) {
      onIntroStart();
    }
    if (ph === "playing" && prevPhase === "countdown") {
      goBannerUntil = performance.now() + 1400;
    }
    prevPhase = ph;

    const holderName = (gs.p.find((r) => r[0] === holderId) || [])[3];
    let giftLine;
    if (holderId === me) {
      giftLine = "YOU have the gift! Run!";
    } else if (holderId) {
      giftLine = holderName + " has the gift! Chase them!";
    } else if (gx !== null) {
      giftLine = gs.z ? "The gift is right nearby! Grab it!" : "Gift location revealed! Grab it!";
    } else {
      giftLine = "Search inside the aurora zone!";
    }
    hud.textContent =
      ph === "playing"
        ? `Round ${round}/${total}  ·  ${mmss(left)}\n${giftLine}`
        : ph === "intro"
        ? `Round ${round}/${total}  ·  Watch Santa's sleigh!`
        : "";

    if (ph === "lobby") {
      center.textContent =
        `Room ${room}\n` +
        (isHost ? "Press Enter to start" : "Waiting for the host to start...");
    } else if (ph === "intro") {
      center.textContent = `Round ${round}\nWatch the sky!`;
    } else if (ph === "countdown") {
      center.textContent = `Get ready!\n${Math.max(1, left)}`;
    } else if (ph === "playing" && performance.now() < goBannerUntil) {
      center.textContent = "GO!";
    } else if (ph === "round_end") {
      center.textContent =
        msg + `\n${round >= total ? "Final results" : "Next round"} in ${Math.max(1, left)}`;
    } else if (ph === "game_over") {
      const top = scoreList[0];
      const tie = scoreList[1] && top && scoreList[1][1] === top[1];
      center.textContent =
        (!top ? "" : tie ? "It's a tie!" : `${top[0]} wins!`) +
        (isHost ? "\nPress Enter to play again" : "\nWaiting for the host...");
    } else {
      center.textContent = "";
    }

    board.textContent =
      "Scores\n" +
      scoreList.map(([n, p, id]) => `${id === me ? "▶ " : ""}${n}: ${p}`).join("\n");
  }
  if (playing && offline) {
    center.textContent = "Connection lost\nReconnecting...";
  }
  return phase;
}
