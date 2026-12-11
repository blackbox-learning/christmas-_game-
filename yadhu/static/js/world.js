import * as THREE from "three";
import { CAMERA_DIST, MAX_PIXEL_RATIO, SCALE } from "./config.js";

export const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, MAX_PIXEL_RATIO));
document.body.appendChild(renderer.domElement);

export const scene = new THREE.Scene();
scene.background = new THREE.Color(0xbfd9ee);
scene.fog = new THREE.Fog(0xbfd9ee, 90, 270);

export const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 950);
scene.add(new THREE.HemisphereLight(0xffffff, 0x8899aa, 1.0));
const sun = new THREE.DirectionalLight(0xffffff, 1.2);
sun.position.set(180, 260, 120);
scene.add(sun);

addEventListener("resize", () => {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
});

let mapPromise = null;
export function loadMapData() {
  if (!mapPromise) {
    mapPromise = fetch("/static/map.json").then((r) => {
      if (!r.ok) throw new Error(`Failed to load map.json (${r.status})`);
      return r.json();
    });
  }
  return mapPromise;
}

function addBuilding(b, idx, mats) {
  const bw = b.w * SCALE;
  const bd = b.h * SCALE;
  const h = b.height || 5.5;
  const cx = (b.x + b.w / 2) * SCALE;
  const cz = (b.y + b.h / 2) * SCALE;

  if (b.type === "church") {
    const nave = new THREE.Mesh(new THREE.BoxGeometry(bw, 7.0, bd), mats.churchWall);
    nave.position.set(cx, 3.5, cz);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(bw, bd) * 0.62, 4.5, 4), mats.roof);
    roof.rotation.y = Math.PI / 4;
    roof.position.set(cx, 9.2, cz);
    const steeple = new THREE.Mesh(new THREE.BoxGeometry(5.5, h, 5.5), mats.churchWall);
    steeple.position.set(cx - bw * 0.25, h / 2, cz);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(4.2, 8.0, 4), mats.spire);
    spire.rotation.y = Math.PI / 4;
    spire.position.set(cx - bw * 0.25, h + 4.0, cz);
    scene.add(nave, roof, steeple, spire);
    return;
  }

  if (b.type === "mill") {
    const base = new THREE.Mesh(new THREE.BoxGeometry(bw, h * 0.72, bd), mats.stone);
    base.position.set(cx, (h * 0.72) / 2, cz);
    const upper = new THREE.Mesh(
      new THREE.BoxGeometry(bw * 0.78, h * 0.35, bd * 0.78),
      mats.wall[0]
    );
    upper.position.set(cx, h * 0.72 + (h * 0.35) / 2, cz);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(bw * 0.6, 4.5, 4), mats.roof);
    cap.rotation.y = Math.PI / 4;
    cap.position.set(cx, h * 1.07 + 2.25, cz);
    const bladeGeo = new THREE.BoxGeometry(1.0, 14.0, 0.4);
    const blade1 = new THREE.Mesh(bladeGeo, mats.fence);
    blade1.position.set(cx, h * 0.72, cz + bd * 0.45);
    blade1.rotation.z = Math.PI / 4;
    const blade2 = new THREE.Mesh(bladeGeo, mats.fence);
    blade2.position.set(cx, h * 0.72, cz + bd * 0.45);
    blade2.rotation.z = -Math.PI / 4;
    scene.add(base, upper, cap, blade1, blade2);
    return;
  }

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(bw, h, bd),
    b.type === "gatehouse" ? mats.stone : mats.wall[idx % mats.wall.length]
  );
  body.position.set(cx, h / 2, cz);
  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(Math.max(bw, bd) * 0.74, 3.2, 4),
    mats.roof
  );
  roof.rotation.y = Math.PI / 4;
  roof.position.set(cx, h + 1.6, cz);
  scene.add(body, roof);
}

function addPaths(paths, mat) {
  for (const p of paths) {
    const dx = (p.x2 - p.x1) * SCALE;
    const dz = (p.y2 - p.y1) * SCALE;
    const len = Math.hypot(dx, dz) + p.width * SCALE * 0.5;
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(len, p.width * SCALE), mat);
    strip.rotation.x = -Math.PI / 2;
    strip.rotation.z = -Math.atan2(dz, dx);
    strip.position.set(((p.x1 + p.x2) / 2) * SCALE, 0.02, ((p.y1 + p.y2) / 2) * SCALE);
    scene.add(strip);
  }
}

function addOuterScenery(W, H, bounds, treePositions) {
  const bMinX = bounds.minX * SCALE;
  const bMaxX = bounds.maxX * SCALE;
  const bMinZ = bounds.minY * SCALE;
  const bMaxZ = bounds.maxY * SCALE;

  // Perimeter forest ring outside playable bounds
  for (let x = 4; x < W; x += 18) {
    treePositions.push({ x, z: 6 + (x % 7), r: 2.8 });
    treePositions.push({ x: x + 6, z: H - 6 - (x % 7), r: 2.8 });
  }
  for (let z = 12; z < H - 12; z += 18) {
    treePositions.push({ x: 6 + (z % 7), z, r: 2.8 });
    treePositions.push({ x: W - 6 - (z % 7), z: z + 5, r: 2.8 });
  }

  // Visual mountain ring outside map perimeter so no flat edge is visible
  const mtnMat = new THREE.MeshLambertMaterial({ color: 0x9ab3c9 });
  const peaks = 28;
  for (let i = 0; i < peaks; i++) {
    const t = (i / peaks) * Math.PI * 2;
    const rx = W * 0.62 + (i % 3) * 35;
    const rz = H * 0.65 + (i % 2) * 35;
    const px = W / 2 + Math.cos(t) * rx;
    const pz = H / 2 + Math.sin(t) * rz;
    if (px > bMinX - 15 && px < bMaxX + 15 && pz > bMinZ - 15 && pz < bMaxZ + 15) continue;
    const mh = 65 + (i % 4) * 24;
    const mr = 55 + (i % 3) * 18;
    const mtn = new THREE.Mesh(new THREE.ConeGeometry(mr, mh, 6), mtnMat);
    mtn.position.set(px, mh / 2 - 2, pz);
    mtn.rotation.y = i * 0.7;
    scene.add(mtn);
  }
}

