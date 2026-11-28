// ---- Top-lister med navne (gemmes i browserens localStorage, og online hvis ONLINE_URL er sat) ----
// Hver post har navn, point, frugter, fugle, power-ups, special frugter, længste combo og tid.
// Der er fem lister (point, frugter, tid, combo og fugle), og man skifter mellem dem ved at klikke på fanerne.
// Hver liste findes for i dag, denne uge, denne måned og altid, og for telefon og computer hver for sig.
// Vi gemmer de poster, der er med i top 100 på mindst én af listerne.
// Online er listen fælles for alle spillere. Den lokale kopi vises med det samme, og den online liste
// erstatter den, når den er hentet. Virker nettet ikke, bruges den lokale liste
class Scoreboard {
  constructor() {
    this.entries = this.load();
    this.boardIndex = 0;   // hvilken liste der vises lige nu
    // Telefon og computer har hver sin top-liste, for det er sværere at spille på telefon.
    // Man ser sin egen enheds liste først, men kan skifte til den anden
    this.mobile = IS_TOUCH;
    this.periodIndex = Scoreboard.PERIODS.length - 1; // "Altid" vises først
    this.mode = "classic"; // klassisk eller birdrush: hver spiltype har sine egne lister
    this.lastEntry = null; // det spil man lige har spillet, så det kan fremhæves i listerne
    this.lastPlacement = null; // dets bedste placering: { boardIndex, rank }, eller null hvis det ikke kom med
    this.onChange = null;  // kaldes, når den online liste er hentet, så den kan tegnes igen
  }

  get isOnline() {
    return Boolean(ONLINE_URL && ONLINE_KEY);
  }

  get board() {
    return Scoreboard.BOARDS[this.boardIndex];
  }

  // Listerne for en spiltype. Birdrush har ingen frugter, så den liste er der ikke
  static boardsFor(mode) {
    return Scoreboard.BOARDS.filter(b => !b.modes || b.modes.includes(mode));
  }

  // Skifter spiltype. Findes den viste liste ikke for spiltypen, vises point-listen
  setMode(mode) {
    this.mode = mode === "birdrush" ? "birdrush" : "classic";
    if (!Scoreboard.boardsFor(this.mode).includes(this.board)) this.boardIndex = 0;
  }

  get period() {
    return Scoreboard.PERIODS[this.periodIndex];
  }

