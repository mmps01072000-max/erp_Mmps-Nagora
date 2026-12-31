// Advanced Web Audio + Custom Ringtone Sound Engine for School Public Website & ERP
// Supports 5 rich synthesized melodies + Custom Uploaded MP3/WAV/OGG/M4A Ringtone or URL,
// AND 4 synthesized click sounds + Custom Uploaded Click Sound, with IndexedDB support for large files.

import { WebsiteCmsConfig, WebsiteMelodyStyle, WebsiteSfxStyle } from '../types/erp';

export type WelcomeMelodyStyle = WebsiteMelodyStyle;

const STORAGE_SFX_KEY = 'mmps_web_sfx_enabled_v1';
const STORAGE_MUSIC_KEY = 'mmps_web_music_style_v1';
const IDB_NAME = 'mmps_custom_audio_store_v1';
const IDB_STORE = 'audio_blobs';

export type CustomAudioSlot = 'custom_music' | 'custom_sfx';

function openAudioDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !window.indexedDB) return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveCustomAudioToIdb(slot: CustomAudioSlot, dataUri: string): Promise<boolean> {
  const db = await openAudioDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(dataUri, slot);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export async function loadCustomAudioFromIdb(slot: CustomAudioSlot): Promise<string | null> {
  const db = await openAudioDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(slot);
      req.onsuccess = () => resolve(typeof req.result === 'string' ? req.result : null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function deleteCustomAudioFromIdb(slot: CustomAudioSlot): Promise<void> {
  const db = await openAudioDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(slot);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export const MELODY_PRESET_OPTIONS: Array<{
  id: WebsiteMelodyStyle;
  labelHi: string;
  labelEn: string;
  descHi: string;
}> = [
  {
    id: 'ROYAL_WELCOME',
    labelHi: '1. राग भूपाली सितार (Royal Sitar)',
    labelEn: '1. Royal Sitar & Tanpura (Raga Bhupali)',
    descHi: 'शाही भारतीय सितार व तानपुरा स्वागत धुन',
  },
  {
    id: 'SOFT_CHIME',
    labelHi: '2. शांत स्कूल चाइम (Soft Chime)',
    labelEn: '2. Soft Academic Wind Chime',
    descHi: 'कोमल और मधुर स्कूल स्वागत घंटी',
  },
  {
    id: 'MORNING_PRAYER',
    labelHi: '3. प्रभाती बांसुरी (Morning Flute)',
    labelEn: '3. Morning Flute Assembly Melody',
    descHi: 'सुबह की प्रार्थना जैसी शांत बांसुरी धुन',
  },
  {
    id: 'FESTIVE_SHEHNAI',
    labelHi: '4. उत्सव शहनाई (Festive Celebration)',
    labelEn: '4. Festive Celebration Shehnai',
    descHi: 'वार्षिक उत्सव व प्रवेश प्रारंभ जैसी मंगल धुन',
  },
  {
    id: 'CLASSICAL_PIANO',
    labelHi: '5. सॉफ्ट पियानो मेलोडी (Soft Piano)',
    labelEn: '5. Gentle Classical Piano Arpeggio',
    descHi: 'आधुनिक इंटरनेशनल स्कूल जैसा पियानो म्यूज़िक',
  },
  {
    id: 'CUSTOM_AUDIO',
    labelHi: '6. मेरी पसंद की रिंगटोन / MP3 (Custom Audio)',
    labelEn: '6. My Custom Ringtone / Uploaded MP3',
    descHi: 'अपने कंप्यूटर/मोबाइल से कोई भी गाना, रिंगटोन या MP3 लिंक लगाएं',
  },
];

export const SFX_PRESET_OPTIONS: Array<{
  id: WebsiteSfxStyle;
  labelHi: string;
  labelEn: string;
}> = [
  { id: 'ROYAL_BELL', labelHi: '1. रॉयल बेल क्लिक (Royal Bell)', labelEn: '1. Royal Bell Pop' },
  { id: 'CRYSTAL_POP', labelHi: '2. क्रिस्टल ग्लास क्लिक (Crystal Pop)', labelEn: '2. Crystal Glass Pop' },
  { id: 'WOOD_TAP', labelHi: '3. क्लासिक वुड टैप (Soft Wood)', labelEn: '3. Classic Soft Wood Tap' },
  { id: 'DIGITAL_BEEP', labelHi: '4. डिजिटल स्मार्ट बीप (Digital Tech)', labelEn: '4. Crisp Digital Beep' },
  { id: 'CUSTOM_SFX', labelHi: '5. कस्टम क्लिक रिंगटोन (Uploaded SFX)', labelEn: '5. Custom Uploaded Click Sound' },
];

class WebsiteSoundEngine {
  private ctx: AudioContext | null = null;
  private musicTimer: number | null = null;
  private musicPlaying = false;
  private stepIdx = 0;
  private melodyStyle: WebsiteMelodyStyle = 'ROYAL_WELCOME';
  private sfxStyle: WebsiteSfxStyle = 'ROYAL_BELL';
  private sfxEnabled = true;
  private volume = 0.75;

  private customMusicSrc: string | null = null;
  private customSfxSrc: string | null = null;
  private musicAudioEl: HTMLAudioElement | null = null;
  private idbMusicLoaded = false;
  private idbSfxLoaded = false;

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        const savedSfx = localStorage.getItem(STORAGE_SFX_KEY);
        if (savedSfx === 'false') this.sfxEnabled = false;
        const savedStyle = localStorage.getItem(STORAGE_MUSIC_KEY) as WebsiteMelodyStyle | null;
        if (savedStyle) {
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

  public applyConfig(cfg?: Partial<WebsiteCmsConfig>): void {
    if (!cfg) return;
    if (typeof cfg.soundVolume === 'number') {
      this.volume = Math.max(0.05, Math.min(1, cfg.soundVolume));
      if (this.musicAudioEl) {
        this.musicAudioEl.volume = this.volume;
      }
    }
    if (cfg.defaultSfxStyle) {
      this.sfxStyle = cfg.defaultSfxStyle;
    }
    if (cfg.defaultMelodyStyle && cfg.defaultMelodyStyle !== this.melodyStyle) {
      const wasPlaying = this.musicPlaying;
      this.melodyStyle = cfg.defaultMelodyStyle;
      if (wasPlaying) {
        this.stopMusic();
        this.startMusic();
      }
    }

    // Resolve Custom Music Source
    const directMusic = (cfg.customMusicUrl || '').trim();
    const dataMusic = (cfg.customMusicDataUrl || '').trim();
    if (directMusic && /^https?:\/\//i.test(directMusic)) {
      this.customMusicSrc = directMusic;
    } else if (dataMusic.startsWith('data:audio/')) {
      this.customMusicSrc = dataMusic;
    } else if (dataMusic === 'idb:custom_music' && !this.idbMusicLoaded) {
      this.idbMusicLoaded = true;
      void loadCustomAudioFromIdb('custom_music').then((loaded) => {
        if (loaded) {
          this.customMusicSrc = loaded;
        }
      });
    } else if (!directMusic && !dataMusic) {
      this.customMusicSrc = null;
    }

    // Resolve Custom SFX Source
    const directSfx = (cfg.customSfxUrl || '').trim();
    const dataSfx = (cfg.customSfxDataUrl || '').trim();
    if (directSfx && /^https?:\/\//i.test(directSfx)) {
      this.customSfxSrc = directSfx;
    } else if (dataSfx.startsWith('data:audio/')) {
      this.customSfxSrc = dataSfx;
    } else if (dataSfx === 'idb:custom_sfx' && !this.idbSfxLoaded) {
      this.idbSfxLoaded = true;
      void loadCustomAudioFromIdb('custom_sfx').then((loaded) => {
        if (loaded) {
          this.customSfxSrc = loaded;
        }
      });
    } else if (!directSfx && !dataSfx) {
      this.customSfxSrc = null;
    }
  }

  public setCustomMusicSource(src: string | null): void {
    this.customMusicSrc = src;
    this.idbMusicLoaded = true;
    if (this.musicPlaying && this.melodyStyle === 'CUSTOM_AUDIO') {
      this.stopMusic();
      this.startMusic();
    }
  }

  public setCustomSfxSource(src: string | null): void {
    this.customSfxSrc = src;
    this.idbSfxLoaded = true;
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

  public getVolume(): number {
    return this.volume;
  }

  public setVolume(vol: number): void {
    this.volume = Math.max(0.05, Math.min(1, vol));
    if (this.musicAudioEl) {
      this.musicAudioEl.volume = this.volume;
    }
  }

  public isMusicPlaying(): boolean {
    return this.musicPlaying;
  }

  public getMelodyStyle(): WebsiteMelodyStyle {
    return this.melodyStyle;
  }

  public setMelodyStyle(style: WebsiteMelodyStyle): void {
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

  public getSfxStyle(): WebsiteSfxStyle {
    return this.sfxStyle;
  }

  public setSfxStyle(style: WebsiteSfxStyle): void {
    this.sfxStyle = style;
  }

  /**
   * Play button click sound according to selected SFX style or Custom Uploaded Ringtone/Chime.
   */
  public playClick(variant: 'primary' | 'nav' | 'success' = 'primary'): void {
    if (!this.sfxEnabled) return;

    // Custom Uploaded Click Sound
    if (this.sfxStyle === 'CUSTOM_SFX' && this.customSfxSrc) {
      try {
        const audio = new Audio(this.customSfxSrc);
        audio.volume = Math.min(1, this.volume);
        void audio.play().catch(() => {
          // fallback if autoplay blocked
        });
        return;
      } catch {
        // fallback to synth
      }
    }

    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2600, now);

    const volScale = this.volume;

    if (this.sfxStyle === 'CRYSTAL_POP') {
      osc.type = 'sine';
      const startFreq = variant === 'success' ? 880 : variant === 'nav' ? 740 : 660;
      osc.frequency.setValueAtTime(startFreq, now);
      osc.frequency.exponentialRampToValueAtTime(startFreq * 1.45, now + 0.08);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.11 * volScale, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.16);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.17);
      return;
    }

    if (this.sfxStyle === 'WOOD_TAP') {
      osc.type = 'triangle';
      const base = variant === 'success' ? 420 : variant === 'nav' ? 320 : 370;
      osc.frequency.setValueAtTime(base, now);
      osc.frequency.exponentialRampToValueAtTime(base * 0.55, now + 0.06);
      filter.frequency.setValueAtTime(1200, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.14 * volScale, now + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.085);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.09);
      return;
    }

    if (this.sfxStyle === 'DIGITAL_BEEP') {
      osc.type = 'square';
      const f = variant === 'success' ? 1046.5 : variant === 'nav' ? 784 : 880;
      osc.frequency.setValueAtTime(f, now);
      filter.frequency.setValueAtTime(1600, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.055 * volScale, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.09);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.1);
      return;
    }

    // Default: ROYAL_BELL
    if (variant === 'success') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.exponentialRampToValueAtTime(783.99, now + 0.09);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.11 * volScale, now + 0.015);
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
      osc.frequency.setValueAtTime(659.25, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.06);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.08 * volScale, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.13);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.14);
      return;
    }

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(587.33, now);
    osc.frequency.exponentialRampToValueAtTime(740.0, now + 0.065);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.095 * volScale, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.16);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  private playSynthNote(
    freq: number,
    baseVolume: number,
    durationSec: number,
    wave: OscillatorType = 'triangle',
    isDrone = false
  ): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicPlaying) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const harmonic = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = isDrone ? 'sine' : wave;
    harmonic.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    harmonic.frequency.setValueAtTime(freq * 2, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(isDrone ? 650 : 1950, now);
    filter.frequency.exponentialRampToValueAtTime(isDrone ? 420 : 700, now + durationSec);

    const harmGain = ctx.createGain();
    harmGain.gain.setValueAtTime(isDrone ? 0.12 : 0.2, now);

    const scaledVol = baseVolume * this.volume;
    gain.gain.setValueAtTime(0.0008, now);
    gain.gain.linearRampToValueAtTime(scaledVol, now + (isDrone ? 0.12 : 0.025));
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

  public startMusic(): boolean {
    if (this.musicPlaying) return true;

    // 1. Custom Uploaded MP3 / WAV / Ringtone / Audio URL Mode
    if (this.melodyStyle === 'CUSTOM_AUDIO' && this.customMusicSrc) {
      try {
        this.stopMusic();
        const audio = new Audio(this.customMusicSrc);
        audio.loop = true;
        audio.volume = this.volume;
        this.musicAudioEl = audio;
        this.musicPlaying = true;
        void audio.play().catch(() => {
          this.musicPlaying = false;
        });
        return true;
      } catch {
        // Fallback to synth if audio fails
      }
    }

    const ctx = this.ensureContext();
    if (!ctx) return false;

    this.musicPlaying = true;
    this.stepIdx = 0;

    const presets: Record<
      Exclude<WebsiteMelodyStyle, 'CUSTOM_AUDIO'>,
      {
        notes: number[];
        tempoMs: number;
        wave: OscillatorType;
        vol: number;
        dur: number;
        droneRoot: number;
        droneFifth: number;
      }
    > = {
      ROYAL_WELCOME: {
        // Raga Bhupali (C D E G A C')
        notes: [
          261.63, 293.66, 329.63, 392.0, 440.0, 392.0, 329.63, 293.66,
          329.63, 392.0, 440.0, 523.25, 440.0, 392.0, 329.63, 261.63,
        ],
        tempoMs: 370,
        wave: 'triangle',
        vol: 0.06,
        dur: 0.72,
        droneRoot: 130.81,
        droneFifth: 196.0,
      },
      SOFT_CHIME: {
        notes: [
          392.0, 0, 440.0, 523.25, 0, 440.0, 392.0, 0,
          329.63, 0, 392.0, 440.0, 0, 329.63, 293.66, 0,
        ],
        tempoMs: 490,
        wave: 'sine',
        vol: 0.055,
        dur: 0.9,
        droneRoot: 130.81,
        droneFifth: 196.0,
      },
      MORNING_PRAYER: {
        // Raga Yaman inspired gentle flute (D E F# G A B C# D')
        notes: [
          293.66, 329.63, 369.99, 440.0, 493.88, 440.0, 369.99, 0,
          329.63, 369.99, 440.0, 493.88, 554.37, 587.33, 493.88, 440.0,
        ],
        tempoMs: 440,
        wave: 'sine',
        vol: 0.06,
        dur: 0.85,
        droneRoot: 146.83,
        droneFifth: 220.0,
      },
      FESTIVE_SHEHNAI: {
        // Bright celebratory Indian folk cadence
        notes: [
          329.63, 392.0, 440.0, 440.0, 523.25, 440.0, 392.0, 329.63,
          293.66, 329.63, 392.0, 523.25, 587.33, 523.25, 440.0, 392.0,
        ],
        tempoMs: 310,
        wave: 'sawtooth',
        vol: 0.032,
        dur: 0.45,
        droneRoot: 130.81,
        droneFifth: 196.0,
      },
      CLASSICAL_PIANO: {
        // Warm Major 7th academic piano arpeggio
        notes: [
          261.63, 329.63, 392.0, 493.88, 523.25, 493.88, 392.0, 329.63,
          220.0, 261.63, 329.63, 392.0, 440.0, 392.0, 329.63, 261.63,
        ],
        tempoMs: 390,
        wave: 'triangle',
        vol: 0.06,
        dur: 0.78,
        droneRoot: 130.81,
        droneFifth: 164.81,
      },
    };

    const activePreset =
      presets[this.melodyStyle === 'CUSTOM_AUDIO' ? 'ROYAL_WELCOME' : this.melodyStyle] ||
      presets.ROYAL_WELCOME;

    const tick = () => {
      if (!this.musicPlaying) return;
      const note = activePreset.notes[this.stepIdx % activePreset.notes.length];
      if (note > 0) {
        this.playSynthNote(note, activePreset.vol, activePreset.dur, activePreset.wave, false);
      }
      if (this.stepIdx % 4 === 0) {
        this.playSynthNote(activePreset.droneRoot, 0.032, 1.5, 'sine', true);
        if (this.stepIdx % 8 === 4) {
          this.playSynthNote(activePreset.droneFifth, 0.024, 1.5, 'sine', true);
        }
      }
      this.stepIdx += 1;
    };

    tick();
    this.musicTimer = window.setInterval(tick, activePreset.tempoMs);
    return true;
  }

  public stopMusic(): void {
    this.musicPlaying = false;
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (this.musicAudioEl) {
      try {
        this.musicAudioEl.pause();
        this.musicAudioEl.currentTime = 0;
      } catch {
        // ignore
      }
      this.musicAudioEl = null;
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
