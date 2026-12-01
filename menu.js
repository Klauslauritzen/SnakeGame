// ---- Menu and leaderboards: screens, settings, pop-ups, sound icon and the leaderboard views ----

// Shows the selected leaderboard in every box: the short one (top 5) in the menu and on the game over screen,
// and the full one (top 100) in the pop-up, where you can also search by name
class ScoreboardView {
  // Seconds as m:ss
  static formatTime(seconds) {
    const m = Math.floor(seconds / 60);
    const s = String(seconds % 60).padStart(2, "0");
    return `${m}:${s}`;
  }

  // When a game ended, e.g. "28/11 14:32". If it is another year, the year is included
  static formatWhen(ms) {
    const d = new Date(ms);
    const pad = n => String(n).padStart(2, "0");
    const year = d.getFullYear() === new Date().getFullYear() ? "" : `/${d.getFullYear()}`;
    return `${d.getDate()}/${d.getMonth() + 1}${year} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  // A small icon (22 x 22) for a stat. Fruits, birds and power-ups use the game's own sprites
  static statIcon(kind) {
    const canvas = document.createElement("canvas");
    canvas.width = 22;
    canvas.height = 22;
    const c = canvas.getContext("2d");
    const emoji = { score: "🏆", time: "⏱️" }[kind];
    if (emoji) {
      c.font = "15px sans-serif";
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText(emoji, 11, 12);
    } else if (kind === "length") {
      // a small green snake in a curve with a head and an eye
      c.strokeStyle = "#4ecca3";
      c.lineWidth = 4;
      c.lineCap = "round";
      c.beginPath();
      c.moveTo(3, 17);
      c.quadraticCurveTo(7, 9, 11, 14);
      c.quadraticCurveTo(14, 18, 16, 8);
      c.stroke();
      c.fillStyle = "#4ecca3";
      c.beginPath();
      c.arc(16.5, 6.5, 3.5, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#1a1a2e";
      c.beginPath();
      c.arc(17.5, 5.5, 1, 0, Math.PI * 2);
      c.fill();
    } else if (kind === "combo") {
      c.fillStyle = "#4ecca3";
      c.beginPath();
      c.arc(11, 11, 9, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#1a1a2e";
      c.font = `bold 9px ${UI_FONT}`;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText("x4", 11, 11.5);
    } else if (kind === "birds") {
      c.translate(11, 11);
      c.scale(0.7, 0.7);
      Sprites.bird(c, "red", 0, 0);
    } else {
      const sprite = { fruits: "apple", specials: "pear", powerups: "star" }[kind] || kind;
      c.translate(0.5, 1);
      Sprites.fruit(c, sprite, 10.5, 10);
    }
    return canvas;
  }

  // One cell in a grid: icon, the number and what it is (e.g. "103" and "Fruits").
  // On one line it reads "103 Fruits". In the details window they are tiles with the number on top (style.css).
  // dim makes it faded (e.g. a power-up you did not get)
  static statItem(kind, value, label, dim = false) {
    const item = document.createElement("span");
    item.className = dim ? "details-pu details-none" : "details-pu";
    item.dataset.kind = kind;
    const text = document.createElement("span");
    text.className = "stat-text";
    const valueEl = document.createElement("span");
    valueEl.className = "stat-value";
    valueEl.textContent = value;
    const labelEl = document.createElement("span");
    labelEl.className = "stat-label";
    labelEl.textContent = label;
    text.append(valueEl, " ", labelEl);
    item.append(ScoreboardView.statIcon(kind), text);
    return item;
  }

  // The stats for a game with icons in three columns. withMain includes Points and Fruits (they are already at the top on game over)
  static fillStats(el, entry, withMain = false) {
    el.replaceChildren();
    const rush = entry.mode === "birdrush";
    const items = [];
    if (withMain) items.push(["score", entry.score, "Points"]);
    if (withMain && !rush) items.push(["fruits", entry.fruits, "Fruits"]);
    items.push(["combo", entry.combo, "Combo"]);
    items.push(["time", ScoreboardView.formatTime(entry.time), "Time"]);
    items.push(["birds", entry.birds, "Birds"]);
    if (!rush) items.push(["powerups", entry.powerups, "Power-ups"]);
    if (!rush) items.push(["specials", entry.specials, "Bonus"]);
    if (entry.max_length != null) items.push(["length", entry.max_length, "Length"]);
    const grid = document.createElement("div");
    grid.className = "details-grid";
    items.forEach(([kind, value, label]) => grid.appendChild(ScoreboardView.statItem(kind, value, label)));
    el.appendChild(grid);
  }

  // Each power-up with its sprite and how many you picked up.
  // Used on the game over screen and in the window that opens when you click a game on the leaderboard
  static fillDetails(el, entry) {
    el.replaceChildren();
    if (entry.mode === "birdrush") return; // Birdrush only has the Star
    if (entry.powerup_counts == null) {
      const none = document.createElement("p");
      none.className = "details-lengths";
      none.textContent = "Power-Ups Were Not Saved For This Game";
      el.appendChild(none);
      return;
    }
    const list = document.createElement("div");
    list.className = "details-grid details-powerups";
    POWERUP_TYPES.forEach(type => {
      const n = entry.powerup_counts[type] || 0;
      const item = ScoreboardView.statItem(type, n, POWERUP_LABELS[type], n === 0);
      item.title = POWERUP_LABELS[type];
      list.appendChild(item);
    });
    el.appendChild(list);
  }

  // Capital first letter in every word of a name: "klaus lauritzen" becomes "Klaus Lauritzen".
  // The other letters stay as typed. Only the display changes, not the saved name
  static capitalize(name) {
    return name.replace(/(^|\s)(\S)/g, (match, space, letter) => space + letter.toUpperCase());
  }

  // The stats of an entry, split into two lines: the main one (points, fruits and longest combo) and the rest.
  // key is the name of the stat, so the stat the leaderboard is sorted by can be highlighted
  static parts(entry) {
    return {
      // Birdrush has no fruits, so the birds take the fruits' place
      main: [
        { key: "score", text: `${entry.score} Points` },
        entry.mode === "birdrush"
          ? { key: "birds", text: `${entry.birds} Birds` }
          : { key: "fruits", text: `${entry.fruits} Fruits` },
        { key: "combo", text: `Combo ${entry.combo}` },
      ],
      sub: [
        { key: "time", text: ScoreboardView.formatTime(entry.time) },
        ...(entry.mode === "birdrush" ? [] : [{ key: "birds", text: `${entry.birds} Birds` }]),
        { key: "powerups", text: `${entry.powerups} Power-ups` },
        { key: "specials", text: `${entry.specials} Bonus Fruits` },
        ...(entry.created > 0 ? [{ key: "created", text: ScoreboardView.formatWhen(entry.created) }] : []),
      ],
    };
  }

  // The two lines as plain text
  static describe(entry) {
    const { main, sub } = ScoreboardView.parts(entry);
    const join = list => list.map(p => p.text).join(" · ");
    return [join(main), join(sub)];
  }

  // Fills a line with the stats, each on its own, so the selected stat (hotKey) can be highlighted
  static fillLine(lineEl, parts, hotKey) {
    parts.forEach((part, i) => {
      if (i > 0) {
        const sep = document.createElement("span");
        sep.className = "lb-sep";
        sep.textContent = " · ";
        lineEl.appendChild(sep);
      }
      const span = document.createElement("span");
      span.className = part.key === hotKey ? "lb-part lb-hot" : "lb-part";
      span.textContent = part.text;
      lineEl.appendChild(span);
    });
  }

  // The tabs at the top of the list show which leaderboard you are on: the selected one has a green background and bold text.
  // Click a tab to go straight to that leaderboard
  renderTabs(tabsEl, scoreboard) {
    if (!tabsEl) return;
    tabsEl.replaceChildren();
    Scoreboard.BOARDS.forEach((board, i) => {
      if (!Scoreboard.boardsFor(scoreboard.mode).includes(board)) return;
      const active = i === scoreboard.boardIndex;
      const tab = document.createElement("button");
      tab.className = active ? "board-tab active" : "board-tab";
      tab.dataset.board = String(i);
      tab.textContent = board.tab;
      tab.setAttribute("aria-current", active ? "page" : "false");
      tabsEl.appendChild(tab);
    });
  }

  // Below the title: the switch between the desktop and mobile leaderboard (the selected one is green)
  // and a dropdown to pick the period: today, this week, this month or all time,
  // and one to pick Public (everyone) or Personal (only your own games)
  renderDevice(navEl, scoreboard) {
    if (!navEl) return;
    let device = navEl.querySelector(".board-device");
    let period = navEl.querySelector(".board-period");
    let scope = navEl.querySelector(".board-scope");
    if (!device) {
      const controls = document.createElement("div");
      controls.className = "board-controls";
      period = document.createElement("select");
      period.className = "board-period";
      period.setAttribute("aria-label", "Period");
      Scoreboard.PERIODS.forEach((p, i) => period.add(new Option(p.label, String(i))));
      scope = document.createElement("select");
      scope.className = "board-scope";
      scope.setAttribute("aria-label", "Public Or Personal");
      scope.add(new Option("Public", "public"));
      scope.add(new Option("Personal", "personal"));
      device = document.createElement("div");
      device.className = "board-device";
      device.setAttribute("role", "group");
      device.setAttribute("aria-label", "Leaderboard For Desktop Or Mobile");
      [["false", "💻", "Desktop"], ["true", "📱", "Mobile"]].forEach(([value, icon, label]) => {
        const btn = document.createElement("button");
        btn.dataset.mobile = value;
        btn.title = `${label} Leaderboard`;
        btn.textContent = `${icon} `;
        const text = document.createElement("span");
        text.className = "device-label"; // hidden on narrow screens, where only the icon is shown
        text.textContent = label;
        btn.appendChild(text);
        device.appendChild(btn);
      });
      controls.appendChild(device);
      controls.appendChild(scope);
      controls.appendChild(period);
      navEl.appendChild(controls);
    }
    period.value = String(scoreboard.periodIndex);
    scope.value = scoreboard.personal ? "personal" : "public";
    device.querySelectorAll("button").forEach(btn => {
      const active = (btn.dataset.mobile === "true") === scoreboard.mobile;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
  }

  // Uses textContent, so names cannot inject HTML
  render(scoreboard) {
    const board = scoreboard.board;
    document.querySelectorAll(".scoreboard").forEach(root => {
      const limit = Number(root.dataset.limit) || SCOREBOARD_SIZE;
      const filterInput = root.querySelector(".board-filter");
      const filter = filterInput ? filterInput.value : "";
      const entries = scoreboard.shownTop(board, limit, filter);

      // "Personal" shows whose games they are, e.g. "Most Points · Klaus"
      const who = scoreboard.personal && Scoreboard.playerName() ? ` · ${ScoreboardView.capitalize(Scoreboard.playerName())}` : "";
      root.querySelector(".board-title").textContent = (scoreboard.mode === "birdrush" ? `Birdrush: ${board.title}` : board.title) + who;
      this.renderDevice(root.querySelector(".board-nav"), scoreboard);
      this.renderTabs(root.querySelector(".board-tabs"), scoreboard);
      const list = root.querySelector(".board-list");
      list.replaceChildren();

      if (entries.length === 0) {
        const li = document.createElement("li");
        li.textContent = filter.trim() ? "No Matching Games"
          : scoreboard.personal && !Scoreboard.playerName() ? "Type Your Name To See Your Own Games"
          : "No Games Yet";
        list.appendChild(li);
        return;
      }

      // The real place on the leaderboard. When you search by name, the list only shows the matches,
      // but each game keeps the place it has on the whole leaderboard
      const ranks = filter.trim() ? new Map(scoreboard.shownTop(board, Infinity).map((e, i) => [e, i + 1])) : null;

      entries.forEach((entry, i) => {
        const li = document.createElement("li");
        // the game you just played gets a different background
        li.className = entry === scoreboard.lastEntry ? "lb-current lb-click" : "lb-click";
        const rank = ranks ? ranks.get(entry) : i + 1;
        li.dataset.rank = rank; // shown in the badge in the full list (style.css)
        if (rank <= 3) li.classList.add(`lb-rank-${rank}`); // gold, silver and bronze
        // clicking (or Enter on) a game shows its details
        li.tabIndex = 0;
        li.title = "Show Game Details";
        li.addEventListener("click", () => this.onSelect && this.onSelect(entry));
        li.addEventListener("keydown", e => {
          if (e.key === "Enter" && this.onSelect) {
            e.stopPropagation();
            this.onSelect(entry);
          }
        });
        // top line: name on the left, and points, fruits and combo on the right
        const row = document.createElement("div");
        row.className = "lb-row";
        const name = document.createElement("span");
        name.className = "lb-name";
        name.textContent = ScoreboardView.capitalize(entry.name);
        row.appendChild(name);
        // the stat the leaderboard is sorted by is highlighted
        const { main: mainParts, sub: subParts } = ScoreboardView.parts(entry);
        const main = document.createElement("span");
        main.className = "lb-main";
        ScoreboardView.fillLine(main, mainParts, board.stat);
        row.appendChild(main);
        li.appendChild(row);
        // in the full list the date gets its own place at the bottom right of the card
        const full = root.classList.contains("scoreboard-full");
        const whenPart = full ? subParts.find(p => p.key === "created") : null;
        const sub = document.createElement("span");
        sub.className = "lb-sub";
        ScoreboardView.fillLine(sub, whenPart ? subParts.filter(p => p !== whenPart) : subParts, board.stat);
        li.appendChild(sub);
        if (whenPart) {
          const when = document.createElement("span");
          when.className = "lb-when";
          when.textContent = whenPart.text;
          li.appendChild(when);
        }
        list.appendChild(li);
      });
    });
    this.scrollToCurrent();
  }

  // Scrolls the full list so the game you just played is in the middle, if it is on the list.
  // Also called when the window opens, because the list is hidden while it is built
  scrollToCurrent() {
    document.querySelectorAll(".scoreboard").forEach(root => {
      const list = root.querySelector(".board-list");
      const current = list && list.querySelector(".lb-current");
      if (!current || list.scrollHeight <= list.clientHeight) return;
      list.scrollTop = current.offsetTop - (list.clientHeight - current.offsetHeight) / 2;
    });
  }
}

// The sound icon in the corner, always visible
// Click it to turn the sound on and off. Hover over it (or Tab to it) and a slider appears for the volume
class SoundButton {
  constructor(sound, button) {
    this.sound = sound;
    this.button = button;
    button.addEventListener("click", () => this.toggle());
    // the same switch in the pause menu (on phones the corner button is hidden during the game)
    this.pauseButton = document.getElementById("pause-sound-btn");
    if (this.pauseButton) this.pauseButton.addEventListener("click", () => this.toggle());

    // the button and the slider sit together in a small box in the corner
    const box = document.createElement("div");
    box.className = "sound-control";
    button.replaceWith(box);
    const panel = document.createElement("div");
    panel.className = "volume-panel";
    this.slider = document.createElement("input");
    this.slider.type = "range";
    this.slider.min = "0";
    this.slider.max = "100";
    this.slider.step = "5";
    this.slider.setAttribute("aria-label", "Volume");
    this.slider.value = String(Math.round(sound.volume * 100));
    this.percent = document.createElement("span");
    this.percent.className = "volume-percent";
    panel.append(this.slider, this.percent);
    box.append(button, panel);

    this.slider.addEventListener("input", () => {
      this.sound.setVolume(Number(this.slider.value) / 100);
      if (this.sound.volume > 0 && !this.sound.enabled) this.sound.toggle(); // dragging up turns the sound on
      this.render();
    });
    // the arrow keys on the slider must not steer the snake
    this.slider.addEventListener("keydown", e => e.stopPropagation());
    this.render();
  }

  toggle() {
    if (this.sound.volume <= 0) {
      // the volume was dragged down to 0: a click turns the sound on again at half volume
      this.sound.setVolume(0.5);
      this.slider.value = "50";
      if (!this.sound.enabled) this.sound.toggle();
    } else {
      this.sound.toggle();
    }
    this.render();
  }

  render() {
    const on = this.sound.enabled && this.sound.volume > 0;
    this.button.textContent = on ? (this.sound.volume < 0.5 ? "🔉" : "🔊") : "🔇";
    this.percent.textContent = this.sound.enabled ? `${Math.round(this.sound.volume * 100)}%` : "Off";
    this.slider.style.setProperty("--fill", `${this.sound.enabled ? this.sound.volume * 100 : 0}%`);
    if (this.pauseButton) this.pauseButton.textContent = on ? `${this.button.textContent} Sound: On` : "🔇 Sound: Off";
  }
}

// The screens (menu, game, game over), the settings and the pop-ups
class Menu {
  constructor() {
    this.screens = {
      menu: document.getElementById("menu-screen"),
      game: document.getElementById("game-screen"),
      gameover: document.getElementById("gameover-screen"),
    };
    this.nameInput = document.getElementById("player-name");
    // the name is remembered in the browser, so it stays even if the page reloads
    try {
      this.nameInput.value = localStorage.getItem(NAME_KEY) || "";
    } catch (e) {
      // localStorage unavailable: the field just starts empty
    }
    // the red ring disappears as soon as you type something, and the name is saved
    this.nameInput.addEventListener("input", () => {
      this.nameInput.classList.remove("name-missing");
      try {
        localStorage.setItem(NAME_KEY, this.nameInput.value.trim());
      } catch (e) {
        // localStorage unavailable: the name only lasts until the page is closed
      }
    });
    this.wallsToggle = document.getElementById("walls-toggle");
    this.finalScoreEl = document.getElementById("final-score");
    this.finalFruitsEl = document.getElementById("final-fruits");
    this.finalComboEl = document.getElementById("final-combo");
    this.finalStatsEl = document.getElementById("final-stats");
    this.finalDetailsEl = document.getElementById("final-details");
    this.pauseMenuEl = document.getElementById("pause-menu");

    this.bindOptionRows();
    this.bindModals();
    this.renderRuleIcons();
  }

  // Draws the pictures in the rules with the same sprites as the game
  renderRuleIcons() {
    document.querySelectorAll("canvas[data-sprite]").forEach(canvas => {
      const c = canvas.getContext("2d");
      const type = canvas.dataset.sprite;
      c.save();
      if (type === "bird") {
        c.scale(1.2, 1.2);
        Sprites.bird(c, "red", 15, 12);
      } else if (type === "combo") {
        c.scale(1.9, 1.9);
        c.fillStyle = "#4ecca3";
        c.beginPath();
        c.arc(10.5, 10.5, 8, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = "#1a1a2e";
        c.font = `bold 9px ${UI_FONT}`;
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.fillText("x4", 10.5, 11);
      } else {
        c.scale(1.9, 1.9);
        Sprites.fruit(c, type, 10.5, 10);
      }
      c.restore();
    });
  }

  // ---- Screens ----
  showScreen(name) {
    Object.values(this.screens).forEach(s => s.classList.add("hidden"));
    this.screens[name].classList.remove("hidden");
  }

  showMenu() {
    document.body.classList.remove("in-game");
    this.showPauseMenu(false);
    this.showScreen("menu");
  }

  // During the game only the board is shown, not the page title
  showGame() {
    this.showScreen("game");
    document.body.classList.add("in-game");
  }

  // The pause menu on top of the board: Resume or go back to the main menu
  showPauseMenu(show) {
    this.pauseMenuEl.classList.toggle("hidden", !show);
    if (show) {
      // always open on the main buttons, not on Video Settings
      document.getElementById("pause-main").classList.remove("hidden");
      document.getElementById("pause-video").classList.add("hidden");
      document.getElementById("resume-btn").focus();
    }
  }

  showGameOver(stats) {
    this.finalScoreEl.textContent = stats.score;
    this.finalFruitsEl.textContent = stats.fruits;
    this.finalComboEl.textContent = stats.combo;
    ScoreboardView.fillStats(this.finalStatsEl, stats);
    ScoreboardView.fillDetails(this.finalDetailsEl, stats);
    document.body.classList.remove("in-game");
    this.showScreen("gameover");
    this.gameOverAt = performance.now();
  }

  // Your place on the game over screen, e.g. "#37 on Most Points · Today", or nothing if the game is not on a list
  // personal is where it placed among your own games ({ periodIndex, rank }): a top 5 there gives a silver badge
  showPlacement(placement, personal = null) {
    const badge = document.getElementById("final-pb");
    badge.classList.toggle("hidden", !personal);
    if (personal) badge.textContent = `★ ${Scoreboard.recordText(personal.periodIndex, personal.rank, true)} ★`;
    const el = document.getElementById("final-place");
    el.replaceChildren();
    el.classList.toggle("hidden", !placement);
    if (!placement) return;
    const rank = document.createElement("b");
    rank.textContent = `#${placement.rank}`;
    const where = document.createElement("span");
    where.textContent = ` on ${Scoreboard.BOARDS[placement.boardIndex].title} · ${Scoreboard.PERIODS[placement.periodIndex].label}`;
    const view = document.createElement("span");
    view.className = "final-place-view";
    view.textContent = "View ›";
    el.append(rank, where, view);
  }

