import * as THREE from "three";
import { SCALE } from "./config.js";

export const meshes = new Map();

function createBlobShadowTexture() {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext("2d");
  const grad = ctx.createRadialGradient(32, 32, 3, 32, 32, 30);
  grad.addColorStop(0, "rgba(10, 16, 28, 0.58)");
  grad.addColorStop(0.6, "rgba(10, 16, 28, 0.25)");
  grad.addColorStop(1, "rgba(10, 16, 28, 0.0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

// Cached shared geometries & materials across all players
const GEO = {
  shadow: new THREE.PlaneGeometry(2.1, 2.1),
  torso: new THREE.CylinderGeometry(0.38, 0.50, 0.96, 8),
  coatHem: new THREE.CylinderGeometry(0.49, 0.57, 0.34, 8),
  collar: new THREE.TorusGeometry(0.34, 0.09, 6, 10),
  scarfRing: new THREE.TorusGeometry(0.35, 0.11, 6, 10),
  scarfTail: new THREE.BoxGeometry(0.18, 0.52, 0.10),
  head: new THREE.IcosahedronGeometry(0.33, 1),
  eye: new THREE.BoxGeometry(0.07, 0.07, 0.07),
  beanieDome: new THREE.SphereGeometry(0.35, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.56),
  beanieBrim: new THREE.TorusGeometry(0.34, 0.075, 5, 10),
  pomPom: new THREE.IcosahedronGeometry(0.11, 0),
  leg: new THREE.BoxGeometry(0.24, 0.60, 0.26),
  boot: new THREE.BoxGeometry(0.28, 0.28, 0.42),
  arm: new THREE.BoxGeometry(0.22, 0.64, 0.22),
  mitten: new THREE.BoxGeometry(0.24, 0.22, 0.24),
};

const MAT = {
  shadow: new THREE.MeshBasicMaterial({
    map: createBlobShadowTexture(),
    transparent: true,
    depthWrite: false,
  }),
  skin: new THREE.MeshLambertMaterial({ color: 0xf1c29b }),
  eyes: new THREE.MeshBasicMaterial({ color: 0x1a1c22 }),
  pants: new THREE.MeshLambertMaterial({ color: 0x26303d }),
  boots: new THREE.MeshLambertMaterial({ color: 0x2b2019 }),
  fur: new THREE.MeshLambertMaterial({ color: 0xe6eef6 }),
};

function makeLabel(text) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 64;
  const x = c.getContext("2d");
  x.font = "bold 34px sans-serif";
  x.textAlign = "center";
  x.lineWidth = 6;
  x.strokeStyle = "#000";
  x.fillStyle = "#fff";
  x.strokeText(text, 128, 44);
  x.fillText(text, 128, 44);
  const spr = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: new THREE.CanvasTexture(c),
      depthTest: false,
      transparent: true,
      opacity: 1,
    })
  );
  spr.scale.set(4, 1, 1);
  spr.position.y = 3.55;
  return spr;
}

function derivePalette(colorStr) {
  const coat = new THREE.Color(colorStr);
  const hsl = { h: 0, s: 0, l: 0 };
  coat.getHSL(hsl);
  const accent = new THREE.Color().setHSL((hsl.h + 0.45) % 1, Math.min(0.9, hsl.s + 0.1), 0.56);
  const mitten = new THREE.Color().setHSL(hsl.h, hsl.s * 0.85, Math.max(0.25, hsl.l * 0.65));
  return { coat, accent, mitten };
}

function makeLeg(sideX) {
  const pivot = new THREE.Group();
  pivot.position.set(sideX, 0.86, 0);

  const leg = new THREE.Mesh(GEO.leg, MAT.pants);
  leg.position.y = -0.30;
  leg.castShadow = true;

  const boot = new THREE.Mesh(GEO.boot, MAT.boots);
  boot.position.set(0, -0.72, 0.06);
  boot.castShadow = true;

  pivot.add(leg, boot);
  return pivot;
}

function makeArm(sideX, coatMat, mittenMat) {
  const pivot = new THREE.Group();
  pivot.position.set(sideX, 0.96, 0);

  const sleeve = new THREE.Mesh(GEO.arm, coatMat);
  sleeve.position.y = -0.28;
  sleeve.castShadow = true;

  const mitten = new THREE.Mesh(GEO.mitten, mittenMat);
  mitten.position.y = -0.64;
  mitten.castShadow = true;

  pivot.add(sleeve, mitten);
  return pivot;
}

