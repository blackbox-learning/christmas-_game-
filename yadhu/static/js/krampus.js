import * as THREE from "three";
import { SCALE } from "./config.js";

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

  // Hunched towering torso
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

  // Spiky basket on back
  const sack = new THREE.Mesh(new THREE.DodecahedronGeometry(0.68, 0), new THREE.MeshLambertMaterial({ color: 0x2b1b12 }));
  sack.position.set(0, 1.15, -0.78);
  torso.add(body, cloak, sack);

  // Head + curved horns + glowing red eyes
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

  // Curved multi-segment horns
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

  // Clawed arms & chains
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

  // Hoof legs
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

  // Menacing crimson ground ring & light
  const auraRing = new THREE.Mesh(
    new THREE.RingGeometry(1.5, 2.1, 24),
    new THREE.MeshBasicMaterial({
      color: 0xff2222,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
      depthWrite: false,
      fog: false,
    })
  );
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
      const [kx, ky, enraged, paused] = kState;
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
      glowLight.intensity = enraged ? 28 : 14;
      auraRing.scale.setScalar(enraged ? 1.25 + Math.sin(performance.now() * 0.01) * 0.15 : 1.0);

      if (paused) {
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
