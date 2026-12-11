import { initAudio } from "./audio.js";
import { meshes, updatePlayers } from "./characters.js";
import { initInput, stepCameraInput } from "./input.js";
import {
  connect,
  getSessionState,
  latestSnapshot,
  samplePlayers,
  sendMove,
  sendStart,
} from "./net.js";
import { hintEl, initUI, showError, showRoom, updateHUD } from "./ui.js";
import {
  buildWorld,
  renderScene,
  renderer,
  scene,
  updateCamera,
  updateGift,
} from "./world.js";

let phase = "lobby";

initUI({
  initialRoom: getSessionState().room,
  onEnter: ({ name, create, roomCode }) => {
    initAudio();
    connect({
      name,
      create,
      roomCode,
      onInit: (m) => {
        showRoom(m.room);
        buildWorld(m.w, m.h, m.obstacles);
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

let prevTime = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - prevTime) / 1000);
  prevTime = now;

  const { yaw, pitch } = stepCameraInput(dt);
  updatePlayers(samplePlayers(), scene, dt);

  const gs = latestSnapshot();
  const { me, room, playing, offline } = getSessionState();
  if (gs) {
    updateGift(gs, meshes, performance.now() / 1000);
  }
  phase = updateHUD(gs, me, room, playing, offline);

  updateCamera(meshes.get(me), yaw, pitch);
  renderScene();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
