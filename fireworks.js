// ---- Fireworks: when you make the top 5, rockets burst all over the screen ----
// Draws on a transparent canvas that covers the page and ignores clicks
class Fireworks {
  constructor(canvas, sound) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.sound = sound;
    this.active = false;
    this.rockets = [];
    this.sparks = [];
    this.timeLeft = 0;  // how long new rockets are still launched
    this.launchIn = 0;  // ms until the next rocket
    this.interval = 500;
    this.rocketsLeft = null; // with a fixed number of rockets: how many are left. null = as long as timeLeft lasts
    this.labels = [];        // texts to write in the sky, e.g. { text: "WEEKLY TOP 3" }, { text: "Score Hunter", medal: "🥇" }
                             // or { text: "PERSONAL BEST", silver: true }
    this.labelIn = 0;        // ms until the next text rocket (they come with a gap, so they do not overlap)
    this.medals = [];        // medals shown above a text
  }

  // rank is the placement (1 is best). 1st place gives more and longer fireworks.
  // With count exactly that many rockets are launched instead. With label the first rocket writes the text in the sky,
  // and labels are more texts (with a medal) that come afterwards
  start(rank, { count = null, label = null, labels = [] } = {}) {
    // if the user has asked the system to reduce motion, we skip it
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    this.resize();
    this.rockets = [];
    this.sparks = [];
    this.active = true;
    this.canvas.classList.add("active");
    this.rocketsLeft = count;
    this.labels = [...(label ? [{ text: label }] : []), ...labels];
    this.labelIn = 0;
    this.medals = [];
    this.timeLeft = count ? Infinity : rank === 1 ? 7000 : 4500;
    this.interval = count ? 450 : rank === 1 ? 260 : 520;
    this.launchIn = 0;
    this.sound.fanfare();
  }

  stop() {
    this.active = false;
    this.rockets = [];
    this.sparks = [];
    this.timeLeft = 0;
    this.rocketsLeft = null;
    this.labels = [];
    this.medals = [];
    this.canvas.classList.remove("active");
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  // The canvas gets the size of the visible area (without scrollbar), so the drawing is not scaled
  resize() {
    const root = document.documentElement;
    this.canvas.width = (root && root.clientWidth) || window.innerWidth || 800;
    this.canvas.height = (root && root.clientHeight) || window.innerHeight || 600;
  }

  // Only text rockets (e.g. achievements), with a few normal rockets around them.
  // If the fireworks are already running, the texts are just queued
  celebrate(labels) {
    if (labels.length === 0) return;
    if (this.active) {
      this.labels.push(...labels);
      return;
    }
    this.start(2, { count: 2 + labels.length, labels });
  }

  launch() {
    const w = this.canvas.width;
    const h = this.canvas.height;
    const targetY = h * (0.12 + Math.random() * 0.38);
    this.rockets.push({
      x: w * (0.1 + Math.random() * 0.8),
      y: h,
      targetY,
      vy: -(h - targetY) / (800 + Math.random() * 300), // px per ms, so it reaches the target in about 1 second
      hue: Math.floor(Math.random() * 360),
    });
  }

  // The text rocket: goes straight up in the middle of the screen and bursts into the text
  launchLabel({ text, medal = null, silver = false }) {
    const w = this.canvas.width;
    const h = this.canvas.height;
    // with a medal it bursts a bit lower, so the medal above the text fits on the screen
    const targetY = medal ? Math.max(h * 0.28, this.labelSize(text) * 2.2) : h * 0.28;
    this.rockets.push({
      x: w / 2,
      y: h,
      targetY,
      vy: -(h - targetY) / 1000,
      hue: 48, // gold
      label: text,
      medal,
      silver, // a silver text instead of gold (Personal Best)
    });
  }

  // The points of the text: the text is drawn on a small canvas, and every nth lit pixel becomes a spark
  // The font size: as big as possible, but a long text must still fit on the screen
  labelSize(text) {
    const w = this.canvas.width;
    return Math.round(Math.min(w * 0.17, 120, (w * 0.9) / (text.length * 0.62)));
  }

  labelPoints(text, cx, cy) {
    const size = this.labelSize(text);
    const off = document.createElement("canvas");
    const octx = off.getContext("2d");
    octx.font = `bold ${size}px ${UI_FONT}`;
    off.width = Math.ceil(octx.measureText(text).width) + 8;
    off.height = Math.ceil(size * 1.2);
    octx.font = `bold ${size}px ${UI_FONT}`;
    octx.textBaseline = "middle";
    octx.fillStyle = "#fff";
    octx.fillText(text, 4, off.height / 2);
    const data = octx.getImageData(0, 0, off.width, off.height).data;
    const step = Math.max(3, Math.round(size / 22));
    const points = [];
    for (let y = 0; y < off.height; y += step) {
      for (let x = 0; x < off.width; x += step) {
        if (data[(y * off.width + x) * 4 + 3] > 128) {
          points.push({ x: cx - off.width / 2 + x, y: cy - off.height / 2 + y });
        }
      }
    }
    return points;
  }

  // The text rocket bursts: the sparks fly out from the rocket and settle so they form the text
  explodeLabel(rocket) {
    // the medal sits above the text and grows in a little
    if (rocket.medal) {
      const size = this.labelSize(rocket.label);
      const medalSize = Math.max(40, size * 0.85);
      this.medals.push({ emoji: rocket.medal, x: rocket.x, y: rocket.y - size * 0.55 - medalSize * 0.55, size: medalSize, age: 0, life: 3000 });
    }
    this.labelPoints(rocket.label, rocket.x, rocket.y).forEach(p => {
      const hue = 40 + Math.random() * 20;
      // silver: light gray with a hint of blue, a little lighter or darker per spark, so it glitters
      const color = rocket.silver ? this.hslToRgb(215, 0.18, 0.72 + Math.random() * 0.18) : this.hslToRgb(hue, 1, 0.6);
      this.sparks.push({
        x: rocket.x,
        y: rocket.y,
        fromX: rocket.x,
        fromY: rocket.y,
        toX: p.x,
        toY: p.y,
        age: 0,
        travel: 500 + Math.random() * 250, // ms to reach its spot
        vx: 0,
        vy: 0,
        life: 2600 + Math.random() * 400,
        maxLife: 3000,
        color: Math.random() < 0.2 ? "255, 255, 255" : color,
      });
    });
    this.sound.pop();
  }

  // A rocket bursts: glowing sparks fly out in all directions, with a few white ones mixed in
  explode(rocket) {
    if (rocket.label) return this.explodeLabel(rocket);
    const count = 60 + Math.floor(Math.random() * 30);
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 0.08 + Math.random() * 0.28; // px per ms
      const white = Math.random() < 0.12;
      const hue = (rocket.hue + (Math.random() - 0.5) * 50 + 360) % 360;
      this.sparks.push({
        x: rocket.x,
        y: rocket.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 900 + Math.random() * 900,
        maxLife: 1800,
        color: white ? "255, 255, 255" : this.hslToRgb(hue, 1, 0.62),
      });
    }
    this.sound.pop();
  }

  // Colors as "r, g, b", so the sparks can fade out with an alpha value
  hslToRgb(h, s, l) {
    const a = s * Math.min(l, 1 - l);
    const f = n => {
      const k = (n + h / 30) % 12;
      return l - a * Math.max(-1, Math.min(k - 3, Math.min(9 - k, 1)));
    };
    return [f(0), f(8), f(4)].map(v => Math.round(v * 255)).join(", ");
  }

  // dt is the time since the last frame in ms
  update(dt) {
    if (!this.active) return;

    this.timeLeft -= dt;
    if (this.rocketsLeft === 0) this.timeLeft = 0; // all rockets have been launched
    // the texts come first and about 3 seconds apart, so each one is complete before the next arrives
    this.labelIn -= dt;
    if (this.labels.length > 0 && this.labelIn <= 0) {
      this.launchLabel(this.labels.shift());
      this.labelIn = 3200;
    }
    if (this.timeLeft > 0) {
      this.launchIn -= dt;
      if (this.launchIn <= 0) {
        this.launch();
        if (this.rocketsLeft !== null) this.rocketsLeft -= 1;
        this.launchIn = this.interval * (0.6 + Math.random() * 0.8);
      }
    }

    this.medals.forEach(m => {
      m.age += dt;
      m.life -= dt;
    });
    this.medals = this.medals.filter(m => m.life > 0);

    this.rockets.forEach(r => {
      r.y += r.vy * dt;
      if (r.y <= r.targetY) {
        r.done = true;
        this.explode(r);
      }
    });
    this.rockets = this.rockets.filter(r => !r.done);

    this.sparks.forEach(s => {
      // sparks from the text rocket glide to their spot in the text, hold still and drop a little at the end
      if (s.toX !== undefined) {
        s.age += dt;
        const t = Math.min(1, s.age / s.travel);
        const ease = 1 - Math.pow(1 - t, 3);
        s.x = s.fromX + (s.toX - s.fromX) * ease;
        s.y = s.fromY + (s.toY - s.fromY) * ease;
        if (s.life < 700) s.toY += 0.04 * dt;
        s.life -= dt;
        return;
      }
      s.vy += 0.00045 * dt; // gravity
      const drag = Math.pow(0.997, dt);
      s.vx *= drag;
      s.vy *= drag;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt;
    });
    this.sparks = this.sparks.filter(s => s.life > 0);

    const waiting = this.labels.length > 0 || this.medals.length > 0;
    if (this.timeLeft <= 0 && !waiting && this.rockets.length === 0 && this.sparks.length === 0) {
      this.stop();
      return;
    }
    this.draw();
  }

  draw() {
    const { ctx, canvas } = this;
    // earlier frames fade slowly, so the sparks leave a trail
    ctx.globalCompositeOperation = "destination-out";
    ctx.fillStyle = "rgba(0, 0, 0, 0.22)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.globalCompositeOperation = "source-over";

    this.rockets.forEach(r => {
      ctx.fillStyle = r.silver ? "hsl(215, 20%, 85%)" : `hsl(${r.hue}, 100%, 75%)`;
      ctx.beginPath();
      ctx.arc(r.x, r.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    });

    // the medals: fade in, grow a little and fade out again together with the text
    this.medals.forEach(m => {
      const appear = Math.min(1, m.age / 400);
      ctx.globalAlpha = Math.min(appear, m.life / 700, 1);
      ctx.font = `${Math.round(m.size * (0.6 + 0.4 * appear))}px sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(m.emoji, m.x, m.y);
      ctx.globalAlpha = 1;
    });

    this.sparks.forEach(s => {
      const fade = Math.min(1, s.life / 700);
      ctx.fillStyle = `rgba(${s.color}, ${fade})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 1.2 + 1.6 * fade, 0, Math.PI * 2);
      ctx.fill();
    });
  }
}
