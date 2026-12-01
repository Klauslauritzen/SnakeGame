// ---- HUD: numbers and panels above the board ----

// Points, combo and what the next apple gives
class Hud {
  constructor() {
    this.scoreEl = document.getElementById("score");
    this.nextPointsEl = document.getElementById("next-points");
    this.nextLabelEl = document.getElementById("next-label");
    this.stageEl = document.getElementById("stage");
    this.eatenEl = document.getElementById("eaten");
    this.eatenLabelEl = document.getElementById("eaten-label");
    this.lengthEl = document.getElementById("snake-length");
  }

  update(game) {
    this.scoreEl.textContent = game.score.points;
    const stage = game.speedStage(); // the speed: MIN_SPEED_STAGE to Game.TOP_STAGE, you start at 0
    this.stageEl.textContent = stage;
    this.stageEl.style.color = Hud.stageColor(stage);
    this.nextPointsEl.textContent = game.applePoints() * game.score.nextMultiplier;
    this.nextLabelEl.textContent = game.isRush ? "Next Bird" : "Next Fruit";
    // how many you have eaten (birds in Birdrush, where there are no fruits) and how long the snake is
    this.eatenLabelEl.textContent = game.isRush ? "Birds" : "Fruits";
    this.eatenEl.textContent = game.isRush ? game.score.birds : game.score.fruits;
    this.lengthEl.textContent = game.snake.length;
  }

  // The color of the stage number: purple when Slows have taken you below the start,
  // then green at the start, yellow halfway and orange-red at top speed
  static stageColor(stage) {
    if (stage < 0) return BONUS_FRUITS.slow.color;
    const stops = [[78, 204, 163], [255, 214, 10], [255, 107, 53]]; // green, yellow, orange-red
    const t = Math.min(1, stage / Game.TOP_STAGE) * (stops.length - 1);
    const i = Math.min(stops.length - 2, Math.floor(t));
    const c = stops[i].map((f, k) => Math.round(f + (stops[i + 1][k] - f) * (t - i)));
    return `rgb(${c.join(", ")})`;
  }
}

// The combo counter above the board: how long your combo is and what it multiplies the points by. It blinks when COMBO_BLINK_MS or less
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
    this.label.textContent = `Combo: ${score.combo} (x${score.multiplier})`; // length and what it multiplies by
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
      item.fill.style.width = `${Math.min(100, (bonus.timeLeft / bonus.lifetime) * 100)}%`;
    });
  }
}

// ---- Phones: the active power-ups and the bonus fruits sit beside the arrow buttons ----
// On a phone the space left and right of the arrows is empty, while every pixel above the board is
// taken from the board. So there the two rows move from the score box into the arrow area (style.css places
// them in the side columns), and the board can fill the screen from side to side. Back again on other screens
class PhoneLayout {
  constructor() {
    this.query = window.matchMedia("(max-width: 560px) and (hover: none) and (pointer: coarse)");
    this.panel = document.querySelector(".score-panel");
    this.controls = document.querySelector(".touch-controls");
    this.rows = [document.getElementById("status-row"), document.getElementById("bonus-panel")];
    this.apply = this.apply.bind(this);
    this.query.addEventListener("change", this.apply);
    this.apply();
  }

  apply() {
    if (!this.panel || !this.controls) return;
    const target = this.query.matches ? this.controls : this.panel;
    this.rows.forEach(row => target.appendChild(row));
  }
}
