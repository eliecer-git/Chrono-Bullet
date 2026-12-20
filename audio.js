/**
 * CHRONO BULLET - SYNTHESIZED AUDIO ENGINE (Web Audio API)
 * All sound effects and ambient drones generated 100% procedurally.
 * No external .mp3 or .wav dependencies.
 */

class ChronoAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.droneGain = null;
    this.droneOsc1 = null;
    this.droneOsc2 = null;
    this.droneFilter = null;
    this.isDronePlaying = false;
    this.initialized = false;
  }

  // Inicializa o resume el AudioContext con la primera interacción del usuario
  init() {
    if (this.initialized && this.ctx && this.ctx.state === 'running') return;

    // Evitar advertencia de Chrome si se llama antes del primer gesto del usuario
    if (!this.ctx && typeof navigator !== 'undefined' && navigator.userActivation && !navigator.userActivation.hasBeenActive) {
      return;
    }

    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!this.ctx) {
        this.ctx = new AudioContextClass();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.setValueAtTime(0.75, this.ctx.currentTime);
        this.masterGain.connect(this.ctx.destination);
        // Aplica el volumen de efectos / silencio guardados por el jugador (ajustes de la pantalla de inicio)
        if (typeof this.applyAudioPrefs === 'function') this.applyAudioPrefs();
      }

      if (this.ctx.state === 'suspended') {
        const res = this.ctx.resume();
        if (res && typeof res.catch === 'function') res.catch(() => {});
      }

      this.initialized = true;
    } catch (e) {
      console.warn("AudioContext no pudo iniciarse de inmediato:", e);
    }
  }

  // Generador de buffer de ruido blanco reutilizable
  createNoiseBuffer(duration = 0.5) {
    if (!this.ctx) return null;
    const bufferSize = this.ctx.sampleRate * duration;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const output = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      output[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  /**
   * 1. Disparo de pistola:
   * Punch de tono decreciente + ráfaga de ruido blanco con filtro paso-banda.
   */
  playPistol() {
    this.init();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;

    // Oscilador de impacto (Punch)
    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(380, t);
    osc.frequency.exponentialRampToValueAtTime(45, t + 0.12);

    oscGain.gain.setValueAtTime(0.6, t);
    oscGain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);

    osc.connect(oscGain);
    oscGain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.12);

    // Ruido blanco filtrado (Disparo cinético)
    const noiseBuffer = this.createNoiseBuffer(0.18);
    if (noiseBuffer) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = noiseBuffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(2200, t);
      filter.frequency.exponentialRampToValueAtTime(600, t + 0.16);
      filter.Q.value = 1.8;

      const noiseGain = this.ctx.createGain();
      noiseGain.gain.setValueAtTime(0.5, t);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);

      noise.connect(filter);
      filter.connect(noiseGain);
      noiseGain.connect(this.masterGain);

      noise.start(t);
      noise.stop(t + 0.18);
    }
  }

  /**
   * 2. Disparo de escopeta:
   * Grave de choque profundo + explosión sónica de ruido disperso.
   */
  playShotgun() {
    this.init();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;

    // Golpe grave profundo (Sub-kick)
    const subOsc = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    subOsc.type = 'sawtooth';
    subOsc.frequency.setValueAtTime(220, t);
    subOsc.frequency.exponentialRampToValueAtTime(30, t + 0.28);

    subGain.gain.setValueAtTime(0.9, t);
    subGain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);

    subOsc.connect(subGain);
    subGain.connect(this.masterGain);
    subOsc.start(t);
    subOsc.stop(t + 0.28);

    // Explosión de ruido de alta dispersión
    const noiseBuffer = this.createNoiseBuffer(0.35);
    if (noiseBuffer) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = noiseBuffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(3500, t);
      filter.frequency.exponentialRampToValueAtTime(300, t + 0.32);

      const noiseGain = this.ctx.createGain();
      noiseGain.gain.setValueAtTime(0.8, t);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, t + 0.32);

      noise.connect(filter);
      filter.connect(noiseGain);
      noiseGain.connect(this.masterGain);

      noise.start(t);
      noise.stop(t + 0.35);
    }
  }

  /**
   * 3. Cristal quebrándose (Enemigos eliminados):
   * Campanadas metálicas y armónicos agudos que representan esquirlas cayendo.
   */
  playCrystalShatter() {
    this.init();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;

    // Polifonía de cristales (3 frecuencias agudas inarmónicas)
    const freqs = [1850, 2450, 3200, 4100];
    freqs.forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq + (Math.random() * 200 - 100), t);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.7, t + 0.35);

      const startGain = 0.25 / (idx + 1);
      gain.gain.setValueAtTime(startGain, t + idx * 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.35 + idx * 0.05);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t + idx * 0.02);
      osc.stop(t + 0.45);
    });

    // Pequeño crujido de impacto de cristal
    const noiseBuffer = this.createNoiseBuffer(0.12);
    if (noiseBuffer) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = 3500;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.35, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      noise.start(t);
      noise.stop(t + 0.12);
    }
  }

  /**
   * 4. Lanzamiento de arma:
   * Whoosh de barrido por filtro resonante.
   */
  playThrow() {
    this.init();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;

    const noiseBuffer = this.createNoiseBuffer(0.25);
    if (noiseBuffer) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = noiseBuffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = 3.5;
      filter.frequency.setValueAtTime(300, t);
      filter.frequency.exponentialRampToValueAtTime(1400, t + 0.1);
      filter.frequency.exponentialRampToValueAtTime(250, t + 0.22);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.01, t);
      gain.gain.linearRampToValueAtTime(0.4, t + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);

      noise.start(t);
      noise.stop(t + 0.25);
    }
  }

  /**
   * 5. Clic seco al intentar disparar sin balas:
   * Golpe de percutor mecánico metálico.
   */
  playEmptyClick() {
    this.init();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1200, t);
    osc.frequency.exponentialRampToValueAtTime(300, t + 0.035);

    gain.gain.setValueAtTime(0.3, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.035);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.04);
  }

  /**
   * 6. Melodía de victoria en arpegio mayor:
   * C5 - E5 - G5 - C6 triunfal con envolvente brillante.
   */
  playVictory() {
    this.init();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6

    notes.forEach((freq, i) => {
      const noteTime = t + i * 0.11;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, noteTime);

      gain.gain.setValueAtTime(0, noteTime);
      gain.gain.linearRampToValueAtTime(0.35, noteTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, noteTime + (i === 3 ? 0.7 : 0.28));

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(noteTime);
      osc.stop(noteTime + (i === 3 ? 0.75 : 0.3));
    });
  }

  /**
   * Efectos adicionales: Golpe cuerpo a cuerpo (Melee)
   */
  playMelee() {
    this.init();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, t);
    osc.frequency.exponentialRampToValueAtTime(40, t + 0.14);

    gain.gain.setValueAtTime(0.5, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.15);
  }

  /**
   * Corte táctico de cuchillo (whoosh metálico rápido)
   */
  playKnifeSlash() {
    this.init();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;

    // 1. Silbido de aire filtrado (bandpass sweep rápido)
    const bufLen = Math.floor(this.ctx.sampleRate * 0.14);
    const buffer = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufLen);
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 3.2;
    filter.frequency.setValueAtTime(2600, t);
    filter.frequency.exponentialRampToValueAtTime(620, t + 0.13);

    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.45, t);
    nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.13);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.masterGain);
    noise.start(t);

    // 2. Destello metálico breve del filo
    const osc = this.ctx.createOscillator();
    const oGain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1450, t);
    osc.frequency.exponentialRampToValueAtTime(420, t + 0.08);
    oGain.gain.setValueAtTime(0.16, t);
    oGain.gain.exponentialRampToValueAtTime(0.001, t + 0.085);

    osc.connect(oGain);
    oGain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.09);
  }

  /**
   * Cambio táctico de casilla (rueda / 1-5)
   */
  playSlotSwitch() {
    this.init();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.exponentialRampToValueAtTime(860, t + 0.045);

    gain.gain.setValueAtTime(0.13, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.05);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.055);
  }

  /**
   * Recogida de arma (Metallic equip)
   */
  playPickup() {
    this.init();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(800, t);
    osc.frequency.exponentialRampToValueAtTime(1400, t + 0.07);

    gain.gain.setValueAtTime(0.2, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.08);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.09);
  }

  /**
   * Disparo de Rifle de Asalto / SMG (Láser verde ultrarrápido)
   */
  playRifle() {
    this.init();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(650, t);
    osc.frequency.exponentialRampToValueAtTime(110, t + 0.08);

    gain.gain.setValueAtTime(0.42, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.08);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.085);
  }

  /**
   * Disparo de Francotirador / Cañón de Riel (Railgun penetrante de alta potencia)
   */
  playSniper() {
    this.init();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;

    // Onda sónica grave profunda
    const subOsc = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    subOsc.type = 'sawtooth';
    subOsc.frequency.setValueAtTime(180, t);
    subOsc.frequency.exponentialRampToValueAtTime(25, t + 0.4);
    subGain.gain.setValueAtTime(0.85, t);
    subGain.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
    subOsc.connect(subGain);
    subGain.connect(this.masterGain);
    subOsc.start(t);
    subOsc.stop(t + 0.4);

    // Chispazo eléctrico / railgun beam
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(2800, t);
    osc.frequency.exponentialRampToValueAtTime(320, t + 0.22);
    gain.gain.setValueAtTime(0.45, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.25);
  }

  /**
   * Disparo de Cañón de Plasma (Orbe de energía expansiva)
   */
  playPlasma() {
    this.init();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;

    // Golpe sónico grave con modulación en frecuencia
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(260, t);
    osc.frequency.exponentialRampToValueAtTime(35, t + 0.32);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1400, t);
    filter.frequency.exponentialRampToValueAtTime(160, t + 0.32);

    gain.gain.setValueAtTime(0.65, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.32);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.35);
  }

  /**
   * Carga de Cofre mientras se mantiene presionada la tecla E
   */
  playChestCharging(progress = 0.5) {
    this.init();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    const baseFreq = 220 + progress * 550;
    osc.frequency.setValueAtTime(baseFreq, t);
    osc.frequency.linearRampToValueAtTime(baseFreq + 60, t + 0.06);

    gain.gain.setValueAtTime(0.08, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.06);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.07);
  }

  /**
   * Apertura exitosa de Cofre (Fanfarria electrónica futurista)
   */
  playChestUnlock() {
    this.init();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const notes = [587.33, 739.99, 880.00, 1174.66]; // D5, F#5, A5, D6

    notes.forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t + idx * 0.07);
      gain.gain.setValueAtTime(0.28, t + idx * 0.07);
      gain.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.07 + 0.25);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t + idx * 0.07);
      osc.stop(t + idx * 0.07 + 0.28);
    });
  }

  /**
   * Impacto de daño recibido por el Jugador
   */
  playPlayerHurt() {
    this.init();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, t);
    osc.frequency.exponentialRampToValueAtTime(45, t + 0.2);

    gain.gain.setValueAtTime(0.6, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.22);
  }

  /**
   * Impacto de daño en Enemigo (agrietamiento parcial antes de destruirse)
   */
  playEnemyHurt() {
    this.init();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1200 + Math.random() * 300, t);
    osc.frequency.exponentialRampToValueAtTime(400, t + 0.08);

    gain.gain.setValueAtTime(0.3, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.08);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.09);
  }

  /**
   * Uso de Botiquín médico (Restauración de vida / Pulso vital)
   */
  playHeal() {
    this.init();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;

    [523.25, 659.25, 783.99, 1046.50].forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t + idx * 0.05);
      gain.gain.setValueAtTime(0.35, t + idx * 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.05 + 0.35);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t + idx * 0.05);
      osc.stop(t + idx * 0.05 + 0.38);
    });
  }

  /**
   * Muerte del jugador (Glitch temporal / Ruptura de línea de tiempo)
   */
  playPlayerDeath() {
    this.init();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(120, t);
    osc.frequency.linearRampToValueAtTime(25, t + 0.6);

    gain.gain.setValueAtTime(0.8, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.6);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.65);
  }

  /**
   * 7. Zumbido grave continuo (Drone de dilatación temporal):
   * Se activa cuando el tiempo está ralentizado. Se modula dinámicamente según timeScale.
   */
  startDrone() {
    this.init();
    if (!this.ctx || this.isDronePlaying) return;

    try {
      const t = this.ctx.currentTime;
      this.droneOsc1 = this.ctx.createOscillator();
      this.droneOsc2 = this.ctx.createOscillator();
      this.droneFilter = this.ctx.createBiquadFilter();
      this.droneGain = this.ctx.createGain();

      this.droneOsc1.type = 'sine';
      this.droneOsc1.frequency.setValueAtTime(55, t); // A1

      this.droneOsc2.type = 'sawtooth';
      this.droneOsc2.frequency.setValueAtTime(55.6, t); // Detuned for rich phasing

      this.droneFilter.type = 'lowpass';
      this.droneFilter.frequency.setValueAtTime(180, t);
      this.droneFilter.Q.value = 3.0;

      this.droneGain.gain.setValueAtTime(0.001, t);

      this.droneOsc1.connect(this.droneFilter);
      this.droneOsc2.connect(this.droneFilter);
      this.droneFilter.connect(this.droneGain);
      this.droneGain.connect(this.masterGain);

      this.droneOsc1.start();
      this.droneOsc2.start();
      this.isDronePlaying = true;
    } catch (e) {
      console.warn("Error iniciando drone:", e);
    }
  }

  stopDrone() {
    if (!this.isDronePlaying) return;
    this.isDronePlaying = false;
    try {
      if (this.droneGain && this.ctx) {
        this.droneGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.05);
      }
      const osc1 = this.droneOsc1;
      const osc2 = this.droneOsc2;
      this.droneOsc1 = null;
      this.droneOsc2 = null;
      setTimeout(() => {
        try {
          if (osc1) { osc1.stop(); osc1.disconnect(); }
          if (osc2) { osc2.stop(); osc2.disconnect(); }
        } catch (err) {}
      }, 70);
    } catch (e) {
      this.isDronePlaying = false;
    }
  }

  /**
   * Modula el drone en tiempo real según el factor de tiempo actual:
   * timeScale cercano a 0.04 (quieto) -> drone audible, profundo y misterioso.
   * timeScale cercano a 1.0 (moviéndose) -> drone se atenúa significativamente.
   */
  updateDrone(timeScale) {
    if (!this.ctx || !this.isDronePlaying || !this.droneGain || !this.droneFilter) return;
    try {
      const t = this.ctx.currentTime;
      // Invertir: tiempo lento = volumen más alto de drone
      const slowFactor = Math.max(0, Math.min(1, (1.0 - timeScale) / 0.96));
      const targetVolume = 0.05 + slowFactor * 0.22;
      const targetFreq = 120 + slowFactor * 100;

      this.droneGain.gain.setTargetAtTime(targetVolume, t, 0.08);
      this.droneFilter.frequency.setTargetAtTime(targetFreq, t, 0.08);
    } catch (e) {
      // Ignorar errores transitorios de audio
    }
  }

  /**
   * 15. Sonido de Monedas (Recolección / Victoria)
   * Timbre metálico brillante con doble armónico
   */
  playCoin() {
    this.init();
    if (!this.ctx) return;
    try {
      const t = this.ctx.currentTime;
      const notes = [987.77, 1318.51]; // B5 -> E6 arpegio brillante
      notes.forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t + idx * 0.06);

        gain.gain.setValueAtTime(0.001, t + idx * 0.06);
        gain.gain.exponentialRampToValueAtTime(0.35, t + idx * 0.06 + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + idx * 0.06 + 0.35);

        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(t + idx * 0.06);
        osc.stop(t + idx * 0.06 + 0.36);
      });
    } catch (e) {}
  }

  /**
   * 16. Sonido de Compra Exitosa en Tienda
   * Acorde cibernético de transacción digital
   */
  playBuy() {
    this.init();
    if (!this.ctx) return;
    try {
      const t = this.ctx.currentTime;
      const chords = [523.25, 659.25, 783.99, 1046.50]; // Acorde C Mayor brillante
      chords.forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t + idx * 0.04);

        gain.gain.setValueAtTime(0.001, t + idx * 0.04);
        gain.gain.exponentialRampToValueAtTime(0.28, t + idx * 0.04 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + idx * 0.04 + 0.4);

        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(t + idx * 0.04);
        osc.stop(t + idx * 0.04 + 0.42);
      });
    } catch (e) {}
  }

  /**
   * 17. Sonido de Equipar Ítem / Skin
   * Clic mecánico táctico de cerrojo
   */
  playEquip() {
    this.init();
    if (!this.ctx) return;
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(440, t);
      osc.frequency.exponentialRampToValueAtTime(1200, t + 0.05);

      gain.gain.setValueAtTime(0.2, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.08);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.08);
    } catch (e) {}
  }

  // ========================================================
  // PANTALLA DE INICIO: AJUSTES, MÚSICA (juego.wav), AMBIENTE Y SONIDOS DE INTERFAZ
  // ========================================================

  // Preferencias de audio del jugador (se guardan en este dispositivo)
  _audioPrefs() {
    if (this._prefsCache) return this._prefsCache;
    const p = { music: 0.7, sfx: 1.0, muted: false };
    try {
      const raw = localStorage.getItem('chrono_audio_prefs');
      if (raw) {
        const o = JSON.parse(raw);
        if (typeof o.music === 'number') p.music = Math.min(1, Math.max(0, o.music));
        if (typeof o.sfx === 'number') p.sfx = Math.min(1, Math.max(0, o.sfx));
        if (typeof o.muted === 'boolean') p.muted = o.muted;
      }
    } catch (e) {}
    this._prefsCache = p;
    return p;
  }

  getAudioPrefs() {
    return Object.assign({}, this._audioPrefs());
  }

  _saveAudioPrefs() {
    try { localStorage.setItem('chrono_audio_prefs', JSON.stringify(this._audioPrefs())); } catch (e) {}
  }

  // Aplica volumen de efectos/ambiente (masterGain) y de la música
  applyAudioPrefs() {
    const p = this._audioPrefs();
    if (this.ctx && this.masterGain) {
      try {
        const targetGain = p.muted ? 0 : 0.75 * p.sfx;
        this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
        this.masterGain.gain.setTargetAtTime(targetGain, this.ctx.currentTime, 0.02);
      } catch (e) {}
    }
    this._updateMusicVolume();
  }

  setMusicVolume(v) {
    this._audioPrefs().music = Math.min(1, Math.max(0, Number(v) || 0));
    this._saveAudioPrefs();
    this.applyAudioPrefs();
  }

  setSfxVolume(v) {
    this.init();
    this._audioPrefs().sfx = Math.min(1, Math.max(0, Number(v) || 0));
    this._saveAudioPrefs();
    this.applyAudioPrefs();
    if (this._menuMusicWanted && !this._ambOn) {
      this.startMenuAmbience();
    }
  }

  setMuted(m) {
    this._audioPrefs().muted = !!m;
    this._saveAudioPrefs();
    this.applyAudioPrefs();
  }

  // --- Música de inicio: UN solo elemento de audio para toda la sesión ---
  _updateMusicVolume() {
    const el = this._musicEl;
    if (!el) return;
    const p = this._audioPrefs();
    const fade = (typeof this._musicFade === 'number') ? this._musicFade : 1;
    el.volume = Math.max(0, Math.min(1, p.music * (p.muted ? 0 : 1) * fade));
  }

  _fadeMusicTo(target, ms, onDone) {
    if (this._musicFadeTimer) {
      clearInterval(this._musicFadeTimer);
      this._musicFadeTimer = null;
    }
    const from = (typeof this._musicFade === 'number') ? this._musicFade : 0;
    if (ms <= 0 || from === target) {
      this._musicFade = target;
      this._updateMusicVolume();
      if (onDone) onDone();
      return;
    }
    const t0 = performance.now();
    this._musicFadeTimer = setInterval(() => {
      const k = Math.min(1, (performance.now() - t0) / ms);
      this._musicFade = from + (target - from) * k;
      this._updateMusicVolume();
      if (k >= 1) {
        clearInterval(this._musicFadeTimer);
        this._musicFadeTimer = null;
        if (onDone) onDone();
      }
    }, 40);
  }

  // Si el navegador bloquea la reproducción automática, arranca con la primera interacción
  _armMusicUnlock() {
    if (this._musicUnlockArmed) return;
    this._musicUnlockArmed = true;
    const handler = () => {
      document.removeEventListener('pointerdown', handler, true);
      document.removeEventListener('keydown', handler, true);
      document.removeEventListener('touchstart', handler, true);
      this._musicUnlockArmed = false;
      if (this._menuMusicWanted) this.startMenuMusic();
    };
    document.addEventListener('pointerdown', handler, true);
    document.addEventListener('keydown', handler, true);
    document.addEventListener('touchstart', handler, true);
  }

  // Pausa música y ambiente cuando la pestaña no está visible
  _bindAudioVisibility() {
    if (this._audioVisBound) return;
    this._audioVisBound = true;
    document.addEventListener('visibilitychange', () => {
      const el = this._musicEl;
      if (document.hidden) {
        if (el && !el.paused) {
          el.pause();
          this._musicPausedByHidden = true;
        }
        if (this._ambNodes && this.ctx) {
          try { this._ambNodes.out.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.1); } catch (e) {}
        }
      } else {
        if (this._musicPausedByHidden) {
          this._musicPausedByHidden = false;
          if (this._menuMusicWanted) this.startMenuMusic();
        }
        if (this._ambNodes && this.ctx) {
          try { this._ambNodes.out.gain.setTargetAtTime(1, this.ctx.currentTime, 0.4); } catch (e) {}
        }
      }
    });
  }

  startMenuMusic() {
    this._menuMusicWanted = true;
    this._bindAudioVisibility();
    if (!this._musicEl) {
      const el = new Audio('juego2.wav');
      el.loop = true;
      el.preload = 'auto';
      this._musicEl = el;
      this._musicFade = 0;
      this._updateMusicVolume();
    }
    const el = this._musicEl;
    // Si ya está sonando no se reinicia: solo se asegura el volumen
    if (!el.paused) {
      this._fadeMusicTo(1, 900);
      return;
    }
    if (document.hidden) return;
    const started = () => {
      if (this._menuMusicWanted) this._fadeMusicTo(1, 1800);
      else this._fadeMusicTo(0, 200, () => { try { el.pause(); } catch (e) {} });
    };
    let p;
    try { p = el.play(); } catch (e) { p = null; }
    if (p && typeof p.then === 'function') {
      p.then(started).catch(() => this._armMusicUnlock());
    } else {
      started();
    }
  }

  stopMenuMusic() {
    this._menuMusicWanted = false;
    const el = this._musicEl;
    if (!el || el.paused) return;
    this._fadeMusicTo(0, 700, () => {
      if (!this._menuMusicWanted && this._musicEl) {
        try { this._musicEl.pause(); } catch (e) {}
      }
    });
  }

  // --- Ambiente del escenario: viento suave + zumbido del portal + destellos ocasionales ---
  startMenuAmbience() {
    this.init();
    if (!this.ctx || this._ambOn) return;
    this._bindAudioVisibility();
    try {
      const ctx = this.ctx;
      const t = ctx.currentTime;
      this._ambOn = true;

      const out = ctx.createGain();
      out.gain.setValueAtTime(0.0001, t);
      out.gain.setTargetAtTime(1, t, 0.9);
      out.connect(this.masterGain);
      const srcs = [];

      // Viento: ruido filtrado con oscilación lenta de volumen
      if (!this._ambNoise) this._ambNoise = this.createNoiseBuffer(3);
      const wind = ctx.createBufferSource();
      wind.buffer = this._ambNoise;
      wind.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 480;
      bp.Q.value = 0.55;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1400;
      const windGain = ctx.createGain();
      windGain.gain.value = 0.14;
      const windLfo = ctx.createOscillator();
      windLfo.frequency.value = 0.09;
      const windLfoGain = ctx.createGain();
      windLfoGain.gain.value = 0.06;
      windLfo.connect(windLfoGain);
      windLfoGain.connect(windGain.gain);
      wind.connect(bp);
      bp.connect(lp);
      lp.connect(windGain);
      windGain.connect(out);
      wind.start(t);
      windLfo.start(t);
      srcs.push(wind, windLfo);

      // Zumbido grave del portal (quinta justa, audible y cálida)
      [82.41, 123.47].forEach((f, i) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'sine';
        o.frequency.value = f;
        g.gain.value = 0.055 / (i + 1);
        o.connect(g);
        g.connect(out);
        o.start(t);
        srcs.push(o);
      });

      // Brillo agudo con tremolo lento
      const shim = ctx.createOscillator();
      const shimGain = ctx.createGain();
      const shimLfo = ctx.createOscillator();
      const shimLfoGain = ctx.createGain();
      shim.type = 'sine';
      shim.frequency.value = 1318.5;
      shimGain.gain.value = 0.012;
      shimLfo.frequency.value = 0.22;
      shimLfoGain.gain.value = 0.008;
      shimLfo.connect(shimLfoGain);
      shimLfoGain.connect(shimGain.gain);
      shim.connect(shimGain);
      shimGain.connect(out);
      shim.start(t);
      shimLfo.start(t);
      srcs.push(shim, shimLfo);

      this._ambNodes = { out, srcs };

      const sparkle = () => {
        if (!this._ambOn) return;
        if (this.ctx && this.ctx.state === 'running' && !document.hidden) this._playPortalSparkle();
        this._ambTimer = setTimeout(sparkle, 5000 + Math.random() * 7000);
      };
      this._ambTimer = setTimeout(sparkle, 3500);
    } catch (e) {
      this._ambOn = false;
    }
  }

  stopMenuAmbience() {
    if (!this._ambOn) return;
    this._ambOn = false;
    clearTimeout(this._ambTimer);
    const n = this._ambNodes;
    this._ambNodes = null;
    if (n && this.ctx) {
      try { n.out.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.25); } catch (e) {}
      setTimeout(() => {
        n.srcs.forEach(s => {
          try { s.stop(); } catch (e) {}
          try { s.disconnect(); } catch (e) {}
        });
        try { n.out.disconnect(); } catch (e) {}
      }, 1400);
    }
  }

  // Destello cristalino ocasional que sale del portal
  _playPortalSparkle() {
    if (!this.ctx || !this._ambNodes) return;
    const t = this.ctx.currentTime;
    const base = Math.random() < 0.5 ? 1318.5 : 1760;
    [1, 1.5].forEach((mult, i) => {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(base * mult, t + i * 0.09);
      g.gain.setValueAtTime(0.0001, t + i * 0.09);
      g.gain.exponentialRampToValueAtTime(0.075, t + i * 0.09 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.09 + 1.3);
      o.connect(g);
      g.connect(this._ambNodes.out);
      o.start(t + i * 0.09);
      o.stop(t + i * 0.09 + 1.4);
    });
  }

  // --- Sonidos de botones del menú: uno al pasar el cursor y otro, distinto, al pulsar ---
  playUiHover() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const now = performance.now();
    if (this._lastUiHover && now - this._lastUiHover < 45) return;
    this._lastUiHover = now;
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1500, t);
      osc.frequency.exponentialRampToValueAtTime(2150, t + 0.05);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.22, t + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.085);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.08);
    } catch (e) {}
  }

  // kind: 'default' (golpe seco), 'primary' (JUGAR: barrido ascendente + acorde), 'soft' (ajustes)
  playUiClick(kind = 'default') {
    this.init();
    if (!this.ctx) return;
    try {
      const t = this.ctx.currentTime;
      if (kind === 'primary') {
        const sweep = this.ctx.createOscillator();
        const sweepGain = this.ctx.createGain();
        const sweepFilter = this.ctx.createBiquadFilter();
        sweep.type = 'sawtooth';
        sweep.frequency.setValueAtTime(180, t);
        sweep.frequency.exponentialRampToValueAtTime(900, t + 0.28);
        sweepFilter.type = 'lowpass';
        sweepFilter.frequency.setValueAtTime(600, t);
        sweepFilter.frequency.exponentialRampToValueAtTime(5000, t + 0.28);
        sweepGain.gain.setValueAtTime(0.0001, t);
        sweepGain.gain.exponentialRampToValueAtTime(0.2, t + 0.04);
        sweepGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.36);
        sweep.connect(sweepFilter);
        sweepFilter.connect(sweepGain);
        sweepGain.connect(this.masterGain);
        sweep.start(t);
        sweep.stop(t + 0.4);

        const sub = this.ctx.createOscillator();
        const subGain = this.ctx.createGain();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(110, t);
        sub.frequency.exponentialRampToValueAtTime(55, t + 0.3);
        subGain.gain.setValueAtTime(0.4, t);
        subGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
        sub.connect(subGain);
        subGain.connect(this.masterGain);
        sub.start(t);
        sub.stop(t + 0.34);

        [659.25, 987.77].forEach((f, i) => {
          const o = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          o.type = 'triangle';
          o.frequency.setValueAtTime(f, t + 0.12);
          g.gain.setValueAtTime(0.0001, t + 0.12);
          g.gain.exponentialRampToValueAtTime(0.16 / (i + 1), t + 0.14);
          g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
          o.connect(g);
          g.connect(this.masterGain);
          o.start(t + 0.12);
          o.stop(t + 0.58);
        });
        return;
      }

      if (kind === 'soft') {
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(920, t);
        o.frequency.exponentialRampToValueAtTime(640, t + 0.08);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.32, t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
        o.connect(g);
        g.connect(this.masterGain);
        o.start(t);
        o.stop(t + 0.12);
        return;
      }

      // 'default': golpe seco + destello metálico nítido
      const thud = this.ctx.createOscillator();
      const thudGain = this.ctx.createGain();
      thud.type = 'triangle';
      thud.frequency.setValueAtTime(540, t);
      thud.frequency.exponentialRampToValueAtTime(175, t + 0.12);
      thudGain.gain.setValueAtTime(0.48, t);
      thudGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
      thud.connect(thudGain);
      thudGain.connect(this.masterGain);
      thud.start(t);
      thud.stop(t + 0.15);

      const blip = this.ctx.createOscillator();
      const blipGain = this.ctx.createGain();
      blip.type = 'square';
      blip.frequency.setValueAtTime(1180, t + 0.015);
      blip.frequency.exponentialRampToValueAtTime(1850, t + 0.08);
      blipGain.gain.setValueAtTime(0.0001, t + 0.015);
      blipGain.gain.exponentialRampToValueAtTime(0.16, t + 0.025);
      blipGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
      blip.connect(blipGain);
      blipGain.connect(this.masterGain);
      blip.start(t + 0.015);
      blip.stop(t + 0.12);
    } catch (e) {}
  }
}

// Instancia global
window.chronoAudio = new ChronoAudioEngine();

