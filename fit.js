// ---- The menu and the game over screen always fit in the window ----
// Phones have very different heights (and the browser's address bar takes up some of it),
// and a computer window can be low. If the menu (or the game over screen) is taller than the free space,
// it is scaled down a little, so it always fits without scrolling. When there is room, nothing changes
const FIT_SCREENS = ["menu-screen", "gameover-screen"];
const FIT_MIN_SCALE = 0.7;  // never smaller than this, so the text can still be read
const FIT_MARGIN = 8;       // px of free space kept under the box

class FitToScreen {
  constructor() {
    this.update = this.update.bind(this);
    window.addEventListener("resize", this.update);
    // measured again every time a screen changes size: when it is shown, and when its content changes
    // (the leaderboard arrives from the internet a moment later, and the game over screen can get a new achievement)
    const observer = new ResizeObserver(() => this.update());
    FIT_SCREENS.forEach(id => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });
    this.update();
  }

  update() {
    FIT_SCREENS.forEach(id => {
      const el = document.getElementById(id);
      if (!el) return;
      el.style.zoom = ""; // measure the real size first
      if (el.classList.contains("hidden")) return;
      // the space from the top of the box to the bottom of the window. When the page is centered
      // and too tall, the box starts near the top, so this is the room it really has
      const top = el.getBoundingClientRect().top + window.scrollY;
      const free = window.innerHeight - top - FIT_MARGIN;
      const height = el.getBoundingClientRect().height;
      if (height > free) el.style.zoom = String(Math.max(FIT_MIN_SCALE, free / height));
    });
  }
}
