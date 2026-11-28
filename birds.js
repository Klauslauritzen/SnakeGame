// ---- Fugle: dukker op med tilfældige mellemrum og forsvinder efter en tilfældig, fast tid ----
class Birds {
  constructor() {
    this.list = [];
    this.spawnIn = 0;
    this.difficulty = "normal";
  }

  // I Birdrush (rush) bliver fuglene, til de bliver spist, og de kommer oftere for hver fugl man spiser
  reset(difficulty, rush = false) {
    this.difficulty = difficulty;
    this.rush = rush;
    this.eaten = 0;
    this.list = [];
    this.spawnIn = this.nextInterval();
  }

  // Sværhed styrer fuglene: ingen fugle, normalt, eller flere fugle der dukker op oftere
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

  // En fugl er spist. I Birdrush kommer de næste fugle så lidt hurtigere
  eat(bird) {
    this.remove(bird);
    this.eaten += 1;
  }

  // Kaldes én gang pr. tick. step er den rigtige tid i ms. Fuglenes tid er fast og påvirkes ikke af power-ups.
  // Returnerer true, når en ny fugl skal dukke op (og der er plads til den)
  tick(step) {
    this.list.forEach(b => { b.timeLeft -= step; });
    this.list = this.list.filter(b => b.timeLeft > 0);
    this.spawnIn -= step;
    if (this.spawnIn > 0) return false;
    this.spawnIn = this.nextInterval();
    return this.list.length < this.settings.maxBirds;
  }
}
