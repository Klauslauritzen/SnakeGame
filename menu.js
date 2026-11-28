// ---- Menu og top-lister: skærme, indstillinger, pop-ups, lyd-ikon og visning af listerne ----

// Viser den valgte top-liste i alle bokse: den korte (top 5) i menuen og på game over-skærmen,
// og den fulde (top 100) i pop-up'en, hvor man også kan søge på navn
class ScoreboardView {
  // Sekunder som m:ss
  static formatTime(seconds) {
    const m = Math.floor(seconds / 60);
    const s = String(seconds % 60).padStart(2, "0");
    return `${m}:${s}`;
  }

  // Tidspunktet et spil sluttede, fx "28/11 kl. 14:32". Er det et andet år, kommer året med
  static formatWhen(ms) {
    const d = new Date(ms);
    const pad = n => String(n).padStart(2, "0");
    const year = d.getFullYear() === new Date().getFullYear() ? "" : `/${d.getFullYear()}`;
    return `${d.getDate()}/${d.getMonth() + 1}${year} kl. ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  // Detaljerne om et spil: slangens længde og en lille tegning af hver power-up med antal.
  // Bruges på game over-skærmen og i vinduet, der åbnes, når man klikker på et spil i top-listen
  // Et lille ikon (22 x 22) til en stat. Frugter, fugle og power-ups bruger spillets egne tegninger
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
      // en lille grøn slange i en bue med hoved og øje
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
      c.font = "bold 9px 'Courier New', monospace";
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

  // Ét felt i et gitter: ikon og tekst. dim gør det svagt (fx en power-up man ikke fik)
  static statItem(kind, text, dim = false) {
    const item = document.createElement("span");
    item.className = dim ? "details-pu details-none" : "details-pu";
    const label = document.createElement("span");
    label.textContent = text;
    item.append(ScoreboardView.statIcon(kind), label);
    return item;
  }

  // Tallene for et spil med ikoner i tre kolonner. withMain tager point og frugter med (de står allerede øverst på game over)
  static fillStats(el, entry, withMain = false) {
    el.replaceChildren();
    const rush = entry.mode === "birdrush";
    const items = [];
    if (withMain) items.push(["score", `${entry.score} point`]);
    if (withMain && !rush) items.push(["fruits", `${entry.fruits} frugter`]);
    items.push(["combo", `${entry.combo} combo`]);
    items.push(["time", ScoreboardView.formatTime(entry.time)]);
    items.push(["birds", `${entry.birds} fugle`]);
    if (!rush) items.push(["powerups", `${entry.powerups} power-ups`]);
    if (!rush) items.push(["specials", `${entry.specials} special`]);
    if (entry.max_length != null) {
      items.push(["length", `Længst ${entry.max_length}`]);
      items.push(["length", `Til sidst ${entry.end_length}`]);
    }
    const grid = document.createElement("div");
    grid.className = "details-grid";
    items.forEach(([kind, text]) => grid.appendChild(ScoreboardView.statItem(kind, text)));
    el.appendChild(grid);
  }

  static fillDetails(el, entry) {
    el.replaceChildren();
    if (entry.mode === "birdrush") return; // Birdrush har kun stjernen
    if (entry.powerup_counts == null) {
      const none = document.createElement("p");
      none.className = "details-lengths";
      none.textContent = "Power-ups blev ikke gemt for dette spil";
      el.appendChild(none);
      return;
    }
    const list = document.createElement("div");
    list.className = "details-grid details-powerups";
    POWERUP_TYPES.forEach(type => {
      const n = entry.powerup_counts[type] || 0;
      const item = ScoreboardView.statItem(type, `${POWERUP_LABELS[type]} ${n}`, n === 0);
      item.title = POWERUP_LABELS[type];
      list.appendChild(item);
    });
    el.appendChild(list);
  }

  // Stort forbogstav i hvert ord i et navn: "klaus lauritzen" bliver til "Klaus Lauritzen".
  // Resten af bogstaverne beholdes, som de er skrevet. Kun visningen ændres, ikke det gemte navn
  static capitalize(name) {
    return name.replace(/(^|\s)(\S)/g, (match, space, letter) => space + letter.toUpperCase());
  }

  // Tallene i en post, delt i to linjer: den vigtigste (point, frugter og længste combo) og resten.
  // key er navnet på tallet, så det tal listen er sorteret efter, kan fremhæves
  static parts(entry) {
    return {
      // Birdrush har ingen frugter, så der står fuglene på frugternes plads
      main: [
        { key: "score", text: `${entry.score} point` },
        entry.mode === "birdrush"
          ? { key: "birds", text: `${entry.birds} fugle` }
          : { key: "fruits", text: `${entry.fruits} frugter` },
        { key: "combo", text: `combo: ${entry.combo}` },
      ],
      sub: [
        { key: "time", text: ScoreboardView.formatTime(entry.time) },
        ...(entry.mode === "birdrush" ? [] : [{ key: "birds", text: `${entry.birds} fugle` }]),
        { key: "powerups", text: `${entry.powerups} power-ups` },
        { key: "specials", text: `${entry.specials} special frugter` },
        ...(entry.created > 0 ? [{ key: "created", text: ScoreboardView.formatWhen(entry.created) }] : []),
      ],
    };
  }

  // De to linjer som almindelig tekst
  static describe(entry) {
    const { main, sub } = ScoreboardView.parts(entry);
    const join = list => list.map(p => p.text).join(" · ");
    return [join(main), join(sub)];
  }

  // Fylder en linje med tallene, hver for sig, så det valgte tal (hotKey) kan fremhæves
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

  // Fanerne øverst i listen viser, hvilken side man er på: den valgte har grøn baggrund og fed skrift.
  // Man kan klikke på en fane for at gå direkte til siden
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

  // Under overskriften: kontakten mellem computerens og telefonens top-liste (den valgte er grøn)
  // og en liste til at vælge periode: i dag, denne uge, denne måned eller altid
  renderDevice(navEl, scoreboard) {
    if (!navEl) return;
    let device = navEl.querySelector(".board-device");
    let period = navEl.querySelector(".board-period");
    if (!device) {
      const controls = document.createElement("div");
      controls.className = "board-controls";
      period = document.createElement("select");
      period.className = "board-period";
      period.setAttribute("aria-label", "Periode");
      Scoreboard.PERIODS.forEach((p, i) => period.add(new Option(p.label, String(i))));
      device = document.createElement("div");
      device.className = "board-device";
      device.setAttribute("role", "group");
      device.setAttribute("aria-label", "Top-liste for computer eller telefon");
      [["false", "💻", "Computer"], ["true", "📱", "Telefon"]].forEach(([value, icon, label]) => {
        const btn = document.createElement("button");
        btn.dataset.mobile = value;
        btn.title = `Top-listen for ${label.toLowerCase()}`;
        btn.textContent = `${icon} `;
        const text = document.createElement("span");
        text.className = "device-label"; // skjules på smalle skærme, hvor kun ikonet står
        text.textContent = label;
        btn.appendChild(text);
        device.appendChild(btn);
      });
      controls.appendChild(device);
      controls.appendChild(period);
      navEl.appendChild(controls);
    }
    period.value = String(scoreboard.periodIndex);
    device.querySelectorAll("button").forEach(btn => {
      const active = (btn.dataset.mobile === "true") === scoreboard.mobile;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
  }

  // Bruger textContent, så navne ikke kan indsætte HTML
  render(scoreboard) {
    const board = scoreboard.board;
    document.querySelectorAll(".scoreboard").forEach(root => {
      const limit = Number(root.dataset.limit) || SCOREBOARD_SIZE;
      const filterInput = root.querySelector(".board-filter");
      const filter = filterInput ? filterInput.value : "";
      const entries = scoreboard.topFor(board, limit, filter);

      root.querySelector(".board-title").textContent = scoreboard.mode === "birdrush" ? `Birdrush: ${board.title.toLowerCase()}` : board.title;
      this.renderDevice(root.querySelector(".board-nav"), scoreboard);
      this.renderTabs(root.querySelector(".board-tabs"), scoreboard);
      const list = root.querySelector(".board-list");
      list.replaceChildren();

      if (entries.length === 0) {
        const li = document.createElement("li");
        li.textContent = filter.trim() ? "Ingen spil matcher" : "Ingen endnu";
        list.appendChild(li);
        return;
      }

      entries.forEach(entry => {
        const li = document.createElement("li");
        // det spil man lige har spillet, får en anden baggrund
        li.className = entry === scoreboard.lastEntry ? "lb-current lb-click" : "lb-click";
        // klik (eller Enter) på et spil viser detaljerne om det
        li.tabIndex = 0;
        li.title = "Se detaljer om spillet";
        li.addEventListener("click", () => this.onSelect && this.onSelect(entry));
        li.addEventListener("keydown", e => {
          if (e.key === "Enter" && this.onSelect) {
            e.stopPropagation();
            this.onSelect(entry);
          }
        });
        // øverste linje: navn til venstre, og point, frugter og combo til højre
        const row = document.createElement("div");
        row.className = "lb-row";
        const name = document.createElement("span");
        name.className = "lb-name";
        name.textContent = ScoreboardView.capitalize(entry.name);
        row.appendChild(name);
        // det tal listen er sorteret efter, bliver fremhævet
        const { main: mainParts, sub: subParts } = ScoreboardView.parts(entry);
        const main = document.createElement("span");
        main.className = "lb-main";
        ScoreboardView.fillLine(main, mainParts, board.stat);
        row.appendChild(main);
        li.appendChild(row);
        const sub = document.createElement("span");
        sub.className = "lb-sub";
        ScoreboardView.fillLine(sub, subParts, board.stat);
        li.appendChild(sub);
        list.appendChild(li);
      });
    });
    this.scrollToCurrent();
  }

  // Ruller den fulde liste, så det spil man lige har spillet, står midt i billedet, hvis det er med på listen.
  // Kaldes også, når vinduet åbnes, for der er listen skjult, mens den bygges
  scrollToCurrent() {
    document.querySelectorAll(".scoreboard").forEach(root => {
      const list = root.querySelector(".board-list");
      const current = list && list.querySelector(".lb-current");
      if (!current || list.scrollHeight <= list.clientHeight) return;
      list.scrollTop = current.offsetTop - (list.clientHeight - current.offsetHeight) / 2;
    });
  }
}

// Lyd-ikonet i hjørnet, som altid er synligt
class SoundButton {
  constructor(sound, button) {
    this.sound = sound;
    this.button = button;
    button.addEventListener("click", () => this.toggle());
    this.render();
  }

  toggle() {
    this.sound.toggle();
    this.render();
  }

  render() {
    this.button.textContent = this.sound.enabled ? "🔊" : "🔇";
  }
}

// Skærmene (menu, spil, game over), indstillingerne og pop-up'erne
class Menu {
  constructor() {
    this.screens = {
      menu: document.getElementById("menu-screen"),
      game: document.getElementById("game-screen"),
      gameover: document.getElementById("gameover-screen"),
    };
    this.nameInput = document.getElementById("player-name");
    // den røde ring forsvinder, så snart man skriver noget
    this.nameInput.addEventListener("input", () => this.nameInput.classList.remove("name-missing"));
    this.wallsToggle = document.getElementById("walls-toggle");
    this.finalScoreEl = document.getElementById("final-score");
    this.finalFruitsEl = document.getElementById("final-fruits");
    this.finalStatsEl = document.getElementById("final-stats");
    this.finalDetailsEl = document.getElementById("final-details");

    this.bindOptionRows();
    this.bindModals();
    this.renderRuleIcons();
  }

  // Tegner billederne i regelbogen med de samme tegninger, som bruges i spillet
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
        c.fillStyle = BONUS_FRUITS.combo ? BONUS_FRUITS.combo.color : "#4ecca3";
        c.beginPath();
        c.arc(10.5, 10.5, 8, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = "#1a1a2e";
        c.font = "bold 9px 'Courier New', monospace";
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

  // ---- Skærme ----
  showScreen(name) {
    Object.values(this.screens).forEach(s => s.classList.add("hidden"));
    this.screens[name].classList.remove("hidden");
  }

  showMenu() {
    document.body.classList.remove("in-game");
    this.showScreen("menu");
  }

  // Under spillet vises kun banen, ikke sidens overskrift
  showGame() {
    this.showScreen("game");
    document.body.classList.add("in-game");
  }

  showGameOver(stats) {
    this.finalScoreEl.textContent = stats.score;
    this.finalFruitsEl.textContent = stats.fruits;
    ScoreboardView.fillStats(this.finalStatsEl, stats);
    ScoreboardView.fillDetails(this.finalDetailsEl, stats);
    document.body.classList.remove("in-game");
    this.showScreen("gameover");
    this.gameOverAt = performance.now();
  }

  // Vinduet med alt om ét spil fra top-listen
  showGameDetails(entry) {
    document.getElementById("detail-title").textContent = ScoreboardView.capitalize(entry.name);
    const where = (entry.mobile ? "📱 Telefon" : "💻 Computer") + (entry.mode === "birdrush" ? " · Birdrush" : "");
    document.getElementById("detail-when").textContent = entry.created > 0
      ? `${where} · sluttede ${ScoreboardView.formatWhen(entry.created)}`
      : where;
    ScoreboardView.fillStats(document.getElementById("detail-numbers"), entry, true);
    ScoreboardView.fillDetails(document.getElementById("detail-body"), entry);
    this.setModal("game-modal", true);
  }

  // Game over-skærmen er fremme, ingen pop-up er åben, og den har stået lidt,
  // så et tastetryk fra lige før man døde, ikke starter et nyt spil med det samme
  get canRestartByKey() {
    const shown = !document.getElementById("gameover-screen").classList.contains("hidden");
    const modalOpen = document.querySelector(".modal:not(.hidden)");
    return shown && !modalOpen && performance.now() - this.gameOverAt > RESTART_KEY_DELAY_MS;
  }

  // ---- Indstillinger ----
  // Værdien for det flueben der er sat i en række
  groupValue(group) {
    return document.querySelector(`[data-group="${group}"] input:checked`).value;
  }

  // Læser alle indstillinger. Uden navn får navnefeltet fokus og en rød ring, der ryster, og der returneres null
  readSettings() {
    const name = this.nameInput.value.trim();
    if (!name) {
      this.nameInput.classList.remove("name-missing");
      void this.nameInput.offsetWidth; // så rystelsen starter forfra ved hvert klik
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

  // Én markering pr. række: klik på en flueben fjerner de andre i samme række.
  // Man kan ikke fjerne den sidste, så der altid er én valgt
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

  // ---- Pop-ups (regler, indstillinger og top 100) ----
  // Åbnes med knapper, lukkes med Luk, klik udenfor eller Esc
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

  // ---- Knapper ----
  // Start spil, Spil igen og Enter i navnefeltet starter alle et spil
  onStart(handler) {
    document.getElementById("start-btn").addEventListener("click", handler);
    document.getElementById("restart-btn").addEventListener("click", handler);
    this.nameInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") handler();
    });
  }

  onBackToMenu(handler) {
    document.getElementById("menu-btn").addEventListener("click", handler);
  }
}
