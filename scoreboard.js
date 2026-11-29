// ---- Leaderboards with names (saved in the browser's localStorage, and online if ONLINE_URL is set) ----
// Each entry has a name, points, fruits, birds, power-ups, bonus fruits, longest combo and time.
// There are five leaderboards (points, fruits, time, combo and birds), and you switch between them with the tabs.
// Each one exists for today, this week, this month and all time, and for mobile and desktop separately.
// A second dropdown picks Public (everyone) or Personal: only your own games, the ones played under the name
// you play as (no profiles, just the name). Personal works with every period, e.g. your best games this week.
// We keep the entries that are in the top 100 on at least one of the leaderboards.
// Online the leaderboard is shared by all players. The local copy is shown right away, and the online one
// replaces it once it has loaded. If the network is down, the local leaderboard is used
class Scoreboard {
  constructor() {
    this.entries = this.load();
    this.boardIndex = 0;   // which leaderboard is showing right now
    // Mobile and desktop each have their own leaderboard, because playing on a phone is harder.
    // You see your own device's leaderboard first, but you can switch to the other one
    this.mobile = IS_TOUCH;
    this.periodIndex = Scoreboard.ALL_TIME; // "All Time" is shown first
    this.personal = false;     // false = Public (everyone's games), true = Personal (only your own games)
    this.personalEntries = []; // your own games from the online leaderboard, for "Personal"
    this.mode = "classic"; // classic or birdrush: each game mode has its own leaderboards
    this.lastEntry = null; // the game you just played, so it can be highlighted on the leaderboards
    this.lastPlacement = null; // its best placement: { boardIndex, rank }, or null if it did not make it
    this.lastPersonal = null; // where the game you just played placed among your own games: { periodIndex, rank }, or null
    this.onChange = null;  // called when the online leaderboard has loaded, so it can be redrawn
  }

  get isOnline() {
    return Boolean(ONLINE_URL && ONLINE_KEY);
  }

  get board() {
    return Scoreboard.BOARDS[this.boardIndex];
  }

  // The leaderboards for a game mode. Birdrush has no fruits, so that leaderboard is left out
  static boardsFor(mode) {
    return Scoreboard.BOARDS.filter(b => !b.modes || b.modes.includes(mode));
  }

  // Switches game mode. If the leaderboard showing does not exist for the mode, the Points leaderboard is shown
  setMode(mode) {
    this.mode = mode === "birdrush" ? "birdrush" : "classic";
    if (!Scoreboard.boardsFor(this.mode).includes(this.board)) this.boardIndex = 0;
  }

  get period() {
    return Scoreboard.PERIODS[this.periodIndex];
  }

  // The name you play as (the one in the name field), used for "Personal"
  static playerName() {
    try {
      return (localStorage.getItem(NAME_KEY) || "").trim();
    } catch (e) {
      return "";
    }
  }

  // Your own games: the ones from the online leaderboard and the ones saved here, without doubles
  personalPool(playerName = Scoreboard.playerName()) {
    const name = playerName.trim().toLowerCase();
    if (!name) return [];
    const games = new Map();
    this.personalEntries.forEach(e => games.set(e.id, e));
    // the games saved here win, so the game you just played can still be highlighted
    this.entries.filter(e => e.name.toLowerCase() === name).forEach(e => games.set(e.id != null ? e.id : e, e));
    return [...games.values()];
  }

