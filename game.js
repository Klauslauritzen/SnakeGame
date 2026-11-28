// ---- Game: spillets regler og spil-loop. Binder slange, point, power-ups, fugle og effekter sammen ----
// ui samler det, der vises: { menu, hud, statusRow, bonusPanel, scoreboardView, renderer }
class Game {
  constructor(ui, sound, scoreboard) {
    this.ui = ui;
    this.sound = sound;
    this.scoreboard = scoreboard;

    this.snake = new Snake();
    this.score = new Score();
    this.powerups = new PowerUps();
    this.birds = new Birds();
    this.effects = new Effects();

    this.settings = {
      name: "", walls: false, snakeType: "original", isFemale: false,
      theme: "dark", difficulty: "normal", powerupsOn: true, mode: "classic",
    };
    this.food = null;
    this.timer = null;
    this.started = false; // er der kørt et spil endnu, så banen kan tegnes
    this.isRunning = false;
    this.isPaused = false;
    this.waitingForStart = false;
  }

  // ---- Start og slut ----
  start(settings) {
    this.stop(); // stopper et evt. gammelt spil og fyrværkeriet fra det forrige spil
    this.settings = settings;
    this.sound.init();
    this.reset();
    this.started = true;
    this.ui.menu.showGame();
  }

  // Birdrush: kun fugle og stjerner
  get isRush() {
    return this.settings.mode === "birdrush";
  }

  reset() {
    this.snake.reset(this.isRush ? RUSH_START_LENGTH : 3);
    this.score.reset();
    this.powerups.reset();
    this.birds.reset(this.settings.difficulty, this.isRush);
    this.effects.reset();
    this.scoreboard.clearLast();
    this.isPaused = false;
    this.isRunning = true;
    this.waitingForStart = true;
    this.food = null;
    this.applesEaten = 0;
    this.score.trackLength(this.snake.length); // startlængden
    this.intro = {
      fruitDone: false,
      // uden power-ups er der ingen garanteret power-up
      powerupDone: !this.settings.powerupsOn,
      powerupApple: Game.pickIntroPowerupApple(),
    };
    // Ur og forstærker kommer altid mindst én gang, før man har spist GUARANTEE_BY_FRUIT frugter.
    // Hver får et tilfældigt frugt-tal, hvor den senest kommer, hvis den ikke er kommet af sig selv
    this.guaranteed = {};
    if (this.settings.powerupsOn) {
      GUARANTEED_POWERUPS.forEach(type => {
        this.guaranteed[type] = Math.floor(randomBetween(GUARANTEE_FROM_FRUIT, GUARANTEE_BY_FRUIT - GUARANTEED_POWERUPS.length + 1));
      });
    }
    if (this.isRush) {
      // ingen æbler: fuglene er der fra start, og stjernerne kommer med jævne mellemrum
      this.rushStarIn = randomBetween(RUSH_STAR_MIN_INTERVAL, RUSH_STAR_MAX_INTERVAL);
      for (let i = 0; i < RUSH_START_BIRDS; i++) this.spawnBird();
      // og der ligger en stjerne fra start, så man kan komme i gang (uden den ekstra fugl, stjernen ellers giver)
      this.powerups.spawn(this.randomFreeCell(), true, "star");
    } else {
      this.placeApple();
    }
    this.ui.hud.update(this);
  }

  // Vælger, efter hvilket æble den garanterede power-up kommer: 4. (40 %), 5. (40 %) eller 6. (20 %)
  static pickIntroPowerupApple() {
    let roll = Math.random();
    for (const option of INTRO_POWERUP_APPLES) {
      if (roll < option.chance) return option.apple;
      roll -= option.chance;
    }
    return INTRO_POWERUP_APPLES[INTRO_POWERUP_APPLES.length - 1].apple;
  }

  stop() {
    clearInterval(this.timer);
    this.ui.fireworks.stop();
  }

  endGame() {
    this.isRunning = false;
    this.stop();
    this.sound.gameOver();
    this.effects.burstAtCell(this.snake.head, "#e94560", 30);

    this.score.trackLength(this.snake.length);
    this.score.endLength = this.snake.length;
    const stats = { ...this.score.stats(), mode: this.settings.mode };
    this.scoreboard.submit(this.settings.name, stats);
    this.ui.menu.showGameOver(stats);
    // achievements tæller alle rigtige spil med (ikke et, hvor man aldrig kom i gang)
    const played = stats.score > 0 || stats.fruits > 0 || stats.time > 0;
    const unlocked = played ? this.ui.achievementsView.achievements.record(stats) : [];
    this.ui.achievementsView.showNew(unlocked);
    this.ui.scoreboardView.render(this.scoreboard);

    this.celebrate(this.scoreboard.lastPlacement, AchievementsView.rocketLabels(unlocked));
  }

