import { formMap } from './props.js';
import * as THREE from 'three';
import { hash32, SeededRandom } from '../core/prng.js';

const TYPE = {
  FORM: 0,
  TONIC: 1,
  OT: 2,
};

const COLORS = [0x8cdcff, 0x58ffad, 0xffbf31];
const names = ['▤  Rekod  +1 mata','✚  Minuman  +10 tenaga','ϟ  Kad OT  •  Pecut + R −3.5 s'];

function makeLabel(type) {
  const canvas=document.createElement('canvas');
  canvas.width=512;
  canvas.height=96;
  const ctx=canvas.getContext('2d');
  const color='#'+COLORS[type].toString(16);
  ctx.font='bold 32px sans-serif';
  ctx.textAlign='center';
  const w=Math.min(500,ctx.measureText(names[type]).width+46);
  ctx.fillStyle='#071719';
  ctx.strokeStyle=color;
  ctx.lineWidth=4;
  ctx.beginPath();
  ctx.roundRect(256-w/2,4,w,66,16);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle=color;
  ctx.fillText(names[type],256,48,w-26);
  ctx.beginPath();
  ctx.moveTo(242,71); ctx.lineTo(270,71); ctx.lineTo(256,93); ctx.fill();
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;
  return new THREE.SpriteMaterial({map,depthWrite:false,transparent:true});
}

export class PickupSystem {
  constructor(scene, max = 36) {
    this.max = max;
    const materials=names.map((_,i)=>makeLabel(i));
    this.markers=Array.from({length:max},()=>{
      const marker=new THREE.Sprite(materials[0]);
      marker.visible=false;
      scene.add(marker);
      return marker;
    });
    this.materials=materials;
    this.mesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.54, 0.035, 0.72),
      new THREE.MeshStandardMaterial({ color: 0xffffff, map:formMap(), roughness: 0.62, metalness: 0.02 }),
      max,
    );
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);

    this.x = new Float32Array(max);
    this.z = new Float32Array(max);
    this.type = new Uint8Array(max);
    this.active = new Uint8Array(max);
    this.phase = new Float32Array(max);
    this.layoutHash = 0;
    this._matrix = new THREE.Matrix4();
    this._pos = new THREE.Vector3();
    this._scale = new THREE.Vector3();
    this._quat = new THREE.Quaternion();
    this._euler = new THREE.Euler();
    this._zero = new THREE.Matrix4().makeScale(0, 0, 0);
    this.resetLayout(1, null);
  }

  resetLayout(seed, world) {
    this.active.fill(0);
    for(const marker of this.markers) marker.visible=false;
    const rng = new SeededRandom(hash32(seed ^ 0x51ca1));
    let h = seed >>> 0;
    const count = Math.min(this.max, 26);
    for (let i = 0; i < count; i += 1) {
      let x = 0;
      let z = 0;
      let accepted = false;
      for (let tries = 0; tries < 28; tries += 1) {
        x = rng.range(-23.5, 23.5);
        z = rng.range(-14.2, 14.2);
        if (!world || world.isFree(x, z, 0.62)) { accepted = true; break; }
      }
      if (!accepted) continue;
      const roll = rng.next();
      this.type[i] = roll < 0.62 ? TYPE.FORM : (roll < 0.84 ? TYPE.TONIC : TYPE.OT);
      this.x[i] = x;
      this.z[i] = z;
      this.phase[i] = rng.next();
      this.active[i] = 1;
      this.markers[i].material=this.materials[this.type[i]];
      h = hash32((h ^ Math.round(x * 100) ^ (Math.round(z * 100) << 8) ^ this.type[i]) >>> 0);
      this.mesh.setColorAt(i, new THREE.Color(COLORS[this.type[i]]));
    }
    for (let i = count; i < this.max; i += 1) this.mesh.setMatrixAt(i, this._zero);
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    this.layoutHash = h >>> 0;
    this.writeMatrices(0);
  }

  update(dt, time, playerPos) {
    const collected = [];
    for (let i = 0; i < this.max; i += 1) {
      if (!this.active[i]) continue;
      const dist = Math.hypot(this.x[i] - playerPos.x, this.z[i] - playerPos.z);
      const marker=this.markers[i];
      marker.visible=dist>=.78 && dist<8;
      if(marker.visible){
        marker.position.set(this.x[i],.64+.06*Math.sin(time*3),this.z[i]);
        const width=Math.min(3.8,1.85+dist*.27);
        marker.scale.set(width,width*96/512,1);
      }
      if (dist < 0.78) {
        this.active[i] = 0;
        collected.push({ type: this.type[i], x: this.x[i], z: this.z[i] });
      }
    }
    this.writeMatrices(time);
    return collected;
  }

  writeMatrices(time) {
    for (let i = 0; i < this.max; i += 1) {
      if (!this.active[i]) {
        this.mesh.setMatrixAt(i, this._zero);
        continue;
      }
      const bob = Math.sin(time * 2.4 + this.phase[i] * 11) * 0.045 + 0.085;
      this._pos.set(this.x[i], bob, this.z[i]);
      this._euler.set(0, this.phase[i] * Math.PI + time * 0.35, 0, 'YXZ');
      this._quat.setFromEuler(this._euler);
      this._scale.setScalar(1);
      this._matrix.compose(this._pos, this._quat, this._scale);
      this.mesh.setMatrixAt(i, this._matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
