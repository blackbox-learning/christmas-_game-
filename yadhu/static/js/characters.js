import * as THREE from "three";
import { SCALE } from "./config.js";

export const meshes = new Map();

function createBlobShadowTexture() {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext("2d");
  const grad = ctx.createRadialGradient(32, 32, 3, 32, 32, 30);
  grad.addColorStop(0, "rgba(10, 16, 28, 0.60)");
  grad.addColorStop(0.6, "rgba(10, 16, 28, 0.24)");
  grad.addColorStop(1, "rgba(10, 16, 28, 0.0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

// Cached shared geometries across all players
const GEO = {
  shadow: new THREE.PlaneGeometry(2.2, 2.2),
  torso: new THREE.CylinderGeometry(0.35, 0.48, 0.84, 10),
  coatSkirt: new THREE.CylinderGeometry(0.48, 0.56, 0.34, 10),
  furHem: new THREE.TorusGeometry(0.55, 0.065, 6, 12),
  belt: new THREE.CylinderGeometry(0.45, 0.46, 0.12, 10),
  buckle: new THREE.BoxGeometry(0.18, 0.15, 0.08),
  placket: new THREE.BoxGeometry(0.10, 0.86, 0.06),
  button: new THREE.SphereGeometry(0.035, 6, 6),
  hoodBack: new THREE.SphereGeometry(0.32, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.55),
  scarfRing: new THREE.TorusGeometry(0.33, 0.11, 6, 12),
  scarfTail: new THREE.BoxGeometry(0.17, 0.36, 0.08),
  head: new THREE.SphereGeometry(0.34, 10, 8),
  cheek: new THREE.SphereGeometry(0.065, 6, 6),
  nose: new THREE.SphereGeometry(0.055, 6, 6),
  eye: new THREE.SphereGeometry(0.048, 6, 6),
  eyeShine: new THREE.SphereGeometry(0.018, 5, 5),
  hatDome: new THREE.SphereGeometry(0.36, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
  hatCuff: new THREE.TorusGeometry(0.35, 0.085, 6, 12),
  earFlap: new THREE.BoxGeometry(0.09, 0.26, 0.18),
  pomPom: new THREE.IcosahedronGeometry(0.12, 1),
  thigh: new THREE.CapsuleGeometry(0.135, 0.22, 4, 8),
  shin: new THREE.CapsuleGeometry(0.12, 0.22, 4, 8),
  bootCuff: new THREE.CylinderGeometry(0.15, 0.15, 0.10, 8),
  bootBody: new THREE.BoxGeometry(0.24, 0.20, 0.36),
  bootToe: new THREE.SphereGeometry(0.12, 8, 6),
  bootSole: new THREE.BoxGeometry(0.26, 0.06, 0.42),
  upperArm: new THREE.CapsuleGeometry(0.115, 0.22, 4, 8),
  forearm: new THREE.CapsuleGeometry(0.105, 0.20, 4, 8),
  wristCuff: new THREE.TorusGeometry(0.115, 0.045, 5, 8),
  mitten: new THREE.SphereGeometry(0.135, 8, 6),
  mittenThumb: new THREE.SphereGeometry(0.055, 6, 6),
  kartBody: new THREE.BoxGeometry(1.55, 0.44, 2.40),
  kartHood: new THREE.BoxGeometry(1.25, 0.32, 0.90),
  kartBumper: new THREE.BoxGeometry(1.70, 0.22, 0.26),
  kartSpoiler: new THREE.BoxGeometry(1.52, 0.10, 0.34),
  kartStrut: new THREE.BoxGeometry(0.12, 0.36, 0.14),
  kartWheel: new THREE.CylinderGeometry(0.36, 0.36, 0.24, 10),
  kartLamp: new THREE.SphereGeometry(0.11, 6, 6),
  kartGun: new THREE.CylinderGeometry(0.08, 0.11, 0.95, 8),
  kartBumperRing: new THREE.TorusGeometry(1.38, 0.17, 7, 18),
  kartRackGift: new THREE.BoxGeometry(0.46, 0.42, 0.46),
  shieldBubble: new THREE.SphereGeometry(2.15, 16, 12),
  hpBarBg: new THREE.PlaneGeometry(1.85, 0.20),
  hpBarFill: new THREE.PlaneGeometry(1.75, 0.13),
};

const MAT = {
  shadow: new THREE.MeshBasicMaterial({
    map: createBlobShadowTexture(),
    transparent: true,
    depthWrite: false,
  }),
  skin: new THREE.MeshLambertMaterial({ color: 0xf4c7a1 }),
  cheek: new THREE.MeshLambertMaterial({ color: 0xe88b88 }),
  eyes: new THREE.MeshBasicMaterial({ color: 0x161922 }),
  eyeShine: new THREE.MeshBasicMaterial({ color: 0xffffff }),
  pants: new THREE.MeshLambertMaterial({ color: 0x263140 }),
  boots: new THREE.MeshLambertMaterial({ color: 0x3b261b }),
  sole: new THREE.MeshLambertMaterial({ color: 0x191618 }),
  belt: new THREE.MeshLambertMaterial({ color: 0x281e1a }),
  buckle: new THREE.MeshLambertMaterial({ color: 0xf0be4a, emissive: 0x3d2a05 }),
  fur: new THREE.MeshLambertMaterial({ color: 0xeaf1f8 }),
  kartTire: new THREE.MeshLambertMaterial({ color: 0x1a1e24 }),
  kartFrame: new THREE.MeshLambertMaterial({ color: 0x303947 }),
  kartLamp: new THREE.MeshBasicMaterial({ color: 0xfff099 }),
  kartGun: new THREE.MeshLambertMaterial({ color: 0xdfe6ee, emissive: 0x222a33 }),
  rackGiftGold: new THREE.MeshLambertMaterial({ color: 0xffcc33, emissive: 0x774400 }),
  rackGiftRed: new THREE.MeshLambertMaterial({ color: 0xe63946, emissive: 0x450b12 }),
  rackGiftBlue: new THREE.MeshLambertMaterial({ color: 0x38bdf8, emissive: 0x0b3a55 }),
  hpBg: new THREE.MeshBasicMaterial({ color: 0x0a111a, transparent: true, opacity: 0.78, depthTest: false }),
  shieldMat: new THREE.MeshBasicMaterial({ color: 0x45f5ff, transparent: true, opacity: 0.28, wireframe: false, depthWrite: false, blending: THREE.AdditiveBlending }),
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
  spr.position.y = 3.7;
  return spr;
}

function derivePalette(colorStr) {
  const coat = new THREE.Color(colorStr);
  const hsl = { h: 0, s: 0, l: 0 };
  coat.getHSL(hsl);
  const accent = new THREE.Color().setHSL((hsl.h + 0.45) % 1, Math.min(0.9, hsl.s + 0.1), 0.56);
  const mitten = new THREE.Color().setHSL(hsl.h, hsl.s * 0.85, Math.max(0.28, hsl.l * 0.68));
  const trim = new THREE.Color().setHSL(hsl.h, hsl.s * 0.75, Math.max(0.20, hsl.l * 0.45));
  return { coat, accent, mitten, trim };
}

function makeLeg(sideX) {
  const hipPivot = new THREE.Group();
  hipPivot.position.set(sideX, 0.94, 0);

  const thigh = new THREE.Mesh(GEO.thigh, MAT.pants);
  thigh.position.y = -0.22;
  thigh.castShadow = true;
  hipPivot.add(thigh);

  const kneePivot = new THREE.Group();
  kneePivot.position.y = -0.45;
  hipPivot.add(kneePivot);

  const shin = new THREE.Mesh(GEO.shin, MAT.pants);
  shin.position.y = -0.20;
  shin.castShadow = true;

  const cuff = new THREE.Mesh(GEO.bootCuff, MAT.fur);
  cuff.position.y = -0.32;

  const boot = new THREE.Mesh(GEO.bootBody, MAT.boots);
  boot.position.set(0, -0.40, 0.05);
  boot.castShadow = true;

  const toe = new THREE.Mesh(GEO.bootToe, MAT.boots);
  toe.scale.set(1, 0.8, 1.1);
  toe.position.set(0, -0.42, 0.21);

  const sole = new THREE.Mesh(GEO.bootSole, MAT.sole);
  sole.position.set(0, -0.49, 0.07);

  kneePivot.add(shin, cuff, boot, toe, sole);
  return { hipPivot, kneePivot };
}

function makeArm(sideX, coatMat, mittenMat) {
  const shoulderPivot = new THREE.Group();
  shoulderPivot.position.set(sideX, 0.94, 0);

  const upper = new THREE.Mesh(GEO.upperArm, coatMat);
  upper.position.y = -0.18;
  upper.castShadow = true;
  shoulderPivot.add(upper);

  const elbowPivot = new THREE.Group();
  elbowPivot.position.y = -0.37;
  shoulderPivot.add(elbowPivot);

  const forearm = new THREE.Mesh(GEO.forearm, coatMat);
  forearm.position.y = -0.17;
  forearm.castShadow = true;

  const cuff = new THREE.Mesh(GEO.wristCuff, MAT.fur);
  cuff.rotation.x = Math.PI / 2;
  cuff.position.y = -0.31;

  const mitten = new THREE.Mesh(GEO.mitten, mittenMat);
  mitten.scale.set(0.95, 1.15, 0.95);
  mitten.position.y = -0.41;
  mitten.castShadow = true;

  const thumb = new THREE.Mesh(GEO.mittenThumb, mittenMat);
  thumb.position.set(sideX < 0 ? 0.10 : -0.10, -0.38, 0.06);

  elbowPivot.add(forearm, cuff, mitten, thumb);
  return { shoulderPivot, elbowPivot };
}

function makePlayer(name, color, scene) {
  const { coat, accent, mitten, trim } = derivePalette(color);
  const coatMat = new THREE.MeshLambertMaterial({ color: coat });
  const accentMat = new THREE.MeshLambertMaterial({ color: accent });
  const mittenMat = new THREE.MeshLambertMaterial({ color: mitten });
  const trimMat = new THREE.MeshLambertMaterial({ color: trim });

  const group = new THREE.Group();

  const shadow = new THREE.Mesh(GEO.shadow, MAT.shadow);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.055;
  group.add(shadow);

  const rig = new THREE.Group();
  group.add(rig);

  const leftLeg = makeLeg(-0.18);
  const rightLeg = makeLeg(0.18);
  rig.add(leftLeg.hipPivot, rightLeg.hipPivot);

  const torso = new THREE.Group();
  torso.position.y = 0.94;
  rig.add(torso);

  const body = new THREE.Mesh(GEO.torso, coatMat);
  body.position.y = 0.56;
  body.castShadow = true;

  const skirt = new THREE.Mesh(GEO.coatSkirt, coatMat);
  skirt.position.y = 0.08;
  skirt.castShadow = true;

  const furHem = new THREE.Mesh(GEO.furHem, MAT.fur);
  furHem.rotation.x = Math.PI / 2;
  furHem.position.y = -0.07;

  const belt = new THREE.Mesh(GEO.belt, MAT.belt);
  belt.position.y = 0.30;

  const buckle = new THREE.Mesh(GEO.buckle, MAT.buckle);
  buckle.position.set(0, 0.30, 0.44);

  const placket = new THREE.Mesh(GEO.placket, trimMat);
  placket.position.set(0, 0.48, 0.38);
  placket.rotation.x = -0.14;

  torso.add(body, skirt, furHem, belt, buckle, placket);

  for (let b = 0; b < 3; b++) {
    const btn = new THREE.Mesh(GEO.button, MAT.buckle);
    btn.position.set(0, 0.46 + b * 0.20, 0.41 - b * 0.03);
    torso.add(btn);
  }

  // Folded parka hood at the back of the neck
  const hoodBack = new THREE.Mesh(GEO.hoodBack, coatMat);
  hoodBack.position.set(0, 0.96, -0.22);
  hoodBack.rotation.x = -1.25;
  torso.add(hoodBack);

  const scarf = new THREE.Mesh(GEO.scarfRing, accentMat);
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 1.03;

  const scarfTailA = new THREE.Group();
  scarfTailA.position.set(0.14, 1.01, -0.31);
  const tailSeg1 = new THREE.Mesh(GEO.scarfTail, accentMat);
  tailSeg1.position.y = -0.17;
  scarfTailA.add(tailSeg1);

  const scarfTailB = new THREE.Group();
  scarfTailB.position.y = -0.33;
  const tailSeg2 = new THREE.Mesh(GEO.scarfTail, trimMat);
  tailSeg2.scale.set(0.9, 0.75, 0.9);
  tailSeg2.position.y = -0.13;
  scarfTailB.add(tailSeg2);
  scarfTailA.add(scarfTailB);

  const headGroup = new THREE.Group();
  headGroup.position.y = 1.34;

  const head = new THREE.Mesh(GEO.head, MAT.skin);
  head.castShadow = true;

  const nose = new THREE.Mesh(GEO.nose, MAT.cheek);
  nose.position.set(0, -0.02, 0.34);

  const cheekL = new THREE.Mesh(GEO.cheek, MAT.cheek);
  cheekL.scale.set(1.2, 0.8, 0.6);
  cheekL.position.set(-0.18, -0.05, 0.27);
  const cheekR = cheekL.clone();
  cheekR.position.x = 0.18;

  const eyeL = new THREE.Mesh(GEO.eye, MAT.eyes);
  eyeL.position.set(-0.11, 0.04, 0.31);
  const eyeR = new THREE.Mesh(GEO.eye, MAT.eyes);
  eyeR.position.set(0.11, 0.04, 0.31);

  const shineL = new THREE.Mesh(GEO.eyeShine, MAT.eyeShine);
  shineL.position.set(-0.095, 0.06, 0.35);
  const shineR = new THREE.Mesh(GEO.eyeShine, MAT.eyeShine);
  shineR.position.set(0.125, 0.06, 0.35);

  // Knit winter hat with fur cuff, earflaps, and pom-pom
  const hat = new THREE.Mesh(GEO.hatDome, accentMat);
  hat.position.y = 0.08;
  hat.castShadow = true;

  const cuff = new THREE.Mesh(GEO.hatCuff, MAT.fur);
  cuff.rotation.x = Math.PI / 2;
  cuff.position.y = 0.10;

  const flapL = new THREE.Mesh(GEO.earFlap, accentMat);
  flapL.position.set(-0.34, -0.02, 0);
  flapL.rotation.z = 0.14;
  const flapR = flapL.clone();
  flapR.position.x = 0.34;
  flapR.rotation.z = -0.14;

  const pom = new THREE.Mesh(GEO.pomPom, MAT.fur);
  pom.position.y = 0.47;

  headGroup.add(head, nose, cheekL, cheekR, eyeL, eyeR, shineL, shineR, hat, cuff, flapL, flapR, pom);

  const leftArm = makeArm(-0.48, coatMat, mittenMat);
  const rightArm = makeArm(0.48, coatMat, mittenMat);

  torso.add(scarf, scarfTailA, headGroup, leftArm.shoulderPivot, rightArm.shoulderPivot);

  const label = makeLabel(name);
  group.add(label);

  // Holiday Battle Kart (visible in Team mode)
  const kart = new THREE.Group();
  const hull = new THREE.Mesh(GEO.kartBody, coatMat);
  hull.position.set(0, 0.50, 0.05);
  const hood = new THREE.Mesh(GEO.kartHood, accentMat);
  hood.position.set(0, 0.76, 0.85);
  const frontBumper = new THREE.Mesh(GEO.kartBumper, MAT.buckle);
  frontBumper.position.set(0, 0.42, 1.30);
  const rearBumper = new THREE.Mesh(GEO.kartBumper, MAT.kartFrame);
  rearBumper.position.set(0, 0.44, -1.22);
  const spoiler = new THREE.Mesh(GEO.kartSpoiler, accentMat);
  spoiler.position.set(0, 1.08, -1.08);
  const strutL = new THREE.Mesh(GEO.kartStrut, MAT.kartFrame);
  strutL.position.set(-0.55, 0.86, -1.06);
  const strutR = strutL.clone();
  strutR.position.x = 0.55;
  const lampL = new THREE.Mesh(GEO.kartLamp, MAT.kartLamp);
  lampL.position.set(-0.48, 0.72, 1.32);
  const lampR = lampL.clone();
  lampR.position.x = 0.48;

  // Twin side Candy-Cane Blaster cannons
  const gunL = new THREE.Mesh(GEO.kartGun, MAT.kartGun);
  gunL.rotation.x = Math.PI / 2;
  gunL.position.set(-0.88, 0.78, 0.55);
  const gunR = gunL.clone();
  gunR.position.x = 0.88;

  // 4 rotating wheels
  const wheelPositions = [
    [-0.86, 0.36, 0.85],
    [0.86, 0.36, 0.85],
    [-0.88, 0.36, -0.82],
    [0.88, 0.36, -0.82],
  ];
  const wheels = [];
  for (const [wx, wy, wz] of wheelPositions) {
    const w = new THREE.Mesh(GEO.kartWheel, MAT.kartTire);
    w.rotation.z = Math.PI / 2;
    w.position.set(wx, wy, wz);
    kart.add(w);
    wheels.push(w);
  }

  // Rear Gift Rack displaying carried gifts (0..3)
  const rackMats = [MAT.rackGiftGold, MAT.rackGiftRed, MAT.rackGiftBlue];
  const rackOffsets = [
    [-0.28, 0.94, -0.78],
    [0.28, 0.94, -0.78],
    [0.0, 1.34, -0.78],
  ];
  const rackGifts = rackOffsets.map(([rx, ry, rz], idx) => {
    const gBox = new THREE.Mesh(GEO.kartRackGift, rackMats[idx % rackMats.length]);
    gBox.position.set(rx, ry, rz);
    gBox.visible = false;
    kart.add(gBox);
    return gBox;
  });

  // Wraparound Bumper Car guard ring
  const bumperRing = new THREE.Mesh(GEO.kartBumperRing, accentMat);
  bumperRing.rotation.x = Math.PI / 2;
  bumperRing.scale.set(0.86, 1.18, 1);
  bumperRing.position.set(0, 0.34, 0.05);

  kart.add(hull, hood, frontBumper, rearBumper, bumperRing, spoiler, strutL, strutR, lampL, lampR, gunL, gunR);
  kart.visible = false;
  rig.add(kart);

  const shieldBubble = new THREE.Mesh(GEO.shieldBubble, MAT.shieldMat);
  shieldBubble.position.set(0, 1.35, 0);
  shieldBubble.visible = false;
  group.add(shieldBubble);

  // Floating Kart HP bar (shown when damaged in Team mode)
  const hpGroup = new THREE.Group();
  hpGroup.position.set(0, 3.15, 0);
  const hpBg = new THREE.Mesh(GEO.hpBarBg, MAT.hpBg);
  const hpFillMat = new THREE.MeshBasicMaterial({ color: 0x3ef58c, depthTest: false });
  const hpFill = new THREE.Mesh(GEO.hpBarFill, hpFillMat);
  hpFill.position.z = 0.01;
  hpGroup.add(hpBg, hpFill);
  hpGroup.visible = false;
  group.add(hpGroup);

  scene.add(group);
  return {
    group,
    rig,
    kart,
    shieldBubble,
    wheels,
    rackGifts,
    hpGroup,
    hpFill,
    hpFillMat,
    torso,
    headGroup,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    scarfTailA,
    scarfTailB,
    label,
    coatMat,
    accentMat,
    mittenMat,
    trimMat,
    smoothedSpeed: 0,
    stridePhase: Math.random() * Math.PI * 2,
    flinchTimer: 0,
  };
}

let prevHolderId = 0;

export function updatePlayers(sampledPlayers, scene, dt, cameraPos, holderId = 0, isTeamMode = false) {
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

    m.smoothedSpeed = m.smoothedSpeed * Math.max(0, 1 - dt * 10) + instSpeed * Math.min(1, dt * 10);
    const speed = m.smoothedSpeed;
    const isHolder = p.id === holderId;
    const stunned = Boolean((p.flags || 0) & 1);
    const slipping = Boolean((p.flags || 0) & 128);
    const shielded = Boolean((p.flags || 0) & 256);
    const carry = p.carry || 0;
    const hp = p.hp !== undefined ? p.hp : 100;

    m.kart.visible = isTeamMode;
    m.shieldBubble.visible = shielded;
    if (shielded) {
      const sp = 1.0 + Math.sin(timeSec * 10 + p.id) * 0.06;
      m.shieldBubble.scale.setScalar(sp);
      m.shieldBubble.rotation.y = timeSec * 1.8;
    }
    for (let gi = 0; gi < m.rackGifts.length; gi++) {
      m.rackGifts[gi].visible = isTeamMode && gi < carry;
      if (m.rackGifts[gi].visible) {
        m.rackGifts[gi].rotation.y = timeSec * 1.4 + gi;
      }
    }
    if (isTeamMode && hp < 100 && hp > 0) {
      m.hpGroup.visible = true;
      const frac = Math.max(0.02, hp / 100);
      m.hpFill.scale.x = frac;
      m.hpFill.position.x = -(1 - frac) * 0.875;
      m.hpFillMat.color.setHex(hp > 50 ? 0x45f59c : hp > 25 ? 0xffc83d : 0xff4545);
      if (cameraPos) m.hpGroup.lookAt(cameraPos);
    } else {
      m.hpGroup.visible = false;
    }

    if (m.flinchTimer > 0) {
      m.flinchTimer = Math.max(0, m.flinchTimer - dt);
    }

    if (isTeamMode) {
      // Driving Battle Kart pose + spinning wheels + spinout when hit/KO'd
      for (const w of m.wheels) {
        w.rotation.x += dt * Math.max(1.5, speed * 1.15);
      }
      if (slipping || stunned) {
        m.rig.rotation.y += dt * (stunned ? 10.0 : 14.0);
        m.rig.position.y = stunned ? 0 : Math.abs(Math.sin(timeSec * 12)) * 0.25;
      } else {
        m.rig.rotation.y = 0;
        m.rig.position.y = speed > 1.0 ? Math.abs(Math.sin(timeSec * 22)) * 0.05 : 0;
      }
      m.torso.position.y = 1.05;
      m.torso.rotation.set(0.06, 0, 0);
      m.headGroup.rotation.x = 0;
      m.leftLeg.hipPivot.rotation.x = -1.25;
      m.rightLeg.hipPivot.rotation.x = -1.25;
      m.leftLeg.kneePivot.rotation.x = 1.25;
      m.rightLeg.kneePivot.rotation.x = 1.25;
      m.leftArm.shoulderPivot.rotation.x = -1.15;
      m.rightArm.shoulderPivot.rotation.x = -1.15;
      m.leftArm.shoulderPivot.rotation.z = -0.18;
      m.rightArm.shoulderPivot.rotation.z = 0.18;
      m.leftArm.elbowPivot.rotation.x = -0.25;
      m.rightArm.elbowPivot.rotation.x = -0.25;
      m.scarfTailA.rotation.x = 0.35 + Math.min(0.6, speed * 0.04);
      m.scarfTailB.rotation.x = 0.25 + Math.sin(timeSec * 14) * 0.12;
      m.label.position.y = 4.05;
    } else if (slipping) {
      // Hilarious spinning slip when hit by a Fruitcake snowball or Frosty boing
      m.rig.rotation.y += dt * 15.0;
      m.rig.position.y = Math.abs(Math.sin(timeSec * 14)) * 0.35;
      m.torso.rotation.x = -0.18;
      m.torso.rotation.z = Math.sin(timeSec * 18) * 0.25;
      m.leftArm.shoulderPivot.rotation.x = -1.8;
      m.rightArm.shoulderPivot.rotation.x = -1.8;
      m.leftArm.shoulderPivot.rotation.z = 0.65;
      m.rightArm.shoulderPivot.rotation.z = -0.65;
    } else if (m.flinchTimer > 0 || stunned) {
      m.rig.rotation.y = 0;
      const k = m.flinchTimer > 0 ? m.flinchTimer / 0.55 : 0.7;
      const tPhase = stunned && m.flinchTimer <= 0 ? timeSec * 12 : k * Math.PI * 5;
      const shake = Math.sin(tPhase);
      m.rig.position.y = stunned ? 0 : Math.sin(k * Math.PI) * 0.28;
      m.torso.rotation.x = -0.28 * k;
      m.torso.rotation.z = shake * 0.22;
      m.torso.rotation.y = 0;
      m.headGroup.rotation.x = -0.25 * k;
      m.leftLeg.hipPivot.rotation.x = -0.45 * k;
      m.rightLeg.hipPivot.rotation.x = 0.45 * k;
      m.leftLeg.kneePivot.rotation.x = 0.5 * k;
      m.rightLeg.kneePivot.rotation.x = 0.2 * k;
      m.leftArm.shoulderPivot.rotation.x = -1.15 * k + shake * 0.45;
      m.rightArm.shoulderPivot.rotation.x = -0.85 * k - shake * 0.45;
      m.leftArm.elbowPivot.rotation.x = -0.5;
      m.rightArm.elbowPivot.rotation.x = -0.5;
      m.leftArm.shoulderPivot.rotation.z = 0.35;
      m.rightArm.shoulderPivot.rotation.z = -0.35;
      m.scarfTailA.rotation.x = 0.6;
      m.scarfTailB.rotation.x = 0.45;
    } else if (speed > 0.8) {
      m.rig.rotation.y = 0;
      m.stridePhase += dt * (4.2 + speed * 0.46);
      const swing = Math.sin(m.stridePhase);
      const cosSwing = Math.cos(m.stridePhase);
      const runBlend = Math.min(1, (speed - 0.8) / 8.0);

      m.rig.position.y = Math.abs(swing) * 0.16 * runBlend;
      m.torso.rotation.x = 0.16 * runBlend;
      m.torso.rotation.z = cosSwing * 0.045 * runBlend;
      m.torso.rotation.y = swing * 0.08 * runBlend;
      m.headGroup.rotation.x = -0.08 * runBlend;

      m.leftLeg.hipPivot.rotation.x = swing * 0.82 * runBlend;
      m.rightLeg.hipPivot.rotation.x = -swing * 0.82 * runBlend;
      // Knees bend backward naturally on the trailing/lifting leg
      m.leftLeg.kneePivot.rotation.x = Math.max(0, -swing * 0.95 + 0.25) * runBlend;
      m.rightLeg.kneePivot.rotation.x = Math.max(0, swing * 0.95 + 0.25) * runBlend;

      m.scarfTailA.rotation.x = (0.45 + Math.sin(m.stridePhase * 2) * 0.16) * runBlend;
      m.scarfTailB.rotation.x = (0.35 + Math.cos(m.stridePhase * 2) * 0.22) * runBlend;

      if (isHolder) {
        m.leftArm.shoulderPivot.rotation.x = -2.45;
        m.rightArm.shoulderPivot.rotation.x = -2.45;
        m.leftArm.shoulderPivot.rotation.z = -0.20;
        m.rightArm.shoulderPivot.rotation.z = 0.20;
        m.leftArm.elbowPivot.rotation.x = -0.35;
        m.rightArm.elbowPivot.rotation.x = -0.35;
      } else {
        m.leftArm.shoulderPivot.rotation.x = -swing * 0.72 * runBlend;
        m.rightArm.shoulderPivot.rotation.x = swing * 0.72 * runBlend;
        m.leftArm.elbowPivot.rotation.x = (-0.55 - Math.max(0, swing) * 0.45) * runBlend;
        m.rightArm.elbowPivot.rotation.x = (-0.55 - Math.max(0, -swing) * 0.45) * runBlend;
        m.leftArm.shoulderPivot.rotation.z = 0.10;
        m.rightArm.shoulderPivot.rotation.z = -0.10;
      }
    } else {
      m.rig.rotation.y = 0;
      const breathe = Math.sin(timeSec * 2.2 + p.id);
      m.rig.position.y = 0;
      m.torso.rotation.x = 0;
      m.torso.rotation.z = 0;
      m.torso.rotation.y = 0;
      m.torso.position.y = 0.94 + breathe * 0.025;
      m.headGroup.rotation.x = breathe * 0.03;
      m.leftLeg.hipPivot.rotation.x = 0;
      m.rightLeg.hipPivot.rotation.x = 0;
      m.leftLeg.kneePivot.rotation.x = 0;
      m.rightLeg.kneePivot.rotation.x = 0;
      m.scarfTailA.rotation.x = 0.12 + Math.sin(timeSec * 1.8 + p.id) * 0.05;
      m.scarfTailB.rotation.x = 0.08 + Math.cos(timeSec * 2.1 + p.id) * 0.06;

      if (isHolder) {
        m.leftArm.shoulderPivot.rotation.x = -2.45 + breathe * 0.03;
        m.rightArm.shoulderPivot.rotation.x = -2.45 + breathe * 0.03;
        m.leftArm.shoulderPivot.rotation.z = -0.20;
        m.rightArm.shoulderPivot.rotation.z = 0.20;
        m.leftArm.elbowPivot.rotation.x = -0.35;
        m.rightArm.elbowPivot.rotation.x = -0.35;
      } else {
        m.leftArm.shoulderPivot.rotation.x = breathe * 0.05;
        m.rightArm.shoulderPivot.rotation.x = -breathe * 0.05;
        m.leftArm.elbowPivot.rotation.x = -0.15;
        m.rightArm.elbowPivot.rotation.x = -0.15;
        m.leftArm.shoulderPivot.rotation.z = 0.10;
        m.rightArm.shoulderPivot.rotation.z = -0.10;
      }
    }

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
      m.trimMat.dispose();
      m.hpFillMat.dispose();
      m.label.material.map.dispose();
      m.label.material.dispose();
      meshes.delete(id);
    }
  }
}
