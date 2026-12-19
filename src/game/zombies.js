import { contactShadows } from './sunlight.js';
import * as THREE from 'three';
import { officeWorker, rigFigure } from './figures.js';
import { GAME, WAVES, WORLD, ZOMBIE_STATS, ZOMBIE_TYPE } from './config.js';
import { hash32, hashString, SeededRandom } from '../core/prng.js';
import { smoothstep01 } from '../core/timeline.js';

export function hashWaveSchedule(events) {
  let h = events.length >>> 0;
  for (const event of events) {
    const t = Math.round(event.time * 1000);
    const x = Math.round(event.x * 100);
    const z = Math.round(event.z * 100);
    h = hash32((h ^ t ^ (x << 5) ^ (z << 11) ^ (event.type << 24)) >>> 0);
  }
  return h >>> 0;
}

export class ZombieHorde {
  constructor(scene, max = GAME.maxZombies) {
    this.max = max;
    this.contacts = contactShadows(scene, max);
    // Stable IDs keep clothing, animation phase and accessories independent of draw order.
    this.tints = Array.from({ length: max }, () => new THREE.Color());
    this.batches = [false, true].map((distant) => {
      const geometry = officeWorker(true, distant);
      const ids = new THREE.InstancedBufferAttribute(new Float32Array(max), 1).setUsage(
        THREE.DynamicDrawUsage,
      );
      geometry.setAttribute('workerId', ids);
      const mesh = new THREE.InstancedMesh(
        geometry,
        new THREE.MeshStandardMaterial({ vertexColors: true }),
        max,
      );
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.setColorAt(0, this.tints[0]);
      scene.add(mesh);
      return { mesh, ids, pose: rigFigure(mesh, true) };
    });
    this.x = new Float32Array(max);
    this.z = new Float32Array(max);
    this.yaw = new Float32Array(max);
    this.speed = new Float32Array(max);
    this.hp = new Float32Array(max);
    this.radius = new Float32Array(max);
    this.attackCd = new Float32Array(max);
    this.dashTime = new Float32Array(max);
    this.dashCd = new Float32Array(max);
    this.phase = new Float32Array(max);
    this.scale = new Float32Array(max);
    this.spawnAge = new Float32Array(max);
    this.fadeAge = new Float32Array(max);
    this.sepX = new Float32Array(max);
    this.sepZ = new Float32Array(max);
    this.type = new Uint8Array(max);
    this.active = new Uint8Array(max);

    this.freeSlots = [];
    this.activeCount = 0;
    this.deathCount = 0;
    this.events = [];
    this._matrix = new THREE.Matrix4();
    this._pos = new THREE.Vector3();
    this._scale = new THREE.Vector3();
    this._quat = new THREE.Quaternion();
    this._euler = new THREE.Euler();

    this.reset();
  }

  reset() {
    for (const { mesh } of this.batches) mesh.count = 0;
    this.contacts.count = 0;
    this.active.fill(0);
    this.freeSlots.length = 0;
    for (let i = this.max - 1; i >= 0; i -= 1) this.freeSlots.push(i);
    this.activeCount = 0;
    this.deathCount = 0;
  }

  nearestAsset(x, z, assets) {
    let best = null;
    let bestDist = Infinity;
    for (const asset of assets) {
      if (asset.health <= 0) continue;
      const d = Math.hypot(x - asset.x, z - asset.z);
      if (d < bestDist) {
        bestDist = d;
        best = asset;
      }
    }
    return { asset: best, distance: bestDist };
  }

  buildWaveSchedule(waveIndex, seed, waveDurationMs) {
    const cfg = WAVES[waveIndex];
    const rng = new SeededRandom(hash32((seed ^ hashString(cfg.name)) >>> 0));
    const events = [];
    const durationSec = waveDurationMs / 1000;
    const spawnEnd = durationSec > 10 ? durationSec - 2 : durationSec * 0.82;
    for (let i = 0; i < cfg.count; i += 1) {
      const side = rng.int(0, 3);
      let x = 0;
      let z = 0;
      if (side === 0) {
        x = -WORLD.halfW + 1.05;
        z = rng.range(-14.7, 14.7);
      }
      if (side === 1) {
        x = WORLD.halfW - 1.05;
        z = rng.range(-14.7, 14.7);
      }
      if (side === 2) {
        z = -WORLD.halfD + 1.05;
        x = rng.range(-24.5, 24.5);
      }
      if (side === 3) {
        z = WORLD.halfD - 1.05;
        x = rng.range(-24.5, 24.5);
      }
      const type = rng.next() < cfg.cutiRatio ? ZOMBIE_TYPE.AMBIL_CUTI : ZOMBIE_TYPE.LAMA_LUPA;
      events.push({
        time: rng.range(0.4, spawnEnd),
        x,
        z,
        type,
        phase: rng.next(),
      });
    }
    if (waveIndex === WAVES.length - 1) {
      events.push({
        time: Math.min(18, spawnEnd * 0.45),
        x: 0,
        z: -WORLD.halfD + 1.1,
        type: ZOMBIE_TYPE.AUDITOR,
        phase: 0.5,
      });
    }
    events.sort((a, b) => a.time - b.time);
    return events;
  }

