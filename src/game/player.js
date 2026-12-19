import {buildCombat} from './combat.js';
import { contactShadows } from './sunlight.js';
import { officeWorker, rigFigure } from './figures.js';
import * as THREE from 'three';
import { GAME, WORLD } from './config.js';

export const weapons = [
  {name:'Tangan', range:GAME.stampRange, arc:GAME.stampArc, damage:GAME.stampDamage, cooldown:GAME.stampCooldown, color:0xffbf31},
  {name:'Fail', range:3.5, arc:Math.PI*1.12, damage:80, cooldown:.64, color:0xff7449},
  {name:'Pen', range:6, arc:.36, damage:46, cooldown:.24, color:0x67deff},
];

export class Player {
  constructor(scene) {
    this.group = new THREE.Group();
    this.contact = contactShadows(scene, 1);
    this.contact.count = 1;
    this.buildMesh();
    scene.add(this.group);
    this.position = new THREE.Vector3(0, 0, 10.5);
    this.yaw = Math.PI;
    this.integrity = GAME.playerIntegrity;
    this.otTime = 0;
    this.otCooldown = 0;
    this.stampCooldown = 0;
    this.move=-1;
    this.pendingHits=0;
    this.weaponIndex=0;
    this.attackDuration=GAME.stampCooldown;
    this.orders=1;
    this.orderTime=0;
    this.aoeCooldown = 0;
    this.checkpoint = { x: 0, z: 10.5, label: 'Kaunter' };
    this.checkpointArmed = false;
    this.lastDamageAt = -Infinity;
  }

  buildMesh() {
    const mesh = new THREE.Mesh(officeWorker(false), new THREE.MeshStandardMaterial({ vertexColors: true }));
    this.pose = rigFigure(mesh, false);
    this.group.add(mesh);
    this.combat=buildCombat(this.group,mesh);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.51, 0.535, 48),
      new THREE.MeshBasicMaterial({ color: 0xffbd42 }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.035;
    this.group.add(ring);
    const marker = new THREE.Mesh(new THREE.ConeGeometry(0.103, 0.23, 3), ring.material);
    marker.rotation.x = Math.PI / 2;
    marker.position.set(0, 0.04, 0.68);
    this.group.add(marker);
    this.pointer = new THREE.Mesh(
      new THREE.ConeGeometry(0.14, 0.21, 5),
      new THREE.MeshBasicMaterial({ color: 0xffb427, depthTest: false, transparent: true }),
    );
    this.pointer.position.y = 2.07;
    this.pointer.rotation.z = Math.PI;
    this.pointer.renderOrder = 10;
    this.pointer.visible = false;
    this.group.add(this.pointer);
    const light = new THREE.PointLight(0xffe3c1, 2.3, 3.5);
    light.position.set(0.9, 2.15, 0.6);
    this.group.add(light);
  }

  reset(position = { x: 0, z: 10.5 }) {
    this.position.set(position.x, 0, position.z);
    this.yaw = Math.PI;
    this.integrity = GAME.playerIntegrity;
    this.otTime = 0;
    this.otCooldown = 0;
    this.stampCooldown = 0;
    this.move=-1;
    this.pendingHits=0;
    this.weaponIndex=0;
    this.attackDuration=GAME.stampCooldown;
    this.orders=1;
    this.orderTime=0;
    this.aoeCooldown = 0;
    this.checkpoint = { x: position.x, z: position.z, label: 'Kaunter' };
    this.checkpointArmed = false;
    this.syncMesh(0);
  }

  update(dt, input, world, aimPoint) {
    if (input.sprintPressed && this.otCooldown <= 0 && this.otTime <= 0) {
      this.otTime = GAME.sprintDuration;
    }

    let speed = GAME.walkSpeed;
    if (this.otTime > 0) {
      speed = GAME.sprintSpeed;
      this.otTime = Math.max(0, this.otTime - dt);
      if (this.otTime === 0) this.otCooldown = GAME.sprintCooldown;
    } else if (this.otCooldown > 0) {
      this.otCooldown = Math.max(0, this.otCooldown - dt);
    }

    const nx = this.position.x + input.moveX * speed * dt;
    const nz = this.position.z + input.moveZ * speed * dt;
    const resolved = world.resolveXZ(nx, nz, WORLD.playerRadius);
    this.position.x = resolved.x;
    this.position.z = resolved.z;

    if (input.aimStickX || input.aimStickZ) {
      this.yaw = Math.atan2(input.aimStickX, input.aimStickZ);
    } else if (aimPoint) {
      this.yaw = Math.atan2(aimPoint.x - this.position.x, aimPoint.z - this.position.z);
    }

    this.orderTime=Math.max(0,this.orderTime-dt);
    this.stampCooldown = Math.max(0, this.stampCooldown - dt);
    this.aoeCooldown = Math.max(0, this.aoeCooldown - dt);
    this.syncMesh(performance.now() / 1000, input);
  }

  syncMesh(time, input = null) {
    this.contact.position.set(this.position.x, -0.012, this.position.z);
    this.group.position.copy(this.position);
    this.group.rotation.y = this.yaw;
    const stride = input ? Math.min(1, Math.hypot(input.moveX, input.moveZ)) : 0;
    this.pose.time.value = time * 10;
    this.pose.stride.value = stride;
    const phase=this.move<0 ? 1 : 1-this.stampCooldown/this.attackDuration;
    const hit=Math.sin(Math.PI*Math.min(1,phase*1.12))**2;
    const chamber=this.move===2 ? Math.sin(phase*Math.PI*2)**2*(1-hit) : 0;
    const storm=Math.sin(Math.PI*Math.min(1,(GAME.aoeCooldown-this.aoeCooldown)/.8));
    const sprint=this.otTime>0 ? .78 : 0;
    this.pose.stride.value*=1-Math.max(hit,chamber);
    this.pose.kick.value=this.move===2 ? hit : 0;
    this.pose.chamber.value=chamber;
    this.pose.twist.value=this.combat(time,Math.sin(time*10)*this.pose.stride.value,
      this.move,hit,chamber,storm<.001?0:storm,sprint,this.weaponIndex,this.orderTime>0);
    this.group.rotation.x=.13*sprint+.13*hit-.29*this.pose.kick.value;
    this.group.position.y = Math.abs(Math.sin(time * 10)) * 0.035 * stride;
    this.group.rotation.z = stride * Math.sin(time * 10) * 0.035;
  }

  get weapon() { return weapons[this.weaponIndex]; }

  get boost() { return this.orderTime>0 ? 1.5 : 1; }

  switchWeapon() {
    this.weaponIndex=(this.weaponIndex+1)%weapons.length;
    this.pendingHits=0;
    this.move=-1;
  }

  canStamp() {
    return this.stampCooldown <= 0;
  }

  useStamp() {
    this.move=this.weaponIndex ? 1 : (this.move+1)%3;
    this.attackDuration=this.weapon.cooldown;
    this.stampCooldown=this.attackDuration;
  }

  canAoe() {
    return this.aoeCooldown <= 0;
  }

  useAoe() {
    this.aoeCooldown = GAME.aoeCooldown;
  }

  damage(amount, time) {
    this.integrity = Math.max(0, this.integrity - amount);
    this.lastDamageAt = time;
  }

  heal(amount) {
    this.integrity = Math.min(GAME.playerIntegrity, this.integrity + amount);
  }

  otFraction() {
    if (this.otTime > 0) return this.otTime / GAME.sprintDuration;
    if (this.otCooldown > 0) return 0;
    return 1;
  }
}
