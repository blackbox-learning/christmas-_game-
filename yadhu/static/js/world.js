import * as THREE from "three";
import { CAMERA_DIST, QUALITY_PRESETS, SCALE, getSavedQuality, getSavedSkyMode } from "./config.js";
import { createGablePrism, createGableRoofSlabs, mergeGeometries, placeGeo, tintGeometry } from "./geometry.js";
import { createKrampus } from "./krampus.js";
import { createSantaSleigh } from "./sleigh.js";

export const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

export const scene = new THREE.Scene();
const FOG_COLOR = 0x162231;
scene.background = new THREE.Color(FOG_COLOR);
scene.fog = new THREE.FogExp2(FOG_COLOR, QUALITY_PRESETS.medium.fogDensity);

export const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 1800);

// Horror midnight dusk lighting: cold hemisphere + moonlight + player flashlight
const hemiLight = new THREE.HemisphereLight(0x5b7ea8, 0x121923, 0.56);
scene.add(hemiLight);

const moonLight = new THREE.DirectionalLight(0x9cb9e6, 0.80);
moonLight.position.set(160, 240, 110);
moonLight.shadow.mapSize.set(1024, 1024);
moonLight.shadow.camera.near = 20;
moonLight.shadow.camera.far = 420;
moonLight.shadow.camera.left = -75;
moonLight.shadow.camera.right = 75;
moonLight.shadow.camera.top = 75;
moonLight.shadow.camera.bottom = -75;
moonLight.shadow.bias = -0.0008;
scene.add(moonLight);
scene.add(moonLight.target);

const flashlight = new THREE.SpotLight(0xffe4b8, 38, 62, 0.48, 0.65, 1.4);
scene.add(flashlight);
scene.add(flashlight.target);

// Midnight sky dome
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  fog: false,
  uniforms: {
    uTop: { value: new THREE.Color(0x040812) },
    uMid: { value: new THREE.Color(0x0e1a2b) },
    uHorizon: { value: new THREE.Color(FOG_COLOR) },
  },
  vertexShader: `
    varying vec3 vDir;
    void main() {
      vDir = normalize(position);
      vec4 wp = modelMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: `
    uniform vec3 uTop;
    uniform vec3 uMid;
    uniform vec3 uHorizon;
    varying vec3 vDir;
    void main() {
      float h = clamp(vDir.y, 0.0, 1.0);
      vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.28, h));
      col = mix(col, uTop, smoothstep(0.28, 0.85, h));
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const skyDome = new THREE.Mesh(new THREE.SphereGeometry(1600, 24, 16), skyMat);
scene.add(skyDome);

// Celestial Sun & Moon for Day / Night / Alto's Odyssey Cycle
function makeCelestialGlow(innerHex, outerHex) {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, innerHex);
  g.addColorStop(0.38, outerHex);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

const sunGroup = new THREE.Group();
const sunDiscMat = new THREE.MeshBasicMaterial({ color: 0xfff3c4, fog: false });
const sunDisc = new THREE.Mesh(new THREE.SphereGeometry(34, 16, 12), sunDiscMat);
const sunHaloMat = new THREE.SpriteMaterial({
  map: makeCelestialGlow("rgba(255,244,195,0.95)", "rgba(255,168,80,0.38)"),
  transparent: true,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  fog: false,
});
const sunHalo = new THREE.Sprite(sunHaloMat);
sunHalo.scale.set(210, 210, 1);
sunGroup.add(sunDisc, sunHalo);
scene.add(sunGroup);

const moonGroup = new THREE.Group();
const moonDisc = new THREE.Mesh(
  new THREE.SphereGeometry(24, 16, 12),
  new THREE.MeshBasicMaterial({ color: 0xe6f0ff, fog: false })
);
const moonHalo = new THREE.Sprite(
  new THREE.SpriteMaterial({
    map: makeCelestialGlow("rgba(220,236,255,0.8)", "rgba(120,165,235,0.22)"),
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  })
);
moonHalo.scale.set(145, 145, 1);
moonGroup.add(moonDisc, moonHalo);
scene.add(moonGroup);

addEventListener("resize", () => {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
});

// ---------- Quality state & dynamic High-tier point lights ----------
let currentQuality = getSavedQuality();
const MAX_SNOW = 3500;
let snowSystem = null;
let snowPositions = null;
let snowVelocities = null;
const extraPropsGroup = new THREE.Group();
scene.add(extraPropsGroup);

const lampPositions = [];
const warmLightSpots = [];
const pooledPointLights = [];
for (let i = 0; i < 4; i++) {
  const pl = new THREE.PointLight(0xff9338, 28, 32, 1.65);
  pl.visible = false;
  scene.add(pl);
  pooledPointLights.push(pl);
}

export function applyQuality(q) {
  const key = QUALITY_PRESETS[q] ? q : "medium";
  currentQuality = key;
  const preset = QUALITY_PRESETS[key];

  renderer.setPixelRatio(Math.min(devicePixelRatio, preset.maxPixelRatio));
  renderer.shadowMap.enabled = preset.shadows;
  moonLight.castShadow = preset.shadows;
  scene.fog.density = preset.fogDensity;
  extraPropsGroup.visible = preset.extraProps;
  flashlight.visible = Boolean(preset.flashlight);

  if (snowSystem) {
    snowSystem.geometry.setDrawRange(0, preset.snowCount);
  }
  for (let i = 0; i < pooledPointLights.length; i++) {
    pooledPointLights[i].visible = i < preset.pointLights && warmLightSpots.length > 0;
  }
  return key;
}

export function getQuality() {
  return currentQuality;
}

export function getRenderStats() {
  return {
    calls: renderer.info.render.calls,
    triangles: renderer.info.render.triangles,
    quality: currentQuality,
  };
}

let mapPromise = null;
let loadedMap = null;
export function loadMapData() {
  if (!mapPromise) {
    mapPromise = fetch("/static/map.json")
      .then((r) => {
        if (!r.ok) throw new Error(`Failed to load map.json (${r.status})`);
        return r.json();
      })
      .then((m) => {
        loadedMap = m;
        return m;
      });
  }
  return mapPromise;
}

export function getLoadedMap() {
  return loadedMap;
}

function hash2d(x, z) {
  const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  return s - Math.floor(s);
}

function createSnowflakeTexture() {
  const c = document.createElement("canvas");
  c.width = 32;
  c.height = 32;
  const ctx = c.getContext("2d");
  const grad = ctx.createRadialGradient(16, 16, 1, 16, 16, 15);
  grad.addColorStop(0, "rgba(255,255,255,0.95)");
  grad.addColorStop(0.5, "rgba(220,235,255,0.65)");
  grad.addColorStop(1, "rgba(220,235,255,0.0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
}

function initSnowParticles() {
  const geo = new THREE.BufferGeometry();
  snowPositions = new Float32Array(MAX_SNOW * 3);
  snowVelocities = new Float32Array(MAX_SNOW * 3);

  for (let i = 0; i < MAX_SNOW; i++) {
    snowPositions[i * 3] = (Math.random() - 0.5) * 110;
    snowPositions[i * 3 + 1] = Math.random() * 40;
    snowPositions[i * 3 + 2] = (Math.random() - 0.5) * 110;

    snowVelocities[i * 3] = 1.2 + Math.random() * 1.4;       // gentle wind X
    snowVelocities[i * 3 + 1] = -(4.5 + Math.random() * 4.0); // fall speed
    snowVelocities[i * 3 + 2] = 0.5 + Math.random() * 1.1;   // wind Z
  }

  geo.setAttribute("position", new THREE.BufferAttribute(snowPositions, 3));
  geo.setDrawRange(0, QUALITY_PRESETS[currentQuality].snowCount);

  const mat = new THREE.PointsMaterial({
    map: createSnowflakeTexture(),
    color: 0xeaf4ff,
    size: 0.45,
    transparent: true,
    opacity: 0.8,
    depthWrite: false,
    fog: false,
  });
  snowSystem = new THREE.Points(geo, mat);
  snowSystem.frustumCulled = false;
  scene.add(snowSystem);
}

function buildGroundAndMountains(map) {
  const W = map.width * SCALE;
  const H = map.height * SCALE;
  const bMinX = (map.bounds ? map.bounds.minX : 160) * SCALE;
  const bMaxX = (map.bounds ? map.bounds.maxX : map.width - 160) * SCALE;
  const bMinZ = (map.bounds ? map.bounds.minY : 160) * SCALE;
  const bMaxZ = (map.bounds ? map.bounds.maxY : map.height - 160) * SCALE;

  // Subdivided ground with flat playable interior and rolling snowy foothills outside bounds
  const gGeo = new THREE.PlaneGeometry(W + 1600, H + 1600, 200, 140);
  gGeo.rotateX(-Math.PI / 2);
  gGeo.translate(W / 2, 0, H / 2);

  const pos = gGeo.attributes.position;
  const cols = new Float32Array(pos.count * 3);
  const cLight = new THREE.Color(0xcbdced);
  const cDeep = new THREE.Color(0x9cb4cc);
  const cSlope = new THREE.Color(0x768ca4);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const ox = Math.max(0, bMinX - 1 - x, x - (bMaxX + 1));
    const oz = Math.max(0, bMinZ - 1 - z, z - (bMaxZ + 1));
    const out = Math.hypot(ox, oz);

    if (out > 0) {
      const undulate = (Math.sin(x * 0.045) * Math.cos(z * 0.045) + 1) * 0.5;
      const hill = Math.min(36, out * 0.16 + undulate * Math.min(10, out * 0.12));
      pos.setY(i, hill);
    }

    const n = hash2d(Math.round(x * 0.2), Math.round(z * 0.2));
    tmp.copy(cDeep).lerp(cLight, n);
    if (out > 15) {
      tmp.lerp(cSlope, Math.min(0.65, (out - 15) / 140));
    }
    cols[i * 3] = tmp.r;
    cols[i * 3 + 1] = tmp.g;
    cols[i * 3 + 2] = tmp.b;
  }
  gGeo.setAttribute("color", new THREE.BufferAttribute(cols, 3));
  gGeo.computeVertexNormals();

  const ground = new THREE.Mesh(
    gGeo,
    new THREE.MeshLambertMaterial({ vertexColors: true })
  );
  ground.receiveShadow = true;
  scene.add(ground);

  // Trodden village paths
  const pathGeos = [];
  for (const p of map.paths || []) {
    const dx = (p.x2 - p.x1) * SCALE;
    const dz = (p.y2 - p.y1) * SCALE;
    const len = Math.hypot(dx, dz) + p.width * SCALE * 0.5;
    const strip = new THREE.PlaneGeometry(len, p.width * SCALE);
    strip.rotateX(-Math.PI / 2);
    placeGeo(
      strip,
      ((p.x1 + p.x2) / 2) * SCALE,
      0.03,
      ((p.y1 + p.y2) / 2) * SCALE,
      -Math.atan2(dz, dx)
    );
    pathGeos.push(strip);
  }
  if (pathGeos.length) {
    const pathMesh = new THREE.Mesh(
      mergeGeometries(pathGeos),
      new THREE.MeshLambertMaterial({ color: 0x7e92a8 })
    );
    pathMesh.receiveShadow = true;
    scene.add(pathMesh);
  }

  // Glossy frozen lake + snowy bank
  if (map.lake) {
    const rim = new THREE.Mesh(
      new THREE.CircleGeometry(1, 36),
      new THREE.MeshLambertMaterial({ color: 0xb7cde0 })
    );
    rim.rotation.x = -Math.PI / 2;
    rim.scale.set(map.lake.rx * SCALE + 2.2, map.lake.ry * SCALE + 2.2, 1);
    rim.position.set(map.lake.x * SCALE, 0.02, map.lake.y * SCALE);
    rim.receiveShadow = true;

    const lake = new THREE.Mesh(
      new THREE.CircleGeometry(1, 36),
      new THREE.MeshPhongMaterial({
        color: 0x5c8fb6,
        specular: 0xd6eeff,
        shininess: 95,
      })
    );
    lake.rotation.x = -Math.PI / 2;
    lake.scale.set(map.lake.rx * SCALE, map.lake.ry * SCALE, 1);
    lake.position.set(map.lake.x * SCALE, 0.045, map.lake.y * SCALE);
    lake.receiveShadow = true;
    scene.add(rim, lake);
  }

  // Merged two-tier snow-capped mountain ring strictly outside playable bounds on all edges & corners
  const mtnGeos = [];
  const cRock = new THREE.Color(0x273547);
  const cSnow = new THREE.Color(0xb6cbe0);
  const halfW = (bMaxX - bMinX) / 2;
  const halfH = (bMaxZ - bMinZ) / 2;
  const centerX = (bMinX + bMaxX) / 2;
  const centerZ = (bMinZ + bMaxZ) / 2;
  const rings = [
    { count: 160, extraPad: 2.0, minH: 64, varH: 40, minRad: 48, varRad: 18 },
    { count: 90, extraPad: 72, minH: 125, varH: 65, minRad: 95, varRad: 32 },
  ];
  for (const ring of rings) {
    for (let i = 0; i < ring.count; i++) {
      const t = (i / ring.count) * Math.PI * 2 + (ring.minH > 80 ? 0.08 : 0);
      const mh = ring.minH + ((i * 17) % 5) * (ring.varH / 4);
      const mr = ring.minRad + ((i * 11) % 4) * (ring.varRad / 3);
      const dirX = Math.cos(t);
      const dirZ = Math.sin(t);
      const rectDist = 1 / Math.max(Math.abs(dirX) / halfW, Math.abs(dirZ) / halfH);
      const pad = mr + ring.extraPad + (ring.minH > 80 ? (i % 3) * 14 : (i % 2) * 3);
      let px = centerX + dirX * (rectDist + pad);
      let pz = centerZ + dirZ * (rectDist + pad);
      // Guarantee perpendicular clearance >= mr + extraPad on slanted sides & corners
      const minClear = mr + ring.extraPad;
      const dxWall = Math.abs(px - centerX) - halfW;
      const dzWall = Math.abs(pz - centerZ) - halfH;
      if (dxWall < minClear && dzWall < minClear) {
        if (dxWall >= dzWall) {
          px = centerX + Math.sign(dirX || 1) * (halfW + minClear);
        } else {
          pz = centerZ + Math.sign(dirZ || 1) * (halfH + minClear);
        }
      }
      const cone = new THREE.ConeGeometry(mr, mh, 6).toNonIndexed();
      cone.rotateY(i * 0.75);
      cone.translate(px, mh / 2 - 4, pz);

      const p = cone.attributes.position;
      const mc = new Float32Array(p.count * 3);
      for (let v = 0; v < p.count; v++) {
        const yNorm = Math.max(0, Math.min(1, p.getY(v) / mh));
        tmp.copy(cRock).lerp(cSnow, yNorm > 0.45 ? (yNorm - 0.45) / 0.55 : 0);
        mc[v * 3] = tmp.r;
        mc[v * 3 + 1] = tmp.g;
        mc[v * 3 + 2] = tmp.b;
      }
      cone.setAttribute("color", new THREE.BufferAttribute(mc, 3));
      mtnGeos.push(cone);
    }
  }
  const mountainMesh = new THREE.Mesh(
    mergeGeometries(mtnGeos),
    new THREE.MeshLambertMaterial({ vertexColors: true })
  );
  scene.add(mountainMesh);
}

