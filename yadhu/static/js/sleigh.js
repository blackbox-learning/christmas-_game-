import * as THREE from "three";
import { SCALE } from "./config.js";

function makeReindeer(isLead) {
  const g = new THREE.Group();
  const furMat = new THREE.MeshLambertMaterial({ color: 0x7c5338 });
  const bellyMat = new THREE.MeshLambertMaterial({ color: 0xa67c5b });
  const antlerMat = new THREE.MeshLambertMaterial({ color: 0xd7c4a3 });
  const hoofMat = new THREE.MeshLambertMaterial({ color: 0x261d17 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.9, 2.0), furMat);
  body.position.y = 1.25;
  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.72, 0.8), bellyMat);
  chest.position.set(0, 1.15, 0.5);

  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.95, 0.55), furMat);
  neck.position.set(0, 1.9, 0.85);
  neck.rotation.x = 0.35;

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.52, 0.88), furMat);
  head.position.set(0, 2.38, 1.22);

  const noseMat = isLead
    ? new THREE.MeshLambertMaterial({ color: 0xff2b2b, emissive: 0xff2211, emissiveIntensity: 1.5 })
    : hoofMat;
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.13, 6, 6), noseMat);
  nose.position.set(0, 2.36, 1.70);

  const antlerL = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.85, 0.12), antlerMat);
  antlerL.position.set(-0.22, 2.95, 1.08);
  antlerL.rotation.z = 0.28;
  const antlerR = antlerL.clone();
  antlerR.position.x = 0.22;
  antlerR.rotation.z = -0.28;

  const legGeo = new THREE.BoxGeometry(0.22, 0.95, 0.22);
  const legs = [];
  const legOffsets = [
    [-0.30, 0.88, 0.68],
    [0.30, 0.88, 0.68],
    [-0.30, 0.88, -0.68],
    [0.30, 0.88, -0.68],
  ];
  for (const [lx, ly, lz] of legOffsets) {
    const pivot = new THREE.Group();
    pivot.position.set(lx, ly, lz);
    const leg = new THREE.Mesh(legGeo, furMat);
    leg.position.y = -0.45;
    pivot.add(leg);
    g.add(pivot);
    legs.push(pivot);
  }

  g.add(body, chest, neck, head, nose, antlerL, antlerR);
  return { group: g, legs };
}

