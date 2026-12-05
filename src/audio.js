// All sound is synthesized live with WebAudio — boings, chimes, honks and
// a bouncy little circus-waltz. Nothing to download, everything to tweak.
//
// Every method is safe to call before init(); the browser only lets us make
// noise after the first tap or keypress, so we stay polite until then.

const NOTES = { C: 261.63, D: 293.66, E: 329.63, F: 349.23, G: 392.0, A: 440.0, B: 493.88 };
const n = (name, oct = 0) => NOTES[name] * Math.pow(2, oct);

// A happy 4-bar loop in C major. Steps are 8th notes.
const MELODY = [
  n('E', 1), null, n('G', 1), n('A', 1), n('G', 1), null, n('E', 1), n('C', 2),
  n('D', 2), n('E', 2), n('G', 2), null, n('E', 2), n('D', 2), n('C', 2), null,
  n('A', 1), n('C', 2), n('B', 1), n('D', 2), n('C', 2), n('A', 1), n('G', 1), n('E', 1),
  n('F', 1), n('G', 1), n('A', 1), n('G', 1), n('E', 1), null, n('C', 2), null,
];
const BASS = [
  'C', null, 'G', null, 'C', null, 'G', null,
  'A', null, 'E', null, 'A', null, 'E', null,
  'F', null, 'C', null, 'F', null, 'C', null,
  'G', null, 'D', null, 'G', null, 'C', null,
];

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.muted = localStorage.getItem('twinkle-muted') === '1';
    this.musicTimer = null;
    this.step = 0;
    this.nextTime = 0;
    this.engineNodes = null;
  }

  get ready() { return !!this.ctx && this.ctx.state === 'running'; }

  // Must be called from a user gesture (click / keydown / touch).
  init() {
    if (this.ctx) { this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.9;
    this.master.connect(this.ctx.destination);

    this.sfxBus = this.ctx.createGain(); this.sfxBus.gain.value = 1; this.sfxBus.connect(this.master);
    this.musicBus = this.ctx.createGain(); this.musicBus.gain.value = 0.5; this.musicBus.connect(this.master);

    // Shared noise buffer for whooshes and hats.
    const len = this.ctx.sampleRate * 1;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuf = buf;
  }

  setMuted(m) {
    this.muted = m;
    localStorage.setItem('twinkle-muted', m ? '1' : '0');
    if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.9, this.ctx.currentTime, 0.02);
  }

  toggleMute() { this.setMuted(!this.muted); return this.muted; }

  // --- primitive voices -----------------------------------------------------
  tone({ freq = 440, dur = 0.2, type = 'sine', gain = 0.2, when = 0, slideTo = null, bus = null }) {
    if (!this.ready) return;
    const t = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(bus || this.sfxBus);
    osc.start(t); osc.stop(t + dur + 0.05);
  }

  noise({ dur = 0.2, gain = 0.2, when = 0, freq = 1000, q = 1, sweepTo = null, type = 'bandpass', bus = null }) {
    if (!this.ready) return;
    const t = this.ctx.currentTime + when;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf; src.loop = true;
    const filt = this.ctx.createBiquadFilter();
    filt.type = type; filt.frequency.setValueAtTime(freq, t); filt.Q.value = q;
    if (sweepTo) filt.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filt).connect(g).connect(bus || this.sfxBus);
    src.start(t); src.stop(t + dur + 0.05);
  }

  // --- game sounds ----------------------------------------------------------
  countdownTick() { this.tone({ freq: 523.25, dur: 0.18, type: 'triangle', gain: 0.35 }); }

  go() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
      this.tone({ freq: f, dur: 0.5, type: 'triangle', gain: 0.3, when: i * 0.02 }));
    this.noise({ dur: 0.4, gain: 0.15, freq: 3000, sweepTo: 300 });
  }

  star() {
    const scale = [n('E', 2), n('G', 2), n('A', 2), n('C', 3), n('D', 3), n('E', 3)];
    const f = scale[Math.floor(Math.random() * scale.length)];
    this.tone({ freq: f, dur: 0.25, type: 'sine', gain: 0.28 });
    this.tone({ freq: f * 2, dur: 0.3, type: 'sine', gain: 0.12, when: 0.03 });
  }

  horn() {
    this.tone({ freq: 659.25, dur: 0.14, type: 'square', gain: 0.16 });
    this.tone({ freq: 880, dur: 0.2, type: 'square', gain: 0.16, when: 0.16 });
  }

  boing() {
    this.tone({ freq: 320, dur: 0.3, type: 'sine', gain: 0.3, slideTo: 90 });
  }

  squeak() {
    this.tone({ freq: 900, dur: 0.12, type: 'sine', gain: 0.2, slideTo: 1500 });
  }

  whoosh() {
    this.noise({ dur: 0.55, gain: 0.25, freq: 400, sweepTo: 4000, q: 0.8 });
    this.tone({ freq: 200, dur: 0.4, type: 'sawtooth', gain: 0.08, slideTo: 600 });
  }

  hop() {
    this.tone({ freq: 400, dur: 0.15, type: 'sine', gain: 0.2, slideTo: 800 });
  }

  lap() {
    [n('C', 2), n('E', 2), n('G', 2), n('C', 3)].forEach((f, i) =>
      this.tone({ freq: f, dur: 0.22, type: 'triangle', gain: 0.25, when: i * 0.09 }));
  }

  fanfare() {
    const seq = [
      [n('C', 2), 0], [n('E', 2), 0.12], [n('G', 2), 0.24], [n('C', 3), 0.36],
      [n('G', 2), 0.6], [n('C', 3), 0.72], [n('E', 3), 0.84], [n('G', 3), 0.96], [n('C', 4), 1.2],
    ];
    for (const [f, w] of seq) {
      this.tone({ freq: f, dur: 0.4, type: 'triangle', gain: 0.28, when: w });
      this.tone({ freq: f * 2, dur: 0.3, type: 'sine', gain: 0.1, when: w });
    }
    this.noise({ dur: 1.2, gain: 0.06, freq: 6000, when: 0.9 });
  }

  giggle() {
    for (let i = 0; i < 5; i++)
      this.tone({ freq: 700 + i * 90, dur: 0.07, type: 'sine', gain: 0.12, when: i * 0.07 });
  }

  // --- engine hum -----------------------------------------------------------
  engineStart() {
    if (!this.ready || this.engineNodes) return;
    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filt = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth'; osc2.type = 'square';
    osc.frequency.value = 55; osc2.frequency.value = 55 * 1.01;
    filt.type = 'lowpass'; filt.frequency.value = 300; filt.Q.value = 2;
    g.gain.value = 0;
    osc.connect(filt); osc2.connect(filt);
    filt.connect(g).connect(this.sfxBus);
    osc.start(); osc2.start();
    this.engineNodes = { osc, osc2, filt, g };
  }

  engineSet(speed01) {
    if (!this.ready || !this.engineNodes) return;
    const { osc, osc2, filt, g } = this.engineNodes;
    const t = this.ctx.currentTime;
    const f = 50 + speed01 * 130;
    osc.frequency.setTargetAtTime(f, t, 0.08);
    osc2.frequency.setTargetAtTime(f * 1.5, t, 0.08);
    filt.frequency.setTargetAtTime(250 + speed01 * 900, t, 0.1);
    g.gain.setTargetAtTime(0.035 + speed01 * 0.05, t, 0.1);
  }

  engineStop() {
    if (!this.engineNodes) return;
    const { osc, osc2, g } = this.engineNodes;
    const t = this.ctx.currentTime;
    g.gain.setTargetAtTime(0, t, 0.05);
    osc.stop(t + 0.3); osc2.stop(t + 0.3);
    this.engineNodes = null;
  }

  // --- music ----------------------------------------------------------------
  startMusic() {
    if (!this.ready || this.musicTimer) return;
    this.step = 0;
    this.nextTime = this.ctx.currentTime + 0.1;
    this.musicTimer = setInterval(() => this.scheduleMusic(), 90);
  }

  stopMusic() {
    clearInterval(this.musicTimer);
    this.musicTimer = null;
  }

  scheduleMusic() {
    if (!this.ready) return;
    const stepDur = 0.21; // ~143 bpm in 8ths
    // If the tab slept and the interval throttled, resync instead of
    // dumping a burst of late notes.
    if (this.nextTime < this.ctx.currentTime) this.nextTime = this.ctx.currentTime + 0.05;
    while (this.nextTime < this.ctx.currentTime + 0.25) {
      const when = this.nextTime - this.ctx.currentTime;
      const s = this.step % MELODY.length;
      const mel = MELODY[s];
      if (mel) {
        this.tone({ freq: mel, dur: 0.19, type: 'triangle', gain: 0.16, when, bus: this.musicBus });
        this.tone({ freq: mel * 2, dur: 0.1, type: 'sine', gain: 0.04, when, bus: this.musicBus });
      }
      const bass = BASS[s];
      if (bass) {
        this.tone({ freq: n(bass, 0) / 2, dur: 0.3, type: 'sine', gain: 0.3, when, bus: this.musicBus });
      }
      if (s % 4 === 2) {
        // soft hat
        this.noise({ dur: 0.05, gain: 0.03, when, freq: 8000, type: 'highpass', bus: this.musicBus });
      }
      this.nextTime += stepDur;
      this.step++;
    }
  }
}