  // Fyrværkeri, når man kommer på top 5. "Altid" giver det store (længere og vildere for en 1. plads),
  // måneden 10 raketter, ugen 2 og dagen 1. Er det top 5 på point- eller combo-listen, skriver en raket "TOP 1" til "TOP 5"
  // Nye achievements fra guld og op (labels) får en raket med navn og medalje, efter "TOP"-raketten
  celebrate(placement, labels = []) {
    if (!placement || placement.rank > SCOREBOARD_SIZE) {
      this.ui.fireworks.celebrate(labels);
      return;
    }
    const key = Scoreboard.PERIODS[placement.periodIndex].key;
    const label = placement.topRank ? `TOP ${placement.topRank}` : null;
    const count = key === "all" ? null : FIREWORK_ROCKETS[key];
    this.ui.fireworks.start(placement.rank, { count, label, labels });
  }

  // ---- Tid og fart ----
  // Fart-trinnet lige nu: ét trin pr. SPEED_STEP_EVERY frugter, og hvert ur tager SLOW_STEPS trin tilbage.
  // Trinnene bliver ved med at tælle efter topfarten, så med mange frugter æder urene kun af "overskuddet":
  // med 100 frugter og 3 ure er man på 20 - 9 = 11 trin og stadig i topfart
  speedStage() {
    if (this.isRush) return Math.floor(this.score.birds / SPEED_STEP_EVERY); // i Birdrush giver fuglene farten
    const stage = Math.floor(this.score.fruits / SPEED_STEP_EVERY) - SLOW_STEPS * this.powerups.slowLevel;
    return Math.max(0, stage);
  }

  // Tick-tiden i ms for et fart-trin: starter på START_TICK_DELAY og ganges med SPEED_FACTOR pr. trin, ned til MIN_TICK_DELAY
  static tickForStage(stage) {
    return Math.max(MIN_TICK_DELAY, Math.round(START_TICK_DELAY * Math.pow(SPEED_FACTOR, stage)));
  }

  // Tick-tiden i ms lige nu. Urene kan aldrig gøre en langsommere end startfarten
  effectiveTick() {
    return Game.tickForStage(this.speedStage());
  }

  startTimer() {
    clearInterval(this.timer);
    this.timer = setInterval(() => this.tick(), this.effectiveTick());
  }

  // ---- Input ----
  // Piletasterne drejer slangen. Den første piletast starter spillet
  steer(dir) {
    if (this.waitingForStart) {
      this.waitingForStart = false;
      this.startTimer();
    }
    this.snake.queueTurn(dir);
  }

  togglePause() {
    if (this.isRunning && !this.waitingForStart) this.isPaused = !this.isPaused;
  }

  // ---- Banen ----
  // Finder en ledig celle, som hverken er slangen, frugterne eller fuglene
  randomFreeCell() {
    let cell;
    do {
      cell = {
        x: Math.floor(Math.random() * GRID_SIZE),
        y: Math.floor(Math.random() * GRID_SIZE),
      };
    } while (
      this.snake.occupies(cell.x, cell.y) ||
      (this.food && this.food.x === cell.x && this.food.y === cell.y) ||
      this.powerups.at(cell.x, cell.y) ||
      this.birds.at(cell.x, cell.y)
    );
    return cell;
  }

  placeApple() {
    this.food = this.randomFreeCell();
  }

  // Lægger en special frugt eller power-up på banen. Der kan ligge flere på samme tid.
  // kind er "fruit", "powerup" eller ikke angivet (så afgør chancerne)
  spawnBonus(kind) {
    const bonus = this.powerups.spawn(this.randomFreeCell(), this.settings.powerupsOn, kind);
    delete this.guaranteed[bonus.type]; // er den kommet, er garantien opfyldt
    if (bonus.type === "star") this.spawnStarBird();
  }

  // En garanteret power-up, hvis det er dens tur (eller for sent). Højst én pr. æble.
  // Returnerer true, hvis der kom en
  spawnGuaranteed() {
    const due = Object.keys(this.guaranteed).find(type => this.score.fruits >= this.guaranteed[type]);
    if (!due) return false;
    this.spawnBonus(due);
    return true;
  }

