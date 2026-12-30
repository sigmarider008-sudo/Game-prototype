/**
 * Procedural Web Audio foley & resonance engine for Cinderbell.
 * Uses pink/brown noise synthesis, FM-glottal boss vocal formants, modal steel/bronze
 * impacts, courtyard impulse reverb, and dynamic master limiting for clean, non-fatiguing audio.
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private reverbSend: GainNode | null = null;
  private growlCurve: Float32Array<ArrayBuffer> | null = null;
  private whiteBuffer: AudioBuffer | null = null;
  private pinkBuffer: AudioBuffer | null = null;
  private brownBuffer: AudioBuffer | null = null;
  private muted = false;
  private ambientTimer = 0;
  private unlocked = false;

  private readonly pentatonic = [293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];
  private readonly tensePentatonic = [146.83, 174.61, 196.0, 220.0, 261.63];

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.62, this.ctx.currentTime, 0.03);
    }
  }

  toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  unlock(): void {
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    try {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return;
      this.ctx = new AudioCtor();

      // Master bus with soft-knee limiting so heavy boss impacts & combos never clip
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -10;
      this.compressor.knee.value = 16;
      this.compressor.ratio.value = 6.0;
      this.compressor.attack.value = 0.003;
      this.compressor.release.value = 0.14;
      this.compressor.connect(this.ctx.destination);

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.62;
      this.masterGain.connect(this.compressor);

      // Dedicated organic noise colors: pink (-3dB/oct wind/blades) & brown (-6dB/oct rumbles/thuds)
      this.createNoiseBuffers(this.ctx);
      this.growlCurve = this.createSoftDriveCurve(1.85);

      // Warm stone temple courtyard convolution reverb
      this.reverbNode = this.ctx.createConvolver();
      this.reverbNode.buffer = this.createCourtyardImpulse(this.ctx, 1.35, 2.8);
      this.reverbSend = this.ctx.createGain();
      this.reverbSend.gain.value = 0.26;
      const reverbFilter = this.ctx.createBiquadFilter();
      reverbFilter.type = 'lowpass';
      reverbFilter.frequency.value = 2300;
      this.reverbSend.connect(reverbFilter);
      reverbFilter.connect(this.reverbNode);
      this.reverbNode.connect(this.masterGain);

      this.unlocked = true;
    } catch {
      // Ignore audio errors in restricted headless environments
    }
  }

  private createNoiseBuffers(ctx: AudioContext): void {
    const length = Math.floor(ctx.sampleRate * 2.2);
    const white = ctx.createBuffer(1, length, ctx.sampleRate);
    const pink = ctx.createBuffer(1, length, ctx.sampleRate);
    const brown = ctx.createBuffer(1, length, ctx.sampleRate);

    const wd = white.getChannelData(0);
    const pd = pink.getChannelData(0);
    const bd = brown.getChannelData(0);

    // Paul Kellet's refined pink-noise filter + leaky-integrator brown noise
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    let lastBrown = 0;

    for (let i = 0; i < length; i++) {
      const w = Math.random() * 2 - 1;
      wd[i] = w;

      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.96900 * b2 + w * 0.1538520;
      b3 = 0.86650 * b3 + w * 0.3104856;
      b4 = 0.55000 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.0168980;
      pd[i] = b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362;
      b6 = w * 0.115926;

      lastBrown = (lastBrown + 0.032 * w) / 1.032;
      bd[i] = lastBrown;
    }

    // RMS-normalize pink & brown buffers to 0.28 (soft-clipped at +/-1) so filtered noise has real punch!
    for (const arr of [pd, bd]) {
      let sumSq = 0;
      for (let i = 0; i < length; i++) {
        sumSq += arr[i] * arr[i];
      }
      const rms = Math.sqrt(sumSq / length) || 0.0001;
      const scale = 0.28 / rms;
      for (let i = 0; i < length; i++) {
        arr[i] = Math.tanh(arr[i] * scale);
      }
    }

    this.whiteBuffer = white;
    this.pinkBuffer = pink;
    this.brownBuffer = brown;
  }

  private createCourtyardImpulse(
    ctx: AudioContext,
    duration: number,
    decay: number
  ): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * duration);
    const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      let smooth = 0;
      for (let i = 0; i < length; i++) {
        const t = i / length;
        const env = Math.pow(1 - t, decay) * Math.min(1, i / (ctx.sampleRate * 0.01));
        smooth = smooth * 0.35 + (Math.random() * 2 - 1) * 0.65;
        data[i] = smooth * env;
      }
    }
    return impulse;
  }

  private createSoftDriveCurve(drive: number): Float32Array<ArrayBuffer> {
    const samples = 1024;
    const curve = new Float32Array(new ArrayBuffer(samples * 4));
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / (samples - 1) - 1;
      curve[i] = Math.tanh(x * drive);
    }
    return curve;
  }

  private createRoute(pan = 0, reverbWet = 0): AudioNode | null {
    if (!this.ctx || !this.masterGain) return null;
    const clampedPan = Math.max(-0.85, Math.min(0.85, pan));
    if (typeof this.ctx.createStereoPanner === 'function') {
      const panner = this.ctx.createStereoPanner();
      panner.pan.value = clampedPan;
      panner.connect(this.masterGain);
      if (reverbWet > 0 && this.reverbSend) {
        const send = this.ctx.createGain();
        send.gain.value = reverbWet;
        panner.connect(send);
        send.connect(this.reverbSend);
      }
      return panner;
    }
    return this.masterGain;
  }

  private jitter(base: number, pct = 0.06): number {
    return base * (1 + (Math.random() * 2 - 1) * pct);
  }

  private ready(): boolean {
    return Boolean(
      !this.muted &&
        this.ctx &&
        this.masterGain &&
        this.pinkBuffer &&
        this.brownBuffer &&
        this.ctx.state === 'running'
    );
  }

  private getNoiseBuffer(color: 'white' | 'pink' | 'brown'): AudioBuffer | null {
    return color === 'brown' ? this.brownBuffer : color === 'white' ? this.whiteBuffer : this.pinkBuffer;
  }

  private playFilteredNoise(opts: {
    color?: 'white' | 'pink' | 'brown';
    filterType: BiquadFilterType;
    startFreq: number;
    endFreq: number;
    midFreq?: number;
    midTime?: number;
    q?: number;
    gain: number;
    duration: number;
    attack?: number;
    delay?: number;
    pan?: number;
    reverbWet?: number;
  }): void {
    if (!this.ready() || !this.ctx || !this.masterGain) return;
    const buf = this.getNoiseBuffer(opts.color ?? 'pink');
    if (!buf) return;

    const start = this.ctx.currentTime + (opts.delay ?? 0);
    const dur = Math.max(0.02, opts.duration);
    const att = Math.min(dur * 0.48, opts.attack ?? 0.014);
    const dest = this.createRoute(opts.pan ?? 0, opts.reverbWet ?? 0) ?? this.masterGain;

    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    // Start at random offset in noise buffer so repeated slashes/dashes sound alive & organic
    const maxOffset = Math.max(0.01, buf.duration - dur - 0.1);
    const offset = Math.random() * maxOffset;

    const filter = this.ctx.createBiquadFilter();
    filter.type = opts.filterType;
    filter.Q.value = opts.q ?? 0.9;
    filter.frequency.setValueAtTime(Math.max(32, opts.startFreq), start);
    if (opts.midFreq && opts.midTime && opts.midTime < dur) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(32, opts.midFreq), start + opts.midTime);
    }
    filter.frequency.exponentialRampToValueAtTime(Math.max(32, opts.endFreq), start + dur);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(opts.gain, start + att);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);

    src.connect(filter);
    filter.connect(g);
    g.connect(dest);
    src.start(start, offset, dur + 0.04);
    src.stop(start + dur + 0.05);
  }

  /** Layered inharmonic bronze bell partial synthesis */
  playBell(freq: number, volume = 0.34, duration = 1.6, delay = 0): void {
    if (this.muted || !this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime + delay;
    const dest = this.createRoute(0, 0.36) ?? this.masterGain;
    const partials: Array<[number, number, number]> = [
      [1.0, 1.0, duration],
      [2.0, 0.42, duration * 0.72],
      [2.76, 0.22, duration * 0.55],
      [4.07, 0.12, duration * 0.38],
    ];
    for (const [ratio, amp, dur] of partials) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * ratio, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(volume * amp, now + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(g);
      g.connect(dest);
      osc.start(now);
      osc.stop(now + dur + 0.04);
    }
  }

  /** Subtle koiguchi / grip-snap micro-transient during katana windup */
  playSwingWindup(): void {
    if (!this.ready() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    this.playFilteredNoise({
      color: 'pink',
      filterType: 'bandpass',
      startFreq: 2600,
      endFreq: 1150,
      q: 1.5,
      gain: 0.085,
      duration: 0.048,
      attack: 0.004,
    });
    // Tiny dry hilt/tsuba seating click
    const click = this.ctx.createOscillator();
    const cg = this.ctx.createGain();
    click.type = 'triangle';
    click.frequency.setValueAtTime(1680, now);
    click.frequency.exponentialRampToValueAtTime(640, now + 0.016);
    cg.gain.setValueAtTime(0.032, now);
    cg.gain.exponentialRampToValueAtTime(0.0001, now + 0.02);
    click.connect(cg);
    cg.connect(this.masterGain);
    click.start(now);
    click.stop(now + 0.024);
  }

  /**
   * Authentic forged-katana blade slash foley (tachikaze "sword-wind"):
   * 1. Crisp draw/wrist-torque micro-snap as steel breaks inertia
   * 2. Rising-then-falling Doppler air-cut whip through the blade's fuller (bo-hi)
   * 3. Focused carbon-steel razor hiss across the swing arc with directional stereo sweep
   * 4. Deep air-parting displacement on 3rd-hit overhead finisher
   */
  playSwing(comboStep: 1 | 2 | 3, aimAngle = 0, isDashStrike = false): void {
    if (!this.ready() || !this.ctx || !this.masterGain || !this.pinkBuffer || !this.whiteBuffer) return;
    const now = this.ctx.currentTime;
    const isHeavy = comboStep === 3;
    const isReverse = comboStep === 2;
    const basePan = Math.max(-0.55, Math.min(0.55, Math.cos(aimAngle) * 0.42));
    const sweepSign = isReverse ? -1 : 1;

    // Dynamic stereo pan sweeping slightly across the cut trajectory
    const hasPanner = typeof this.ctx.createStereoPanner === 'function';
    const swingPanner = hasPanner ? this.ctx.createStereoPanner() : null;
    if (swingPanner) {
      swingPanner.pan.setValueAtTime(Math.max(-0.8, Math.min(0.8, basePan - sweepSign * 0.16)), now);
      swingPanner.pan.linearRampToValueAtTime(
        Math.max(-0.8, Math.min(0.8, basePan + sweepSign * 0.18)),
        now + (isHeavy ? 0.2 : 0.13)
      );
      swingPanner.connect(this.masterGain);
      if (this.reverbSend) {
        const rev = this.ctx.createGain();
        rev.gain.value = isHeavy ? 0.24 : 0.16;
        swingPanner.connect(rev);
        rev.connect(this.reverbSend);
      }
    }
    const dest = swingPanner ?? this.masterGain;

    const dur = isHeavy ? 0.215 : isDashStrike ? 0.155 : isReverse ? 0.118 : 0.135;

    // 1. Crisp steel draw / wrist-snap transient at t = 0 ("TSK-")
    const snap = this.ctx.createBufferSource();
    snap.buffer = this.whiteBuffer;
    const snapBp = this.ctx.createBiquadFilter();
    snapBp.type = 'bandpass';
    snapBp.Q.value = 1.25;
    snapBp.frequency.setValueAtTime(this.jitter(isDashStrike ? 4600 : 3500, 0.06), now);
    snapBp.frequency.exponentialRampToValueAtTime(1450, now + 0.024);
    const snapG = this.ctx.createGain();
    snapG.gain.setValueAtTime(0.0001, now);
    snapG.gain.linearRampToValueAtTime(isDashStrike ? 1.35 : 1.15, now + 0.003);
    snapG.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);
    snap.connect(snapBp);
    snapBp.connect(snapG);
    snapG.connect(dest);
    const wOff = Math.random() * Math.max(0.01, this.whiteBuffer.duration - 0.1);
    snap.start(now, wOff, 0.034);
    snap.stop(now + 0.038);

    // 2. Sculpted tachikaze blade-wind (white noise -> resonant bo-hi fuller whistle rising into apex, then snapping down!)
    const peakTime = dur * (isHeavy ? 0.34 : 0.28);
    const windSrc = this.ctx.createBufferSource();
    windSrc.buffer = this.whiteBuffer;
    const fullerBp = this.ctx.createBiquadFilter();
    fullerBp.type = 'bandpass';
    fullerBp.Q.value = isHeavy ? 2.2 : isDashStrike ? 3.0 : 2.6;
    const fStart = this.jitter(isHeavy ? 1150 : isReverse ? 1680 : 1450, 0.05);
    const fPeak = this.jitter(isDashStrike ? 4150 : isReverse ? 3650 : isHeavy ? 2750 : 3250, 0.05);
    const fEnd = isHeavy ? 540 : 820;
    fullerBp.frequency.setValueAtTime(fStart, now);
    fullerBp.frequency.exponentialRampToValueAtTime(fPeak, now + peakTime);
    fullerBp.frequency.exponentialRampToValueAtTime(fEnd, now + dur);

    const windG = this.ctx.createGain();
    windG.gain.setValueAtTime(0.0001, now);
    windG.gain.linearRampToValueAtTime(isHeavy ? 2.45 : isDashStrike ? 2.35 : 2.15, now + peakTime * 0.65);
    windG.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    windSrc.connect(fullerBp);
    fullerBp.connect(windG);
    windG.connect(dest);
    const wOff1 = Math.random() * Math.max(0.01, this.whiteBuffer.duration - dur - 0.1);
    windSrc.start(now, wOff1, dur + 0.03);
    windSrc.stop(now + dur + 0.04);

    // 3. Broad air-parting swoosh body (pink noise -> physical blade length & air weight)
    const airSrc = this.ctx.createBufferSource();
    airSrc.buffer = this.pinkBuffer;
    const airLp = this.ctx.createBiquadFilter();
    airLp.type = 'lowpass';
    airLp.Q.value = 0.75;
    airLp.frequency.setValueAtTime(isHeavy ? 950 : 1250, now);
    airLp.frequency.exponentialRampToValueAtTime(this.jitter(isHeavy ? 2050 : 2500, 0.06), now + peakTime);
    airLp.frequency.exponentialRampToValueAtTime(isHeavy ? 280 : 400, now + dur);

    const airG = this.ctx.createGain();
    airG.gain.setValueAtTime(0.0001, now);
    airG.gain.linearRampToValueAtTime(isHeavy ? 1.65 : 1.35, now + peakTime * 0.7);
    airG.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    airSrc.connect(airLp);
    airLp.connect(airG);
    airG.connect(dest);
    const pOff2 = Math.random() * Math.max(0.01, this.pinkBuffer.duration - dur - 0.1);
    airSrc.start(now, pOff2, dur + 0.03);
    airSrc.stop(now + dur + 0.04);

    // 4. Razor blade-edge laminar air shear ("SHHHK") right across the apex of the swing
    const edgeSrc = this.ctx.createBufferSource();
    edgeSrc.buffer = this.whiteBuffer;
    const edgeHp = this.ctx.createBiquadFilter();
    edgeHp.type = 'bandpass';
    edgeHp.Q.value = 1.05;
    edgeHp.frequency.setValueAtTime(this.jitter(6100, 0.05), now + 0.005);
    edgeHp.frequency.exponentialRampToValueAtTime(2400, now + 0.072);
    const edgeG = this.ctx.createGain();
    edgeG.gain.setValueAtTime(0.0001, now + 0.004);
    edgeG.gain.linearRampToValueAtTime(isDashStrike ? 1.3 : isHeavy ? 1.25 : 1.05, now + 0.016);
    edgeG.gain.exponentialRampToValueAtTime(0.0001, now + 0.076);
    edgeSrc.connect(edgeHp);
    edgeHp.connect(edgeG);
    edgeG.connect(dest);
    const wOff2 = Math.random() * Math.max(0.01, this.whiteBuffer.duration - 0.1);
    edgeSrc.start(now + 0.004, wOff2, 0.08);
    edgeSrc.stop(now + 0.09);

    // 5. Iaido Dash Strike: subtle cold tempered-steel harmonic ring (real blade singing through air)
    if (isDashStrike) {
      for (const [freq, amp, decay] of [
        [3120, 0.095, 0.09],
        [4690, 0.055, 0.065],
      ] as const) {
        const ring = this.ctx.createOscillator();
        const rg = this.ctx.createGain();
        ring.type = 'sine';
        ring.frequency.setValueAtTime(this.jitter(freq, 0.025), now + 0.004);
        rg.gain.setValueAtTime(0.0001, now + 0.004);
        rg.gain.linearRampToValueAtTime(amp, now + 0.01);
        rg.gain.exponentialRampToValueAtTime(0.0001, now + decay);
        ring.connect(rg);
        rg.connect(dest);
        ring.start(now + 0.004);
        ring.stop(now + decay + 0.01);
      }
    }

    // 6. Heavy 3rd-hit overhead finisher: deep chest air compression thump
    if (isHeavy) {
      const sub = this.ctx.createOscillator();
      const sg = this.ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(118, now + 0.012);
      sub.frequency.exponentialRampToValueAtTime(38, now + 0.14);
      sg.gain.setValueAtTime(0.0001, now + 0.008);
      sg.gain.linearRampToValueAtTime(0.42, now + 0.024);
      sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
      sub.connect(sg);
      sg.connect(dest);
      sub.start(now + 0.008);
      sub.stop(now + 0.17);
    }
  }

  /**
   * Dedicated katana-slice enemy impact foley ("TSK-SLCHHH!"):
   * Sounds unmistakably like tempered razor steel slicing cleanly through a target rather than a blunt hit.
   * - Stage 1 (0-18ms): Glassy razor edge bite + microscopic high-steel zing
   * - Stage 2 (5-85ms): Dense driven fibrous/flesh cleave tear sweeping up then snapping down
   * - Stage 3 (armored): High-speed spark-carve steel scrape against Warden/Ram armor
   * - Stage 4 (isKill): Decisive severed follow-through snap + clean cold steel sigh
   */
  playKatanaSlice(opts: {
    heavy?: boolean;
    armored?: boolean;
    isKill?: boolean;
    pan?: number;
    comboStep?: 1 | 2 | 3;
  }): void {
    if (!this.ready() || !this.ctx || !this.masterGain || !this.pinkBuffer || !this.whiteBuffer) return;
    const now = this.ctx.currentTime;
    const heavy = Boolean(opts.heavy);
    const armored = Boolean(opts.armored);
    const isKill = Boolean(opts.isKill);
    const pan = opts.pan ?? 0;
    const dest = this.createRoute(pan, isKill ? 0.24 : armored ? 0.2 : 0.15) ?? this.masterGain;

    // 1. Glassy razor edge bite at exact contact ("TSK!")
    const biteSrc = this.ctx.createBufferSource();
    biteSrc.buffer = this.whiteBuffer;
    const biteHp = this.ctx.createBiquadFilter();
    biteHp.type = 'highpass';
    biteHp.frequency.setValueAtTime(this.jitter(3400, 0.06), now);
    biteHp.frequency.exponentialRampToValueAtTime(6200, now + 0.018);
    const biteG = this.ctx.createGain();
    biteG.gain.setValueAtTime(0.0001, now);
    biteG.gain.linearRampToValueAtTime(heavy ? 1.75 : 1.5, now + 0.002);
    biteG.gain.exponentialRampToValueAtTime(0.0001, now + 0.026);
    biteSrc.connect(biteHp);
    biteHp.connect(biteG);
    biteG.connect(dest);
    const bOff = Math.random() * Math.max(0.01, this.whiteBuffer.duration - 0.1);
    biteSrc.start(now, bOff, 0.032);
    biteSrc.stop(now + 0.036);

    // Subtle high-tempered steel edge "zing" (barely 24ms, pure blade sharpness)
    const zing = this.ctx.createOscillator();
    const zg = this.ctx.createGain();
    zing.type = 'sine';
    zing.frequency.setValueAtTime(this.jitter(4260, 0.04), now);
    zing.frequency.exponentialRampToValueAtTime(2980, now + 0.026);
    zg.gain.setValueAtTime(0.0001, now);
    zg.gain.linearRampToValueAtTime(armored ? 0.125 : 0.095, now + 0.002);
    zg.gain.exponentialRampToValueAtTime(0.0001, now + 0.03);
    zing.connect(zg);
    zg.connect(dest);
    zing.start(now);
    zing.stop(now + 0.034);

    // 2. Signature Katana Cleave Tear ("SLCHHH!"): dense pre-driven shear sweeping up then snapping down
    const cleaveDur = heavy || isKill ? 0.115 : 0.092;
    const cleaveSrc = this.ctx.createBufferSource();
    cleaveSrc.buffer = this.whiteBuffer;
    const cleaveBp = this.ctx.createBiquadFilter();
    cleaveBp.type = 'bandpass';
    cleaveBp.Q.value = 1.35;
    cleaveBp.frequency.setValueAtTime(this.jitter(820, 0.06), now + 0.003);
    cleaveBp.frequency.exponentialRampToValueAtTime(
      this.jitter(heavy ? 3850 : 3450, 0.06),
      now + 0.022
    );
    cleaveBp.frequency.exponentialRampToValueAtTime(620, now + cleaveDur);

    const preDrive = this.ctx.createGain();
    preDrive.gain.value = 3.2;
    const cleaveDrive = this.ctx.createWaveShaper();
    if (this.growlCurve) cleaveDrive.curve = this.growlCurve;
    const cleaveG = this.ctx.createGain();
    cleaveG.gain.setValueAtTime(0.0001, now + 0.003);
    cleaveG.gain.linearRampToValueAtTime(heavy ? 1.35 : 1.15, now + 0.011);
    cleaveG.gain.exponentialRampToValueAtTime(0.0001, now + cleaveDur);

    cleaveSrc.connect(cleaveBp);
    cleaveBp.connect(preDrive);
    preDrive.connect(cleaveDrive);
    cleaveDrive.connect(cleaveG);
    cleaveG.connect(dest);
    const cOff = Math.random() * Math.max(0.01, this.whiteBuffer.duration - cleaveDur - 0.1);
    cleaveSrc.start(now + 0.003, cOff, cleaveDur + 0.02);
    cleaveSrc.stop(now + cleaveDur + 0.03);

    // 3. Tight fibrous/meaty slice crunch (fast 52ms body — crisp tatami-cut weight, zero sluggish bass thump)
    const body = this.ctx.createOscillator();
    const bodyG = this.ctx.createGain();
    body.type = 'triangle';
    body.frequency.setValueAtTime(this.jitter(heavy ? 225 : 265, 0.05), now);
    body.frequency.exponentialRampToValueAtTime(64, now + (heavy ? 0.072 : 0.052));
    bodyG.gain.setValueAtTime(heavy ? 0.56 : 0.44, now);
    bodyG.gain.exponentialRampToValueAtTime(0.0001, now + (heavy ? 0.082 : 0.06));
    body.connect(bodyG);
    bodyG.connect(dest);
    body.start(now);
    body.stop(now + 0.09);

    // 4. Delicate blood/ember spray mist tail right after the blade exits
    this.playFilteredNoise({
      color: 'white',
      filterType: 'bandpass',
      startFreq: 3300,
      endFreq: 1150,
      q: 0.95,
      gain: isKill ? 0.85 : 0.62,
      duration: isKill ? 0.125 : 0.09,
      attack: 0.008,
      delay: 0.026,
      pan,
      reverbWet: 0.2,
    });

    // 5. Armored spark-carve layer (Warden / Stone Ram): high-velocity blade grinding sparks through armor
    if (armored) {
      this.playFilteredNoise({
        color: 'white',
        filterType: 'bandpass',
        startFreq: this.jitter(2300, 0.06),
        endFreq: 3800,
        q: 2.0,
        gain: 0.54,
        duration: 0.066,
        attack: 0.004,
        pan,
        reverbWet: 0.22,
      });
      for (const [cf, amp] of [
        [this.jitter(1760, 0.04), 0.14],
        [this.jitter(2840, 0.04), 0.095],
      ] as const) {
        const cOsc = this.ctx.createOscillator();
        const cg = this.ctx.createGain();
        cOsc.type = 'triangle';
        cOsc.frequency.setValueAtTime(cf, now);
        cOsc.frequency.exponentialRampToValueAtTime(cf * 0.94, now + 0.078);
        cg.gain.setValueAtTime(amp, now);
        cg.gain.exponentialRampToValueAtTime(0.0001, now + 0.084);
        cOsc.connect(cg);
        cg.connect(dest);
        cOsc.start(now);
        cOsc.stop(now + 0.094);
      }
    }

    // 6. Lethal Severance Follow-Through ("SHHH-TING!") when a katana slice finishes an enemy
    if (isKill) {
      this.playFilteredNoise({
        color: 'white',
        filterType: 'bandpass',
        startFreq: 2700,
        endFreq: 740,
        q: 1.35,
        gain: 0.72,
        duration: 0.14,
        attack: 0.008,
        delay: 0.036,
        pan,
        reverbWet: 0.28,
      });
      const severRing = this.ctx.createOscillator();
      const srg = this.ctx.createGain();
      severRing.type = 'sine';
      severRing.frequency.setValueAtTime(this.jitter(2480, 0.03), now + 0.04);
      srg.gain.setValueAtTime(0.0001, now + 0.04);
      srg.gain.linearRampToValueAtTime(0.068, now + 0.046);
      srg.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
      severRing.connect(srg);
      srg.connect(dest);
      severRing.start(now + 0.04);
      severRing.stop(now + 0.26);
    }
  }

  /**
   * Blunt/heavy world collision & parry impact foley (boss slams, pillar crashes, parry deflects).
   */
  playHit(heavy = false, armored = false): void {
    if (!this.ready() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const dest = this.createRoute(0, armored ? 0.25 : 0.14) ?? this.masterGain;

    // 1. Crisp impact thump (physical weight)
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    const f = this.jitter(armored ? 136 : heavy ? 154 : 186, 0.06);
    osc.frequency.setValueAtTime(f, now);
    osc.frequency.exponentialRampToValueAtTime(46, now + (heavy ? 0.13 : 0.09));
    g.gain.setValueAtTime(heavy ? 0.58 : 0.42, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + (heavy ? 0.15 : 0.1));
    osc.connect(g);
    g.connect(dest);
    osc.start(now);
    osc.stop(now + 0.17);

    // 2. Impact transient at point of contact
    this.playFilteredNoise({
      color: 'pink',
      filterType: 'bandpass',
      startFreq: this.jitter(armored ? 2300 : 2050, 0.08),
      endFreq: armored ? 540 : 450,
      q: 0.9,
      gain: heavy ? 0.76 : 0.58,
      duration: 0.085,
      attack: 0.003,
      reverbWet: 0.18,
    });

    // 3. Brief damped steel armor clang when hitting heavy steel/stone
    if (armored) {
      const clangFreqs = [this.jitter(980, 0.05), this.jitter(1540, 0.05)];
      clangFreqs.forEach((cf, idx) => {
        if (!this.ctx) return;
        const cOsc = this.ctx.createOscillator();
        const cg = this.ctx.createGain();
        cOsc.type = 'triangle';
        cOsc.frequency.setValueAtTime(cf, now);
        cg.gain.setValueAtTime(idx === 0 ? 0.14 : 0.085, now);
        cg.gain.exponentialRampToValueAtTime(0.0001, now + 0.1);
        cOsc.connect(cg);
        cg.connect(dest);
        cOsc.start(now);
        cOsc.stop(now + 0.115);
      });
    }
  }

  playEnemyKo(): void {
    this.playFilteredNoise({
      color: 'brown',
      filterType: 'lowpass',
      startFreq: this.jitter(520, 0.08),
      endFreq: 95,
      q: 0.7,
      gain: 0.26,
      duration: 0.2,
      attack: 0.008,
      reverbWet: 0.24,
    });
    this.playBell(this.jitter(310, 0.1), 0.11, 0.5);
  }

  /** Monumental shattering gong + fading spirit exhale when the Eclipse Warden falls */
  playBossDefeat(): void {
    this.playHit(true, true);
    this.playFilteredNoise({
      color: 'brown',
      filterType: 'lowpass',
      startFreq: 680,
      endFreq: 54,
      q: 0.75,
      gain: 0.54,
      duration: 0.95,
      attack: 0.015,
      reverbWet: 0.45,
    });
    this.playBell(92.5, 0.4, 3.2);
    this.playBell(138.59, 0.28, 2.8, 0.08);
    this.playBell(185.0, 0.2, 2.4, 0.2);
  }

  /**
   * Directional wind-slip dash whoosh:
   * smooth wide lowpass air swell + brisk kimono/cloak snap + soft stone sandal kick.
   */
  playDash(dirX = 0): void {
    if (!this.ready() || !this.ctx || !this.masterGain || !this.pinkBuffer) return;
    const now = this.ctx.currentTime;
    const hasPanner = typeof this.ctx.createStereoPanner === 'function';
    const panner = hasPanner ? this.ctx.createStereoPanner() : null;
    if (panner) {
      panner.pan.setValueAtTime(Math.max(-0.7, Math.min(0.7, -dirX * 0.32)), now);
      panner.pan.linearRampToValueAtTime(Math.max(-0.7, Math.min(0.7, dirX * 0.54)), now + 0.2);
      panner.connect(this.masterGain);
    }
    const dest = panner ?? this.masterGain;

    // 1. Wide warm air gust (pink noise through lowpass Q=0.68 -> pure wind, zero whistling!)
    const src = this.ctx.createBufferSource();
    src.buffer = this.pinkBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 0.68;
    lp.frequency.setValueAtTime(240, now);
    lp.frequency.exponentialRampToValueAtTime(this.jitter(1650, 0.06), now + 0.045);
    lp.frequency.exponentialRampToValueAtTime(210, now + 0.21);

    const wg = this.ctx.createGain();
    wg.gain.setValueAtTime(0.0001, now);
    wg.gain.linearRampToValueAtTime(0.86, now + 0.032);
    wg.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
    src.connect(lp);
    lp.connect(wg);
    wg.connect(dest);
    const offset = Math.random() * Math.max(0.01, this.pinkBuffer.duration - 0.35);
    src.start(now, offset, 0.24);
    src.stop(now + 0.25);

    // 2. Soft fabric haori snap
    this.playFilteredNoise({
      color: 'pink',
      filterType: 'bandpass',
      startFreq: this.jitter(1650, 0.08),
      endFreq: 720,
      q: 0.78,
      gain: 0.42,
      duration: 0.1,
      attack: 0.008,
      pan: dirX * 0.25,
      reverbWet: 0.18,
    });

    // 3. Light grounded foot kick off courtyard stone
    this.playFilteredNoise({
      color: 'brown',
      filterType: 'lowpass',
      startFreq: 380,
      endFreq: 80,
      q: 0.7,
      gain: 0.44,
      duration: 0.075,
      attack: 0.004,
      pan: -dirX * 0.2,
    });
  }

  playParryCast(): void {
    this.playBell(this.jitter(587.33, 0.03), 0.26, 0.95);
    this.playFilteredNoise({
      color: 'pink',
      filterType: 'bandpass',
      startFreq: 1800,
      endFreq: 900,
      q: 1.1,
      gain: 0.09,
      duration: 0.09,
      attack: 0.008,
      reverbWet: 0.25,
    });
  }

  playParryDeflect(): void {
    // Crisp sword-guard steel ring + bell chime + solid heavy deflection thump
    this.playBell(880, 0.32, 1.2);
    this.playBell(1318.5, 0.2, 0.85);
    this.playHit(true, true);
  }

  playGrace(): void {
    this.playBell(1046.5, 0.16, 0.6);
  }

  playBrazierIgnite(): void {
    this.playFilteredNoise({
      color: 'pink',
      filterType: 'bandpass',
      startFreq: 190,
      midFreq: 1250,
      midTime: 0.12,
      endFreq: 480,
      q: 0.78,
      gain: 0.38,
      duration: 0.36,
      attack: 0.025,
      reverbWet: 0.25,
    });
    this.playBell(392, 0.18, 1.0);
    this.playBell(587.33, 0.12, 1.2, 0.04);
  }

  playBrazierSnuff(): void {
    this.playFilteredNoise({
      color: 'pink',
      filterType: 'lowpass',
      startFreq: 1450,
      endFreq: 130,
      q: 0.8,
      gain: 0.3,
      duration: 0.4,
      attack: 0.015,
      reverbWet: 0.2,
    });
    this.playBell(165, 0.16, 0.65);
  }

  /**
   * Acoustic enemy & boss telegraphs matched cleanly to each foe's physical action:
   * - archer: taut bamboo bowstring creak
   * - ram: heavy hoof/stone scrape + beast snort
   * - snuffer: dark wind ember siphon
   * - warden: deep temple war-horn thrum + heavy armor shift
   */
  playTelegraph(kind: 'archer' | 'ram' | 'snuffer' | 'warden'): void {
    if (!this.ready() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const dest = this.createRoute(0, 0.28) ?? this.masterGain;

    if (kind === 'archer') {
      // Taut wooden bow draw creak + arrow notch click
      this.playFilteredNoise({
        color: 'pink',
        filterType: 'bandpass',
        startFreq: this.jitter(950, 0.08),
        endFreq: 2150,
        q: 1.15,
        gain: 0.65,
        duration: 0.24,
        attack: 0.025,
        reverbWet: 0.22,
      });
      const twang = this.ctx.createOscillator();
      const tg = this.ctx.createGain();
      twang.type = 'triangle';
      twang.frequency.setValueAtTime(this.jitter(310, 0.05), now + 0.04);
      twang.frequency.exponentialRampToValueAtTime(440, now + 0.18);
      tg.gain.setValueAtTime(0.0001, now + 0.04);
      tg.gain.linearRampToValueAtTime(0.08, now + 0.08);
      tg.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
      twang.connect(tg);
      tg.connect(dest);
      twang.start(now + 0.04);
      twang.stop(now + 0.24);
    } else if (kind === 'ram') {
      // Beast snort + stone hoof scrape
      this.playFilteredNoise({
        color: 'brown',
        filterType: 'bandpass',
        startFreq: 190,
        endFreq: 420,
        q: 1.1,
        gain: 0.3,
        duration: 0.15,
        attack: 0.015,
      });
      this.playFilteredNoise({
        color: 'brown',
        filterType: 'bandpass',
        startFreq: 260,
        endFreq: 520,
        q: 1.2,
        gain: 0.32,
        duration: 0.17,
        attack: 0.015,
        delay: 0.16,
      });
    } else if (kind === 'snuffer') {
      // Vacuum cold wind siphon
      this.playFilteredNoise({
        color: 'pink',
        filterType: 'bandpass',
        startFreq: 280,
        endFreq: 760,
        q: 1.5,
        gain: 0.18,
        duration: 0.32,
        attack: 0.05,
        reverbWet: 0.3,
      });
    } else {
      // Warden ominous war-horn swell + armor draw breath
      const horn = this.ctx.createOscillator();
      const mod = this.ctx.createOscillator();
      const modGain = this.ctx.createGain();
      const lp = this.ctx.createBiquadFilter();
      const hg = this.ctx.createGain();

      horn.type = 'triangle';
      horn.frequency.setValueAtTime(this.jitter(82, 0.03), now);
      horn.frequency.linearRampToValueAtTime(98, now + 0.26);

      mod.type = 'sine';
      mod.frequency.setValueAtTime(28, now);
      modGain.gain.value = 18;
      mod.connect(modGain);
      modGain.connect(horn.frequency);

      lp.type = 'lowpass';
      lp.frequency.value = 420;

      hg.gain.setValueAtTime(0.0001, now);
      hg.gain.linearRampToValueAtTime(0.18, now + 0.07);
      hg.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);

      horn.connect(lp);
      lp.connect(hg);
      hg.connect(dest);
      horn.start(now);
      mod.start(now);
      horn.stop(now + 0.38);
      mod.stop(now + 0.38);

      this.playFilteredNoise({
        color: 'brown',
        filterType: 'lowpass',
        startFreq: 240,
        endFreq: 540,
        q: 0.8,
        gain: 0.22,
        duration: 0.32,
        attack: 0.06,
        reverbWet: 0.3,
      });
    }
  }

  /**
   * Archer fire-rocket arrow (hiya) launch foley:
   * 1. Crisp bowstring release twang + nock snap at t = 0
   * 2. Pressurized black-powder rocket ignition hiss ("FSHH-ZOOO!")
   * 3. Subtle Doppler-whistling kabura-ya arrowhead tail across flight
   */
  playArcherRocketLaunch(pan = 0): void {
    if (!this.ready() || !this.ctx || !this.masterGain || !this.pinkBuffer || !this.whiteBuffer) return;
    const now = this.ctx.currentTime;
    const clampedPan = Math.max(-0.7, Math.min(0.7, pan));
    const dest = this.createRoute(clampedPan, 0.22) ?? this.masterGain;

    // 1. Snappy bowstring release pluck
    const twang = this.ctx.createOscillator();
    const tg = this.ctx.createGain();
    twang.type = 'triangle';
    twang.frequency.setValueAtTime(this.jitter(275, 0.06), now);
    twang.frequency.exponentialRampToValueAtTime(92, now + 0.062);
    tg.gain.setValueAtTime(0.0001, now);
    tg.gain.linearRampToValueAtTime(0.24, now + 0.004);
    tg.gain.exponentialRampToValueAtTime(0.0001, now + 0.072);
    twang.connect(tg);
    tg.connect(dest);
    twang.start(now);
    twang.stop(now + 0.08);

    // 2. Black-powder rocket ignition burst & burning propellant hiss
    const hissDur = 0.23;
    const hissSrc = this.ctx.createBufferSource();
    hissSrc.buffer = this.whiteBuffer;
    const hissBp = this.ctx.createBiquadFilter();
    hissBp.type = 'bandpass';
    hissBp.Q.value = 1.05;
    hissBp.frequency.setValueAtTime(this.jitter(760, 0.06), now + 0.004);
    hissBp.frequency.exponentialRampToValueAtTime(this.jitter(3250, 0.06), now + 0.042);
    hissBp.frequency.exponentialRampToValueAtTime(1080, now + hissDur);

    const hissPre = this.ctx.createGain();
    hissPre.gain.value = 2.2;
    const hissDrive = this.ctx.createWaveShaper();
    if (this.growlCurve) hissDrive.curve = this.growlCurve;
    const hissG = this.ctx.createGain();
    hissG.gain.setValueAtTime(0.0001, now + 0.004);
    hissG.gain.linearRampToValueAtTime(0.68, now + 0.022);
    hissG.gain.exponentialRampToValueAtTime(0.0001, now + hissDur);

    hissSrc.connect(hissBp);
    hissBp.connect(hissPre);
    hissPre.connect(hissDrive);
    hissDrive.connect(hissG);
    hissG.connect(dest);
    const wOff = Math.random() * Math.max(0.01, this.whiteBuffer.duration - hissDur - 0.1);
    hissSrc.start(now + 0.004, wOff, hissDur + 0.02);
    hissSrc.stop(now + hissDur + 0.03);

    // 3. Whistling rocket flight tail (filtered aerodynamic whistle descending as rocket speeds away)
    this.playFilteredNoise({
      color: 'pink',
      filterType: 'bandpass',
      startFreq: this.jitter(2450, 0.05),
      endFreq: 1180,
      q: 4.4,
      gain: 0.72,
      duration: 0.28,
      attack: 0.022,
      delay: 0.016,
      pan: clampedPan,
      reverbWet: 0.26,
    });
  }

  /**
   * Compact ember-rocket pop & stone-spark crack when an Archer dart hits a pillar, wall, or target.
   */
  playArcherRocketImpact(pan = 0, onPillar = false): void {
    if (!this.ready() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const clampedPan = Math.max(-0.7, Math.min(0.7, pan));
    const dest = this.createRoute(clampedPan, onPillar ? 0.24 : 0.16) ?? this.masterGain;

    // Tight propellant pop
    const pop = this.ctx.createOscillator();
    const pg = this.ctx.createGain();
    pop.type = 'sine';
    pop.frequency.setValueAtTime(this.jitter(onPillar ? 220 : 185, 0.07), now);
    pop.frequency.exponentialRampToValueAtTime(52, now + 0.082);
    pg.gain.setValueAtTime(onPillar ? 0.68 : 0.56, now);
    pg.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);
    pop.connect(pg);
    pg.connect(dest);
    pop.start(now);
    pop.stop(now + 0.105);

    // Crisp ember/stone spark burst
    this.playFilteredNoise({
      color: 'white',
      filterType: 'bandpass',
      startFreq: this.jitter(onPillar ? 2850 : 2100, 0.08),
      endFreq: 480,
      q: 0.95,
      gain: onPillar ? 1.65 : 1.35,
      duration: 0.1,
      attack: 0.003,
      pan: clampedPan,
      reverbWet: 0.2,
    });
  }

  playPillarCrash(): void {
    this.playHit(true, true);
    this.playFilteredNoise({
      color: 'brown',
      filterType: 'lowpass',
      startFreq: 420,
      endFreq: 68,
      q: 0.75,
      gain: 0.48,
      duration: 0.38,
      attack: 0.008,
      reverbWet: 0.28,
    });
    this.playBell(146.83, 0.22, 1.05);
  }

  playPlayerHurt(): void {
    this.playFilteredNoise({
      color: 'brown',
      filterType: 'lowpass',
      startFreq: 640,
      endFreq: 110,
      q: 0.8,
      gain: 0.36,
      duration: 0.22,
      attack: 0.005,
    });
    this.playBell(138.59, 0.26, 0.7);
  }

  playWaveClear(): void {
    this.playBell(196.0, 0.3, 2.2);
    this.playBell(293.66, 0.22, 1.8, 0.11);
    this.playBell(392.0, 0.18, 1.6, 0.24);
  }

  playVictory(): void {
    [293.66, 392.0, 440.0, 587.33].forEach((f, idx) => {
      this.playBell(f, 0.24, 2.1, idx * 0.14);
    });
  }

  playDefeat(): void {
    this.playBell(174.61, 0.28, 2.1);
    this.playBell(146.83, 0.24, 2.2, 0.26);
  }

  /**
   * Organic cinema-grade demonic boss roar using FM-glottal vocal pulses (no buzzy sawtooth!),
   * pink/brown breath turbulence, broad multi-formant throat filtering, and deep sub-chest drop.
   */
  playBossRoar(kind: 'arrival' | 'strain' | 'evolve' | 'cleave' | 'slam' = 'arrival'): void {
    if (!this.ready() || !this.ctx || !this.masterGain || !this.pinkBuffer || !this.brownBuffer) {
      return;
    }
    const now = this.ctx.currentTime;
    const isEvolve = kind === 'evolve';
    const isCleave = kind === 'cleave';
    const isStrain = kind === 'strain';
    const isSlam = kind === 'slam';

    const dur = isEvolve ? 1.5 : kind === 'arrival' ? 1.1 : isStrain ? 0.68 : isSlam ? 0.56 : 0.38;
    const peakGain = isEvolve ? 0.64 : kind === 'arrival' ? 0.54 : isSlam ? 0.48 : isStrain ? 0.38 : 0.38;
    const reverbWet = isEvolve ? 0.52 : kind === 'arrival' ? 0.44 : 0.3;

    const dest = this.createRoute(0, reverbWet) ?? this.masterGain;

    // Master roar envelope
    const roarGain = this.ctx.createGain();
    roarGain.gain.setValueAtTime(0.0001, now);
    roarGain.gain.linearRampToValueAtTime(peakGain, now + (isCleave ? 0.035 : 0.085));
    roarGain.gain.setValueAtTime(peakGain * 0.9, now + dur * 0.42);
    roarGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    roarGain.connect(dest);

    // Warm soft-clip throat saturation (pre-lowpassed so it stays guttural & organic, never buzzy)
    const preWarmth = this.ctx.createBiquadFilter();
    preWarmth.type = 'lowpass';
    preWarmth.frequency.value = isEvolve ? 720 : 580;

    const shaper = this.ctx.createWaveShaper();
    if (this.growlCurve) shaper.curve = this.growlCurve;
    shaper.oversample = '2x';
    preWarmth.connect(shaper);

    // 3 Broad natural throat/mouth formants ("UHH -> RAAH -> OOH")
    const f1 = this.ctx.createBiquadFilter();
    f1.type = 'bandpass';
    f1.Q.value = 1.6;
    f1.frequency.setValueAtTime(isStrain ? 240 : isEvolve ? 420 : 350, now);
    f1.frequency.exponentialRampToValueAtTime(isStrain ? 380 : 185, now + dur);

    const f2 = this.ctx.createBiquadFilter();
    f2.type = 'bandpass';
    f2.Q.value = 1.9;
    f2.frequency.setValueAtTime(isEvolve ? 940 : 800, now);
    f2.frequency.exponentialRampToValueAtTime(420, now + dur);

    const f3 = this.ctx.createBiquadFilter();
    f3.type = 'bandpass';
    f3.Q.value = 1.5;
    f3.frequency.setValueAtTime(1420, now);
    f3.frequency.exponentialRampToValueAtTime(760, now + dur);

    const g1 = this.ctx.createGain();
    g1.gain.value = 0.95;
    const g2 = this.ctx.createGain();
    g2.gain.value = 0.52;
    const g3 = this.ctx.createGain();
    g3.gain.value = 0.2;

    shaper.connect(f1);
    shaper.connect(f2);
    shaper.connect(f3);
    f1.connect(g1);
    f2.connect(g2);
    f3.connect(g3);
    g1.connect(roarGain);
    g2.connect(roarGain);
    g3.connect(roarGain);

    // FM-modulated glottal pulse (real creature vocal flap vibration, deep chest octave!)
    const startPitch = isEvolve ? 86 : isCleave ? 98 : isSlam ? 78 : isStrain ? 58 : 76;
    const endPitch = isEvolve ? 38 : isCleave ? 52 : isSlam ? 38 : isStrain ? 44 : 40;
    const voiceRatios = isEvolve ? [1.0, 1.5] : [1.0];

    for (const vr of voiceRatios) {
      const carrier = this.ctx.createOscillator();
      carrier.type = 'triangle';
      const p0 = this.jitter(startPitch * vr, 0.03);
      carrier.frequency.setValueAtTime(p0, now);
      carrier.frequency.linearRampToValueAtTime(
        isStrain ? p0 * 1.24 : p0 * 1.07,
        now + Math.min(0.12, dur * 0.22)
      );
      carrier.frequency.exponentialRampToValueAtTime(endPitch * vr, now + dur);

      // Glottal flap FM modulator gives coarse organic throat rattle
      const glottalMod = this.ctx.createOscillator();
      glottalMod.type = 'sine';
      glottalMod.frequency.setValueAtTime(isEvolve ? 29 : 33, now);
      glottalMod.frequency.linearRampToValueAtTime(21, now + dur);
      const glottalDepth = this.ctx.createGain();
      glottalDepth.gain.setValueAtTime(isEvolve ? 34 : 26, now);
      glottalMod.connect(glottalDepth);
      glottalDepth.connect(carrier.frequency);

      const cg = this.ctx.createGain();
      cg.gain.value = vr > 1.2 ? 0.34 : 0.72;
      carrier.connect(cg);
      cg.connect(preWarmth);

      carrier.start(now);
      glottalMod.start(now);
      carrier.stop(now + dur + 0.05);
      glottalMod.stop(now + dur + 0.05);
    }

    // Thick brown+pink lung roar air forced through the vocal formants
    const breath = this.ctx.createBufferSource();
    breath.buffer = this.pinkBuffer;
    const bg = this.ctx.createGain();
    bg.gain.setValueAtTime(0.0001, now);
    bg.gain.linearRampToValueAtTime(isEvolve ? 0.78 : 0.62, now + 0.06);
    bg.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    breath.connect(bg);
    bg.connect(f1);
    bg.connect(f2);
    bg.connect(f3);
    const pOff = Math.random() * Math.max(0.01, this.pinkBuffer.duration - dur - 0.1);
    breath.start(now, pOff, dur + 0.05);
    breath.stop(now + dur + 0.06);

    const chestBreath = this.ctx.createBufferSource();
    chestBreath.buffer = this.brownBuffer;
    const cbg = this.ctx.createGain();
    cbg.gain.setValueAtTime(0.0001, now);
    cbg.gain.linearRampToValueAtTime(0.68, now + 0.07);
    cbg.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    chestBreath.connect(cbg);
    cbg.connect(preWarmth);
    const bOff = Math.random() * Math.max(0.01, this.brownBuffer.duration - dur - 0.1);
    chestBreath.start(now, bOff, dur + 0.05);
    chestBreath.stop(now + dur + 0.06);

    // Sub-chest foundation rumble
    const sub = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(isEvolve ? 74 : 64, now);
    sub.frequency.exponentialRampToValueAtTime(32, now + dur);
    sg.gain.setValueAtTime(0.0001, now);
    sg.gain.linearRampToValueAtTime(isEvolve ? 0.42 : 0.3, now + 0.07);
    sg.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    sub.connect(sg);
    sg.connect(dest);
    sub.start(now);
    sub.stop(now + dur + 0.05);
  }

  /** Massive halberd wind-shear cleave + optional molten wave crackle & Phase II battle snarl */
  playBossCleave(isSecond = false, isPhase2 = false): void {
    this.playFilteredNoise({
      color: 'brown',
      filterType: 'lowpass',
      startFreq: this.jitter(isSecond ? 920 : 760, 0.06),
      endFreq: 110,
      q: 0.72,
      gain: isPhase2 ? 0.56 : 0.46,
      duration: isPhase2 ? 0.28 : 0.24,
      attack: 0.014,
      reverbWet: 0.26,
    });
    this.playFilteredNoise({
      color: 'pink',
      filterType: 'bandpass',
      startFreq: this.jitter(isSecond ? 1750 : 1450, 0.06),
      endFreq: 320,
      q: 1.0,
      gain: 0.32,
      duration: 0.2,
      attack: 0.01,
      reverbWet: 0.28,
    });
    if (isPhase2 && !isSecond) {
      this.playBossRoar('cleave');
    }
  }

  /** Heavy cloak/air displacement when the Warden leaps skyward for Meteor Slam */
  playBossLeap(): void {
    this.playFilteredNoise({
      color: 'pink',
      filterType: 'lowpass',
      startFreq: 260,
      endFreq: 1400,
      q: 0.7,
      gain: 0.42,
      duration: 0.24,
      attack: 0.015,
      reverbWet: 0.24,
    });
    this.playFilteredNoise({
      color: 'brown',
      filterType: 'lowpass',
      startFreq: 320,
      endFreq: 95,
      q: 0.7,
      gain: 0.34,
      duration: 0.14,
      attack: 0.008,
    });
  }

  /** Fiery ember burst + dark bronze pulse on Spiral Volley / Blood-Star Helix rings */
  playBossVolley(isPhase2 = false): void {
    this.playFilteredNoise({
      color: 'pink',
      filterType: 'bandpass',
      startFreq: isPhase2 ? 1280 : 980,
      endFreq: 360,
      q: 1.05,
      gain: isPhase2 ? 0.28 : 0.22,
      duration: 0.2,
      attack: 0.01,
      reverbWet: 0.3,
    });
    this.playBell(isPhase2 ? 220 : 196, 0.18, 0.65);
  }

  /** Deep ominous temple bell toll + rising wind swell signaling the Eclipse Warden's descent */
  playBossArrivalOmen(): void {
    this.playBell(98.0, 0.34, 2.8);
    this.playBell(146.83, 0.14, 2.2);
    this.playFilteredNoise({
      color: 'pink',
      filterType: 'lowpass',
      startFreq: 160,
      endFreq: 960,
      q: 0.75,
      gain: 0.28,
      duration: 0.95,
      attack: 0.12,
      reverbWet: 0.36,
    });
  }

  /** Thunderous impact boom + demonic arrival roar when the Warden slams into the courtyard */
  playBossLanding(): void {
    this.playHit(true, true);
    this.playFilteredNoise({
      color: 'brown',
      filterType: 'lowpass',
      startFreq: 480,
      endFreq: 56,
      q: 0.72,
      gain: 0.56,
      duration: 0.52,
      attack: 0.008,
      reverbWet: 0.34,
    });
    this.playBell(82.41, 0.34, 2.6);
    setTimeout(() => this.playBossRoar('arrival'), 90);
    this.playBell(123.47, 0.2, 1.8, 0.11);
  }

  /** Dramatic molten eruption + Phase II awakening roar + twin dissonant temple gong chord */
  playBossEvolve(): void {
    this.playHit(true, true);
    this.playFilteredNoise({
      color: 'pink',
      filterType: 'lowpass',
      startFreq: 240,
      midFreq: 1850,
      midTime: 0.14,
      endFreq: 220,
      q: 0.75,
      gain: 0.52,
      duration: 0.68,
      attack: 0.02,
      reverbWet: 0.44,
    });
    this.playBossRoar('evolve');
    this.playBell(98.0, 0.36, 3.0);
    this.playBell(146.83, 0.26, 2.6, 0.09);
    this.playBell(233.08, 0.2, 2.2, 0.19);
  }

  /** Cascading temple bell chord when completing a Duo Resonance */
  playResonanceChord(): void {
    this.playFilteredNoise({
      color: 'pink',
      filterType: 'bandpass',
      startFreq: 420,
      endFreq: 1850,
      q: 0.9,
      gain: 0.18,
      duration: 0.45,
      attack: 0.04,
      reverbWet: 0.38,
    });
    this.playBell(587.33, 0.24, 1.8, 0);
    this.playBell(783.99, 0.2, 1.7, 0.07);
    this.playBell(1046.5, 0.18, 1.6, 0.14);
    this.playBell(1174.66, 0.15, 2.0, 0.22);
  }

  /** Delicate ascending pentatonic chime when collecting dropped Cinders */
  playCinderPickup(step = 0): void {
    const scale = [659.25, 783.99, 880.0, 1046.5, 1174.66];
    const base = scale[Math.abs(step) % scale.length];
    this.playBell(this.jitter(base, 0.02), 0.15, 0.55);
  }

  /** Subtle warm harmonic chime on 5x / 10x / 15x kill streak milestones */
  playComboMilestone(combo: number): void {
    const root = combo >= 15 ? 783.99 : combo >= 10 ? 659.25 : 587.33;
    this.playBell(root, 0.14, 0.85, 0);
    this.playBell(root * 1.5, 0.1, 0.95, 0.055);
  }

  /** Whisper Twin-Bell jade-wind projectile release */
  playWindBlade(): void {
    this.playFilteredNoise({
      color: 'white',
      filterType: 'bandpass',
      startFreq: this.jitter(2200, 0.06),
      endFreq: 980,
      q: 2.8,
      gain: 0.42,
      duration: 0.16,
      attack: 0.008,
      reverbWet: 0.24,
    });
    this.playBell(this.jitter(987.77, 0.03), 0.12, 0.5);
  }

  /** Sunken Bronze heavy 3rd-hit earth tremor slam */
  playTremorSlam(): void {
    this.playHit(true, true);
    this.playFilteredNoise({
      color: 'brown',
      filterType: 'lowpass',
      startFreq: 380,
      endFreq: 68,
      q: 0.72,
      gain: 0.48,
      duration: 0.34,
      attack: 0.006,
      reverbWet: 0.3,
    });
    this.playBell(110.0, 0.24, 1.35);
  }

  /** Luminous crisp harmonic bell chord on a frame-tight Perfect Parry */
  playPerfectParry(): void {
    this.playParryDeflect();
    this.playBell(1174.66, 0.2, 1.15, 0);
    this.playBell(1567.98, 0.16, 1.25, 0.045);
  }

  /** Warm metallic anvil chime + ascending chord when forging a Sanctuary upgrade */
  playForgeUpgrade(): void {
    this.playBell(440.0, 0.22, 1.2, 0);
    this.playBell(659.25, 0.18, 1.35, 0.06);
    this.playBell(880.0, 0.16, 1.5, 0.12);
  }

  /** Golden sanctuary ward absorption chime when Iron Bastion blocks a hit */
  playBastionWardBreak(): void {
    this.playBell(329.63, 0.28, 1.35, 0);
    this.playBell(659.25, 0.22, 1.2, 0.03);
    this.playFilteredNoise({
      color: 'pink',
      filterType: 'bandpass',
      startFreq: 1400,
      endFreq: 420,
      q: 1.1,
      gain: 0.26,
      duration: 0.24,
      attack: 0.01,
      reverbWet: 0.28,
    });
  }

  /** Crisp dry lacquered-wood UI click */
  playUiClick(): void {
    if (!this.ready() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.024);
    g.gain.setValueAtTime(0.1, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.035);
  }

  tickAmbient(dt: number, active: boolean, bossTension = 0): void {
    if (!active || this.muted || !this.ctx || !this.masterGain || this.ctx.state !== 'running') {
      return;
    }
    this.ambientTimer -= dt;
    if (this.ambientTimer <= 0) {
      const tense = bossTension > 0.45;
      this.ambientTimer = tense ? 2.8 + Math.random() * 2.8 : 3.4 + Math.random() * 4.0;
      const pool = tense ? this.tensePentatonic : this.pentatonic;
      const note = pool[Math.floor(Math.random() * pool.length)];
      this.playBell(note, tense ? 0.024 : 0.028, tense ? 2.6 : 2.2);
    }
  }
}
