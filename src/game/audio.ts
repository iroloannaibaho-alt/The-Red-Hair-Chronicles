class SoundEngine {
  private ctx: AudioContext | null = null;
  public muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private createNoiseBuffer(ctx: AudioContext, dur: number, curve: 'linear' | 'crackle' = 'linear'): AudioBuffer {
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.pow(1 - i / len, 1.35);
      if (curve === 'crackle') {
        const spike = Math.random() > 0.86 ? (Math.random() * 2 - 1) * 1.65 : (Math.random() * 2 - 1) * 0.22;
        data[i] = spike * env;
      } else {
        data[i] = (Math.random() * 2 - 1) * env;
      }
    }
    return buffer;
  }

  public playSwordSlash(comboStep = 1): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Anime aerodynamic blade slice ("shhhw-KSH!")
    const dur = comboStep >= 3 ? 0.22 : 0.16;
    const noise = ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(ctx, dur, 'linear');

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    const startFreq = 1450 + comboStep * 360;
    filter.frequency.setValueAtTime(startFreq, now);
    filter.frequency.exponentialRampToValueAtTime(340, now + dur);
    filter.Q.value = 1.9;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(comboStep >= 3 ? 0.24 : 0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    noise.connect(filter).connect(gain).connect(ctx.destination);
    noise.start(now);

    // 2. High-pitched katana steel "SHING" shimmer
    const steel = ctx.createOscillator();
    steel.type = 'sine';
    steel.frequency.setValueAtTime(2250 + comboStep * 280, now);
    steel.frequency.exponentialRampToValueAtTime(920 + comboStep * 90, now + 0.11);
    const sGain = ctx.createGain();
    sGain.gain.setValueAtTime(0.08, now);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    steel.connect(sGain).connect(ctx.destination);
    steel.start(now);
    steel.stop(now + 0.13);

    // 3. Sub-edge punch on Combo 3 finishers
    if (comboStep >= 3) {
      const sub = ctx.createOscillator();
      sub.type = 'triangle';
      sub.frequency.setValueAtTime(165, now);
      sub.frequency.exponentialRampToValueAtTime(42, now + 0.18);
      const subGain = ctx.createGain();
      subGain.gain.setValueAtTime(0.2, now);
      subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
      sub.connect(subGain).connect(ctx.destination);
      sub.start(now);
      sub.stop(now + 0.2);
    }
  }

  public playHit(isCrit = false): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Punchy anime body impact thud
    const osc = ctx.createOscillator();
    osc.type = isCrit ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(isCrit ? 240 : 155, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + (isCrit ? 0.18 : 0.12));

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(isCrit ? 1800 : 750, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(isCrit ? 0.24 : 0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (isCrit ? 0.19 : 0.13));

    osc.connect(lp).connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.2);

    // Sharp anime crit flash ring
    if (isCrit) {
      const ping = ctx.createOscillator();
      ping.type = 'sine';
      ping.frequency.setValueAtTime(1320, now);
      ping.frequency.exponentialRampToValueAtTime(1960, now + 0.09);
      const pGain = ctx.createGain();
      pGain.gain.setValueAtTime(0.09, now);
      pGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      ping.connect(pGain).connect(ctx.destination);
      ping.start(now);
      ping.stop(now + 0.15);
    }
  }

  public playConquerorsHaki(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Iconic One Piece Haoshoku deep pressure thrum ("BWOOOOM-wub-wub")
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(102, now);
    sub.frequency.exponentialRampToValueAtTime(24, now + 0.95);

    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(13.5, now);
    const lfoGain = ctx.createGain();
    lfoGain.gain.setValueAtTime(18, now);
    lfo.connect(lfoGain).connect(sub.frequency);

    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.45, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 1.0);
    sub.connect(subGain).connect(ctx.destination);
    lfo.start(now);
    sub.start(now);
    lfo.stop(now + 1.0);
    sub.stop(now + 1.02);

    // Sub-harmonic Haoshoku intimidation pulse
    const hum = ctx.createOscillator();
    hum.type = 'sawtooth';
    hum.frequency.setValueAtTime(64, now);
    hum.frequency.exponentialRampToValueAtTime(32, now + 0.72);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(340, now);
    const hGain = ctx.createGain();
    hGain.gain.setValueAtTime(0.16, now);
    hGain.gain.exponentialRampToValueAtTime(0.001, now + 0.75);
    hum.connect(lp).connect(hGain).connect(ctx.destination);
    hum.start(now);
    hum.stop(now + 0.76);

    // High-voltage black-red lightning crackle discharges
    const src = ctx.createBufferSource();
    src.buffer = this.createNoiseBuffer(ctx, 0.68, 'crackle');
    const hp = ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(2400, now);
    hp.Q.value = 1.4;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.28, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.68);
    src.connect(hp).connect(nGain).connect(ctx.destination);
    src.start(now);
  }

  public playObservationHaki(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Anime Kenbunshoku "BWIIING" time-focus sweep + golden harmonic triad
    const focus = ctx.createOscillator();
    focus.type = 'sine';
    focus.frequency.setValueAtTime(280, now);
    focus.frequency.exponentialRampToValueAtTime(940, now + 0.22);
    focus.frequency.exponentialRampToValueAtTime(720, now + 0.55);
    const fGain = ctx.createGain();
    fGain.gain.setValueAtTime(0.14, now);
    fGain.gain.exponentialRampToValueAtTime(0.001, now + 0.62);
    focus.connect(fGain).connect(ctx.destination);
    focus.start(now);
    focus.stop(now + 0.64);

    [587.33, 880, 1174.66].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.055);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.03, now + 0.5);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.085, now + idx * 0.055);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + idx * 0.055);
      osc.stop(now + 0.6);
    });
  }

  public playArmamentHaki(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Busoshoku hardening metallic lock-in: rising obsidian sweep + steel clang
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(88, now);
    osc.frequency.exponentialRampToValueAtTime(380, now + 0.26);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1150, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    osc.connect(filter).connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.47);

    // Metallic Busoshoku sheen chime
    [660, 990].forEach((freq, i) => {
      const bell = ctx.createOscillator();
      bell.type = 'triangle';
      bell.frequency.setValueAtTime(freq, now + 0.04);
      bell.frequency.exponentialRampToValueAtTime(freq * 0.85, now + 0.34);
      const bGain = ctx.createGain();
      bGain.gain.setValueAtTime(i === 0 ? 0.12 : 0.08, now + 0.04);
      bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      bell.connect(bGain).connect(ctx.destination);
      bell.start(now + 0.04);
      bell.stop(now + 0.38);
    });
  }

  public playDivineDeparture(isRoger = false): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Pre-slash Haoshoku spark tension ("ZING!")
    const tension = ctx.createOscillator();
    tension.type = 'sine';
    tension.frequency.setValueAtTime(isRoger ? 780 : 980, now);
    tension.frequency.exponentialRampToValueAtTime(isRoger ? 1560 : 1820, now + 0.08);
    const tGain = ctx.createGain();
    tGain.gain.setValueAtTime(0.14, now);
    tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    tension.connect(tGain).connect(ctx.destination);
    tension.start(now);
    tension.stop(now + 0.12);

    // 2. Massive Kamusari shockwave roar
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(isRoger ? 360 : 460, now + 0.03);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.72);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2200, now + 0.03);
    lp.frequency.exponentialRampToValueAtTime(240, now + 0.72);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.36, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.76);
    osc.connect(lp).connect(gain).connect(ctx.destination);
    osc.start(now + 0.03);
    osc.stop(now + 0.78);

    // 3. Spatial air-rending noise tear + Haoshoku crackle
    const tear = ctx.createBufferSource();
    tear.buffer = this.createNoiseBuffer(ctx, 0.58, 'crackle');
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1600, now + 0.03);
    bp.frequency.exponentialRampToValueAtTime(380, now + 0.58);
    bp.Q.value = 1.1;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.3, now + 0.03);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
    tear.connect(bp).connect(nGain).connect(ctx.destination);
    tear.start(now + 0.03);

    // 4. Tail resonance (Shanks Gryphon cry vs Roger Pirate King brass chord)
    if (isRoger) {
      [293.66, 440].forEach((freq) => {
        const king = ctx.createOscillator();
        king.type = 'triangle';
        king.frequency.setValueAtTime(freq, now + 0.04);
        king.frequency.exponentialRampToValueAtTime(freq * 0.68, now + 0.55);
        const kGain = ctx.createGain();
        kGain.gain.setValueAtTime(0.13, now + 0.04);
        kGain.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
        king.connect(kGain).connect(ctx.destination);
        king.start(now + 0.04);
        king.stop(now + 0.6);
      });
    } else {
      const cry = ctx.createOscillator();
      cry.type = 'triangle';
      cry.frequency.setValueAtTime(1280, now + 0.04);
      cry.frequency.exponentialRampToValueAtTime(260, now + 0.48);
      const cGain = ctx.createGain();
      cGain.gain.setValueAtTime(0.16, now + 0.04);
      cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
      cry.connect(cGain).connect(ctx.destination);
      cry.start(now + 0.04);
      cry.stop(now + 0.52);
    }
  }

  public playKnotPickup(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(720, now);
    osc.frequency.exponentialRampToValueAtTime(1120, now + 0.1);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  public playDiscovery(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [440, 554.37, 659.25, 880].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.08);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.13, now + i * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.45);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + i * 0.08);
      osc.stop(now + i * 0.08 + 0.48);
    });
  }
}

export const soundEngine = new SoundEngine();