let millSailsGroup = null;

function buildVillageStructures(map) {
  const stoneGeos = [];
  const timberGeos = [];
  const roofWoodGeos = [];
  const snowGeos = [];
  const chimneyGeos = [];
  const windowGeos = [];

  const woodTints = [0x453026, 0x382820, 0x52392d, 0x312622];
  const stoneTint = 0x5d6773;
  const churchStoneTint = 0x6f7a87;

  const addWindow = (wx, wy, wz, w, h, d, rotY = 0) => {
    windowGeos.push(placeGeo(new THREE.BoxGeometry(w, h, d), wx, wy, wz, rotY));
  };

  (map.buildings || []).forEach((b, idx) => {
    const bw = b.w * SCALE;
    const bd = b.h * SCALE;
    const h = b.height || 5.8;
    const cx = (b.x + b.w / 2) * SCALE;
    const cz = (b.y + b.h / 2) * SCALE;

    if (b.type === "church") {
      // Stone nave + steep snow-capped gable roof
      stoneGeos.push(placeGeo(new THREE.BoxGeometry(bw, 7.2, bd), cx, 3.6, cz, 0, churchStoneTint));
      const naveGable = createGablePrism(bd, 4.4, bw);
      stoneGeos.push(placeGeo(naveGable, cx, 7.2, cz, Math.PI / 2, churchStoneTint));
      roofWoodGeos.push(placeGeo(createGableRoofSlabs(bd, 4.4, bw, 0.7, 0.35), cx, 7.1, cz, Math.PI / 2));
      snowGeos.push(placeGeo(createGableRoofSlabs(bd - 0.1, 4.4, bw - 0.1, 0.75, 0.32), cx, 7.42, cz, Math.PI / 2));

      // Tall steeple & spire
      const sx = cx - bw * 0.28;
      stoneGeos.push(placeGeo(new THREE.BoxGeometry(5.6, h, 5.6), sx, h / 2, cz, 0, churchStoneTint));
      roofWoodGeos.push(placeGeo(new THREE.ConeGeometry(4.4, 8.6, 4), sx, h + 4.3, cz, Math.PI / 4));
      snowGeos.push(placeGeo(new THREE.ConeGeometry(4.1, 3.0, 4), sx, h + 7.2, cz, Math.PI / 4));

      // Glowing lancet windows
      for (const zOff of [-bd * 0.51, bd * 0.51]) {
        for (let k = -1; k <= 1; k++) {
          addWindow(cx + k * (bw * 0.25), 4.0, cz + zOff, 1.3, 3.2, 0.25);
        }
      }
      for (const xOff of [-2.85, 2.85]) {
        addWindow(sx + xOff, h - 2.2, cz, 0.25, 2.4, 1.2);
      }
      addWindow(sx, h - 2.2, cz + 2.85, 1.2, 2.4, 0.25);
      addWindow(sx, h - 2.2, cz - 2.85, 1.2, 2.4, 0.25);
      return;
    }

    if (b.type === "mill") {
      const baseH = h * 0.62;
      const upperH = h * 0.42;
      stoneGeos.push(placeGeo(new THREE.BoxGeometry(bw, baseH, bd), cx, baseH / 2, cz, 0, stoneTint));
      timberGeos.push(placeGeo(new THREE.BoxGeometry(bw * 0.82, upperH, bd * 0.82), cx, baseH + upperH / 2, cz, 0, woodTints[0]));
      roofWoodGeos.push(placeGeo(new THREE.ConeGeometry(bw * 0.64, 4.6, 4), cx, baseH + upperH + 2.3, cz, Math.PI / 4));
      snowGeos.push(placeGeo(new THREE.ConeGeometry(bw * 0.61, 3.8, 4), cx, baseH + upperH + 2.8, cz, Math.PI / 4));

      addWindow(cx, baseH * 0.55, cz + bd * 0.505, 1.8, 2.0, 0.25);
      addWindow(cx + bw * 0.415, baseH + upperH * 0.45, cz, 0.25, 1.6, 1.6);
      addWindow(cx - bw * 0.415, baseH + upperH * 0.45, cz, 0.25, 1.6, 1.6);

      // Rotating wooden windmill sails on the south face
      millSailsGroup = new THREE.Group();
      millSailsGroup.position.set(cx, baseH + upperH * 0.55, cz + bd * 0.46);
      const sailMat = new THREE.MeshLambertMaterial({ color: 0x3b2a20 });
      const clothMat = new THREE.MeshLambertMaterial({ color: 0xc8d2dc });
      for (let a = 0; a < 4; a++) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.45, 7.6, 0.3), sailMat);
        arm.position.set(0, 3.8, 0);
        const sail = new THREE.Mesh(new THREE.BoxGeometry(1.7, 5.2, 0.12), clothMat);
        sail.position.set(0.9, 4.3, 0.05);
        const pivot = new THREE.Group();
        pivot.rotation.z = (a * Math.PI) / 2 + 0.35;
        pivot.add(arm, sail);
        millSailsGroup.add(pivot);
      }
      millSailsGroup.castShadow = true;
      scene.add(millSailsGroup);
      return;
    }

    // Standard Nordic cottage / 2-story house / gatehouse
    const orientAlongX = bw >= bd;
    const span = orientAlongX ? bd : bw;
    const length = orientAlongX ? bw : bd;
    const rotY = orientAlongX ? Math.PI / 2 : 0;

    const stoneH = b.type === "gatehouse" ? h * 0.68 : 1.2;
    const wallH = h - stoneH;
    const roofH = Math.min(4.6, span * 0.34 + 1.2);
    const woodTint = woodTints[idx % woodTints.length];

    stoneGeos.push(placeGeo(new THREE.BoxGeometry(bw + 0.3, stoneH, bd + 0.3), cx, stoneH / 2, cz, 0, stoneTint));
    timberGeos.push(placeGeo(new THREE.BoxGeometry(bw, wallH, bd), cx, stoneH + wallH / 2, cz, 0, woodTint));

    // Gable prism & snow-capped steep roof
    timberGeos.push(placeGeo(createGablePrism(span, roofH, length), cx, h, cz, rotY, woodTint));
    roofWoodGeos.push(placeGeo(createGableRoofSlabs(span, roofH, length, 0.65, 0.32), cx, h - 0.05, cz, rotY));
    snowGeos.push(placeGeo(createGableRoofSlabs(span - 0.1, roofH, length - 0.1, 0.7, 0.36), cx, h + 0.28, cz, rotY));

    // Stone chimney + snow cap
    const chX = cx + (idx % 2 === 0 ? bw * 0.22 : -bw * 0.22);
    const chZ = cz + (idx % 3 === 0 ? bd * 0.18 : -bd * 0.18);
    const chH = roofH + 1.8;
    chimneyGeos.push(placeGeo(new THREE.BoxGeometry(1.4, chH, 1.4), chX, h + chH / 2 - 0.3, chZ));
    snowGeos.push(placeGeo(new THREE.BoxGeometry(1.6, 0.35, 1.6), chX, h + chH - 0.15, chZ));

    // Warm orange windows on walls
    const winY = stoneH + wallH * 0.52;
    const winCountX = bw > 14 ? 2 : 1;
    for (let k = 0; k < winCountX; k++) {
      const off = winCountX === 2 ? (k === 0 ? -bw * 0.24 : bw * 0.24) : 0;
      addWindow(cx + off, winY, cz + bd / 2 + 0.08, 1.5, 1.6, 0.2);
      addWindow(cx + off, winY, cz - bd / 2 - 0.08, 1.5, 1.6, 0.2);
    }
    addWindow(cx + bw / 2 + 0.08, winY, cz, 0.2, 1.6, 1.5);
    addWindow(cx - bw / 2 - 0.08, winY, cz, 0.2, 1.6, 1.5);
  });

  // Stone walls & wooden post-and-rail fences
  for (const w of map.walls || []) {
    const ww = w.w * SCALE;
    const wd = w.h * SCALE;
    const wh = w.height || 2.5;
    const cx = (w.x + w.w / 2) * SCALE;
    const cz = (w.y + w.h / 2) * SCALE;

    if (w.type === "fence") {
      const alongX = ww >= wd;
      const len = alongX ? ww : wd;
      const posts = Math.max(2, Math.round(len / 2.6) + 1);
      for (let i = 0; i < posts; i++) {
        const t = posts === 1 ? 0 : (i / (posts - 1) - 0.5) * (len - 0.4);
        const px = cx + (alongX ? t : 0);
        const pz = cz + (alongX ? 0 : t);
        timberGeos.push(placeGeo(new THREE.BoxGeometry(0.38, wh, 0.38), px, wh / 2, pz, 0, woodTints[1]));
      }
      const railLen = len;
      const rotY = alongX ? 0 : Math.PI / 2;
      timberGeos.push(placeGeo(new THREE.BoxGeometry(railLen, 0.22, 0.22), cx, wh * 0.42, cz, rotY, woodTints[0]));
      timberGeos.push(placeGeo(new THREE.BoxGeometry(railLen, 0.22, 0.22), cx, wh * 0.78, cz, rotY, woodTints[0]));
    } else {
      stoneGeos.push(placeGeo(new THREE.BoxGeometry(ww, wh, wd), cx, wh / 2, cz, 0, stoneTint));
      snowGeos.push(placeGeo(new THREE.BoxGeometry(ww + 0.25, 0.28, wd + 0.25), cx, wh + 0.14, cz));
    }
  }

  // Central Square Well
  for (const lm of map.landmarks || []) {
    if (lm.type !== "well") continue;
    const r = lm.r * SCALE;
    const wx = lm.x * SCALE;
    const wz = lm.y * SCALE;
    stoneGeos.push(placeGeo(new THREE.CylinderGeometry(r, r * 1.08, 2.2, 12), wx, 1.1, wz, 0, stoneTint));
    timberGeos.push(placeGeo(new THREE.BoxGeometry(0.45, 4.4, 0.45), wx - r * 0.72, 2.2, wz, 0, woodTints[0]));
    timberGeos.push(placeGeo(new THREE.BoxGeometry(0.45, 4.4, 0.45), wx + r * 0.72, 2.2, wz, 0, woodTints[0]));
    roofWoodGeos.push(placeGeo(new THREE.ConeGeometry(r * 1.35, 2.5, 4), wx, 5.4, wz, Math.PI / 4));
    snowGeos.push(placeGeo(new THREE.ConeGeometry(r * 1.25, 2.1, 4), wx, 5.75, wz, Math.PI / 4));
    addWindow(wx, 4.1, wz, 0.55, 0.7, 0.55);
  }

  let windowMeshRef = null;
  const addMerged = (geos, mat, castShadow = true) => {
    if (!geos.length) return null;
    const mesh = new THREE.Mesh(mergeGeometries(geos), mat);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  };

  addMerged(stoneGeos, new THREE.MeshLambertMaterial({ vertexColors: true }));
  addMerged(timberGeos, new THREE.MeshLambertMaterial({ vertexColors: true }));
  addMerged(roofWoodGeos, new THREE.MeshLambertMaterial({ color: 0x31251f }));
  addMerged(snowGeos, new THREE.MeshLambertMaterial({ color: 0xdbe7f3 }));
  addMerged(chimneyGeos, new THREE.MeshLambertMaterial({ color: 0x525760 }));
  windowMeshRef = addMerged(
    windowGeos,
    new THREE.MeshLambertMaterial({
      color: 0xffb357,
      emissive: 0xff8c24,
      emissiveIntensity: 1.3,
    }),
    false
  );
  villageWindowMesh = windowMeshRef;
}

