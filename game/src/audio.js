// audio.js: synthesized sound. One job: WebAudio engine hum, pickup,
// boost, hit, countdown and fanfare with no audio files at all.

export class KartAudio {
  constructor() {
    this.ctx = null; this.muted = false; this.engine = null; this.engineGain = null;
  }

  // Browsers only allow audio after a user gesture, so start on first click/key.
  ensureStarted() {
    if (this.ctx) { if (this.ctx.state === "suspended") this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain(); this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    this.engine = this.ctx.createOscillator(); this.engine.type = "sawtooth";
    const filter = this.ctx.createBiquadFilter(); filter.type = "lowpass"; filter.frequency.value = 900;
    this.engineGain = this.ctx.createGain(); this.engineGain.gain.value = 0;
    this.engine.connect(filter).connect(this.engineGain).connect(this.master);
    this.engine.start();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  setEngine(speedRatio, drifting) {
    if (!this.ctx || !this.engine) return;
    const t = this.ctx.currentTime;
    this.engine.frequency.setTargetAtTime(55 + Math.abs(speedRatio) * 165 + (drifting ? 22 : 0), t, 0.06);
    this.engineGain.gain.setTargetAtTime(Math.min(0.16, 0.03 + Math.abs(speedRatio) * 0.13), t, 0.09);
  }

  tone(freq, dur, type = "sine", vol = 0.22, slideTo = null, delay = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator(), gain = this.ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain).connect(this.master);
    osc.start(t); osc.stop(t + dur + 0.02);
  }

  noise(dur, vol = 0.18, delay = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource(); src.buffer = buffer;
    const gain = this.ctx.createGain(); gain.gain.value = vol;
    const filter = this.ctx.createBiquadFilter(); filter.type = "bandpass"; filter.frequency.value = 1400;
    src.connect(filter).connect(gain).connect(this.master);
    src.start(t);
  }

  pickup() { this.tone(880, 0.12, "triangle", 0.25); this.tone(1318, 0.18, "triangle", 0.25, null, 0.08); }
  boost() { this.noise(0.45, 0.2); this.tone(300, 0.45, "sawtooth", 0.1, 980); }
  hit() { this.noise(0.3, 0.28); this.tone(220, 0.35, "square", 0.16, 70); }
  rocketLaunch() { this.noise(0.6, 0.16); this.tone(500, 0.6, "sawtooth", 0.07, 1500); }
  countdownBeep(final) { this.tone(final ? 1046 : 587, final ? 0.55 : 0.22, "square", 0.2); }
  lapJingle() { [784, 988, 1175].forEach((f, i) => this.tone(f, 0.16, "triangle", 0.22, null, i * 0.11)); }
  fanfare() {
    [523, 659, 784, 1046, 784, 1046].forEach((f, i) =>
      this.tone(f, i === 5 ? 0.7 : 0.2, "triangle", 0.26, null, i * 0.16));
  }
}