  // Kaldes når et æble er spist. Hvert æble kan give én special frugt eller power-up.
  // I starten af et spil er det styret, så man bliver vænnet til det: intet før 2. æble,
  // så altid en special frugt, og så altid en power-up efter 4., 5. eller 6. æble. Derefter er det tilfældigt
  bonusAfterApple() {
    const n = this.applesEaten;
    if (!this.intro.fruitDone) {
      if (n === INTRO_FRUIT_APPLE) {
        this.spawnBonus("fruit");
        this.intro.fruitDone = true;
      }
      return;
    }
    if (!this.intro.powerupDone) {
      if (n === this.intro.powerupApple) {
        this.spawnBonus("powerup");
        this.intro.powerupDone = true;
      }
      return;
    }
    if (this.spawnGuaranteed()) return;
    if (Math.random() < BONUS_CHANCE) this.spawnBonus();
  }

  // Må en fugl dukke op her? Aldrig i den linje slangen kører i (heller ikke efter et retningsskift, der venter),
  // og altid mindst BIRD_MIN_DISTANCE felter fra hovedet. Uden mure tæller afstanden også rundt om kanten,
  // for der er feltet foran hovedet i den anden side af banen
  isBirdSpawnAllowed(cell) {
    const head = this.snake.head;
    const directions = [this.snake.direction, ...this.snake.turnQueue];
    const isHorizontal = d => d === "LEFT" || d === "RIGHT";
    if (directions.some(d => (isHorizontal(d) ? cell.y === head.y : cell.x === head.x))) return false;

    const gap = (a, b) => {
      const d = Math.abs(a - b);
      return this.settings.walls ? d : Math.min(d, GRID_SIZE - d);
    };
    return Math.max(gap(cell.x, head.x), gap(cell.y, head.y)) >= BIRD_MIN_DISTANCE;
  }

  // En ekstra fugl, når stjernen dukker op, og igen når man tager den, så der altid er en fugl at spise.
  // Den kommer kun, hvis der er færre end MAX_BIRDS_WITH_STAR fugle, og aldrig på sværhed "Ingen"
  spawnStarBird() {
    if (this.birds.settings.maxBirds === 0) return;
    if (this.birds.list.length >= MAX_BIRDS_WITH_STAR) return;
    this.spawnBird();
  }

  // Finder en plads, hvor fuglen må stå. Er banen ved at være fuld, prøver den et begrænset antal gange og giver op
  spawnBird() {
    for (let tries = 0; tries < 60; tries++) {
      const cell = this.randomFreeCell();
      if (!this.isBirdSpawnAllowed(cell)) continue;
      this.birds.add(cell);
      this.sound.birdChirp();
      return;
    }
  }

  // Birdrush: en stjerne med jævne mellemrum
  rushTick(step) {
    this.rushStarIn -= step;
    if (this.rushStarIn > 0) return;
    this.rushStarIn = randomBetween(RUSH_STAR_MIN_INTERVAL, RUSH_STAR_MAX_INTERVAL);
    this.spawnBonus("star");
  }

  // ---- Point ----
  // Tid til at holde en combo: hver forstærker giver 1 sekund mere
  get comboWindow() {
    return COMBO_WINDOW + COMBO_BUFF_BONUS * this.powerups.buffLevel;
  }

  // I Birdrush stiger pointene med antal fugle i stedet for frugter
  applePoints() {
    if (this.isRush) return BASE_POINTS + this.score.birds * POINTS_INCREMENT;
    return this.score.applePoints(this.powerups.slowLevel);
  }

  // Special frugt giver 1,1 til 2 gange æblets point, jo hurtigere den spises
  bonusPoints(bonus) {
    return Math.round(this.applePoints() * this.powerups.pointFactor(bonus));
  }

  // ---- Spil-loop ----
  tick() {
    if (this.isPaused) return;

    this.snake.applyTurn();

    // alle timere tæller i rigtig tid. Det langsomme ur ændrer kun farten, og fuglenes tid er fast
    const step = this.effectiveTick();
    this.score.tick(step);
    this.powerups.tick(step);
    if (this.birds.tick(step)) this.spawnBird();
    if (this.isRush) this.rushTick(step);
    this.ui.hud.update(this);

    const newHead = this.snake.nextHead(this.settings.walls);
    if (!newHead) return this.crash();

    // en fugl er dødelig, medmindre stjernen er aktiv
    const hitBird = this.birds.at(newHead.x, newHead.y);
    if (hitBird && !this.powerups.canEatBirds) return this.crash(hitBird);

    // med skjold kan man køre hen over sin egen krop: ét skjold pr. felt i en lige linje
    if (!this.powerups.consumeGhostTick() && this.snake.occupies(newHead.x, newHead.y)) {
      if (!this.passOverBody(newHead)) return this.endGame();
    }

    this.snake.advance(newHead);

    const hitBonus = this.powerups.at(newHead.x, newHead.y);
    if (this.food && newHead.x === this.food.x && newHead.y === this.food.y) {
      this.eatFruit(this.applePoints(), APPLE_COLOR, newHead);
      this.applesEaten += 1;
      this.placeApple();
      this.bonusAfterApple();
    } else if (hitBonus) {
      this.collectBonus(hitBonus, newHead);
    } else if (hitBird) {
      this.eatBird(hitBird, newHead);
      this.snake.dropTail(); // fugle giver kun point: slangen bliver ikke længere
    } else {
      this.snake.dropTail();
    }
  }