  // Hvornår hver periode startede, i browserens egen tid: i dag kl. 0, mandag kl. 0 og den 1. i måneden kl. 0
  static periodStarts(now = new Date()) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const week = new Date(day);
    week.setDate(day.getDate() - ((day.getDay() + 6) % 7)); // getDay giver 0 for søndag
    const month = new Date(now.getFullYear(), now.getMonth(), 1);
    return { day: day.getTime(), week: week.getTime(), month: month.getTime(), all: -Infinity };
  }

  load() {
    try {
      const data = JSON.parse(localStorage.getItem(SCOREBOARD_KEY));
      if (Array.isArray(data)) return data.map(Scoreboard.clean);
      // en gammel enkelt rekord flyttes over, så den ikke går tabt
      const old = parseInt(localStorage.getItem(OLD_HIGH_SCORE_KEY), 10);
      return old > 0 ? [{ name: "Ukendt", score: old, fruits: 0, birds: 0, powerups: 0, specials: 0, combo: 0, time: 0 }] : [];
    } catch (e) {
      return [];
    }
  }

  // En post med de rigtige typer. Ældre poster mangler nogle tal, så de får 0. id findes kun på online poster
  static clean(entry) {
    const clean = {
      name: String(entry.name),
      score: Number(entry.score) || 0,
      fruits: Number(entry.fruits) || 0,
      birds: Number(entry.birds) || 0,
      powerups: Number(entry.powerups) || 0,
      specials: Number(entry.specials) || 0,
      combo: Number(entry.combo) || 0,
      time: Number(entry.time) || 0,
      mobile: entry.mobile === true, // ældre poster uden mobile hører til computerlisten
      mode: entry.mode === "birdrush" ? "birdrush" : "classic",
    };
    // power-ups pr. type og slangens længde. Ældre spil har dem ikke, så de bliver null
    clean.powerup_counts = Scoreboard.cleanCounts(entry.powerup_counts);
    clean.max_length = entry.max_length == null ? null : Number(entry.max_length) || 0;
    clean.end_length = entry.end_length == null ? null : Number(entry.end_length) || 0;
    // hvornår spillet blev spillet (ms). Gamle poster uden tid tæller kun med under "Altid"
    clean.created = Number(entry.created) || Date.parse(entry.created_at) || 0;
    if (entry.id != null) clean.id = entry.id;
    return clean;
  }

  // Kun kendte power-ups med et tal, så intet andet kan snige sig ind fra databasen
  static cleanCounts(counts) {
    if (!counts || typeof counts !== "object") return null;
    const clean = {};
    POWERUP_TYPES.forEach(type => {
      const n = Number(counts[type]) || 0;
      if (n > 0) clean[type] = n;
    });
    return clean;
  }

  save() {
    try {
      localStorage.setItem(SCOREBOARD_KEY, JSON.stringify(this.entries));
    } catch (e) {
      // localStorage utilgængelig — listerne gælder så kun indtil siden lukkes
    }
  }

  // De bedste på en liste for telefon eller computer og en periode (som standard dem, der vises nu).
  // Med nameFilter vises kun spillere, hvis navn indeholder teksten (uden store/små bogstaver)
  topFor(board, limit = SCOREBOARD_SIZE, nameFilter = "", mobile = this.mobile, period = this.period, mode = this.mode) {
    const needle = nameFilter.trim().toLowerCase();
    const since = Scoreboard.periodStarts()[period.key];
    const pool = this.entries.filter(e =>
      e.mobile === mobile && e.mode === mode && e.created >= since && (!needle || e.name.toLowerCase().includes(needle))
    );
    return pool.sort(board.sort).slice(0, limit);
  }

  // Alle lister for begge enheder og alle perioder: de poster, der skal gemmes
  allTops() {
    return Scoreboard.MODES.flatMap(mode => Scoreboard.boardsFor(mode).flatMap(board => [false, true].flatMap(mobile =>
      Scoreboard.PERIODS.flatMap(period => this.topFor(board, SCOREBOARD_MAX, "", mobile, period, mode))
    )));
  }

  setPeriod(index) {
    if (index >= 0 && index < Scoreboard.PERIODS.length) this.periodIndex = index;
  }

  // Skifter mellem telefonens og computerens top-liste
  setDevice(mobile) {
    this.mobile = mobile;
  }

  // Gemmer et spil. Posten beholdes, hvis den er med i top 100 på en af listerne.
  // Bagefter vises den liste, hvor spillet fik den bedste placering (se placementOf)
  submit(name, stats) {
    if (stats.score <= 0 && stats.fruits <= 0 && stats.time <= 0) {
      this.lastEntry = null;
      this.lastPlacement = null;
      this.boardIndex = 0;
      this.periodIndex = Scoreboard.PERIODS.length - 1;
      return;
    }
    // tal der mangler, bliver 0, så sorteringen altid virker
    const entry = { name, score: 0, fruits: 0, birds: 0, powerups: 0, specials: 0, combo: 0, time: 0, mode: "classic", ...stats, mobile: IS_TOUCH, created: Date.now() };
    this.entries.push(entry);
    this.lastEntry = entry;
    this.mobile = IS_TOUCH; // efter spillet vises listen for den enhed og spiltype, man spillede
    this.setMode(entry.mode);
    const keep = new Set(this.allTops());
    this.entries = this.entries.filter(e => keep.has(e));
    this.lastPlacement = this.placementOf(entry);
    this.boardIndex = this.lastPlacement ? this.lastPlacement.boardIndex : 0;
    this.periodIndex = this.lastPlacement ? this.lastPlacement.periodIndex : Scoreboard.PERIODS.length - 1;
    this.save();
    this.upload(entry);
  }

  // ---- Online ----
  // Kald til Supabase. Den nye "publishable" nøgle sendes kun som apikey, den gamle "anon" nøgle også som Authorization
  // path er det, der står efter /rest/v1/: tabellen eller rpc/funktionen
  request(path, options = {}) {
    const headers = { apikey: ONLINE_KEY, "Content-Type": "application/json", ...options.headers };
    if (ONLINE_KEY.startsWith("eyJ")) headers.Authorization = `Bearer ${ONLINE_KEY}`;
    return fetch(`${ONLINE_URL}/rest/v1/${path}`, { ...options, headers }).then(res => {
      if (!res.ok) throw new Error(`Top-listen svarede ${res.status}`);
      return res.json();
    });
  }

  // Henter alle spil, der er med i top 100 på en af listerne, for begge enheder og alle perioder, i ét kald.
  // Databasens funktion top_scores (se supabase-opsaetning.sql) får periodernes start i browserens egen tid
  refresh() {
    if (!this.isOnline) return Promise.resolve();
    const starts = Scoreboard.periodStarts();
    const body = {
      day_start: new Date(starts.day).toISOString(),
      week_start: new Date(starts.week).toISOString(),
      month_start: new Date(starts.month).toISOString(),
      max_rows: SCOREBOARD_MAX,
    };
    return this.request("rpc/top_scores", { method: "POST", body: JSON.stringify(body) })
      .then(rows => {
        const byId = new Map();
        rows.forEach(entry => byId.set(entry.id, Scoreboard.clean(entry)));
        // det seneste spil skal stadig kunne fremhæves, så det beholder sin plads blandt de nye poster
        const last = this.lastEntry;
        if (last && last.id != null && byId.has(last.id)) byId.set(last.id, last);
        this.entries = [...byId.values()];
        if (last && last.id == null) this.entries.push(last); // er endnu ikke sendt
        this.save();
        if (this.onChange) this.onChange();
      })
      .catch(err => console.warn("Kunne ikke hente den fælles top-liste:", err));
  }

  // Sender et spil til den fælles liste og henter listen igen bagefter
  upload(entry) {
    if (!this.isOnline) return;
    // id og tidspunkt sætter databasen selv
    const { id, created, ...row } = entry;
    this.request(ONLINE_TABLE, { method: "POST", headers: { Prefer: "return=representation" }, body: JSON.stringify(row) })
      .then(([saved]) => {
        entry.id = saved.id;
        entry.created = Date.parse(saved.created_at) || entry.created;
        return this.refresh();
      })
      .catch(err => console.warn("Kunne ikke gemme spillet på den fælles top-liste:", err));
  }

  // Den bedste placering for posten i én periode: { boardIndex, rank }, hvor rank 1 er bedst.
  // Ved lige placering vinder den første liste. Med boards kan man nøjes med nogle af listerne
  bestIn(entry, period, boards = Scoreboard.boardsFor(entry.mode)) {
    let best = null;
    boards.forEach(board => {
      const index = this.topFor(board, SCOREBOARD_MAX, "", entry.mobile, period, entry.mode).indexOf(entry);
      if (index !== -1 && (best === null || index + 1 < best.rank)) {
        best = { boardIndex: Scoreboard.BOARDS.indexOf(board), rank: index + 1 };
      }
    });
    return best;
  }

  // Hvor spillet står bedst. Den største periode, hvor det kom på top 5, vinder: altid, så måned, uge og dag.
  // Kom det ikke på top 5 nogen steder, bruges den bedste placering under "Altid" (top 100).
  // Svaret er { periodIndex, boardIndex, rank, topRank }, eller null hvis det ikke er med nogen steder.
  // topRank er placeringen på point- eller combo-listen i samme periode, hvis den er top 5 (ellers null)
  placementOf(entry) {
    const order = [...Scoreboard.PERIODS.keys()].reverse(); // altid, måned, uge, dag
    for (const periodIndex of order) {
      const period = Scoreboard.PERIODS[periodIndex];
      const best = this.bestIn(entry, period);
      if (best && best.rank <= SCOREBOARD_SIZE) {
        const record = this.bestIn(entry, period, Scoreboard.boardsFor(entry.mode).filter(b => b.record));
        const topRank = record && record.rank <= SCOREBOARD_SIZE ? record.rank : null;
        return { periodIndex, ...best, topRank };
      }
    }
    const allIndex = Scoreboard.PERIODS.length - 1;
    const allTime = this.bestIn(entry, Scoreboard.PERIODS[allIndex]);
    return allTime ? { periodIndex: allIndex, ...allTime, topRank: null } : null;
  }

  // Går til en bestemt liste, når man klikker på dens fane
  setBoard(index) {
    if (Scoreboard.boardsFor(this.mode).includes(Scoreboard.BOARDS[index])) this.boardIndex = index;
  }

  // Nyt spil: intet er "det seneste spil" endnu
  clearLast() {
    this.lastEntry = null;
    this.lastPlacement = null;
  }
}

