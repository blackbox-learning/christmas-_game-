import { INPUT_INTERVAL_MS } from "./config.js";

let yaw = 0;
let pitch = 0.44;
let sensitivity = 1.0;
let invertY = false;
let settingsOpen = false;
const keys = new Set();

export function setInputSettings(opts) {
  if (opts.sensitivity !== undefined) sensitivity = opts.sensitivity;
  if (opts.invertY !== undefined) invertY = Boolean(opts.invertY);
}

export function setSettingsModalOpen(open) {
  settingsOpen = Boolean(open);
  if (settingsOpen) keys.clear();
}

export function getMoveVector() {
  const f = (keys.has("KeyW") ? 1 : 0) - (keys.has("KeyS") ? 1 : 0);
  const r = (keys.has("KeyD") ? 1 : 0) - (keys.has("KeyA") ? 1 : 0);
  const fx = -Math.sin(yaw);
  const fz = -Math.cos(yaw);
  let dx = fx * f - fz * r;
  let dz = fz * f + fx * r;
  const len = Math.hypot(dx, dz);
  if (len > 1) {
    dx /= len;
    dz /= len;
  }
  const sprint = keys.has("ShiftLeft") || keys.has("ShiftRight");
  return { dx, dz, sprint };
}

export function initInput({
  domElement,
  hintEl,
  getPhase,
  isConnected,
  isPlaying,
  onStart,
  onMove,
  onSpectateNext,
}) {
  addEventListener("keydown", (e) => {
    if (settingsOpen) return;
    keys.add(e.code);
    const phase = getPhase();
    if (e.code === "Enter" && (phase === "lobby" || phase === "game_over") && isConnected()) {
      onStart();
    } else if (e.code === "Tab" && isPlaying()) {
      e.preventDefault();
      if (onSpectateNext) onSpectateNext();
    }
  });
  addEventListener("keyup", (e) => keys.delete(e.code));
  addEventListener("blur", () => keys.clear());

  hintEl.onclick = () => {
    if (!settingsOpen) domElement.requestPointerLock();
  };
  document.addEventListener("pointerlockchange", () => {
    const locked = document.pointerLockElement === domElement;
    hintEl.style.display = locked || !isPlaying() || settingsOpen ? "none" : "flex";
    if (!locked) keys.clear();
  });

  addEventListener("mousemove", (e) => {
    if (document.pointerLockElement !== domElement || settingsOpen) return;
    const mult = 0.0025 * sensitivity;
    const ySign = invertY ? -1 : 1;
    yaw -= e.movementX * mult;
    pitch = Math.min(1.15, Math.max(-0.85, pitch + e.movementY * mult * ySign));
  });

  setInterval(() => {
    if (!isConnected()) return;
    const { dx, dz, sprint } = getMoveVector();
    onMove(dx, dz, sprint);
  }, INPUT_INTERVAL_MS);
}

export function stepCameraInput(dt) {
  if (!settingsOpen) {
    yaw += ((keys.has("KeyQ") ? 1 : 0) - (keys.has("KeyE") ? 1 : 0)) * dt * 2;
  }
  return { yaw, pitch };
}