  // When each period started, in the browser's own time: today at 0:00, Monday at 0:00 and the 1st of the month at 0:00
  static periodStarts(now = new Date()) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const week = new Date(day);
    week.setDate(day.getDate() - ((day.getDay() + 6) % 7)); // getDay gives 0 for Sunday
    const month = new Date(now.getFullYear(), now.getMonth(), 1);
    return { day: day.getTime(), week: week.getTime(), month: month.getTime(), all: -Infinity };
  }

  load() {
    try {
      const data = JSON.parse(localStorage.getItem(SCOREBOARD_KEY));
      if (Array.isArray(data)) return data.map(Scoreboard.clean);
      // an old single high score is migrated, so it is not lost
      const old = parseInt(localStorage.getItem(OLD_HIGH_SCORE_KEY), 10);
      return old > 0 ? [{ name: "Unknown", score: old, fruits: 0, birds: 0, powerups: 0, specials: 0, combo: 0, time: 0 }] : [];
    } catch (e) {
      return [];
    }
  }

  // An entry with the right types. Older entries are missing some stats, so they get 0. id only exists on online entries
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
      mobile: entry.mobile === true, // older entries without mobile belong on the desktop leaderboard
      mode: entry.mode === "birdrush" ? "birdrush" : "classic",
    };
    // power-ups per type and the snake's length. Older games do not have them, so they are null
    clean.powerup_counts = Scoreboard.cleanCounts(entry.powerup_counts);
    clean.max_length = entry.max_length == null ? null : Number(entry.max_length) || 0;
    clean.end_length = entry.end_length == null ? null : Number(entry.end_length) || 0;
    // when the game was played (ms). Old entries without a time only count under "All Time"
    clean.created = Number(entry.created) || Date.parse(entry.created_at) || 0;
    if (entry.id != null) clean.id = entry.id;
    return clean;
  }

  // Only known power-ups with a number, so nothing else can sneak in from the database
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
      // localStorage unavailable: the leaderboards then only last until the page is closed
    }
  }

  // The best on a leaderboard for mobile or desktop and a period (by default the ones showing now).
  // With nameFilter only players whose name contains the text are shown (case-insensitive)
  topFor(board, limit = SCOREBOARD_SIZE, nameFilter = "", mobile = this.mobile, period = this.period, mode = this.mode, personal = false) {
    const needle = nameFilter.trim().toLowerCase();
    const since = Scoreboard.periodStarts()[period.key];
    const source = personal ? this.personalPool() : this.entries;
    const pool = source.filter(e =>
      e.mobile === mobile && e.mode === mode && e.created >= since && (!needle || e.name.toLowerCase().includes(needle))
    );
    return pool.sort(board.sort).slice(0, limit);
  }

  // The list that is showing: the chosen leaderboard, device, period and mode, Public or Personal
  shownTop(board, limit, nameFilter = "") {
    return this.topFor(board, limit, nameFilter, this.mobile, this.period, this.mode, this.personal);
  }

  setPersonal(personal) {
    this.personal = personal;
  }

  // All leaderboards for both devices, all periods and all modes: the entries to keep
  allTops() {
    return Scoreboard.MODES.flatMap(mode => Scoreboard.boardsFor(mode).flatMap(board => [false, true].flatMap(mobile =>
      Scoreboard.PERIODS.flatMap(period => this.topFor(board, SCOREBOARD_MAX, "", mobile, period, mode))
    )));
  }

  setPeriod(index) {
    if (index >= 0 && index < Scoreboard.PERIODS.length) this.periodIndex = index;
  }

  // Switches between the mobile and desktop leaderboard
  setDevice(mobile) {
    this.mobile = mobile;
  }

  // Saves a game. The entry is kept if it is in the top 100 on one of the leaderboards.
  // Afterwards the leaderboard where the game placed best is shown (see placementOf)
  submit(name, stats) {
    this.lastPersonal = null;
    if (stats.score <= 0 && stats.fruits <= 0 && stats.time <= 0) {
      this.lastEntry = null;
      this.lastPlacement = null;
      this.boardIndex = 0;
      this.periodIndex = Scoreboard.ALL_TIME;
      return;
    }
    // missing stats become 0, so sorting always works
    const entry = { name, score: 0, fruits: 0, birds: 0, powerups: 0, specials: 0, combo: 0, time: 0, mode: "classic", ...stats, mobile: IS_TOUCH, created: Date.now() };
    this.lastPersonal = this.personalPlacementOf(entry);
    this.entries.push(entry);
    this.lastEntry = entry;
    this.mobile = IS_TOUCH; // after the game the leaderboard for the device and mode you played is shown
    this.setMode(entry.mode);
    const keep = new Set(this.allTops());
    this.entries = this.entries.filter(e => keep.has(e));
    this.lastPlacement = this.placementOf(entry);
    this.boardIndex = this.lastPlacement ? this.lastPlacement.boardIndex : 0;
    this.periodIndex = this.lastPlacement ? this.lastPlacement.periodIndex : Scoreboard.ALL_TIME;
    this.save();
    this.upload(entry);
  }

  // ---- Online ----
  // Request to Supabase. The new "publishable" key is only sent as apikey, the old "anon" key also as Authorization.
  // path is what comes after /rest/v1/: the table or rpc/function
  request(path, options = {}) {
    const headers = { apikey: ONLINE_KEY, "Content-Type": "application/json", ...options.headers };
    if (ONLINE_KEY.startsWith("eyJ")) headers.Authorization = `Bearer ${ONLINE_KEY}`;
    return fetch(`${ONLINE_URL}/rest/v1/${path}`, { ...options, headers }).then(res => {
      if (!res.ok) throw new Error(`Leaderboard responded ${res.status}`);
      return res.json();
    });
  }

  // Fetches every game in the top 100 on one of the leaderboards, for both devices and all periods, in one request.
  // The database function top_scores (see supabase-setup.sql) gets the period starts in the browser's own time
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
        // the latest game must still be highlightable, so it keeps its place among the new entries
        const last = this.lastEntry;
        if (last && last.id != null && byId.has(last.id)) byId.set(last.id, last);
        this.entries = [...byId.values()];
        if (last && last.id == null) this.entries.push(last); // not sent yet
        this.save();
        if (this.onChange) this.onChange();
        return this.refreshPersonal();
      })
      .catch(err => console.warn("Could not load the shared leaderboard:", err));
  }

  // Fetches your own games (by the name you play as) for "Personal": your best 300 games
  refreshPersonal() {
    const name = Scoreboard.playerName();
    if (!this.isOnline || !name) {
      this.personalEntries = [];
      return Promise.resolve();
    }
    // the name must match exactly, apart from upper and lower case (* would be a wildcard, so it is removed)
    const pattern = encodeURIComponent(name.replace(/[*]/g, ""));
    return this.request(`${ONLINE_TABLE}?name=ilike.${pattern}&order=score.desc&limit=300`)
      .then(rows => {
        this.personalEntries = rows.map(Scoreboard.clean);
        if (this.onChange) this.onChange();
      })
      .catch(err => console.warn("Could not load your own games:", err));
  }

  // Sends a game to the shared leaderboard and fetches the leaderboard again afterwards
  upload(entry) {
    if (!this.isOnline) return;
    // the database sets id and time itself
    const { id, created, ...row } = entry;
    this.request(ONLINE_TABLE, { method: "POST", headers: { Prefer: "return=representation" }, body: JSON.stringify(row) })
      .then(([saved]) => {
        entry.id = saved.id;
        entry.created = Date.parse(saved.created_at) || entry.created;
        return this.refresh();
      })
      .catch(err => console.warn("Could not save the game to the shared leaderboard:", err));
  }

  // The entry's best placement in one period: { boardIndex, rank }, where rank 1 is best.
  // On a tie the first leaderboard wins. With boards you can limit it to some of the leaderboards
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

  // Where the game placed best. The largest period where it made the top 5 wins: all time, then month, week and day.
  // If it did not make the top 5 anywhere, the period with its best place in the top 100 is used.
  // The result is { periodIndex, boardIndex, rank, topRank }, or null if it is not on any leaderboard.
  // topRank is the placement on the Points or Combo leaderboard in the same period, if it is top 5 (otherwise null)
  placementOf(entry) {
    const order = [...Scoreboard.PERIODS.keys()].reverse(); // all time, month, week, day (only the Public lists count)
    for (const periodIndex of order) {
      const period = Scoreboard.PERIODS[periodIndex];
      const best = this.bestIn(entry, period);
      if (best && best.rank <= SCOREBOARD_SIZE) {
        const record = this.bestIn(entry, period, Scoreboard.boardsFor(entry.mode).filter(b => b.record));
        const topRank = record && record.rank <= SCOREBOARD_SIZE ? record.rank : null;
        return { periodIndex, ...best, topRank };
      }
    }
    // Not in the top 5 anywhere: the period where the game has its best place in the top 100 is shown,
    // e.g. #37 today rather than #80 all time. On a tie the larger period wins
    let fallback = null;
    for (const periodIndex of order) {
      const best = this.bestIn(entry, Scoreboard.PERIODS[periodIndex]);
      if (best && (fallback === null || best.rank < fallback.rank)) fallback = { periodIndex, ...best, topRank: null };
    }
    return fallback;
  }

  // Goes to a specific leaderboard when you click its tab
  setBoard(index) {
    if (Scoreboard.boardsFor(this.mode).includes(Scoreboard.BOARDS[index])) this.boardIndex = index;
  }

  // Where a new game placed among your own earlier games (same name, mode and kind of device, by points), in the
  // largest period where it made your top 5: all time, then month, week and day. { periodIndex, rank }, or null.
  // It must be called before the game is added. #1 needs at least one earlier game in the period (something to beat),
  // and #2 to #5 need at least 5 earlier games, otherwise "top 5" would just mean one of your first few games
  personalPlacementOf(entry) {
    const mine = this.personalPool(entry.name).filter(e => e.mode === entry.mode && e.mobile === entry.mobile);
    const starts = Scoreboard.periodStarts();
    const order = [...Scoreboard.PERIODS.keys()].reverse();
    for (const periodIndex of order) {
      const earlier = mine.filter(e => e.created >= starts[Scoreboard.PERIODS[periodIndex].key]);
      const rank = 1 + earlier.filter(e => e.score >= entry.score).length; // a tie does not beat your old game
      const enough = rank === 1 ? earlier.length >= 1 : earlier.length >= SCOREBOARD_SIZE;
      if (rank <= SCOREBOARD_SIZE && enough) return { periodIndex, rank };
    }
    return null;
  }

  // The text a rocket writes for a top 5: "DAILY BEST", "WEEKLY TOP 3", "ALL TIME TOP 2" ... and for your own
  // games "PERSONAL BEST" or "PERSONAL TOP 4" when it is all time
  static recordText(periodIndex, rank, personal = false) {
    const key = Scoreboard.PERIODS[periodIndex].key;
    const prefix = key === "all" ? (personal ? "PERSONAL" : "ALL TIME") : { day: "DAILY", week: "WEEKLY", month: "MONTHLY" }[key];
    return rank === 1 ? `${prefix} BEST` : `${prefix} TOP ${rank}`;
  }

  // New game: nothing is "the latest game" yet
  clearLast() {
    this.lastEntry = null;
    this.lastPlacement = null;
    this.lastPersonal = null;
  }
}

