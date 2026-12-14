import { INPUT_INTERVAL_MS } from "./config.js";

let yaw = 0;
let pitch = 0.5;
const keys = new Set();

export function initInput({ domElement, hintEl, getPhase, isConnected, onStart, onMove }) {
  addEventListener("keydown", (e) => keys.add(e.code));
  addEventListener("keyup", (e) => keys.delete(e.code));
  addEventListener("blur", () => keys.clear());
  addEventListener("keydown", (e) => {
    const phase = getPhase();
    if (e.code === "Enter" && (phase === "lobby" || phase === "game_over") && isConnected()) {
      onStart();
    }
  });

  hintEl.onclick = () => domElement.requestPointerLock();
  document.addEventListener("pointerlockchange", () => {
    const locked = document.pointerLockElement === domElement;
    hintEl.style.display = locked ? "none" : "flex";
    if (!locked) keys.clear();
  });

  addEventListener("mousemove", (e) => {
    if (document.pointerLockElement !== domElement) return;
    yaw -= e.movementX * 0.0025;
    pitch = Math.min(1.15, Math.max(-0.85, pitch + e.movementY * 0.0025));
  });

  setInterval(() => {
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
    onMove(dx, dz);
  }, INPUT_INTERVAL_MS);
}

export function stepCameraInput(dt) {
  yaw += ((keys.has("KeyQ") ? 1 : 0) - (keys.has("KeyE") ? 1 : 0)) * dt * 2;
  return { yaw, pitch };
}
