// ---- Bonus fruits and power-ups: Star, Shield, Slow, Shrink, Double and Buff ----
// The state and rules for them live here. They can stack. What happens on the board is handled by Game
class PowerUps {
  constructor() {
    this.reset();
  }

  reset() {
    this.bonuses = [];       // bonus fruits and power-ups on the board. Several can be there at once
    this.starTimeLeft = 0;   // ms left of the Star. Picking up more adds to the time
    this.shieldCount = 0;    // number of shields you have
    this.slowLevel = 0;      // number of Slows you have picked up (each lowers the apple points for good)
    this.slowOffset = 0;     // speed stages the Slows have taken away (set by Game.applySlow)
    this.doubleTimeLeft = 0; // ms left of Double points. Picking up more adds to the time
    this.buffLevel = 0;      // number of Buffs you have picked up. They last the rest of the game
    this.ghostTicks = 0;     // cells left where the snake passes over its own body
  }

  // ---- On the board ----
  static randomFruitType() {
    const normal = ["pear", "mango", "watermelon"];
    return normal[Math.floor(Math.random() * normal.length)];
  }

  // Once you have BUFF_MAX_LEVEL Buffs, more Buffs do nothing, so they stop spawning
  get buffMaxed() {
    return this.buffLevel >= BUFF_MAX_LEVEL;
  }

  canSpawn(type) {
    return type !== "buff" || !this.buffMaxed;
  }

  randomPowerupType() {
    const types = POWERUP_TYPES.filter(type => this.canSpawn(type));
    return types[Math.floor(Math.random() * types.length)];
  }

  // Picks a type and spawns a bonus fruit or power-up on the cell.
  // kind "fruit" always gives a normal bonus fruit, and "powerup" always a power-up.
  // Without kind the chances decide, and with power-ups off it is always a normal fruit
  spawn(cell, powerupsOn, kind) {
    let type;
    if (kind === "fruit") {
      type = PowerUps.randomFruitType();
    } else if (POWERUP_TYPES.includes(kind)) {
      type = kind; // a specific power-up, e.g. the guaranteed one
    } else if (kind === "powerup") {
      type = this.randomPowerupType();
    } else {
      const roll = powerupsOn ? Math.random() : 1;
      let edge = STAR_CHANCE;
      if (roll < edge) {
        type = "star";
      } else if (roll < (edge += SHIELD_CHANCE)) {
        type = "shield";
      } else if (roll < (edge += SLOW_CHANCE)) {
        type = "slow";
      } else if (roll < (edge += SHRINK_CHANCE)) {
        type = "shrink";
      } else if (roll < (edge += DOUBLE_CHANCE)) {
        type = "double";
      } else if (roll < (edge += BUFF_CHANCE)) {
        type = "buff";
      } else {
        type = PowerUps.randomFruitType();
      }
    }
    // a Buff you can no longer use becomes a normal bonus fruit instead
    if (!this.canSpawn(type)) type = PowerUps.randomFruitType();
    // lifetime is how long it stays in total. Buffs make it longer, and the clock counts real time
    const lifetime = BONUS_LIFETIME * this.buffFactor;
    const bonus = { x: cell.x, y: cell.y, type, timeLeft: lifetime, lifetime };
    this.bonuses.push(bonus);
    return bonus;
  }

  at(x, y) {
    return this.bonuses.find(b => b.x === x && b.y === y);
  }

  remove(bonus) {
    this.bonuses = this.bonuses.filter(b => b !== bonus);
  }

  // A bonus fruit gives 1.1 to 2 times the apple's points, the faster you eat it the more
  pointFactor(bonus) {
    return BONUS_MIN_FACTOR + (BONUS_MAX_FACTOR - BONUS_MIN_FACTOR) * (bonus.timeLeft / bonus.lifetime);
  }

  // How many times longer bonuses, the Star and Double last: 1 without Buffs, 2 with one, and so on
  get buffFactor() {
    return 1 + this.buffLevel;
  }

  // ---- Effects ----
  // Double points gives 2 times all points while it lasts
  get pointMultiplier() {
    return this.doubleTimeLeft > 0 ? 2 : 1;
  }

  get canEatBirds() {
    return this.starTimeLeft > 0;
  }

  // Activates a power-up. Shrink is handled by the snake itself, so it is not here
  activate(type) {
    if (type === "star") this.starTimeLeft += STAR_DURATION * this.buffFactor;
    if (type === "shield") this.shieldCount = Math.min(MAX_SHIELDS, this.shieldCount + 1);
    if (type === "slow") this.slowLevel += 1;
    if (type === "double") this.doubleTimeLeft += DOUBLE_DURATION * this.buffFactor;
    if (type === "buff") {
      // what is already running gets the extra time too (e.g. from 2 to 3 times as long)
      const before = this.buffFactor;
      this.buffLevel = Math.min(BUFF_MAX_LEVEL, this.buffLevel + 1);
      const grow = this.buffFactor / before;
      this.starTimeLeft *= grow;
      this.doubleTimeLeft *= grow;
      this.bonuses.forEach(b => {
        b.timeLeft *= grow;
        b.lifetime *= grow;
      });
      // Buffs still on the board are useless now, so they disappear
      if (this.buffMaxed) this.bonuses = this.bonuses.filter(b => b.type !== "buff");
    }
  }

  // Called once per tick. step is the real time per tick in ms, so every timer counts real seconds.
  // (Buffs give the bonuses, the Star and Double more time when they start, see buffFactor)
  tick(step) {
    this.bonuses.forEach(b => { b.timeLeft -= step; });
    this.bonuses = this.bonuses.filter(b => b.timeLeft > 0);
    this.starTimeLeft = Math.max(0, this.starTimeLeft - step);
    this.doubleTimeLeft = Math.max(0, this.doubleTimeLeft - step);
  }

  // ---- Shield ----
  // Uses one shield. Returns whether you had one
  useShield() {
    if (this.shieldCount === 0) return false;
    this.shieldCount -= 1;
    return true;
  }

  // With shields you can pass over your own body: one shield per body cell in a straight line.
  // Returns whether you had enough shields
  passOver(run) {
    if (run > this.shieldCount) return false;
    this.shieldCount -= run;
    this.ghostTicks = run - 1; // the remaining cells after the first one
    return true;
  }

  // While passing over yourself, one cell is counted down and the collision is skipped
  consumeGhostTick() {
    if (this.ghostTicks <= 0) return false;
    this.ghostTicks -= 1;
    return true;
  }
}
