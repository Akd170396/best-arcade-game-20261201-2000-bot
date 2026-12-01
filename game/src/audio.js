// All sound is synthesized with WebAudio — no audio files, no network.
// A tiny synth: short oscillator blips and filtered noise bursts, with a
// quiet two-note ambient pad that drifts under the menu and the game.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.padTimer = 0;
    this.padOn = false;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.35;
    this.master.connect(this.ctx.destination);
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.35;
  }

  blip(freqA, freqB, dur, type, vol, when = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqA, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqB), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise(dur, vol, filterFreq) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = this.ctx.createGain();
    gain.gain.value = vol;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(t0);
  }

  shoot() { this.blip(920, 240, 0.09, 'square', 0.10); }
  enemyDie() {
    this.noise(0.22, 0.22, 900);
    this.blip(320, 60, 0.22, 'sawtooth', 0.12);
  }
  playerHit() {
    this.noise(0.4, 0.3, 500);
    this.blip(220, 40, 0.4, 'sawtooth', 0.2);
  }
  pickup(combo) {
    const base = 520 * Math.pow(1.059, Math.min(combo, 12));
    this.blip(base, base * 1.5, 0.12, 'sine', 0.16);
    this.blip(base * 2, base * 2.4, 0.1, 'sine', 0.07, 0.03);
  }
  dangerPickup(combo) {
    this.pickup(combo);
    this.blip(1040, 1560, 0.14, 'triangle', 0.12, 0.05);
  }
  powerup() {
    this.blip(440, 880, 0.18, 'triangle', 0.16);
    this.blip(660, 1320, 0.18, 'triangle', 0.12, 0.08);
  }
  waveStart() {
    this.blip(196, 392, 0.35, 'triangle', 0.16);
    this.blip(294, 587, 0.35, 'triangle', 0.1, 0.1);
  }
  gameOver() {
    this.blip(392, 392, 0.25, 'triangle', 0.16);
    this.blip(311, 311, 0.25, 'triangle', 0.16, 0.22);
    this.blip(233, 180, 0.6, 'triangle', 0.16, 0.44);
  }
  click() { this.blip(700, 900, 0.06, 'sine', 0.1); }

  // A slow two-note pad, one chord every few seconds, only while playing.
  update(dt, active) {
    if (!this.ctx || this.muted) return;
    this.padTimer -= dt;
    if (this.padTimer <= 0) {
      this.padTimer = active ? 2.8 : 5.0;
      const root = active ? 110 : 98;
      this.blip(root, root, 2.4, 'sine', 0.035);
      this.blip(root * 1.5, root * 1.5, 2.4, 'sine', 0.025);
    }
  }
}
