// ---- Achievements: goals you have to reach in a single game. Saved only in the browser (localStorage) ----
// Each goal has five tiers: Bronze, Silver and Gold are visible, Platinum and Diamond are hidden until you reach them.
// You unlock each tier once: the message and the fireworks only show in the game where you first reach it
class Achievements {
  constructor() {
    const data = this.load();
    this.best = data.best;       // best value in one game for each goal, e.g. { score: 12000 }
    this.reached = data.reached; // highest tier reached for each goal (-1 = none yet), e.g. { score: 1 }
    // the tiers are recalculated from your best games, so they stay right if the goal numbers change
    Achievements.DEFS.forEach(def => {
      this.reached[def.key] = Achievements.levelFor(def, this.bestOf(def.key));
    });
  }

  load() {
    const empty = { best: {}, reached: {} };
    try {
      const data = JSON.parse(localStorage.getItem(ACHIEVEMENTS_KEY));
      if (!data || typeof data !== "object") return empty;
      return { best: data.best || {}, reached: data.reached || {} };
    } catch (e) {
      return empty;
    }
  }

  save() {
    try {
      localStorage.setItem(ACHIEVEMENTS_KEY, JSON.stringify({ best: this.best, reached: this.reached }));
    } catch (e) {
      // localStorage unavailable: the achievements then only last until the page is closed
    }
  }

  bestOf(key) {
    return this.best[key] || 0;
  }

  // The highest tier a value gives for a goal (0 = Bronze ... 4 = Diamond), or -1
  static levelFor(def, value) {
    let level = -1;
    def.tiers.forEach((goal, i) => {
      if (value >= goal) level = i;
    });
    return level;
  }

  levelOf(def) {
    return this.reached[def.key] ?? -1;
  }

  // A finished game. Returns the goals where you just reached a new tier: [{ def, tier }] (highest new tier per goal)
  record(stats) {
    const classic = stats.mode !== "birdrush";
    const values = {
      fruits: stats.fruits,
      score: stats.score,
      combo: stats.combo,
      birds: classic ? stats.birds : 0, // only birds from Classic count
      length: stats.max_length || 0,
      time: stats.time,
      powerups: stats.powerups,
      games: this.bestOf("games") + 1, // games played in total
    };

    const unlocked = [];
    Achievements.DEFS.forEach(def => {
      const value = Number(values[def.key]) || 0;
      this.best[def.key] = Math.max(this.bestOf(def.key), value);
      const before = this.levelOf(def);
      const now = Achievements.levelFor(def, value);
      if (now > before) {
        this.reached[def.key] = now;
        unlocked.push({ def, tier: now });
      }
    });
    this.save();
    return unlocked;
  }

  // What a tier takes, e.g. "25,000 Points in One Game"
  static goalText(def, tier) {
    const n = Achievements.format(def, def.tiers[tier]);
    if (def.key === "games") return `${n} Games Played`;
    if (def.key === "time") return `${n} in One Game`;
    return `${n} ${def.what} in One Game`;
  }

  // The value shown nicely: time as minutes and seconds, otherwise with a comma for every thousand
  static format(def, value) {
    if (def.key === "time") {
      const m = Math.floor(value / 60);
      const s = value % 60;
      return s > 0 ? `${m}:${String(s).padStart(2, "0")} Min` : `${m} Min`;
    }
    return value.toLocaleString("en-US");
  }
}

// The tiers. hidden means you cannot see the tier until you reach it.
// From Gold and up a rocket writes the goal's name in the sky with the medal above it
Achievements.TIERS = [
  { name: "Bronze", color: "#cd7f32", icon: "🥉" },
  { name: "Silver", color: "#c0c0c0", icon: "🥈" },
  { name: "Gold", color: "#ffd700", icon: "🥇" },
  { name: "Platinum", color: "#a0e7e5", icon: "💠", hidden: true },
  { name: "Diamond", color: "#b9f2ff", icon: "💎", hidden: true },
];
Achievements.ROCKET_FROM_TIER = 2; // Gold

// The goals. tiers are the values for Bronze, Silver, Gold, Platinum and Diamond, in one game (except Veteran)
Achievements.DEFS = [
  { key: "score", title: "Score Hunter", what: "Points", tiers: [10000, 20000, 50000, 200000, 500000] },
  { key: "fruits", title: "Fruit Collector", what: "Fruits", tiers: [25, 50, 100, 500, 1000] },
  { key: "combo", title: "Combo Master", what: "Combo", tiers: [20, 50, 100, 200, 500] },
  { key: "birds", title: "Bird Hunter", what: "Birds (Classic Only)", tiers: [5, 10, 20, 50, 100] },
  { key: "length", title: "Giant Snake", what: "Length", tiers: [35, 75, 100, 200, 300] }, // the board has 400 cells, so the snake can never be longer
  { key: "time", title: "Endurance", what: "Play Time", tiers: [90, 180, 300, 900, 1800] }, // seconds: 1:30, 3, 5, 15 and 30 min
  { key: "powerups", title: "Power Collector", what: "Power-ups", tiers: [5, 10, 20, 40, 100] },
  // the only one that counts across games: how many games you have played
  { key: "games", title: "Veteran", what: "Games Played", tiers: [20, 50, 100, 1000, 5000] },
];

