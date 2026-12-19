import { decorate } from './props.js';
import { sunlight, officeAir } from './sunlight.js';
import * as THREE from 'three';
import { COLORS, WORLD } from './config.js';
import { SeededRandom } from '../core/prng.js';

import { floorSurface } from './floor.js';

function setBoxTransform(mesh, index, spec) {
  const dummy = setBoxTransform.dummy || (setBoxTransform.dummy = new THREE.Object3D());
  dummy.position.set(spec.x, spec.y, spec.z);
  dummy.rotation.set(0, spec.ry || 0, 0);
  dummy.scale.set(spec.sx, spec.sy, spec.sz);
  dummy.updateMatrix();
  mesh.setMatrixAt(index, dummy.matrix);
  mesh.setColorAt(index, new THREE.Color(spec.color));
}

export class OfficeWorld {
  constructor(scene, atlas) {
    this.scene = scene;
    this.atlas = atlas;
    this.obstacles = [];
    this.assets = [];
    this.checkpoints = [];
    this.furnitureSpecs = [];
    this._resolveOut = { x: 0, z: 0 };
    this._repulseOut = { x: 0, z: 0 };
    this.build();
  }

  addObstacle(x, z, w, d, tag = 'furniture') {
    this.obstacles.push({
      minX: x - w / 2,
      maxX: x + w / 2,
      minZ: z - d / 2,
      maxZ: z + d / 2,
      x,
      z,
      w,
      d,
      tag,
    });
  }

  addFurniture(x, y, z, sx, sy, sz, color, ry = 0) {
    this.furnitureSpecs.push({ x, y, z, sx, sy, sz, color, ry });
  }

