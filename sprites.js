// ---- Sprites: drawing of fruits, power-ups and birds. Pure drawing without game logic ----
// c is the drawing context: the board or a small icon in the panel above the board
class Sprites {
  // Draws a fruit or power-up with a small shadow below
  static fruit(c, type, cx, cy) {
    c.fillStyle = "rgba(0, 0, 0, 0.3)";
    c.beginPath();
    c.ellipse(cx, cy + 8, 6, 2.5, 0, 0, Math.PI * 2);
    c.fill();

    const draw = {
      pear: Sprites.pear,
      mango: Sprites.mango,
      watermelon: Sprites.watermelon,
      star: Sprites.star,
      shield: Sprites.shield,
      slow: Sprites.clock,
      shrink: Sprites.shrink,
      double: Sprites.double,
      buff: Sprites.buff,
    }[type] || Sprites.apple;
    draw(c, cx, cy);
  }

  static apple(c, cx, cy) {
    c.fillStyle = APPLE_COLOR;
    c.beginPath();
    c.arc(cx - 3, cy + 1, 6.5, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.arc(cx + 3, cy + 1, 6.5, 0, Math.PI * 2);
    c.fill();

    c.strokeStyle = "#6b4226";
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(cx, cy - 4);
    c.lineTo(cx + 1, cy - 8);
    c.stroke();

    c.fillStyle = "#4caf50";
    c.beginPath();
    c.ellipse(cx + 4, cy - 7, 3.5, 2, -0.5, 0, Math.PI * 2);
    c.fill();

    c.fillStyle = "rgba(255, 255, 255, 0.45)";
    c.beginPath();
    c.arc(cx - 4, cy - 1, 2, 0, Math.PI * 2);
    c.fill();
  }

  static pear(c, cx, cy) {
    c.fillStyle = BONUS_FRUITS.pear.color;
    c.beginPath();
    c.arc(cx, cy + 3, 6, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.arc(cx, cy - 3, 4.5, 0, Math.PI * 2);
    c.fill();

    c.strokeStyle = "#6b4226";
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(cx, cy - 7);
    c.lineTo(cx + 1, cy - 9);
    c.stroke();

    c.fillStyle = "rgba(255, 255, 255, 0.45)";
    c.beginPath();
    c.arc(cx - 3, cy + 2, 1.8, 0, Math.PI * 2);
    c.fill();
  }

  static mango(c, cx, cy) {
    c.fillStyle = BONUS_FRUITS.mango.color;
    c.beginPath();
    c.ellipse(cx, cy, 8, 6, -0.6, 0, Math.PI * 2);
    c.fill();

    c.fillStyle = "rgba(230, 57, 70, 0.35)";
    c.beginPath();
    c.ellipse(cx + 1, cy + 1, 5, 3.5, -0.6, 0, Math.PI * 2);
    c.fill();

    c.strokeStyle = "#6b4226";
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(cx + 4, cy - 4);
    c.lineTo(cx + 5, cy - 7);
    c.stroke();
  }

  // Slice with the flat side up: green rind, red flesh and black seeds
  // A slice of watermelon (a half circle). It is moved up, so the slice sits in the middle of its own cell
  // (the round side used to reach almost into the cell below)
  static watermelon(c, cx, cy) {
    const cy2 = cy - 4;
    c.fillStyle = "#2a9d8f";
    c.beginPath();
    c.arc(cx, cy2, 9, 0, Math.PI);
    c.closePath();
    c.fill();

    c.fillStyle = BONUS_FRUITS.watermelon.color;
    c.beginPath();
    c.arc(cx, cy2, 7.5, 0, Math.PI);
    c.closePath();
    c.fill();

    c.fillStyle = "#1d1d1d";
    [[-4, 2], [0, 3], [4, 2], [-1, 4]].forEach(([dx, dy]) => {
      c.beginPath();
      c.arc(cx + dx, cy2 + dy, 1, 0, Math.PI * 2);
      c.fill();
    });
  }

  // Golden Star: the one that makes birds edible
  static star(c, cx, cy) {
    c.fillStyle = BONUS_FRUITS.star.color;
    c.strokeStyle = "#f4a261";
    c.lineWidth = 1;
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 8 : 3.5;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i === 0) c.moveTo(px, py);
      else c.lineTo(px, py);
    }
    c.closePath();
    c.fill();
    c.stroke();
  }

