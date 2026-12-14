import { initAudio, playJingleBells } from "./audio.js";
import { meshes, updatePlayers } from "./characters.js";
import { saveQuality } from "./config.js";
import { initInput, stepCameraInput } from "./input.js";
import {
  connect,
  getSessionState,
  latestSnapshot,
  samplePlayers,
  sendMove,
  sendStart,
} from "./net.js";
import {
  hintEl,
  initUI,
  showError,
  showRoom,
  updateHUD,
  updateMinimap,
  updatePerfStats,
} from "./ui.js";
import {
  applyQuality,
  buildWorld,
  camera,
  getLastPulseTimeMs,
  getLoadedMap,
  getQuality,
  getRenderStats,
  loadMapData,
  renderScene,
  renderer,
  scene,
  updateCamera,
  updateEnvironment,
  updateGift,
} from "./world.js";

let phase = "lobby";
loadMapData().catch((err) => console.error(err));

initUI({
  initialRoom: getSessionState().room,
  initialQuality: getQuality(),
  onQualityChange: (q) => {
    const applied = applyQuality(q);
    saveQuality(applied);
    return applied;
  },
  onEnter: ({ name, create, roomCode }) => {
    initAudio();
    connect({
      name,
      create,
      roomCode,
      onInit: (m) => {
        showRoom(m.room);
        buildWorld();
      },
      onError: (err) => {
        showError(err);
      },
    });
    renderer.domElement.requestPointerLock();
  },
});

initInput({
  domElement: renderer.domElement,
  hintEl,
  getPhase: () => phase,
  isConnected: () => getSessionState().wsReady,
  onStart: sendStart,
  onMove: sendMove,
});

window.__renderStats = getRenderStats;

let prevTime = performance.now();
let smoothFps = 60;
function frame(now) {
  const rawDt = (now - prevTime) / 1000;
  const dt = Math.min(0.1, rawDt);
  prevTime = now;
  if (rawDt > 0) {
    smoothFps = smoothFps * 0.9 + (1 / rawDt) * 0.1;
  }

  const { yaw, pitch } = stepCameraInput(dt);
  const gs = latestSnapshot();
  const holderId = gs ? gs.g[2] : 0;

  updatePlayers(samplePlayers(), scene, dt, camera.position, holderId);

  const { me, room, playing, offline } = getSessionState();
  const mine = meshes.get(me);
  if (gs) {
    updateGift(gs, meshes, performance.now() / 1000, dt);
  }
  phase = updateHUD(gs, me, room, playing, offline, playJingleBells);
  updateMinimap(getLoadedMap(), gs, me, yaw, getLastPulseTimeMs());

  updateEnvironment(dt, mine);
  updateCamera(mine, yaw, pitch, dt);
  renderScene();
  updatePerfStats(smoothFps, getRenderStats());
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