export function createSantaSleigh(scene, snowTexture) {
  const root = new THREE.Group();
  root.visible = false;

  const redMat = new THREE.MeshLambertMaterial({ color: 0xb81d2a, emissive: 0x330509 });
  const goldMat = new THREE.MeshLambertMaterial({ color: 0xf4c44e, emissive: 0x553b08 });
  const woodMat = new THREE.MeshLambertMaterial({ color: 0x523421 });
  const whiteMat = new THREE.MeshLambertMaterial({ color: 0xf2f6fa });
  const skinMat = new THREE.MeshLambertMaterial({ color: 0xf2c29d });
  const sackMat = new THREE.MeshLambertMaterial({ color: 0x8a5b32 });

  // Sleigh cart & curved runners
  const sleigh = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.55, 4.4), woodMat);
  base.position.y = 0.7;
  const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.35, 4.4), redMat);
  sideL.position.set(-1.35, 1.4, 0);
  const sideR = sideL.clone();
  sideR.position.x = 1.35;
  const back = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.8, 0.32), redMat);
  back.position.set(0, 1.65, -2.1);
  const front = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.15, 0.35), redMat);
  front.position.set(0, 1.28, 2.05);
  front.rotation.x = 0.25;

  const runnerL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 5.4), goldMat);
  runnerL.position.set(-1.25, 0.15, 0.2);
  const runnerR = runnerL.clone();
  runnerR.position.x = 1.25;

  // Gift sack in the back
  const sack = new THREE.Mesh(new THREE.DodecahedronGeometry(1.05, 1), sackMat);
  sack.position.set(0, 1.85, -1.1);

  // Santa Claus
  const santaTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.85, 1.4, 8), redMat);
  santaTorso.position.set(0, 1.85, 0.45);
  const santaHead = new THREE.Mesh(new THREE.SphereGeometry(0.46, 8, 8), skinMat);
  santaHead.position.set(0, 2.85, 0.45);
  const beard = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.75, 7), whiteMat);
  beard.rotation.x = Math.PI;
  beard.position.set(0, 2.45, 0.72);
  const hat = new THREE.Mesh(new THREE.ConeGeometry(0.48, 0.95, 8), redMat);
  hat.position.set(0, 3.45, 0.35);
  hat.rotation.x = -0.25;
  const hatPom = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 6), whiteMat);
  hatPom.position.set(0, 3.88, 0.18);

  sleigh.add(
    base, sideL, sideR, back, front, runnerL, runnerR, sack,
    santaTorso, santaHead, beard, hat, hatPom
  );
  root.add(sleigh);

  // 4 reindeer in 2 pairs
  const reindeer = [];
  const offsets = [
    [-1.1, 0, 5.8, false],
    [1.1, 0, 5.8, false],
    [-1.1, 0, 9.2, false],
    [1.1, 0, 9.2, true],
  ];
  for (const [rx, ry, rz, lead] of offsets) {
    const rd = makeReindeer(lead);
    rd.group.position.set(rx, ry, rz);
    root.add(rd.group);
    reindeer.push(rd);
  }

  // Reins connecting sleigh to reindeer
  const reinMat = new THREE.MeshBasicMaterial({ color: 0xd8b46a });
  const reinL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 7.6), reinMat);
  reinL.position.set(-0.95, 1.65, 5.5);
  const reinR = reinL.clone();
  reinR.position.x = 0.95;
  root.add(reinL, reinR);

  // Scale sleigh up slightly so it's readable high in the sky
  root.scale.setScalar(1.35);
  scene.add(root);

  // Falling gift light dropped from sleigh into the distance
  const dropLight = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: snowTexture,
      color: 0xffe27a,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    })
  );
  dropLight.scale.set(4.5, 4.5, 1);
  dropLight.visible = false;
  scene.add(dropLight);

  // Sparkle trail behind the sleigh
  const TRAIL_N = 80;
  const trailPos = new Float32Array(TRAIL_N * 3);
  const trailLife = new Float32Array(TRAIL_N);
  for (let i = 0; i < TRAIL_N; i++) trailPos[i * 3 + 1] = -99;
  const trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute("position", new THREE.BufferAttribute(trailPos, 3));
  const trailPoints = new THREE.Points(
    trailGeo,
    new THREE.PointsMaterial({
      map: snowTexture,
      color: 0xffdf78,
      size: 1.4,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    })
  );
  trailPoints.frustumCulled = false;
  scene.add(trailPoints);

  let trailIdx = 0;
  let emitAcc = 0;
  let syncServerT = 0;
  let syncLocalMs = 0;
  let lastRoundKey = "";

  function evalPos(sl, t) {
    const [sx, sy, ox, oy, ex, ey, , dropT, dur] = sl;
    if (t <= dropT) {
      const u = Math.max(0, Math.min(1, t / dropT));
      const x = (sx + (ox - sx) * u) * SCALE;
      const z = (sy + (oy - sy) * u) * SCALE;
      const y = 26 + Math.sin(u * Math.PI * 0.5) * 18 + u * 8;
      return { x, y, z };
    }
    const u = Math.max(0, Math.min(1, (t - dropT) / Math.max(0.1, dur - dropT)));
    const x = (ox + (ex - ox) * u) * SCALE;
    const z = (oy + (ey - oy) * u) * SCALE;
    const y = 52 + u * 28;
    return { x, y, z };
  }

  return {
    update(phase, round, sl, dt) {
      if (phase !== "intro" || !sl) {
        root.visible = false;
        dropLight.visible = false;
        trailPoints.visible = false;
        lastRoundKey = "";
        return;
      }

      const key = `${round}`;
      const serverElapsed = sl[6];
      const dropT = sl[7];
      const dur = sl[8];

      if (key !== lastRoundKey || Math.abs(serverElapsed - (syncServerT + (performance.now() - syncLocalMs) / 1000)) > 0.45) {
        syncServerT = serverElapsed;
        syncLocalMs = performance.now();
        lastRoundKey = key;
      }

      const t = Math.min(dur, syncServerT + (performance.now() - syncLocalMs) / 1000);
      const pos = evalPos(sl, t);
      const ahead = evalPos(sl, Math.min(dur, t + 0.15));

      root.visible = true;
      root.position.set(pos.x, pos.y, pos.z);
      root.lookAt(ahead.x, ahead.y, ahead.z);

      // Gallop reindeer legs
      const gallop = t * 11;
      reindeer.forEach((rd, idx) => {
        const phaseOff = idx * 0.7;
        rd.legs[0].rotation.x = Math.sin(gallop + phaseOff) * 0.65;
        rd.legs[1].rotation.x = Math.sin(gallop + phaseOff + 0.5) * 0.65;
        rd.legs[2].rotation.x = -Math.sin(gallop + phaseOff) * 0.65;
        rd.legs[3].rotation.x = -Math.sin(gallop + phaseOff + 0.5) * 0.65;
      });

      // Emit sleigh sparkle trail
      emitAcc += dt * 45;
      while (emitAcc >= 1) {
        emitAcc -= 1;
        const i3 = trailIdx * 3;
        trailPos[i3] = pos.x + (Math.random() - 0.5) * 2.5;
        trailPos[i3 + 1] = pos.y + (Math.random() - 0.5) * 1.4;
        trailPos[i3 + 2] = pos.z + (Math.random() - 0.5) * 2.5;
        trailLife[trailIdx] = 1.4;
        trailIdx = (trailIdx + 1) % TRAIL_N;
      }
      for (let i = 0; i < TRAIL_N; i++) {
        if (trailLife[i] > 0) {
          trailLife[i] -= dt;
          if (trailLife[i] <= 0) trailPos[i * 3 + 1] = -99;
        }
      }
      trailPoints.visible = true;
      trailGeo.attributes.position.needsUpdate = true;

      // Falling gift light after dropT
      if (t >= dropT && t <= dropT + 2.1) {
        const dtDrop = (t - dropT) / 2.1;
        const dropOrigin = evalPos(sl, dropT);
        dropLight.visible = true;
        dropLight.position.set(
          dropOrigin.x,
          dropOrigin.y * (1 - dtDrop * 0.85),
          dropOrigin.z
        );
        const fade = Math.max(0, 1 - dtDrop);
        dropLight.material.opacity = fade;
        dropLight.scale.setScalar(3.5 + fade * 2.5);
      } else {
        dropLight.visible = false;
      }
    },
  };
}
