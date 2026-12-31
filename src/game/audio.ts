// Zero-dependency procedural Web Audio synthesizer for AIM Cosmos
import { MOODS, arpNoteAt, chordAt, type MusicMood } from './music';

class CosmosAudioEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private droneGain: GainNode | null = null;
  private droneOscs: OscillatorNode[] = [];
  private droneFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  /** Drone loudness for the current world's soundscape (roadmap item 17). */
  private droneLevel = 0.032;
  private windLevel = 0;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(m: boolean): void {
    this.muted = m;
    if (this.droneGain && this.ctx) {
      this.droneGain.gain.setTargetAtTime(m ? 0 : this.droneLevel, this.ctx.currentTime, 0.15);
    }
    if (this.windGain && this.ctx) {
      this.windGain.gain.setTargetAtTime(m ? 0 : this.windLevel, this.ctx.currentTime, 0.15);
    }
    if (this.musicBus && this.ctx) {
      this.musicBus.gain.setTargetAtTime(m || !this.musicOn ? 0 : 1, this.ctx.currentTime, 0.15);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public startAmbient(): void {
    if (this.droneGain) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const gain = ctx.createGain();
    gain.gain.value = this.muted ? 0 : 0.032;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 260;

    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.value = 55;
    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.value = 82.41;

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc1.start();
    osc2.start();
    this.droneGain = gain;
    this.droneOscs = [osc1, osc2];
    this.droneFilter = filter;

    // Wind: looped filtered noise, silent until a soundscape asks for it.
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      last = last * 0.97 + (Math.random() * 2 - 1) * 0.03;
      data[i] = last * 6;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    noise.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 420;
    windFilter.Q.value = 0.6;
    const windGain = ctx.createGain();
    windGain.gain.value = 0;
    noise.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(ctx.destination);
    noise.start();
    this.windGain = windGain;
  }

  /**
   * Retunes the ambient drone for a world: pitch from its biome, a muffled or
   * bright tone from its air pressure, and wind that rises in storms.
   */
  public setSoundscape(s: { lowHz: number; highHz: number; filterHz: number; gain: number; wind: number }): void {
    this.droneLevel = Math.max(0, Math.min(0.06, s.gain));
    this.windLevel = Math.max(0, Math.min(1, s.wind)) * 0.035;
    const ctx = this.ctx;
    if (!ctx || !this.droneGain) return;
    const t = ctx.currentTime;
    this.droneOscs[0]?.frequency.setTargetAtTime(s.lowHz, t, 1.2);
    this.droneOscs[1]?.frequency.setTargetAtTime(s.highHz, t, 1.2);
    this.droneFilter?.frequency.setTargetAtTime(s.filterHz, t, 1.2);
    this.droneGain.gain.setTargetAtTime(this.muted ? 0 : this.droneLevel, t, 1.2);
    this.windGain?.gain.setTargetAtTime(this.muted ? 0 : this.windLevel, t, 1.2);
  }

  // ---------- music that follows the moment (extra item E8) ----------
  private musicOn = true;
  private musicMood: MusicMood | null = null;
  private musicBus: GainNode | null = null;
  private padFilter: BiquadFilterNode | null = null;
  private padOscs: OscillatorNode[] = [];
  private padGains: GainNode[] = [];
  private musicTimer: ReturnType<typeof setTimeout> | null = null;
  private musicStep = 0;

  public isMusicOn(): boolean {
    return this.musicOn;
  }

  public setMusicOn(on: boolean): void {
    this.musicOn = on;
    if (this.musicBus && this.ctx) this.musicBus.gain.setTargetAtTime(on && !this.muted ? 1 : 0, this.ctx.currentTime, 0.4);
  }

  /** Crossfades the score to a new mood. Calling it again with the same mood does nothing. */
  public setMusicMood(mood: MusicMood): void {
    if (mood === this.musicMood) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.musicMood = mood;
    const spec = MOODS[mood];
    if (!this.musicBus) {
      this.musicBus = ctx.createGain();
      this.musicBus.gain.value = this.musicOn && !this.muted ? 1 : 0;
      this.musicBus.connect(ctx.destination);
      this.padFilter = ctx.createBiquadFilter();
      this.padFilter.type = 'lowpass';
      this.padFilter.connect(this.musicBus);
    }
    const t = ctx.currentTime;
    this.padFilter!.frequency.setTargetAtTime(spec.brightness, t, 1.5);
    // Fade the old pad out and bring a new one in on the mood's first chord.
    for (const g of this.padGains) g.gain.setTargetAtTime(0, t, 0.8);
    for (const o of this.padOscs) {
      try {
        o.stop(t + 3);
      } catch {
        /* already stopped */
      }
    }
    this.padGains = [];
    this.padOscs = chordAt(mood, 0).map((f) => {
      const o = ctx.createOscillator();
      o.type = spec.wave === 'sawtooth' ? 'triangle' : spec.wave;
      o.frequency.value = f;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(spec.padGain, t + 2.5);
      o.connect(g);
      g.connect(this.padFilter!);
      o.start(t);
      this.padGains.push(g);
      return o;
    });
    this.musicStep = 0;
    if (this.musicTimer) clearTimeout(this.musicTimer);
    const tick = () => {
      const c = this.ctx;
      const m = this.musicMood;
      if (!c || !m) return;
      const sp = MOODS[m];
      const step = this.musicStep++;
      if (step % 8 === 0 && step > 0) {
        const chord = chordAt(m, step / 8);
        this.padOscs.forEach((o, i) => chord[i] && o.frequency.setTargetAtTime(chord[i], c.currentTime, 0.6));
      }
      const note = arpNoteAt(m, step);
      if (note && this.musicOn && !this.muted && this.musicBus) {
        const now = c.currentTime;
        const o = c.createOscillator();
        o.type = sp.wave;
        o.frequency.value = note;
        const g = c.createGain();
        g.gain.setValueAtTime(0, now);
        g.gain.linearRampToValueAtTime(sp.arpGain, now + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, now + sp.step * 1.8);
        o.connect(g);
        g.connect(this.musicBus);
        o.start(now);
        o.stop(now + sp.step * 2);
      }
      this.musicTimer = setTimeout(tick, sp.step * 1000);
    };
    this.musicTimer = setTimeout(tick, spec.step * 1000);
  }

  public stopMusic(): void {
    if (this.musicTimer) clearTimeout(this.musicTimer);
    this.musicTimer = null;
    const t = this.ctx?.currentTime ?? 0;
    for (const o of this.padOscs) {
      try {
        o.stop(t + 0.5);
      } catch {
        /* already stopped */
      }
    }
    this.padOscs = [];
    this.musicMood = null;
  }

  /** Two-tone cockpit alarm (extra item E10). */
  public playAlarm(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [0, 0.22].forEach((offset, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.value = i === 0 ? 880 : 660;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, now + offset);
      g.gain.linearRampToValueAtTime(0.035, now + offset + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.2);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.22);
    });
  }

  public playClick(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.06);
    g.gain.setValueAtTime(0.06, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public playWarp(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(90, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.35);
    osc.frequency.exponentialRampToValueAtTime(60, now + 0.85);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(300, now);
    filter.frequency.exponentialRampToValueAtTime(2400, now + 0.35);
    filter.frequency.exponentialRampToValueAtTime(180, now + 0.85);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.09, now + 0.25);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
    osc.connect(filter);
    filter.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.92);
  }

  public playMineTick(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'square';
    const pitch = 190 + Math.random() * 55;
    osc.frequency.setValueAtTime(pitch, now);
    osc.frequency.exponentialRampToValueAtTime(pitch * 0.65, now + 0.09);
    g.gain.setValueAtTime(0.035, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  public playPickup(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [440, 659.25].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.055);
      g.gain.setValueAtTime(0.06, now + idx * 0.055);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.055 + 0.16);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + idx * 0.055);
      osc.stop(now + idx * 0.055 + 0.18);
    });
  }

  public playCraft(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [330, 440, 554.37, 659.25].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.05);
      g.gain.setValueAtTime(0.065, now + idx * 0.05);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.05 + 0.24);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + idx * 0.05);
      osc.stop(now + idx * 0.05 + 0.26);
    });
  }

  public playFootstep(inside = false): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = inside ? 'triangle' : 'sine';
    const base = inside ? 115 : 88;
    osc.frequency.setValueAtTime(base + Math.random() * 18, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.05);
    g.gain.setValueAtTime(0.028, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  public playThruster(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(75, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.14);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 340;
    g.gain.setValueAtTime(0.032, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(filter);
    filter.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playAirlock(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(120, now + 0.18);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.34);
    g.gain.setValueAtTime(0.055, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.38);
  }

  public playBuildPlace(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [220, 330, 523.25].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.045);
      g.gain.setValueAtTime(0.06, now + idx * 0.045);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.045 + 0.18);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + idx * 0.045);
      osc.stop(now + idx * 0.045 + 0.2);
    });
  }
}

export const cosmosAudio = new CosmosAudioEngine();