// The window with all goals and the message on the game over screen
class AchievementsView {
  // The trophy, drawn so it can have any color: it is painted in the box's medal color (style.css),
  // with a light shine on the cup and a darker base
  static TROPHY_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M7 4H4.5a2.5 2.5 0 0 0 0 5H7" fill="none" stroke="currentColor" stroke-width="1.8"/>
    <path d="M17 4h2.5a2.5 2.5 0 0 1 0 5H17" fill="none" stroke="currentColor" stroke-width="1.8"/>
    <path d="M6.5 2.5h11V8a5.5 5.5 0 0 1-11 0z" fill="currentColor"/>
    <path d="M8.5 4v3.6a3.5 3.5 0 0 0 1.4 2.8" fill="none" stroke="#fff" stroke-opacity="0.55" stroke-width="1.3" stroke-linecap="round"/>
    <rect x="10.8" y="13" width="2.4" height="3.5" fill="currentColor"/>
    <rect x="8" y="16.3" width="8" height="2.2" rx="0.8" fill="currentColor"/>
    <rect x="6.5" y="18.3" width="11" height="3.2" rx="1" fill="currentColor"/>
    <rect x="6.5" y="18.3" width="11" height="3.2" rx="1" fill="#000" fill-opacity="0.25"/>
  </svg>`;

  constructor(achievements) {
    this.achievements = achievements;
    this.listEl = document.getElementById("achievements-list");
    this.newEl = document.getElementById("new-achievements");
  }

  // All goals as boxes: a trophy in the color of your best medal, the title, a dot per medal
  // (Bronze, Silver and Gold, and Platinum and Diamond once you reach them), a bar towards the next medal,
  // your best game and what the next medal takes
  render() {
    const a = this.achievements;
    this.listEl.replaceChildren();
    Achievements.DEFS.forEach(def => {
      const level = a.levelOf(def);
      const value = a.bestOf(def.key);
      const box = document.createElement("div");
      box.className = level >= 0 ? "ach-box reached" : "ach-box";
      if (level >= 0) box.style.setProperty("--tier", Achievements.TIERS[level].color);

      const trophy = document.createElement("span");
      trophy.className = "ach-trophy";
      trophy.innerHTML = AchievementsView.TROPHY_SVG; // a fixed drawing from this file, never text from a player
      trophy.title = level >= 0 ? Achievements.TIERS[level].name : "Not Reached Yet";

      const title = document.createElement("b");
      title.className = "ach-title";
      title.textContent = def.title;

      // the text below the bar: your best game and the next medal. Clicking a dot shows what that medal takes
      const have = def.key === "games"
        ? `${value} Games Played`
        : `Best: ${Achievements.format(def, value)} ${def.key === "time" ? "" : def.what}`.trim();
      const nextTier = Achievements.TIERS[level + 1];
      const next = nextTier && !nextTier.hidden ? def.tiers[level + 1] : null;
      const nextText = next == null
        ? (level >= 0 ? `${Achievements.TIERS[level].icon} ${Achievements.TIERS[level].name} reached` : "")
        : `${nextTier.name} at ${Achievements.format(def, next)}${def.key === "games" ? " Games" : ""}`;
      const best = document.createElement("span");
      best.className = "ach-best";
      best.textContent = have;
      const goal = document.createElement("span");
      goal.className = "ach-next";
      goal.textContent = nextText;

      // one dot per medal. Hidden medals (Platinum and Diamond) only get a dot once you have them
      const dots = document.createElement("div");
      dots.className = "ach-dots";
      Achievements.TIERS.forEach((tier, i) => {
        const got = i <= level;
        if (tier.hidden && !got) return;
        const dot = document.createElement("span");
        dot.className = got ? "ach-dot got" : "ach-dot";
        dot.style.setProperty("--dot", tier.color);
        const what = `${tier.icon} ${tier.name}: ${Achievements.goalText(def, i)}`;
        dot.title = what;
        dot.addEventListener("click", () => {
          goal.textContent = what;
          clearTimeout(dot.resetTimer);
          dot.resetTimer = setTimeout(() => { goal.textContent = nextText; }, 2500);
        });
        dots.appendChild(dot);
      });

      // the bar: your best game towards the next medal
      const progress = document.createElement("div");
      progress.className = "ach-progress";
      const fill = document.createElement("div");
      fill.className = "ach-fill";
      fill.style.width = next == null ? "100%" : `${Math.min(100, (value / next) * 100)}%`;
      progress.appendChild(fill);

      box.append(trophy, title, dots, progress, best, goal);
      this.listEl.appendChild(box);
    });
  }

  // On game over: the tiers you just reached for the first time, or nothing
  showNew(unlocked) {
    this.newEl.classList.toggle("hidden", unlocked.length === 0);
    this.newEl.textContent = unlocked.length === 0 ? "" : "New Achievement: " + unlocked
      .map(({ def, tier }) => `${Achievements.TIERS[tier].icon} ${def.title} ${Achievements.TIERS[tier].name}`)
      .join(" · ");
  }

  // The rockets for new tiers from Gold and up: the goal's name with the medal
  static rocketLabels(unlocked) {
    return unlocked
      .filter(({ tier }) => tier >= Achievements.ROCKET_FROM_TIER)
      .map(({ def, tier }) => ({ text: def.title, medal: Achievements.TIERS[tier].icon }));
  }
}