function buildPineVariant(variantIdx) {
  const configs = [
    { trunkH: 3.4, tiers: [[2.9, 4.6, 3.8], [2.2, 4.0, 6.2], [1.4, 3.2, 8.2]] },
    { trunkH: 3.0, tiers: [[3.2, 4.2, 3.5], [2.4, 3.8, 5.7], [1.5, 3.0, 7.6]] },
    { trunkH: 2.6, tiers: [[2.6, 3.8, 3.1], [1.8, 3.2, 5.1], [1.1, 2.5, 6.8]] },
  ];
  const cfg = configs[variantIdx % configs.length];
  const trunk = new THREE.CylinderGeometry(0.42, 0.68, cfg.trunkH, 6);
  trunk.translate(0, cfg.trunkH / 2, 0);

  const foliageGeos = [];
  const snowGeos = [];
  for (const [rad, h, yCenter] of cfg.tiers) {
    const f = new THREE.ConeGeometry(rad, h, 7);
    f.translate(0, yCenter, 0);
    foliageGeos.push(f);

    const s = new THREE.ConeGeometry(rad * 0.86, h * 0.52, 7);
    s.translate(0, yCenter + h * 0.27, 0);
    snowGeos.push(s);
  }
  return {
    trunk,
    foliage: mergeGeometries(foliageGeos),
    snow: mergeGeometries(snowGeos),
  };
}

function buildInstancedProps(map) {
  const W = map.width * SCALE;
  const H = map.height * SCALE;

  // Gather interior pines (mountains form the outer valley boundary)
  const allTrees = (map.trees || []).map((t) => ({
    x: t.x * SCALE,
    z: t.y * SCALE,
    r: t.r * SCALE,
  }));

  // Partition across 3 snow-dusted pine variants
  const buckets = [[], [], []];
  allTrees.forEach((tp, idx) => buckets[idx % 3].push(tp));

  const trunkMat = new THREE.MeshLambertMaterial({ color: 0x452f21 });
  const pineMat = new THREE.MeshLambertMaterial({ color: 0x1e3f30 });
  const snowCapMat = new THREE.MeshLambertMaterial({ color: 0xd4e2f0 });
  const dummy = new THREE.Object3D();

  buckets.forEach((list, vIdx) => {
    if (!list.length) return;
    const variant = buildPineVariant(vIdx);
    const trunks = new THREE.InstancedMesh(variant.trunk, trunkMat, list.length);
    const foliages = new THREE.InstancedMesh(variant.foliage, pineMat, list.length);
    const snows = new THREE.InstancedMesh(variant.snow, snowCapMat, list.length);
    foliages.castShadow = true;
    foliages.receiveShadow = true;
    snows.receiveShadow = true;

    list.forEach((tp, i) => {
      const s = (tp.r / 2.5) * (0.92 + hash2d(tp.x, tp.z) * 0.22);
      dummy.position.set(tp.x, 0, tp.z);
      dummy.rotation.set(0, hash2d(tp.z, tp.x) * Math.PI * 2, 0);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);
      foliages.setMatrixAt(i, dummy.matrix);
      snows.setMatrixAt(i, dummy.matrix);
    });
    scene.add(trunks, foliages, snows);
  });

  // Snow-dusted boulders
  const rocks = map.rocks || [];
  if (rocks.length) {
    const rGeo = new THREE.DodecahedronGeometry(1, 0).toNonIndexed();
    const p = rGeo.attributes.position;
    const rc = new Float32Array(p.count * 3);
    const cBase = new THREE.Color(0x4c5866);
    const cTop = new THREE.Color(0xd2e0ee);
    const tmp = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      tmp.copy(p.getY(i) > 0.22 ? cTop : cBase);
      rc[i * 3] = tmp.r;
      rc[i * 3 + 1] = tmp.g;
      rc[i * 3 + 2] = tmp.b;
    }
    rGeo.setAttribute("color", new THREE.BufferAttribute(rc, 3));

    const rockInst = new THREE.InstancedMesh(
      rGeo,
      new THREE.MeshLambertMaterial({ vertexColors: true }),
      rocks.length
    );
    rockInst.castShadow = true;
    rockInst.receiveShadow = true;
    rocks.forEach((rk, i) => {
      const s = rk.r * SCALE;
      dummy.position.set(rk.x * SCALE, s * 0.45, rk.y * SCALE);
      dummy.scale.set(s, s * 0.72, s);
      dummy.rotation.set(0, i * 1.1, 0);
      dummy.updateMatrix();
      rockInst.setMatrixAt(i, dummy.matrix);
    });
    scene.add(rockInst);
  }

  // Lamp posts scaled automatically with map dimensions
  lampPositions.length = 0;
  const kx = map.width / 8000;
  const ky = map.height / 5400;
  const lampCoords = [
    [900, 2580], [900, 2820], [1600, 2580], [2350, 2820], [3100, 2580],
    [3560, 2460], [4040, 2460], [3560, 2940], [4040, 2940],
    [3690, 1780], [3910, 3550], [4550, 2580], [5350, 2820], [6150, 2580],
    [6850, 2820], [1360, 1360], [2500, 1460], [5260, 1400], [5880, 1400],
    [2050, 4000], [5350, 3850], [6150, 3380], [2500, 2700], [6150, 1960],
  ];
  for (const [lx, ly] of lampCoords) {
    const v = new THREE.Vector3(lx * kx * SCALE + 0.65, 3.8, ly * ky * SCALE);
    lampPositions.push(v);
    warmLightSpots.push(v);
  }
  const postGeo = mergeGeometries([
    placeGeo(new THREE.CylinderGeometry(0.16, 0.22, 4.4, 6), 0, 2.2, 0),
    placeGeo(new THREE.BoxGeometry(0.8, 0.16, 0.16), 0.35, 4.25, 0),
  ]);
  const lampPosts = new THREE.InstancedMesh(
    postGeo,
    new THREE.MeshLambertMaterial({ color: 0x262930 }),
    lampPositions.length
  );
  const lampBulbs = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.55, 0.65, 0.55),
    new THREE.MeshLambertMaterial({ color: 0xffc870, emissive: 0xff9a2e, emissiveIntensity: 1.5 }),
    lampPositions.length
  );
  villageLampBulbs = lampBulbs;
  lampPositions.forEach((lp, i) => {
    dummy.position.set(lp.x - 0.65, 0, lp.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    lampPosts.setMatrixAt(i, dummy.matrix);

    dummy.position.set(lp.x, 3.9, lp.z);
    dummy.updateMatrix();
    lampBulbs.setMatrixAt(i, dummy.matrix);
  });
  scene.add(lampPosts, lampBulbs);

  // Decorative barrels & crates beside buildings (hidden on Low quality)
  const barrelCoords = [];
  const crateCoords = [];
  (map.buildings || []).forEach((b, idx) => {
    if (b.type === "church") return;
    const cx = (b.x + b.w / 2) * SCALE;
    const cz = (b.y + b.h / 2) * SCALE;
    const sideX = idx % 2 === 0 ? (b.w * SCALE) / 2 + 0.8 : -(b.w * SCALE) / 2 - 0.8;
    const sideZ = (b.h * SCALE) / 2 + 0.7;
    if (idx % 2 === 0) {
      barrelCoords.push([cx + sideX, cz - 1.2], [cx + sideX, cz - 0.1]);
    } else {
      crateCoords.push([cx - 1.2, cz + sideZ], [cx + 0.1, cz + sideZ]);
    }
  });

  if (barrelCoords.length) {
    const barrels = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.52, 0.48, 1.25, 8),
      new THREE.MeshLambertMaterial({ color: 0x5c3e2b }),
      barrelCoords.length
    );
    barrels.castShadow = true;
    barrelCoords.forEach(([bx, bz], i) => {
      dummy.position.set(bx, 0.62, bz);
      dummy.rotation.set(0, i * 0.5, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      barrels.setMatrixAt(i, dummy.matrix);
    });
    extraPropsGroup.add(barrels);
  }
  if (crateCoords.length) {
    const crates = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1.2, 1.1, 1.2),
      new THREE.MeshLambertMaterial({ color: 0x6b4c35 }),
      crateCoords.length
    );
    crates.castShadow = true;
    crateCoords.forEach(([cx, cz], i) => {
      dummy.position.set(cx, 0.55, cz);
      dummy.rotation.set(0, (i % 4) * 0.35, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      crates.setMatrixAt(i, dummy.matrix);
    });
    extraPropsGroup.add(crates);
  }
}

const cameraColliders = [];
let currentCamDist = CAMERA_DIST;

function registerCameraColliders(map) {
  cameraColliders.length = 0;
  for (const b of map.buildings || []) {
    const h = b.height || 5.8;
    const roofH = b.type === "church" ? h + 8.5 : b.type === "mill" ? h + 4.5 : h + 3.2;
    cameraColliders.push({
      minX: b.x * SCALE,
      maxX: (b.x + b.w) * SCALE,
      minZ: b.y * SCALE,
      maxZ: (b.y + b.h) * SCALE,
      maxY: roofH,
    });
  }
  for (const w of map.walls || []) {
    if (w.type !== "stone_wall") continue;
    cameraColliders.push({
      minX: w.x * SCALE,
      maxX: (w.x + w.w) * SCALE,
      minZ: w.y * SCALE,
      maxZ: (w.y + w.h) * SCALE,
      maxY: (w.height || 2.5) + 0.3,
    });
  }
}

const bonfireFlames = [];
const boostMeshes = [];
const portalRings = [];
let villageWindowMesh = null;
let villageLampBulbs = null;

// Extraction Shrine visuals (base ring + 4 rune pillars + sky beam + capture ring)
const shrineGroup = new THREE.Group();
const shrineBaseRing = new THREE.Mesh(
  new THREE.RingGeometry(8.4, 9.2, 36),
  new THREE.MeshBasicMaterial({
    color: 0x38f2b8,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
  })
);
shrineBaseRing.rotation.x = -Math.PI / 2;
shrineBaseRing.position.y = 0.08;

const shrineProgRing = new THREE.Mesh(
  new THREE.CircleGeometry(8.4, 36),
  new THREE.MeshBasicMaterial({
    color: 0xffe066,
    transparent: true,
    opacity: 0.35,
    side: THREE.DoubleSide,
    depthWrite: false,
  })
);
shrineProgRing.rotation.x = -Math.PI / 2;
shrineProgRing.position.y = 0.09;
shrineProgRing.scale.setScalar(0.01);

