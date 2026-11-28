// ---- Achievements: mål der skal klares i ét spil. Gemmes kun i browseren (localStorage) ----
// Hvert mål har fem trin: bronze, sølv og guld kan man se, platin og diamant er skjulte, til man når dem.
// Man får hvert trin én gang: beskeden og fyrværkeriet kommer kun det spil, hvor man når det første gang
class Achievements {
  constructor() {
    const data = this.load();
    this.best = data.best;       // bedste tal i ét spil for hvert mål, fx { score: 12000 }
    this.reached = data.reached; // højeste trin nået for hvert mål (-1 = intet endnu), fx { score: 1 }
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
      // localStorage utilgængelig: målene gælder så kun indtil siden lukkes
    }
  }

  bestOf(key) {
    return this.best[key] || 0;
  }

  // Højeste trin et tal giver for et mål (0 = bronze ... 4 = diamant), eller -1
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

  // Et færdigt spil. Returnerer de mål, hvor man lige har nået et nyt trin: [{ def, tier }] (højeste nye trin pr. mål)
  record(stats) {
    const classic = stats.mode !== "birdrush";
    const values = {
      fruits: stats.fruits,
      score: stats.score,
      combo: stats.combo,
      birds: classic ? stats.birds : 0, // kun fugle fra det klassiske spil tæller
      length: stats.max_length || 0,
      time: stats.time,
      powerups: stats.powerups,
      games: this.bestOf("games") + 1, // antal spil i alt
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

  // Hvad der skal til for et trin, fx "25.000 point i ét spil"
  static goalText(def, tier) {
    const n = Achievements.format(def, def.tiers[tier]);
    if (def.key === "games") return `${n} spil spillet`;
    if (def.key === "time") return `${n} i ét spil`;
    return `${n} ${def.what} i ét spil`;
  }

  // Tallet vist pænt: tid som minutter og sekunder, ellers med punktum for hver tusinde
  static format(def, value) {
    if (def.key === "time") {
      const m = Math.floor(value / 60);
      const s = value % 60;
      return s > 0 ? `${m}:${String(s).padStart(2, "0")} min` : `${m} min`;
    }
    return value.toLocaleString("da-DK");
  }
}

// Trinnene. hidden betyder, at man ikke kan se målet, før man har nået det.
// Fra guld og op skriver en raket målets navn på himlen med medaljen over
Achievements.TIERS = [
  { name: "Bronze", color: "#cd7f32", icon: "🥉" },
  { name: "Sølv", color: "#c0c0c0", icon: "🥈" },
  { name: "Guld", color: "#ffd700", icon: "🥇" },
  { name: "Platin", color: "#a0e7e5", icon: "💠", hidden: true },
  { name: "Diamant", color: "#b9f2ff", icon: "💎", hidden: true },
];
Achievements.ROCKET_FROM_TIER = 2; // guld

// Målene. tiers er tallet for bronze, sølv, guld, platin og diamant, i ét spil (undtagen Stamgæst)
Achievements.DEFS = [
  { key: "score", title: "Pointjæger", what: "point", tiers: [5000, 10000, 25000, 100000, 500000] },
  { key: "fruits", title: "Frugtsamler", what: "frugter", tiers: [25, 50, 100, 500, 1000] },
  { key: "combo", title: "Combomester", what: "i combo", tiers: [10, 25, 50, 75, 100] },
  { key: "birds", title: "Fuglefænger", what: "fugle (kun klassisk)", tiers: [10, 25, 50, 250, 1000] },
  { key: "length", title: "Kæmpeslange", what: "led lang", tiers: [50, 100, 250, 1000, 2500] },
  { key: "time", title: "Udholdenhed", what: "spilletid", tiers: [240, 450, 900, 1800, 3600] },
  { key: "powerups", title: "Power-up samler", what: "power-ups", tiers: [25, 75, 200, 750, 2000] },
  // den eneste, der tæller over flere spil: hvor mange spil man har spillet
  { key: "games", title: "Stamgæst", what: "spil spillet", tiers: [20, 50, 100, 1000, 5000] },
];

// Vinduet med alle mål og beskeden på game over-skærmen
class AchievementsView {
  constructor(achievements) {
    this.achievements = achievements;
    this.listEl = document.getElementById("achievements-list");
    this.newEl = document.getElementById("new-achievements");
  }

  // Alle mål med trin, dit bedste spil og en bjælke frem mod næste trin. Skjulte trin står som "?", til de er nået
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
      tierText.textContent = level >= 0 ? `${Achievements.TIERS[level].icon} ${Achievements.TIERS[level].name}` : "Ikke nået endnu";
      head.append(title, tierText);

      const text = document.createElement("span");
      text.className = "ach-text";

      // trinnene som små medaljer. Skjulte trin vises slet ikke, før man har nået dem.
      // Hold musen over (eller tryk på) en medalje for at se, hvad der skal til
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

      // bjælken: dit bedste spil frem mod næste trin, som man kan se
      const nextTier = Achievements.TIERS[level + 1];
      const next = nextTier && !nextTier.hidden ? def.tiers[level + 1] : null;
      const progress = document.createElement("div");
      progress.className = "ach-progress";
      const fill = document.createElement("div");
      fill.className = "ach-fill";
      fill.style.width = next == null ? "100%" : `${Math.min(100, (value / next) * 100)}%`;
      progress.appendChild(fill);

      const have = def.key === "games"
        ? `${value} spil spillet`
        : `Bedste spil: ${Achievements.format(def, value)} ${def.key === "time" ? "" : def.what}`.trim();
      const status = next == null ? have : `${have} · ${nextTier.name} ved ${Achievements.format(def, next)}${def.key === "games" ? " spil" : " i ét spil"}`;
      text.textContent = status;

      card.append(head, badges, progress, text);
      this.listEl.appendChild(card);
    });
  }

  // På game over: de trin man lige har nået for første gang, eller ingenting
  showNew(unlocked) {
    this.newEl.classList.toggle("hidden", unlocked.length === 0);
    this.newEl.textContent = unlocked.length === 0 ? "" : "Ny achievement: " + unlocked
      .map(({ def, tier }) => `${Achievements.TIERS[tier].icon} ${def.title} ${Achievements.TIERS[tier].name}`)
      .join(" · ");
  }

  // Raketterne for de nye trin fra guld og op: målets navn med medaljen
  static rocketLabels(unlocked) {
    return unlocked
      .filter(({ tier }) => tier >= Achievements.ROCKET_FROM_TIER)
      .map(({ def, tier }) => ({ text: def.title, medal: Achievements.TIERS[tier].icon }));
  }
}