// title er overskriften på listen, tab er teksten på fanen, og stat er det tal, listen er sorteret efter
// (det bliver fremhævet i hver post). record betyder, at top 5 her giver raketten med "TOP 1" til "TOP 5"
Scoreboard.BOARDS = [
  { title: "Flest point", tab: "Point", stat: "score", record: true, sort: (a, b) => b.score - a.score || b.fruits - a.fruits },
  { title: "Flest frugter", tab: "Frugter", stat: "fruits", modes: ["classic"], sort: (a, b) => b.fruits - a.fruits || b.score - a.score },
  { title: "Længste spil", tab: "Tid", stat: "time", sort: (a, b) => b.time - a.time || b.score - a.score },
  { title: "Længste combo", tab: "Combo", stat: "combo", record: true, sort: (a, b) => b.combo - a.combo || b.score - a.score },
  { title: "Flest fugle", tab: "Fugle", stat: "birds", sort: (a, b) => b.birds - a.birds || b.score - a.score },
];

// Spiltyperne. Hver har sine egne lister
Scoreboard.MODES = ["classic", "birdrush"];

// Perioderne. key bruges af periodStarts. Den sidste er "Altid", som vises først
Scoreboard.PERIODS = [
  { key: "day", label: "I dag" },
  { key: "week", label: "Denne uge" },
  { key: "month", label: "Denne måned" },
  { key: "all", label: "Altid" },
];
