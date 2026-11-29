// ---- How To Play: click a card to read more about it ----
// The short text is always shown. Clicking a card opens the longer explanation below it.
// The numbers come from config.js, so the text is always right, also if the game is changed
class RulesView {
  static details() {
    const s = ms => `${ms / 1000} seconds`;
    return {
      star: `For ${s(STAR_DURATION)} you can eat birds, and each one gives ${BIRD_FACTOR} times the apple's points. In Birdrush a Star lasts ${s(RUSH_STAR_DURATION)}.`,
      shield: `Saves you once when you hit a wall or a bird. You can also pass through your own body: it costs 1 shield per cell. You can hold up to ${MAX_SHIELDS}.`,
      slow: `Takes your speed ${SLOW_STEPS} stages down from where you are (one stage is ${SPEED_STEP_EVERY} fruits), down to stage ${MIN_SPEED_STAGE}. You speed up again as you eat. Apples give a bit fewer points for the rest of the game.`,
      buff: `Lasts the rest of the game. Each Buff makes bonus fruits, the Star and Double last longer, and gives ${s(COMBO_BUFF_BONUS).replace("1 seconds", "1 second")} more to keep a combo. You can have ${BUFF_MAX_LEVEL}, then they stop showing up.`,
      shrink: `Cuts ${Math.round(SHRINK_SHARE * 100)} % off the snake, at least ${SHRINK_MIN} segments, but it never gets shorter than 2.`,
      double: `All points count double for ${s(DOUBLE_DURATION)}.`,
      pear: `Gives ${BONUS_MIN_FACTOR} to ${BONUS_MAX_FACTOR} times the apple's points: the faster you eat it, the more you get. It disappears after ${s(BONUS_LIFETIME)}.`,
      bird: `Hitting a bird ends the game, unless you have a Star (then you eat it) or a Shield. With a Star a bird gives ${BIRD_FACTOR} times the apple's points.`,
      combo: `Eat the next fruit within ${s(COMBO_WINDOW)} to keep your combo going. Every 3 fruits in a row raise the multiplier, up to x${MAX_MULTIPLIER}. The counter blinks when time is almost up.`,
    };
  }

  // The longer text is shown in a box under the cards, not inside the card, so nothing moves.
  // The box holds all the texts on top of each other and only shows the chosen one,
  // so it is always as tall as the longest text and never changes size
  constructor() {
    const details = RulesView.details();
    const grid = document.querySelector("#rules-modal .rules-grid");
    if (!grid) return;
    this.info = document.createElement("div");
    this.info.className = "rule-info";
    this.info.setAttribute("aria-live", "polite");
    this.placeholder = this.addInfo("Click a card above to read more about it.", null, null);
    this.placeholder.classList.add("shown", "rule-info-hint");
    grid.after(this.info);

    this.cards = [];
    grid.querySelectorAll(".rule-card").forEach(card => {
      const icon = card.querySelector("[data-sprite]");
      const text = icon && details[icon.dataset.sprite];
      if (!text) return;
      const title = card.querySelector(".rule-text b").textContent;
      const accent = card.style.getPropertyValue("--accent");
      const entry = this.addInfo(text, title, accent);
      card.classList.add("rule-clickable");
      card.tabIndex = 0;
      card.setAttribute("role", "button");
      card.setAttribute("aria-pressed", "false");
      const pick = () => this.select(card, entry);
      card.addEventListener("click", pick);
      card.addEventListener("keydown", e => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          e.stopPropagation(); // Space must not also do something else
          pick();
        }
      });
      this.cards.push(card);
    });
  }

  // One text in the box: the name in its color and the explanation
  addInfo(text, title, accent) {
    const entry = document.createElement("p");
    entry.className = "rule-info-text";
    if (title) {
      const name = document.createElement("b");
      name.textContent = title + ": ";
      name.style.color = accent;
      entry.appendChild(name);
    }
    entry.appendChild(document.createTextNode(text));
    this.info.appendChild(entry);
    return entry;
  }

  // Shows the card's text. Clicking the same card again goes back to the hint
  select(card, entry) {
    const again = card.classList.contains("open");
    this.cards.forEach(c => {
      c.classList.remove("open");
      c.setAttribute("aria-pressed", "false");
    });
    this.info.querySelectorAll(".rule-info-text").forEach(p => p.classList.remove("shown"));
    if (again) {
      this.placeholder.classList.add("shown");
      return;
    }
    card.classList.add("open");
    card.setAttribute("aria-pressed", "true");
    entry.classList.add("shown");
    // on a phone the box can be below the screen: then it slides into view (nothing happens if it is visible)
    this.info.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }
}
