import * as THREE from "three";
import { SCALE } from "./config.js";

function buildFrostyRig() {
  const rig = new THREE.Group();
  const snowMat = new THREE.MeshLambertMaterial({ color: 0xeef6ff });
  const coalMat = new THREE.MeshBasicMaterial({ color: 0x181c22 });
  const carrotMat = new THREE.MeshBasicMaterial({ color: 0xff7722, fog: false });
  const scarfMat = new THREE.MeshLambertMaterial({ color: 0xd92638 });
  const hatMat = new THREE.MeshLambertMaterial({ color: 0x20232b });
  const twigMat = new THREE.MeshLambertMaterial({ color: 0x5c3c24 });

  const bot = new THREE.Mesh(new THREE.SphereGeometry(1.15, 10, 8), snowMat);
  bot.position.y = 1.05;
  bot.castShadow = true;

  const mid = new THREE.Mesh(new THREE.SphereGeometry(0.85, 10, 8), snowMat);
  mid.position.y = 2.45;
  mid.castShadow = true;

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.60, 10, 8), snowMat);
  head.position.y = 3.55;
  head.castShadow = true;

  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.60, 0.14, 6, 12), scarfMat);
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 3.05;

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.65, 6), carrotMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 3.55, 0.72);

  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), coalMat);
  eyeL.position.set(-0.20, 3.68, 0.52);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.20;

  // Angry/goofy eyebrows
  const browGeo = new THREE.BoxGeometry(0.24, 0.06, 0.06);
  const browL = new THREE.Mesh(browGeo, coalMat);
  browL.position.set(-0.20, 3.80, 0.54);
  browL.rotation.z = -0.35;
  const browR = new THREE.Mesh(browGeo, coalMat);
  browR.position.set(0.20, 3.80, 0.54);
  browR.rotation.z = 0.35;

  // Crooked top hat
  const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.10, 10), hatMat);
  hatBrim.position.set(0.05, 4.08, 0);
  hatBrim.rotation.z = -0.14;
  const hatTop = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.50, 0.85, 10), hatMat);
  hatTop.position.set(0.11, 4.50, 0);
  hatTop.rotation.z = -0.14;

  const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 1.5, 5), twigMat);
  armL.position.set(-1.15, 2.75, 0.2);
  armL.rotation.z = 0.85;
  const armR = armL.clone();
  armR.position.x = 1.15;
  armR.rotation.z = -0.85;

  rig.add(bot, mid, head, scarf, nose, eyeL, eyeR, browL, browR, hatBrim, hatTop, armL, armR);
  return { rig, armL, armR };
}

