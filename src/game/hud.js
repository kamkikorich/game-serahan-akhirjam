import { PRELUDE_LINES, WORLD, ZOMBIE_TYPE } from './config.js';
import { At } from '../core/timeline.js';

function fmtInt(value) {
  return String(Math.max(0, Math.round(value)));
}

export class HUD {
  constructor() {
    this.el = {
      hud: document.getElementById('hud'),
      waveKicker: document.getElementById('wave-kicker'),
      waveTitle: document.getElementById('wave-title'),
      seedButton: document.getElementById('seed-button'),
      seedValue: document.getElementById('seed-value'),
      fpsValue: document.getElementById('fps-value'),
      frameMs: document.getElementById('frame-ms'),
      prelude: document.getElementById('prelude'),
      dialogueLine: document.getElementById('dialogue-line'),
      preludeBar: document.getElementById('prelude-bar'),
      preludeCount: document.getElementById('prelude-count'),
      skipPrelude: document.getElementById('skip-prelude'),
      announcement: document.getElementById('announcement'),
      announcementText: document.getElementById('announcement-text'),
      modePill: document.getElementById('mode-pill'),
      compliance: document.getElementById('compliance-value'),
      rate: document.getElementById('rate-value'),
      hpFill: document.getElementById('hp-fill'),
      vitals: document.getElementById('vitals'),
      healthLabel: document.getElementById('health-label'),
      weapon: document.getElementById('weapon-state'),
      order: document.getElementById('order-state'),
      sound: document.getElementById('sound-state'),
      assistEsub: document.getElementById('assist-esub'),
      assistOt: document.getElementById('assist-ot'),
      assistCheckpoint: document.getElementById('assist-checkpoint'),
      zoneLabel: document.getElementById('zone-label'),
      minimap: document.getElementById('minimap'),
      toast: document.getElementById('toast'),
      menuOverlay: document.getElementById('menu-overlay'),
      gameoverOverlay: document.getElementById('gameover-overlay'),
      gameoverKicker: document.getElementById('gameover-kicker'),
      gameoverTitle: document.getElementById('gameover-title'),
      gameoverCopy: document.getElementById('gameover-copy'),
      statSubmissions: document.getElementById('stat-submissions'),
      statStreak: document.getElementById('stat-streak'),
      statAssets: document.getElementById('stat-assets'),
      startButton: document.getElementById('start-button'),
      restartButton: document.getElementById('restart-button'),
      verificationData: document.getElementById('verification-data'),
    };
    this.mapCtx = this.el.minimap.getContext('2d');
    this.lastTextUpdate = 0;
    this.toastTimer = 0;
    this.menuOpen = true;
    this.gameoverOpen = false;
    this.syncOverlayInert();

  }

  bind({ onStart, onRestart, onSkipPrelude }) {
    this.el.startButton.addEventListener('click', onStart);
    this.el.restartButton.addEventListener('click', onRestart);
    this.el.skipPrelude.addEventListener('click', onSkipPrelude);
    this.el.seedButton.addEventListener('click', async () => {
      const seed = this.el.seedValue.textContent.trim();
      try {
        await navigator.clipboard.writeText(seed);
        this.showToast(`Seed ${seed} disalin`);
      } catch {
        const area = document.createElement('textarea');
        area.value = seed;
        document.body.appendChild(area);
        area.select();
        document.execCommand('copy');
        area.remove();
        this.showToast(`Seed ${seed} disalin`);
      }
    });
  }

  setSeed(seed) {
    this.el.seedValue.textContent = String(seed >>> 0);
  }

  syncOverlayInert() {
    const overlayOpen = this.menuOpen || this.gameoverOpen;
    this.el.hud.inert = overlayOpen;
    this.el.menuOverlay.inert = !this.menuOpen;
    this.el.gameoverOverlay.inert = !this.gameoverOpen;
  }