const shrineSkyBeam = new THREE.Mesh(
  new THREE.CylinderGeometry(1.6, 2.8, 120, 16, 1, true),
  new THREE.MeshBasicMaterial({
    color: 0x45f5b8,
    transparent: true,
    opacity: 0.28,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  })
);
shrineSkyBeam.position.y = 60;
shrineGroup.add(shrineBaseRing, shrineProgRing, shrineSkyBeam);
const shrinePillarMat = new THREE.MeshLambertMaterial({ color: 0x4a5b6e, emissive: 0x10332a });
for (let i = 0; i < 4; i++) {
  const ang = (i / 4) * Math.PI * 2 + Math.PI / 4;
  const pil = new THREE.Mesh(new THREE.BoxGeometry(0.9, 4.4, 0.9), shrinePillarMat);
  pil.position.set(Math.cos(ang) * 9.0, 2.2, Math.sin(ang) * 9.0);
  shrineGroup.add(pil);
}
shrineGroup.visible = false;
scene.add(shrineGroup);

// Pools for flying snowballs/blaster bolts/bombs/rockets/mines, bonus presents, weapon crates, team gifts & bases
const snowballPool = [];
const bonusGiftPool = [];
const teamGiftPool = [];
const weaponCratePool = [];
const teamBaseGroups = [];
let sbWhiteMat = null;
let sbRedMat = null;
let sbGreenMat = null;
let sbBombMat = null;
let sbRocketMat = null;
let sbMineMat = null;
let sbMinigunMat = null;
let sbFreezeMat = null;
let shockwaveRing = null;
let shockwaveAge = 99;

function makeBaseZone(colorHex, glowHex) {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(13.5, 15.8, 36),
    new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.08;

  const innerFill = new THREE.Mesh(
    new THREE.CircleGeometry(13.5, 36),
    new THREE.MeshBasicMaterial({
      color: glowHex,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  innerFill.rotation.x = -Math.PI / 2;
  innerFill.position.y = 0.06;

  const skyPillar = new THREE.Mesh(
    new THREE.CylinderGeometry(1.1, 2.5, 85, 14, 1, true),
    new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    })
  );
  skyPillar.position.y = 42.5;

  const postMat = new THREE.MeshLambertMaterial({ color: colorHex, emissive: glowHex, emissiveIntensity: 0.7 });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.95, 5.8, 0.95), postMat);
    post.position.set(Math.cos(a) * 14.5, 2.9, Math.sin(a) * 14.5);
    g.add(post);
  }
  g.add(ring, innerFill, skyPillar);
  g.visible = false;
  scene.add(g);
  return { group: g, ring };
}

