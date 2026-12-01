// ---- The menu and the game over screen always fit in the window, and grow on big screens ----
// Phones have very different heights (and the browser's address bar takes up some of it),
// and a computer window can be low. If the menu (or the game over screen) is taller than the free space,
// it is scaled down a little, so it always fits without scrolling. When there is room, nothing changes
const FIT_SCREENS = ["menu-screen", "gameover-screen"];
const FIT_MIN_SCALE = 0.7;  // never smaller than this, so the text can still be read
// On big screens (at least this tall) the menu grows to fill more of the screen, up to FIT_MAX_SCALE
const FIT_BIG_SCREEN = 1100;
const FIT_MAX_SCALE = 1.6;
const FIT_TITLE_ROOM = 170;  // px for the title, the corner buttons and the space around the box when it grows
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
      const box = el.getBoundingClientRect();
      // how much the whole page is taller than the window. The space under the box (the page's own padding)
      // also counts, otherwise the page could still scroll a few pixels on a phone
      const overflow = document.documentElement.scrollHeight - window.innerHeight;
      if (box.height > free || overflow > 0) {
        const room = Math.min(free, box.height - overflow - 1);
        el.style.zoom = String(Math.max(FIT_MIN_SCALE, room / box.height));
      } else if (window.innerHeight >= FIT_BIG_SCREEN) {
        // a big screen: grow, but leave room for the title above and never get wider than the window.
        // (The box is centered, so its own top says little about the room it would have)
        const room = window.innerHeight - FIT_TITLE_ROOM;
        const grow = Math.min(FIT_MAX_SCALE, room / box.height, (window.innerWidth - 40) / box.width);
        if (grow > 1.05) el.style.zoom = String(grow);
      }
    });
  }
}