  showMenu(show) {
    this.menuOpen = show;
    this.el.menuOverlay.classList.toggle('is-hidden', !show);
    this.el.menuOverlay.setAttribute('aria-hidden', show ? 'false' : 'true');
    this.syncOverlayInert();
    if (show) setTimeout(() => this.el.startButton.focus(), 80);
  }

  showGameOver(show, stats = null, victory = false) {
    this.gameoverOpen = show;
    this.el.gameoverOverlay.classList.toggle('is-hidden', !show);
    this.el.gameoverOverlay.setAttribute('aria-hidden', show ? 'false' : 'true');
    this.syncOverlayInert();
    if (show) setTimeout(() => this.el.restartButton.focus(), 80);
    if (!show || !stats) return;
    this.el.gameoverKicker.textContent = victory ? 'Laporan operasi · KNG / 01' : 'Laporan sementara · KNG / 01';
    this.el.gameoverTitle.textContent = victory ? 'Serahan Diterima' : 'Fail Tertunggak';
    this.el.gameoverCopy.textContent = victory
      ? (stats.reviewed===6 ? 'Enam fail disemak. Rekod yang tepat dan tindakan susulan membantu menjaga hak pekerja.' : 'Anda bertahan enam gelombang. Masih ada fail yang belum disemak. Baca ulasan dan cuba lengkapkan keenam-enam kes.')
      : 'Operasi terhenti. Semak ulasan kes sebelum mencuba semula.';
    this.el.statSubmissions.textContent = fmtInt(stats.submissions);
    this.el.statStreak.textContent = fmtInt(stats.bestStreak);
    this.el.statAssets.textContent = `${stats.assetsSafe}/4`;
  }

  setPrelude(visible, phaseTimeMs = 0, durationMs = 24000) {
    this.el.prelude.classList.toggle('is-hidden', !visible);
    this.el.prelude.inert = !visible;
    if (!visible) return;
    const hit = At(PRELUDE_LINES, phaseTimeMs);
    if (hit) this.el.dialogueLine.textContent = hit.item.text;
    const remaining = Math.max(0, (durationMs - phaseTimeMs) / 1000);
    this.el.preludeCount.textContent = remaining.toFixed(1);
    this.el.preludeBar.style.width = `${Math.min(100, (phaseTimeMs / durationMs) * 100)}%`;
  }

  showToast(text) {
    clearTimeout(this.toastTimer);
    this.el.toast.textContent = text;
    this.el.toast.classList.add('is-visible');
    this.toastTimer = setTimeout(() => this.el.toast.classList.remove('is-visible'), 1900);
  }

