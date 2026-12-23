// Optional lightweight WebAudio synth SFX + Extensible Dynamic BGM & Radio Synthesizer

function midiToHz(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// Extensible BGM Track Catalog (ready for future Record Store purchases: set ownedByDefault: false & price > 0)
export const BGM_TRACKS = [
  {
    id: "day_cruise",
    name: "DAY CRUISE",
    genre: "CITY POP",
    bpm: 108,
    ownedByDefault: true,
    price: 0,
    bassWave: "triangle",
    leadWave: "triangle",
    kick:  [1,0,0,0, 0,0,1,0, 1,0,0,0, 0,0,1,0, 1,0,0,0, 0,0,1,0, 1,0,0,0, 0,1,0,0],
    snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,1],
    hat:   [1,0,1,0, 1,0,1,1, 1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,1, 1,0,1,0, 1,1,1,0],
    bass:  [41,0,41,0, 0,48,0,45, 40,0,40,0, 0,47,0,43, 38,0,38,0, 0,45,0,41, 36,0,36,0, 43,0,40,0],
    lead:  [76,0,0,79, 81,0,79,0, 74,0,0,76, 79,0,0,0,  72,0,74,0, 76,0,79,0, 76,0,74,0, 72,0,0,0],
    chords: {
      0:  [65, 69, 72, 76],
      8:  [64, 67, 71, 74],
      16: [62, 65, 69, 72],
      24: [60, 64, 67, 71],
    },
  },
  {
    id: "neon_night",
    name: "NEON NIGHT",
    genre: "SYNTHWAVE",
    bpm: 114,
    ownedByDefault: true,
    price: 0,
    bassWave: "sawtooth",
    leadWave: "square",
    kick:  [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,1,0],
    snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
    hat:   [0,0,1,0, 0,0,1,0, 0,0,1,0, 0,0,1,1, 0,0,1,0, 0,0,1,0, 0,0,1,0, 0,1,1,0],
    bass:  [33,0,45,0, 33,0,45,0, 29,0,41,0, 29,0,41,0, 36,0,48,0, 36,0,48,0, 31,0,43,0, 31,0,43,0],
    lead:  [69,72,76,72, 79,0,76,0, 69,72,77,72, 76,0,0,0, 72,76,79,76, 81,0,79,0, 74,79,76,74, 72,0,0,0],
    chords: {
      0:  [57, 60, 64],
      8:  [53, 57, 60],
      16: [60, 64, 67],
      24: [55, 59, 62],
    },
  },
  {
    id: "hot_pursuit",
    name: "HOT PURSUIT",
    genre: "CHASE",
    bpm: 136,
    ownedByDefault: true,
    price: 0,
    bassWave: "sawtooth",
    leadWave: "square",
    kick:  [1,0,0,1, 0,0,1,0, 1,0,0,1, 0,0,1,0, 1,0,0,1, 0,0,1,0, 1,0,1,0, 1,0,1,0],
    snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,1, 0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,1,0],
    hat:   [1,1,1,1, 1,1,1,1, 1,1,1,1, 1,1,1,1, 1,1,1,1, 1,1,1,1, 1,1,1,1, 1,1,1,1],
    bass:  [38,38,50,38, 38,50,38,41, 34,34,46,34, 34,46,34,38, 36,36,48,36, 36,48,36,38, 33,33,45,33, 37,0,40,0],
    lead:  [74,0,77,0, 81,0,79,77, 74,0,0,77, 82,0,81,0, 79,0,76,0, 79,0,81,79, 77,0,76,0, 73,0,76,0],
    chords: {
      0:  [62, 65, 69],
      8:  [58, 62, 65],
      16: [60, 64, 67],
      24: [57, 61, 64],
    },
  },
];

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.masterVol = 0.8;
    this.sfxVol = 1.0;
    this.ambienceVol = 1.0;
    this.bgmVol = 0.6;
    this.radioMode = "auto"; // "auto" | track.id | "off"
    this.ownedTracks = new Set(BGM_TRACKS.filter((t) => t.ownedByDefault).map((t) => t.id));
    this.activeTrackId = "day_cruise";
    this.bgmStep = 0;
    this.bgmStepTimer = 0;
    this.masterGain = null;
    this.sfxGain = null;
    this.ambienceGain = null;
    this.bgmGain = null;
    this.bgmFilter = null;
    this.bgmNoiseBuf = null;
    this.engineOsc = null;
    this.engineGain = null;
    this.sirenOsc = null;
    this.sirenGain = null;
    this.ambientFilter = null;
    this.ambientGain = null;
    this.started = false;
    this.loadSettings();
  }

  loadSettings() {
    try {
      const raw = localStorage.getItem("cityrush_audio_v1");
      if (!raw) return;
      const d = JSON.parse(raw);
      if (typeof d.masterVol === "number") this.masterVol = Math.max(0, Math.min(1, d.masterVol));
      if (typeof d.sfxVol === "number") this.sfxVol = Math.max(0, Math.min(1, d.sfxVol));
      if (typeof d.ambienceVol === "number") this.ambienceVol = Math.max(0, Math.min(1, d.ambienceVol));
      if (typeof d.bgmVol === "number") this.bgmVol = Math.max(0, Math.min(1, d.bgmVol));
      if (typeof d.muted === "boolean") this.muted = d.muted;
      if (Array.isArray(d.ownedTracks)) {
        for (const id of d.ownedTracks) {
          if (BGM_TRACKS.some((t) => t.id === id)) this.ownedTracks.add(id);
        }
      }
      if (typeof d.radioMode === "string") {
        if (d.radioMode === "auto" || d.radioMode === "off" || this.ownedTracks.has(d.radioMode)) {
          this.radioMode = d.radioMode;
        }
      }
    } catch {
      // ignore storage errors
    }
  }

  saveSettings() {
    try {
      localStorage.setItem(
        "cityrush_audio_v1",
        JSON.stringify({
          masterVol: this.masterVol,
          sfxVol: this.sfxVol,
          ambienceVol: this.ambienceVol,
          bgmVol: this.bgmVol,
          muted: this.muted,
          radioMode: this.radioMode,
          ownedTracks: Array.from(this.ownedTracks),
        })
      );
    } catch {
      // ignore storage errors
    }
  }

  applyVolumes() {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.masterVol, now, 0.02);
    this.sfxGain.gain.setTargetAtTime(this.sfxVol, now, 0.02);
    this.ambienceGain.gain.setTargetAtTime(this.ambienceVol, now, 0.02);
    if (this.bgmGain) {
      this.bgmGain.gain.setTargetAtTime(this.radioMode === "off" ? 0 : this.bgmVol, now, 0.04);
    }
  }

  setMasterVolume(v) {
    this.masterVol = Math.round(Math.max(0, Math.min(1, v)) * 10) / 10;
    if (this.masterVol > 0 && this.muted) this.muted = false;
    this.applyVolumes();
    this.saveSettings();
    return this.masterVol;
  }

  setSfxVolume(v) {
    this.sfxVol = Math.round(Math.max(0, Math.min(1, v)) * 10) / 10;
    this.applyVolumes();
    this.saveSettings();
    return this.sfxVol;
  }

  setAmbienceVolume(v) {
    this.ambienceVol = Math.round(Math.max(0, Math.min(1, v)) * 10) / 10;
    this.applyVolumes();
    this.saveSettings();
    return this.ambienceVol;
  }

  setBgmVolume(v) {
    this.bgmVol = Math.round(Math.max(0, Math.min(1, v)) * 10) / 10;
    this.applyVolumes();
    this.saveSettings();
    return this.bgmVol;
  }

  // Future Record Store API: unlock & inspect BGM tracks
  unlockTrack(trackId) {
    if (!BGM_TRACKS.some((t) => t.id === trackId)) return false;
    if (this.ownedTracks.has(trackId)) return false;
    this.ownedTracks.add(trackId);
    this.saveSettings();
    return true;
  }

  isTrackOwned(trackId) {
    return this.ownedTracks.has(trackId);
  }

  getOwnedTracks() {
    return BGM_TRACKS.filter((t) => this.ownedTracks.has(t.id));
  }

  getTrackCatalog() {
    return BGM_TRACKS.map((t) => ({ ...t, owned: this.ownedTracks.has(t.id) }));
  }

  cycleRadio(dir = 1) {
    const modes = ["auto", ...this.getOwnedTracks().map((t) => t.id), "off"];
    const cur = modes.indexOf(this.radioMode);
    const next = (cur + (dir >= 0 ? 1 : -1) + modes.length) % modes.length;
    this.radioMode = modes[next];
    this.applyVolumes();
    this.saveSettings();
    return this.getRadioLabel();
  }

  getRadioLabel() {
    if (this.radioMode === "off") return "OFF";
    if (this.radioMode === "auto") return "AUTO";
    const t = BGM_TRACKS.find((tr) => tr.id === this.radioMode);
    return t ? t.name : "AUTO";
  }

  getSettings() {
    return {
      masterVol: this.masterVol,
      sfxVol: this.sfxVol,
      ambienceVol: this.ambienceVol,
      bgmVol: this.bgmVol,
      radioLabel: this.getRadioLabel(),
      muted: this.muted,
    };
  }

  unlock() {
    if (this.started) {
      if (this.ctx && this.ctx.state === "suspended") this.ctx.resume();
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    this.ctx = new AudioCtx();
    this.started = true;

    // Master & category gain buses
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : this.masterVol;
    this.masterGain.connect(this.ctx.destination);

    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = this.sfxVol;
    this.sfxGain.connect(this.masterGain);

    this.ambienceGain = this.ctx.createGain();
    this.ambienceGain.gain.value = this.ambienceVol;
    this.ambienceGain.connect(this.masterGain);

    // Dedicated BGM bus with gentle warm low-pass filter (brighter in car stereo, warmer on foot)
    this.bgmFilter = this.ctx.createBiquadFilter();
    this.bgmFilter.type = "lowpass";
    this.bgmFilter.frequency.value = 3200;
    this.bgmGain = this.ctx.createGain();
    this.bgmGain.gain.value = this.radioMode === "off" ? 0 : this.bgmVol;
    this.bgmFilter.connect(this.bgmGain);
    this.bgmGain.connect(this.masterGain);

    // Reusable short white-noise buffer for BGM snare & hi-hat
    const drumLen = Math.floor(this.ctx.sampleRate * 0.14);
    this.bgmNoiseBuf = this.ctx.createBuffer(1, drumLen, this.ctx.sampleRate);
    const drumData = this.bgmNoiseBuf.getChannelData(0);
    for (let i = 0; i < drumLen; i++) drumData[i] = Math.random() * 2 - 1;

    // Continuous subtle engine drone
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = "sawtooth";
    this.engineOsc.frequency.value = 48;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 180;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc.connect(filter);
    filter.connect(this.engineGain);
    this.engineGain.connect(this.sfxGain);
    this.engineOsc.start();

    // Police siren drone
    this.sirenOsc = this.ctx.createOscillator();
    this.sirenOsc.type = "triangle";
    this.sirenOsc.frequency.value = 600;
    this.sirenGain = this.ctx.createGain();
    this.sirenGain.gain.value = 0;
    this.sirenOsc.connect(this.sirenGain);
    this.sirenGain.connect(this.sfxGain);
    this.sirenOsc.start();

    // Continuous filtered pink-ish city ambient noise (traffic hum / night market chatter / harbor breeze)
    const bufLen = this.ctx.sampleRate * 2;
    const noiseBuf = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < bufLen; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.018) * 0.6;
    }
    const noiseSrc = this.ctx.createBufferSource();
    noiseSrc.buffer = noiseBuf;
    noiseSrc.loop = true;
    this.ambientFilter = this.ctx.createBiquadFilter();
    this.ambientFilter.type = "lowpass";
    this.ambientFilter.frequency.value = 340;
    this.ambientGain = this.ctx.createGain();
    this.ambientGain.gain.value = 0;
    noiseSrc.connect(this.ambientFilter);
    this.ambientFilter.connect(this.ambientGain);
    this.ambientGain.connect(this.ambienceGain);
    noiseSrc.start();
  }

  toggleMute() {
    this.muted = !this.muted;
    this.applyVolumes();
    if (this.muted) {
      if (this.engineGain) this.engineGain.gain.value = 0;
      if (this.sirenGain) this.sirenGain.gain.value = 0;
      if (this.ambientGain) this.ambientGain.gain.value = 0;
    }
    this.saveSettings();
    return this.muted;
  }

  updateAmbience(districtId, nearbyCars = 0, nearbyPeds = 0) {
    if (!this.started || !this.ctx || !this.ambientGain || this.muted) {
      if (this.ambientGain) this.ambientGain.gain.value = 0;
      return;
    }
    const now = this.ctx.currentTime;
    const trafficFactor = Math.min(1, nearbyCars / 9);
    const crowdFactor = Math.min(1, nearbyPeds / 8);
    let targetFreq = 320 + trafficFactor * 140;
    let targetGain = 0.018 + trafficFactor * 0.022 + crowdFactor * 0.008;

    if (districtId === "fengjia") {
      // Lively night market chatter & scooter hum
      targetFreq = 520 + crowdFactor * 160;
      targetGain = 0.028 + trafficFactor * 0.018 + crowdFactor * 0.014;
    } else if (districtId === "harbor") {
      // Soft coastal wind & distant port rumble
      targetFreq = 240 + trafficFactor * 70;
      targetGain = 0.024 + trafficFactor * 0.012;
    } else if (districtId === "boulevard" || districtId === "seventh") {
      // Busy arterial traffic wash
      targetFreq = 380 + trafficFactor * 160;
      targetGain = 0.024 + trafficFactor * 0.026;
    }

    this.ambientFilter.frequency.setTargetAtTime(targetFreq, now, 0.25);
    this.ambientGain.gain.setTargetAtTime(targetGain, now, 0.25);
  }

  updateContinuous(inCar, speedRatio, wantedLevel, time) {
    if (!this.started || !this.ctx || this.muted) {
      if (this.engineGain) this.engineGain.gain.value = 0;
      if (this.sirenGain) this.sirenGain.gain.value = 0;
      return;
    }
    const now = this.ctx.currentTime;
    if (inCar) {
      this.engineOsc.frequency.setTargetAtTime(46 + Math.abs(speedRatio) * 85, now, 0.05);
      this.engineGain.gain.setTargetAtTime(0.025 + Math.abs(speedRatio) * 0.025, now, 0.06);
    } else {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
    }

    if (wantedLevel > 0) {
      const freq = 580 + Math.sin(time * 7.5) * 180;
      this.sirenOsc.frequency.setTargetAtTime(freq, now, 0.03);
      this.sirenGain.gain.setTargetAtTime(0.018, now, 0.08);
    } else {
      this.sirenGain.gain.setTargetAtTime(0, now, 0.1);
    }
  }

  playTone(freq, endFreq, dur, type = "square", vol = 0.06, bus = "sfx") {
    if (!this.started || !this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + dur);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g);
    const dest = bus === "ambience" ? (this.ambienceGain || this.ctx.destination) : (this.sfxGain || this.ctx.destination);
    g.connect(dest);
    osc.start(now);
    osc.stop(now + dur);
  }

  playCrash(intensity = 1) {
    this.playTone(130 * intensity, 32, 0.16, "sawtooth", Math.min(0.1, 0.05 * intensity));
  }

  playDoor() {
    this.playTone(220, 140, 0.07, "triangle", 0.05);
  }

  playCash() {
    this.playTone(523, 659, 0.1, "square", 0.05);
    setTimeout(() => this.playTone(784, 1046, 0.18, "square", 0.05), 90);
  }

  playDriftTick() {
    this.playTone(950 + Math.random() * 250, 700, 0.05, "sawtooth", 0.012);
  }

  playExplosion() {
    this.playTone(110, 22, 0.42, "sawtooth", 0.14);
    this.playTone(70, 18, 0.5, "square", 0.1);
  }

  playBusted() {
    this.playTone(440, 330, 0.18, "sawtooth", 0.08);
    setTimeout(() => this.playTone(330, 220, 0.22, "sawtooth", 0.08), 180);
    setTimeout(() => this.playTone(220, 110, 0.35, "sawtooth", 0.09), 400);
  }

  playHurt() {
    this.playTone(190, 75, 0.16, "sawtooth", 0.09);
  }

  playZombieBite() {
    // Low raspy undead groan + sharp bite crunch
    this.playTone(135, 68, 0.22, "sawtooth", 0.085);
    setTimeout(() => this.playTone(92, 54, 0.16, "square", 0.06), 70);
  }

  playAlienBeam() {
    // Classic UFO warbling tractor-beam shimmer
    this.playTone(420, 760, 0.14, "sine", 0.06);
    setTimeout(() => this.playTone(740, 460, 0.14, "sine", 0.055), 110);
    setTimeout(() => this.playTone(480, 880, 0.16, "triangle", 0.05), 220);
  }

  playAlienTeleport() {
    // Crisp sci-fi warp blink chirp
    this.playTone(320, 1240, 0.09, "triangle", 0.07);
    setTimeout(() => this.playTone(1180, 520, 0.11, "sine", 0.055), 75);
  }

  playAlienAbduct() {
    // Rising UFO "whoosh-up!" beam-away sweep
    this.playTone(280, 1420, 0.32, "sine", 0.075);
    setTimeout(() => this.playTone(560, 1680, 0.22, "triangle", 0.05), 90);
  }

  playDogBark(vol = 0.7) {
    // Crisp Shiba Inu "arf-arf!" double bark
    const g = 0.065 * Math.max(0.2, Math.min(1, vol));
    this.playTone(360, 210, 0.075, "sawtooth", g);
    setTimeout(() => this.playTone(410, 230, 0.085, "sawtooth", g * 0.9), 115);
  }

  playCatMeow(vol = 0.7) {
    // Soft descending orange-cat "meeeow~"
    const g = 0.055 * Math.max(0.2, Math.min(1, vol));
    this.playTone(680, 860, 0.08, "triangle", g);
    setTimeout(() => this.playTone(840, 520, 0.16, "triangle", g * 0.85), 75);
  }

  playWerewolfHowl() {
    // Eerie midnight wolf howl (rising sweep then haunting fall)
    this.playTone(240, 560, 0.24, "triangle", 0.085);
    setTimeout(() => this.playTone(560, 480, 0.22, "sawtooth", 0.055), 200);
    setTimeout(() => this.playTone(480, 210, 0.34, "triangle", 0.07), 380);
  }

  playCameraFlash() {
    // Crisp camera shutter click + double strobe capacitor chirp
    this.playTone(1450, 420, 0.045, "square", 0.07);
    setTimeout(() => this.playTone(1650, 520, 0.05, "square", 0.065), 140);
    setTimeout(() => this.playTone(880, 620, 0.12, "triangle", 0.05), 210);
  }

  playHeal() {
    // Warm ascending medical recovery chime
    this.playTone(523, 659, 0.12, "triangle", 0.07);
    setTimeout(() => this.playTone(659, 784, 0.12, "triangle", 0.07), 90);
    setTimeout(() => this.playTone(784, 1046, 0.2, "triangle", 0.07), 180);
  }

  playRepair() {
    // Ratchet clank + bright completion chime
    this.playTone(280, 190, 0.07, "sawtooth", 0.06);
    setTimeout(() => this.playTone(340, 220, 0.07, "sawtooth", 0.06), 85);
    setTimeout(() => this.playTone(587, 880, 0.16, "square", 0.055), 180);
  }

  playWhistle() {
    // Quick police alert whistle chirp
    this.playTone(1320, 1560, 0.08, "triangle", 0.065);
    setTimeout(() => this.playTone(1520, 1180, 0.1, "triangle", 0.06), 95);
  }

  playPunch() {
    this.playTone(150, 55, 0.07, "triangle", 0.08);
  }

  playBatSwing() {
    this.playTone(260, 90, 0.1, "sawtooth", 0.085);
  }

  playGunshot(isSmg = false) {
    if (isSmg) {
      this.playTone(540, 110, 0.055, "sawtooth", 0.07);
      this.playTone(320, 75, 0.06, "square", 0.05);
    } else {
      this.playTone(420, 80, 0.095, "sawtooth", 0.09);
      this.playTone(210, 55, 0.11, "square", 0.065);
    }
  }

  playEmptyClick() {
    this.playTone(900, 620, 0.028, "square", 0.035);
  }

  playThrow() {
    this.playTone(240, 520, 0.09, "triangle", 0.055);
  }

  playHorn(carType = "car_sedan_teal", volScale = 1.0, bus = "sfx") {
    if (!this.started || !this.ctx || this.muted || volScale <= 0.05) return;
    const v = Math.min(1, volScale);
    if (carType === "car_mobility") {
      // Cute electric mobility scooter warning chirp ("叮叮!")
      this.playTone(980, 960, 0.065, "triangle", 0.03 * v, bus);
      setTimeout(() => this.playTone(1180, 1150, 0.075, "triangle", 0.03 * v, bus), 85);
    } else if (carType === "car_scooter" || carType === "car_police_scooter") {
      // Classic Taiwanese scooter double-beep ("逼逼!")
      this.playTone(640, 625, 0.075, "square", 0.032 * v, bus);
      setTimeout(() => this.playTone(660, 640, 0.085, "square", 0.034 * v, bus), 95);
    } else if (carType === "car_bus") {
      // Deep BRT air-horn chord
      this.playTone(165, 160, 0.36, "sawtooth", 0.048 * v, bus);
      this.playTone(208, 202, 0.36, "sawtooth", 0.042 * v, bus);
    } else {
      // Standard dual-tone car horn
      const pitch = carType === "car_sports" ? 1.12 : 1.0;
      this.playTone(345 * pitch, 340 * pitch, 0.22, "sawtooth", 0.038 * v, bus);
      this.playTone(432 * pitch, 425 * pitch, 0.22, "triangle", 0.034 * v, bus);
    }
  }

  playPedPanic(volScale = 1.0) {
    if (!this.started || !this.ctx || this.muted || volScale <= 0.08) return;
    const v = Math.min(1, volScale);
    const base = 420 + Math.random() * 240;
    this.playTone(base, base * 1.38, 0.085, "triangle", 0.03 * v, "ambience");
    setTimeout(() => this.playTone(base * 1.3, base * 0.92, 0.09, "triangle", 0.024 * v, "ambience"), 75);
  }

  playFootstep() {
    if (!this.started || !this.ctx || this.muted) return;
    const f = 105 + Math.random() * 30;
    this.playTone(f, 48, 0.035, "triangle", 0.02, "sfx");
  }

  playCrosswalkBeep(volScale = 1.0) {
    if (!this.started || !this.ctx || this.muted || volScale <= 0.08) return;
    const v = Math.min(1, volScale);
    // Subtle Taiwanese pedestrian green-light chirp
    this.playTone(1680, 1660, 0.055, "sine", 0.015 * v, "ambience");
    setTimeout(() => this.playTone(1340, 1320, 0.06, "sine", 0.013 * v, "ambience"), 85);
  }

  playDistantSiren() {
    if (!this.started || !this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.linearRampToValueAtTime(760, now + 0.45);
    osc.frequency.linearRampToValueAtTime(500, now + 0.95);
    osc.frequency.linearRampToValueAtTime(720, now + 1.4);
    g.gain.setValueAtTime(0.0005, now);
    g.gain.linearRampToValueAtTime(0.012, now + 0.3);
    g.gain.linearRampToValueAtTime(0.01, now + 1.1);
    g.gain.exponentialRampToValueAtTime(0.0005, now + 1.55);
    osc.connect(g);
    g.connect(this.ambienceGain || this.ctx.destination);
    osc.start(now);
    osc.stop(now + 1.6);
  }

  playFoghorn() {
    if (!this.started || !this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const freqs = [96, 144];
    for (const f of freqs) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.linearRampToValueAtTime(f * 0.96, now + 1.15);
      const lp = this.ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 260;
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.022, now + 0.22);
      g.gain.linearRampToValueAtTime(0.018, now + 0.85);
      g.gain.exponentialRampToValueAtTime(0.0005, now + 1.2);
      osc.connect(lp);
      lp.connect(g);
      g.connect(this.ambienceGain || this.ctx.destination);
      osc.start(now);
      osc.stop(now + 1.25);
    }
  }

  // --- Dynamic Synth BGM & Car Radio Sequencer ---
  updateBgm(dt, { wantedLevel = 0, riotMode = false, nightFactor = 0, inCar = false } = {}) {
    if (!this.started || !this.ctx || this.ctx.state !== "running") return;
    if (this.muted || this.radioMode === "off" || this.bgmVol <= 0.01) return;

    const now = this.ctx.currentTime;
    // Subtle car-stereo vs on-foot warmth
    if (this.bgmFilter) {
      const targetCutoff = inCar ? 3800 : 2600;
      this.bgmFilter.frequency.setTargetAtTime(targetCutoff, now, 0.18);
    }

    // Select track based on Radio Mode (AUTO switches by Wanted/Riot/Night/Day)
    let targetId = this.radioMode;
    if (targetId === "auto") {
      if (wantedLevel > 0 || riotMode) targetId = "hot_pursuit";
      else if (nightFactor > 0.5) targetId = "neon_night";
      else targetId = "day_cruise";
    }
    const track = BGM_TRACKS.find((t) => t.id === targetId) || BGM_TRACKS[0];
    if (track.id !== this.activeTrackId) {
      this.activeTrackId = track.id;
      this.bgmStep = 0;
      this.bgmStepTimer = 0;
    }

    const stepDur = 60 / track.bpm / 4; // 16th-note step duration
    this.bgmStepTimer -= dt;
    if (this.bgmStepTimer <= 0) {
      this.bgmStepTimer += stepDur;
      if (this.bgmStepTimer < -stepDur) this.bgmStepTimer = stepDur;
      this.triggerBgmStep(track, this.bgmStep, stepDur);
      this.bgmStep = (this.bgmStep + 1) % 32;
    }
  }

  triggerBgmStep(track, step, stepDur) {
    const now = this.ctx.currentTime;
    const out = this.bgmFilter || this.bgmGain;
    if (!out) return;

    // 1. Kick drum
    if (track.kick[step]) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(124, now);
      osc.frequency.exponentialRampToValueAtTime(40, now + 0.1);
      g.gain.setValueAtTime(0.36, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.connect(g);
      g.connect(out);
      osc.start(now);
      osc.stop(now + 0.13);
    }

    // 2. Snare
    if (track.snare[step] && this.bgmNoiseBuf) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.bgmNoiseBuf;
      const bp = this.ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = 1400;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.16, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      src.connect(bp);
      bp.connect(g);
      g.connect(out);
      src.start(now);
      src.stop(now + 0.12);
    }

    // 3. Hi-Hat
    if (track.hat[step] && this.bgmNoiseBuf) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.bgmNoiseBuf;
      const hp = this.ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = 5000;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.055, now);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 0.038);
      src.connect(hp);
      hp.connect(g);
      g.connect(out);
      src.start(now);
      src.stop(now + 0.045);
    }

    // 4. Bassline
    const bassMidi = track.bass[step];
    if (bassMidi > 0) {
      const osc = this.ctx.createOscillator();
      const lp = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = track.bassWave || "triangle";
      osc.frequency.setValueAtTime(midiToHz(bassMidi), now);
      lp.type = "lowpass";
      lp.frequency.value = track.bassWave === "sawtooth" ? 540 : 780;
      const dur = stepDur * 1.45;
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(track.bassWave === "sawtooth" ? 0.2 : 0.26, now + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(lp);
      lp.connect(g);
      g.connect(out);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    }

    // 5. Lush Harmony Chords (every half-bar)
    const chord = track.chords && track.chords[step];
    if (chord) {
      const dur = stepDur * 7.2;
      for (const m of chord) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(midiToHz(m), now);
        g.gain.setValueAtTime(0.0008, now);
        g.gain.linearRampToValueAtTime(0.065, now + 0.04);
        g.gain.exponentialRampToValueAtTime(0.0008, now + dur);
        osc.connect(g);
        g.connect(out);
        osc.start(now);
        osc.stop(now + dur + 0.03);
      }
    }

    // 6. Lead / Arpeggio Melody
    const leadMidi = track.lead[step];
    if (leadMidi > 0) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = track.leadWave || "triangle";
      osc.frequency.setValueAtTime(midiToHz(leadMidi), now);
      const dur = stepDur * 1.5;
      const peak = track.leadWave === "square" ? 0.085 : 0.135;
      g.gain.setValueAtTime(0.0008, now);
      g.gain.linearRampToValueAtTime(peak, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0008, now + dur);
      osc.connect(g);
      g.connect(out);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    }
  }
}
