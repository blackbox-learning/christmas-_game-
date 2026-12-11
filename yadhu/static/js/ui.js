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
export const hintEl = document.getElementById("hint");

const mmss = (s) => Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
let showPerf = false;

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

export function updateHUD(gs, me, room, playing, offline) {
  let phase = "lobby";
  if (gs) {
    const [, , holderId] = gs.g;
    const [ph, round, total, left, msg, scoreList] = gs.s;
    const isHost = gs.h === me;
    phase = ph;

    const holderName = (gs.p.find((r) => r[0] === holderId) || [])[3];
    const giftLine = !holderId
      ? "The gift is on the ground. Find the beam!"
      : holderId === me
      ? "YOU have the gift! Run!"
      : holderName + " has the gift";
    hud.textContent =
      ph === "playing" ? `Round ${round}/${total}  ·  ${mmss(left)}\n${giftLine}` : "";

    if (ph === "lobby") {
      center.textContent =
        `Room ${room}\n` +
        (isHost ? "Press Enter to start" : "Waiting for the host to start...");
    } else if (ph === "countdown") {
      center.textContent = `Round ${round}\n${Math.max(1, left)}`;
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