  update(game, timeMs) {
    this.drawMinimap(game);
    const director = game.director;
    const ann = director.getAnnouncement();
    this.el.announcement.style.opacity = ann.alpha.toFixed(3);
    if (ann.text) this.el.announcementText.textContent = ann.text;

    if (timeMs - this.lastTextUpdate < 100) return;
    this.lastTextUpdate = timeMs;

    this.el.waveKicker.textContent = director.phaseLabel();
    this.el.waveTitle.textContent = director.currentWaveName();
    this.el.fpsValue.textContent = game.perf.fps ? game.perf.fps.toFixed(0) : '—';
    this.el.frameMs.textContent = game.perf.ms ? `${game.perf.ms.toFixed(2)} ms` : '— ms';
    this.el.compliance.textContent = fmtInt(game.player.integrity);
    this.el.rate.textContent = game.submissionRate.toFixed(1);

    const p=game.player;
    const health=Math.max(0,p.integrity);
    this.el.hpFill.style.width=health+'%';
    this.el.vitals.classList.toggle('critical',health<=30);
    this.el.vitals.classList.toggle('wounded',health>30 && health<=60);
    this.el.healthLabel.textContent=health<=30 ? '♥ Kritikal' : '♥ Kesihatan';
    this.el.weapon.textContent=p.weapon.name+' · '+['Kombo','Hayunan lebar','Jarak jauh'][p.weaponIndex]+' · '+p.weapon.damage*p.boost;
    this.el.order.textContent=p.orderTime>0 ? 'Kuasa +50% · '+p.orderTime.toFixed(1)+' s'
      : p.orders ? 'Arahan Pengurus ×'+p.orders : 'Jawab kes untuk cas';
    this.el.order.classList.toggle('charged',p.orderTime>0);
    this.el.sound.textContent=game.audio.muted?'M · Senyap':'M · Bunyi hidup';

    const overtime = game.player.otTime > 0 || director.waveIndex === 5;
    this.el.modePill.textContent = overtime ? 'OT' : 'MISI';
    this.el.assistEsub.classList.toggle('is-active',game.player.canAoe());
    this.el.assistEsub.textContent=game.player.canAoe()?'R · Ribut Borang sedia':'R · '+game.player.aoeCooldown.toFixed(1)+'s';
    this.el.assistOt.classList.toggle('is-active', game.player.otTime > 0 || game.player.otCooldown <= 0);
    this.el.assistOt.textContent = game.player.otTime > 0
      ? `OT: ${game.player.otTime.toFixed(1)}s`
      : (game.player.otCooldown > 0 ? `OT: ${game.player.otCooldown.toFixed(1)}s` : 'OT: SEDIA');
    this.el.assistCheckpoint.classList.toggle('is-active', game.player.checkpoint.label !== 'Kaunter');
    this.el.assistCheckpoint.textContent = `PUNCH: ${game.player.checkpoint.label.toUpperCase()}`;
    this.el.zoneLabel.textContent = game.world.zoneNameFor(game.player.position.x, game.player.position.z);
  }

  drawMinimap(game) {
    const ctx = this.mapCtx;
    const w = this.el.minimap.width;
    const h = this.el.minimap.height;
    const scale = Math.min((w - 24) / WORLD.width, (h - 24) / WORLD.depth);
    const mx = (x) => w / 2 + x * scale;
    const my = (z) => h / 2 + z * scale;

    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(255,255,255,.16)';
    ctx.lineWidth = 1;
    ctx.strokeRect(mx(-WORLD.halfW), my(-WORLD.halfD), WORLD.width * scale, WORLD.depth * scale);

    ctx.fillStyle = 'rgba(255,255,255,.09)';
    for (const ob of game.world.obstacles) {
      if (ob.tag !== 'desk' && ob.tag !== 'asset' && ob.tag !== 'counter') continue;
      ctx.fillRect(mx(ob.x - ob.w / 2), my(ob.z - ob.d / 2), ob.w * scale, ob.d * scale);
    }

    for (const asset of game.world.assets) {
      ctx.fillStyle = asset.health > 45 ? 'rgba(255,191,49,.7)' : 'rgba(255,252,240,.26)';
      ctx.fillRect(mx(asset.x) - 2.5, my(asset.z) - 2.5, 5, 5);
    }

    for (const cp of game.world.checkpoints) {
      ctx.strokeStyle = cp.active ? '#ffbf31' : 'rgba(255,255,255,.24)';
      ctx.beginPath();
      ctx.arc(mx(cp.x), my(cp.z), cp.active ? 4 : 3, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = '#ffbf31';
    for (let i = 0; i < game.zombies.max; i += 1) {
      if (game.zombies.active[i] !== 1) continue;
      const boss = game.zombies.type[i] === ZOMBIE_TYPE.AUDITOR;
      ctx.beginPath();
      ctx.arc(mx(game.zombies.x[i]), my(game.zombies.z[i]), boss ? 3.4 : 1.55, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#f9fbfc';
    ctx.beginPath();
    ctx.arc(mx(game.player.position.x), my(game.player.position.z), 4.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,181,18,.38)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(mx(game.player.position.x), my(game.player.position.z), 8, 0, Math.PI * 2);
    ctx.stroke();
  }

  setVerificationData(data) {
    this.el.verificationData.textContent = JSON.stringify(data, null, 2);
  }
}

