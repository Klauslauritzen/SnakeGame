// ---- Video settings: the board size on a computer, chosen in the pause menu ----
// The size is a share between the old board (400 px) and the biggest that fits the screen.
// It is set as the CSS variable --board-share, which style.css uses to work out the board size
class VideoSettings {
  constructor() {
    this.sizeIndex = DEFAULT_BOARD_SIZE; // unless the player has picked a size before
    try {
      const saved = Number(localStorage.getItem(BOARD_SIZE_KEY));
      if (localStorage.getItem(BOARD_SIZE_KEY) !== null && BOARD_SIZES[saved]) this.sizeIndex = saved;
    } catch (e) {
      // localStorage unavailable: the choice only lasts until the page is closed
    }

    this.mainEl = document.getElementById("pause-main");
    this.videoEl = document.getElementById("pause-video");
    this.sizesEl = document.getElementById("board-sizes");
    this.buttons = BOARD_SIZES.map((size, i) => {
      const button = document.createElement("button");
      button.textContent = size.name;
      button.addEventListener("click", () => this.setSize(i));
      this.sizesEl.appendChild(button);
      return button;
    });
    document.getElementById("video-btn").addEventListener("click", () => this.show(true));
    document.getElementById("video-back-btn").addEventListener("click", () => this.show(false));
    this.apply();
  }

  setSize(i) {
    this.sizeIndex = i;
    try {
      localStorage.setItem(BOARD_SIZE_KEY, String(i));
    } catch (e) {
      // not saved, but it still works until the page is closed
    }
    this.apply();
  }

  apply() {
    document.documentElement.style.setProperty("--board-share", BOARD_SIZES[this.sizeIndex].share);
    this.buttons.forEach((button, i) => button.classList.toggle("active", i === this.sizeIndex));
  }

  // Switches the pause menu between its main buttons and the video settings
  show(video) {
    this.mainEl.classList.toggle("hidden", video);
    this.videoEl.classList.toggle("hidden", !video);
    if (video) this.buttons[this.sizeIndex].focus();
  }
}
