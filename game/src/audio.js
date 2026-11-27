// audio.js — all sound is synthesized with WebAudio. No audio files,
// so the game ships zero assets and loads nothing over the network.
// Music: a jaunty A-minor-pentatonic loop (plucked melody + walking bass).
// SFX: gobble, jump, dash whoosh, corn chime, hit thud, alarm sting,
// stage fanfare, escape fanfare.

const MELODY = [0, 3, 5, 7, 10, 7, 5, 3, 0, 3, 5, 7, 12, 10, 7, 5];
const BASS = [0, 0, -4, -2, 0, 0, 5, 3];
const BASE_FREQ = 220;

export class GameAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.musicGain = null;
    this.muted = false;
    this.musicTimer = null;
    this.step = 0;
    this.started = false;
  }

  // Must be called from a user gesture (autoplay policy).
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.16;
      this.musicGain.connect(this.master);
    } catch (err) {
      this.ctx = null;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  note(freq, when, dur, type, vol, dest) {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, when);
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.exponentialRampToValueAtTime(vol, when + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    osc.connect(gain);
    gain.connect(dest || this.master);
    osc.start(when);
    osc.stop(when + dur + 0.05);
  }

  startMusic() {
    if (!this.ctx || this.musicTimer || this.muted) return;
    this.started = true;
    const beat = 60 / 132 / 2; // eighth notes at 132 bpm
    this.musicTimer = setInterval(() => {
      if (!this.ctx || this.muted) return;
      const now = this.ctx.currentTime + 0.05;
      const m = MELODY[this.step % MELODY.length];
      const b = BASS[Math.floor(this.step / 2) % BASS.length];
      this.note(BASE_FREQ * Math.pow(2, m / 12), now, beat * 0.9, 'triangle', 0.5, this.musicGain);
      if (this.step % 2 === 0) {
        this.note((BASE_FREQ / 2) * Math.pow(2, b / 12), now, beat * 1.8, 'sine', 0.7, this.musicGain);
      }
      this.step += 1;
    }, beat * 1000);
  }

  stopMusic() {
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  gobble() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < 4; i += 1) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(320, now + i * 0.09);
      osc.frequency.exponentialRampToValueAtTime(140, now + i * 0.09 + 0.07);
      gain.gain.setValueAtTime(0.0001, now + i * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.22, now + i * 0.09 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.09 + 0.08);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now + i * 0.09);
      osc.stop(now + i * 0.09 + 0.1);
    }
  }

  jump() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.14);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.25, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  dash() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const len = 0.22;
    const buf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * len), this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(500, now);
    filter.frequency.exponentialRampToValueAtTime(2400, now + len);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + len);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(now);
  }

  coin(golden) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    this.note(golden ? 1320 : 990, now, 0.1, 'sine', 0.3);
    this.note(golden ? 1760 : 1320, now + 0.07, 0.16, 'sine', 0.3);
  }

  hit() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    this.note(90, now, 0.25, 'sine', 0.5);
    const len = 0.15;
    const buf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * len), this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.4, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + len);
    src.connect(gain);
    gain.connect(this.master);
    src.start(now);
  }

  // Two distinct threat cues: 'close' is the lunge sting, 'spotted'
  // is a single rising blip when the farmer notices the turkey.
  alarm(kind) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    if (kind === 'spotted') {
      this.note(520, now, 0.1, 'square', 0.12);
      this.note(780, now + 0.11, 0.14, 'square', 0.12);
      return;
    }
    this.note(660, now, 0.12, 'square', 0.14);
    this.note(520, now + 0.13, 0.12, 'square', 0.14);
    this.note(660, now + 0.26, 0.12, 'square', 0.14);
  }

  fanfare(win) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const seq = win ? [0, 4, 7, 12, 16, 19, 24] : [0, 3, 7, 10];
    seq.forEach((semi, i) => {
      this.note(BASE_FREQ * 2 * Math.pow(2, semi / 12), now + i * 0.11, 0.3, 'triangle', 0.3);
    });
  }
}