  spawn(event) {
    if (!this.freeSlots.length) return -1;
    const i = this.freeSlots.pop();
    const stats = ZOMBIE_STATS[event.type];
    this.x[i] = event.x;
    this.z[i] = event.z;
    this.yaw[i] = 0;
    this.speed[i] = stats.speed * (event.lesser ? 1.18 : 1);
    this.hp[i] = stats.hp * (event.lesser ? 0.34 : 1);
    this.radius[i] = stats.radius;
    this.attackCd[i] = 0.3 + event.phase * 0.7;
    this.dashTime[i] = 0;
    this.dashCd[i] = 1 + event.phase * 2;
    this.phase[i] = event.phase ?? 0;
    this.scale[i] = stats.scale * (event.lesser ? 0.78 : 1);
    this.spawnAge[i] = 0;
    this.fadeAge[i] = 0;
    this.type[i] = event.type;
    this.active[i] = 1;

    this.activeCount += 1;
    const shirts = [0xf0f8ef, 0x95bbbe, 0xe6cbb3, 0xd2d5d0, 0xd3b4a4, 0xacc5c4];
    const tint = event.type === ZOMBIE_TYPE.LAMA_LUPA ? shirts[i % shirts.length] : stats.color;
    this.tints[i].set(tint);
    return i;
  }

  spawnBenchmark(seed, count, world) {
    this.reset();
    const rng = new SeededRandom(hash32(seed ^ 0xbeef));
    const total = Math.min(count, this.max);
    for (let n = 0; n < total; n += 1) {
      const ring = 8 + (n % 5) * 2.6 + rng.range(-0.7, 0.7);
      const angle = (n / total) * Math.PI * 2 + rng.range(-0.08, 0.08);
      let x = Math.sin(angle) * ring + rng.range(-1.2, 1.2);
      let z = Math.cos(angle) * ring + rng.range(-1.2, 1.2);
      const resolved = world.resolveXZ(x, z, 0.43);
      x = resolved.x;
      z = resolved.z;
      const type =
        n === total - 1 ? ZOMBIE_TYPE.AUDITOR : n % 7 === 0 ? ZOMBIE_TYPE.AMBIL_CUTI : ZOMBIE_TYPE.LAMA_LUPA;
      this.spawn({ x, z, type, phase: rng.next() });
      const i = this.max - total + n;
      if (i >= 0) this.spawnAge[i] = 1;
    }
    return total;
  }

  computeSeparation() {
    this.sepX.fill(0);
    this.sepZ.fill(0);
    const cell = 1.65;
    const grid = new Map();
    for (let i = 0; i < this.max; i += 1) {
      if (this.active[i] !== 1) continue;
      const gx = Math.floor((this.x[i] + 34) / cell);
      const gz = Math.floor((this.z[i] + 24) / cell);
      const key = gx * 64 + gz;
      let bucket = grid.get(key);
      if (!bucket) grid.set(key, (bucket = []));
      bucket.push(i);
    }

    for (let i = 0; i < this.max; i += 1) {
      if (this.active[i] !== 1) continue;
      const gx = Math.floor((this.x[i] + 34) / cell);
      const gz = Math.floor((this.z[i] + 24) / cell);
      for (let ox = -1; ox <= 1; ox += 1) {
        for (let oz = -1; oz <= 1; oz += 1) {
          const bucket = grid.get((gx + ox) * 64 + gz + oz);
          if (!bucket) continue;
          for (const j of bucket) {
            if (j <= i) continue;
            const dx = this.x[i] - this.x[j];
            const dz = this.z[i] - this.z[j];
            const distSq = dx * dx + dz * dz;
            const minDist = this.radius[i] + this.radius[j] + 0.18;
            if (distSq > 1e-6 && distSq < minDist * minDist) {
              const dist = Math.sqrt(distSq);
              const force = (minDist - dist) / minDist;
              const nx = dx / dist;
              const nz = dz / dist;
              this.sepX[i] += nx * force;
              this.sepZ[i] += nz * force;
              this.sepX[j] -= nx * force;
              this.sepZ[j] -= nz * force;
            }
          }
        }
      }
    }
  }

