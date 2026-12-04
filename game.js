// ---- Game: the game rules and the game loop. Ties together the snake, score, power-ups, birds and effects ----
// ui holds everything that is displayed: { menu, hud, statusRow, bonusPanel, scoreboardView, renderer, ... }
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
    this.started = false; // has a game been played yet, so the board can be drawn
    this.isRunning = false;
    this.isPaused = false;
    this.waitingForStart = false;
    this.countdown = 0;          // seconds left before the game goes on after a pause (0 = no countdown)
    this.countdownTimer = null;
  }

  // ---- Start and end ----
  start(settings) {
    this.stop(); // stops an old game and the fireworks from the previous game
    this.settings = settings;
    this.sound.init();
    this.reset();
    this.started = true;
    this.ui.menu.showGame();
  }

  // Birdrush: only birds and stars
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
    this.setPaused(false);
    this.isRunning = true;
    this.waitingForStart = true;
    this.food = null;
    this.applesEaten = 0;
    this.score.trackLength(this.snake.length); // the starting length
    this.intro = {
      fruitDone: false,
      // with power-ups off there is no guaranteed power-up
      powerupDone: !this.settings.powerupsOn,
      powerupApple: Game.pickIntroPowerupApple(),
    };
    // Slow and Buff always spawn at least once before you have eaten GUARANTEE_BY_FRUIT fruits.
    // Each gets a random fruit count where it spawns at the latest, if it has not spawned on its own
    this.guaranteed = {};
    if (this.settings.powerupsOn) {
      GUARANTEED_POWERUPS.forEach(type => {
        this.guaranteed[type] = Math.floor(randomBetween(GUARANTEE_FROM_FRUIT, GUARANTEE_BY_FRUIT - GUARANTEED_POWERUPS.length + 1));
      });
    }
    if (this.isRush) {
      // no apples: the birds are there from the start, and stars spawn at regular intervals
      this.rushStarIn = randomBetween(RUSH_STAR_MIN_INTERVAL, RUSH_STAR_MAX_INTERVAL);
      for (let i = 0; i < RUSH_START_BIRDS; i++) this.spawnBird();
      // and a Star is on the board from the start, so you can get going (without the extra bird a Star normally brings)
      this.powerups.spawn(this.randomFreeCell(), true, "star");
    } else {
      this.placeApple();
    }
    this.ui.hud.update(this);
  }

  // Picks after which apple the guaranteed power-up spawns: 4th (40 %), 5th (40 %) or 6th (20 %)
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

  // Leave the game from the pause menu: the game ends without being saved
  quit() {
    this.stop();
    this.cancelCountdown();
    this.isRunning = false;
    this.setPaused(false);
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
    this.ui.menu.showPlacement(this.scoreboard.lastPlacement, this.scoreboard.lastPersonal);
    // achievements count every real game (not one where you never got going)
    const played = stats.score > 0 || stats.fruits > 0 || stats.time > 0;
    const unlocked = played ? this.ui.achievementsView.achievements.record(stats) : [];
    this.ui.achievementsView.showNew(unlocked);
    this.ui.scoreboardView.render(this.scoreboard);

    this.celebrate(this.scoreboard.lastPlacement, AchievementsView.rocketLabels(unlocked));
  }

  // Fireworks when you make the top 5. "All time" gives the big show (longer and wilder for 1st place),
  // the month 10 rockets, the week 2 and the day 1. In the top 5 for Points or Combo, a rocket writes e.g. "DAILY BEST" or "WEEKLY TOP 3".
  // New achievements from Gold and up (labels) get a rocket with name and medal, after the top 5 rockets
  // The top 5 rocket names the period: "DAILY BEST", "WEEKLY TOP 3" ... in gold for the public lists.
  // A top 5 among your own games gets the same kind of rocket in silver ("PERSONAL BEST" all time), after the gold one
  celebrate(placement, labels = []) {
    const gold = placement && placement.topRank ? Scoreboard.recordText(placement.periodIndex, placement.topRank) : null;
    const own = this.scoreboard.lastPersonal;
    const silver = own ? Scoreboard.recordText(own.periodIndex, own.rank, true) : null;
    if (silver && silver !== gold) labels = [{ text: silver, silver: true }, ...labels];
    if (!placement || placement.rank > SCOREBOARD_SIZE) {
      this.ui.fireworks.celebrate(labels);
      return;
    }
    const key = Scoreboard.PERIODS[placement.periodIndex].key;
    const label = gold;
    const count = key === "all" ? null : FIREWORK_ROCKETS[key];
    this.ui.fireworks.start(placement.rank, { count, label, labels });
  }

  // ---- Time and speed ----
  // The speed stages: stage 0 is the starting speed and TOP_STAGE is top speed.
  // You go up one stage per SPEED_STEP_EVERY fruits. A Slow takes you SLOW_STEPS stages down from
  // the speed you have right now, and you can go below the starting speed, down to MIN_SPEED_STAGE
  static get TOP_STAGE() {
    return Math.round(TOP_SPEED_FRUITS / SPEED_STEP_EVERY);
  }

  fruitStage() {
    return Math.floor(this.score.fruits / SPEED_STEP_EVERY);
  }

  speedStage() {
    if (this.isRush) return Math.min(Game.TOP_STAGE, Math.floor(this.score.birds / SPEED_STEP_EVERY)); // in Birdrush the birds set the speed
    const stage = this.fruitStage() - this.powerups.slowOffset;
    return Math.min(Game.TOP_STAGE, Math.max(MIN_SPEED_STAGE, stage));
  }

  // A Slow: the speed goes SLOW_STEPS stages down from where it is now, and then up again as you eat
  applySlow() {
    const target = Math.max(MIN_SPEED_STAGE, this.speedStage() - SLOW_STEPS);
    this.powerups.slowOffset = this.fruitStage() - target;
  }

  // Tick time in ms for a speed stage: starts at START_TICK_DELAY and is multiplied by SPEED_FACTOR per stage, down to MIN_TICK_DELAY
  static tickForStage(stage) {
    return Math.max(MIN_TICK_DELAY, Math.round(START_TICK_DELAY * Math.pow(SPEED_FACTOR, stage)));
  }

  // The current tick time in ms. Below stage 0 (after Slows) it is slower than the starting speed
  effectiveTick() {
    return Game.tickForStage(this.speedStage());
  }

  startTimer() {
    clearInterval(this.timer);
    this.timer = setInterval(() => this.tick(), this.effectiveTick());
  }

  // ---- Input ----
  // The arrow keys turn the snake. The first arrow key starts the game
  steer(dir) {
    // during the countdown you can already choose the direction the snake goes when it starts again
    if (this.isPaused && this.countdown === 0) return;
    if (this.waitingForStart) {
      this.waitingForStart = false;
      this.startTimer();
    }
    this.snake.queueTurn(dir);
  }

  setPaused(paused) {
    this.cancelCountdown();
    this.isPaused = paused;
    this.ui.menu.showPauseMenu(paused);
  }

  // Pause opens the pause menu. Resume closes it and counts down 3, 2, 1 before the snake moves.
  // Pausing during the countdown opens the menu again
  togglePause() {
    if (!this.isRunning || this.waitingForStart) return;
    if (this.isPaused && this.countdown === 0) this.resume();
    else this.setPaused(true);
  }

  resume() {
    this.ui.menu.showPauseMenu(false);
    this.countdown = RESUME_COUNTDOWN;
    this.sound.countdown();
    this.countdownTimer = setInterval(() => {
      this.countdown--;
      if (this.countdown > 0) {
        this.sound.countdown();
        return;
      }
      this.cancelCountdown();
      this.isPaused = false;
    }, 1000);
  }

  cancelCountdown() {
    clearInterval(this.countdownTimer);
    this.countdownTimer = null;
    this.countdown = 0;
  }

  // Pauses by itself when you leave the game: another tab, another program, or something that pops up
  // on top of the window. Otherwise the snake would keep going and hit a wall while you are away
  autoPause() {
    if (this.isRunning && !this.waitingForStart && (!this.isPaused || this.countdown > 0)) this.setPaused(true);
  }

  // ---- The board ----
  // Finds a free cell that is not the snake, a fruit or a bird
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

  // Spawns a bonus fruit or power-up on the board. Several can be on the board at once.
  // kind is "fruit", "powerup" or a power-up type, or left out (then the chances decide)
  spawnBonus(kind) {
    const bonus = this.powerups.spawn(this.randomFreeCell(), this.settings.powerupsOn, kind);
    delete this.guaranteed[bonus.type]; // once it has spawned, the guarantee is fulfilled
    if (bonus.type === "star") this.spawnStarBird();
  }

  // A guaranteed power-up, if it is its turn (or overdue). At most one per apple.
  // Returns true if one spawned
  spawnGuaranteed() {
    const due = Object.keys(this.guaranteed).find(type => this.score.fruits >= this.guaranteed[type]);
    if (!due) return false;
    this.spawnBonus(due);
    return true;
  }

  // Called when an apple is eaten. Each apple can spawn one bonus fruit or power-up.
  // At the start of a game it is scripted, so new players get used to it: nothing before apple 2,
  // then always a bonus fruit, then always a power-up after apple 4, 5 or 6. After that it is random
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

  // Can a bird spawn here? Never in the line the snake is moving in (also after a queued turn),
  // and always at least BIRD_MIN_DISTANCE cells from the head. Without walls the distance also counts across the edge,
  // because the cell in front of the head can be on the other side of the board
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

  // An extra bird when the Star spawns, and again when you pick it up, so there is always a bird to eat.
  // It only spawns if there are fewer than MAX_BIRDS_WITH_STAR birds, and never on difficulty "None"
  spawnStarBird() {
    if (this.birds.settings.maxBirds === 0) return;
    if (this.birds.list.length >= MAX_BIRDS_WITH_STAR) return;
    this.spawnBird();
  }

  // Finds a spot where the bird is allowed. If the board is almost full, it tries a limited number of times and gives up
  spawnBird() {
    for (let tries = 0; tries < 60; tries++) {
      const cell = this.randomFreeCell();
      if (!this.isBirdSpawnAllowed(cell)) continue;
      this.birds.add(cell);
      this.sound.birdChirp();
      return;
    }
  }

  // Birdrush: a Star at regular intervals
  rushTick(step) {
    this.rushStarIn -= step;
    if (this.rushStarIn > 0) return;
    this.rushStarIn = randomBetween(RUSH_STAR_MIN_INTERVAL, RUSH_STAR_MAX_INTERVAL);
    this.spawnBonus("star");
  }

  // ---- Points ----
  // Time to keep a combo: each Buff adds 1 second
  get comboWindow() {
    return COMBO_WINDOW + COMBO_BUFF_BONUS * this.powerups.buffLevel;
  }

  // In Birdrush the points go up with the number of birds instead of fruits
  applePoints() {
    if (this.isRush) return BASE_POINTS + this.score.birds * POINTS_INCREMENT;
    return this.score.applePoints(this.powerups.slowLevel);
  }

  // A bonus fruit gives 1.1 to 2 times the apple's points, the faster you eat it the more
  bonusPoints(bonus) {
    return Math.round(this.applePoints() * this.powerups.pointFactor(bonus));
  }

  // ---- Game loop ----
  tick() {
    if (this.isPaused) return;

    this.snake.applyTurn();

    // all timers count in real time. Slow only changes the speed, and the birds' time is fixed
    const step = this.effectiveTick();
    this.score.tick(step);
    this.powerups.tick(step);
    if (this.birds.tick(step)) this.spawnBird();
    if (this.isRush) this.rushTick(step);
    this.ui.hud.update(this);

    const newHead = this.snake.nextHead(this.settings.walls);
    if (!newHead) return this.crash();

    // a bird is deadly, unless the Star is active
    const hitBird = this.birds.at(newHead.x, newHead.y);
    if (hitBird && !this.powerups.canEatBirds) return this.crash(hitBird);

    // with shields you can pass over your own body: one shield per cell in a straight line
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
      this.snake.dropTail(); // birds only give points: the snake does not grow
    } else {
      this.snake.dropTail();
    }
  }

  // Deadly collision with a wall or bird: one shield protects you. The head stays put and the shield is used up
  crash(hitBird) {
    if (!this.powerups.useShield()) return this.endGame();
    this.effects.flashShield();
    if (hitBird) this.birds.remove(hitBird);
    this.effects.burstAtCell(this.snake.head, BONUS_FRUITS.shield.color, 20);
  }

  // Pass over your own body with shields. Returns whether it worked
  passOverBody(cell) {
    const run = this.snake.runLength(cell, this.settings.walls);
    if (!this.powerups.passOver(run)) return false;
    this.effects.flashShield();
    this.effects.burstAtCell(cell, BONUS_FRUITS.shield.color, 20);
    return true;
  }

  // ---- Eating things ----
  // Shared by all fruits: combo, points, speed and effects
  eatFruit(points, color, at) {
    const before = this.score.multiplier;
    const mult = this.score.registerCombo(this.comboWindow);
    const gained = this.score.add(points * mult, this.powerups.pointMultiplier);
    this.effects.floatTextAtCell(at, `+${gained}`);

    this.score.fruits += 1;
    this.score.trackLength(this.snake.length);
    if (this.score.fruits % SPEED_STEP_EVERY === 0) this.startTimer(); // new speed stage

    this.effects.burstAtCell(at, color, 14);
    this.sound.eat();
    this.sound.comboFeedback(before, mult, this.score.combo);
    this.ui.hud.update(this);
  }

  // Bonus fruit or power-up. Power-ups give an effect but no points, and they do not count towards the combo or the speed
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
    if (type === "slow" && !this.isRush) this.applySlow();
    if (type === "star") this.spawnStarBird();
    if (type === "slow") this.startTimer(); // use the new speed right away

    this.effects.burstAtCell(at, BONUS_FRUITS[type].color, 14);
    this.sound.eat();
  }

  // The bird is eaten (only with the Star active). It only gives points: the snake gets neither longer nor faster.
  // Birds always give 2 times the apple's points and count towards the combo like fruits
  eatBird(bird, at) {
    this.birds.eat(bird);
    this.score.birds += 1;
    if (this.isRush && this.score.birds % SPEED_STEP_EVERY === 0) this.startTimer(); // new speed stage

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

  // ---- Drawing ----
  // Called by the render loop with the time since the last frame in ms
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