let built = false;

export async function buildWorld() {
  if (built) return;
  built = true;

  const map = await loadMapData();
  const W = map.width * SCALE;
  const H = map.height * SCALE;

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(W + 500, H + 500),
    new THREE.MeshLambertMaterial({ color: 0xedf4fa })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(W / 2, 0, H / 2);
  scene.add(ground);

  const pathMat = new THREE.MeshLambertMaterial({ color: 0xd5dfe8 });
  addPaths(map.paths || [], pathMat);

  if (map.lake) {
    const lakeMesh = new THREE.Mesh(
      new THREE.CircleGeometry(1, 32),
      new THREE.MeshLambertMaterial({ color: 0x89c4e8 })
    );
    lakeMesh.rotation.x = -Math.PI / 2;
    lakeMesh.scale.set(map.lake.rx * SCALE, map.lake.ry * SCALE, 1);
    lakeMesh.position.set(map.lake.x * SCALE, 0.04, map.lake.y * SCALE);
    scene.add(lakeMesh);
  }

  const mats = {
    wall: [
      new THREE.MeshLambertMaterial({ color: 0x8a5a44 }),
      new THREE.MeshLambertMaterial({ color: 0x7a6a5a }),
      new THREE.MeshLambertMaterial({ color: 0x9a6a50 }),
    ],
    churchWall: new THREE.MeshLambertMaterial({ color: 0x9aa4ae }),
    roof: new THREE.MeshLambertMaterial({ color: 0xe3eef8 }),
    spire: new THREE.MeshLambertMaterial({ color: 0x4b5d6b }),
    stone: new THREE.MeshLambertMaterial({ color: 0x7b8691 }),
    fence: new THREE.MeshLambertMaterial({ color: 0x6f4e37 }),
  };

  (map.buildings || []).forEach((b, i) => addBuilding(b, i, mats));

  for (const w of map.walls || []) {
    const wh = w.height || 2.5;
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(w.w * SCALE, wh, w.h * SCALE),
      w.type === "fence" ? mats.fence : mats.stone
    );
    mesh.position.set((w.x + w.w / 2) * SCALE, wh / 2, (w.y + w.h / 2) * SCALE);
    scene.add(mesh);
  }

  for (const lm of map.landmarks || []) {
    if (lm.type === "well") {
      const r = lm.r * SCALE;
      const base = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.05, 2.2, 12), mats.stone);
      base.position.set(lm.x * SCALE, 1.1, lm.y * SCALE);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(r * 1.25, 2.4, 4), mats.roof);
      roof.position.set(lm.x * SCALE, 5.2, lm.y * SCALE);
      const post1 = new THREE.Mesh(new THREE.BoxGeometry(0.4, 4.2, 0.4), mats.fence);
      post1.position.set(lm.x * SCALE - r * 0.7, 2.1, lm.y * SCALE);
      const post2 = post1.clone();
      post2.position.set(lm.x * SCALE + r * 0.7, 2.1, lm.y * SCALE);
      scene.add(base, roof, post1, post2);
    }
  }

  const treePositions = (map.trees || []).map((t) => ({
    x: t.x * SCALE,
    z: t.y * SCALE,
    r: t.r * SCALE,
  }));
  if (map.bounds) {
    addOuterScenery(W, H, map.bounds, treePositions);
  }

  if (treePositions.length) {
    const trunkGeo = new THREE.CylinderGeometry(0.45, 0.65, 3.2, 6);
    const crownGeo = new THREE.ConeGeometry(2.6, 8.2, 7);
    const trunks = new THREE.InstancedMesh(
      trunkGeo,
      new THREE.MeshLambertMaterial({ color: 0x5c3d28 }),
      treePositions.length
    );
    const crowns = new THREE.InstancedMesh(
      crownGeo,
      new THREE.MeshLambertMaterial({ color: 0x2d5a3f }),
      treePositions.length
    );
    const dummy = new THREE.Object3D();
    treePositions.forEach((tp, i) => {
      const s = tp.r / 2.5;
      dummy.position.set(tp.x, 1.6 * s, tp.z);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tp.x, 6.2 * s, tp.z);
      dummy.updateMatrix();
      crowns.setMatrixAt(i, dummy.matrix);
    });
    scene.add(trunks, crowns);
  }

  const rocks = map.rocks || [];
  if (rocks.length) {
    const rockInst = new THREE.InstancedMesh(
      new THREE.DodecahedronGeometry(1, 0),
      mats.stone,
      rocks.length
    );
    const dummy = new THREE.Object3D();
    rocks.forEach((rk, i) => {
      const s = rk.r * SCALE;
      dummy.position.set(rk.x * SCALE, s * 0.5, rk.y * SCALE);
      dummy.scale.set(s, s * 0.7, s);
      dummy.rotation.set(0, i * 1.1, 0);
      dummy.updateMatrix();
      rockInst.setMatrixAt(i, dummy.matrix);
    });
    scene.add(rockInst);
  }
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
  new THREE.CylinderGeometry(1.0, 1.0, 180, 16, 1, true),
  new THREE.MeshBasicMaterial({
    color: 0xffdd55,
    transparent: true,
    opacity: 0.35,
    side: THREE.DoubleSide,
    depthWrite: false,
    fog: false,
  })
);
beam.position.y = 90;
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
