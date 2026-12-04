// ---- Startup: puts the parts together and binds buttons and keys ----
// The game itself lives in Game (game.js). The rest:
//   config.js     constants              sound.js      sound
//   score.js      points and combo       scoreboard.js the leaderboards
//   snake.js      the snake              birds.js      birds
//   powerups.js   power-ups              effects.js    particles and floating text
//   sprites.js    fruits and birds       renderer.js   drawing the board
//   hud.js        panels above the board menu.js       screens, settings and pop-ups
//   fireworks.js  fireworks              achievements.js  goals per game (saved only in the browser)
//   video.js      board size (Video Settings in the pause menu)
//   rules.js      How To Play: more info when you click a card
//   fit.js        the menu and game over screen shrink to fit a low window or phone
// The files are loaded in the order index.html lists them.

const sound = new Sound();
const scoreboard = new Scoreboard();
const menu = new Menu();
const videoSettings = new VideoSettings(); // board size, chosen under Video Settings in the pause menu
const rulesView = new RulesView(); // How To Play: click a card to read more
const fitToScreen = new FitToScreen(); // the menu and game over screen always fit in the window
const scoreboardView = new ScoreboardView();
const soundButton = new SoundButton(sound, document.getElementById("sound-btn"));

const game = new Game(
  {
    menu,
    scoreboardView,
    hud: new Hud(),
    comboMeter: new ComboMeter(),
    fireworks: new Fireworks(document.getElementById("fireworks"), sound),
    statusRow: new StatusRow(),
    bonusPanel: new BonusPanel(),
    renderer: new Renderer(document.getElementById("game-canvas")),
    achievementsView: new AchievementsView(new Achievements()),
  },
  sound,
  scoreboard
);

// ---- Buttons ----
function startGame() {
  const settings = menu.readSettings();
  if (settings) game.start(settings);
}
menu.onStart(startGame);

// Main Menu: from the game over screen, or from the pause menu (the game ends without being saved)
menu.onBackToMenu(() => {
  game.quit();
  menu.showMenu();
  scoreboardView.render(scoreboard);
  scoreboard.refresh(); // other players' new games are included
});
menu.onResume(() => game.togglePause());

// Pause by itself when the game is not in front: another tab, another program, or a window that pops up
document.addEventListener("visibilitychange", () => {
  if (document.hidden) game.autoPause();
});
window.addEventListener("blur", () => game.autoPause());

// the leaderboard tabs switch leaderboard, and the search field filters the full list
document.addEventListener("click", (e) => {
  // when the top 100 opens, the list scrolls to the game you just played
  if (e.target.closest(".board-more, #final-place")) scoreboardView.scrollToCurrent();
  // the switch toggles between the desktop and mobile leaderboard
  const deviceBtn = e.target.closest(".board-device button");
  if (deviceBtn) {
    scoreboard.setDevice(deviceBtn.dataset.mobile === "true");
    scoreboardView.render(scoreboard);
    return;
  }
  const tab = e.target.closest(".board-tab");
  if (!tab) return;
  scoreboard.setBoard(Number(tab.dataset.board));
  scoreboardView.render(scoreboard);
});
document.addEventListener("input", (e) => {
  if (e.target.matches(".board-filter")) scoreboardView.render(scoreboard);
});
// the period dropdown (today, this week, this month or all time) and Public or Personal
document.addEventListener("change", (e) => {
  if (e.target.matches(".board-period")) scoreboard.setPeriod(Number(e.target.value));
  else if (e.target.matches(".board-scope")) scoreboard.setPersonal(e.target.value === "personal");
  else return;
  scoreboardView.render(scoreboard);
  // Personal: fetch your own games again (the name may have changed)
  if (scoreboard.personal) scoreboard.refreshPersonal();
});

// Secret button: a click on the "Snake!" title launches fireworks, like for 1st place.
// Hold Shift for the short show, like for 2nd-5th place
const secretFireworks = (e) => game.ui.fireworks.start(e.shiftKey ? 2 : 1);
document.getElementById("game-title").addEventListener("click", secretFireworks);

// ---- Keys ----
document.addEventListener("keydown", (e) => {
  // M toggles the sound (not while typing a name)
  if (e.key.toLowerCase() === "m" && e.target.tagName !== "INPUT") {
    soundButton.toggle();
    return;
  }

  // Space or Enter on the game over screen starts a new game with the same name and settings
  if ((e.code === "Space" || e.key === "Enter") && !e.repeat && menu.canRestartByKey) {
    e.preventDefault(); // otherwise Enter also presses the focused button
    startGame();
    return;
  }

  // Space or Esc pauses the game and opens the pause menu (and closes it again)
  if (e.code === "Space" || e.key === "Escape") {
    if (game.isRunning && !game.waitingForStart) {
      e.preventDefault();
      game.togglePause();
    }
    return;
  }

  const dir = KEY_DIRECTIONS[e.key];
  if (!dir || !game.isRunning) return;
  e.preventDefault();
  game.steer(dir);
});

// ---- Mobile: arrow buttons and swipe ----
// The buttons react on pointerdown, so the snake turns the moment the finger lands
document.querySelectorAll(".pad[data-dir]").forEach(btn => {
  btn.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    if (game.isRunning) game.steer(btn.dataset.dir);
  });
});
document.getElementById("pause-btn").addEventListener("pointerdown", (e) => {
  e.preventDefault();
  game.togglePause();
});

// Swipe on the board: once the finger has moved SWIPE_MIN_PX, the snake turns that way.
// The starting point moves along, so you can swipe several times without lifting the finger
const canvas = document.getElementById("game-canvas");
let swipeStart = null;
canvas.addEventListener("pointerdown", (e) => {
  swipeStart = { x: e.clientX, y: e.clientY };
});
canvas.addEventListener("pointermove", (e) => {
  if (!swipeStart || !game.isRunning) return;
  const dx = e.clientX - swipeStart.x;
  const dy = e.clientY - swipeStart.y;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_MIN_PX) return;
  const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "RIGHT" : "LEFT") : (dy > 0 ? "DOWN" : "UP");
  game.steer(dir);
  swipeStart = { x: e.clientX, y: e.clientY };
});
["pointerup", "pointercancel", "pointerleave"].forEach(type =>
  canvas.addEventListener(type, () => { swipeStart = null; })
);

// ---- Render loop: draws at the screen's refresh rate, so particles move smoothly ----
let lastFrameTime = 0;
function frame(now) {
  const dt = Math.min(50, now - lastFrameTime);
  lastFrameTime = now;
  game.frame(dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

scoreboardView.render(scoreboard);

// The shared leaderboard is fetched at startup, and the leaderboards are redrawn every time it has loaded
scoreboard.onChange = () => scoreboardView.render(scoreboard);

// The achievements window is drawn every time it opens, so the numbers are fresh
document.querySelectorAll('[data-open="achievements-modal"]').forEach(btn => {
  btn.addEventListener("click", () => game.ui.achievementsView.render());
});

// When you pick a game mode in the menu, the leaderboards show that mode
document.querySelector('[data-group="game-mode"]').addEventListener("change", () => {
  scoreboard.setMode(menu.groupValue("game-mode"));
  scoreboardView.render(scoreboard);
});
scoreboardView.onSelect = entry => menu.showGameDetails(entry);
scoreboard.refresh();
