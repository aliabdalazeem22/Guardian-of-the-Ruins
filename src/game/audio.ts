import { BossId, HeroId } from './types';

class ProceduralAudioEngine {
  private ctx: AudioContext | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private enabled = true;
  private musicEnabled = true;
  private sfxVolume = 0.85;
  private musicVolume = 0.4;
  private lastStepTime = 0;

  private musicTimerId: number | null = null;
  private musicStep = 0;
  private isPlayingPhase = false;
  private activeBoss: BossId | null = null;

  setEnabled(value: boolean) {
    this.enabled = value;
    this.syncGains();
    if (value && this.musicEnabled && this.isPlayingPhase) {
      this.startAmbientLoop();
    } else if (!value) {
      this.stopAmbientLoop();
    }
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  setMusicEnabled(value: boolean) {
    this.musicEnabled = value;
    this.syncGains();
    if (this.enabled && this.musicEnabled && this.isPlayingPhase) {
      this.startAmbientLoop();
    } else {
      this.stopAmbientLoop();
    }
  }

  isMusicEnabled(): boolean {
    return this.musicEnabled;
  }

  setSfxVolume(vol: number) {
    this.sfxVolume = Math.max(0, Math.min(1, vol));
    this.syncGains();
  }

  getSfxVolume(): number {
    return this.sfxVolume;
  }

  setMusicVolume(vol: number) {
    this.musicVolume = Math.max(0, Math.min(1, vol));
    this.syncGains();
  }

  getMusicVolume(): number {
    return this.musicVolume;
  }

  setPlayingPhase(playing: boolean) {
    this.isPlayingPhase = playing;
    if (playing && this.enabled && this.musicEnabled) {
      this.startAmbientLoop();
    } else if (!playing) {
      this.stopAmbientLoop();
    }
  }

  setBossMode(bossId: BossId | null) {
    if (this.activeBoss === bossId) return;
    this.activeBoss = bossId;
    if (this.musicTimerId !== null) {
      this.stopAmbientLoop();
      if (this.enabled && this.musicEnabled && this.isPlayingPhase) {
        this.startAmbientLoop();
      }
    }
  }

  private syncGains() {
    if (!this.ctx || !this.sfxGain || !this.musicGain) return;
    const now = this.ctx.currentTime;
    this.sfxGain.gain.setTargetAtTime(this.enabled ? this.sfxVolume : 0, now, 0.02);
    this.musicGain.gain.setTargetAtTime(
      this.enabled && this.musicEnabled ? this.musicVolume * 0.32 : 0,
      now,
      0.08
    );
  }

  private ensureContext(): AudioContext | null {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.setValueAtTime(-14, this.ctx.currentTime);
      this.compressor.knee.setValueAtTime(18, this.ctx.currentTime);
      this.compressor.ratio.setValueAtTime(4, this.ctx.currentTime);
      this.compressor.connect(this.ctx.destination);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxVolume;
      this.sfxGain.connect(this.compressor);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicEnabled ? this.musicVolume * 0.32 : 0;
      this.musicGain.connect(this.compressor);

      // Pre-build 1.5s white noise buffer
      const sr = this.ctx.sampleRate;
      const buf = this.ctx.createBuffer(1, Math.floor(sr * 1.5), sr);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.syncGains();
    return this.ctx;
  }

  private playFilteredNoise(
    duration: number,
    filterType: BiquadFilterType,
    freqStart: number,
    freqEnd: number,
    gainPeak: number,
    q = 1.8,
    delay = 0
  ) {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || !this.noiseBuffer) return;

    const t = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.setValueAtTime(q, t);
    filter.frequency.setValueAtTime(Math.max(40, freqStart), t);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t + duration);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gainPeak, t + Math.min(0.015, duration * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);

