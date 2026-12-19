import { sunlight } from './sunlight.js';
import * as THREE from 'three';
import { SeededRandom } from '../core/prng.js';
import { WORLD } from './config.js';

// Bake tile wear, window light and ambient occlusion once in floor coordinates.
export function floorSurface(obstacles) {
  const rng = new SeededRandom(4177);
  const scale = 48;
  const canvas = document.createElement('canvas');
  canvas.width = WORLD.width * scale;
  canvas.height = WORLD.depth * scale;
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  ctx.translate(WORLD.halfW, WORLD.halfD);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-27, -17, 54, 34);
  const patch = (x, z, w, h, c) => {
    ctx.save();
    ctx.translate(x, z);
    ctx.scale(w, h);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, c);
    g.addColorStop(1, 'transparent');
    ctx.fillStyle = g;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  };
  for (let i = 0; i < 480; i++)
    patch(rng.range(-27, 27), rng.range(-17, 17), rng.range(0.1, 3), rng.range(0.1, 2), '#171f1f26');
  for (const { x, z, w, d } of obstacles) {
    patch(x, z, w * 0.86, d * 0.6 + 1.3, '#071111df');
    ctx.fillStyle = '#091210aa';
    ctx.fillRect(x - w / 2, z - d / 2, w, d);
  }
  for (let i = 0; i < 650; i++) {
    ctx.fillStyle = '#10171733';
    ctx.save();
    ctx.translate(rng.range(-27, 27), rng.range(-17, 17));
    ctx.rotate(rng.range(0, Math.PI));
    ctx.fillRect(0, 0, rng.range(0.06, 0.7), 0.018);
    ctx.restore();
  }
  const aoMap = new THREE.CanvasTexture(canvas);
  const map = new THREE.TextureLoader().load('/terrazzo.webp');
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(WORLD.width / 3, WORLD.depth / 3);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const mat = new THREE.MeshStandardMaterial({
    map,
    aoMap,
    color: 0xabbcbe,
    roughness: 0.57,
    bumpMap: map,
    bumpScale: 0.006,
  });
  mat.onBeforeCompile = sunlight;
  return mat;
}
