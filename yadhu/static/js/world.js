import * as THREE from "three";
import { CAMERA_DIST, MAX_PIXEL_RATIO, SCALE } from "./config.js";

export const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, MAX_PIXEL_RATIO));
document.body.appendChild(renderer.domElement);

export const scene = new THREE.Scene();
scene.background = new THREE.Color(0xbfd9ee);
scene.fog = new THREE.Fog(0xbfd9ee, 60, 160);

export const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 400);
scene.add(new THREE.HemisphereLight(0xffffff, 0x8899aa, 1.0));
const sun = new THREE.DirectionalLight(0xffffff, 1.2);
sun.position.set(50, 100, 30);
scene.add(sun);

addEventListener("resize", () => {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
});

let built = false;

export function buildWorld(w, h, obstacles) {
  if (built) return;
  built = true;
  const W = w * SCALE;
  const H = h * SCALE;
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(W, H),
    new THREE.MeshLambertMaterial({ color: 0xf2f7fb })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(W / 2, 0, H / 2);
  scene.add(ground);

  const grid = new THREE.GridHelper(W, 40, 0x9bb8d3, 0xc9dcec);
  grid.scale.z = H / W;
  grid.position.set(W / 2, 0.02, H / 2);
  scene.add(grid);

  const colors = [0x8a5a44, 0x7a6a5a, 0x9a6a50];
  obstacles.forEach(([ox, oy, bw, bh], i) => {
    const height = 5 + (i % 3) * 1.5;
    const house = new THREE.Mesh(
      new THREE.BoxGeometry(bw * SCALE, height, bh * SCALE),
      new THREE.MeshLambertMaterial({ color: colors[i % 3] })
    );
    house.position.set((ox + bw / 2) * SCALE, height / 2, (oy + bh / 2) * SCALE);
    scene.add(house);
  });
}

// ---------- gift ----------
const gift = new THREE.Group();
const box = new THREE.Mesh(
  new THREE.BoxGeometry(1.6, 1.6, 1.6),
  new THREE.MeshLambertMaterial({ color: 0xffcc33, emissive: 0x553300 })
);
const ribbonMat = new THREE.MeshLambertMaterial({ color: 0xcc2233 });
const ribbonA = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.7, 0.3), ribbonMat);
const ribbonB = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.7, 1.7), ribbonMat);
const beam = new THREE.Mesh(
  new THREE.CylinderGeometry(0.8, 0.8, 120, 16, 1, true),
  new THREE.MeshBasicMaterial({
    color: 0xffdd55,
    transparent: true,
    opacity: 0.35,
    side: THREE.DoubleSide,
    depthWrite: false,
    fog: false,
  })
);
beam.position.y = 60;
box.add(ribbonA, ribbonB);
gift.add(box, beam);
scene.add(gift);

export function updateGift(gs, meshes, timeSec) {
  const [gx, gy, holderId, prot] = gs.g;
  const ph = gs.s[0];
  const hm = holderId ? meshes.get(holderId) : null;
  gift.visible = ph !== "lobby" && ph !== "game_over";
  if (hm) {
    gift.position.set(
      hm.group.position.x,
      4.8 + Math.sin(timeSec * 4) * 0.2,
      hm.group.position.z
    );
    beam.visible = false;
  } else {
    gift.position.set(gx * SCALE, 1.2 + Math.sin(timeSec * 2) * 0.3, gy * SCALE);
    beam.visible = true;
  }
  box.rotation.y = timeSec;
  box.visible = !prot || Math.floor(timeSec * 8) % 2 === 0;
}

export function updateCamera(mine, yaw, pitch) {
  if (!mine) return;
  camera.position.set(
    mine.group.position.x + Math.sin(yaw) * Math.cos(pitch) * CAMERA_DIST,
    2 + Math.sin(pitch) * CAMERA_DIST,
    mine.group.position.z + Math.cos(yaw) * Math.cos(pitch) * CAMERA_DIST
  );
  camera.lookAt(mine.group.position.x, 2, mine.group.position.z);
}

export function renderScene() {
  renderer.render(scene, camera);
}