  // Dødelig kollision med væg eller fugl: ét skjold beskytter. Hovedet bliver stående, og skjoldet forbruges
  crash(hitBird) {
    if (!this.powerups.useShield()) return this.endGame();
    this.effects.flashShield();
    if (hitBird) this.birds.remove(hitBird);
    this.effects.burstAtCell(this.snake.head, BONUS_FRUITS.shield.color, 20);
  }

  // Kør hen over sin egen krop med skjold. Returnerer om det lykkedes
  passOverBody(cell) {
    const run = this.snake.runLength(cell, this.settings.walls);
    if (!this.powerups.passOver(run)) return false;
    this.effects.flashShield();
    this.effects.burstAtCell(cell, BONUS_FRUITS.shield.color, 20);
    return true;
  }

  // ---- At spise ting ----
  // Fælles for alle frugter: combo, point, fart og effekter
  eatFruit(points, color, at) {
    const before = this.score.multiplier;
    const mult = this.score.registerCombo(this.comboWindow);
    const gained = this.score.add(points * mult, this.powerups.pointMultiplier);
    this.effects.floatTextAtCell(at, `+${gained}`);

    this.score.fruits += 1;
    this.score.trackLength(this.snake.length);
    if (this.score.fruits % SPEED_STEP_EVERY === 0) this.startTimer(); // nyt fart-trin

    this.effects.burstAtCell(at, color, 14);
    this.sound.eat();
    this.sound.comboFeedback(before, mult, this.score.combo);
    this.ui.hud.update(this);
  }

  // Special frugt eller power-up. Power-ups giver en effekt men ingen point, og de tæller ikke med i combo'en eller farten
  collectBonus(bonus, at) {
    this.powerups.remove(bonus);

    if (POWERUP_TYPES.includes(bonus.type)) {
      this.activatePowerUp(bonus.type, at);
      return;
    }

    this.score.specials += 1;
    this.eatFruit(this.bonusPoints(bonus), BONUS_FRUITS[bonus.type].color, at);
  }

  activatePowerUp(type, at) {
    this.score.powerups += 1;
    this.score.countPowerup(type);
    if (type === "shrink") this.snake.shrink(Math.max(SHRINK_MIN, Math.round(this.snake.length * SHRINK_SHARE)));
    else if (type === "star" && this.isRush) this.powerups.starTimeLeft += RUSH_STAR_DURATION;
    else this.powerups.activate(type);
    if (type === "star") this.spawnStarBird();
    if (type === "slow") this.startTimer(); // tag den nye fart i brug med det samme

    this.effects.burstAtCell(at, BONUS_FRUITS[type].color, 14);
    this.sound.eat();
  }

  // Fuglen spises (kun med stjernen aktiv). Den giver kun point: slangen bliver hverken længere eller hurtigere.
  // Fugle giver altid 2 gange æblets point og tæller med i combo'en ligesom frugter
  eatBird(bird, at) {
    this.birds.eat(bird);
    this.score.birds += 1;
    if (this.isRush && this.score.birds % SPEED_STEP_EVERY === 0) this.startTimer(); // nyt fart-trin

    const before = this.score.multiplier;
    const mult = this.score.registerCombo(this.comboWindow);
    const points = Math.round(this.applePoints() * BIRD_FACTOR * mult);
    const gained = this.score.add(points, this.powerups.pointMultiplier);

    this.effects.floatTextAtCell(at, `+${gained}`);
    this.effects.burstAtCell(at, BIRD_COLORS[bird.color].body, 14);
    this.sound.eat();
    this.sound.comboFeedback(before, mult, this.score.combo);
    this.ui.hud.update(this);
  }

  // ---- Tegning ----
  // Kaldes af render-loopet med tiden siden sidste billede i ms
  frame(dt) {
    this.effects.update(dt);
    this.ui.fireworks.update(dt);
    if (!this.started) return;
    this.ui.renderer.draw(this);
    this.ui.bonusPanel.update(this);
    this.ui.statusRow.update(this.powerups);
    this.ui.comboMeter.update(this.score);
  }
}
