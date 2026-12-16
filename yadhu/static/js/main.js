import {
  initAudio,
  playBlasterShot,
  playBoing,
  playBoltHit,
  playBombLaunch,
  playBoost,
  playBumperCrash,
  playCratePickup,
  playDash,
  playExplosion,
  playFreezeRay,
  playJingleBells,
  playKartRam,
  playKrampusRoar,
  playMinigunShot,
  playNightEvent,
  playPickup,
  playRocketLaunch,
  playShieldOn,
  playShockwave,
  playSnowballHit,
  playSnowballThrow,
  playSteal,
  setAudioSettings,
  updateAudio,
} from "./audio.js";
import { meshes, updatePlayers } from "./characters.js";
import { getSavedSettings, saveQuality, saveSettings, saveSkyMode } from "./config.js";
import {
  beginIntroCamera,
  endIntroCamera,
  getMoveVector,
  initInput,
  setInputSettings,
  setSettingsModalOpen,
  stepCameraInput,
  trackSleighInIntro,
} from "./input.js";
import {
  connect,
  getSessionState,
  latestSnapshot,
  leaveRoom,
  samplePlayers,
  sendDash,
  sendMove,
  sendStart,
  sendThrow,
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
  getSkyMode,
  getSleighPosition,
  loadMapData,
  renderScene,
  renderer,
  scene,
  setSkyMode,
  triggerScreenShake,
  triggerShockwaveRing,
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

const unlockAudio = () => initAudio();
addEventListener("pointerdown", unlockAudio, { passive: true });
addEventListener("keydown", unlockAudio, { passive: true });

loadMapData()
  .then((m) => setCollisionMap(m))
  .catch((err) => console.error(err));

initUI({
  initialRoom: getSessionState().room,
  inviteRoom: getSessionState().inviteRoom,
  initialQuality: getQuality(),
  initialSkyMode: getSkyMode(),
  initialSettings,
  onQualityChange: (q) => {
    const applied = applyQuality(q);
    saveQuality(applied);
    return applied;
  },
  onSkyModeChange: (m) => {
    const applied = setSkyMode(m);
    saveSkyMode(applied);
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
  onEnter: ({ name, create, roomCode, mode }) => {
    initAudio();
    connect({
      name,
      create,
      roomCode,
      mode,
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
  onDash: (ddx, ddz) => {
    const gs = latestSnapshot();
    const meMeta = gs && gs.me ? gs.me : null;
    const isTeam = gs && gs.m === "team";
    if (meMeta && (isTeam || gs.g[2] !== getSessionState().me) && meMeta[6] <= 0 && meMeta[1] >= 22) {
      playDash();
      const mine = meshes.get(getSessionState().me);
      if (mine) {
        triggerSnowPuff(mine.group.position.x * 10, mine.group.position.z * 10, 0xd8f0ff);
      }
    }
    sendDash(ddx, ddz);
  },
  onThrow: (tx, tz) => {
    const gs = latestSnapshot();
    const meMeta = gs && gs.me ? gs.me : null;
    const isTeam = gs && gs.m === "team";
    if (meMeta && (isTeam || gs.g[2] !== getSessionState().me) && meMeta[7] <= 0) {
      if (isTeam) {
        const wId = meMeta[14] || 0;
        if (wId === 1) playBombLaunch();
        else if (wId === 3) playRocketLaunch();
        else if (wId === 5) playMinigunShot();
        else if (wId === 6) playFreezeRay();
        else if (wId === 7) playShockwave();
        else if (wId === 8) playShieldOn();
        else playBlasterShot();
      } else {
        playSnowballThrow();
      }
    }
    sendThrow(tx, tz);
  },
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

  const gs = latestSnapshot();
  const session = getSessionState();
  const { me } = session;
  const holderId = gs ? gs.g[2] : 0;

  let camTarget = meshes.get(me);
  if (phase === "intro" && camTarget) {
    trackSleighInIntro(camTarget.group.position, getSleighPosition(), dt);
  }

  const { yaw, pitch } = stepCameraInput(dt);
  const { dx, dz, sprint } = getMoveVector();
  stepLocalPrediction(dx, dz, sprint, dt);

  const isTeamMode = Boolean(gs && gs.m === "team");
  updatePlayers(samplePlayers(dt), scene, dt, camera.position, holderId, isTeamMode);

  camTarget = meshes.get(me);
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

  const isKrampusMode = !gs || gs.m === "krampus";
  const krampusDist = isKrampusMode ? getKrampusDistance(camTarget) : 999;

  phase = updateHUD(gs, session, krampusDist, {
    onIntroStart: () => {
      beginIntroCamera();
      playJingleBells();
    },
    onIntroEnd: () => {
      endIntroCamera();
    },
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
      } else if (kind === "bonus") {
        playPickup();
        triggerSnowPuff(ex, ey, 0x2ad67a);
        triggerFlash("#2ad67a", 0.25);
      } else if (kind === "snowball") {
        playSnowballHit();
        triggerSnowPuff(ex, ey, 0xe8f6ff);
      } else if (kind === "bolt_hit") {
        playBoltHit();
        triggerSnowPuff(ex, ey, 0xffd24d);
      } else if (kind === "ko") {
        playExplosion();
        triggerSnowPuff(ex, ey, 0xff5a36);
        triggerScreenShake(0.95, 0.42);
        triggerFlash("#ff5a36", 0.35);
      } else if (kind === "kart_ram") {
        playKartRam();
        triggerSnowPuff(ex, ey, 0xffe066);
        triggerScreenShake(0.75, 0.35);
        triggerFlash("#ffe066", 0.28);
      } else if (kind === "bumper") {
        playBumperCrash();
        triggerSnowPuff(ex, ey, 0xffffff);
        triggerScreenShake(0.40, 0.20);
      } else if (kind === "crate") {
        playCratePickup();
        triggerSnowPuff(ex, ey, 0xb975ff);
        triggerFlash("#b975ff", 0.25);
      } else if (kind === "freeze_hit") {
        playFreezeRay();
        triggerSnowPuff(ex, ey, 0x99f2ff);
        triggerFlash("#99f2ff", 0.25);
      } else if (kind === "shockwave") {
        playShockwave();
        triggerShockwaveRing(ex, ey);
        triggerScreenShake(0.95, 0.35);
        triggerFlash("#52f2ff", 0.30);
      } else if (kind === "shield") {
        playShieldOn();
        triggerSnowPuff(ex, ey, 0x45f5ff);
      } else if (kind === "frosty_boing") {
        playBoing();
        triggerSnowPuff(ex, ey, 0x52d8ff);
        triggerScreenShake(0.75, 0.35);
        triggerFlash("#52d8ff", 0.28);
      } else if (kind === "bomb_boom") {
        playExplosion();
        triggerSnowPuff(ex, ey, 0xff9436);
        triggerScreenShake(1.25, 0.55);
        triggerFlash("#ff8c2b", 0.55);
      } else if (kind === "extract" || kind === "shrine_open") {
        playPickup();
        triggerSnowPuff(ex, ey, 0x45f5b8);
        triggerFlash("#45f5b8", 0.35);
      } else if (kind === "portal") {
        playDash();
        triggerSnowPuff(ex, ey, 0x52d8ff);
        triggerFlash("#52d8ff", 0.20);
      } else if (kind.startsWith("event_")) {
        playNightEvent();
        triggerFlash(kind === "event_blood_moon" ? "#ff3030" : "#b8dcff", 0.28);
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
  const nightEventKind = phase === "playing" && gs && gs.ne ? gs.ne[0] : "";
  updateAudio(dt, {
    phase: session.playing ? phase : "home",
    mode: gs ? gs.m : "krampus",
    leftSecs: gs ? gs.s[3] : 0,
    speed: selfMesh ? selfMesh.smoothedSpeed : 0,
    onIce,
    krampusDist,
    nightEvent: nightEventKind,
    inKart: isTeamMode,
  });

  stepOverlays(dt, krampusDist, phase);
  updateMinimap(getLoadedMap(), gs, me, yaw, getLastPulseTimeMs());
  updateEnvironment(dt, camTarget, yaw, nightEventKind);
  updateCamera(camTarget, yaw, pitch, dt);
  renderScene();
  updatePerfStats(smoothFps, getRenderStats());
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
