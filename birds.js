// ---- Birds: spawn at random intervals and despawn after a random, fixed time ----
class Birds {
  constructor() {
    this.list = [];
    this.spawnIn = 0;
    this.difficulty = "normal";
  }

  // In Birdrush (rush) the birds stay until they are eaten, and they spawn faster for each bird you eat
  reset(difficulty, rush = false) {
    this.difficulty = difficulty;
    this.rush = rush;
    this.eaten = 0;
    this.list = [];
    this.spawnIn = this.nextInterval();
  }

  // The difficulty controls the birds: no birds, normal, or more birds that spawn more often
  get settings() {
    if (this.rush) {
      const interval = Math.max(RUSH_BIRD_MIN_INTERVAL, RUSH_BIRD_INTERVAL * Math.pow(RUSH_BIRD_FACTOR, this.eaten));
      return { maxBirds: Math.floor(GRID_SIZE * GRID_SIZE * RUSH_MAX_FILL), minInterval: interval * 0.8, maxInterval: interval * 1.2 };
    }
    if (this.difficulty === "none") {
      return { maxBirds: 0, minInterval: BIRD_MIN_INTERVAL, maxInterval: BIRD_MAX_INTERVAL };
    }
    if (this.difficulty === "hard") {
      return { maxBirds: 6, minInterval: 2000, maxInterval: 4500 };
    }
    return { maxBirds: MAX_BIRDS, minInterval: BIRD_MIN_INTERVAL, maxInterval: BIRD_MAX_INTERVAL };
  }

  nextInterval() {
    return randomBetween(this.settings.minInterval, this.settings.maxInterval);
  }

  at(x, y) {
    return this.list.find(b => b.x === x && b.y === y);
  }

  add(cell) {
    const lifetime = this.rush ? Infinity : randomBetween(BIRD_MIN_LIFETIME, BIRD_MAX_LIFETIME);
    const bird = {
      x: cell.x,
      y: cell.y,
      color: Math.random() < 0.5 ? "red" : "yellow",
      lifetime,
      timeLeft: lifetime,
    };
    this.list.push(bird);
    return bird;
  }

  remove(bird) {
    this.list = this.list.filter(b => b !== bird);
  }

  // A bird was eaten. In Birdrush the next birds then spawn a little faster
  eat(bird) {
    this.remove(bird);
    this.eaten += 1;
  }

  // Called once per tick. step is the real time in ms. The birds' time is fixed and not affected by power-ups.
  // Returns true when a new bird should spawn (and there is room for it)
  tick(step) {
    this.list.forEach(b => { b.timeLeft -= step; });
    this.list = this.list.filter(b => b.timeLeft > 0);
    this.spawnIn -= step;
    if (this.spawnIn > 0) return false;
    this.spawnIn = this.nextInterval();
    return this.list.length < this.settings.maxBirds;
  }
}
