import * as THREE from "three";
import { SCALE } from "./config.js";

function makeReindeer(isLead) {
  const g = new THREE.Group();
  const furMat = new THREE.MeshLambertMaterial({ color: 0x9b6846, emissive: 0x2b170a, fog: false });
  const bellyMat = new THREE.MeshLambertMaterial({ color: 0xc4956c, emissive: 0x2a1a0e, fog: false });
  const antlerMat = new THREE.MeshLambertMaterial({ color: 0xe8d7b7, emissive: 0x453a24, fog: false });
  const hoofMat = new THREE.MeshLambertMaterial({ color: 0x261d17, fog: false });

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
    ? new THREE.MeshBasicMaterial({ color: 0xff3b30, fog: false })
    : hoofMat;
  const nose = new THREE.Mesh(new THREE.SphereGeometry(isLead ? 0.22 : 0.13, 8, 6), noseMat);
  nose.position.set(0, 2.36, 1.72);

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

export function createSantaSleigh(scene, snowTexture, onDropCallback) {
  const root = new THREE.Group();
  root.visible = false;

  const redMat = new THREE.MeshLambertMaterial({ color: 0xd92638, emissive: 0x6b0b15, fog: false });
  const goldMat = new THREE.MeshBasicMaterial({ color: 0xffd557, fog: false });
  const woodMat = new THREE.MeshLambertMaterial({ color: 0x72492e, emissive: 0x24150a, fog: false });
  const whiteMat = new THREE.MeshBasicMaterial({ color: 0xf7fbff, fog: false });
  const skinMat = new THREE.MeshLambertMaterial({ color: 0xf7caa5, emissive: 0x452d1d, fog: false });
  const sackMat = new THREE.MeshLambertMaterial({ color: 0xa66f3d, emissive: 0x2e1c0b, fog: false });

  // Sleigh cart & glowing golden runners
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

  const runnerL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 5.6), goldMat);
  runnerL.position.set(-1.25, 0.15, 0.2);
  const runnerR = runnerL.clone();
  runnerR.position.x = 1.25;

  const sack = new THREE.Mesh(new THREE.DodecahedronGeometry(1.05, 1), sackMat);
  sack.position.set(0, 1.85, -1.1);

  // Santa Claus with waving arm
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
  const hatPom = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 6), whiteMat);
  hatPom.position.set(0, 3.88, 0.18);

  const waveArm = new THREE.Group();
  waveArm.position.set(0.75, 2.25, 0.45);
  const armMesh = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.95, 0.30), redMat);
  armMesh.position.y = 0.45;
  waveArm.add(armMesh);

  sleigh.add(
    base, sideL, sideR, back, front, runnerL, runnerR, sack,
    santaTorso, santaHead, beard, hat, hatPom, waveArm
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

  const reinMat = new THREE.MeshBasicMaterial({ color: 0xffd578, fog: false });
  const reinL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 7.6), reinMat);
  reinL.position.set(-0.95, 1.65, 5.5);
  const reinR = reinL.clone();
  reinR.position.x = 0.95;
  root.add(reinL, reinR);

  // Warm lantern glow around sleigh so it stands out starkly in the night sky
  const sleighHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: snowTexture,
      color: 0xffd566,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    })
  );
  sleighHalo.position.set(0, 2.0, 2.5);
  sleighHalo.scale.set(16, 10, 1);
  root.add(sleighHalo);

  // Downward golden spotlight beam from Santa's sleigh so you always spot it passing overhead
  const sleighBeam = new THREE.Mesh(
    new THREE.ConeGeometry(7.5, 22, 14, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xffe47a,
      transparent: true,
      opacity: 0.18,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    })
  );
  sleighBeam.position.set(0, -10.5, 2.0);
  root.add(sleighBeam);

  root.scale.setScalar(2.45);
  scene.add(root);

  // Dramatic falling gift box + glowing comet flare when dropped
  const fallingGift = new THREE.Group();
  const fgBox = new THREE.Mesh(
    new THREE.BoxGeometry(2.4, 2.4, 2.4),
    new THREE.MeshBasicMaterial({ color: 0xffd54f, fog: false })
  );
  const fgRib = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 2.6, 0.45),
    new THREE.MeshBasicMaterial({ color: 0xe62e3d, fog: false })
  );
  const dropFlare = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: snowTexture,
      color: 0xffe47a,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    })
  );
  dropFlare.scale.set(14, 14, 1);
  const dropBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.3, 2.4, 34, 12, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xffe066,
      transparent: true,
      opacity: 0.48,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    })
  );
  dropBeam.position.y = 16;
  fallingGift.add(fgBox, fgRib, dropFlare, dropBeam);
  fallingGift.visible = false;
  scene.add(fallingGift);

  // Landing shockwave flash in the distance
  const impactRingMat = new THREE.MeshBasicMaterial({
    color: 0xffdd66,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const impactRing = new THREE.Mesh(new THREE.RingGeometry(0.6, 1.0, 32), impactRingMat);
  impactRing.rotation.x = -Math.PI / 2;
  impactRing.position.y = 0.2;
  impactRing.visible = false;
  scene.add(impactRing);

  // Bright golden-red sparkle trail behind the sleigh
  const TRAIL_N = 140;
  const trailPos = new Float32Array(TRAIL_N * 3);
  const trailLife = new Float32Array(TRAIL_N);
  for (let i = 0; i < TRAIL_N; i++) trailPos[i * 3 + 1] = -99;
  const trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute("position", new THREE.BufferAttribute(trailPos, 3));
  const trailPoints = new THREE.Points(
    trailGeo,
    new THREE.PointsMaterial({
      map: snowTexture,
      color: 0xffe382,
      size: 2.3,
      transparent: true,
      opacity: 0.92,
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
  let firedDrop = false;

  function evalPos(sl, t) {
    const [sx, sy, ox, oy, ex, ey, , dropT, dur] = sl;
    if (t <= dropT) {
      const u = Math.max(0, Math.min(1, t / dropT));
      const x = (sx + (ox - sx) * u) * SCALE;
      const z = (sy + (oy - sy) * u) * SCALE;
      // Low dramatic pass overhead (y=19..34) so players see Santa clearly above West Gate
      const y = 18 + Math.sin(u * Math.PI * 0.65) * 14 + u * 6;
      return { x, y, z };
    }
    const u = Math.max(0, Math.min(1, (t - dropT) / Math.max(0.1, dur - dropT)));
    const x = (ox + (ex - ox) * u) * SCALE;
    const z = (oy + (ey - oy) * u) * SCALE;
    const endYBefore = 18 + Math.sin(Math.PI * 0.65) * 14 + 6;
    const y = endYBefore + u * 30;
    return { x, y, z };
  }

  return {
    getPosition() {
      return root.visible ? root.position : null;
    },
    update(phase, round, sl, dt) {
      if (phase !== "intro" || !sl) {
        root.visible = false;
        fallingGift.visible = false;
        impactRing.visible = false;
        trailPoints.visible = false;
        lastRoundKey = "";
        firedDrop = false;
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
        if (serverElapsed < dropT) firedDrop = false;
      }

      const t = Math.min(dur, syncServerT + (performance.now() - syncLocalMs) / 1000);
      const pos = evalPos(sl, t);
      const ahead = evalPos(sl, Math.min(dur, t + 0.15));

      root.visible = true;
      root.position.set(pos.x, pos.y, pos.z);
      root.lookAt(ahead.x, ahead.y, ahead.z);
      waveArm.rotation.z = -0.35 + Math.sin(t * 7) * 0.45;

      const gallop = t * 12;
      reindeer.forEach((rd, idx) => {
        const phaseOff = idx * 0.7;
        rd.legs[0].rotation.x = Math.sin(gallop + phaseOff) * 0.65;
        rd.legs[1].rotation.x = Math.sin(gallop + phaseOff + 0.5) * 0.65;
        rd.legs[2].rotation.x = -Math.sin(gallop + phaseOff) * 0.65;
        rd.legs[3].rotation.x = -Math.sin(gallop + phaseOff + 0.5) * 0.65;
      });

      // Emit sleigh sparkle trail
      emitAcc += dt * 55;
      while (emitAcc >= 1) {
        emitAcc -= 1;
        const i3 = trailIdx * 3;
        trailPos[i3] = pos.x + (Math.random() - 0.5) * 3.5;
        trailPos[i3 + 1] = pos.y + (Math.random() - 0.5) * 2.0;
        trailPos[i3 + 2] = pos.z + (Math.random() - 0.5) * 3.5;
        trailLife[trailIdx] = 2.4;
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

      // Dramatic falling gift comet + landing flash
      if (t >= dropT) {
        if (!firedDrop) {
          firedDrop = true;
          if (onDropCallback) onDropCallback();
        }
        const fallElapsed = t - dropT;
        const dropOrigin = evalPos(sl, dropT);
        if (fallElapsed <= 2.4) {
          const u = fallElapsed / 2.4;
          const easeY = dropOrigin.y * (1 - u * u) + 1.5;
          fallingGift.visible = true;
          fallingGift.position.set(dropOrigin.x, easeY, dropOrigin.z);
          fgBox.rotation.y = t * 4;
          fgRib.rotation.y = t * 4;
          dropFlare.scale.setScalar(10 + Math.sin(t * 14) * 2);
          impactRing.visible = false;
        } else {
          fallingGift.visible = false;
          const ringAge = fallElapsed - 2.4;
          if (ringAge <= 1.6) {
            const ru = ringAge / 1.6;
            impactRing.visible = true;
            impactRing.position.set(dropOrigin.x, 0.25, dropOrigin.z);
            impactRing.scale.setScalar(3 + ru * 42);
            impactRingMat.opacity = (1 - ru) * 0.9;
          } else {
            impactRing.visible = false;
          }
        }
      } else {
        fallingGift.visible = false;
        impactRing.visible = false;
      }
    },
  };
}
