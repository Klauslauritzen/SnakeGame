// ---- Sound (8-bit style via the Web Audio API) ----
class Sound {
  constructor() {
    this.ctx = null; // created at the first game, because browsers require a click first
    this.enabled = true;
    // the volume from 0 to 1, chosen on the slider by the sound button and saved in the browser
    this.volume = 1;
    try {
      const saved = parseFloat(localStorage.getItem(VOLUME_KEY));
      if (saved >= 0 && saved <= 1) this.volume = saved;
    } catch (e) {
      // localStorage unavailable: full volume
    }
  }

  setVolume(volume) {
    this.volume = Math.min(1, Math.max(0, volume));
    try {
      localStorage.setItem(VOLUME_KEY, String(this.volume));
    } catch (e) {
      // not saved, but it still works until the page is closed
    }
  }

  init() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    }
  }

  // Toggles the sound. Returns whether it is now on
  toggle() {
    this.enabled = !this.enabled;
    return this.enabled;
  }

  // Short tone that slides from one frequency to another. delay is the wait in seconds before it starts
  sweep(fromHz, toHz, duration, rampTime, delay = 0, type = "square") {
    if (!this.ctx || !this.enabled || this.volume <= 0) return;
    const start = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(fromHz, start);
    osc.frequency.exponentialRampToValueAtTime(toHz, start + rampTime);

    gain.gain.setValueAtTime(0.15 * this.volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(start);
    osc.stop(start + duration);
  }

  eat() {
    this.sweep(440, 880, 0.1, 0.08);
  }

  // A short beep for each number in the countdown after a pause
  countdown() {
    this.sweep(660, 660, 0.12, 0.12, 0, "triangle");
  }

  gameOver() {
    this.sweep(220, 60, 0.4, 0.4);
  }

  // Two short, high tones, so it sounds like a bird
  birdChirp() {
    this.sweep(2200, 3000, 0.08, 0.07, 0, "sine");
    this.sweep(2600, 3400, 0.1, 0.09, 0.1, "sine");
  }

  // Combo tone: goes up a semitone for each combo step, so you can hear how far you are
  comboNote(combo) {
    const steps = Math.min(combo - 1, 12);
    const hz = 523 * Math.pow(2, steps / 12);
    this.sweep(hz, hz, 0.12, 0.12, 0, "triangle");
  }

  // Sound when the multiplier goes up: a quick rising arpeggio
  levelUp() {
    this.sweep(523, 523, 0.1, 0.1, 0, "triangle");
    this.sweep(659, 659, 0.1, 0.1, 0.09, "triangle");
    this.sweep(784, 784, 0.16, 0.16, 0.18, "triangle");
  }

  // Fanfare when you make the top 5: four rising tones
  fanfare() {
    [523, 659, 784, 1047].forEach((hz, i) => {
      this.sweep(hz, hz, i === 3 ? 0.35 : 0.14, i === 3 ? 0.35 : 0.14, i * 0.12, "triangle");
    });
  }

  // A small pop when a firework rocket bursts
  pop() {
    this.sweep(260, 50, 0.16, 0.14, 0, "sawtooth");
  }

  // Combo sound: an arpeggio on a new multiplier, otherwise a tone that rises with the combo
  comboFeedback(before, mult, combo) {
    if (mult > before) this.levelUp();
    else if (combo >= 2) this.comboNote(combo);
  }
}