// title is the heading of the leaderboard, tab is the text on the tab, and stat is what the leaderboard is sorted by
// (it is highlighted in every entry). record means a top 5 here gives a "DAILY BEST" / "WEEKLY TOP 3" rocket
Scoreboard.BOARDS = [
  { title: "Most Points", tab: "Points", stat: "score", record: true, sort: (a, b) => b.score - a.score || b.fruits - a.fruits },
  { title: "Most Fruits", tab: "Fruits", stat: "fruits", modes: ["classic"], sort: (a, b) => b.fruits - a.fruits || b.score - a.score },
  { title: "Longest Game", tab: "Time", stat: "time", sort: (a, b) => b.time - a.time || b.score - a.score },
  { title: "Longest Combo", tab: "Combo", stat: "combo", record: true, sort: (a, b) => b.combo - a.combo || b.score - a.score },
  { title: "Most Birds", tab: "Birds", stat: "birds", sort: (a, b) => b.birds - a.birds || b.score - a.score },
];

// The game modes. Each has its own leaderboards
Scoreboard.MODES = ["classic", "birdrush"];

// The periods. key is used by periodStarts. The last one is "All Time", which is shown first
Scoreboard.PERIODS = [
  { key: "day", label: "Today" },
  { key: "week", label: "This Week" },
  { key: "month", label: "This Month" },
  { key: "all", label: "All Time" },
];
Scoreboard.ALL_TIME = Scoreboard.PERIODS.findIndex(p => p.key === "all");
