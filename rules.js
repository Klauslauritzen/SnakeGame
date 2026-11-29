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

  constructor() {
    const details = RulesView.details();
    document.querySelectorAll("#rules-modal .rule-card").forEach(card => {
      const icon = card.querySelector("[data-sprite]");
      const text = icon && details[icon.dataset.sprite];
      if (!text) return;
      const more = document.createElement("span");
      more.className = "rule-more";
      more.textContent = text;
      card.querySelector(".rule-text").appendChild(more);
      card.classList.add("rule-clickable");
      card.tabIndex = 0;
      card.setAttribute("role", "button");
      card.setAttribute("aria-expanded", "false");
      const toggle = () => {
        const open = card.classList.toggle("open");
        card.setAttribute("aria-expanded", String(open));
      };
      card.addEventListener("click", toggle);
      card.addEventListener("keydown", e => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          e.stopPropagation(); // Space must not also do something else
          toggle();
        }
      });
    });
  }
}
