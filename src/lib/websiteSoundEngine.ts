// Interactive Web Audio Sound Engine for Madani Memorial Public School Public Website
// Synthesizes crisp tactile button click/hover chimes and a warm celebratory royal Indian
// pentatonic welcome melody with zero external MP3 dependencies (works 100% offline!).

export type WelcomeMelodyStyle = 'ROYAL_WELCOME' | 'SOFT_CHIME';

const STORAGE_SFX_KEY = 'mmps_web_sfx_enabled_v1';
const STORAGE_MUSIC_KEY = 'mmps_web_music_style_v1';

class WebsiteSoundEngine {
  private ctx: AudioContext | null = null;
  private musicTimer: number | null = null;
  private musicPlaying = false;
  private stepIdx = 0;
  private melodyStyle: WelcomeMelodyStyle = 'ROYAL_WELCOME';
  private sfxEnabled = true;

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        const savedSfx = localStorage.getItem(STORAGE_SFX_KEY);
        if (savedSfx === 'false') this.sfxEnabled = false;
        const savedStyle = localStorage.getItem(STORAGE_MUSIC_KEY);
        if (savedStyle === 'SOFT_CHIME' || savedStyle === 'ROYAL_WELCOME') {
          this.melodyStyle = savedStyle;
        }
      } catch {
        // ignore storage errors
      }
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      if (!this.ctx) {
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  public isSfxEnabled(): boolean {
    return this.sfxEnabled;
  }

  public setSfxEnabled(enabled: boolean): void {
    this.sfxEnabled = enabled;
    try {
      localStorage.setItem(STORAGE_SFX_KEY, String(enabled));
    } catch {
      // ignore
    }
    if (enabled) {
      this.playClick('primary');
    }
  }

  public isMusicPlaying(): boolean {
    return this.musicPlaying;
  }

  public getMelodyStyle(): WelcomeMelodyStyle {
    return this.melodyStyle;
  }

  public setMelodyStyle(style: WelcomeMelodyStyle): void {
    this.melodyStyle = style;
    try {
      localStorage.setItem(STORAGE_MUSIC_KEY, style);
    } catch {
      // ignore
    }
    if (this.musicPlaying) {
      this.stopMusic();
      this.startMusic();
    }
  }

  /**
   * Subtle, crisp musical feedback when pressing royal 3D buttons or tabs.
   */
  public playClick(variant: 'primary' | 'nav' | 'success' = 'primary'): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2400, now);

    if (variant === 'success') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(523.25, now); // C5
      osc.frequency.exponentialRampToValueAtTime(783.99, now + 0.09); // G5
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.11, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.22);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.24);
      return;
    }

    if (variant === 'nav') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(659.25, now); // E5
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.06);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.075, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.13);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.14);
      return;
    }

    // Primary tactile royal bell-pop
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(587.33, now); // D5
    osc.frequency.exponentialRampToValueAtTime(740.0, now + 0.065); // F#5
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.095, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.16);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  /**
   * Soft plucked-sitar / santoor & warm drone note for the welcome background loop.
   */
  private playPluckNote(freq: number, volume: number, durationSec: number, isDrone = false): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicPlaying) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const harmonic = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = isDrone ? 'sine' : 'triangle';
    harmonic.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    harmonic.frequency.setValueAtTime(freq * 2, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(isDrone ? 650 : 1850, now);
    filter.frequency.exponentialRampToValueAtTime(isDrone ? 420 : 680, now + durationSec);

    const harmGain = ctx.createGain();
    harmGain.gain.setValueAtTime(isDrone ? 0.12 : 0.22, now);

    gain.gain.setValueAtTime(0.0008, now);
    gain.gain.linearRampToValueAtTime(volume, now + (isDrone ? 0.12 : 0.02));
    gain.gain.exponentialRampToValueAtTime(0.0006, now + durationSec);

    osc.connect(filter);
    harmonic.connect(harmGain);
    harmGain.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    harmonic.start(now);
    osc.stop(now + durationSec + 0.03);
    harmonic.stop(now + durationSec + 0.03);
  }

  /**
   * Start uplifting festive Indian Bhupali / celebratory pentatonic instrumental loop.
   */
  public startMusic(): boolean {
    const ctx = this.ensureContext();
    if (!ctx) return false;
    if (this.musicPlaying) return true;

    this.musicPlaying = true;
    this.stepIdx = 0;

    // Raga Bhupali (C D E G A C') uplifting festive notes — sounds warm, auspicious & school-friendly
    const royalNotes = [
      261.63, 293.66, 329.63, 392.0,
      440.0, 392.0, 329.63, 293.66,
      329.63, 392.0, 440.0, 523.25,
      440.0, 392.0, 329.63, 261.63,
    ];

    const softChimeNotes = [
      392.0, 0, 440.0, 523.25,
      0, 440.0, 392.0, 0,
      329.63, 0, 392.0, 440.0,
      0, 329.63, 293.66, 0,
    ];

    const tempoMs = this.melodyStyle === 'ROYAL_WELCOME' ? 370 : 520;
    const sequence = this.melodyStyle === 'ROYAL_WELCOME' ? royalNotes : softChimeNotes;

    const tick = () => {
      if (!this.musicPlaying) return;
      const note = sequence[this.stepIdx % sequence.length];
      if (note > 0) {
        this.playPluckNote(note, this.melodyStyle === 'ROYAL_WELCOME' ? 0.055 : 0.04, 0.72, false);
      }
      // Gentle tanpura-style Sa-Pa warm chord base every 4 beats
      if (this.stepIdx % 4 === 0) {
        this.playPluckNote(130.81, 0.032, 1.5, true); // C3 Sa
        if (this.stepIdx % 8 === 4) {
          this.playPluckNote(196.0, 0.025, 1.5, true); // G3 Pa
        }
      }
      this.stepIdx += 1;
    };

    tick();
    this.musicTimer = window.setInterval(tick, tempoMs);
    return true;
  }

  public stopMusic(): void {
    this.musicPlaying = false;
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  public toggleMusic(): boolean {
    if (this.musicPlaying) {
      this.stopMusic();
      return false;
    }
    return this.startMusic();
  }
}

export const websiteSoundEngine = new WebsiteSoundEngine();