  update(dt, time, playerPos, world) {
    this.events.length = 0;
    this.computeSeparation();

    for (let i = 0; i < this.max; i += 1) {
      if (this.active[i] === 2) {
        this.fadeAge[i] += dt;
        if (this.fadeAge[i] >= 0.42) {
          this.active[i] = 0;
          this.freeSlots.push(i);
        }
        continue;
      }
      if (this.active[i] !== 1) continue;

      this.spawnAge[i] += dt;
      this.attackCd[i] = Math.max(0, this.attackCd[i] - dt);
      this.dashCd[i] = Math.max(0, this.dashCd[i] - dt);
      if (this.dashTime[i] > 0) this.dashTime[i] = Math.max(0, this.dashTime[i] - dt);

      let targetX = playerPos.x;
      let targetZ = playerPos.z;
      let targetKind = 'player';
      const type = this.type[i];
      if (type !== ZOMBIE_TYPE.AUDITOR) {
        const nearest = this.nearestAsset(this.x[i], this.z[i], world.assets);
        const distPlayer = Math.hypot(playerPos.x - this.x[i], playerPos.z - this.z[i]);
        if (nearest.asset && nearest.distance < 6.2 && nearest.distance < distPlayer * 0.72) {
          targetX = nearest.asset.x;
          targetZ = nearest.asset.z;
          targetKind = 'asset';
        }
      }

      let dx = targetX - this.x[i];
      let dz = targetZ - this.z[i];
      let dist = Math.hypot(dx, dz) || 0.0001;
      dx /= dist;
      dz /= dist;

      const stats = ZOMBIE_STATS[type];
      let speed = this.speed[i];
      if (type === ZOMBIE_TYPE.AMBIL_CUTI) {
        const playerDist = Math.hypot(playerPos.x - this.x[i], playerPos.z - this.z[i]);
        if (this.dashCd[i] <= 0 && playerDist < 10.5) {
          this.dashTime[i] = 0.58;
          this.dashCd[i] = 3.2 + this.phase[i] * 1.8;
        }
        if (this.dashTime[i] > 0) speed *= 3.05;
      }

      const repulse = world.repulsionXZ(this.x[i], this.z[i]);
      let mx = dx + repulse.x * 0.72 + this.sepX[i] * 0.92;
      let mz = dz + repulse.z * 0.72 + this.sepZ[i] * 0.92;
      const ml = Math.hypot(mx, mz) || 0.0001;
      mx /= ml;
      mz /= ml;

      const nextX = this.x[i] + mx * speed * dt;
      const nextZ = this.z[i] + mz * speed * dt;
      const resolved = world.resolveXZ(nextX, nextZ, this.radius[i]);
      this.x[i] = resolved.x;
      this.z[i] = resolved.z;
      this.yaw[i] = Math.atan2(mx, mz);

      const playerDist = Math.hypot(playerPos.x - this.x[i], playerPos.z - this.z[i]);
      if (type === ZOMBIE_TYPE.AUDITOR && playerDist > 3.1 && playerDist < 14 && this.attackCd[i] <= 0) {
        this.events.push({ kind: 'evidence', index: i, x: this.x[i], z: this.z[i] });
        this.attackCd[i] = stats.attackTime * (1.1 + this.phase[i] * 0.35);
      } else if (
        targetKind === 'player' &&
        playerDist < this.radius[i] + WORLD.playerRadius + 0.36 &&
        this.attackCd[i] <= 0
      ) {
        this.events.push({ kind: 'player', index: i, amount: stats.damage });
        this.attackCd[i] = stats.attackTime * (0.86 + this.phase[i] * 0.35);
      } else if (targetKind === 'asset' && dist < this.radius[i] + 1.05 && this.attackCd[i] <= 0) {
        this.events.push({ kind: 'asset', index: i, amount: stats.damage * 1.5 });
        this.attackCd[i] = stats.attackTime * 1.15;
      }
    }

    this.writeMatrices(time, playerPos);
    return this.events;
  }