function ensureDynamicPools() {
  if (snowballPool.length) return;
  const sbGeo = new THREE.SphereGeometry(0.45, 8, 6);
  sbWhiteMat = new THREE.MeshBasicMaterial({ color: 0xdff4ff, fog: false });
  sbRedMat = new THREE.MeshBasicMaterial({ color: 0xff5a42, fog: false });
  sbGreenMat = new THREE.MeshBasicMaterial({ color: 0x45ff82, fog: false });
  sbBombMat = new THREE.MeshBasicMaterial({ color: 0xff7b1c, fog: false });
  sbRocketMat = new THREE.MeshBasicMaterial({ color: 0x38e8ff, fog: false });
  sbMineMat = new THREE.MeshBasicMaterial({ color: 0xff2a55, fog: false });
  sbMinigunMat = new THREE.MeshBasicMaterial({ color: 0xffe45e, fog: false });
  sbFreezeMat = new THREE.MeshBasicMaterial({ color: 0x99f2ff, fog: false });
  shockwaveRing = new THREE.Mesh(
    new THREE.RingGeometry(0.7, 1.0, 40),
    new THREE.MeshBasicMaterial({
      color: 0x52f2ff,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  shockwaveRing.rotation.x = -Math.PI / 2;
  shockwaveRing.position.y = 0.25;
  shockwaveRing.visible = false;
  scene.add(shockwaveRing);
  for (let i = 0; i < 60; i++) {
    const m = new THREE.Mesh(sbGeo, sbWhiteMat);
    m.visible = false;
    scene.add(m);
    snowballPool.push(m);
  }
  const wcBoxGeo = new THREE.BoxGeometry(1.5, 1.5, 1.5);
  const wcRingGeo = new THREE.TorusGeometry(1.25, 0.14, 6, 16);
  const wcBoxMat = new THREE.MeshLambertMaterial({ color: 0x9b4dff, emissive: 0x4a1299 });
  const wcRingMat = new THREE.MeshBasicMaterial({ color: 0xffe066 });
  for (let i = 0; i < 18; i++) {
    const g = new THREE.Group();
    const c = new THREE.Mesh(wcBoxGeo, wcBoxMat);
    const r = new THREE.Mesh(wcRingGeo, wcRingMat);
    r.rotation.x = Math.PI / 2;
    g.add(c, r);
    g.visible = false;
    scene.add(g);
    weaponCratePool.push(g);
  }
  const bgBoxMat = new THREE.MeshLambertMaterial({ color: 0x2ad67a, emissive: 0x0b5e32 });
  const bgRibMat = new THREE.MeshLambertMaterial({ color: 0xffd24d, emissive: 0x664400 });
  for (let i = 0; i < 6; i++) {
    const g = new THREE.Group();
    const b = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, 1.1), bgBoxMat);
    const r1 = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.2, 0.22), bgRibMat);
    const r2 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.2, 1.2), bgRibMat);
    g.add(b, r1, r2);
    g.visible = false;
    scene.add(g);
    bonusGiftPool.push(g);
  }

  // Team Mode multiple collectible gifts + glowing street beacons
  const tgBoxMat = new THREE.MeshLambertMaterial({ color: 0xffcc33, emissive: 0x884c00 });
  const tgRibMat = new THREE.MeshLambertMaterial({ color: 0xd62839 });
  const tgBeamMat = new THREE.MeshBasicMaterial({
    color: 0xffe066,
    transparent: true,
    opacity: 0.34,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const tgGeo = new THREE.BoxGeometry(1.35, 1.35, 1.35);
  const tgRibAGeo = new THREE.BoxGeometry(1.45, 1.45, 0.26);
  const tgRibBGeo = new THREE.BoxGeometry(0.26, 1.45, 1.45);
  const tgBeamGeo = new THREE.CylinderGeometry(0.32, 0.75, 15, 10, 1, true);
  for (let i = 0; i < 18; i++) {
    const g = new THREE.Group();
    const bx = new THREE.Mesh(tgGeo, tgBoxMat);
    const r1 = new THREE.Mesh(tgRibAGeo, tgRibMat);
    const r2 = new THREE.Mesh(tgRibBGeo, tgRibMat);
    const beam = new THREE.Mesh(tgBeamGeo, tgBeamMat);
    beam.position.y = 7.5;
    g.add(bx, r1, r2, beam);
    g.visible = false;
    scene.add(g);
    teamGiftPool.push(g);
  }

  teamBaseGroups.push(
    makeBaseZone(0xff4252, 0x991122), // Red Elves Base
    makeBaseZone(0x38e66d, 0x0f7a34)  // Green Grinches Base
  );
}

function buildHazardsAndPickups(map) {
  // Deep snowdrifts (slow terrain)
  const driftGeos = [];
  for (const s of map.snowdrifts || []) {
    const r = s.r * SCALE;
    const mound = new THREE.CylinderGeometry(r * 0.72, r * 1.0, 0.55, 16);
    placeGeo(mound, s.x * SCALE, 0.25, s.y * SCALE);
    driftGeos.push(mound);
  }
  if (driftGeos.length) {
    const driftMesh = new THREE.Mesh(
      mergeGeometries(driftGeos),
      new THREE.MeshLambertMaterial({ color: 0xdeecfa })
    );
    driftMesh.receiveShadow = true;
    scene.add(driftMesh);
  }

  // Village bonfires (stamina warmth + Krampus slow)
  bonfireFlames.length = 0;
  const stoneRingMat = new THREE.MeshLambertMaterial({ color: 0x525c68 });
  const logMat = new THREE.MeshLambertMaterial({ color: 0x3b2619 });
  const flameOuterMat = new THREE.MeshBasicMaterial({ color: 0xff6e1a, transparent: true, opacity: 0.85 });
  const flameInnerMat = new THREE.MeshBasicMaterial({ color: 0xffd24d, transparent: true, opacity: 0.92 });
  const auraMat = new THREE.MeshBasicMaterial({
    color: 0xff8c32,
    transparent: true,
    opacity: 0.18,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  for (const bf of map.bonfires || []) {
    const bx = bf.x * SCALE;
    const bz = bf.y * SCALE;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.35, 6, 12), stoneRingMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(bx, 0.22, bz);

    const log1 = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 2.2, 6), logMat);
    log1.rotation.z = Math.PI / 2.2;
    log1.position.set(bx, 0.35, bz);
    const log2 = log1.clone();
    log2.rotation.y = Math.PI / 2;

    const flame = new THREE.Group();
    flame.position.set(bx, 0.4, bz);
    const outer = new THREE.Mesh(new THREE.ConeGeometry(0.95, 2.5, 7), flameOuterMat);
    outer.position.y = 1.2;
    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.7, 6), flameInnerMat);
    inner.position.y = 0.9;
    flame.add(outer, inner);
    bonfireFlames.push(flame);

    const aura = new THREE.Mesh(new THREE.RingGeometry(bf.r * SCALE - 0.5, bf.r * SCALE, 32), auraMat);
    aura.rotation.x = -Math.PI / 2;
    aura.position.set(bx, 0.05, bz);

    scene.add(ring, log1, log2, flame, aura);
    warmLightSpots.push(new THREE.Vector3(bx, 2.4, bz));
  }

  // Frost Boost pickups (peppermint/mint crystals)
  boostMeshes.length = 0;
  const pedMat = new THREE.MeshLambertMaterial({ color: 0x627385 });
  const crystalMat = new THREE.MeshLambertMaterial({
    color: 0x4ef5c8,
    emissive: 0x1aa882,
    emissiveIntensity: 1.4,
  });
  for (const bs of map.boosts || []) {
    const bx = bs.x * SCALE;
    const bz = bs.y * SCALE;
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.15, 0.5, 8), pedMat);
    ped.position.set(bx, 0.25, bz);
    scene.add(ped);

    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.85, 0), crystalMat);
    crystal.position.set(bx, 1.85, bz);
    scene.add(crystal);
    boostMeshes.push(crystal);
  }

  // Fast-travel Snow Portals
  portalRings.length = 0;
  const portalMat = new THREE.MeshBasicMaterial({
    color: 0x52d8ff,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const portalCoreMat = new THREE.MeshBasicMaterial({
    color: 0xb066ff,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  for (const pt of map.portals || []) {
    const px = pt.x * SCALE;
    const pz = pt.y * SCALE;
    const g = new THREE.Group();
    g.position.set(px, 0.10, pz);
    const outer = new THREE.Mesh(new THREE.RingGeometry(3.2, 4.2, 24), portalMat);
    outer.rotation.x = -Math.PI / 2;
    const inner = new THREE.Mesh(new THREE.RingGeometry(1.2, 2.5, 6), portalCoreMat);
    inner.rotation.x = -Math.PI / 2;
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.9, 0), portalMat);
    orb.position.y = 2.0;
    g.add(outer, inner, orb);
    scene.add(g);
    portalRings.push({ group: g, inner, orb });
  }
}

let sleighController = null;
let krampusController = null;
let built = false;
let starSystem = null;
let skyAuroraMat = null;
let skyAuroraMesh = null;
let toyWheelGroup = null;
const giantTreeStars = [];

function buildFestiveAttractions(map) {
  const kx = map.width / 8000;
  const ky = map.height / 5400;
  const dummy = new THREE.Object3D();

  // 1. Twinkling starfield + glowing Aurora Borealis Sky Ribbon
  const STAR_N = 450;
  const starPos = new Float32Array(STAR_N * 3);
  for (let i = 0; i < STAR_N; i++) {
    const ang = Math.random() * Math.PI * 2;
    const rad = 260 + Math.random() * 780;
    starPos[i * 3] = Math.cos(ang) * rad;
    starPos[i * 3 + 1] = 90 + Math.random() * 440;
    starPos[i * 3 + 2] = Math.sin(ang) * rad;
  }
  const starFieldGeo = new THREE.BufferGeometry();
  starFieldGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
  starSystem = new THREE.Points(
    starFieldGeo,
    new THREE.PointsMaterial({ color: 0xe6f4ff, size: 2.6, transparent: true, opacity: 0.85, fog: false, depthWrite: false })
  );
  starSystem.frustumCulled = false;
  scene.add(starSystem);

  skyAuroraMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    fog: false,
    uniforms: { uTime: { value: 0 }, uOpacity: { value: 1.0 } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        p.z += sin(uv.x * 18.8 + 1.2) * 32.0;
        p.y += cos(uv.x * 12.5) * 14.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        float w1 = sin(vUv.x * 24.0 + uTime * 0.55) * 0.5 + 0.5;
        float w2 = cos(vUv.x * 14.0 - uTime * 0.35) * 0.5 + 0.5;
        float vert = smoothstep(0.0, 0.25, vUv.y) * pow(1.0 - vUv.y, 1.45);
        float edge = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x);
        vec3 col = mix(vec3(0.14, 0.95, 0.62), vec3(0.45, 0.42, 0.98), w2 * 0.75 + vUv.y * 0.35);
        gl_FragColor = vec4(col, vert * edge * (0.20 + 0.28 * w1) * uOpacity);
      }
    `,
  });
  skyAuroraMesh = new THREE.Mesh(new THREE.PlaneGeometry(1600, 180, 64, 1), skyAuroraMat);
  skyAuroraMesh.position.set(map.width * SCALE * 0.5, 195, map.height * SCALE * 0.5 - 420);
  scene.add(skyAuroraMesh);

  // 2. Giant Decorated Christmas Trees with spinning golden stars & colored ornaments
  giantTreeStars.length = 0;
  const treeSpots = [
    [520 * kx, 2400 * ky],
    [6680 * kx, 2380 * ky],
    [3540 * kx, 2440 * ky],
    [5560 * kx, 1080 * ky],
  ];
  const giantTrunkGeos = [];
  const giantPineGeos = [];
  const giantSnowGeos = [];
  const ornamentCoords = [];
  const ornamentColors = [0xff3b4e, 0xffd24d, 0x38e8ff, 0x45ff82, 0xd86bff];
  const treeStarGeo = new THREE.OctahedronGeometry(1.75, 0);
  const starMat = new THREE.MeshBasicMaterial({ color: 0xffe26a });

  treeSpots.forEach(([txRaw, tyRaw]) => {
    const tx = txRaw * SCALE;
    const tz = tyRaw * SCALE;
    giantTrunkGeos.push(placeGeo(new THREE.CylinderGeometry(0.9, 1.4, 5.0, 8), tx, 2.5, tz));
    const tiers = [[7.4, 7.6, 7.2], [5.8, 6.8, 11.4], [4.2, 6.0, 15.2], [2.5, 5.0, 18.6]];
    for (const [rad, h, yC] of tiers) {
      giantPineGeos.push(placeGeo(new THREE.ConeGeometry(rad, h, 9), tx, yC, tz));
      giantSnowGeos.push(placeGeo(new THREE.ConeGeometry(rad * 0.85, h * 0.42, 9), tx, yC + h * 0.30, tz));
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2 + yC;
        ornamentCoords.push([tx + Math.cos(a) * (rad * 0.86), yC - h * 0.25, tz + Math.sin(a) * (rad * 0.86)]);
      }
    }
    const star = new THREE.Mesh(treeStarGeo, starMat);
    star.position.set(tx, 22.4, tz);
    star.scale.set(1.0, 1.4, 0.5);
    scene.add(star);
    giantTreeStars.push(star);
  });

  if (giantTrunkGeos.length) {
    scene.add(new THREE.Mesh(mergeGeometries(giantTrunkGeos), new THREE.MeshLambertMaterial({ color: 0x452f21 })));
    scene.add(new THREE.Mesh(mergeGeometries(giantPineGeos), new THREE.MeshLambertMaterial({ color: 0x164a32 })));
    scene.add(new THREE.Mesh(mergeGeometries(giantSnowGeos), new THREE.MeshLambertMaterial({ color: 0xdcebf7 })));
  }
  if (ornamentCoords.length) {
    const ornInst = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.45, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
      ornamentCoords.length
    );
    const col = new THREE.Color();
    ornamentCoords.forEach(([ox, oy, oz], i) => {
      dummy.position.set(ox, oy, oz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      ornInst.setMatrixAt(i, dummy.matrix);
      ornInst.setColorAt(i, col.setHex(ornamentColors[i % ornamentColors.length]));
    });
    scene.add(ornInst);
  }

  // 3. Candy-Cane Racing Archways spanning major highways (Beach-Buggy track vibe!)
  const archGeos = [];
  const bannerGeos = [];
  const archBulbCoords = [];
  const arches = [
    [1350 * kx, 2700 * ky, 0],
    [2750 * kx, 2700 * ky, 0],
    [4950 * kx, 2700 * ky, 0],
    [6050 * kx, 2700 * ky, 0],
    [3800 * kx, 1950 * ky, Math.PI / 2],
    [3800 * kx, 3550 * ky, Math.PI / 2],
  ];
  arches.forEach(([axRaw, ayRaw, rot]) => {
    const ax = axRaw * SCALE;
    const az = ayRaw * SCALE;
    const span = 34;
    const pxOff = Math.sin(rot) * (span * 0.5);
    const pzOff = Math.cos(rot) * (span * 0.5);
    for (let seg = 0; seg < 7; seg++) {
      const colHex = seg % 2 === 0 ? 0xe6293d : 0xf5f8fc;
      const ySeg = 1.0 + seg * 2.0;
      archGeos.push(placeGeo(new THREE.CylinderGeometry(0.95, 1.0, 2.0, 10), ax - pxOff, ySeg, az - pzOff, 0, colHex));
      archGeos.push(placeGeo(new THREE.CylinderGeometry(0.95, 1.0, 2.0, 10), ax + pxOff, ySeg, az + pzOff, 0, colHex));
    }
    bannerGeos.push(placeGeo(new THREE.BoxGeometry(2.2, 2.2, span + 2.2), ax, 14.2, az, rot));
    for (let k = -3; k <= 3; k++) {
      const f = k * 4.2;
      archBulbCoords.push([ax + Math.sin(rot) * f, 12.9, az + Math.cos(rot) * f]);
    }
  });
  scene.add(new THREE.Mesh(mergeGeometries(archGeos), new THREE.MeshLambertMaterial({ vertexColors: true })));
  scene.add(new THREE.Mesh(mergeGeometries(bannerGeos), new THREE.MeshLambertMaterial({ color: 0x163d2b, emissive: 0x0b2418 })));
  if (archBulbCoords.length) {
    const bulbs = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.45, 7, 5),
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
      archBulbCoords.length
    );
    const col = new THREE.Color();
    archBulbCoords.forEach(([bx, by, bz], i) => {
      dummy.position.set(bx, by, bz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      bulbs.setMatrixAt(i, dummy.matrix);
      bulbs.setColorAt(i, col.setHex(ornamentColors[i % ornamentColors.length]));
    });
    scene.add(bulbs);
  }

  // 4. Roadside Snowmen Spectators (placed safely outside roads)
  const snowBodyGeos = [];
  const snowHatGeos = [];
  const snowNoseGeos = [];
  const snowmenCoords = [
    [760 * kx, 2480 * ky, 0], [760 * kx, 2920 * ky, Math.PI],
    [1950 * kx, 2480 * ky, 0], [3200 * kx, 2480 * ky, 0],
    [4380 * kx, 2480 * ky, 0], [5680 * kx, 2480 * ky, 0],
    [6450 * kx, 2480 * ky, Math.PI], [6450 * kx, 2920 * ky, Math.PI],
    [3540 * kx, 2260 * ky, Math.PI / 2], [4060 * kx, 3140 * ky, -Math.PI / 2],
    [4320 * kx, 4050 * ky, 0.5], [5200 * kx, 4120 * ky, -0.5],
    [2380 * kx, 3620 * ky, 0], [5380 * kx, 1280 * ky, 0],
  ];
  snowmenCoords.forEach(([sxRaw, syRaw, rot]) => {
    const sx = sxRaw * SCALE;
    const sz = syRaw * SCALE;
    snowBodyGeos.push(placeGeo(new THREE.SphereGeometry(1.1, 10, 8), sx, 1.0, sz));
    snowBodyGeos.push(placeGeo(new THREE.SphereGeometry(0.8, 10, 8), sx, 2.5, sz));
    snowBodyGeos.push(placeGeo(new THREE.SphereGeometry(0.55, 8, 8), sx, 3.65, sz));
    snowHatGeos.push(placeGeo(new THREE.CylinderGeometry(0.65, 0.65, 0.14, 10), sx, 4.15, sz));
    snowHatGeos.push(placeGeo(new THREE.CylinderGeometry(0.42, 0.45, 0.75, 10), sx, 4.55, sz));
    const noseGeo = new THREE.ConeGeometry(0.14, 0.65, 6);
    noseGeo.rotateX(Math.PI / 2);
    snowNoseGeos.push(placeGeo(noseGeo, sx + Math.sin(rot) * 0.65, 3.62, sz + Math.cos(rot) * 0.65, rot));
  });
  scene.add(new THREE.Mesh(mergeGeometries(snowBodyGeos), new THREE.MeshLambertMaterial({ color: 0xeaf4ff })));
  scene.add(new THREE.Mesh(mergeGeometries(snowHatGeos), new THREE.MeshLambertMaterial({ color: 0x1e242e })));
  scene.add(new THREE.Mesh(mergeGeometries(snowNoseGeos), new THREE.MeshLambertMaterial({ color: 0xff7b1c })));

  // 5. Glowing Ice Crystal Spires around the Frozen Lake shoreline
  if (map.lake) {
    const iceGeos = [];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const ix = (map.lake.x + Math.cos(a) * (map.lake.rx + 45)) * SCALE;
      const iz = (map.lake.y + Math.sin(a) * (map.lake.ry + 45)) * SCALE;
      const h = 5.5 + (i % 4) * 2.4;
      iceGeos.push(placeGeo(new THREE.ConeGeometry(1.8 + (i % 3) * 0.4, h, 5), ix, h * 0.45, iz, a));
    }
    scene.add(
      new THREE.Mesh(
        mergeGeometries(iceGeos),
        new THREE.MeshLambertMaterial({ color: 0x72e0ff, emissive: 0x136a8a, transparent: true, opacity: 0.88 })
      )
    );
  }

  // 6. Glowing Racing Chevrons along Main Highway & Crossroad
  const chevGeo = new THREE.PlaneGeometry(3.2, 4.8);
  chevGeo.rotateX(-Math.PI / 2);
  const chevCoords = [];
  for (let x = 1400; x <= 6800; x += 650) {
    chevCoords.push([x * kx * SCALE, 2700 * ky * SCALE, 0]);
  }
  const chevMesh = new THREE.InstancedMesh(
    chevGeo,
    new THREE.MeshBasicMaterial({ color: 0x4ef5c8, transparent: true, opacity: 0.42, depthWrite: false }),
    chevCoords.length
  );
  chevCoords.forEach(([cx, cz, r], i) => {
    dummy.position.set(cx, 0.06, cz);
    dummy.rotation.set(0, r, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    chevMesh.setMatrixAt(i, dummy.matrix);
  });
  scene.add(chevMesh);

  // 7. Giant Spinning Holiday Ferris-Wheel Landmark near Timber Mill Yard
  toyWheelGroup = new THREE.Group();
  const wx = 2250 * kx * SCALE;
  const wz = 4080 * ky * SCALE;
  const supportMat = new THREE.MeshLambertMaterial({ color: 0x3b4859 });
  const legL = new THREE.Mesh(new THREE.BoxGeometry(1.1, 24, 1.1), supportMat);
  legL.position.set(wx - 4.2, 11.5, wz);
  legL.rotation.z = -0.18;
  const legR = legL.clone();
  legR.position.x = wx + 4.2;
  legR.rotation.z = 0.18;
  scene.add(legL, legR);

  toyWheelGroup.position.set(wx, 21, wz);
  const rimMat = new THREE.MeshLambertMaterial({ color: 0xffd24d, emissive: 0x5c3c00 });
  const rimRing = new THREE.Mesh(new THREE.TorusGeometry(15, 0.55, 8, 28), rimMat);
  const spokeMat = new THREE.MeshLambertMaterial({ color: 0xe6293d, emissive: 0x3b080e });
  const innerSpokeGeo = new THREE.BoxGeometry(0.45, 30, 0.45);
  for (let s = 0; s < 4; s++) {
    const sp = new THREE.Mesh(innerSpokeGeo, spokeMat);
    sp.rotation.z = (s / 4) * Math.PI;
    toyWheelGroup.add(sp);
  }
  const podGeo = new THREE.BoxGeometry(2.4, 2.4, 2.4);
  for (let p = 0; p < 8; p++) {
    const a = (p / 8) * Math.PI * 2;
    const pod = new THREE.Mesh(podGeo, new THREE.MeshBasicMaterial({ color: ornamentColors[p % ornamentColors.length] }));
    pod.position.set(Math.cos(a) * 15, Math.sin(a) * 15, 0);
    toyWheelGroup.add(pod);
  }
  toyWheelGroup.add(rimRing);
  scene.add(toyWheelGroup);
}

export async function buildWorld() {
  if (built) return;
  built = true;

  const map = await loadMapData();
  registerCameraColliders(map);
  buildGroundAndMountains(map);
  buildVillageStructures(map);
  buildInstancedProps(map);
  buildHazardsAndPickups(map);
  buildFestiveAttractions(map);
  initSnowParticles();
  ensureDynamicPools();
  sleighController = createSantaSleigh(scene, snowSystem.material.map, () => {
    triggerScreenShake(0.35, 0.25);
  });
  krampusController = createKrampus(scene);
  applyQuality(currentQuality);
}

// ---------- gift, aurora search zone & holder pulse ----------
const gift = new THREE.Group();
const box = new THREE.Mesh(
  new THREE.BoxGeometry(1.4, 1.4, 1.4),
  new THREE.MeshLambertMaterial({ color: 0xffcc33, emissive: 0x774400 })
);
const ribbonMat = new THREE.MeshLambertMaterial({ color: 0xcc2233 });
const ribbonA = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.5, 0.28), ribbonMat);
const ribbonB = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.5, 1.5), ribbonMat);

const holderGlow = new THREE.Sprite(
  new THREE.SpriteMaterial({
    map: createSnowflakeTexture(),
    color: 0xffd25a,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  })
);
holderGlow.scale.set(4.5, 4.5, 1);

const holderRing = new THREE.Mesh(
  new THREE.RingGeometry(1.2, 1.65, 24),
  new THREE.MeshBasicMaterial({
    color: 0xffd24d,
    transparent: true,
    opacity: 0.7,
    side: THREE.DoubleSide,
    depthWrite: false,
  })
);
holderRing.rotation.x = -Math.PI / 2;
holderRing.position.y = 0.07;
holderRing.visible = false;
scene.add(holderRing);

const localGiftPillar = new THREE.Mesh(
  new THREE.CylinderGeometry(0.45, 1.05, 16, 12, 1, true),
  new THREE.MeshBasicMaterial({
    color: 0xffe066,
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
);
localGiftPillar.position.y = 8;

box.add(ribbonA, ribbonB);
gift.add(box, holderGlow, localGiftPillar);
scene.add(gift);

// Aurora search zone (translucent shimmering curtain + ground ring)
const auroraMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  blending: THREE.AdditiveBlending,
  fog: false,
  uniforms: {
    uTime: { value: 0 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform float uTime;
    varying vec2 vUv;
    void main() {
      float wave = 0.65 + 0.35 * sin(vUv.x * 25.13 + uTime * 1.8) * cos(vUv.x * 12.56 - uTime * 1.1);
      float vert = pow(1.0 - vUv.y, 1.7) * smoothstep(0.0, 0.08, vUv.y);
      vec3 col = mix(vec3(0.92, 0.22, 0.28), vec3(1.0, 0.72, 0.26), vUv.y * 0.65 + 0.15 * sin(uTime + vUv.x * 12.0));
      gl_FragColor = vec4(col, vert * wave * 0.36);
    }
  `,
});
const auroraCurtain = new THREE.Mesh(
  new THREE.CylinderGeometry(1, 1, 28, 48, 1, true),
  auroraMat
);
auroraCurtain.position.y = 14;