  // The window with everything about one game from the leaderboard
  showGameDetails(entry) {
    document.getElementById("detail-title").textContent = ScoreboardView.capitalize(entry.name);
    const where = (entry.mobile ? "📱 Mobile" : "💻 Desktop") + (entry.mode === "birdrush" ? " · Birdrush" : "");
    document.getElementById("detail-when").textContent = entry.created > 0
      ? `${where} · Ended ${ScoreboardView.formatWhen(entry.created)}`
      : where;
    ScoreboardView.fillStats(document.getElementById("detail-numbers"), entry, true);
    ScoreboardView.fillDetails(document.getElementById("detail-body"), entry);
    this.setModal("game-modal", true);
  }

  // The game over screen is showing, no pop-up is open, and it has been up for a moment,
  // so a key press from right before you died does not start a new game right away
  get canRestartByKey() {
    const shown = !document.getElementById("gameover-screen").classList.contains("hidden");
    const modalOpen = document.querySelector(".modal:not(.hidden)");
    return shown && !modalOpen && performance.now() - this.gameOverAt > RESTART_KEY_DELAY_MS;
  }

  // ---- Settings ----
  // The value of the checked box in a row
  groupValue(group) {
    return document.querySelector(`[data-group="${group}"] input:checked`).value;
  }