  // Shield: blue shield with a white shine
  static shield(c, cx, cy) {
    c.fillStyle = BONUS_FRUITS.shield.color;
    c.strokeStyle = "#0077b6";
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(cx - 7, cy - 7);
    c.lineTo(cx + 7, cy - 7);
    c.lineTo(cx + 7, cy + 1);
    c.quadraticCurveTo(cx + 6, cy + 7, cx, cy + 9);
    c.quadraticCurveTo(cx - 6, cy + 7, cx - 7, cy + 1);
    c.closePath();
    c.fill();
    c.stroke();
    c.fillStyle = "rgba(255, 255, 255, 0.5)";
    c.beginPath();
    c.arc(cx - 3, cy - 3, 2, 0, Math.PI * 2);
    c.fill();
  }

  // Slow: purple clock face with two hands
  static clock(c, cx, cy) {
    c.fillStyle = BONUS_FRUITS.slow.color;
    c.strokeStyle = "#3c1d6e";
    c.lineWidth = 1.5;
    c.beginPath();
    c.arc(cx, cy, 8, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.beginPath();
    c.moveTo(cx, cy);
    c.lineTo(cx, cy - 5);
    c.moveTo(cx, cy);
    c.lineTo(cx + 3.5, cy + 1.5);
    c.stroke();
  }

  // Double points: orange circle with a big 2
  static double(c, cx, cy) {
    c.fillStyle = BONUS_FRUITS.double.color;
    c.beginPath();
    c.arc(cx, cy, 8, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#fff";
    c.font = `bold 11px ${UI_FONT}`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText("2", cx, cy + 0.5);
  }

  // Buff: turquoise circle with a white arrow pointing up
  static buff(c, cx, cy) {
    c.fillStyle = BONUS_FRUITS.buff.color;
    c.beginPath();
    c.arc(cx, cy, 8, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#fff";
    c.beginPath();
    c.moveTo(cx, cy - 5);
    c.lineTo(cx + 4.5, cy);
    c.lineTo(cx + 1.5, cy);
    c.lineTo(cx + 1.5, cy + 5);
    c.lineTo(cx - 1.5, cy + 5);
    c.lineTo(cx - 1.5, cy);
    c.lineTo(cx - 4.5, cy);
    c.closePath();
    c.fill();
  }

  // Shrink: pink circle with a white minus
  // Shrink: a pair of scissors on a pink coin, because it cuts a piece off the snake
  static shrink(c, cx, cy) {
    c.fillStyle = BONUS_FRUITS.shrink.color;
    c.beginPath();
    c.arc(cx, cy, 8, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = "#fff";
    c.fillStyle = "#fff";
    c.lineCap = "round";
    // the two blades cross like an X and point to the right
    c.lineWidth = 1.7;
    c.beginPath();
    c.moveTo(cx - 1.8, cy - 1.8);
    c.lineTo(cx + 5, cy + 2.6);
    c.moveTo(cx - 1.8, cy + 1.8);
    c.lineTo(cx + 5, cy - 2.6);
    c.stroke();
    // the two finger rings on the left
    c.lineWidth = 1.4;
    c.beginPath();
    c.arc(cx - 3.6, cy - 2.6, 1.9, 0, Math.PI * 2);
    c.moveTo(cx - 3.6 + 1.9, cy + 2.6);
    c.arc(cx - 3.6, cy + 2.6, 1.9, 0, Math.PI * 2);
    c.stroke();
    // the screw in the middle
    c.beginPath();
    c.arc(cx + 0.9, cy, 0.9, 0, Math.PI * 2);
    c.fill();
    c.lineCap = "butt";
  }

  // Bird seen from the side, drawn around (0, 0) and scaled up so it is clear
  static bird(c, color, cx, cy) {
    const p = BIRD_COLORS[color];
    c.save();
    c.translate(cx, cy);
    c.scale(1.4, 1.4);
    c.strokeStyle = "#111";
    c.lineWidth = 0.8;

    c.fillStyle = p.body;
    c.beginPath();
    c.ellipse(0, 1, 6, 4.5, 0, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.beginPath();
    c.arc(5, -2, 3, 0, Math.PI * 2);
    c.fill();
    c.stroke();

    c.fillStyle = p.wing;
    c.beginPath();
    c.moveTo(-2, 0);
    c.lineTo(-7, -5);
    c.lineTo(1, -1);
    c.closePath();
    c.fill();
    c.stroke();

    c.fillStyle = p.beak;
    c.beginPath();
    c.moveTo(7.5, -2.5);
    c.lineTo(10, -2);
    c.lineTo(7.5, -1.5);
    c.closePath();
    c.fill();

    // eye with white and a black pupil
    c.fillStyle = "#fff";
    c.beginPath();
    c.arc(6, -3, 1.3, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#111";
    c.beginPath();
    c.arc(6.3, -3, 0.7, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }
}
