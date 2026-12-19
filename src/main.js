import { MissionDesk } from './game/missions.js';
import { FXAAPass } from 'three/addons/postprocessing/FXAAPass.js';
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

import { AudioEngine } from './core/audio.js';
import { InputController } from './core/input.js';
import { makeRunSeed } from './core/prng.js';
import { GAME, WAVES, WORLD } from './game/config.js';
import { HUD } from './game/hud.js';
import { OfficeWorld } from './game/office.js';
import { PaperSystem } from './game/projectiles.js';
import { PickupSystem } from './game/pickups.js';
import { Player } from './game/player.js';
import { createSignAtlas } from './game/textureAtlas.js';
import { WaveDirector } from './game/waves.js';
import { ZombieHorde } from './game/zombies.js';

const params = new URLSearchParams(window.location.search);
const verifyMode = params.get('verify') === '1';
const benchmarkMode = params.get('benchmark') === 'horde';
const fastMode = params.get('fast') === '1';
const seedParam = params.get('seed');

const runtimeErrors = [];
window.addEventListener('error', (event) => runtimeErrors.push(String(event.message || event.error)));
window.addEventListener('unhandledrejection', (event) => runtimeErrors.push(String(event.reason)));

function damp(current, target, lambda, dt) {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

function percentile(sorted, p) {
  if (!sorted.length) return 0;
  return sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))];
}

