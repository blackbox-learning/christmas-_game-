import * as THREE from "three";
import { SCALE } from "./config.js";

export const meshes = new Map();

function makeLabel(text) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 64;
  const x = c.getContext("2d");
  x.font = "bold 36px sans-serif";
  x.textAlign = "center";
  x.lineWidth = 6;
  x.strokeStyle = "#000";
  x.fillStyle = "#fff";
  x.strokeText(text, 128, 44);
  x.fillText(text, 128, 44);
  const spr = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false })
  );
  spr.scale.set(4, 1, 1);
  spr.position.y = 3.6;
  return spr;
}

function makePlayer(name, color, scene) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.8, 1.2, 4, 12),
    new THREE.MeshLambertMaterial({ color })
  );
  body.position.y = 1.4;
  body.castShadow = true;
  const nose = new THREE.Mesh(
    new THREE.BoxGeometry(0.4, 0.4, 0.6),
    new THREE.MeshLambertMaterial({ color: 0xffffff })
  );
  nose.position.set(0, 1.8, 0.9);
  g.add(body, nose, makeLabel(name));
  scene.add(g);
  return { group: g };
}

export function updatePlayers(sampledPlayers, scene, dt) {
  const seen = new Set();
  for (const p of sampledPlayers) {
    seen.add(p.id);
    let m = meshes.get(p.id);
    if (!m) {
      m = makePlayer(p.name, p.color, scene);
      meshes.set(p.id, m);
    }
    const x = p.x * SCALE;
    const z = p.z * SCALE;
    if (m.lx !== undefined) {
      const vx = x - m.lx;
      const vz = z - m.lz;
      if (Math.hypot(vx, vz) > 0.001) {
        let d = Math.atan2(vx, vz) - m.group.rotation.y;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        m.group.rotation.y += d * Math.min(1, dt * 12);
      }
    }
    m.lx = x;
    m.lz = z;
    m.group.position.set(x, 0, z);
  }
  for (const [id, m] of meshes) {
    if (!seen.has(id)) {
      scene.remove(m.group);
      meshes.delete(id);
    }
  }
}
