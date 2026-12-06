// Procedural WebAudio Tactical Sound Engine (Zero External Audio Dependencies)
// Mobile-safe: unlocks AudioContext automatically on first touch/pointer gesture.

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.noiseBuffer = null;
    this.volume = 0.75;
    this.muted = false;
  }

  unlock() {
    if (typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;
      this.masterGain.connect(this.ctx.destination);
      this.buildNoiseBuffer();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setVolume(v) {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.masterGain) {
      this.masterGain.gain.value = this.muted ? 0 : this.volume;
    }
  }

  buildNoiseBuffer() {
    if (!this.ctx) return;
    const sr = this.ctx.sampleRate;
    const len = sr * 1.5;
    const buf = this.ctx.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
  }

  /**
   * Compute 3D distance attenuation & stereo pan relative to listener
   */
  spatialGainAndPan(sourcePos, listenerPos, listenerYaw, maxDist = 55) {
    if (!sourcePos || !listenerPos) return { gain: 1.0, pan: 0 };
    const dx = sourcePos.x - listenerPos.x;
    const dy = sourcePos.y - listenerPos.y;
    const dz = sourcePos.z - listenerPos.z;
    const dist = Math.hypot(dx, dy, dz);
    if (dist > maxDist) return { gain: 0, pan: 0 };

    const gain = Math.max(0, 1 - dist / maxDist);
    // Listener right vector from yaw: cos(yaw), 0, -sin(yaw)
    const rx = Math.cos(listenerYaw || 0);
    const rz = -Math.sin(listenerYaw || 0);
    const invD = 1 / Math.max(dist, 0.5);
    const pan = Math.max(-0.9, Math.min(0.9, (dx * rx + dz * rz) * invD));
    return { gain: gain * gain, pan };
  }

  connectOutput(node, gainVal = 1.0, panVal = 0) {
    if (!this.ctx || !this.masterGain) return;
    const g = this.ctx.createGain();
    g.gain.value = gainVal;
    if (this.ctx.createStereoPanner && Math.abs(panVal) > 0.02) {
      const p = this.ctx.createStereoPanner();
      p.pan.value = panVal;
      node.connect(g);
      g.connect(p);
      p.connect(this.masterGain);
    } else {
      node.connect(g);
      g.connect(this.masterGain);
    }
  }

  playShot(weaponId, spatial = { gain: 1, pan: 0 }) {
    if (!this.ctx || this.muted || spatial.gain <= 0.01) return;
    const now = this.ctx.currentTime;

    if (weaponId === 'karambit' || weaponId === 'm9_bayonet' || weaponId === 'butterfly') {
      this.playKnifeSlash(spatial);
      return;
    }

    // Noise burst
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    const env = this.ctx.createGain();

    let dur = 0.16;
    let freq = 1100;
    let punchFreq = 140;
    let punchGain = 0.5;

    if (weaponId === 'usp' || weaponId === 'm4a1') {
      // Silenced crisp thwip
      filter.type = 'bandpass';
      freq = 2100;
      filter.Q.value = 1.4;
      dur = 0.095;
      punchFreq = 190;
      punchGain = 0.28;
    } else if (weaponId === 'awm') {
      // Heavy booming sniper rifle
      filter.type = 'lowpass';
      freq = 950;
      dur = 0.46;
      punchFreq = 72;
      punchGain = 0.95;
    } else if (weaponId === 'deagle') {
      filter.type = 'lowpass';
      freq = 1400;
      dur = 0.26;
      punchFreq = 98;
      punchGain = 0.78;
    } else if (weaponId === 'sm1014') {
      filter.type = 'lowpass';
      freq = 1050;
      dur = 0.3;
      punchFreq = 85;
      punchGain = 0.85;
    } else if (weaponId === 'akr' || weaponId === 'akr12') {
      filter.type = 'bandpass';
      freq = 1250;
      filter.Q.value = 0.75;
      dur = 0.19;
      punchFreq = 118;
      punchGain = 0.68;
    } else {
      filter.type = 'bandpass';
      freq = 1550;
      filter.Q.value = 0.9;
      dur = 0.13;
      punchFreq = 145;
      punchGain = 0.45;
    }

    filter.frequency.setValueAtTime(freq, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(180, freq * 0.25), now + dur);

    env.gain.setValueAtTime(0.75, now);
    env.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(filter);
    filter.connect(env);
    this.connectOutput(env, spatial.gain, spatial.pan);
    src.start(now);
    src.stop(now + dur + 0.02);

    // Low transient thump
    const osc = this.ctx.createOscillator();
    const oscEnv = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(punchFreq, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + Math.min(0.14, dur));
    oscEnv.gain.setValueAtTime(punchGain, now);
    oscEnv.gain.exponentialRampToValueAtTime(0.001, now + Math.min(0.14, dur));
    osc.connect(oscEnv);
    this.connectOutput(oscEnv, spatial.gain, spatial.pan);
    osc.start(now);
    osc.stop(now + Math.min(0.15, dur + 0.01));

    // AWM bolt-action chk-chk after 0.45s for local player
    if (weaponId === 'awm' && spatial.gain > 0.9) {
      this.playClick(850, 0.45, 0.16);
      this.playClick(1150, 0.62, 0.16);
    }
  }

  playKnifeSlash(spatial = { gain: 1, pan: 0 }) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 3.2;
    f.frequency.setValueAtTime(2600, now);
    f.frequency.exponentialRampToValueAtTime(700, now + 0.12);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.38, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    src.connect(f);
    f.connect(g);
    this.connectOutput(g, spatial.gain, spatial.pan);
    src.start(now);
    src.stop(now + 0.14);
  }

  playReload() {
    if (!this.ctx || this.muted) return;
    this.playClick(620, 0.05, 0.22);
    this.playClick(480, 0.22, 0.18);
    this.playClick(920, 0.95, 0.26);
    this.playClick(1280, 1.18, 0.22);
  }

  playHitmarker(isHeadshot = false) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = isHeadshot ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(isHeadshot ? 2350 : 1450, now);
    osc.frequency.exponentialRampToValueAtTime(isHeadshot ? 1650 : 800, now + (isHeadshot ? 0.11 : 0.055));
    g.gain.setValueAtTime(isHeadshot ? 0.42 : 0.26, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (isHeadshot ? 0.12 : 0.06));
    osc.connect(g);
    this.connectOutput(g, 1.0, 0);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  playFootstep(spatial = { gain: 0.35, pan: 0 }) {
    if (!this.ctx || this.muted || spatial.gain <= 0.02) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 380 + Math.random() * 140;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    src.connect(f);
    f.connect(g);
    this.connectOutput(g, spatial.gain, spatial.pan);
    src.start(now);
    src.stop(now + 0.08);
  }

  playExplosion(spatial = { gain: 1, pan: 0 }, heavy = false) {
    if (!this.ctx || this.muted || spatial.gain <= 0.01) return;
    const now = this.ctx.currentTime;
    const dur = heavy ? 1.35 : 0.75;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(heavy ? 650 : 900, now);
    f.frequency.exponentialRampToValueAtTime(75, now + dur);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(heavy ? 1.0 : 0.85, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(f);
    f.connect(g);
    this.connectOutput(g, spatial.gain, spatial.pan);
    src.start(now);
    src.stop(now + dur + 0.02);

    const sub = this.ctx.createOscillator();
    const subG = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(95, now);
    sub.frequency.exponentialRampToValueAtTime(28, now + dur * 0.7);
    subG.gain.setValueAtTime(0.8, now);
    subG.gain.exponentialRampToValueAtTime(0.001, now + dur * 0.7);
    sub.connect(subG);
    this.connectOutput(subG, spatial.gain, spatial.pan);
    sub.start(now);
    sub.stop(now + dur * 0.72);
  }

  playFlashRing(intensity = 1.0) {
    if (!this.ctx || this.muted || intensity <= 0.1) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(3950, now);
    g.gain.setValueAtTime(0.16 * intensity, now);
    g.gain.exponentialRampToValueAtTime(0.0005, now + 2.2 * intensity);
    osc.connect(g);
    this.connectOutput(g, 1.0, 0);
    osc.start(now);
    osc.stop(now + 2.3 * intensity);
  }

  playSmokeHiss(spatial = { gain: 0.7, pan: 0 }) {
    if (!this.ctx || this.muted || spatial.gain <= 0.02) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 1900;
    f.Q.value = 0.9;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.01, now);
    g.gain.linearRampToValueAtTime(0.35, now + 0.12);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
    src.connect(f);
    f.connect(g);
    this.connectOutput(g, spatial.gain, spatial.pan);
    src.start(now);
    src.stop(now + 1.0);
  }

  playC4Beep(urgency = 0, spatial = { gain: 0.85, pan: 0 }) {
    if (!this.ctx || this.muted || spatial.gain <= 0.01) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1950 + urgency * 750, now);
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(g);
    this.connectOutput(g, spatial.gain, spatial.pan);
    osc.start(now);
    osc.stop(now + 0.095);
  }

  playClick(freq = 1000, delay = 0, vol = 0.2) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.5, t + 0.035);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
    osc.connect(g);
    this.connectOutput(g, 1.0, 0);
    osc.start(t);
    osc.stop(t + 0.045);
  }

  playFanfare(win = true) {
    if (!this.ctx || this.muted) return;
    const notes = win ? [440, 554.37, 659.25, 880] : [392, 349.23, 311.13, 261.63];
    notes.forEach((f, idx) => {
      const t = this.ctx.currentTime + idx * 0.11;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.22, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      osc.connect(g);
      this.connectOutput(g, 1.0, 0);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  }
}
