// ---- Achievements: mål der tæller sammen over alle dine spil. Gemmes kun i browseren (localStorage) ----
// Hvert mål har fem trin: bronze, sølv og guld kan man se, platin og diamant er skjulte, til man når dem
class Achievements {
  constructor() {
    const data = this.load();
    this.totals = data.totals; // fx { fruits: 120, score: 34000, ... }
    this.reached = data.reached; // højeste trin nået for hvert mål (-1 = intet endnu), fx { fruits: 2 }
  }

  load() {
    const empty = { totals: {}, reached: {} };
    try {
      const data = JSON.parse(localStorage.getItem(ACHIEVEMENTS_KEY));
      if (!data || typeof data !== "object") return empty;
      return { totals: data.totals || {}, reached: data.reached || {} };
    } catch (e) {
      return empty;
    }
  }

  save() {
    try {
      localStorage.setItem(ACHIEVEMENTS_KEY, JSON.stringify({ totals: this.totals, reached: this.reached }));
    } catch (e) {
      // localStorage utilgængelig: målene gælder så kun indtil siden lukkes
    }
  }

  total(key) {
    return this.totals[key] || 0;
  }

  // Højeste trin nået for et mål (0 = bronze ... 4 = diamant), eller -1
  levelOf(def) {
    let level = -1;
    def.tiers.forEach((goal, i) => {
      if (this.total(def.key) >= goal) level = i;
    });
    return level;
  }

  // Lægger et færdigt spil til. Returnerer de trin, man lige har nået: [{ def, tier }]
  record(stats) {
    const add = {
      fruits: stats.fruits,
      score: stats.score,
      birds: stats.mode === "birdrush" ? 0 : stats.birds, // kun fugle fra det klassiske spil tæller
      length: stats.max_length || 0,
      time: stats.time, // lagt sammen, men målet bruger det længste spil (bestTime)
      powerups: stats.powerups,
      games: 1,
    };
    Object.keys(add).forEach(key => {
      this.totals[key] = this.total(key) + (Number(add[key]) || 0);
    });
    // spilletid gælder ét spil: det længste
    this.totals.bestTime = Math.max(this.total("bestTime"), Number(stats.time) || 0);

    const unlocked = [];
    Achievements.DEFS.forEach(def => {
      const before = this.reached[def.key] ?? -1;
      const now = this.levelOf(def);
      for (let tier = before + 1; tier <= now; tier++) unlocked.push({ def, tier });
      this.reached[def.key] = Math.max(before, now);
    });
    this.save();
    return unlocked;
  }

  // Tallet vist pænt: tid som timer og minutter, ellers med punktum for hver tusinde
  static format(def, value) {
    if (def.key === "bestTime") {
      const h = Math.floor(value / 3600);
      const m = Math.floor((value % 3600) / 60);
      const s = value % 60;
      if (h > 0) return `${h} t ${m} min`;
      return s > 0 ? `${m}:${String(s).padStart(2, "0")} min` : `${m} min`;
    }
    return value.toLocaleString("da-DK");
  }
}

// Trinnene. hidden betyder, at man ikke kan se målet, før man har nået det
Achievements.TIERS = [
  { name: "Bronze", color: "#cd7f32", icon: "🥉" },
  { name: "Sølv", color: "#c0c0c0", icon: "🥈" },
  { name: "Guld", color: "#ffd700", icon: "🥇" },
  { name: "Platin", color: "#a0e7e5", icon: "💠", hidden: true },
  { name: "Diamant", color: "#b9f2ff", icon: "💎", hidden: true },
];

// Målene. tiers er tallet for bronze, sølv, guld, platin og diamant.
// Alle lægges sammen over alle spil, undtagen Udholdenhed, som er det længste enkelte spil
Achievements.DEFS = [
  { key: "fruits", title: "Frugtsamler", what: "frugter i alt", tiers: [25, 50, 100, 500, 1000] },
  { key: "score", title: "Pointjæger", what: "point i alt", tiers: [5000, 10000, 25000, 100000, 500000] },
  { key: "birds", title: "Fuglefænger", what: "fugle i alt (kun klassisk)", tiers: [10, 25, 50, 250, 1000] },
  { key: "length", title: "Kæmpeslange", what: "led (længste slange i hvert spil, lagt sammen)", tiers: [50, 100, 250, 1000, 2500] },
  { key: "bestTime", title: "Udholdenhed", what: "i dit længste spil", tiers: [240, 450, 900, 1800, 3600] },
  { key: "powerups", title: "Power-up samler", what: "power-ups i alt", tiers: [25, 75, 200, 750, 2000] },
  { key: "games", title: "Stamgæst", what: "spil spillet", tiers: [20, 50, 100, 1000, 5000] },
];

// Vinduet med alle mål og beskeden på game over-skærmen
class AchievementsView {
  constructor(achievements) {
    this.achievements = achievements;
    this.listEl = document.getElementById("achievements-list");
    this.newEl = document.getElementById("new-achievements");
  }

  // Alle mål med trin, tal og en bjælke frem mod næste trin. Skjulte trin står som "?", til de er nået
  render() {
    const a = this.achievements;
    this.listEl.replaceChildren();
    Achievements.DEFS.forEach(def => {
      const level = a.levelOf(def);
      const value = a.total(def.key);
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

      // næste mål: et skjult trin viser ikke sit tal
      const next = def.tiers[level + 1];
      const nextTier = Achievements.TIERS[level + 1];
      const progress = document.createElement("div");
      progress.className = "ach-progress";
      const fill = document.createElement("div");
      fill.className = "ach-fill";
      const from = level >= 0 ? def.tiers[level] : 0;
      fill.style.width = next == null ? "100%" : `${Math.min(100, ((value - from) / (next - from)) * 100)}%`;
      progress.appendChild(fill);

      const text = document.createElement("span");
      text.className = "ach-text";
      const have = `${Achievements.format(def, value)} ${def.what}`;
      if (next == null) text.textContent = `${have} · alle trin nået!`;
      else if (nextTier.hidden) text.textContent = `${have} · næste: ??? (skjult)`;
      else text.textContent = `${have} · ${nextTier.name} ved ${Achievements.format(def, next)}`;

      // de fem trin som små mærker. Skjulte trin, man ikke har nået, står som ?
      const badges = document.createElement("div");
      badges.className = "ach-badges";
      Achievements.TIERS.forEach((tier, i) => {
        const badge = document.createElement("span");
        const got = i <= level;
        badge.className = got ? "ach-badge got" : "ach-badge";
        badge.textContent = got || !tier.hidden ? tier.icon : "?";
        badge.title = got || !tier.hidden ? `${tier.name}: ${Achievements.format(def, def.tiers[i])}` : "Skjult";
        badges.appendChild(badge);
      });

      card.append(head, badges, progress, text);
      this.listEl.appendChild(card);
    });
  }

  // På game over: de trin man lige har nået, eller ingenting
  showNew(unlocked) {
    this.newEl.replaceChildren();
    this.newEl.classList.toggle("hidden", unlocked.length === 0);
    if (unlocked.length === 0) return;
    // kun det højeste nye trin for hvert mål, så beskeden er kort
    const best = new Map();
    unlocked.forEach(({ def, tier }) => best.set(def, Math.max(tier, best.get(def) ?? -1)));
    this.newEl.textContent = "Ny achievement: " + [...best]
      .map(([def, tier]) => `${Achievements.TIERS[tier].icon} ${def.title} ${Achievements.TIERS[tier].name}`)
      .join(" · ");
  }
}