function makePlayer(name, color, scene) {
  const { coat, accent, mitten } = derivePalette(color);
  const coatMat = new THREE.MeshLambertMaterial({ color: coat });
  const accentMat = new THREE.MeshLambertMaterial({ color: accent });
  const mittenMat = new THREE.MeshLambertMaterial({ color: mitten });

  const group = new THREE.Group();

  const shadow = new THREE.Mesh(GEO.shadow, MAT.shadow);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.055;
  group.add(shadow);

  const rig = new THREE.Group();
  group.add(rig);

  const leftLeg = makeLeg(-0.18);
  const rightLeg = makeLeg(0.18);
  rig.add(leftLeg, rightLeg);

  const torso = new THREE.Group();
  torso.position.y = 0.86;
  rig.add(torso);

  const body = new THREE.Mesh(GEO.torso, coatMat);
  body.position.y = 0.56;
  body.castShadow = true;

  const hem = new THREE.Mesh(GEO.coatHem, coatMat);
  hem.position.y = 0.14;
  hem.castShadow = true;

  const furHem = new THREE.Mesh(GEO.collar, MAT.fur);
  furHem.rotation.x = Math.PI / 2;
  furHem.scale.set(1.55, 1.55, 0.9);
  furHem.position.y = 0.02;

  const scarf = new THREE.Mesh(GEO.scarfRing, accentMat);
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 1.06;

  const scarfTailPivot = new THREE.Group();
  scarfTailPivot.position.set(0.14, 1.04, -0.34);
  const scarfTail = new THREE.Mesh(GEO.scarfTail, accentMat);
  scarfTail.position.set(0, -0.24, -0.02);
  scarfTailPivot.add(scarfTail);

  const headGroup = new THREE.Group();
  headGroup.position.y = 1.32;

  const head = new THREE.Mesh(GEO.head, MAT.skin);
  head.castShadow = true;

  const eyeL = new THREE.Mesh(GEO.eye, MAT.eyes);
  eyeL.position.set(-0.11, 0.03, 0.29);
  const eyeR = new THREE.Mesh(GEO.eye, MAT.eyes);
  eyeR.position.set(0.11, 0.03, 0.29);

  const beanie = new THREE.Mesh(GEO.beanieDome, accentMat);
  beanie.position.y = 0.07;
  beanie.castShadow = true;

  const brim = new THREE.Mesh(GEO.beanieBrim, MAT.fur);
  brim.rotation.x = Math.PI / 2;
  brim.position.y = 0.09;

  const pom = new THREE.Mesh(GEO.pomPom, MAT.fur);
  pom.position.y = 0.45;

  headGroup.add(head, eyeL, eyeR, beanie, brim, pom);

  const leftArm = makeArm(-0.52, coatMat, mittenMat);
  const rightArm = makeArm(0.52, coatMat, mittenMat);

  torso.add(body, hem, furHem, scarf, scarfTailPivot, headGroup, leftArm, rightArm);

  const label = makeLabel(name);
  group.add(label);

  scene.add(group);
  return {
    group,
    rig,
    torso,
    headGroup,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    scarfTailPivot,
    label,
    coatMat,
    accentMat,
    mittenMat,
    smoothedSpeed: 0,
    stridePhase: Math.random() * Math.PI * 2,
    flinchTimer: 0,
  };
}

let prevHolderId = 0;

