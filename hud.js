// ---- HUD: numbers and panels above the board ----

// Points, combo and what the next apple gives
class Hud {
  constructor() {
    this.scoreEl = document.getElementById("score");
    this.comboEl = document.getElementById("combo");
    this.nextPointsEl = document.getElementById("next-points");
    this.nextLabelEl = document.getElementById("next-label");
  }

  update(game) {
    this.scoreEl.textContent = game.score.points;
    this.comboEl.textContent = game.score.multiplier;
    this.nextPointsEl.textContent = game.applePoints() * game.score.nextMultiplier;
    this.nextLabelEl.textContent = game.isRush ? "Next Bird" : "Next Fruit";
  }
}

// The combo counter above the board: how high your combo is. It blinks when COMBO_BLINK_MS or less
// is left to reach the next fruit, and it is hidden when there is no combo
class ComboMeter {
  constructor() {
    this.el = document.getElementById("combo-meter");
    this.label = document.getElementById("combo-label");
  }

  update(score) {
    const active = score.comboTimeLeft > 0;
    this.el.classList.toggle("invisible", !active);
    if (!active) {
      this.el.classList.remove("blinking");
      return;
    }
    this.label.textContent = `Combo: ${score.combo}`;
    this.el.classList.toggle("blinking", score.comboTimeLeft <= COMBO_BLINK_MS);
  }
}

// The row above the board: the power-ups you have right now, and how many or how long
class StatusRow {
  constructor() {
    this.el = document.getElementById("status-row");
    this.lastKey = "";
  }

  update(powerups) {
    const items = [];
    if (powerups.shieldCount > 0) {
      items.push({ text: `Shield ${powerups.shieldCount}`, color: BONUS_FRUITS.shield.color });
    }
    if (powerups.slowLevel > 0) {
      items.push({ text: `Slow ${powerups.slowLevel}`, color: BONUS_FRUITS.slow.color });
    }
    if (powerups.starTimeLeft > 0) {
      items.push({ text: `Star ${Math.ceil(powerups.starTimeLeft / 1000)}s`, color: BONUS_FRUITS.star.color });
    }
    if (powerups.doubleTimeLeft > 0) {
      items.push({ text: `Double ${Math.ceil(powerups.doubleTimeLeft / 1000)}s`, color: BONUS_FRUITS.double.color });
    }
    if (powerups.buffLevel > 0) {
      items.push({ text: `Buff ${powerups.buffLevel}`, color: BONUS_FRUITS.buff.color });
    }

    // only rebuild when something changed
    const key = items.map(i => i.text).join("|");
    if (key === this.lastKey) return;
    this.lastKey = key;

    this.el.replaceChildren();
    items.forEach(item => {
      const chip = document.createElement("span");
      chip.className = "status-chip";
      chip.textContent = item.text;
      chip.style.color = item.color;
      this.el.appendChild(chip);
    });
  }
}

// The panel above the board has a small box for each bonus fruit and power-up on the board
class BonusPanel {
  constructor() {
    this.el = document.getElementById("bonus-panel");
    this.items = new Map(); // bonus -> its box in the panel
  }

  // A box with a picture of the bonus, its points or name, and a timer bar
  createItem(bonus) {
    const el = document.createElement("div");
    el.className = "bonus-item";

    const icon = document.createElement("canvas");
    icon.className = "bonus-icon";
    icon.width = 32;
    icon.height = 32;
    const iconCtx = icon.getContext("2d");
    iconCtx.scale(1.4, 1.4);
    Sprites.fruit(iconCtx, bonus.type, 10, 10);

    const label = document.createElement("span");
    const bar = document.createElement("div");
    bar.className = "bonus-bar";
    const fill = document.createElement("div");
    fill.className = "bonus-bar-fill";
    bar.appendChild(fill);

    const info = document.createElement("div");
    info.className = "bonus-info";
    info.appendChild(label);
    info.appendChild(bar);

    el.appendChild(icon);
    el.appendChild(info);
    return { el, label, fill };
  }

  update(game) {
    const bonuses = game.powerups.bonuses;

    // remove boxes for the ones that are gone
    this.items.forEach((item, bonus) => {
      if (!bonuses.includes(bonus)) {
        item.el.remove();
        this.items.delete(bonus);
      }
    });

    bonuses.forEach(bonus => {
      let item = this.items.get(bonus);
      if (!item) {
        item = this.createItem(bonus);
        this.items.set(bonus, item);
        this.el.appendChild(item.el);
      }
      item.label.textContent = POWERUP_TYPES.includes(bonus.type)
        ? POWERUP_LABELS[bonus.type]
        : `+${game.bonusPoints(bonus) * game.score.nextMultiplier}`;
      item.fill.style.width = `${Math.min(100, (bonus.timeLeft / BONUS_LIFETIME) * 100)}%`;
    });
  }
}