  writeMatrices(time, playerPos) {
    for (const { mesh, pose } of this.batches) {
      pose.time.value = time * 5.3;
      mesh.count = 0;
    }
    this.contacts.count = 0;
    const radius = this.activeCount > 160 ? 2.5 : 6;
    for (let i = 0; i < this.max; i++) {
      if (!this.active[i]) continue;
      const dx = this.x[i] - playerPos.x,
        dz = this.z[i] - playerPos.z;
      const detailed = dx * dx + dz * dz < radius * radius || this.type[i] === ZOMBIE_TYPE.AUDITOR;
      const { mesh, ids } = this.batches[detailed ? 0 : 1];
      let scale = this.scale[i] * smoothstep01(this.spawnAge[i] / 0.42);
      if (this.active[i] === 2) scale *= 1 - smoothstep01(this.fadeAge[i] / 0.42);
      const bob = Math.sin(time * (5.2 + this.phase[i] * 2) + this.phase[i] * 19) * 0.045;
      const sway = Math.sin(time * (3.1 + this.phase[i]) + this.phase[i] * 11) * 0.055;
      this._pos.set(this.x[i], Math.max(0, bob), this.z[i]);
      this._euler.set(sway * 0.35, this.yaw[i], sway, 'YXZ');
      this._quat.setFromEuler(this._euler);
      this._scale.setScalar(Math.max(0.0001, scale));
      this._scale.y *= 0.93 + 0.14 * this.phase[i];
      this._matrix.compose(this._pos, this._quat, this._scale);
      const slot = mesh.count++;
      mesh.setMatrixAt(slot, this._matrix);
      mesh.setColorAt(slot, this.tints[i]);
      ids.setX(slot, i);
      this._matrix.makeScale(scale, 1, scale).setPosition(this.x[i], -0.012, this.z[i]);
      this.contacts.setMatrixAt(this.contacts.count++, this._matrix);
    }
    this.contacts.instanceMatrix.needsUpdate = true;
    for (const { mesh, ids } of this.batches) {
      ids.needsUpdate = mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
    }
  }

  applyDamage(i, amount) {
    if (this.active[i] !== 1) return false;
    this.hp[i] -= amount;
    if (this.hp[i] > 0) return false;
    this.active[i] = 2;
    this.fadeAge[i] = 0;
    this.activeCount = Math.max(0, this.activeCount - 1);
    this.deathCount += 1;
    return true;
  }

  damageInArc(originX, originZ, yaw, range, arcRadians, amount) {
    const forwardX = Math.sin(yaw);
    const forwardZ = Math.cos(yaw);
    const minDot = Math.cos(arcRadians / 2);
    let hits = 0;
    let kills = 0;
    for (let i = 0; i < this.max; i += 1) {
      if (this.active[i] !== 1) continue;
      const dx = this.x[i] - originX;
      const dz = this.z[i] - originZ;
      const dist = Math.hypot(dx, dz);
      if (dist > range + this.radius[i]) continue;
      const dot = dist > 0.001 ? (dx / dist) * forwardX + (dz / dist) * forwardZ : 1;
      if (dot < minDot) continue;
      hits += 1;
      if (this.applyDamage(i, amount)) kills += 1;
    }
    return { hits, kills };
  }

  damageInRadius(centerX, centerZ, radius, amount) {
    let hits = 0;
    let kills = 0;
    for (let i = 0; i < this.max; i += 1) {
      if (this.active[i] !== 1) continue;
      const dx = this.x[i] - centerX;
      const dz = this.z[i] - centerZ;
      if (dx * dx + dz * dz > (radius + this.radius[i]) ** 2) continue;
      hits += 1;
      if (this.applyDamage(i, amount)) kills += 1;
    }
    return { hits, kills };
  }

  retireAll() {
    let count = 0;
    for (let i = 0; i < this.max; i += 1) {
      if (this.active[i] === 1) {
        this.active[i] = 2;
        this.fadeAge[i] = 0;
        count += 1;
      }
    }
    this.activeCount = 0;
    return count;
  }

  nearestDistanceTo(x, z) {
    let nearest = Infinity;
    for (let i = 0; i < this.max; i += 1) {
      if (this.active[i] !== 1) continue;
      nearest = Math.min(nearest, Math.hypot(this.x[i] - x, this.z[i] - z));
    }
    return nearest;
  }

  countsByType() {
    const counts = [0, 0, 0];
    for (let i = 0; i < this.max; i += 1) {
      if (this.active[i] === 1) counts[this.type[i]] += 1;
    }
    return counts;
  }
}
