import { FAST_TIMING, TIMING, WAVES } from './config.js';
import { Re } from '../core/timeline.js';
import { hashWaveSchedule } from './zombies.js';

export class WaveDirector {
  constructor(fast = false) {
    this.timing = fast ? FAST_TIMING : TIMING;
    this.reset(1);
  }

  reset(seed) {
    this.seed = seed >>> 0;
    this.phase = 'idle';
    this.waveIndex = -1;
    this.phaseTimeMs = 0;
    this.waveTimeMs = 0;
    this.runTimeMs = 0;
    this.schedule = [];
    this.scheduleHash = 0;
    this.spawnCursor = 0;
    this.completedWaves = 0;
  }

  start(seed) {
    this.reset(seed);
    this.phase = 'prelude';
    this.phaseTimeMs = 0;
  }

  skipPrelude(game) {
    if (this.phase !== 'prelude') return;
    this.startWave(0, game);
  }

  startWave(index, game) {
    this.phase = 'wave';
    this.waveIndex = index;
    this.waveTimeMs = 0;
    this.phaseTimeMs = 0;
    this.spawnCursor = 0;
    this.schedule = game.zombies.buildWaveSchedule(index, this.seed, this.timing.waveMs);
    this.scheduleHash = hashWaveSchedule(this.schedule);
    game.onWaveStart(index);
  }

  update(dt, game) {
    if (this.phase === 'idle' || this.phase === 'ended' || this.phase === 'benchmark') return;
    const dtMs = dt * 1000;
    this.runTimeMs += dtMs;

    if (this.phase === 'prelude') {
      this.phaseTimeMs += dtMs;
      if (this.phaseTimeMs >= this.timing.preludeMs) this.startWave(0, game);
      return;
    }

    if (this.phase === 'wave') {
      this.waveTimeMs += dtMs;
      const waveTimeSec = this.waveTimeMs / 1000;
      while (this.spawnCursor < this.schedule.length && this.schedule[this.spawnCursor].time <= waveTimeSec) {
        game.zombies.spawn(this.schedule[this.spawnCursor]);
        this.spawnCursor += 1;
      }
      if (this.waveTimeMs >= this.timing.waveMs) {
        game.zombies.retireAll();
        this.completedWaves = Math.max(this.completedWaves, this.waveIndex + 1);
        if (this.waveIndex >= WAVES.length - 1) {
          this.phase = 'ended';
          game.finishRun(true);
        } else {
          this.phase = 'rest';
          this.phaseTimeMs = 0;
          game.onWaveRest(this.waveIndex);
        }
      }
      return;
    }

    if (this.phase === 'rest') {
      this.phaseTimeMs += dtMs;
      if (this.phaseTimeMs >= this.timing.restMs) this.startWave(this.waveIndex + 1, game);
    }
  }

  currentWaveName() {
    if (this.phase === 'prelude') return 'MISI LINDUNGI PEKERJA';
    if (this.phase === 'rest') return 'REHAT · SEMAK FAIL';
    if (this.phase === 'benchmark') return 'UJIAN PRESTASI — HORDE 500';
    if (this.phase === 'sandbox') return 'UJIAN SATU ZOMBIE';
    if (this.waveIndex >= 0) return WAVES[this.waveIndex].name;
    return 'MENUNGGU SERAHAN';
  }

  phaseLabel() {
    if (this.phase === 'wave') return `Kes ${this.waveIndex + 1}/6 · ${Math.ceil((this.timing.waveMs-this.waveTimeMs)/1000)}s`;
    if (this.phase === 'prelude') return 'Pra-gelombang';
    if (this.phase === 'rest') return 'Rehat 20 saat';
    if (this.phase === 'benchmark') return 'Ujian prestasi';
    if (this.phase === 'sandbox') return 'Sandbox verifikasi';
    return 'Mod serahan';
  }

  getAnnouncement() {
    if (this.phase === 'wave' && this.waveIndex >= 0) {
      const wave = WAVES[this.waveIndex];
      const fadeEnd = Math.min(2920, this.timing.waveMs * 0.42);
      return {
        text: wave.name,
        alpha: Re(0, 420, fadeEnd - 420, fadeEnd, this.waveTimeMs),
      };
    }
    if (this.phase === 'rest') {
      return {
        text: `REHAT · ${Math.max(0, (this.timing.restMs - this.phaseTimeMs) / 1000).toFixed(0)}s`,
        alpha: Re(0, 420, this.timing.restMs - 420, this.timing.restMs, this.phaseTimeMs) * 0.82,
      };
    }
    if (this.phase === 'benchmark') {
      return { text: 'HORDE 500 · UKUR PRESTASI', alpha: 0.55 };
    }
    return { text: '', alpha: 0 };
  }
}
