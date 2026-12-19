export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.hordeGain = null;
    this.hordeOscA = null;
    this.hordeOscB = null;
    this.hordeFilter = null;
    this.ambientGain = null;
    this.enabled = false;
  }

  async start() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') await this.ctx.resume().catch(() => {});
      return;
    }

    const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextCtor) return;
    this.ctx = new AudioContextCtor();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.24;
    this.master.connect(this.ctx.destination);
    this.createHordeVoice();
    this.createAmbientBed();
    this.enabled = true;
    if (this.ctx.state === 'suspended') await this.ctx.resume().catch(() => {});
  }

  createHordeVoice() {
    const ctx = this.ctx;
    const shaper = ctx.createWaveShaper();
    const curve = new Float32Array(256);
    for (let i = 0; i < curve.length; i += 1) {
      const x = (i / (curve.length - 1)) * 2 - 1;
      curve[i] = Math.tanh(x * 3.8);
    }
    shaper.curve = curve;

    this.hordeFilter = ctx.createBiquadFilter();
    this.hordeFilter.type = 'lowpass';
    this.hordeFilter.frequency.value = 180;
    this.hordeFilter.Q.value = 5;

    this.hordeGain = ctx.createGain();
    this.hordeGain.gain.value = 0;

    this.hordeOscA = ctx.createOscillator();
    this.hordeOscA.type = 'sawtooth';
    this.hordeOscA.frequency.value = 43;
    this.hordeOscB = ctx.createOscillator();
    this.hordeOscB.type = 'triangle';
    this.hordeOscB.frequency.value = 29;
    this.hordeOscB.detune.value = -11;

    this.hordeOscA.connect(shaper);
    this.hordeOscB.connect(shaper);
    shaper.connect(this.hordeFilter);
    this.hordeFilter.connect(this.hordeGain);
    this.hordeGain.connect(this.master);
    this.hordeOscA.start();
    this.hordeOscB.start();
  }

  createAmbientBed() {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    osc.type = 'sine';
    osc.frequency.value = 55;
    filter.type = 'lowpass';
    filter.frequency.value = 130;
    gain.gain.value = 0.018;
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    osc.start();
    this.ambientGain = gain;
  }

  noiseBuffer(duration = 0.2) {
    const length = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  burst({ duration = 0.12, frequency = 900, gain = 0.24, type = 'bandpass', slide = 0.45 }) {
    if (!this.ctx || !this.enabled) return;
    const ctx = this.ctx;
    const source = ctx.createBufferSource();
    source.buffer = this.noiseBuffer(duration);
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(frequency, ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, frequency * slide), ctx.currentTime + duration);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.0001, ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(gain, ctx.currentTime + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
    source.connect(filter);
    filter.connect(amp);
    amp.connect(this.master);
    source.start();
    source.stop(ctx.currentTime + duration + 0.02);
  }

  stamp() {
    this.burst({ duration: 0.13, frequency: 760, gain: 0.32, type: 'bandpass', slide: 0.28 });
    if (!this.ctx || !this.enabled) return;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(54, this.ctx.currentTime + 0.11);
    amp.gain.setValueAtTime(0.18, this.ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + 0.12);
    osc.connect(amp);
    amp.connect(this.master);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.13);
  }

  paperThrow() {
    this.burst({ duration: 0.24, frequency: 2100, gain: 0.15, type: 'highpass', slide: 0.5 });
  }

  hit() {
    this.burst({ duration: 0.09, frequency: 420, gain: 0.16, type: 'lowpass', slide: 0.6 });
  }

  checkpoint() {
    if (!this.ctx || !this.enabled) return;
    for (const [i, freq] of [392, 494, 587].entries()) {
      const osc = this.ctx.createOscillator();
      const amp = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      const at = this.ctx.currentTime + i * 0.07;
      amp.gain.setValueAtTime(0.0001, at);
      amp.gain.exponentialRampToValueAtTime(0.07, at + 0.018);
      amp.gain.exponentialRampToValueAtTime(0.0001, at + 0.24);
      osc.connect(amp);
      amp.connect(this.master);
      osc.start(at);
      osc.stop(at + 0.28);
    }
  }

  damage() {
    this.burst({ duration: 0.2, frequency: 180, gain: 0.2, type: 'lowpass', slide: 0.35 });
  }

  updateHorde(count, nearestDistance, dt) {
    if (!this.ctx || !this.enabled) return;
    const proximity = Math.max(0, 1 - Math.min(22, nearestDistance) / 22);
    const density = Math.min(1, count / 220);
    const target = Math.min(0.18, density * 0.12 + proximity * 0.08);
    const freq = 36 + density * 28 + proximity * 15;
    const filterFreq = 130 + proximity * 260 + density * 120;
    const t = this.ctx.currentTime;
    const smoothing = Math.max(0.03, dt * 2);
    this.hordeGain.gain.setTargetAtTime(target, t, smoothing);
    this.hordeOscA.frequency.setTargetAtTime(freq, t, smoothing);
    this.hordeOscB.frequency.setTargetAtTime(freq * 0.67, t, smoothing);
    this.hordeFilter.frequency.setTargetAtTime(filterFreq, t, smoothing);
  }
}
