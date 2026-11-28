// ---- Score, combo and stats for the current game ----
class Score {
  constructor() {
    this.reset();
  }

  reset() {
    this.points = 0;
    this.fruits = 0;       // apples and bonus fruits (pear, mango, watermelon)
    this.combo = 0;
    this.comboTimeLeft = 0;
    this.comboWindow = COMBO_WINDOW; // how long the current combo has, so the meter can show what is left
    this.maxCombo = 0;     // the longest combo (most fruits in a row) in this game
    // stats for the leaderboards
    this.birds = 0;        // birds eaten with the Star
    this.powerups = 0;     // power-ups picked up
    this.specials = 0;     // bonus fruits eaten (pear, mango, watermelon)
    this.playTimeMs = 0;   // play time in ms, without pauses
    this.powerupCounts = {}; // how many of each power-up you picked up, e.g. { slow: 2, star: 1 }
    this.maxLength = 0;    // the snake's max length in the game
    this.endLength = 0;    // the snake's length when the game ended
  }

  // Counts a power-up
  countPowerup(type) {
    this.powerupCounts[type] = (this.powerupCounts[type] || 0) + 1;
  }

  // Remembers the snake's length if it is the longest so far
  trackLength(length) {
    this.maxLength = Math.max(this.maxLength, length);
  }

  // Points for an apple: goes up with the number of fruits eaten. Each Slow sets it SLOW_POINT_STAGES stages back
  applePoints(slowLevel) {
    const stage = Math.max(0, this.fruits - SLOW_POINT_STAGES * slowLevel);
    return BASE_POINTS + stage * POINTS_INCREMENT;
  }

  // ---- Combo: fruits eaten shortly after each other give a multiplier ----
  static multiplierFor(n) {
    return Math.min(MAX_MULTIPLIER, 1 + Math.floor((n - 1) / 3));
  }

  // The multiplier right now
  get multiplier() {
    return this.comboTimeLeft > 0 ? Score.multiplierFor(this.combo) : 1;
  }

  // The multiplier you get if you eat a fruit right now
  get nextMultiplier() {
    return this.comboTimeLeft > 0 ? Score.multiplierFor(this.combo + 1) : 1;
  }

  // Called when a fruit or bird is eaten: returns its multiplier.
  // window is how long you have until the next one (longer with Buffs)
  registerCombo(window = COMBO_WINDOW) {
    this.combo = this.comboTimeLeft > 0 ? this.combo + 1 : 1;
    this.comboWindow = window;
    this.comboTimeLeft = window;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    return Score.multiplierFor(this.combo);
  }

  // Adds points (times Double points if it is active). Returns what was added
  add(points, pointMultiplier) {
    const gained = Math.round(points * pointMultiplier);
    this.points += gained;
    return gained;
  }

  // Called once per tick. step is the tick time in ms. The combo runs out and the play time counts up
  tick(step) {
    this.comboTimeLeft = Math.max(0, this.comboTimeLeft - step);
    this.playTimeMs += step;
  }

  // The numbers from the game you just played, in the format the leaderboard uses
  stats() {
    return {
      score: this.points,
      fruits: this.fruits,
      birds: this.birds,
      powerups: this.powerups,
      specials: this.specials,
      combo: this.maxCombo,
      time: Math.round(this.playTimeMs / 1000),
      powerup_counts: { ...this.powerupCounts },
      max_length: this.maxLength,
      end_length: this.endLength,
    };
  }
}
