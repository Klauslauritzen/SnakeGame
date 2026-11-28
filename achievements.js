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
  { key: "length", title: "Giant Snake", what: "Length", tiers: [50, 100, 250, 1000, 2500] },
  { key: "time", title: "Endurance", what: "Play Time", tiers: [90, 180, 300, 900, 1800] }, // seconds: 1:30, 3, 5, 15 and 30 min
  { key: "powerups", title: "Power Collector", what: "Power-ups", tiers: [5, 10, 20, 40, 100] },
  // the only one that counts across games: how many games you have played
  { key: "games", title: "Veteran", what: "Games Played", tiers: [20, 50, 100, 1000, 5000] },
];

// The window with all goals and the message on the game over screen
class AchievementsView {
  constructor(achievements) {
    this.achievements = achievements;
    this.listEl = document.getElementById("achievements-list");
    this.newEl = document.getElementById("new-achievements");
  }

  // All goals with tiers, your best game and a bar towards the next tier
  render() {
    const a = this.achievements;
    this.listEl.replaceChildren();
    Achievements.DEFS.forEach(def => {
      const level = a.levelOf(def);
      const value = a.bestOf(def.key);
      const card = document.createElement("div");
      card.className = "ach-card";
      if (level >= 0) card.style.setProperty("--tier", Achievements.TIERS[level].color);

      const head = document.createElement("div");
      head.className = "ach-head";
      const title = document.createElement("b");
      title.textContent = def.title;
      const tierText = document.createElement("span");
      tierText.className = "ach-tier";
      tierText.textContent = level >= 0 ? `${Achievements.TIERS[level].icon} ${Achievements.TIERS[level].name}` : "Not Reached Yet";
      head.append(title, tierText);

      const text = document.createElement("span");
      text.className = "ach-text";

      // the tiers as small medals. Hidden tiers are not shown at all until you reach them.
      // Hover over (or tap) a medal to see what it takes
      const badges = document.createElement("div");
      badges.className = "ach-badges";
      Achievements.TIERS.forEach((tier, i) => {
        const got = i <= level;
        if (tier.hidden && !got) return;
        const badge = document.createElement("span");
        badge.className = got ? "ach-badge got" : "ach-badge";
        badge.textContent = tier.icon;
        const goal = `${tier.name}: ${Achievements.goalText(def, i)}`;
        badge.title = goal;
        badge.addEventListener("click", () => {
          text.textContent = goal;
          clearTimeout(badge.resetTimer);
          badge.resetTimer = setTimeout(() => { text.textContent = status; }, 2500);
        });
        badges.appendChild(badge);
      });

      // the bar: your best game towards the next visible tier
      const nextTier = Achievements.TIERS[level + 1];
      const next = nextTier && !nextTier.hidden ? def.tiers[level + 1] : null;
      const progress = document.createElement("div");
      progress.className = "ach-progress";
      const fill = document.createElement("div");
      fill.className = "ach-fill";
      fill.style.width = next == null ? "100%" : `${Math.min(100, (value / next) * 100)}%`;
      progress.appendChild(fill);

      const have = def.key === "games"
        ? `${value} Games Played`
        : `Best Game: ${Achievements.format(def, value)} ${def.key === "time" ? "" : def.what}`.trim();
      const status = next == null ? have : `${have} · ${nextTier.name} at ${Achievements.format(def, next)}${def.key === "games" ? " Games" : " in One Game"}`;
      text.textContent = status;

      card.append(head, badges, progress, text);
      this.listEl.appendChild(card);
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
