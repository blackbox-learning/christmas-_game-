import { QUALITY_PRESETS } from "./config.js";
import { renderQRToCanvas } from "../vendor/qrcode.js";

const home = document.getElementById("home");
const nameInput = document.getElementById("nameInput");
const codeInput = document.getElementById("codeInput");
const homeMsg = document.getElementById("homeMsg");
const topLeft = document.getElementById("topLeft");
const roomTag = document.getElementById("roomTag");
const pingTag = document.getElementById("pingTag");
const hud = document.getElementById("hud");
const nightBanner = document.getElementById("nightBanner");
const feedEl = document.getElementById("feed");
const center = document.getElementById("center");
const board = document.getElementById("board");
const staminaWrap = document.getElementById("staminaWrap");
const staminaFill = document.getElementById("staminaFill");
const staminaLabel = document.getElementById("staminaLabel");
const statusChips = document.getElementById("statusChips");
const specBanner = document.getElementById("specBanner");
const vignette = document.getElementById("vignette");
const flashOverlay = document.getElementById("flashOverlay");
const lobbyPanel = document.getElementById("lobbyPanel");
const lobbyCode = document.getElementById("lobbyCode");
const lobbyPlayers = document.getElementById("lobbyPlayers");
const lobbyHint = document.getElementById("lobbyHint");
const lobbyStartBtn = document.getElementById("lobbyStartBtn");
const roundPanel = document.getElementById("roundPanel");
const roundTitle = document.getElementById("roundTitle");
const roundMsg = document.getElementById("roundMsg");
const roundStatsBody = document.getElementById("roundStatsBody");
const roundCountdown = document.getElementById("roundCountdown");
const roundAgainBtn = document.getElementById("roundAgainBtn");
const settingsModal = document.getElementById("settingsModal");
const sensSlider = document.getElementById("sensSlider");
const invertChk = document.getElementById("invertChk");
const volSlider = document.getElementById("volSlider");
const muteChk = document.getElementById("muteChk");
const qualityOpts = Array.from(document.querySelectorAll(".qopt[data-q]"));
const skyOpts = Array.from(document.querySelectorAll(".sopt[data-sky]"));
const modeBtns = Array.from(document.querySelectorAll(".modeBtn"));
const perfStatsEl = document.getElementById("perfStats");
const minimap = document.getElementById("minimap");
const mmCtx = minimap.getContext("2d");
const lanBox = document.getElementById("lanBox");
const lanTitle = document.getElementById("lanTitle");
const lanUrlEl = document.getElementById("lanUrl");
const homeQr = document.getElementById("homeQr");
const copyLanBtn = document.getElementById("copyLanBtn");
const lobbyQr = document.getElementById("lobbyQr");
const lobbyInviteUrlEl = document.getElementById("lobbyInviteUrl");
const copyInviteBtn = document.getElementById("copyInviteBtn");
export const hintEl = document.getElementById("hint");

let activeRoomCode = "";
let shareBaseUrl = location.origin;
let homeShareUrl = location.origin;