export function createKrampus(scene) {
  const group = new THREE.Group();
  group.visible = false;

  const furMat = new THREE.MeshLambertMaterial({ color: 0x1b1518 });
  const coatMat = new THREE.MeshLambertMaterial({ color: 0x421015 });
  const hornMat = new THREE.MeshLambertMaterial({ color: 0x3a2f2a });
  const chainMat = new THREE.MeshLambertMaterial({ color: 0x6f7a85 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff2222, fog: false });
  const fangMat = new THREE.MeshBasicMaterial({ color: 0xebe6dd });

  const rig = new THREE.Group();
  group.add(rig);

  const torso = new THREE.Group();
  torso.position.y = 1.65;
  torso.rotation.x = 0.22;
  rig.add(torso);

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.84, 1.85, 8), furMat);
  body.position.y = 0.92;
  body.castShadow = true;

  const cloak = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 1.02, 1.35, 8), coatMat);
  cloak.position.y = 0.45;
  cloak.castShadow = true;

  const sack = new THREE.Mesh(new THREE.DodecahedronGeometry(0.68, 0), new THREE.MeshLambertMaterial({ color: 0x2b1b12 }));
  sack.position.set(0, 1.15, -0.78);
  torso.add(body, cloak, sack);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 2.05, 0.28);
  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.52, 1), furMat);
  head.castShadow = true;
  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.50), furMat);
  snout.position.set(0, -0.10, 0.38);

  const fangL = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.16, 4), fangMat);
  fangL.rotation.x = Math.PI;
  fangL.position.set(-0.11, -0.25, 0.56);
  const fangR = fangL.clone();
  fangR.position.x = 0.11;

  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.085, 6, 6), eyeMat);
  eyeL.position.set(-0.18, 0.10, 0.46);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.18;

  for (const side of [-1, 1]) {
    const hornBase = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.9, 6), hornMat);
    hornBase.position.set(side * 0.30, 0.55, -0.05);
    hornBase.rotation.set(-0.35, 0, -side * 0.48);
    const hornTip = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.75, 5), hornMat);
    hornTip.position.set(side * 0.55, 0.92, -0.32);
    hornTip.rotation.set(-0.95, 0, -side * 0.22);
    headGroup.add(hornBase, hornTip);
  }
  headGroup.add(head, snout, fangL, fangR, eyeL, eyeR);
  torso.add(headGroup);

  const makeArm = (side) => {
    const piv = new THREE.Group();
    piv.position.set(side * 0.85, 1.55, 0.1);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 1.15, 4, 7), furMat);
    arm.position.y = -0.58;
    arm.castShadow = true;
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.06, 5, 8), chainMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.y = -1.05;
    const chain = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.75, 0.08), chainMat);
    chain.position.set(0, -1.42, 0.05);
    piv.add(arm, cuff, chain);
    return piv;
  };
  const armL = makeArm(-1);
  const armR = makeArm(1);
  torso.add(armL, armR);

  const makeLeg = (side) => {
    const piv = new THREE.Group();
    piv.position.set(side * 0.36, 1.65, 0);
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.20, 1.1, 4, 7), furMat);
    leg.position.y = -0.68;
    leg.castShadow = true;
    const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.32, 6), hornMat);
    hoof.position.y = -1.48;
    piv.add(leg, hoof);
    return piv;
  };
  const legL = makeLeg(-1);
  const legR = makeLeg(1);
  rig.add(legL, legR);

  const frosty = buildFrostyRig();
  frosty.rig.visible = false;
  group.add(frosty.rig);

  const auraMat = new THREE.MeshBasicMaterial({
    color: 0xff2222,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
    depthWrite: false,
    fog: false,
  });
  const auraRing = new THREE.Mesh(new THREE.RingGeometry(1.5, 2.1, 24), auraMat);
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.08;
  group.add(auraRing);

  const glowLight = new THREE.PointLight(0xff2a1a, 18, 26, 1.8);
  glowLight.position.set(0, 3.2, 0.8);
  group.add(glowLight);

  scene.add(group);

  let curX = 0;
  let curZ = 0;
  let initialized = false;
  let stride = 0;

  return {
    getPosition() {
      return group.visible ? group.position : null;
    },
    update(kState, phase, dt, allowLight) {
      if (phase !== "playing" || !kState) {
        group.visible = false;
        initialized = false;
        return;
      }
      const [kx, ky, enraged, paused, npcKind = 1] = kState;
      const isFrosty = npcKind === 2;
      rig.visible = !isFrosty;
      frosty.rig.visible = isFrosty;

      const tx = kx * SCALE;
      const tz = ky * SCALE;
      if (!initialized) {
        curX = tx;
        curZ = tz;
        initialized = true;
      } else {
        const vx = tx - curX;
        const vz = tz - curZ;
        if (Math.hypot(vx, vz) > 0.01) {
          let d = Math.atan2(vx, vz) - group.rotation.y;
          d = Math.atan2(Math.sin(d), Math.cos(d));
          group.rotation.y += d * Math.min(1, dt * 10);
        }
        const k = Math.min(1, dt * 12);
        curX += (tx - curX) * k;
        curZ += (tz - curZ) * k;
      }

      group.visible = true;
      group.position.set(curX, 0, curZ);
      glowLight.visible = Boolean(allowLight);
      glowLight.color.setHex(isFrosty ? 0x52d8ff : 0xff2a1a);
      glowLight.intensity = enraged ? 26 : 14;
      auraMat.color.setHex(isFrosty ? 0x52d8ff : 0xff2222);
      auraRing.scale.setScalar(enraged ? 1.25 + Math.sin(performance.now() * 0.01) * 0.15 : 1.0);

      if (isFrosty) {
        stride += dt * (enraged ? 11 : 7.5);
        frosty.rig.position.y = Math.abs(Math.sin(stride)) * 0.85;
        frosty.rig.rotation.z = Math.cos(stride) * 0.12;
        frosty.armL.rotation.x = Math.sin(stride) * 0.6;
        frosty.armR.rotation.x = -Math.sin(stride) * 0.6;
      } else if (paused) {
        const roar = Math.sin(performance.now() * 0.02);
        rig.position.y = Math.abs(roar) * 0.2;
        torso.rotation.x = -0.15;
        armL.rotation.x = -2.0 + roar * 0.35;
        armR.rotation.x = -2.0 - roar * 0.35;
        legL.rotation.x = 0;
        legR.rotation.x = 0;
      } else {
        stride += dt * (enraged ? 11.5 : 7.5);
        const s = Math.sin(stride);
        rig.position.y = Math.abs(s) * 0.22;
        torso.rotation.x = enraged ? 0.36 : 0.22;
        legL.rotation.x = s * 0.72;
        legR.rotation.x = -s * 0.72;
        armL.rotation.x = -0.95 - s * 0.45;
        armR.rotation.x = -0.95 + s * 0.45;
      }
    },
  };
}