const auroraRing = new THREE.Mesh(
  new THREE.RingGeometry(0.955, 1.0, 48),
  new THREE.MeshBasicMaterial({
    color: 0xff5a52,
    transparent: true,
    opacity: 0.68,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
);
auroraRing.rotation.x = -Math.PI / 2;
auroraRing.position.y = 0.08;

const auroraGroup = new THREE.Group();
auroraGroup.add(auroraCurtain, auroraRing);
auroraGroup.visible = false;
scene.add(auroraGroup);

let zoneCurX = 0;
let zoneCurZ = 0;
let zoneCurR = 0;

// Periodic holder pulse beacon (3D expanding ring + brief sky flare)
const pulseRingMat = new THREE.MeshBasicMaterial({
  color: 0xffd966,
  transparent: true,
  opacity: 0,
  side: THREE.DoubleSide,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  fog: false,
});
const pulseRing = new THREE.Mesh(new THREE.RingGeometry(0.75, 1.0, 36), pulseRingMat);
pulseRing.rotation.x = -Math.PI / 2;
pulseRing.position.y = 0.12;
pulseRing.visible = false;

const pulseFlareMat = new THREE.MeshBasicMaterial({
  color: 0xffe27a,
  transparent: true,
  opacity: 0,
  side: THREE.DoubleSide,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  fog: false,
});
const pulseFlare = new THREE.Mesh(
  new THREE.CylinderGeometry(0.35, 1.4, 75, 14, 1, true),
  pulseFlareMat
);
pulseFlare.position.y = 37.5;
pulseFlare.visible = false;
scene.add(pulseRing, pulseFlare);

let lastPulseSeq = 0;
let pulseAge = 99;
let pulseLocalMs = 0;

export function getLastPulseTimeMs() {
  return pulseLocalMs;
}

// Holder & close-range gift sparkle trail (lightweight Points pool)
const SPARKLE_COUNT = 72;
const sparklePos = new Float32Array(SPARKLE_COUNT * 3);
const sparkleLife = new Float32Array(SPARKLE_COUNT);
const sparkleVel = new Float32Array(SPARKLE_COUNT * 3);
for (let i = 0; i < SPARKLE_COUNT; i++) {
  sparkleLife[i] = 0;
  sparklePos[i * 3 + 1] = -50;
}
const sparkleGeo = new THREE.BufferGeometry();
sparkleGeo.setAttribute("position", new THREE.BufferAttribute(sparklePos, 3));
const sparklePoints = new THREE.Points(
  sparkleGeo,
  new THREE.PointsMaterial({
    map: createSnowflakeTexture(),
    color: 0xffe070,
    size: 0.75,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  })
);
sparklePoints.frustumCulled = false;
scene.add(sparklePoints);
let sparkleIdx = 0;
let sparkleEmitAccum = 0;

// Snow puff bursts (on pickup, steal, Krampus hit) & camera shake
const PUFF_N = 96;
const puffPos = new Float32Array(PUFF_N * 3);
const puffVel = new Float32Array(PUFF_N * 3);
const puffLife = new Float32Array(PUFF_N);
for (let i = 0; i < PUFF_N; i++) puffPos[i * 3 + 1] = -99;
const puffGeo = new THREE.BufferGeometry();
puffGeo.setAttribute("position", new THREE.BufferAttribute(puffPos, 3));
const puffMat = new THREE.PointsMaterial({
  map: createSnowflakeTexture(),
  color: 0xffffff,
  size: 1.15,
  transparent: true,
  opacity: 0.9,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  fog: false,
});
const puffPoints = new THREE.Points(puffGeo, puffMat);
puffPoints.frustumCulled = false;
scene.add(puffPoints);
let puffIdx = 0;

let shakeTimer = 0;
let shakeIntensity = 0;

export function triggerSnowPuff(serverX, serverY, colorHex = 0xffffff) {
  const wx = serverX * SCALE;
  const wz = serverY * SCALE;
  puffMat.color.setHex(colorHex);
  for (let i = 0; i < 28; i++) {
    const i3 = puffIdx * 3;
    const ang = Math.random() * Math.PI * 2;
    const spd = 2.5 + Math.random() * 6.5;
    puffPos[i3] = wx;
    puffPos[i3 + 1] = 1.2 + Math.random() * 0.8;
    puffPos[i3 + 2] = wz;
    puffVel[i3] = Math.cos(ang) * spd;
    puffVel[i3 + 1] = 2.5 + Math.random() * 5.0;
    puffVel[i3 + 2] = Math.sin(ang) * spd;
    puffLife[puffIdx] = 0.75;
    puffIdx = (puffIdx + 1) % PUFF_N;
  }
}

export function triggerScreenShake(intensity = 0.6, duration = 0.35) {
  shakeIntensity = Math.max(shakeIntensity, intensity);
  shakeTimer = Math.max(shakeTimer, duration);
}

export function triggerShockwaveRing(serverX, serverY) {
  if (!shockwaveRing) return;
  shockwaveRing.position.set(serverX * SCALE, 0.25, serverY * SCALE);
  shockwaveAge = 0;
}

export function updateGift(gs, meshes, timeSec, dt = 0.016) {
  const [gx, gy, holderId, prot] = gs.g;
  const [ph, round] = gs.s;
  const hm = holderId ? meshes.get(holderId) : null;
  const isPlaying = ph === "playing";

  if (sleighController) {
    sleighController.update(ph, round, gs.sl, dt);
  }
  if (krampusController) {
    krampusController.update(gs.k, ph, dt, currentQuality !== "low");
  }

  // Update Frost Boost crystal visibility & spin
  if (gs.b && boostMeshes.length) {
    for (let i = 0; i < boostMeshes.length; i++) {
      const m = boostMeshes[i];
      m.visible = isPlaying && Boolean(gs.b[i]);
      if (m.visible) {
        m.rotation.y = timeSec * 2.4;
        m.position.y = 1.75 + Math.sin(timeSec * 3.5 + i) * 0.25;
      }
    }
  }

  // Update flying snowballs / Blaster Bolts / Bombs / Rockets / Landmines
  const sbs = isPlaying && gs.sb ? gs.sb : [];
  for (let i = 0; i < snowballPool.length; i++) {
    const m = snowballPool[i];
    if (i < sbs.length) {
      const team = sbs[i][3] || 0;
      const kind = sbs[i][4] || 0; // 0=bolt, 1=bomb, 2=rocket, 3=mine, 4=minigun, 5=freeze
      m.visible = true;
      if (kind === 1) {
        m.material = sbBombMat;
        const pulse = 2.3 + Math.sin(timeSec * 18 + i) * 0.4;
        m.scale.setScalar(pulse);
        m.position.set(sbs[i][1] * SCALE, 1.35 + Math.abs(Math.sin(timeSec * 10 + i)) * 0.65, sbs[i][2] * SCALE);
      } else if (kind === 2) {
        m.material = sbRocketMat;
        m.scale.setScalar(2.0);
        m.position.set(sbs[i][1] * SCALE, 1.45, sbs[i][2] * SCALE);
      } else if (kind === 3) {
        m.material = Math.floor(timeSec * 6 + i) % 2 === 0 ? sbMineMat : sbBombMat;
        m.scale.set(2.2, 0.75, 2.2);
        m.position.set(sbs[i][1] * SCALE, 0.35, sbs[i][2] * SCALE);
      } else if (kind === 4) {
        m.material = sbMinigunMat;
        m.scale.setScalar(1.05);
        m.position.set(sbs[i][1] * SCALE, 1.25, sbs[i][2] * SCALE);
      } else if (kind === 5) {
        m.material = sbFreezeMat;
        m.scale.setScalar(2.15 + Math.sin(timeSec * 16 + i) * 0.25);
        m.position.set(sbs[i][1] * SCALE, 1.40, sbs[i][2] * SCALE);
      } else {
        m.material = team === 1 ? sbRedMat : team === 2 ? sbGreenMat : sbWhiteMat;
        m.scale.setScalar(team ? 1.35 : 1.0);
        m.position.set(sbs[i][1] * SCALE, 1.25, sbs[i][2] * SCALE);
      }
    } else {
      m.visible = false;
    }
  }

  if (shockwaveRing) {
    if (shockwaveAge < 0.55) {
      shockwaveAge += dt;
      const u = Math.min(1, shockwaveAge / 0.55);
      shockwaveRing.visible = true;
      shockwaveRing.scale.setScalar(2 + u * 38);
      shockwaveRing.material.opacity = (1 - u) * 0.85;
    } else {
      shockwaveRing.visible = false;
    }
  }

  // Update Mystery Weapon Crates
  const wcs = isPlaying && gs.m === "team" && gs.wc ? gs.wc : [];
  for (let i = 0; i < weaponCratePool.length; i++) {
    const g = weaponCratePool[i];
    if (i < wcs.length) {
      g.visible = true;
      g.position.set(wcs[i][0] * SCALE, 1.25 + Math.sin(timeSec * 3.5 + i) * 0.3, wcs[i][1] * SCALE);
      g.rotation.y = timeSec * 2.2 + i;
      g.rotation.x = Math.sin(timeSec * 2 + i) * 0.25;
    } else {
      g.visible = false;
    }
  }

  // Update Team Mode Multiple Gifts
  const tgs = isPlaying && gs.m === "team" && gs.tg ? gs.tg : [];
  for (let i = 0; i < teamGiftPool.length; i++) {
    const g = teamGiftPool[i];
    if (i < tgs.length) {
      g.visible = true;
      g.position.set(tgs[i][0] * SCALE, 1.1 + Math.sin(timeSec * 3.2 + i) * 0.25, tgs[i][1] * SCALE);
      g.rotation.y = timeSec * 1.8 + i;
    } else {
      g.visible = false;
    }
  }

  // Update Team Bases
  const showBases = gs.m === "team" && gs.tb && (ph === "intro" || ph === "countdown" || isPlaying);
  for (let i = 0; i < teamBaseGroups.length; i++) {
    const bg = teamBaseGroups[i];
    if (showBases && gs.tb[i]) {
      const [bx, by] = gs.tb[i];
      bg.group.visible = true;
      bg.group.position.set(bx * SCALE, 0, by * SCALE);
      bg.ring.material.opacity = 0.65 + Math.sin(timeSec * 4 + i) * 0.18;
    } else {
      bg.group.visible = false;
    }
  }

  // Update Bonus Presents
  const bgs = isPlaying && gs.bg ? gs.bg : [];
  for (let i = 0; i < bonusGiftPool.length; i++) {
    const m = bonusGiftPool[i];
    if (i < bgs.length) {
      m.visible = true;
      m.position.set(bgs[i][0] * SCALE, 1.0 + Math.sin(timeSec * 3 + i) * 0.22, bgs[i][1] * SCALE);
      m.rotation.y = timeSec * 1.6;
    } else {
      m.visible = false;
    }
  }

  // Extraction Shrine visuals
  if (isPlaying && gs.sh) {
    const [sx, sy, active, prog] = gs.sh;
    shrineGroup.visible = true;
    shrineGroup.position.set(sx * SCALE, 0, sy * SCALE);
    shrineSkyBeam.visible = Boolean(active);
    shrineBaseRing.material.color.setHex(active ? 0x45f5b8 : 0x5c728a);
    shrineBaseRing.material.opacity = active ? 0.72 + Math.sin(timeSec * 4) * 0.16 : 0.35;
    shrineProgRing.visible = Boolean(active) && prog > 0.01;
    shrineProgRing.scale.setScalar(Math.max(0.02, prog));
  } else {
    shrineGroup.visible = false;
  }

  // Rotate fast-travel portals
  for (let i = 0; i < portalRings.length; i++) {
    const pr = portalRings[i];
    pr.inner.rotation.z = timeSec * 1.8;
    pr.orb.rotation.y = timeSec * 2.2;
    pr.orb.position.y = 1.9 + Math.sin(timeSec * 3 + i) * 0.25;
  }

  // Search zone aurora when unheld
  if (isPlaying && !holderId && gs.z) {
    const [zx, zy, zr] = gs.z;
    const tx = zx * SCALE;
    const tz = zy * SCALE;
    const tr = zr * SCALE;
    if (!auroraGroup.visible) {
      zoneCurX = tx;
      zoneCurZ = tz;
      zoneCurR = tr;
    } else {
      const k = Math.min(1, dt * 4);
      zoneCurX += (tx - zoneCurX) * k;
      zoneCurZ += (tz - zoneCurZ) * k;
      zoneCurR += (tr - zoneCurR) * k;
    }
    auroraGroup.visible = true;
    auroraGroup.position.set(zoneCurX, 0, zoneCurZ);
    auroraGroup.scale.set(zoneCurR, 1, zoneCurR);
    auroraMat.uniforms.uTime.value = timeSec;
  } else {
    auroraGroup.visible = false;
  }

  // Holder pulse ping
  if (isPlaying && holderId && gs.pu && gs.pu[0] !== lastPulseSeq) {
    lastPulseSeq = gs.pu[0];
    pulseAge = 0;
    pulseLocalMs = performance.now();
    const px = gs.pu[1] * SCALE;
    const pz = gs.pu[2] * SCALE;
    pulseRing.position.set(px, 0.12, pz);
    pulseFlare.position.set(px, 37.5, pz);
  }
  if (ph !== "playing") {
    lastPulseSeq = 0;
    pulseAge = 99;
  }
  if (pulseAge < 2.4) {
    pulseAge += dt;
    const u = Math.min(1, pulseAge / 2.4);
    const fade = Math.pow(1 - u, 1.5);
    pulseRing.visible = true;
    pulseRing.scale.setScalar(2 + u * 65);
    pulseRingMat.opacity = fade * 0.85;
    pulseFlare.visible = true;
    pulseFlareMat.opacity = fade * 0.55;
  } else {
    pulseRing.visible = false;
    pulseFlare.visible = false;
  }

  // Gift visibility: held OR nearby/revealed during playing
  if (hm && isPlaying) {
    const hx = hm.group.position.x;
    const hz = hm.group.position.z;
    const handY = 2.98 + hm.rig.position.y + Math.sin(timeSec * 4) * 0.06;
    gift.visible = true;
    gift.position.set(hx, handY, hz);
    localGiftPillar.visible = false;
    holderGlow.visible = true;
    holderGlow.scale.setScalar(4.2 + Math.sin(timeSec * 5) * 0.4);

    holderRing.visible = true;
    holderRing.position.set(hx, 0.07, hz);
    const pulse = 1 + Math.sin(timeSec * 6) * 0.1;
    holderRing.scale.set(pulse, pulse, 1);

    sparkleEmitAccum += dt * 36;
    while (sparkleEmitAccum >= 1) {
      sparkleEmitAccum -= 1;
      const i3 = sparkleIdx * 3;
      sparklePos[i3] = hx + (Math.random() - 0.5) * 0.9;
      sparklePos[i3 + 1] = handY - 0.3 + Math.random() * 0.6;
      sparklePos[i3 + 2] = hz + (Math.random() - 0.5) * 0.9;
      sparkleVel[i3] = (Math.random() - 0.5) * 0.8;
      sparkleVel[i3 + 1] = 0.8 + Math.random() * 1.1;
      sparkleVel[i3 + 2] = (Math.random() - 0.5) * 0.8;
      sparkleLife[sparkleIdx] = 0.85;
      sparkleIdx = (sparkleIdx + 1) % SPARKLE_COUNT;
    }
  } else if (isPlaying && gx !== null && gy !== null) {
    const gwx = gx * SCALE;
    const gwz = gy * SCALE;
    const gyPos = 1.2 + Math.sin(timeSec * 2) * 0.3;
    gift.visible = true;
    gift.position.set(gwx, gyPos, gwz);
    localGiftPillar.visible = true;
    holderGlow.visible = true;
    holderGlow.scale.setScalar(5.0 + Math.sin(timeSec * 4) * 0.6);
    holderRing.visible = false;

    sparkleEmitAccum += dt * 18;
    while (sparkleEmitAccum >= 1) {
      sparkleEmitAccum -= 1;
      const i3 = sparkleIdx * 3;
      sparklePos[i3] = gwx + (Math.random() - 0.5) * 1.6;
      sparklePos[i3 + 1] = gyPos + (Math.random() - 0.3) * 1.0;
      sparklePos[i3 + 2] = gwz + (Math.random() - 0.5) * 1.6;
      sparkleVel[i3] = (Math.random() - 0.5) * 0.5;
      sparkleVel[i3 + 1] = 0.7 + Math.random() * 1.0;
      sparkleVel[i3 + 2] = (Math.random() - 0.5) * 0.5;
      sparkleLife[sparkleIdx] = 0.9;
      sparkleIdx = (sparkleIdx + 1) % SPARKLE_COUNT;
    }
  } else {
    gift.visible = false;
    holderRing.visible = false;
  }

  // Advance sparkle trail particles
  let anySparkle = false;
  for (let i = 0; i < SPARKLE_COUNT; i++) {
    if (sparkleLife[i] > 0) {
      anySparkle = true;
      sparkleLife[i] -= dt;
      const i3 = i * 3;
      if (sparkleLife[i] <= 0) {
        sparklePos[i3 + 1] = -50;
      } else {
        sparklePos[i3] += sparkleVel[i3] * dt;
        sparklePos[i3 + 1] += sparkleVel[i3 + 1] * dt;
        sparklePos[i3 + 2] += sparkleVel[i3 + 2] * dt;
      }
    }
  }
  sparklePoints.visible = anySparkle;
  if (anySparkle) {
    sparkleGeo.attributes.position.needsUpdate = true;
  }

  // Advance snow puff bursts
  let anyPuff = false;
  for (let i = 0; i < PUFF_N; i++) {
    if (puffLife[i] > 0) {
      anyPuff = true;
      puffLife[i] -= dt;
      const i3 = i * 3;
      if (puffLife[i] <= 0) {
        puffPos[i3 + 1] = -99;
      } else {
        puffVel[i3 + 1] -= 9.8 * dt;
        puffPos[i3] += puffVel[i3] * dt;
        puffPos[i3 + 1] = Math.max(0.1, puffPos[i3 + 1] + puffVel[i3 + 1] * dt);
        puffPos[i3 + 2] += puffVel[i3 + 2] * dt;
      }
    }
  }
  puffPoints.visible = anyPuff;
  if (anyPuff) puffGeo.attributes.position.needsUpdate = true;

  box.rotation.y = timeSec;
  box.visible = !prot || Math.floor(timeSec * 8) % 2 === 0;
}

export function getSleighPosition() {
  return sleighController ? sleighController.getPosition() : null;
}

export function getKrampusDistance(mine) {
  if (!mine || !krampusController) return 999;
  const kp = krampusController.getPosition();
  if (!kp) return 999;
  return kp.distanceTo(mine.group.position);
}

const BASE_FOG_COLOR = new THREE.Color(FOG_COLOR);
const BLOOD_FOG_COLOR = new THREE.Color(0x311018);
const BLACKOUT_FOG_COLOR = new THREE.Color(0x090e16);
const BASE_MOON_COLOR = new THREE.Color(0x9cb9e6);
const BLOOD_MOON_COLOR = new THREE.Color(0xff5e5e);

// Alto's Odyssey smooth Dawn -> Noon -> Sunset -> Midnight stops
const SKY_STOPS = [
  {
    t: 0.0,
    top: new THREE.Color(0x1f335c),
    mid: new THREE.Color(0x9c6694),
    horizon: new THREE.Color(0xf5a173),
    light: new THREE.Color(0xffbe88),
    lightInt: 0.95,
    hemiSky: new THREE.Color(0xa6bce0),
    hemiGnd: new THREE.Color(0x42384c),
    hemiInt: 0.78,
    fogScale: 0.80,
    sunCol: new THREE.Color(0xffb46b),
  },
  {
    t: 0.25,
    top: new THREE.Color(0x1c66b8),
    mid: new THREE.Color(0x69ace8),
    horizon: new THREE.Color(0xd2ebfc),
    light: new THREE.Color(0xfff6e5),
    lightInt: 1.35,
    hemiSky: new THREE.Color(0xc4e4ff),
    hemiGnd: new THREE.Color(0x60768c),
    hemiInt: 1.05,
    fogScale: 0.52,
    sunCol: new THREE.Color(0xfff5d4),
  },
  {
    t: 0.50,
    top: new THREE.Color(0x181a44),
    mid: new THREE.Color(0xa23f6f),
    horizon: new THREE.Color(0xff7d4d),
    light: new THREE.Color(0xff8e52),
    lightInt: 0.92,
    hemiSky: new THREE.Color(0xad6e86),
    hemiGnd: new THREE.Color(0x2f2134),
    hemiInt: 0.72,
    fogScale: 0.85,
    sunCol: new THREE.Color(0xff7a42),
  },
  {
    t: 0.75,
    top: new THREE.Color(0x040812),
    mid: new THREE.Color(0x0e1a2b),
    horizon: new THREE.Color(FOG_COLOR),
    light: new THREE.Color(0x9cb9e6),
    lightInt: 0.80,
    hemiSky: new THREE.Color(0x5b7ea8),
    hemiGnd: new THREE.Color(0x121923),
    hemiInt: 0.56,
    fogScale: 1.0,
    sunCol: new THREE.Color(0xff9a5a),
  },
];

let currentSkyMode = getSavedSkyMode();
const CYCLE_DURATION_S = 140; // Serene ~2m20s Dawn -> Noon -> Sunset -> Midnight cycle
let cycleClock = CYCLE_DURATION_S * 0.12; // Start near golden morning light
const tmpSkyHorizon = new THREE.Color();
const tmpSkyLight = new THREE.Color();
const tmpHemiSky = new THREE.Color();
const tmpHemiGnd = new THREE.Color();

export function setSkyMode(mode) {
  if (mode === "day" || mode === "night" || mode === "cycle") {
    currentSkyMode = mode;
  }
  return currentSkyMode;
}

export function getSkyMode() {
  return currentSkyMode;
}

export function updateEnvironment(dt, mine, yaw = 0, nightEvent = "") {
  skyDome.position.set(camera.position.x, 0, camera.position.z);
  if (starSystem) starSystem.position.set(camera.position.x, 0, camera.position.z);
  if (skyAuroraMesh) {
    skyAuroraMesh.position.set(camera.position.x, 195, camera.position.z - 420);
  }
  if (skyAuroraMat) skyAuroraMat.uniforms.uTime.value = performance.now() / 1000;
  if (toyWheelGroup) toyWheelGroup.rotation.z += dt * 0.45;
  for (let i = 0; i < giantTreeStars.length; i++) {
    giantTreeStars[i].rotation.y += dt * 1.4;
  }

  // Day / Night / Alto-style Cycle progression
  if (currentSkyMode === "cycle") {
    cycleClock = (cycleClock + dt) % CYCLE_DURATION_S;
  }
  const phase01 =
    currentSkyMode === "night"
      ? 0.75
      : currentSkyMode === "day"
      ? 0.25
      : cycleClock / CYCLE_DURATION_S;
  const theta = phase01 * Math.PI * 2;

  const orbitR = 860;
  const sunOffX = Math.cos(theta) * orbitR;
  const sunOffY = Math.sin(theta) * orbitR;
  const sunOffZ = -240;
  const moonOffX = -sunOffX;
  const moonOffY = -sunOffY;
  const moonOffZ = 200;

  sunGroup.position.set(camera.position.x + sunOffX, sunOffY, camera.position.z + sunOffZ);
  sunGroup.visible = sunOffY > -90;
  moonGroup.position.set(camera.position.x + moonOffX, moonOffY, camera.position.z + moonOffZ);
  moonGroup.visible = moonOffY > -90;

  // Interpolate between cyclic sky keyframes
  const seg = Math.floor(phase01 * 4) % 4;
  const stopA = SKY_STOPS[seg];
  const stopB = SKY_STOPS[(seg + 1) % 4];
  const rawU = (phase01 * 4) - Math.floor(phase01 * 4);
  const u = rawU * rawU * (3 - 2 * rawU);

  skyMat.uniforms.uTop.value.copy(stopA.top).lerp(stopB.top, u);
  skyMat.uniforms.uMid.value.copy(stopA.mid).lerp(stopB.mid, u);
  tmpSkyHorizon.copy(stopA.horizon).lerp(stopB.horizon, u);
  tmpSkyLight.copy(stopA.light).lerp(stopB.light, u);
  tmpHemiSky.copy(stopA.hemiSky).lerp(stopB.hemiSky, u);
  tmpHemiGnd.copy(stopA.hemiGnd).lerp(stopB.hemiGnd, u);
  sunDiscMat.color.copy(stopA.sunCol).lerp(stopB.sunCol, u);
  sunHaloMat.color.copy(sunDiscMat.color);

  const baseLightInt = stopA.lightInt + (stopB.lightInt - stopA.lightInt) * u;
  const baseHemiInt = stopA.hemiInt + (stopB.hemiInt - stopA.hemiInt) * u;
  const baseFogScale = stopA.fogScale + (stopB.fogScale - stopA.fogScale) * u;
  const nightAmount = Math.max(0, Math.min(1, -Math.sin(theta) * 1.45 + 0.25));

  // Dynamic Night Events layer seamlessly over the current sky time
  const preset = QUALITY_PRESETS[currentQuality];
  const isBlizzard = nightEvent === "blizzard";
  const isBlood = nightEvent === "blood_moon";
  const isBlackout = nightEvent === "blackout";

  const targetFogCol = isBlood ? BLOOD_FOG_COLOR : isBlackout ? BLACKOUT_FOG_COLOR : tmpSkyHorizon;
  scene.fog.color.lerp(targetFogCol, Math.min(1, dt * 3.0));
  scene.background.copy(scene.fog.color);
  skyMat.uniforms.uHorizon.value.copy(scene.fog.color);

  const targetFogDensity = preset.fogDensity * baseFogScale * (isBlizzard ? 1.85 : isBlackout ? 1.3 : 1.0);
  scene.fog.density += (targetFogDensity - scene.fog.density) * Math.min(1, dt * 2.5);

  hemiLight.color.lerp(tmpHemiSky, Math.min(1, dt * 3.0));
  hemiLight.groundColor.lerp(tmpHemiGnd, Math.min(1, dt * 3.0));
  moonLight.color.lerp(isBlood ? BLOOD_MOON_COLOR : tmpSkyLight, Math.min(1, dt * 3.0));

  const targetHemi = isBlackout ? 0.20 : baseHemiInt;
  const targetDir = isBlackout ? 0.25 : isBlood ? Math.max(0.95, baseLightInt) : baseLightInt;
  hemiLight.intensity += (targetHemi - hemiLight.intensity) * Math.min(1, dt * 3);
  moonLight.intensity += (targetDir - moonLight.intensity) * Math.min(1, dt * 3);

  const starAlpha = isBlackout ? 0.45 : isBlizzard ? nightAmount * 0.25 : nightAmount;
  if (starSystem) {
    starSystem.visible = starAlpha > 0.03;
    starSystem.material.opacity = starAlpha * 0.9;
  }
  if (skyAuroraMesh && skyAuroraMat) {
    skyAuroraMesh.visible = starAlpha > 0.04;
    skyAuroraMat.uniforms.uOpacity.value = starAlpha;
  }

  const lightsOn = (nightAmount > 0.35 || isBlackout) && !isBlackout;
  if (villageWindowMesh) villageWindowMesh.visible = lightsOn;
  if (villageLampBulbs) villageLampBulbs.visible = lightsOn;

  const focusPos = mine ? mine.group.position : camera.position;
  // Aim directional light smoothly along active Sun or Moon vector
  const dirVec = sunOffY >= 35 ? [sunOffX, Math.max(120, sunOffY), sunOffZ] : [moonOffX, Math.max(120, moonOffY), moonOffZ];
  const dLen = Math.hypot(dirVec[0], dirVec[1], dirVec[2]) || 1;
  moonLight.position.set(
    focusPos.x + (dirVec[0] / dLen) * 160,
    (dirVec[1] / dLen) * 160,
    focusPos.z + (dirVec[2] / dLen) * 160
  );
  moonLight.target.position.set(focusPos.x, 0, focusPos.z);
  moonLight.target.updateMatrixWorld();

  if (millSailsGroup) {
    millSailsGroup.rotation.z += dt * (isBlizzard ? 0.95 : 0.35);
  }

  // Flicker village bonfires
  const nowSec = performance.now() / 1000;
  for (let i = 0; i < bonfireFlames.length; i++) {
    const f = bonfireFlames[i];
    const s = 0.88 + Math.sin(nowSec * 14 + i * 2.1) * 0.14;
    f.scale.set(0.95 + Math.cos(nowSec * 9 + i) * 0.08, s, 0.95);
  }

  // Update falling snow around the camera using modulo wrap
  if (snowSystem) {
    const count = preset.snowCount;
    const snowMult = isBlizzard ? 2.8 : 1.0;
    const cx = camera.position.x;
    const cz = camera.position.z;
    const span = 110;
    const half = span * 0.5;
    for (let i = 0; i < count; i++) {
      const idx = i * 3;
      let sx = snowPositions[idx] + snowVelocities[idx] * dt * snowMult;
      let sy = snowPositions[idx + 1] + snowVelocities[idx + 1] * dt * (isBlizzard ? 1.8 : 1.0);
      let sz = snowPositions[idx + 2] + snowVelocities[idx + 2] * dt * snowMult;

      if (sy < 0) sy += 40;
      sx = cx - half + ((((sx - (cx - half)) % span) + span) % span);
      sz = cz - half + ((((sz - (cz - half)) % span) + span) % span);

      snowPositions[idx] = sx;
      snowPositions[idx + 1] = sy;
      snowPositions[idx + 2] = sz;
    }
    snowSystem.geometry.attributes.position.needsUpdate = true;
  }

  // Player lantern/flashlight during dusk, night, or blackout
  if (mine && QUALITY_PRESETS[currentQuality].flashlight && (nightAmount > 0.30 || isBlackout)) {
    flashlight.visible = true;
    flashlight.position.set(focusPos.x, 2.4, focusPos.z);
    flashlight.target.position.set(
      focusPos.x - Math.sin(yaw) * 18,
      0.8,
      focusPos.z - Math.cos(yaw) * 18
    );
    flashlight.target.updateMatrixWorld();
  } else {
    flashlight.visible = false;
  }

  // Attach pooled warm point lights to nearest bonfires/lamps
  const activeLights = QUALITY_PRESETS[currentQuality].pointLights;
  if (activeLights > 0 && warmLightSpots.length) {
    const nearest = warmLightSpots
      .map((lp) => ({ lp, d2: focusPos.distanceToSquared(lp) }))
      .sort((a, b) => a.d2 - b.d2);
    for (let i = 0; i < pooledPointLights.length; i++) {
      if (i < activeLights && i < nearest.length) {
        pooledPointLights[i].position.copy(nearest[i].lp);
        pooledPointLights[i].visible = true;
      } else {
        pooledPointLights[i].visible = false;
      }
    }
  }
}

function rayHitBox(ox, oy, oz, dx, dy, dz, box, maxDist) {
  let tMin = 0;
  let tMax = maxDist;

  // X slab
  if (Math.abs(dx) < 1e-6) {
    if (ox < box.minX || ox > box.maxX) return maxDist;
  } else {
    const inv = 1 / dx;
    let t1 = (box.minX - ox) * inv;
    let t2 = (box.maxX - ox) * inv;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return maxDist;
  }

  // Y slab (0 .. box.maxY)
  if (Math.abs(dy) < 1e-6) {
    if (oy < 0 || oy > box.maxY) return maxDist;
  } else {
    const inv = 1 / dy;
    let t1 = (0 - oy) * inv;
    let t2 = (box.maxY - oy) * inv;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return maxDist;
  }

  // Z slab
  if (Math.abs(dz) < 1e-6) {
    if (oz < box.minZ || oz > box.maxZ) return maxDist;
  } else {
    const inv = 1 / dz;
    let t1 = (box.minZ - oz) * inv;
    let t2 = (box.maxZ - oz) * inv;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return maxDist;
  }

  return tMin >= 0 && tMin < maxDist ? tMin : maxDist;
}

export function updateCamera(mine, yaw, pitch, dt = 0.016) {
  if (!mine) return;
  const tx = mine.group.position.x;
  const ty = 2.2;
  const tz = mine.group.position.z;

  const lookUp = Math.max(0, -pitch);
  const camPitch = Math.max(-0.12, pitch);
  const desiredDist = CAMERA_DIST - lookUp * 4.5;

  const dirX = Math.sin(yaw) * Math.cos(camPitch);
  const dirY = Math.sin(camPitch);
  const dirZ = Math.cos(yaw) * Math.cos(camPitch);

  let targetDist = desiredDist;
  for (let i = 0; i < cameraColliders.length; i++) {
    const hit = rayHitBox(tx, ty, tz, dirX, dirY, dirZ, cameraColliders[i], targetDist);
    if (hit < targetDist) {
      targetDist = hit;
    }
  }
  const clampedDist = Math.max(2.2, targetDist - (targetDist < desiredDist ? 0.85 : 0));

  // Snap inward immediately to avoid clipping; ease smoothly back out
  if (clampedDist < currentCamDist) {
    currentCamDist = clampedDist;
  } else {
    currentCamDist += (clampedDist - currentCamDist) * Math.min(1, dt * 8);
  }

  const lookY = ty + lookUp * 15.0;
  let sx = 0;
  let sy = 0;
  if (shakeTimer > 0) {
    shakeTimer = Math.max(0, shakeTimer - dt);
    const mag = shakeIntensity * (shakeTimer / 0.35);
    sx = (Math.random() - 0.5) * mag;
    sy = (Math.random() - 0.5) * mag;
  }
  camera.position.set(
    tx + dirX * currentCamDist + sx,
    Math.max(0.85, ty + dirY * currentCamDist + sy),
    tz + dirZ * currentCamDist + sx
  );
  camera.lookAt(tx, lookY, tz);
}

export function renderScene() {
  renderer.render(scene, camera);
}

applyQuality(currentQuality);