const mmss = (s) => Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
let showPerf = false;
let prevPhase = "lobby";
let goBannerUntil = 0;
let flashAlpha = 0;
let flashColor = "#ffffff";
const feedItems = [];
let lastEventSeq = 0;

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

  ctx.fillStyle = "#0c1826";
  ctx.fillRect(0, 0, minimap.width, minimap.height);

  ctx.strokeStyle = "rgba(170, 196, 224, 0.24)";
  ctx.lineCap = "round";
  for (const p of map.paths || []) {
    ctx.lineWidth = Math.max(2, p.width * sx);
    ctx.beginPath();
    ctx.moveTo(p.x1 * sx, p.y1 * sy);
    ctx.lineTo(p.x2 * sx, p.y2 * sy);
    ctx.stroke();
  }

  if (map.lake) {
    ctx.fillStyle = "rgba(88, 165, 224, 0.52)";
    ctx.beginPath();
    ctx.ellipse(map.lake.x * sx, map.lake.y * sy, map.lake.rx * sx, map.lake.ry * sy, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const b of map.buildings || []) {
    ctx.fillStyle =
      b.type === "church"
        ? "#b7c9db"
        : b.type === "mill"
        ? "#d1a878"
        : "rgba(140, 162, 186, 0.65)";
    ctx.fillRect(b.x * sx, b.y * sy, Math.max(2, b.w * sx), Math.max(2, b.h * sy));
  }
  for (const bf of map.bonfires || []) {
    ctx.fillStyle = "#ff8a30";
    ctx.beginPath();
    ctx.arc(bf.x * sx, bf.y * sy, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const pt of map.portals || []) {
    ctx.strokeStyle = "#52d8ff";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(pt.x * sx, pt.y * sy, 3.2, 0, Math.PI * 2);
    ctx.stroke();
  }
}

export function updateMinimap(map, gs, me, yaw, lastPulseMs) {
  if (!gs || !map) {
    minimap.style.display = "none";
    return;
  }
  const ph = gs.s[0];
  const visible = ph === "intro" || ph === "countdown" || ph === "playing";
  minimap.style.display = visible ? "block" : "none";
  if (!visible) return;

  ensureMinimapBackdrop(map);
  mmCtx.clearRect(0, 0, minimap.width, minimap.height);
  mmCtx.drawImage(mapBackdrop, 0, 0);

  const sx = minimap.width / map.width;
  const sy = minimap.height / map.height;
  const now = performance.now();

  // Extraction Shrine marker on minimap
  if (ph === "playing" && gs.sh) {
    const [shx, shy, active] = gs.sh;
    mmCtx.strokeStyle = active ? "#45f5b8" : "#7890a8";
    mmCtx.lineWidth = active ? 2 : 1;
    mmCtx.beginPath();
    mmCtx.arc(shx * sx, shy * sy, active ? 5.5 + Math.sin(now * 0.008) * 1.5 : 4, 0, Math.PI * 2);
    mmCtx.stroke();
  }

  // Bonus presents on minimap
  if (ph === "playing" && gs.bg) {
    mmCtx.fillStyle = "#2ad67a";
    for (const [bx, by] of gs.bg) {
      mmCtx.fillRect(bx * sx - 2, by * sy - 2, 4, 4);
    }
  }

  // Ready Frost Boost markers
  if (ph === "playing" && gs.b && map.boosts) {
    for (let i = 0; i < map.boosts.length; i++) {
      if (!gs.b[i]) continue;
      mmCtx.fillStyle = "#4ef5c8";
      mmCtx.fillRect(map.boosts[i].x * sx - 1.5, map.boosts[i].y * sy - 1.5, 3, 3);
    }
  }

  // Team Bases & Multi-Gifts in Team Mode
  if (gs.m === "team" && gs.tb) {
    const colors = ["#ff4757", "#2ed573"];
    for (let i = 0; i < gs.tb.length; i++) {
      const [bx, by, br] = gs.tb[i];
      mmCtx.fillStyle = i === 0 ? "rgba(255,71,87,0.28)" : "rgba(46,213,115,0.28)";
      mmCtx.strokeStyle = colors[i];
      mmCtx.lineWidth = 2;
      mmCtx.beginPath();
      mmCtx.arc(bx * sx, by * sy, Math.max(5, br * sx), 0, Math.PI * 2);
      mmCtx.fill();
      mmCtx.stroke();
    }
    if (ph === "playing" && gs.tg) {
      mmCtx.fillStyle = "#ffd64f";
      mmCtx.strokeStyle = "#ffffff";
      mmCtx.lineWidth = 0.8;
      for (const [gx, gy] of gs.tg) {
        mmCtx.fillRect(gx * sx - 2.5, gy * sy - 2.5, 5, 5);
        mmCtx.strokeRect(gx * sx - 2.5, gy * sy - 2.5, 5, 5);
      }
    }
    if (ph === "playing" && gs.wc) {
      mmCtx.fillStyle = "#b975ff";
      for (const [cx, cy] of gs.wc) {
        mmCtx.beginPath();
        mmCtx.arc(cx * sx, cy * sy, 3.0, 0, Math.PI * 2);
        mmCtx.fill();
      }
    }
    if (ph === "playing") {
      const myRow = gs.p.find((r) => r[0] === me);
      const myTeam = myRow ? myRow[6] : 0;
      for (const r of gs.p) {
        const [pid, px, py, , , , pTeam, pCarry] = r;
        if (pid === me) continue;
        if (pTeam === myTeam || (pCarry || 0) > 0) {
          mmCtx.fillStyle = pTeam === 1 ? "#ff6b7a" : "#44eb85";
          mmCtx.beginPath();
          mmCtx.arc(px * sx, py * sy, pCarry > 0 ? 3.8 : 2.6, 0, Math.PI * 2);
          mmCtx.fill();
          if (pCarry > 0) {
            mmCtx.strokeStyle = "#ffd64f";
            mmCtx.lineWidth = 1.2;
            mmCtx.stroke();
          }
        }
      }
    }
  }

  // Search zone circle (when unheld in Krampus/Chaos modes)
  const [gx, gy, holderId] = gs.g;
  if (ph === "playing" && gs.m !== "team" && !holderId && gs.z) {
    const [zx, zy, zr] = gs.z;
    const pulse = 0.55 + Math.sin(now * 0.005) * 0.25;
    mmCtx.fillStyle = "rgba(255, 80, 72, 0.16)";
    mmCtx.strokeStyle = `rgba(255, 110, 96, ${pulse})`;
    mmCtx.lineWidth = 1.6;
    mmCtx.beginPath();
    mmCtx.arc(zx * sx, zy * sy, zr * sx, 0, Math.PI * 2);
    mmCtx.fill();
    mmCtx.stroke();
  }

  if (ph === "playing" && gx !== null && gy !== null) {
    mmCtx.fillStyle = "#ffd64f";
    mmCtx.strokeStyle = "#ffffff";
    mmCtx.lineWidth = 1;
    mmCtx.beginPath();
    mmCtx.arc(gx * sx, gy * sy, holderId ? 3.5 : 4, 0, Math.PI * 2);
    mmCtx.fill();
    mmCtx.stroke();
  }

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

  // Own position & facing direction ONLY (never draw other players or Krampus)
  const self = gs.p.find((r) => r[0] === me);
  if (self) {
    const px = self[1] * sx;
    const py = self[2] * sy;
    const dirAngle = Math.atan2(-Math.cos(yaw), -Math.sin(yaw));
    mmCtx.save();
    mmCtx.translate(px, py);
    mmCtx.rotate(dirAngle);
    mmCtx.fillStyle = "#48d8ff";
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

export function triggerFlash(color = "#ffd966", alpha = 0.38) {
  flashColor = color;
  flashAlpha = alpha;
}

export function stepOverlays(dt, krampusDist, phase) {
  if (flashAlpha > 0) {
    flashAlpha = Math.max(0, flashAlpha - dt * 1.4);
    flashOverlay.style.background = flashColor;
    flashOverlay.style.opacity = flashAlpha.toFixed(3);
  } else {
    flashOverlay.style.opacity = "0";
  }

  if (phase === "playing" && krampusDist < 75) {
    const danger = Math.max(0, Math.min(1, 1 - krampusDist / 75));
    const pulse = 0.72 + Math.sin(performance.now() * (0.008 + danger * 0.012)) * 0.28;
    vignette.style.opacity = (danger * 0.85 * pulse).toFixed(3);
  } else {
    vignette.style.opacity = "0";
  }
}

export function syncQualityUI(q) {
  for (const btn of qualityOpts) {
    btn.classList.toggle("active", btn.dataset.q === q);
  }
}

export function syncSkyUI(mode) {
  for (const btn of skyOpts) {
    btn.classList.toggle("active", btn.dataset.sky === mode);
  }
}

function copyTextWithFeedback(text, btn, origLabel) {
  const done = () => {
    btn.textContent = "Copied!";
    setTimeout(() => (btn.textContent = origLabel), 1500);
  };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
  } else {
    fallbackCopy(text, done);
  }
}

function fallbackCopy(text, onDone) {
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.style.position = "fixed";
  ta.style.opacity = "0";
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand("copy");
    onDone();
  } catch {}
  document.body.removeChild(ta);
}

function refreshInviteDisplays() {
  if (homeShareUrl) {
    lanUrlEl.textContent = homeShareUrl;
    try {
      renderQRToCanvas(homeQr, homeShareUrl);
    } catch {}
  }
  if (activeRoomCode) {
    const invite = `${shareBaseUrl}/?room=${activeRoomCode}`;
    lobbyInviteUrlEl.textContent = invite;
    try {
      renderQRToCanvas(lobbyQr, invite);
    } catch {}
  }
}

export function initUI({
  initialRoom,
  inviteRoom,
  initialQuality,
  initialSkyMode,
  initialSettings,
  onQualityChange,
  onSkyModeChange,
  onSettingsChange,
  onEnter,
  onStart,
  onLeave,
  onSettingsToggle,
}) {
  nameInput.value = localStorage.getItem("name") || "";
  codeInput.value = inviteRoom || initialRoom || "";
  if (inviteRoom) {
    homeMsg.textContent = `Invite link ready for room ${inviteRoom} — enter your name & click Join!`;
  }
  syncQualityUI(initialQuality);
  syncSkyUI(initialSkyMode);

  fetch("/api/info")
    .then((r) => (r.ok ? r.json() : null))
    .then((info) => {
      if (!info) return;
      shareBaseUrl = info.is_local ? info.lan_url : location.origin;
      homeShareUrl = inviteRoom ? `${shareBaseUrl}/?room=${inviteRoom}` : shareBaseUrl;
      lanTitle.textContent = info.is_local
        ? "📡 Play on Same Wi-Fi (No Internet)"
        : "🌐 Share Game Link / QR";
      lanBox.style.display = "flex";
      refreshInviteDisplays();
    })
    .catch(() => {});

  copyLanBtn.onclick = () => copyTextWithFeedback(homeShareUrl, copyLanBtn, "Copy Join Link");
  copyInviteBtn.onclick = () => {
    const invite = activeRoomCode ? `${shareBaseUrl}/?room=${activeRoomCode}` : shareBaseUrl;
    copyTextWithFeedback(invite, copyInviteBtn, "Copy Invite Link");
  };

  let settings = { ...initialSettings };
  let selectedMode = localStorage.getItem("giftchase_mode") || "team";
  for (const btn of modeBtns) {
    btn.classList.toggle("active", btn.dataset.mode === selectedMode);
    btn.onclick = () => {
      selectedMode = btn.dataset.mode;
      localStorage.setItem("giftchase_mode", selectedMode);
      for (const b of modeBtns) b.classList.toggle("active", b.dataset.mode === selectedMode);
    };
  }
  sensSlider.value = String(settings.sensitivity);
  invertChk.checked = settings.invertY;
  volSlider.value = String(settings.volume);
  muteChk.checked = settings.muted;

  for (const btn of qualityOpts) {
    btn.onclick = () => {
      const applied = onQualityChange(btn.dataset.q);
      syncQualityUI(applied);
    };
  }
  for (const btn of skyOpts) {
    btn.onclick = () => {
      const applied = onSkyModeChange(btn.dataset.sky);
      syncSkyUI(applied);
    };
  }

  const pushSettings = () => {
    settings = {
      sensitivity: parseFloat(sensSlider.value),
      invertY: invertChk.checked,
      volume: parseFloat(volSlider.value),
      muted: muteChk.checked,
    };
    onSettingsChange(settings);
  };
  sensSlider.oninput = pushSettings;
  invertChk.onchange = pushSettings;
  volSlider.oninput = pushSettings;
  muteChk.onchange = pushSettings;

  function openSettings(open) {
    settingsModal.style.display = open ? "flex" : "none";
    onSettingsToggle(open);
    if (open && document.pointerLockElement) document.exitPointerLock();
  }
  document.getElementById("settingsBtn").onclick = (e) => {
    e.stopPropagation();
    openSettings(settingsModal.style.display !== "flex");
  };
  document.getElementById("closeSettingsBtn").onclick = () => openSettings(false);

  const doLeave = () => {
    lobbyPanel.style.display = "none";
    roundPanel.style.display = "none";
    topLeft.style.display = "none";
    staminaWrap.style.display = "none";
    specBanner.style.display = "none";
    minimap.style.display = "none";
    hintEl.style.display = "none";
    vignette.style.opacity = "0";
    flashOverlay.style.opacity = "0";
    hud.textContent = "";
    center.textContent = "";
    board.textContent = "";
    feedItems.length = 0;
    feedEl.innerHTML = "";
    home.style.display = "flex";
    if (document.pointerLockElement) document.exitPointerLock();
    onLeave();
  };
  document.getElementById("leaveBtn").onclick = doLeave;
  document.getElementById("lobbyLeaveBtn").onclick = doLeave;
  document.getElementById("roundLeaveBtn").onclick = doLeave;

  lobbyStartBtn.onclick = () => onStart();
  roundAgainBtn.onclick = () => onStart();

  document.getElementById("copyCodeBtn").onclick = () => {
    const code = activeRoomCode || lobbyCode.textContent.trim().slice(0, 4);
    copyTextWithFeedback(code, document.getElementById("copyCodeBtn"), "Copy code");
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
    topLeft.style.display = "flex";
    onEnter({ name, create, roomCode: code, mode: selectedMode });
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
  topLeft.style.display = "none";
  lobbyPanel.style.display = "none";
  roundPanel.style.display = "none";
  homeMsg.textContent = msg;
  home.style.display = "flex";
  if (document.pointerLockElement) document.exitPointerLock();
}

export function showRoom(room) {
  activeRoomCode = room;
  roomTag.textContent = "Room: " + room;
  lobbyCode.textContent = room;
  topLeft.style.display = "flex";
  refreshInviteDisplays();
}

function renderFeed() {
  const now = performance.now();
  while (feedItems.length && now - feedItems[0].at > 5500) {
    feedItems.shift();
  }
  feedEl.innerHTML = feedItems
    .map((it) => {
      const cls =
        it.kind.startsWith("krampus") || it.kind === "ko" || it.kind === "bomb_boom"
          ? " danger"
          : it.kind === "boost" || it.kind === "extract" || it.kind === "crate"
          ? " boost"
          : "";
      return `<div class="feedLine${cls}">${it.text}</div>`;
    })
    .join("");
}

export function updateHUD(gs, session, krampusDist, callbacks) {
  const { me, room, playing, offline, pingMs } = session;
  let phase = "lobby";

  if (pingMs !== null) {
    pingTag.textContent = `${pingMs} ms`;
    pingTag.style.color = pingMs < 80 ? "#8cf5b5" : pingMs < 160 ? "#ffd972" : "#ff8c8c";
  } else {
    pingTag.textContent = "-- ms";
    pingTag.style.color = "#eaf2fb";
  }

  if (gs) {
    const mode = gs.m || "krampus";
    const [gx, , holderId] = gs.g;
    const [ph, round, total, left, msg, scoreList] = gs.s;
    const isHost = gs.h === me;
    phase = ph;

    if (ph === "intro" && prevPhase !== "intro" && callbacks?.onIntroStart) {
      callbacks.onIntroStart();
    }
    if (ph === "playing" && prevPhase === "countdown") {
      goBannerUntil = performance.now() + 1400;
    }
    if (prevPhase === "intro" && ph !== "intro" && callbacks?.onIntroEnd) {
      callbacks.onIntroEnd();
    }
    prevPhase = ph;

    // Event feed + visual/audio stings
    if (gs.ev && gs.ev[0] !== lastEventSeq) {
      lastEventSeq = gs.ev[0];
      const [, evText, evKind, ex, ey] = gs.ev;
      feedItems.push({ text: evText, kind: evKind, at: performance.now() });
      if (feedItems.length > 3) feedItems.shift();
      if (callbacks?.onGameEvent) callbacks.onGameEvent(evKind, ex, ey);
    }
    renderFeed();

    // Lobby screen
    const modeNames = { krampus: "👹 Krampus Night", team: "🎄 Elves vs Grinch", chaos: "💣 Fruitcake Chaos" };
    if (ph === "lobby") {
      lobbyPanel.style.display = "flex";
      lobbyCode.textContent = `${room} · ${modeNames[mode] || mode}`;
      lobbyPlayers.innerHTML = scoreList
        .map(([n, , id, , team]) => {
          const tBadge = team === 1 ? "🔴 Elf" : team === 2 ? "🟢 Grinch" : "";
          return `<li><span>${id === me ? "▶ " : ""}${n} ${tBadge}</span><span>${id === gs.h ? "👑 Host" : "Ready"}</span></li>`;
        })
        .join("");
      lobbyStartBtn.style.display = isHost ? "inline-block" : "none";
      lobbyHint.textContent = isHost
        ? "Press Start Game (or Enter) when everyone is in!"
        : "Waiting for the host to start the game...";
      if (document.pointerLockElement) document.exitPointerLock();
    } else {
      lobbyPanel.style.display = "none";
    }

    // Round-End & Game-Over screen
    if (ph === "round_end" || ph === "game_over") {
      roundPanel.style.display = "flex";
      if (ph === "round_end") {
        roundTitle.textContent = `Round ${round} / ${total}`;
        roundMsg.textContent = msg;
        roundCountdown.textContent = `${round >= total ? "Final results" : "Next round"} in ${Math.max(1, left)}s`;
        roundAgainBtn.style.display = "none";
      } else {
        const top = scoreList[0];
        const tie = scoreList[1] && top && scoreList[1][1] === top[1];
        roundTitle.textContent = "Final Results";
        if (mode === "team" && gs.ts) {
          const [t1, t2] = gs.ts;
          roundMsg.textContent =
            t1 > t2 ? `🏆 🔴 RED ELVES WIN THE MATCH! (${t1} - ${t2})`
            : t2 > t1 ? `🏆 🟢 GREEN GRINCHES WIN THE MATCH! (${t2} - ${t1})`
            : `🤝 TIED TEAM MATCH! (${t1} - ${t2})`;
        } else {
          roundMsg.textContent = !top ? "Game Over" : tie ? "It's a tie!" : `🏆 ${top[0]} wins the night!`;
        }
        roundCountdown.textContent = isHost ? "Click Play Again or press Enter." : "Waiting for the host...";
        roundAgainBtn.style.display = isHost ? "inline-block" : "none";
      }
      roundStatsBody.innerHTML = scoreList
        .map(([n, pts, id, hold, team]) => {
          const tIcon = team === 1 ? "🔴 " : team === 2 ? "🟢 " : "";
          return `<tr><td>${id === me ? "▶ " : ""}${tIcon}${n}</td><td>${pts}</td><td>${hold ?? 0}s</td></tr>`;
        })
        .join("");
      if (document.pointerLockElement) document.exitPointerLock();
    } else {
      roundPanel.style.display = "none";
    }

    // Spectator & Stamina HUD
    const meMeta = gs.me;
    const isSpec = meMeta ? Boolean(meMeta[2]) : false;
    specBanner.style.display = isSpec && ph === "playing" ? "block" : "none";

    if (ph === "playing" && meMeta && !isSpec) {
      const [, stamina, , nearFire, boosted, stunned, dashCd, throwCd, chilled, dashing, portalCd, slipping] = meMeta;
      const carry = meMeta[12] || 0;
      const hp = meMeta[13] !== undefined ? meMeta[13] : 100;
      const wId = meMeta[14] || 0;
      const wAmmo = meMeta[15] || 0;
      const isTeam = mode === "team";
      const cantAct = !isTeam && holderId === me;

      const weaponNames = [
        "🔫 Blaster (∞)",
        `💣 Bomb (x${wAmmo})`,
        `💥 3-Way Gun (x${wAmmo})`,
        `🚀 Rocket (x${wAmmo})`,
        `🪤 Mine (x${wAmmo})`,
        `🔥 Minigun (x${wAmmo})`,
        `❄️ Freeze Ray (x${wAmmo})`,
        `⚡ Shockwave (x${wAmmo})`,
        `🛡️ Magnet Shield (x${wAmmo})`,
      ];
      const activeWeaponTxt = weaponNames[wId] || weaponNames[0];

      staminaWrap.style.display = "flex";
      staminaFill.style.width = `${Math.max(0, Math.min(100, isTeam ? hp : stamina))}%`;
      staminaFill.style.background = isTeam
        ? hp > 50
          ? "linear-gradient(90deg, #2ed573, #7bed9f)"
          : hp > 25
          ? "linear-gradient(90deg, #ffa502, #ffd32a)"
          : "linear-gradient(90deg, #ff4757, #ff6b81)"
        : cantAct
        ? "#8c96a3"
        : boosted
        ? "linear-gradient(90deg, #4ef5c8, #ffe066)"
        : "linear-gradient(90deg, #3ac7f2, #7ef9c8)";
      const dashLabel = isTeam ? "Bumper Ram" : "Dash";
      const dashText = cantAct ? "Dash: --" : dashCd > 0 ? `${dashLabel}: ${dashCd}s` : `Space: ${dashLabel}`;
      const throwText = isTeam
        ? `${activeWeaponTxt}${throwCd > 0 ? " · Cooling" : ""}`
        : cantAct
        ? "Snowball: --"
        : throwCd > 0
        ? `Snowball: ${throwCd}s`
        : "Click/F: Snowball";
      staminaLabel.textContent = isTeam
        ? `❤️ HP ${hp}/100 · 🎁 ${carry}/3 · ${throwText} · ${dashText}`
        : cantAct
        ? "Carrying Cursed Gift (No Sprint/Dash)"
        : `Stamina ${stamina}% · ${dashText} · ${throwText}`;

      const selfRow = gs.p.find((r) => r[0] === me);
      const flags = selfRow ? selfRow[5] || 0 : 0;
      const chips = [];
      if (isTeam && carry > 0) chips.push(`🎁 Carrying ${carry}/3 -> Deliver to Base!`);
      if (flags & 256) chips.push("🛡️ Magnet Shield Active!");
      if (flags & 8) chips.push("❄️ Slippery Ice");
      if (flags & 16) chips.push("🌨️ Deep Snowdrift (Slow)");
      if (nearFire) chips.push("🔥 Bonfire Warmth (2x Stamina)");
      if (boosted) chips.push("⚡ Frost Boost!");
      if (chilled) chips.push(isTeam ? "⚡ Zapped!" : "🥶 Chilled (Slow)");
      if (dashing) chips.push(isTeam ? "🏎️ Turbo Ram!" : "💨 Snow Dash!");
      if (slipping) chips.push("🍌 Slipping!");
      if (portalCd > 0) chips.push(`🌀 Portal: ${portalCd}s`);
      if (stunned) chips.push(isTeam ? "💥 Kart Wrecked! Respawning..." : "💫 Stunned by Krampus!");
      statusChips.innerHTML = chips.map((c) => `<span class="chip">${c}</span>`).join("");
    } else {
      staminaWrap.style.display = "none";
    }

    if (ph === "playing" && gs.ne) {
      const [evKind, evSecs] = gs.ne;
      const titles = {
        blizzard: `❄️ BLIZZARD · ${evSecs}s`,
        blood_moon: `🌕 BLOOD MOON (+2 Steal Pts) · ${evSecs}s`,
        blackout: `🕯️ BLACKOUT · ${evSecs}s`,
      };
      nightBanner.textContent = titles[evKind] || "";
      nightBanner.style.display = "block";
    } else {
      nightBanner.style.display = "none";
    }

    const selfRowNow = gs.p.find((r) => r[0] === me);
    const myTeam = selfRowNow ? selfRowNow[6] : 0;
    const myCarry = gs.me ? gs.me[12] || 0 : 0;
    const myBaseName = myTeam === 1 ? "🔴 Red Elves Base (West)" : "🟢 Green Grinches Base (East)";

    const holderName = (gs.p.find((r) => r[0] === holderId) || [])[3];
    let giftLine;
    if (mode === "team") {
      giftLine = myCarry > 0
        ? `🎁 Carrying ${myCarry}/3 Gifts — Race to ${myBaseName} (+${myCarry * 3} pts)!`
        : `Drive Karts · Scoop glowing Gifts (up to 3) & deliver to ${myBaseName}!`;
    } else if (holderId === me) {
      if (mode === "chaos" && gs.fb !== null) {
        giftLine = `💣 FRUITCAKE FUSE: ${gs.fb.toFixed(1)}s — PASS IT BEFORE IT BLOWS!`;
      } else if (gs.sh && gs.sh[2]) {
        const pct = Math.round((gs.sh[3] || 0) * 100);
        giftLine = pct > 0
          ? `EXTRACTING AT ${gs.sh[5].toUpperCase()}... ${pct}%`
          : `YOU have the Gift! Reach ${gs.sh[5]} Shrine to Extract (+12 pts)!`;
      } else {
        giftLine = mode === "krampus" && krampusDist < 45 ? "KRAMPUS IS RIGHT BEHIND YOU!" : "YOU have the Gift! Survive!";
      }
    } else if (holderId) {
      if (mode === "chaos" && gs.fb !== null) {
        giftLine = `💣 ${holderName} holds the Fruitcake (${gs.fb.toFixed(1)}s)!`;
      } else if (gs.sh && gs.sh[2] && gs.sh[3] > 0.05) {
        giftLine = `⚠️ ${holderName} IS EXTRACTING AT ${gs.sh[5].toUpperCase()} (${Math.round(gs.sh[3] * 100)}%)! STOP THEM!`;
      } else {
        giftLine = `${holderName} has the Gift!`;
      }
    } else if (gx !== null) {
      giftLine = gs.z ? "The Gift is nearby! Grab it!" : "Gift revealed! Grab it!";
    } else {
      giftLine = "Search inside the aurora zone!";
    }
    const shrineNote = ph === "playing" && gs.sh && !gs.sh[2] ? `  ·  Shrine in ${gs.sh[4]}s` : "";
    const teamBanner =
      mode === "team" && gs.rts
        ? `🔴 Elves ${gs.rts[0]}/${gs.rts[2]}  vs  🟢 Grinches ${gs.rts[1]}/${gs.rts[2]}  ·  No Time Limit!`
        : mode === "team" && gs.ts
        ? `🔴 Elves ${gs.ts[0]}  vs  🟢 Grinches ${gs.ts[1]}  ·  `
        : "";

    hud.textContent =
      ph === "playing"
        ? mode === "team"
          ? `${teamBanner} (Round ${round}/${total})\n${giftLine}`
          : `${teamBanner}Round ${round}/${total}  ·  ${mmss(left)}${shrineNote}\n${giftLine}`
        : ph === "intro"
        ? `Round ${round}/${total}  ·  Look up at Santa!`
        : "";

    if (ph === "intro") {
      center.textContent = `Round ${round}\nLook up! Santa's sleigh is overhead!`;
    } else if (ph === "countdown") {
      center.textContent = `Get ready!\n${Math.max(1, left)}`;
    } else if (ph === "playing" && performance.now() < goBannerUntil) {
      center.textContent = "GO!";
    } else {
      center.textContent = "";
    }

    if (ph === "lobby" || ph === "round_end" || ph === "game_over") {
      hintEl.style.display = "none";
    } else if (playing && settingsModal.style.display !== "flex" && !document.pointerLockElement) {
      hintEl.style.display = "flex";
    }

    board.style.display = ph === "lobby" ? "none" : "block";
    const teamHeader = mode === "team" && gs.ts ? `🔴 Elves: ${gs.ts[0]}  🟢 Grinches: ${gs.ts[1]}\n` : "";
    board.textContent =
      teamHeader +
      "Scores\n" +
      scoreList.map(([n, p, id, , team]) => `${id === me ? "▶ " : ""}${team === 1 ? "🔴" : team === 2 ? "🟢" : ""}${n}: ${p}`).join("\n");
  }

  if (playing && offline) {
    center.textContent = "Connection lost\nReconnecting...";
  }
  return phase;
}
