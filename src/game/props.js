import * as THREE from 'three';
import { SeededRandom } from '../core/prng.js';
import { sunlight } from './sunlight.js';

function texture(draw) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 384;
  draw(canvas.getContext('2d'));
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

export function formMap() {
  return texture((c) => {
    c.fillStyle = '#f6f2e6';
    c.fillRect(0, 0, 512, 384);
    c.fillStyle = '#394a49';
    c.font = 'bold 21px monospace';
    c.fillText('BORANG SERAHAN   /   KENINGAU', 30, 46);
    c.fillRect(30, 62, 450, 4);
    for (let i = 0; i < 11; i++) {
      c.fillStyle = '#928f85';
      c.fillRect(30, 89 + 23 * i, 450, 2);
      c.fillStyle = '#565048';
      c.fillRect(30, 95 + 23 * i, 68 + 41 * Math.sin(i), 6);
    }
    c.strokeStyle = '#9e321d';
    c.lineWidth = 6;
    c.translate(360, 244);
    c.rotate(-0.28);
    c.strokeRect(-89, -29, 178, 58);
    c.fillStyle = '#a33322';
    c.font = 'bold 34px monospace';
    c.fillText('TERIMA', -60, 12);
  });
}

export function decorate(world) {
  const scene = world.scene,
    rng = new SeededRandom(7264);
  const dummy = new THREE.Object3D();
  function batch(geo, mat, items, shadow = true) {
    const mesh = new THREE.InstancedMesh(geo, mat, items.length);
    items.forEach(([x, y, z, w, h, d, rx = 0, ry = 0, rz = 0, color = 0xffffff], i) => {
      dummy.position.set(x, y, z);
      dummy.scale.set(w, h, d);
      dummy.rotation.set(rx, ry, rz);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, new THREE.Color(color));
    });
    mesh.castShadow = mesh.receiveShadow = shadow;
    scene.add(mesh);
  }
  const crt = texture((c) => {
    c.fillStyle = '#042022';
    c.fillRect(0, 0, 512, 384);
    c.fillStyle = '#70fff2';
    c.font = 'bold 24px monospace';
    c.fillText('> SISTEM SERAHAN', 24, 58);
    c.fillRect(25, 74, 450, 4);
    c.font = '19px monospace';
    for (let i = 0; i < 9; i++)
      c.fillText('KNG-0' + (31104 + i) + '    16:59     ' + (i % 3 ? 'OK' : 'TUNGGU'), 26, 116 + 25 * i);
    c.fillStyle = '#0006';
    for (let y = 0; y < 384; y += 4) c.fillRect(0, y, 512, 2);
  });
  batch(
    new THREE.PlaneGeometry(),
    new THREE.MeshBasicMaterial({ map: crt, color: new THREE.Color(1.4, 3.1, 2.8) }),
    world.monitors.map((pos) => [...pos, 0.61, 0.39, 1]),
    false,
  );
  const sheets = [],
    pots = [],
    leaves = [],
    stems = [],
    bulbs = [],
    lights = [];
  for (const ob of world.obstacles) {
    if (ob.tag !== 'desk') continue;
    const { x, z } = ob;
    const lampX = x + 1.73;
    pots.push([lampX, 0.9, z - 0.4, 0.18, 0.05, 0.18, 0, 0, 0, 0x473735]);
    stems.push([lampX, 1.21, z - 0.4, 0.018, 0.63, 0.018]);
    stems.push([lampX - 0.15, 1.59, z - 0.4, 0.021, 0.41, 0.021, 0, 0, 1.08]);
    pots.push([lampX - 0.35, 1.61, z - 0.4, 0.205, 0.2, 0.205, 0, 0, -0.57, 0x21443c]);
    bulbs.push([lampX - 0.418, 1.531, z - 0.4, 0.113, 0.059, 0.113, 0, 0, -0.57]);
    lights.push([lampX - 0.68, 0.871, z - 0.38, 1.63, 0.95, 1, -Math.PI / 2]);
    for (let i = 0; i < 4; i++)
      sheets.push([
        x + rng.range(-1, 1),
        0.869 + i * 0.004,
        z + rng.range(-0.34, 0.29),
        0.53,
        0.39,
        1,
        -Math.PI / 2,
        0,
        rng.range(-0.5, 0.5),
      ]);
    if (x % 3 !== 0) {
      const px = x - 1.83,
        pz = z - 0.47;
      pots.push([px, 0.99, pz, 0.149, 0.25, 0.149, Math.PI, 0, 0, 0xa95231]);
      for (let j = 0; j < 23; j++) {
        const a = rng.range(0, 6.283),
          r = rng.range(0.04, 0.19);
        leaves.push([
          px + Math.sin(a) * r,
          1.21 + rng.range(0, 0.19),
          pz + Math.cos(a) * r,
          0.045,
          rng.range(0.16, 0.28),
          0.014,
          0,
          a,
          r * 5,
          rng.pick([0x49783d, 0x72913e, 0x254d36]),
        ]);
      }
    }
  }
  for (const f of world.furnitureSpecs)
    if (f.color === 0xd8d0bd && f.sy < 0.025)
      sheets.push([f.x, f.y + f.sy * 0.5 + 0.002, f.z, f.sx, f.sz, 1, -Math.PI / 2, 0, f.ry]);
  const metal = new THREE.MeshStandardMaterial({ roughness: 0.39, metalness: 0.26 });
  metal.onBeforeCompile = sunlight;
  batch(new THREE.CylinderGeometry(0.52, 1, 1, 16), metal, pots);
  batch(new THREE.CylinderGeometry(1, 1, 1, 8), new THREE.MeshStandardMaterial({ color: 0xaa9060 }), stems);
  batch(new THREE.SphereGeometry(1, 6, 4), new THREE.MeshStandardMaterial({ roughness: 0.68 }), leaves);
  batch(
    new THREE.SphereGeometry(1, 12, 6),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 3.1, 0.93) }),
    bulbs,
    false,
  );
  const paper = new THREE.MeshStandardMaterial({ map: formMap(), roughness: 0.86 });
  paper.onBeforeCompile = sunlight;
  batch(new THREE.PlaneGeometry(), paper, sheets, false);
  const pool = texture((c) => {
    const g = c.createRadialGradient(256, 192, 0, 256, 192, 191);
    g.addColorStop(0, '#ffb952cb');
    g.addColorStop(1, '#ff9f3100');
    c.fillStyle = g;
    c.fillRect(0, 0, 512, 384);
  });
  batch(
    new THREE.PlaneGeometry(),
    new THREE.MeshBasicMaterial({
      map: pool,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.58,
    }),
    lights,
    false,
  );
}