    src.start(t, Math.random() * 0.6, duration + 0.02);
  }

  private playTone(
    type: OscillatorType,
    freqStart: number,
    freqEnd: number,
    duration: number,
    gainPeak: number,
    delay = 0,
    bus: 'sfx' | 'music' = 'sfx'
  ) {
    const ctx = this.ensureContext();
    const out = bus === 'music' ? this.musicGain : this.sfxGain;
    if (!ctx || !out) return;

    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freqStart), t);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t + duration);
    }

    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gainPeak, t + Math.min(0.012, duration * 0.25));
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);

    osc.connect(g);
    g.connect(out);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  private startAmbientLoop() {
    if (this.musicTimerId !== null) return;

    const calmMelody = [
      293.66, 349.23, 440.0, 523.25, 440.0, 349.23, 392.0, 440.0,
      261.63, 329.63, 392.0, 523.25, 440.0, 392.0, 329.63, 293.66,
    ];
    const calmBass = [146.83, 146.83, 130.81, 130.81, 116.54, 116.54, 130.81, 146.83];

    // Intense minor boss theme
    const bossMelody = [
      220.0, 261.63, 329.63, 246.94, 220.0, 349.23, 329.63, 261.63,
      196.0, 246.94, 293.66, 329.63, 220.0, 261.63, 207.65, 164.81,
    ];
    const bossBass = [110.0, 110.0, 98.0, 110.0, 87.31, 98.0, 110.0, 82.41];

    const intervalMs = this.activeBoss ? 220 : 340;

    this.musicTimerId = window.setInterval(() => {
      if (!this.enabled || !this.musicEnabled || !this.isPlayingPhase) return;
      if (!this.ctx || this.ctx.state !== 'running') return;

      const isBoss = this.activeBoss !== null;
      const melody = isBoss ? bossMelody : calmMelody;
      const bass = isBoss ? bossBass : calmBass;

      const idx = this.musicStep % melody.length;
      const note = melody[idx];
      this.playTone(
        isBoss ? 'sawtooth' : 'triangle',
        note,
        note * 0.998,
        isBoss ? 0.2 : 0.42,
        isBoss ? 0.08 : 0.14,
        0,
        'music'
      );

      if (idx % 2 === 0) {
        const bNote = bass[(idx / 2) % bass.length];
        this.playTone(
          isBoss ? 'triangle' : 'sine',
          bNote,
          bNote,
          isBoss ? 0.38 : 0.72,
          isBoss ? 0.22 : 0.18,
          0,
          'music'
        );
      }
      if (!isBoss && idx % 8 === 0) {
        const src = this.ctx.createBufferSource();
        if (this.noiseBuffer && this.musicGain) {
          const t = this.ctx.currentTime;
          src.buffer = this.noiseBuffer;
          const filter = this.ctx.createBiquadFilter();
          filter.type = 'lowpass';
          filter.frequency.setValueAtTime(380, t);
          const g = this.ctx.createGain();
          g.gain.setValueAtTime(0.001, t);
          g.gain.linearRampToValueAtTime(0.05, t + 0.6);
          g.gain.exponentialRampToValueAtTime(0.001, t + 1.4);
          src.connect(filter);
          filter.connect(g);
          g.connect(this.musicGain);
          src.start(t, 0, 1.45);
        }
      }

      this.musicStep += 1;
    }, intervalMs);
  }

  private stopAmbientLoop() {
    if (this.musicTimerId !== null) {
      clearInterval(this.musicTimerId);
      this.musicTimerId = null;
    }
  }

  playStep(onWater = false) {
    const nowMs = performance.now();
    if (nowMs - this.lastStepTime < 200) return;
    this.lastStepTime = nowMs;

    if (onWater) {
      this.playFilteredNoise(0.09, 'bandpass', 1100, 420, 0.12, 2.2);
      this.playTone('sine', 340, 200, 0.075, 0.08);
    } else {
      this.playFilteredNoise(0.05, 'lowpass', 620, 260, 0.09, 1.2);
      this.playTone('triangle', 155, 78, 0.055, 0.07);
    }
  }

  playJump() {
    this.playTone('triangle', 220, 560, 0.15, 0.14);
    this.playFilteredNoise(0.11, 'highpass', 900, 2400, 0.06, 1.0);
  }

  playLand(onWater = false) {
    if (onWater) {
      this.playFilteredNoise(0.18, 'bandpass', 950, 320, 0.18, 1.5);
      this.playTone('sine', 280, 130, 0.14, 0.1);
    } else {
      this.playTone('triangle', 125, 58, 0.09, 0.11);
      this.playFilteredNoise(0.07, 'lowpass', 480, 180, 0.09, 1.0);
    }
  }

  playHeroDash(heroId: HeroId) {
    switch (heroId) {
      case 'mage':
        // Crystal blink shimmer
        this.playTone('sine', 520, 1180, 0.18, 0.13);
        this.playTone('triangle', 880, 1480, 0.16, 0.09, 0.02);
        this.playFilteredNoise(0.16, 'bandpass', 2400, 4200, 0.08, 3.0);
        break;
      case 'knight':
        // Heavy armored lunge
        this.playFilteredNoise(0.18, 'bandpass', 900, 350, 0.16, 1.4);
        this.playTone('sawtooth', 190, 95, 0.14, 0.12);
        break;
      case 'archer':
        // Swift wind step
        this.playFilteredNoise(0.16, 'highpass', 1400, 3600, 0.14, 1.8);
        this.playTone('triangle', 460, 240, 0.12, 0.09);
        break;
      case 'robot':
        // Electric thruster boost
        this.playTone('sawtooth', 320, 680, 0.15, 0.12);
        this.playFilteredNoise(0.14, 'bandpass', 1800, 800, 0.11, 2.5);
        break;
    }
  }

  playHeroAttack(heroId: HeroId) {
    switch (heroId) {
      case 'archer':
        // Bowstring twang + whistling flaming arrow
        this.playTone('triangle', 310, 135, 0.09, 0.16);
        this.playFilteredNoise(0.13, 'bandpass', 3600, 1100, 0.15, 2.6);
        this.playTone('sine', 920, 520, 0.07, 0.06, 0.015);
        break;

      case 'mage':
        // Crystalline harmonic spell cast
        this.playTone('sine', 660, 990, 0.18, 0.13);
        this.playTone('triangle', 990, 1320, 0.2, 0.1, 0.025);
        this.playTone('sine', 1320, 1760, 0.18, 0.07, 0.045);
        this.playFilteredNoise(0.15, 'bandpass', 2600, 4800, 0.08, 3.2);
        break;

      case 'knight':
        // Crisp steel sword slash + metallic overtone ring
        this.playFilteredNoise(0.16, 'bandpass', 2600, 520, 0.22, 1.9);
        this.playTone('sawtooth', 180, 75, 0.12, 0.14);
        this.playTone('triangle', 1240, 920, 0.16, 0.09, 0.01);
        this.playTone('sine', 1780, 1460, 0.15, 0.06, 0.015);
        break;

      case 'robot':
        // High-voltage electric arc zap!
        this.playTone('sawtooth', 980, 280, 0.09, 0.15);
        this.playTone('square', 640, 1120, 0.07, 0.08, 0.03);
        this.playFilteredNoise(0.11, 'highpass', 2800, 5400, 0.15, 3.0);
        break;
    }
  }

  playHeroSpecial(heroId: HeroId) {
    switch (heroId) {
      case 'archer':
        // 5-arrow blazing volley cascade
        for (let i = 0; i < 4; i++) {
          this.playTone('triangle', 340 + i * 35, 140, 0.09, 0.13, i * 0.035);
          this.playFilteredNoise(0.11, 'bandpass', 3800, 1300, 0.12, 2.4, i * 0.035);
        }
        this.playFilteredNoise(0.28, 'lowpass', 1400, 320, 0.18, 1.2, 0.04);
        break;

      case 'mage':
        // Crystal Nova chord + shattering starlight chime
        [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, idx) => {
          this.playTone('sine', f, f * 1.02, 0.35, 0.11, idx * 0.03);
        });
        this.playTone('triangle', 220, 80, 0.32, 0.16, 0.04);
        this.playFilteredNoise(0.28, 'bandpass', 3200, 1600, 0.12, 2.8);
        break;

      case 'knight':
        // Spinning Whirlwind Blade + seismic slam
        this.playFilteredNoise(0.26, 'bandpass', 2800, 480, 0.24, 1.8);
        this.playFilteredNoise(0.22, 'bandpass', 2200, 620, 0.18, 2.0, 0.11);
        this.playTone('triangle', 1420, 880, 0.22, 0.1);
        this.playTone('sawtooth', 140, 52, 0.25, 0.2, 0.03);
        break;

      case 'robot':
        // EMP Electric Overload + Chain Thunder Snap
        this.playTone('sawtooth', 1200, 140, 0.26, 0.18);
        this.playTone('square', 780, 90, 0.28, 0.12, 0.02);
        this.playFilteredNoise(0.26, 'bandpass', 4200, 900, 0.24, 2.2);
        this.playFilteredNoise(0.16, 'highpass', 3200, 6200, 0.16, 3.0, 0.09);
        break;
    }
  }

  playHeroImpact(heroId: HeroId) {
    switch (heroId) {
      case 'archer':
        this.playTone('triangle', 240, 95, 0.1, 0.13);
        this.playFilteredNoise(0.08, 'bandpass', 1800, 700, 0.1, 1.5);
        break;
      case 'mage':
        this.playTone('sine', 1040, 580, 0.14, 0.11);
        this.playTone('triangle', 1480, 860, 0.12, 0.08, 0.015);
        break;
      case 'knight':
        this.playTone('sawtooth', 165, 65, 0.12, 0.16);
        this.playTone('triangle', 980, 640, 0.1, 0.08);
        break;
      case 'robot':
        // Electric zap crackle
        this.playTone('square', 880, 260, 0.09, 0.12);
        this.playFilteredNoise(0.09, 'highpass', 3200, 5800, 0.14, 2.8);
        break;
    }
  }

  playHit(isPlayerHurt = false) {
    if (isPlayerHurt) {
      this.playTone('sawtooth', 180, 62, 0.2, 0.22);
      this.playTone('square', 110, 48, 0.22, 0.14, 0.02);
      this.playFilteredNoise(0.15, 'lowpass', 900, 240, 0.15, 1.4);
    } else {
      this.playTone('triangle', 320, 120, 0.11, 0.13);
    }
  }

  playMonsterDefeat(
    kind:
      | 'slime'
      | 'golem'
      | 'beetle'
      | 'wraith'
      | 'ember'
      | 'spirit'
      | 'void_knight'
      | 'lightning_beast' = 'slime'
  ) {
    if (kind === 'golem') {
      this.playTone('sawtooth', 130, 42, 0.28, 0.2);
      this.playFilteredNoise(0.24, 'lowpass', 720, 160, 0.2, 1.1);
      this.playTone('triangle', 360, 540, 0.18, 0.12, 0.08);
    } else if (kind === 'void_knight') {
      this.playTone('sawtooth', 160, 46, 0.3, 0.22);
      this.playTone('triangle', 740, 310, 0.24, 0.14, 0.02);
      this.playFilteredNoise(0.26, 'bandpass', 1900, 380, 0.2, 1.8);
    } else if (kind === 'lightning_beast') {
      this.playTone('sawtooth', 1100, 180, 0.22, 0.18);
      this.playTone('square', 680, 1280, 0.16, 0.11, 0.03);
      this.playFilteredNoise(0.24, 'highpass', 2600, 5600, 0.2, 2.8);
    } else if (kind === 'spirit') {
      this.playTone('sine', 1080, 420, 0.32, 0.14);
      this.playTone('triangle', 1360, 880, 0.26, 0.1, 0.04);
      this.playFilteredNoise(0.22, 'highpass', 2400, 4600, 0.12, 2.4);
    } else if (kind === 'ember') {
      this.playTone('sawtooth', 210, 58, 0.26, 0.2);
      this.playFilteredNoise(0.22, 'bandpass', 1600, 320, 0.2, 1.6);
      this.playTone('triangle', 520, 780, 0.16, 0.1, 0.05);
    } else if (kind === 'wraith') {
      this.playTone('sine', 920, 320, 0.28, 0.14);
      this.playFilteredNoise(0.2, 'highpass', 2200, 4200, 0.14, 2.2);
      this.playTone('triangle', 640, 960, 0.18, 0.1, 0.06);
    } else if (kind === 'beetle') {
      this.playFilteredNoise(0.14, 'bandpass', 2400, 900, 0.16, 2.5);
      [380, 560, 760].forEach((f, idx) =>
        this.playTone('square', f, f * 1.15, 0.11, 0.09, idx * 0.035)
      );
    } else {
      [320, 480, 640].forEach((f, idx) =>
        this.playTone('triangle', f, f * 1.2, 0.12, 0.11, idx * 0.035)
      );
    }
  }

  playCollectCore(count: number) {
    const scaleStep = [1, 1.125, 1.25, 1.5, 1.667, 2.0][(count - 1) % 6];
    const baseFreq = 440 * scaleStep;
    const notes = [baseFreq, baseFreq * 1.25, baseFreq * 1.5, baseFreq * 2];
    notes.forEach((freq, idx) => {
      this.playTone('triangle', freq, freq, 0.26, 0.14, idx * 0.055);
      this.playTone('sine', freq * 2, freq * 2, 0.18, 0.05, idx * 0.055);
    });
  }

  playShrineHeal() {
    [523.25, 659.25, 783.99].forEach((f, idx) => {
      this.playTone('sine', f, f, 0.26, 0.09, idx * 0.06);
    });
  }

  playVictoryFanfare() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((freq, idx) => {
      this.playTone('triangle', freq, freq, 0.55, 0.18, idx * 0.11);
      this.playTone('sine', freq * 0.5, freq * 0.5, 0.55, 0.12, idx * 0.11);
    });
  }

  playGameOver() {
    const notes = [392.0, 349.23, 311.13, 261.63];
    notes.forEach((freq, idx) => {
      this.playTone('sawtooth', freq, freq * 0.96, 0.42, 0.12, idx * 0.16);
    });
  }

  playPortalWarp() {
    [330, 440, 554.37, 659.25, 880].forEach((f, idx) => {
      this.playTone('sine', f, f * 1.12, 0.35, 0.13, idx * 0.06);
    });
    this.playFilteredNoise(0.55, 'bandpass', 400, 3400, 0.2, 2.2);
  }

  playBossRoar(bossId: BossId) {
    if (bossId === 'magma') {
      this.playTone('sawtooth', 110, 48, 0.75, 0.28);
      this.playFilteredNoise(0.7, 'lowpass', 620, 140, 0.26, 1.2);
    } else if (bossId === 'frost') {
      this.playTone('sawtooth', 640, 210, 0.55, 0.22);
      this.playTone('sine', 1280, 740, 0.48, 0.14, 0.04);
      this.playFilteredNoise(0.5, 'bandpass', 3200, 900, 0.18, 2.5);
    } else if (bossId === 'forest') {
      this.playTone('triangle', 145, 72, 0.7, 0.26);
      this.playTone('sawtooth', 218, 108, 0.65, 0.16, 0.04);
      this.playFilteredNoise(0.6, 'lowpass', 880, 220, 0.2, 1.4);
    } else {
      // Void Reaper dread toll + dark roar
      this.playTone('sine', 440, 435, 0.9, 0.22);
      this.playTone('triangle', 220, 215, 0.95, 0.2);
      this.playTone('sawtooth', 98, 42, 0.85, 0.28, 0.05);
      this.playFilteredNoise(0.65, 'bandpass', 1200, 280, 0.22, 1.8);
    }
  }

  playBossAttack(bossId: BossId, heavy = false) {
    if (bossId === 'magma') {
      this.playTone('sawtooth', heavy ? 130 : 190, 48, heavy ? 0.36 : 0.2, 0.22);
      this.playFilteredNoise(heavy ? 0.35 : 0.18, 'lowpass', 950, 200, 0.22, 1.2);
    } else if (bossId === 'frost') {
      this.playTone('triangle', 760, 320, 0.22, 0.16);
      this.playFilteredNoise(0.24, 'bandpass', 3400, 1100, 0.16, 2.6);
    } else if (bossId === 'forest') {
      this.playTone('triangle', 210, 82, 0.26, 0.18);
      this.playTone('sine', 540, 360, 0.2, 0.11, 0.03);
    } else {
      // Reaper scythe sweep / void blast
      this.playFilteredNoise(0.24, 'bandpass', 2800, 480, 0.24, 2.0);
      this.playTone('sawtooth', heavy ? 150 : 280, 60, 0.28, 0.22);
    }
  }

  playWarningBeep() {
    this.playTone('sine', 820, 620, 0.08, 0.07);
  }

  playBossDefeat(bossId: BossId) {
    this.playTone('sawtooth', 160, 36, 0.75, 0.26);
    this.playFilteredNoise(0.75, 'lowpass', 1400, 140, 0.26, 1.0);
    const notes = bossId === 'reaper' ? [392, 493.88, 587.33, 783.99, 1046.5] : [392, 523.25, 659.25, 783.99];
    notes.forEach((f, idx) => {
      this.playTone('triangle', f, f, 0.45, 0.18, 0.16 + idx * 0.09);
    });
  }

  playChestOpen() {
    this.playFilteredNoise(0.16, 'lowpass', 420, 140, 0.14, 1.4);
    [440, 554.37, 659.25, 880].forEach((f, idx) => {
      this.playTone('triangle', f, f * 1.03, 0.24, 0.13, 0.04 + idx * 0.055);
    });
  }

  playWeaponUpgrade() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      this.playTone('triangle', f, f, 0.34, 0.15, idx * 0.06);
      this.playTone('sine', f * 1.5, f * 1.5, 0.25, 0.07, idx * 0.06 + 0.02);
    });
  }

  playThunder() {
    this.playFilteredNoise(0.22, 'highpass', 1800, 5200, 0.16, 2.2);
    this.playTone('sawtooth', 95, 34, 0.85, 0.22, 0.05);
    this.playFilteredNoise(1.1, 'lowpass', 360, 85, 0.28, 1.1, 0.08);
  }

  playUiClick() {
    this.playTone('sine', 680, 480, 0.05, 0.09);
  }

  dispose() {
    this.stopAmbientLoop();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.compressor = null;
    this.sfxGain = null;
    this.musicGain = null;
    this.noiseBuffer = null;
  }
}

export const gameAudio = new ProceduralAudioEngine();