class Game {
  constructor() {
    this.canvas = document.getElementById('gl');
    this.seed = seedParam ? (Number(seedParam) >>> 0) : makeRunSeed();
    this.state = 'menu';
    this.menuDirty = true;
    this.errors = runtimeErrors;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.1, 130);
    this.zoom=.39;
    this.canvas.addEventListener('wheel', event=>{
      if(this.state!=='playing') return;
      this.portrait=false;
      this.zoom=THREE.MathUtils.clamp(this.zoom+Math.sign(event.deltaY)*.09,0,1);
    });
    this.camera.position.set(0, 5.5, 16.5);
    this.camera.lookAt(0, 0, 9);

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    this.renderer.setSize(innerWidth, innerHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.16;
    this.renderer.info.autoReset = false;

    this.basePixelRatio = Math.min(devicePixelRatio || 1, 1.5);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.composer = new EffectComposer(this.renderer);
    this.composer.setPixelRatio(this.basePixelRatio);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.155, 0.27, 0.98);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());
    this.composer.addPass(new FXAAPass());

    const atlas = createSignAtlas();
    this.world = new OfficeWorld(this.scene, atlas);
    this.player = new Player(this.scene);
    this.zombies = new ZombieHorde(this.scene, GAME.maxZombies);
    this.pickups = new PickupSystem(this.scene);
    this.papers = new PaperSystem(this.scene);
    this.input = new InputController(this.canvas);
    this.audio = new AudioEngine();
    this.hud = new HUD();
    this.missions = new MissionDesk(this);
    this.director = new WaveDirector(fastMode);

    this.raycaster = new THREE.Raycaster();
    this.mouseNdc = new THREE.Vector2();
    this.groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this.aimPoint = new THREE.Vector3(0, 0, 0);
    this.cameraTarget = new THREE.Vector3();

    this.runTime = 0;
    this.submissions = 0;
    this.streak = 0;
    this.bestStreak = 0;
    this.rescuedForms = 0;
    this.compliance = 100;
    this.submissionRate = 0;
    this.shake = 0;
    this.stampEffect = 0;
    this.aoeEffect = 0;

    this.perfSamples = new Float32Array(120);
    this.perfIndex = 0;
    this.perfCount = 0;
    this.perf = { fps: 0, ms: 0 };
    this.benchmark = {
      active: false,
      done: false,
      startMs: 0,
      samples: [],
    };
    this.testInvincible = false;
    this.bossSeen = false;
    this.qualityLevel = 0;
    this.qualityPixelRatio = this.basePixelRatio;
    this.lastQualityChange = 0;

    this.createEffectMeshes();
    this.hud.setSeed(this.seed);
    this.hud.bind({
      onStart: () => this.startRun(),
      onRestart: () => this.startRun(),
      onSkipPrelude: () => this.director.skipPrelude(this),
    });

    addEventListener('resize', () => this.resize());
    this.resize();

    this.publicState = {
      ready: true,
      state: this.state,
      seed: this.seed,
      fps: 0,
      ms: 0,
      zombies: 0,
      wave: 0,
      phase: 'menu',
      pickupLayoutHash: 0,
      waveScheduleHash: 0,
      submissions: 0,
      streak: 0,
      bossSeen: false,
      player: { x: 0, z: 0 },
      errors: runtimeErrors,
      verification: null,
    };
    window.__SERAHAN__ = this.publicState;
    window.__SERAHAN_TEST__ = {
      start: () => this.startRun({ auto: true }),
      skipPrelude: () => this.director.skipPrelude(this),
      forceGameOver: () => this.finishRun(false),
      forceVictory: () => this.finishRun(true),
      spawnHorde: (count = 500) => this.zombies.spawnBenchmark(this.seed, count, this.world),
      stopWaves: () => { this.director.phase = 'sandbox'; },
      setInvincible: (value = true) => { this.testInvincible = !!value; },
      spawnOne: (distance = 2.1) => {
        this.zombies.reset();
        return this.zombies.spawn({
          x: this.player.position.x,
          z: this.player.position.z - distance,
          type: 0,
          phase: 0,
        });
      },
      playerPosition: () => ({ x: this.player.position.x, z: this.player.position.z }),
      audioState: () => ({
        enabled: this.audio.enabled,
        state: this.audio.ctx?.state || 'not-started',
        hordeVoice: !!this.audio.hordeGain,
      }),
      stats: () => JSON.parse(JSON.stringify(this.publicState)),
    };

    this.lastTime = 0;
    this.renderer.setAnimationLoop((timeMs) => this.tick(timeMs));

    if (verifyMode) {
      setTimeout(() => this.startRun({ auto: true }), 120);
    }
  }

  createEffectMeshes() {
    this.stampRing = new THREE.Mesh(
      new THREE.RingGeometry(.92, 1, 48, 1, -Math.PI/2-GAME.stampArc/2, GAME.stampArc),
      new THREE.MeshBasicMaterial({ color: 0xffbf31, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }),
    );
    this.attackShapes=new Map();
    this.attackShapes.set(GAME.stampArc,this.stampRing.geometry);
    this.attackRange=GAME.stampRange;
    this.stampRing.rotation.order='YXZ';
    this.stampRing.rotation.x = -Math.PI / 2;
    this.stampRing.position.y = 0.045;
    this.scene.add(this.stampRing);
    this.inkTrail=new THREE.Mesh(
      new THREE.BoxGeometry(.045,.045,1).translate(0,0,.5),
      new THREE.MeshBasicMaterial({transparent:true,depthWrite:false})
    );
    this.inkTrail.visible=false;
    this.scene.add(this.inkTrail);

    this.aoeRing = new THREE.Mesh(
      new THREE.RingGeometry(0.88, 1, 64),
      new THREE.MeshBasicMaterial({ color: 0xffb512, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }),
    );
    this.aoeRing.rotation.x = -Math.PI / 2;
    this.aoeRing.position.y = 0.05;
    this.scene.add(this.aoeRing);
  }

  resize() {
    const width = innerWidth;
    const height = innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(this.qualityPixelRatio);
    this.composer.setPixelRatio(this.qualityPixelRatio);
    this.renderer.setSize(width, height);
    this.composer.setSize(width, height);
    this.menuDirty = true;
  }

  resetPapers() {
    this.papers.active.fill(0);
    this.papers.freeSlots.length = 0;
    for (let i = this.papers.max - 1; i >= 0; i -= 1) this.papers.freeSlots.push(i);
    this.papers.writeMatrices(0);
  }

  startRun({ auto = false } = {}) {
    this.portrait=true;
    this.player.pointer.visible=false;
    this.nearestThreat = Infinity;
    this.missions.reset();
    this.world.reset();
    this.zombies.reset();
    this.resetPapers();
    this.player.reset({ x: 0, z: 10.5 });
    this.pickups.resetLayout(this.seed, this.world);
    this.director.start(this.seed);

    this.state = 'playing';
    this.runTime = 0;
    this.submissions = 0;
    this.streak = 0;
    this.bestStreak = 0;
    this.rescuedForms = 0;
    this.compliance = 100;
    this.submissionRate = 0;
    this.shake = 0;
    this.stampEffect = 0;
    this.aoeEffect = 0;
    this.testInvincible = false;
    this.bossSeen = false;
    this.benchmark.active = false;
    this.benchmark.done = false;
    this.benchmark.samples.length = 0;
    this.perfSamples.fill(0);
    this.perfIndex = 0;
    this.perfCount = 0;
    this.perf.fps = 0;
    this.perf.ms = 0;

    this.hud.showMenu(false);
    this.hud.showGameOver(false);
    this.hud.setSeed(this.seed);
    this.menuDirty = true;
    if (!auto) {
      this.audio.start();
      this.audio.beginScore(this.player);
    }

    if (benchmarkMode) {
      this.director.phase = 'benchmark';
      const count = this.zombies.spawnBenchmark(this.seed, GAME.maxZombies, this.world);
      this.benchmark.active = true;
      this.benchmark.startMs = performance.now();
      this.benchmark.expectedCount = count;
    }
  }

  onWaveStart(index) {
    this.missions.open(index);
    this.hud.showToast(WAVES[index].briefing);
  }

  onWaveRest(index) {
    this.hud.showToast(`${WAVES[index].name} selesai · semak fail semasa rehat`);
  }

  finishRun(victory) {
    if (this.state !== 'playing') return;
    this.audio.endScore(victory);
    this.state = 'gameover';
    this.director.phase = 'ended';
    this.hud.setPrelude(false);
    this.missions.report();
    this.hud.showGameOver(true, {
      reviewed: this.missions.done.size,
      compliance: this.compliance,
      submissions: this.submissions,
      bestStreak: this.bestStreak,
      assetsSafe: this.world.assetsSafeCount(),
    }, victory);
    this.menuDirty = true;
  }

  computeAim(inputState) {
    if (inputState.aimStickX || inputState.aimStickZ) return null;
    this.mouseNdc.set((inputState.pointerX / innerWidth) * 2 - 1, -(inputState.pointerY / innerHeight) * 2 + 1);
    this.raycaster.setFromCamera(this.mouseNdc, this.camera);
    const hit = this.raycaster.ray.intersectPlane(this.groundPlane, this.aimPoint);
    if (!hit) return null;
    this.aimPoint.x = Math.max(-WORLD.halfW, Math.min(WORLD.halfW, this.aimPoint.x));
    this.aimPoint.z = Math.max(-WORLD.halfD, Math.min(WORLD.halfD, this.aimPoint.z));
    return this.aimPoint;
  }

  handleActions(inputState) {
    const player=this.player;
    if(inputState.mute) this.audio.toggleMute();
    if(inputState.switchWeapon){
      player.switchWeapon();
      this.audio.cue('swap');
      this.hud.showToast(['Kombo tangan · 3 klik','Fail · hayunan lebar','Pen · serangan pantas jarak jauh'][player.weaponIndex]);
    }
    if(inputState.order){
      if(player.orderTime>0) this.hud.showToast('Arahan Pengurus masih aktif');
      else if(!player.orders) this.hud.showToast('Jawab kes dengan betul untuk dapatkan satu arahan');
      else {
        player.orders--;
        player.orderTime=8;
        this.audio.cue('order');
        this.hud.showToast('Arahan Pengurus · serangan +50% selama 8 saat');
      }
    }
    player.pendingHits=Math.min(3,player.pendingHits+inputState.clicks);
    if ((player.pendingHits || inputState.attack) && player.canStamp()) {
      if(player.pendingHits) player.pendingHits--;
      this.player.useStamp();
      const result = this.zombies.damageInArc(
        this.player.position.x,
        this.player.position.z,
        this.player.yaw,
        player.weapon.range,
        player.weapon.arc,
        player.weapon.damage*player.boost,
      );
      this.stampRing.rotation.y=this.player.yaw;
      const {arc,range,color}=player.weapon;
      if(!this.attackShapes.has(arc)){
        this.attackShapes.set(arc,new THREE.RingGeometry(.92,1,48,1,-Math.PI/2-arc/2,arc));
      }
      this.attackRange=range;
      this.stampRing.geometry=this.attackShapes.get(arc);
      this.stampRing.material.color.setHex(player.orderTime>0 ? 0xd28aff : color);
      this.inkTrail.visible=player.weaponIndex===2;
      if(this.inkTrail.visible){
        this.inkTrail.material.color.copy(this.stampRing.material.color);
        this.inkTrail.position.copy(player.position);
        this.inkTrail.position.y=1.22;
        this.inkTrail.rotation.y=player.yaw;
        this.inkTrail.scale.z=range;
      }
      this.audio.strike(player.weaponIndex);
      this.input.pulse(85, result.hits ? 0.48 : 0.24);
      this.shake = Math.max(this.shake, result.hits ? 0.22 : 0.1);
      this.stampEffect = 0.22;
      if (result.kills > 0) {
        this.submissions += result.kills;
        this.streak += result.kills;
        this.bestStreak = Math.max(this.bestStreak, this.streak);
        this.audio.hit();
      }
    }

    if (inputState.aoe) {
      if (this.player.canAoe()) {
        this.player.useAoe();
        const result = this.zombies.damageInRadius(
          this.player.position.x,
          this.player.position.z,
          GAME.aoeRadius,
          GAME.aoeDamage*player.boost,
        );
        this.papers.burst(this.player.position.x, this.player.position.z, 22);
        this.audio.paperThrow();
        this.input.pulse(140, 0.55);
        this.aoeEffect = 0.5;
        this.shake = Math.max(this.shake, 0.32);
        if (result.kills > 0) {
          this.submissions += result.kills;
          this.streak += result.kills;
          this.bestStreak = Math.max(this.bestStreak, this.streak);
        }
      } else {
        this.hud.showToast(`Ribut Borang sedia dalam ${this.player.aoeCooldown.toFixed(1)}s`);
      }
    }

    if (inputState.checkpoint) {
      const nearest = this.world.nearestCheckpoint(this.player.position.x, this.player.position.z);
      if (nearest.checkpoint && nearest.distance < 2.15) {
        nearest.checkpoint.active = true;
        this.player.checkpoint = { x: nearest.checkpoint.x, z: nearest.checkpoint.z, label: nearest.checkpoint.label };
        this.player.checkpointArmed = true;
        this.player.heal(GAME.checkpointHeal);
        this.audio.checkpoint();
        this.hud.showToast(`${nearest.checkpoint.label} aktif · checkpoint disimpan`);
      } else {
        this.hud.showToast('Punch card terlalu jauh');
      }
    }
  }

  handleZombieEvents(events) {
    for (const event of events) {
      if (event.kind === 'player') {
        if (!this.benchmark.active && !this.testInvincible) {
          this.player.damage(event.amount, this.runTime);
          this.streak = 0;
          this.audio.damage();
          this.input.pulse(120, 0.7);
          this.shake = Math.max(this.shake, 0.24);
        }
      } else if (event.kind === 'asset') {
        this.world.damageAssetsNear(this.zombies.x[event.index], this.zombies.z[event.index], 1.4, event.amount);
      } else if (event.kind === 'evidence') {
        this.papers.evidence(event.x, event.z, this.player.position.x, this.player.position.z);
      }
    }
  }

  handlePaperEvents(events) {
    for (const event of events) {
      if (event.kind === 'player-hit' && !this.benchmark.active && !this.testInvincible) {
        this.player.damage(event.amount, this.runTime);
        this.streak = 0;
        this.audio.damage();
        this.shake = Math.max(this.shake, 0.18);
      }
    }
  }

  handlePickups(collected) {
    if(collected.length) this.audio.cue('pickup');
    for (const item of collected) {
      if (item.type === 0) {
        this.rescuedForms += 1;
        this.submissions += 1;
        this.streak += 1;
        this.bestStreak = Math.max(this.bestStreak, this.streak);
        this.hud.showToast('Rekod diselamatkan · +1 mata');
      } else if (item.type === 1) {
        const before=this.player.integrity;
        this.player.heal(10);
        this.hud.showToast('Minuman · HP +'+Math.round(this.player.integrity-before));
      } else {
        this.player.otCooldown = 0;
        this.player.aoeCooldown = Math.max(0, this.player.aoeCooldown - 3.5);
        this.hud.showToast('Kad OT · pecut sedia · masa tunggu R −3.5 s');
      }
    }
  }

  updateEffects(dt) {
    if (this.stampEffect > 0) {
      this.stampEffect = Math.max(0, this.stampEffect - dt);
      const n = 1 - this.stampEffect / 0.22;
      this.stampRing.position.x = this.player.position.x;
      this.stampRing.position.z = this.player.position.z;
      this.stampRing.scale.setScalar(.65 + (this.attackRange-.65)*n);
      this.inkTrail.material.opacity=1-n;
      this.stampRing.material.opacity = (1 - n) * 0.42;
    } else {
      this.inkTrail.visible=false;
      this.stampRing.material.opacity = 0;
    }

    if (this.aoeEffect > 0) {
      this.aoeEffect = Math.max(0, this.aoeEffect - dt);
      const n = 1 - this.aoeEffect / 0.5;
      this.aoeRing.position.x = this.player.position.x;
      this.aoeRing.position.z = this.player.position.z;
      this.aoeRing.scale.setScalar(1 + n * GAME.aoeRadius);
      this.aoeRing.material.opacity = (1 - n) * 0.34;
    } else {
      this.aoeRing.material.opacity = 0;
    }
  }

  updateCamera(dt) {
    const px = this.player.position.x;
    const pz = this.player.position.z;
    if(this.portrait && this.director.phase==='prelude'){
      const pan=Math.sin(this.runTime*.24);
      this.camera.position.set(px+.12+.2*pan,1.58,pz+1.52+.19*pan);
      this.camera.lookAt(px,1.425,pz);
      return;
    }
    const zoom=this.zoom;
    let height=2.05+9.95*zoom*zoom;
    // Keep a charging enemy visible above the player without overriding close-up zoom.
    const threat = 1 - THREE.MathUtils.smoothstep(this.nearestThreat ?? Infinity, 1.15, 3.3);
    height += 3.4 * threat * THREE.MathUtils.smoothstep(zoom, 0.08, 0.35) * (1 - zoom);
    // Lift the camera before the nearest desk or partition hides the player.
    for(const ob of this.world.obstacles){
      if(px<ob.minX-.34 || px>ob.maxX+.34 || ob.minZ<pz) continue;
      const gap=ob.minZ-pz;
      const lift=ob.tag==='counter'?2.6:4.6;
      height+=lift*(1-THREE.MathUtils.smoothstep(gap,.55,2.35))*(1-zoom);
    }
    const distance=3.35+6.65*zoom;
    this.camera.position.x = damp(this.camera.position.x, px, 10, dt);
    this.camera.position.y = damp(this.camera.position.y, height, 9, dt);
    this.camera.position.z = damp(this.camera.position.z, pz + distance, 9, dt);
    this.shake = Math.max(0, this.shake - dt * 1.8);
    const shakeX = this.shake ? Math.sin(performance.now() * 0.09) * this.shake * 0.12 : 0;
    const shakeZ = this.shake ? Math.cos(performance.now() * 0.11) * this.shake * 0.12 : 0;
    this.cameraTarget.set(px + shakeX, .99*(1-zoom), pz - 1.5*zoom + shakeZ);
    this.camera.lookAt(this.cameraTarget);
  }

  updatePerf(rawDt) {
    const ms = rawDt * 1000;
    this.perfSamples[this.perfIndex] = ms;
    this.perfIndex = (this.perfIndex + 1) % this.perfSamples.length;
    this.perfCount = Math.min(this.perfCount + 1, this.perfSamples.length);
    let total = 0;
    for (let i = 0; i < this.perfCount; i += 1) total += this.perfSamples[i];
    this.perf.ms = total / Math.max(1, this.perfCount);
    this.perf.fps = this.perf.ms > 0 ? 1000 / this.perf.ms : 0;

    if (this.benchmark.active && !this.benchmark.done) {
      const elapsed = performance.now() - this.benchmark.startMs;
      if (elapsed > 2000 && elapsed < 9000) this.benchmark.samples.push(ms);
      if (elapsed >= 9000 || this.benchmark.samples.length >= 420) this.finalizeBenchmark();
    }
  }

  finalizeBenchmark() {
    if (this.benchmark.done) return;
    this.benchmark.done = true;
    const sorted = [...this.benchmark.samples].sort((a, b) => a - b);
    const avg = sorted.reduce((a, b) => a + b, 0) / Math.max(1, sorted.length);
    const gl = this.renderer.getContext();
    let rendererName = 'unknown';
    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    if (debugInfo) rendererName = gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL);
    const verification = {
      ladder: 'horde-500',
      done: true,
      seed: this.seed,
      expectedZombies: this.benchmark.expectedCount,
      activeZombies: this.zombies.activeCount,
      frames: sorted.length,
      avgMs: Number(avg.toFixed(3)),
      fps: Number((1000 / Math.max(avg, 0.001)).toFixed(2)),
      p50Ms: Number(percentile(sorted, 50).toFixed(3)),
      p95Ms: Number(percentile(sorted, 95).toFixed(3)),
      drawCalls: this.renderer.info.render.calls,
      triangles: this.renderer.info.render.triangles,
      pixelRatio: this.renderer.getPixelRatio(),
      qualityLevel: this.qualityLevel,
      webgl2: this.renderer.capabilities.isWebGL2,
      rendererName,
      pickupLayoutHash: this.pickups.layoutHash,
      errors: runtimeErrors.slice(),
    };
    this.hud.setVerificationData(verification);
    console.log('SERAHAN_VERIFY', JSON.stringify(verification));
    this.publicState.verification = verification;
  }

  applyQualityLevel(level) {
    const ratios = [this.basePixelRatio, this.basePixelRatio * 0.82, this.basePixelRatio * 0.66, this.basePixelRatio * 0.52];
    this.qualityLevel = Math.max(0, Math.min(ratios.length - 1, level));
    this.qualityPixelRatio = Math.max(0.5, ratios[this.qualityLevel]);
    this.renderer.setPixelRatio(this.qualityPixelRatio);
    this.composer.setPixelRatio(this.qualityPixelRatio);
    this.renderer.setSize(innerWidth, innerHeight);
    this.composer.setSize(innerWidth, innerHeight);
    this.lastQualityChange = performance.now();
    console.info(`Kualiti adaptif: pixelRatio ${this.qualityPixelRatio.toFixed(2)}`);
  }

  updateAdaptiveQuality() {
    if (this.state !== 'playing' || this.perfCount < 70) return;
    if (this.perf.ms > 24 && performance.now() - this.lastQualityChange > 1600) {
      if (this.qualityLevel < 3) this.applyQualityLevel(this.qualityLevel + 1);
    }
  }

  updateMetrics() {
    const assetPart = (this.world.assetsSafeCount() / 4) * 32;
    const integrityPart = (this.player.integrity / GAME.playerIntegrity) * 48;
    const streakPart = Math.min(20, this.streak * 0.9 + this.rescuedForms * 0.35);
    this.compliance = Math.max(0, Math.min(100, assetPart + integrityPart + streakPart));
    this.submissionRate = this.submissions / Math.max(1 / 60, this.runTime / 60);
  }

  updatePublicState() {
    this.publicState.hp=this.player.integrity;
    this.publicState.weapon=this.player.weapon.name;
    this.publicState.orders=this.player.orders;
    this.publicState.boost=this.player.boost;
    this.publicState.casesReviewed=this.missions.done.size;
    this.publicState.state = this.state;
    this.publicState.seed = this.seed;
    this.publicState.fps = Number(this.perf.fps.toFixed(2));
    this.publicState.ms = Number(this.perf.ms.toFixed(3));
    this.publicState.zombies = this.zombies.activeCount;
    this.publicState.wave = this.director.waveIndex + 1;
    this.publicState.phase = this.director.phase;
    this.publicState.compliance = Number(this.compliance.toFixed(1));
    this.publicState.pickupLayoutHash = this.pickups.layoutHash;
    this.publicState.waveScheduleHash = this.director.scheduleHash;
    this.publicState.submissions = this.submissions;
    this.publicState.streak = this.streak;
    this.publicState.bossSeen = this.bossSeen;
    this.publicState.player.x = Number(this.player.position.x.toFixed(3));
    this.publicState.player.z = Number(this.player.position.z.toFixed(3));
    this.publicState.errors = runtimeErrors;
  }

  tick(timeMs) {
    const rawDt = this.lastTime ? Math.max(0.0001, (timeMs - this.lastTime) / 1000) : 1 / 60;
    const dt = Math.min(0.05, rawDt);
    this.lastTime = timeMs;
    const timeSec = timeMs / 1000;

    const inputState = this.input.update();

    if (this.state === 'menu') {
      if (this.menuDirty) {
        this.renderer.info.reset();
        this.composer.render();
        this.menuDirty = false;
      }
      this.updatePerf(rawDt);
      this.updatePublicState();
      return;
    }

    if (this.state === 'playing') {
      if(inputState.moveX || inputState.moveZ || inputState.attack || inputState.aimStickX || inputState.aimStickZ || this.director.phase!=='prelude') this.portrait=false;
      const aim=this.portrait ? null : this.computeAim(inputState);
      if(this.portrait) this.player.yaw=.08*Math.sin(this.runTime*1.28);
      this.player.update(dt, inputState, this.world, aim);
      this.handleActions(inputState);
      this.director.update(dt, this);

      const zombieEvents = this.zombies.update(dt, timeSec, this.player.position, this.world);
      this.handleZombieEvents(zombieEvents);
      const paperEvents = this.papers.update(dt, timeSec, this.player.position, WORLD.playerRadius);
      this.handlePaperEvents(paperEvents);
      const collected = this.pickups.update(dt, timeSec, this.player.position);
      this.handlePickups(collected);

      this.runTime += dt;
      this.updateMetrics();
      this.updateEffects(dt);
      this.world.update(timeSec);
      if (this.player.integrity <= 0 && !this.benchmark.active && !this.testInvincible) {
        if (this.player.checkpointArmed) {
          this.player.checkpointArmed = false;
          this.player.integrity = 42;
          this.player.position.set(this.player.checkpoint.x, 0, this.player.checkpoint.z);
          this.player.checkpoint = { x: 0, z: 10.5, label: 'Kaunter' };
          this.zombies.damageInRadius(this.player.position.x, this.player.position.z, 3.2, 999);
          this.hud.showToast('Punch card digunakan · serahan diselamatkan sekali');
          this.shake = Math.max(this.shake, 0.45);
        } else {
          this.finishRun(false);
        }
      }
      if (this.zombies.countsByType()[2] > 0) this.bossSeen = true;

      const nearest = this.zombies.nearestDistanceTo(this.player.position.x, this.player.position.z);
      this.nearestThreat = nearest;
      this.player.pointer.visible = nearest < 1.8;
      this.audio.updateHorde(this.zombies.activeCount, nearest, dt);
      this.hud.setPrelude(
        this.director.phase === 'prelude',
        this.director.phaseTimeMs,
        this.director.timing.preludeMs,
      );
    }

    this.updateCamera(dt);
    this.hud.update(this, timeMs);
    this.renderer.info.reset();
    this.composer.render();
    this.updatePerf(rawDt);
    this.updateAdaptiveQuality();
    this.updatePublicState();
  }
}

async function boot() {
  try {
    await Promise.race([
      document.fonts.ready,
      new Promise((resolve) => setTimeout(resolve, 1200)),
    ]);
  } catch {
    // Font fallback tetap sah.
  }
  new Game();
}

boot();