  // Reads all settings. Without a name, the name field gets focus and a red ring that shakes, and null is returned
  readSettings() {
    const name = this.nameInput.value.trim();
    if (!name) {
      this.nameInput.classList.remove("name-missing");
      void this.nameInput.offsetWidth; // so the shake restarts on every click
      this.nameInput.classList.add("name-missing");
      this.nameInput.focus();
      return null;
    }
    return {
      name,
      walls: this.wallsToggle.checked,
      snakeType: this.groupValue("snake-type"),
      isFemale: this.groupValue("snake-gender") === "female",
      theme: this.groupValue("board-theme"),
      difficulty: this.groupValue("difficulty"),
      powerupsOn: this.groupValue("powerups-mode") === "on",
      mode: this.groupValue("game-mode"),
    };
  }

  // One choice per row: checking a box unchecks the others in the same row.
  // You cannot uncheck the last one, so one is always selected
  bindOptionRows() {
    document.querySelectorAll("[data-group]").forEach(row => {
      row.addEventListener("change", (e) => {
        if (!e.target.checked) {
          e.target.checked = true;
          return;
        }
        row.querySelectorAll("input[type='checkbox']").forEach(box => {
          if (box !== e.target) box.checked = false;
        });
      });
    });
  }

  // ---- Pop-ups (rules, settings, top 100 and more) ----
  // Opened with buttons, closed with Close, a click outside or Esc
  setModal(id, show) {
    document.getElementById(id).classList.toggle("hidden", !show);
  }

  bindModals() {
    document.querySelectorAll("[data-open]").forEach(btn => {
      btn.addEventListener("click", () => this.setModal(btn.dataset.open, true));
    });
    document.querySelectorAll("[data-close]").forEach(btn => {
      btn.addEventListener("click", () => this.setModal(btn.dataset.close, false));
    });
    document.querySelectorAll(".modal").forEach(modal => {
      modal.addEventListener("click", (e) => {
        if (e.target === modal) modal.classList.add("hidden");
      });
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") document.querySelectorAll(".modal").forEach(m => m.classList.add("hidden"));
    });
  }

  // ---- Buttons ----
  // Start Game, Play Again and Enter in the name field all start a game
  onStart(handler) {
    document.getElementById("start-btn").addEventListener("click", handler);
    document.getElementById("restart-btn").addEventListener("click", handler);
    this.nameInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") handler();
    });
  }

  // Main Menu on the game over screen and in the pause menu
  onBackToMenu(handler) {
    document.getElementById("menu-btn").addEventListener("click", handler);
    document.getElementById("quit-btn").addEventListener("click", handler);
  }

  // Resume in the pause menu
  onResume(handler) {
    document.getElementById("resume-btn").addEventListener("click", handler);
  }
}
