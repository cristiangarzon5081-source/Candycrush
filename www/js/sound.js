// ============================================================
//  sound.js  —  Sonido y música sintetizados con Web Audio API
//  No requiere archivos externos: todo se genera en tiempo real.
// ============================================================
import * as store from './storage.js';

// Frecuencias de notas (Hz)
const N = {
  C2: 65.41, F2: 87.31, G2: 98.0, A2: 110.0,
  C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, G3: 196.0, A3: 220.0, B3: 246.94,
  C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.0, A4: 440.0, B4: 493.88,
  C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.0, B5: 987.77,
  C6: 1046.5,
};

// Melodía alegre (estilo dulce) sobre progresión C – G – Am – F.
// 4 compases de 8 pasos = 32 pasos por bucle.
const MELODY = [
  'C5','E5','G5','E5','G5',0,'E5',0,
  'D5','G5','B4','D5','G5',0,'D5',0,
  'A4','C5','E5','C5','A4',0,'C5',0,
  'F4','A4','C5','A4','C5',0,'F4',0,
];
// Bajo por compás (raíz del acorde)
const BASS = ['C3','G2','A2','F2'];
const STEP_DUR = 0.19; // duración de cada paso (s)

class AudioManager {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.unsupported = false;
    this._musicPlaying = false;
    this._schedTimer = null;
    this._nextTime = 0;
    this._step = 0;
  }

  // Crea el contexto de audio (debe llamarse tras un gesto del usuario).
  _ensure() {
    if (this.ctx || this.unsupported) return;
    const AC = (typeof window !== 'undefined') && (window.AudioContext || window.webkitAudioContext);
    if (!AC) { this.unsupported = true; return; }
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.9;
    this.master.connect(this.ctx.destination);
    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = 0.22;
    this.musicGain.connect(this.master);
    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = 0.6;
    this.sfxGain.connect(this.master);
  }

  // Desbloquea el audio en el primer gesto e inicia la música si procede.
  unlock() {
    this._ensure();
    if (this.unsupported) return;
    if (this.ctx.state === 'suspended') this.ctx.resume();
    if (this.musicEnabled() && !this._musicPlaying) this.startMusic();
  }

  // ---------- Ajustes ----------
  musicEnabled() {
    return store.getSettings().music !== false;
  }
  sfxEnabled() {
    return store.getSettings().sfx !== false;
  }
  toggleMusic() {
    const on = !this.musicEnabled();
    store.setSetting('music', on);
    if (on) { this._ensure(); if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); this.startMusic(); }
    else this.stopMusic();
    return on;
  }
  toggleSfx() {
    const on = !this.sfxEnabled();
    store.setSetting('sfx', on);
    return on;
  }

  // ---------- Voz base ----------
  _voice(dest, type, freq, at, dur, peak, glideTo) {
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, at);
    if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, at + dur);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(peak, at + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    o.connect(g);
    g.connect(dest);
    o.start(at);
    o.stop(at + dur + 0.03);
  }

  // Ráfaga de ruido (para explosiones)
  _noise(at, dur, peak, freq) {
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(freq || 1200, at);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(peak, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    src.connect(filt); filt.connect(g); g.connect(this.sfxGain);
    src.start(at);
    src.stop(at + dur + 0.02);
  }

  _sfxReady() {
    if (!this.sfxEnabled()) return false;
    this._ensure();
    if (this.unsupported || !this.ctx) return false;
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return true;
  }

  // ---------- Efectos de sonido ----------
  // Combinación normal: tono que sube con el nivel de cascada.
  playMatch(cascade = 0) {
    if (!this._sfxReady()) return;
    const t = this.ctx.currentTime;
    const base = 523.25 * Math.pow(2, Math.min(cascade, 10) / 12); // sube por cascada
    this._voice(this.sfxGain, 'triangle', base, t, 0.13, 0.35);
    this._voice(this.sfxGain, 'sine', base * 1.5, t + 0.015, 0.12, 0.18);
  }

  // Caramelo especial creado (4 en línea / L / T): destello ascendente.
  playSpecialCreate() {
    if (!this._sfxReady()) return;
    const t = this.ctx.currentTime;
    [N.C5, N.E5, N.G5, N.C6].forEach((f, i) =>
      this._voice(this.sfxGain, 'triangle', f, t + i * 0.05, 0.16, 0.3)
    );
  }

  // Caramelo de 5 en línea (bomba de color): sonido potente y distinto.
  playBomb() {
    if (!this._sfxReady()) return;
    const t = this.ctx.currentTime;
    this._noise(t, 0.5, 0.5, 900);
    this._voice(this.sfxGain, 'sawtooth', 220, t, 0.5, 0.4, 55); // barrido grave
    this._voice(this.sfxGain, 'square', 660, t + 0.04, 0.3, 0.18, 1320); // chispa aguda
  }

  // Combinación de dos especiales: explosión grande y espectacular.
  playCombo() {
    if (!this._sfxReady()) return;
    const t = this.ctx.currentTime;
    this._noise(t, 0.7, 0.55, 1400);
    this._voice(this.sfxGain, 'sawtooth', 180, t, 0.7, 0.45, 40);
    [N.C5, N.G5, N.C6, N.E5].forEach((f, i) =>
      this._voice(this.sfxGain, 'square', f, t + 0.05 + i * 0.05, 0.25, 0.22)
    );
  }

  playSwap() {
    if (!this._sfxReady()) return;
    const t = this.ctx.currentTime;
    this._voice(this.sfxGain, 'sine', 520, t, 0.08, 0.22, 700);
  }

  playInvalid() {
    if (!this._sfxReady()) return;
    const t = this.ctx.currentTime;
    this._voice(this.sfxGain, 'sawtooth', 200, t, 0.16, 0.22, 130);
  }

  playClick() {
    if (!this._sfxReady()) return;
    const t = this.ctx.currentTime;
    this._voice(this.sfxGain, 'square', 660, t, 0.05, 0.18);
  }

  playWin() {
    if (!this._sfxReady()) return;
    const t = this.ctx.currentTime;
    [N.C5, N.E5, N.G5, N.C6, N.G5, N.C6].forEach((f, i) =>
      this._voice(this.sfxGain, 'triangle', f, t + i * 0.12, 0.3, 0.32)
    );
  }

  playLose() {
    if (!this._sfxReady()) return;
    const t = this.ctx.currentTime;
    [N.G4, N.E4, N.C4, N.A3 ?? 220].forEach((f, i) =>
      this._voice(this.sfxGain, 'triangle', f, t + i * 0.16, 0.32, 0.3)
    );
  }

  // ---------- Música de fondo (bucle programado) ----------
  startMusic() {
    this._ensure();
    if (this.unsupported || !this.ctx || this._musicPlaying) return;
    if (!this.musicEnabled()) return;
    this._musicPlaying = true;
    this._step = 0;
    this._nextTime = this.ctx.currentTime + 0.1;
    this._schedTimer = setInterval(() => this._scheduler(), 25);
  }

  stopMusic() {
    this._musicPlaying = false;
    if (this._schedTimer) {
      clearInterval(this._schedTimer);
      this._schedTimer = null;
    }
  }

  _scheduler() {
    if (!this.ctx) return;
    while (this._nextTime < this.ctx.currentTime + 0.12) {
      this._playStep(this._step % MELODY.length, this._nextTime);
      this._nextTime += STEP_DUR;
      this._step++;
    }
  }

  _playStep(i, at) {
    // Melodía
    const m = MELODY[i];
    if (m && N[m]) {
      this._voice(this.musicGain, 'triangle', N[m], at, STEP_DUR * 0.9, 0.16);
      this._voice(this.musicGain, 'sine', N[m] * 2, at, STEP_DUR * 0.6, 0.05);
    }
    // Bajo y pad al inicio y mitad de cada compás
    const bar = Math.floor(i / 8);
    if (i % 8 === 0 || i % 8 === 4) {
      const root = N[BASS[bar]];
      this._voice(this.musicGain, 'sine', root, at, STEP_DUR * 1.8, 0.22);
      this._voice(this.musicGain, 'triangle', root * 1.5, at, STEP_DUR * 1.6, 0.06); // quinta (pad)
    }
  }

  // Pausa/reanuda con la visibilidad de la pestaña/app
  handleVisibility(hidden) {
    if (!this.ctx) return;
    if (hidden) {
      if (this.ctx.state === 'running') this.ctx.suspend();
    } else {
      if (this.musicEnabled() && this.ctx.state === 'suspended') this.ctx.resume();
    }
  }
}

export const audio = new AudioManager();
