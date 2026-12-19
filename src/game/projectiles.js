import * as THREE from 'three';

export class PaperSystem {
  constructor(scene, max = 144) {
    this.max = max;
    this.mesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.34, 0.018, 0.48),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0.01 }),
      max,
    );
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);

    this.x = new Float32Array(max);
    this.z = new Float32Array(max);
    this.y = new Float32Array(max);
    this.vx = new Float32Array(max);
    this.vz = new Float32Array(max);
    this.life = new Float32Array(max);
    this.spin = new Float32Array(max);
    this.damage = new Float32Array(max);
    this.hostile = new Uint8Array(max);
    this.active = new Uint8Array(max);
    this.freeSlots = [];
    this.events = [];
    this._matrix = new THREE.Matrix4();
    this._pos = new THREE.Vector3();
    this._scale = new THREE.Vector3(1, 1, 1);
    this._quat = new THREE.Quaternion();
    this._euler = new THREE.Euler();
    this._zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = max - 1; i >= 0; i -= 1) this.freeSlots.push(i);
    for (let i = 0; i < max; i += 1) this.mesh.setMatrixAt(i, this._zero);
  }

  spawn(x, z, vx, vz, life, hostile, damage = 0, color = 0xd8d0bd) {
    if (!this.freeSlots.length) return -1;
    const i = this.freeSlots.pop();
    this.x[i] = x;
    this.z[i] = z;
    this.y[i] = hostile ? 0.72 : 0.35;
    this.vx[i] = vx;
    this.vz[i] = vz;
    this.life[i] = life;
    this.spin[i] = (hostile ? 7 : 4) * (Math.random() > 0.5 ? 1 : -1);
    this.damage[i] = damage;
    this.hostile[i] = hostile ? 1 : 0;
    this.active[i] = 1;
    this.mesh.setColorAt(i, new THREE.Color(color));
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    return i;
  }

  burst(x, z, count = 18) {
    for (let n = 0; n < count; n += 1) {
      const angle = (n / count) * Math.PI * 2;
      const speed = 4.2 + (n % 5) * 0.7;
      this.spawn(x, z, Math.sin(angle) * speed, Math.cos(angle) * speed, 0.72, false, 0, n % 3 ? 0xd8d0bd : 0xffbf31);
    }
  }

  evidence(x, z, targetX, targetZ) {
    const dx = targetX - x;
    const dz = targetZ - z;
    const dist = Math.hypot(dx, dz) || 1;
    const speed = 7.4;
    this.spawn(x, z, (dx / dist) * speed, (dz / dist) * speed, 2.4, true, 8, 0xffe0a3);
  }

  update(dt, time, playerPos, playerRadius) {
    this.events.length = 0;
    for (let i = 0; i < this.max; i += 1) {
      if (!this.active[i]) continue;
      this.life[i] -= dt;
      this.x[i] += this.vx[i] * dt;
      this.z[i] += this.vz[i] * dt;
      if (this.hostile[i]) {
        this.y[i] = 0.72 + Math.sin(time * 9 + i) * 0.07;
        const dist = Math.hypot(this.x[i] - playerPos.x, this.z[i] - playerPos.z);
        if (dist < playerRadius + 0.34) {
          this.events.push({ kind: 'player-hit', amount: this.damage[i] });
          this.life[i] = 0;
        }
      } else {
        this.y[i] = Math.max(0.08, this.y[i] - dt * 0.28);
      }
      if (this.life[i] <= 0) {
        this.active[i] = 0;
        this.freeSlots.push(i);
      }
    }
    this.writeMatrices(time);
    return this.events;
  }

  writeMatrices(time) {
    for (let i = 0; i < this.max; i += 1) {
      if (!this.active[i]) {
        this.mesh.setMatrixAt(i, this._zero);
        continue;
      }
      this._pos.set(this.x[i], this.y[i], this.z[i]);
      this._euler.set(0.25, time * this.spin[i] + i, 0.18, 'YXZ');
      this._quat.setFromEuler(this._euler);
      this._matrix.compose(this._pos, this._quat, this._scale);
      this.mesh.setMatrixAt(i, this._matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