export function updatePlayers(sampledPlayers, scene, dt, cameraPos, holderId = 0) {
  if (prevHolderId && holderId && holderId !== prevHolderId) {
    const robbed = meshes.get(prevHolderId);
    if (robbed) {
      robbed.flinchTimer = 0.55;
    }
  }
  prevHolderId = holderId;

  const seen = new Set();
  const timeSec = performance.now() / 1000;

  for (const p of sampledPlayers) {
    seen.add(p.id);
    let m = meshes.get(p.id);
    if (!m) {
      m = makePlayer(p.name, p.color, scene);
      meshes.set(p.id, m);
    }

    const x = p.x * SCALE;
    const z = p.z * SCALE;
    let instSpeed = 0;
    if (m.lx !== undefined && dt > 0) {
      const vx = x - m.lx;
      const vz = z - m.lz;
      const distMoved = Math.hypot(vx, vz);
      instSpeed = distMoved / dt;
      if (distMoved > 0.002) {
        let d = Math.atan2(vx, vz) - m.group.rotation.y;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        m.group.rotation.y += d * Math.min(1, dt * 12);
      }
    }
    m.lx = x;
    m.lz = z;
    m.group.position.set(x, 0, z);

    // Smooth interpolated movement speed for glitch-free animations
    m.smoothedSpeed = m.smoothedSpeed * Math.max(0, 1 - dt * 10) + instSpeed * Math.min(1, dt * 10);
    const speed = m.smoothedSpeed;
    const isHolder = p.id === holderId;

    if (m.flinchTimer > 0) {
      m.flinchTimer = Math.max(0, m.flinchTimer - dt);
    }

    // Run / idle / carry / flinch animation
    if (m.flinchTimer > 0) {
      const k = m.flinchTimer / 0.55;
      const shake = Math.sin(k * Math.PI * 5);
      m.rig.position.y = Math.sin(k * Math.PI) * 0.25;
      m.torso.rotation.x = -0.32 * k;
      m.torso.rotation.z = shake * 0.22;
      m.leftLeg.rotation.x = -0.4 * k;
      m.rightLeg.rotation.x = 0.45 * k;
      m.leftArm.rotation.x = -1.1 * k + shake * 0.4;
      m.rightArm.rotation.x = -0.8 * k - shake * 0.4;
      m.leftArm.rotation.z = 0.35;
      m.rightArm.rotation.z = -0.35;
      m.scarfTailPivot.rotation.x = 0.6;
    } else if (speed > 0.8) {
      m.stridePhase += dt * (4.2 + speed * 0.46);
      const swing = Math.sin(m.stridePhase);
      const runBlend = Math.min(1, (speed - 0.8) / 8.0);
      m.rig.position.y = Math.abs(swing) * 0.16 * runBlend;
      m.torso.rotation.x = 0.14 * runBlend;
      m.torso.rotation.z = Math.cos(m.stridePhase) * 0.05 * runBlend;
      m.leftLeg.rotation.x = swing * 0.78 * runBlend;
      m.rightLeg.rotation.x = -swing * 0.78 * runBlend;
      m.scarfTailPivot.rotation.x = 0.42 + Math.sin(m.stridePhase * 2) * 0.18;

      if (isHolder) {
        m.leftArm.rotation.x = -2.55;
        m.rightArm.rotation.x = -2.55;
        m.leftArm.rotation.z = -0.22;
        m.rightArm.rotation.z = 0.22;
      } else {
        m.leftArm.rotation.x = -swing * 0.68 * runBlend;
        m.rightArm.rotation.x = swing * 0.68 * runBlend;
        m.leftArm.rotation.z = 0.08;
        m.rightArm.rotation.z = -0.08;
      }
    } else {
      const breathe = Math.sin(timeSec * 2.2 + p.id);
      m.rig.position.y = 0;
      m.torso.rotation.x = 0;
      m.torso.rotation.z = 0;
      m.torso.position.y = 0.86 + breathe * 0.025;
      m.leftLeg.rotation.x = 0;
      m.rightLeg.rotation.x = 0;
      m.scarfTailPivot.rotation.x = 0.1 + Math.sin(timeSec * 1.8 + p.id) * 0.04;

      if (isHolder) {
        m.leftArm.rotation.x = -2.55 + breathe * 0.03;
        m.rightArm.rotation.x = -2.55 + breathe * 0.03;
        m.leftArm.rotation.z = -0.22;
        m.rightArm.rotation.z = 0.22;
      } else {
        m.leftArm.rotation.x = breathe * 0.05;
        m.rightArm.rotation.x = -breathe * 0.05;
        m.leftArm.rotation.z = 0.08;
        m.rightArm.rotation.z = -0.08;
      }
    }

    // Distance fade on nameplates
    if (cameraPos) {
      const dist = cameraPos.distanceTo(m.group.position);
      const fadeStart = isHolder ? 55 : 35;
      const fadeEnd = isHolder ? 120 : 90;
      const opacity = Math.max(0, Math.min(1, 1 - (dist - fadeStart) / (fadeEnd - fadeStart)));
      m.label.material.opacity = opacity;
      m.label.visible = opacity > 0.02;
    }
  }

  for (const [id, m] of meshes) {
    if (!seen.has(id)) {
      scene.remove(m.group);
      m.coatMat.dispose();
      m.accentMat.dispose();
      m.mittenMat.dispose();
      m.label.material.map.dispose();
      m.label.material.dispose();
      meshes.delete(id);
    }
  }
}
