// audio.js — every sound in the yard, synthesised with WebAudio.
// One job: turn impacts into thuds, clanks and booms without a single
// audio file. Nothing here loads anything; silence is the fallback when
// the browser has not had a user gesture yet.

export function createSfx() {
  const sfx = {
    enabled: true,
    ctx: null,
    master: null,

    ensure() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') void this.ctx.resume();
        return;
      }
      try {
        const AC = window.AudioContext ?? window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.5;
        this.master.connect(this.ctx.destination);
      } catch {
        this.ctx = null;
      }
    },

    toggle() {
      this.enabled = !this.enabled;
      return this.enabled;
    },

    tone(freqFrom, freqTo, seconds, type, volume, when = 0) {
      if (!this.ctx || !this.enabled) return;
      const t0 = this.ctx.currentTime + when;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqFrom, t0);
      osc.frequency.exponentialRampToValueAtTime(Math.max(freqTo, 1), t0 + seconds);
      gain.gain.setValueAtTime(volume, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(t0);
      osc.stop(t0 + seconds + 0.02);
    },

    noise(seconds, filterFreq, volume, when = 0) {
      if (!this.ctx || !this.enabled) return;
      const t0 = this.ctx.currentTime + when;
      const length = Math.max(1, Math.floor(this.ctx.sampleRate * seconds));
      const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
      const source = this.ctx.createBufferSource();
      source.buffer = buffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = filterFreq;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(volume, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      source.start(t0);
    },

    // A wooden crate landing: low knock plus a breath of noise.
    thud(strength = 0.5) {
      const v = Math.min(1, strength);
      this.tone(110, 45, 0.14, 'sine', 0.5 * v);
      this.noise(0.08, 900, 0.25 * v);
    },

    // Steel on steel: a bright metallic ping.
    clank(strength = 0.5) {
      const v = Math.min(1, strength);
      this.tone(620, 590, 0.09, 'square', 0.12 * v);
      this.tone(930, 880, 0.07, 'triangle', 0.1 * v);
    },

    // A barrel going up: deep drop plus a long noise wash.
    boom() {
      this.tone(130, 28, 0.7, 'sine', 0.9);
      this.noise(0.6, 500, 0.7);
      this.noise(0.25, 2400, 0.25);
    },

    // Cannon firing: a sharp crack.
    fire() {
      this.noise(0.22, 1800, 0.6);
      this.tone(180, 55, 0.2, 'sine', 0.55);
    },

    click() {
      this.tone(880, 660, 0.05, 'triangle', 0.15);
    },

    win() {
      this.tone(523, 523, 0.12, 'triangle', 0.3);
      this.tone(659, 659, 0.12, 'triangle', 0.3, 0.12);
      this.tone(784, 784, 0.22, 'triangle', 0.3, 0.24);
    },
  };
  return sfx;
}