  build() {
    this.scene.background = new THREE.Color(COLORS.ground);
    this.scene.fog = new THREE.Fog(0x253c3e, 6, 43);
    this.scene.add(new THREE.HemisphereLight(0xb8ecfa, 0x756962, 1.72));
    const key = new THREE.DirectionalLight(0xffc17a, 5.8);
    key.position.set(23, 14, -11.8);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, { left: -32, right: 32, top: 27, bottom: -27, near: 0.1, far: 85 });
    key.position.multiplyScalar(2);
    key.shadow.normalBias = 0.025;
    key.shadow.bias = -0.00015;
    this.scene.add(key);
    const windowLight = new THREE.DirectionalLight(0xffbf76, 1.4);
    windowLight.position.set(2, 1, -4);
    this.scene.add(windowLight);
    this.dust = officeAir(this.scene);
    this.monitors = [];
    this.buildWalls();
    this.buildFurnitureLayout();
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(WORLD.width, WORLD.depth),
      floorSurface(this.obstacles),
    );
    floor.receiveShadow = true;
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.02;
    this.scene.add(floor);

    this.buildLights();
    this.fixtures();
    this.buildSigns();
    decorate(this);
    this.flushFurniture();
  }

  buildWalls() {
    const wallColor = 0x526766;
    const trimColor = 0x242a2f;
    const h = 4.4;
    const t = 0.55;
    const specs = [
      [0, h / 2, -WORLD.halfD, WORLD.width, h, t],
      [0, 0.17, WORLD.halfD, WORLD.width, 0.34, t],
      [-WORLD.halfW, h / 2, 0, t, h, WORLD.depth],
      [WORLD.halfW, h / 2, 0, t, h, WORLD.depth],
    ];
    for (const [x, y, z, sx, sy, sz] of specs) this.addFurniture(x, y, z, sx, sy, sz, wallColor);
    for (const z of [-16.65]) this.addFurniture(0, 1.18, z, WORLD.width - 2, 0.08, 0.08, trimColor);
    for (const x of [-26.65, 26.65]) this.addFurniture(x, 1.18, 0, 0.08, 0.08, WORLD.depth - 2, trimColor);
  }

  buildFurnitureLayout() {
    const desk = 0x403831;
    const deskTop = 0x966c49;
    const cabinet = 0x556660;
    const partition = 0x305556;
    const paper = 0xd8d0bd;
    const amber = 0x9c701c;

    const layout = new SeededRandom(882);
    for (const z of [-8, 0, 8]) {
      for (const x of [-20, -12, -4, 4, 12, 20]) {
        if (z === 0 && Math.abs(x) < 5) continue;
        const box = (dx, y, dz, w, h, d, c, r = 0) => this.addFurniture(x + dx, y, z + dz, w, h, d, c, r);
        box(0, 0.82, 0, 4.05, 0.09, 1.48, deskTop);
        box(0, 0.55, -0.56, 3.9, 0.48, 0.08, desk);
        for (const side of [-1, 1]) {
          box(side * 1.55, 0.4, 0, 0.76, 0.78, 1.26, desk);
          for (let row = 0; row < 3; row++) {
            box(side * 1.55, 0.16 + row * 0.24, 0.64, 0.72, 0.218, 0.04, 0x785639);
            box(side * 1.55, 0.21 + row * 0.24, 0.68, 0.25, 0.033, 0.045, 0xc6b298);
          }
        }
        this.addObstacle(x, z, 4.05, 1.48, 'desk');
        // CRT monitor, keyboard, mouse and telephone.
        const mx = layout.range(-0.45, 0.3);
        box(mx, 0.91, -0.28, 0.56, 0.1, 0.49, 0x72736c);
        box(mx, 1.25, -0.32, 0.79, 0.6, 0.61, 0xbbb4a0);
        box(mx, 1.26, 0, 0.69, 0.47, 0.038, 0x171f20);
        box(mx, 1.27, 0.025, 0.63, 0.41, 0.024, 0x192929);
        if (layout.next() > 0.25) this.monitors.push([x + mx, 1.27, z + 0.038]);
        for (let k = 0; k < 8; k++) box(mx - 0.21 + k * 0.06, 1.553, -0.4, 0.019, 0.006, 0.2, 0x524f48);
        box(mx + 0.31, 1.02, 0.01, 0.026, 0.018, 0.02, 0x9fff6b);
        box(mx, 0.9, 0.36, 0.8, 0.065, 0.28, 0xb9b4a3);
        for (let i = 0; i < 3; i++) box(mx, 0.936, 0.27 + i * 0.08, 0.73, 0.01, 0.044, 0x686b64);
        box(mx + 0.56, 0.905, 0.35, 0.115, 0.072, 0.17, 0xd3cdbb);
        box(-1.48, 0.94, -0.31, 0.52, 0.14, 0.37, 0x222a2c);
        box(-1.48, 1.05, -0.4, 0.56, 0.1, 0.13, 0x101419);
        for (const side of [-1, 1]) {
          const n = Math.floor(layout.range(1, 7));
          for (let j = 0; j < n; j++) {
            const angle = layout.range(-0.27, 0.27);
            box(side * 1.37, 0.895 + j * 0.066, 0.27, 0.62, 0.058, 0.4, paper, angle);
            box(
              side * 1.37,
              0.926 + j * 0.066,
              0.27,
              0.65,
              0.008,
              0.42,
              [0x397879, 0xa34628, 0xbd8d46][j % 3],
              angle,
            );
          }
        }
        const cx = layout.range(-0.65, 0.65);
        box(cx, 0.26, 1.02, 0.1, 0.48, 0.1, 0x464443);
        box(cx, 0.07, 1.02, 0.72, 0.06, 0.08, desk);
        box(cx, 0.07, 1.02, 0.08, 0.06, 0.72, desk);
        box(cx, 0.5, 1.02, 0.7, 0.15, 0.64, 0x20383c);
        box(cx, 0.84, 1.32, 0.69, 0.74, 0.13, 0x294046);
      }
    }

    for (const x of [-16, 16]) {
      this.addFurniture(x, 0.92, -4.1, 8.5, 1.15, 0.18, partition);
      this.addObstacle(x, -4.1, 8.5, 0.2, 'partition');
      this.addFurniture(x, 0.92, 4.1, 8.5, 1.15, 0.18, partition);
      this.addObstacle(x, 4.1, 8.5, 0.2, 'partition');
    }

    this.addFurniture(0, 0.5, 14.25, 7.4, 1.0, 1.3, 0x4c3326);
    this.addFurniture(0, 1.04, 14.25, 7.7, 0.1, 1.45, 0x805337);
    this.addObstacle(0, 14.25, 7.7, 1.45, 'counter');

    // Files, binders, a blotter and a rubber stamp at reception.
    this.addFurniture(0, 1.104, 14.31, 2.5, 0.025, 0.92, 0x193939);
    for (let j = 0; j < 4; j++) {
      const yaw = layout.range(-0.24, 0.24);
      this.addFurniture(-0.22 + j * 0.13, 1.124 + j * 0.01, 14.32, 0.44, 0.008, 0.61, paper, yaw);
    }
    this.addFurniture(0.72, 1.16, 14.36, 0.32, 0.1, 0.21, 0x191516);
    this.addFurniture(0.72, 1.27, 14.36, 0.115, 0.17, 0.115, 0xa32615);
    for (const x of [-3, 2.9]) {
      const count = x < 0 ? 5 : 3;
      for (let j = 0; j < count; j++) {
        const angle = layout.range(-0.14, 0.14);
        this.addFurniture(x, 1.14 + j * 0.115, 14.2, 0.94, 0.1, 0.63, paper, angle);
        this.addFurniture(x, 1.195 + j * 0.115, 14.2, 0.98, 0.018, 0.66, j % 2 ? 0x2b525a : 0x9f4e27, angle);
      }
    }
    for (let j = 0; j < 6; j++) {
      this.addFurniture(
        -2.2 + j * 0.13,
        1.42,
        14.18,
        0.12,
        0.65,
        0.45,
        [0x6b281f, 0x263b39, 0x30353a][j % 3],
      );
      this.addFurniture(-2.2 + j * 0.13, 1.56, 14.41, 0.085, 0.16, 0.015, paper);
    }

    const assetXs = [-21.5, -7.2, 7.2, 21.5];
    for (let i = 0; i < assetXs.length; i += 1) {
      const x = assetXs[i];
      this.addFurniture(x, 0.88, -15.15, 4.2, 1.76, 1.05, cabinet);
      this.addFurniture(x, 1.82, -15.15, 4.05, 0.08, 0.95, 0x966c49);
      this.addObstacle(x, -15.15, 4.2, 1.05, 'asset');
      for (let col = -2; col <= 2; col++)
        for (let row = 0; row < 4; row++) {
          this.addFurniture(x + col * 0.83, 0.25 + row * 0.42, -14.59, 0.79, 0.395, 0.08, 0x79837a);
          this.addFurniture(x + col * 0.83, 0.3 + row * 0.42, -14.53, 0.25, 0.09, 0.05, 0x252c2e);
        }
      this.assets.push({
        x,
        z: -15.15,
        w: 4.2,
        d: 1.05,
        health: 100,
        maxHealth: 100,
        label: `Kabinet ${i + 1}`,
      });
    }

    const checkpointPositions = [
      [-23.2, 11.8],
      [23.2, 11.8],
      [-23.2, -11.8],
      [23.2, -11.8],
    ];
    for (let i = 0; i < checkpointPositions.length; i += 1) {
      const [x, z] = checkpointPositions[i];
      this.addFurniture(x, 0.55, z, 0.75, 1.1, 0.75, amber);
      this.addFurniture(x, 1.18, z, 0.92, 0.14, 0.92, 0xd8d0bd);
      this.checkpoints.push({ x, z, active: false, label: `Punch ${i + 1}` });
    }

    const rng = new SeededRandom(9182);
    for (let i = 0; i < 58; i += 1) {
      const x = rng.range(-24, 24);
      const z = rng.range(-14.5, 14.5);
      if (this.isFree(x, z, 0.3)) {
        this.addFurniture(
          x,
          0.015,
          z,
          rng.range(0.28, 0.52),
          0.018,
          rng.range(0.34, 0.62),
          paper,
          rng.range(0, Math.PI),
        );
      }
    }
  }

  buildLights() {
    // Keep the ceiling outside the camera's line of sight.
    this.light = new THREE.PointLight(0xc6fbff, 24, 9);
    this.light.position.set(0, 4, 0);
    this.scene.add(this.light);
    for (const x of [-21, -14, -7, 7, 14, 21]) {
      this.addFurniture(x, 1.9, -16.66, 5, 1.65, 0.1, 0xffd692);
      for (let i = 0; i < 9; i++) this.addFurniture(x, 1.14 + i * 0.19, -16.55, 5, 0.065, 0.16, 0x534f44);
    }
  }

  fixtures() {
    const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.68, 1.15, 0.58), fog: false });
    const fluorescent = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 2.4, 2.5) });
    const pane = new THREE.PlaneGeometry(5, 2.7);
    for (const x of [-21, -14, -7, 7, 14, 21]) {
      const window = new THREE.Mesh(pane, glow);
      window.position.set(x, 2.5, -16.58);
      this.scene.add(window);
      for (let i = 9; i < 15; i++) this.addFurniture(x, 1.14 + i * 0.19, -16.53, 5, 0.06, 0.16, 0x5b5041);
      for (const dx of [-2.5, 0, 2.5]) this.addFurniture(x + dx, 2.48, -16.45, 0.07, 2.8, 0.13, 0x31271e);
    }
    // Ceiling and fluorescent tubes are visible only from below.
    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(54, 34),
      new THREE.MeshStandardMaterial({ color: 0x4a5149 }),
    );
    ceiling.position.y = 4.35;
    ceiling.rotation.x = Math.PI / 2;
    this.scene.add(ceiling);
    const tube = new THREE.PlaneGeometry(2.8, 0.115);
    for (const x of [-18, -9, 0, 9, 18])
      for (const z of [-12, -4, 4, 12]) {
        for (const off of [-0.16, 0.16]) {
          const lamp = new THREE.Mesh(tube, fluorescent);
          lamp.rotation.x = Math.PI / 2;
          lamp.position.set(x, 4.05, z + off);
          this.scene.add(lamp);
        }
      }
  }

  buildSigns() {
    const entries = this.atlas.entries;
    const specs = [];
    const vertical = (key, x, y, z, ry, w, h) => specs.push({ key, x, y, z, rx: 0, ry, rz: 0, w, h });
    const floorSign = (key, x, z, rz, w, h) =>
      specs.push({ key, x, y: 0.025, z, rx: -Math.PI / 2, ry: 0, rz, w, h });

    vertical('inspection', 0, 1.85, -16.69, 0, 8.6, 2.55);
    vertical('submission', -26.69, 1.76, 8.6, Math.PI / 2, 5.2, 2.05);
    vertical('records', 26.69, 1.76, -8.6, -Math.PI / 2, 5.2, 2.05);
    vertical('audit-door', -26.69, 1.72, -8.8, Math.PI / 2, 4.6, 1.75);
    vertical('counter', 0, 0.52, 14.91, 0, 2.52, 0.81);
    vertical('exit', 26.69, 1.72, 8.7, -Math.PI / 2, 4.6, 1.75);
    floorSign('floor-arrow', 0, 5.8, Math.PI * 0.5, 2.5, 1.2);
    floorSign('hazard-stripes', 0, -13.1, 0, 6.2, 2.4);
    const geometry = new THREE.PlaneGeometry(1, 1);
    const uvRect = new Float32Array(specs.length * 4);
    specs.forEach((spec, i) => {
      const rect = entries[spec.key];
      uvRect[i * 4] = rect.x;
      uvRect[i * 4 + 1] = rect.y;
      uvRect[i * 4 + 2] = rect.w;
      uvRect[i * 4 + 3] = rect.h;
    });
    geometry.setAttribute('uvRect', new THREE.InstancedBufferAttribute(uvRect, 4));

    const material = new THREE.ShaderMaterial({
      uniforms: { map: { value: this.atlas.texture } },
      vertexShader: `
        attribute vec4 uvRect;
        varying vec2 vUv;
        void main() {
          vUv = uvRect.xy + vec2(uv.x * uvRect.z, (1.0 - uv.y) * uvRect.w);
          vec4 transformed = vec4(position, 1.0);
          #ifdef USE_INSTANCING
            transformed = instanceMatrix * transformed;
          #endif
          gl_Position = projectionMatrix * modelViewMatrix * transformed;
        }
      `,
      fragmentShader: `
        uniform sampler2D map;
        varying vec2 vUv;
        void main() {
          vec4 texel = texture2D(map, vUv);
          if (texel.a < 0.04) discard;
          gl_FragColor = texel;
        }
      `,
      transparent: true,
      side: THREE.DoubleSide,
    });

    const mesh = new THREE.InstancedMesh(geometry, material, specs.length);
    const dummy = new THREE.Object3D();
    specs.forEach((spec, i) => {
      dummy.position.set(spec.x, spec.y, spec.z);
      dummy.rotation.set(spec.rx, spec.ry, spec.rz);
      dummy.scale.set(spec.w, spec.h, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.frustumCulled = false;
    this.scene.add(mesh);
  }

  flushFurniture() {
    const timber = this.furnitureSpecs.filter((o) =>
      [0x966c49, 0x785639, 0x805337, 0x4c3326, 0x403831].includes(o.color),
    );
    this.furnitureSpecs = this.furnitureSpecs.filter((o) => !timber.includes(o));
    const wood = new THREE.TextureLoader().load('/walnut.webp');
    wood.colorSpace = THREE.SRGBColorSpace;
    wood.anisotropy = 8;
    const varnish = new THREE.MeshStandardMaterial({
      map: wood,
      roughness: 0.37,
      bumpMap: wood,
      bumpScale: 0.007,
    });
    varnish.onBeforeCompile = sunlight;
    const desks = new THREE.InstancedMesh(new THREE.BoxGeometry(), varnish, timber.length);
    timber.forEach((spec, i) =>
      setBoxTransform(desks, i, { ...spec, color: spec.sy < 0.11 ? 0xffffff : 0xbbae9d }),
    );
    desks.castShadow = desks.receiveShadow = true;
    this.scene.add(desks);
    const grain = document.createElement('canvas');
    grain.width = 512;
    grain.height = 256;
    const ctx = grain.getContext('2d');
    const rng = new SeededRandom(244);
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 1500; i++) {
      ctx.fillStyle = 'rgba(53,28,15,' + rng.range(0.02, 0.13) + ')';
      ctx.fillRect(rng.range(-110, 512), rng.range(0, 256), rng.range(10, 140), rng.range(0.25, 1.6));
    }
    const map = new THREE.CanvasTexture(grain);
    map.colorSpace = THREE.SRGBColorSpace;
    const material = new THREE.MeshStandardMaterial({
      map,
      color: 0xffffff,
      roughness: 0.74,
      metalness: 0.05,
    });
    material.onBeforeCompile = sunlight;
    const mesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1, 1, 1),
      material,
      this.furnitureSpecs.length,
    );
    this.furnitureSpecs.forEach((spec, i) => setBoxTransform(mesh, i, spec));
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.castShadow = mesh.receiveShadow = true;
    this.scene.add(mesh);
  }

  update(time) {
    this.dust.position.set(0.12 * Math.sin(time * 0.46), 0.11 * Math.sin(time * 0.63), (time % 200) * 0.001);
    const flicker = 0.86 + 0.14 * Math.sin(time * 7.3) * Math.sin(time * 1.71 + 0.8);
    this.light.intensity = 20 + flicker * 5;
  }

  reset() {
    for (const asset of this.assets) asset.health = asset.maxHealth;
    for (const checkpoint of this.checkpoints) checkpoint.active = false;
  }

  isFree(x, z, radius = 0.4) {
    if (Math.abs(x) > WORLD.halfW - radius - 0.7 || Math.abs(z) > WORLD.halfD - radius - 0.7) return false;
    for (const ob of this.obstacles) {
      const cx = Math.max(ob.minX, Math.min(x, ob.maxX));
      const cz = Math.max(ob.minZ, Math.min(z, ob.maxZ));
      const dx = x - cx;
      const dz = z - cz;
      if (dx * dx + dz * dz < radius * radius) return false;
    }
    return true;
  }

  resolveXZ(x, z, radius) {
    let px = Math.max(-WORLD.halfW + radius + 0.55, Math.min(WORLD.halfW - radius - 0.55, x));
    let pz = Math.max(-WORLD.halfD + radius + 0.55, Math.min(WORLD.halfD - radius - 0.55, z));

    for (let pass = 0; pass < 2; pass += 1) {
      for (const ob of this.obstacles) {
        const cx = Math.max(ob.minX, Math.min(px, ob.maxX));
        const cz = Math.max(ob.minZ, Math.min(pz, ob.maxZ));
        let dx = px - cx;
        let dz = pz - cz;
        const distSq = dx * dx + dz * dz;
        if (distSq >= radius * radius) continue;
        if (distSq > 1e-7) {
          const dist = Math.sqrt(distSq);
          const push = radius - dist + 0.001;
          px += (dx / dist) * push;
          pz += (dz / dist) * push;
        } else {
          const left = Math.abs(px - ob.minX);
          const right = Math.abs(ob.maxX - px);
          const top = Math.abs(pz - ob.minZ);
          const bottom = Math.abs(ob.maxZ - pz);
          const min = Math.min(left, right, top, bottom);
          if (min === left) px = ob.minX - radius - 0.001;
          else if (min === right) px = ob.maxX + radius + 0.001;
          else if (min === top) pz = ob.minZ - radius - 0.001;
          else pz = ob.maxZ + radius + 0.001;
        }
      }
    }
    this._resolveOut.x = px;
    this._resolveOut.z = pz;
    return this._resolveOut;
  }

  repulsionXZ(x, z) {
    let rx = 0;
    let rz = 0;
    for (const ob of this.obstacles) {
      const cx = Math.max(ob.minX, Math.min(x, ob.maxX));
      const cz = Math.max(ob.minZ, Math.min(z, ob.maxZ));
      const dx = x - cx;
      const dz = z - cz;
      const distSq = dx * dx + dz * dz;
      const range = 1.45;
      if (distSq > 1e-6 && distSq < range * range) {
        const dist = Math.sqrt(distSq);
        const force = (range - dist) / range;
        rx += (dx / dist) * force * 1.8;
        rz += (dz / dist) * force * 1.8;
      }
    }
    this._repulseOut.x = rx;
    this._repulseOut.z = rz;
    return this._repulseOut;
  }

  nearestCheckpoint(x, z) {
    let best = null;
    let bestDist = Infinity;
    for (const cp of this.checkpoints) {
      const d = Math.hypot(x - cp.x, z - cp.z);
      if (d < bestDist) {
        bestDist = d;
        best = cp;
      }
    }
    return { checkpoint: best, distance: bestDist };
  }

  damageAssetsNear(x, z, radius, amount) {
    let damaged = 0;
    for (const asset of this.assets) {
      if (asset.health <= 0) continue;
      const cx = Math.max(asset.x - asset.w / 2, Math.min(x, asset.x + asset.w / 2));
      const cz = Math.max(asset.z - asset.d / 2, Math.min(z, asset.z + asset.d / 2));
      const dist = Math.hypot(x - cx, z - cz);
      if (dist <= radius) {
        asset.health = Math.max(0, asset.health - amount);
        damaged += amount;
      }
    }
    return damaged;
  }

  assetsSafeCount() {
    return this.assets.filter((asset) => asset.health > 0).length;
  }

  zoneNameFor(x, z) {
    if (z < -10) return 'SEKAT 3 · REKOD';
    if (z > 10) return 'KAUNTER SERAHAN';
    if (x < -12) return 'SEKAT BARAT';
    if (x > 12) return 'SEKAT TIMUR';
    return 'LALUAN UTAMA';
  }
}
