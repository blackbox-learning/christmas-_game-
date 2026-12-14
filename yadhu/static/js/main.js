import {
  initAudio,
  playBoost,
  playJingleBells,
  playKrampusRoar,
  playPickup,
  playSteal,
  setAudioSettings,
  updateAudio,
} from "./audio.js";
import { meshes, updatePlayers } from "./characters.js";
import { getSavedSettings, saveQuality, saveSettings } from "./config.js";
import {
  getMoveVector,
  initInput,
  setInputSettings,
  setSettingsModalOpen,
  stepCameraInput,
} from "./input.js";
import {
  connect,
  getSessionState,
  latestSnapshot,
  leaveRoom,
  samplePlayers,
  sendMove,
  sendStart,
  setCollisionMap,
  stepLocalPrediction,
} from "./net.js";
import {
  hintEl,
  initUI,
  showError,
  showRoom,
  stepOverlays,
  triggerFlash,
  updateHUD,
  updateMinimap,
  updatePerfStats,
} from "./ui.js";
import {
  applyQuality,
  buildWorld,
  camera,
  getKrampusDistance,
  getLastPulseTimeMs,
  getLoadedMap,
  getQuality,
  getRenderStats,
  loadMapData,
  renderScene,
  renderer,
  scene,
  triggerScreenShake,
  triggerSnowPuff,
  updateCamera,
  updateEnvironment,
  updateGift,
} from "./world.js";

let phase = "lobby";
let spectateIdx = 0;

const initialSettings = getSavedSettings();
setInputSettings(initialSettings);
setAudioSettings(initialSettings.volume, initialSettings.muted);

loadMapData()
  .then((m) => setCollisionMap(m))
  .catch((err) => console.error(err));

initUI({
  initialRoom: getSessionState().room,
  initialQuality: getQuality(),
  initialSettings,
  onQualityChange: (q) => {
    const applied = applyQuality(q);
    saveQuality(applied);
    return applied;
  },
  onSettingsChange: (s) => {
    saveSettings(s);
    setInputSettings(s);
    setAudioSettings(s.volume, s.muted);
  },
  onSettingsToggle: (open) => {
    setSettingsModalOpen(open);
  },
  onStart: sendStart,
  onLeave: leaveRoom,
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
      onLeave: () => {
        phase = "lobby";
      },
    });
  },
});

initInput({
  domElement: renderer.domElement,
  hintEl,
  getPhase: () => phase,
  isConnected: () => getSessionState().wsReady,
  isPlaying: () => getSessionState().playing && phase !== "lobby" && phase !== "round_end" && phase !== "game_over",
  onStart: sendStart,
  onMove: sendMove,
  onSpectateNext: () => {
    spectateIdx += 1;
  },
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
  const { dx, dz, sprint } = getMoveVector();
  stepLocalPrediction(dx, dz, sprint, dt);

  const gs = latestSnapshot();
  const holderId = gs ? gs.g[2] : 0;

  updatePlayers(samplePlayers(), scene, dt, camera.position, holderId);

  const session = getSessionState();
  const { me } = session;

  // Determine camera target (self, or holder / active player when spectating)
  let camTarget = meshes.get(me);
  const isSpec = gs && gs.me ? Boolean(gs.me[2]) : false;
  if (isSpec && gs && gs.p.length) {
    const activeIds = gs.p.map((r) => r[0]);
    const targetId = holderId && meshes.has(holderId)
      ? holderId
      : activeIds[spectateIdx % activeIds.length];
    camTarget = meshes.get(targetId) || camTarget;
  }

  if (gs) {
    updateGift(gs, meshes, performance.now() / 1000, dt);
  }

  const krampusDist = getKrampusDistance(camTarget);
  phase = updateHUD(gs, session, krampusDist, {
    onIntroStart: playJingleBells,
    onGameEvent: (kind, ex, ey) => {
      if (kind === "pickup") {
        playPickup();
        triggerSnowPuff(ex, ey, 0xffe27a);
        triggerFlash("#ffe27a", 0.28);
      } else if (kind === "steal") {
        playSteal();
        triggerSnowPuff(ex, ey, 0xffffff);
        triggerScreenShake(0.65, 0.35);
        triggerFlash("#ffcf6b", 0.36);
      } else if (kind === "boost") {
        playBoost();
        triggerSnowPuff(ex, ey, 0x4ef5c8);
        triggerFlash("#4ef5c8", 0.25);
      } else if (kind === "krampus_hit" || kind === "krampus_swipe") {
        playKrampusRoar();
        triggerSnowPuff(ex, ey, 0xff3b3b);
        triggerScreenShake(1.15, 0.50);
        triggerFlash("#ff2222", 0.50);
      }
    },
  });

  const selfMesh = meshes.get(me);
  const selfRow = gs ? gs.p.find((r) => r[0] === me) : null;
  const onIce = selfRow ? Boolean((selfRow[5] || 0) & 8) : false;
  updateAudio(dt, {
    phase,
    speed: selfMesh ? selfMesh.smoothedSpeed : 0,
    onIce,
    krampusDist,
  });

  stepOverlays(dt, krampusDist, phase);
  updateMinimap(getLoadedMap(), gs, me, yaw, getLastPulseTimeMs());
  updateEnvironment(dt, camTarget, yaw);
  updateCamera(camTarget, yaw, pitch, dt);
  renderScene();
  updatePerfStats(smoothFps, getRenderStats());
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
