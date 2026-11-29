// ---- Video settings on a computer, chosen in the pause menu ----
// Board size: a share between the old board (400 px) and the biggest that fits the screen.
// It is set as the CSS variable --board-share, which style.css uses to work out the board size.
// Scoreboard: where the score panel sits, above the board or to its left or right (a class on <body>)
class VideoSettings {
  constructor() {
    this.sizeIndex = VideoSettings.load(BOARD_SIZE_KEY, BOARD_SIZES.length, DEFAULT_BOARD_SIZE);
    this.placeIndex = VideoSettings.load(SCORE_PLACE_KEY, SCORE_PLACES.length, 0);

    this.mainEl = document.getElementById("pause-main");
    this.videoEl = document.getElementById("pause-video");
    this.sizeButtons = VideoSettings.makeButtons(document.getElementById("board-sizes"), BOARD_SIZES, i => this.setSize(i));
    this.placeButtons = VideoSettings.makeButtons(document.getElementById("score-places"), SCORE_PLACES, i => this.setPlace(i));
    document.getElementById("video-btn").addEventListener("click", () => this.show(true));
    document.getElementById("video-back-btn").addEventListener("click", () => this.show(false));
    this.apply();
  }

  // A saved choice (a number), or the default if nothing valid is saved
  static load(key, count, fallback) {
    try {
      const raw = localStorage.getItem(key);
      const saved = Number(raw);
      if (raw !== null && Number.isInteger(saved) && saved >= 0 && saved < count) return saved;
    } catch (e) {
      // localStorage unavailable: the choice only lasts until the page is closed
    }
    return fallback;
  }

  static save(key, value) {
    try {
      localStorage.setItem(key, String(value));
    } catch (e) {
      // not saved, but it still works until the page is closed
    }
  }

  static makeButtons(parent, options, onPick) {
    return options.map((option, i) => {
      const button = document.createElement("button");
      button.textContent = option.name;
      button.addEventListener("click", () => onPick(i));
      parent.appendChild(button);
      return button;
    });
  }

  setSize(i) {
    this.sizeIndex = i;
    VideoSettings.save(BOARD_SIZE_KEY, i);
    this.apply();
  }

  setPlace(i) {
    this.placeIndex = i;
    VideoSettings.save(SCORE_PLACE_KEY, i);
    this.apply();
  }

  apply() {
    document.documentElement.style.setProperty("--board-share", BOARD_SIZES[this.sizeIndex].share);
    this.sizeButtons.forEach((button, i) => button.classList.toggle("active", i === this.sizeIndex));
    SCORE_PLACES.forEach((place, i) => document.body.classList.toggle(`panel-${place.value}`, i === this.placeIndex));
    this.placeButtons.forEach((button, i) => button.classList.toggle("active", i === this.placeIndex));
  }

  // Switches the pause menu between its main buttons and the video settings
  show(video) {
    this.mainEl.classList.toggle("hidden", video);
    this.videoEl.classList.toggle("hidden", !video);
    if (video) this.sizeButtons[this.sizeIndex].focus();
  }
}
