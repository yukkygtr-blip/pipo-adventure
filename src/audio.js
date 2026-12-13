// BGM (generated with Stable Audio, local) + synthesized sound effects via Web Audio.
export class Audio {
  constructor() {
    this.ctx = null;
    this.bgm = null;
    this.hoverNode = null;
  }
  ensure() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.master = this.ctx.createGain(); this.master.gain.value = 0.5; this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }
  playBGM(n) {
    this.stopBGM();
    this.bgm = new window.Audio(`./assets/audio/bgm${n}.ogg`);
    this.bgm.loop = true; this.bgm.volume = 0.45;
    this.bgm.play().catch(() => {});
  }
  stopBGM() { if (this.bgm) { this.bgm.pause(); this.bgm = null; } }
  duckBGM(v) { if (this.bgm) this.bgm.volume = v; }

  tone({ type = 'sine', f0 = 440, f1 = f0, dur = 0.15, vol = 0.3, delay = 0, attack = 0.005 }) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime + delay;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.02);
  }
  noise({ dur = 0.2, vol = 0.3, f = 1200, q = 1, delay = 0, type = 'bandpass', f1 }) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime + delay;
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate); const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource(); src.buffer = buf;
    const flt = c.createBiquadFilter(); flt.type = type; flt.frequency.setValueAtTime(f, t); if (f1) flt.frequency.exponentialRampToValueAtTime(f1, t + dur); flt.Q.value = q;
    const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(flt); flt.connect(g); g.connect(this.master); src.start(t);
  }
  sfx(name) {
    switch (name) {
      case 'jump': this.tone({ type: 'square', f0: 300, f1: 720, dur: 0.14, vol: 0.12 }); this.tone({ type: 'sine', f0: 500, f1: 1000, dur: 0.12, vol: 0.15 }); break;
      case 'land': this.noise({ dur: 0.08, vol: 0.18, f: 400, type: 'lowpass' }); break;
      case 'gear': this.tone({ type: 'triangle', f0: 1320, dur: 0.08, vol: 0.2 }); this.tone({ type: 'triangle', f0: 1980, dur: 0.22, vol: 0.18, delay: 0.06 }); break;
      case 'chip': [784, 988, 1175, 1568].forEach((f, i) => this.tone({ type: 'triangle', f0: f, dur: 0.3, vol: 0.2, delay: i * 0.08 })); break;
      case 'heart': [660, 880, 1100].forEach((f, i) => this.tone({ type: 'sine', f0: f, dur: 0.2, vol: 0.2, delay: i * 0.07 })); break;
      case 'punch': this.noise({ dur: 0.22, vol: 0.25, f: 600, f1: 3000, q: 2 }); break;
      case 'hit': this.tone({ type: 'square', f0: 200, f1: 60, dur: 0.2, vol: 0.2 }); this.noise({ dur: 0.15, vol: 0.3, f: 2000 }); break;
      case 'stomp': this.tone({ type: 'sine', f0: 220, f1: 880, dur: 0.15, vol: 0.25 }); this.noise({ dur: 0.1, vol: 0.2, f: 900 }); break;
      case 'hurt': this.tone({ type: 'sawtooth', f0: 520, f1: 140, dur: 0.35, vol: 0.18 }); break;
      case 'bounce': this.tone({ type: 'sine', f0: 180, f1: 900, dur: 0.3, vol: 0.3 }); break;
      case 'checkpoint': [523, 659, 784, 1047].forEach((f, i) => this.tone({ type: 'triangle', f0: f, dur: 0.25, vol: 0.2, delay: i * 0.09 })); break;
      case 'crate': this.noise({ dur: 0.25, vol: 0.35, f: 500, q: 0.7 }); this.tone({ type: 'triangle', f0: 160, f1: 80, dur: 0.2, vol: 0.2 }); break;
      case 'fall': this.tone({ type: 'sine', f0: 900, f1: 120, dur: 0.8, vol: 0.2 }); break;
      case 'clear': [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => this.tone({ type: 'triangle', f0: f, dur: i === 6 ? 0.8 : 0.18, vol: 0.22, delay: i * 0.13 })); break;
      case 'crumble': this.noise({ dur: 0.4, vol: 0.2, f: 300, type: 'lowpass' }); break;
    }
  }
  hover(on) {
    if (!this.ctx) return;
    if (on && !this.hoverNode) {
      const c = this.ctx; const len = c.sampleRate;
      const buf = c.createBuffer(1, len, c.sampleRate); const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      const src = c.createBufferSource(); src.buffer = buf; src.loop = true;
      const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1800; f.Q.value = 0.8;
      const g = c.createGain(); g.gain.value = 0.09;
      src.connect(f); f.connect(g); g.connect(this.master); src.start();
      this.hoverNode = { src, g };
    } else if (!on && this.hoverNode) {
      this.hoverNode.src.stop(); this.hoverNode = null;
    }
  }
}
