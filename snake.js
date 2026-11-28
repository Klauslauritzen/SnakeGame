// ---- The snake: segments, direction and a queue of turns ----
class Snake {
  constructor() {
    this.reset();
  }

  // The snake starts in the middle of the board, moving right. length is the number of segments (3 in Classic)
  reset(length = 3) {
    this.segments = [];
    for (let i = 0; i < length; i++) this.segments.push({ x: 10 - i, y: 10 });
    this.direction = "RIGHT";
    this.turnQueue = []; // turns waiting for the next tick (max 2)
  }

  get head() {
    return this.segments[0];
  }

  get length() {
    return this.segments.length;
  }

  occupies(x, y) {
    return this.segments.some(seg => seg.x === x && seg.y === y);
  }

  // Queues a turn. You cannot make a 180 into yourself, not even with two quick presses
  queueTurn(dir) {
    const last = this.turnQueue.length > 0 ? this.turnQueue[this.turnQueue.length - 1] : this.direction;
    if (dir !== last && dir !== OPPOSITE[last] && this.turnQueue.length < 2) {
      this.turnQueue.push(dir);
    }
  }

  // Applies the next queued turn (one per tick)
  applyTurn() {
    if (this.turnQueue.length > 0) this.direction = this.turnQueue.shift();
  }

  // The cell the head moves to. Without walls the snake wraps around, and with walls hitting the wall gives null
  nextHead(walls) {
    const [dx, dy] = DIR_VECTOR[this.direction];
    let x = this.head.x + dx;
    let y = this.head.y + dy;
    if (walls) {
      if (x < 0 || x >= GRID_SIZE || y < 0 || y >= GRID_SIZE) return null;
    } else {
      x = (x + GRID_SIZE) % GRID_SIZE;
      y = (y + GRID_SIZE) % GRID_SIZE;
    }
    return { x, y };
  }

  // Puts a new head in front. Call dropTail() afterwards if the snake should not grow
  advance(newHead) {
    this.segments.unshift(newHead);
  }

  dropTail() {
    this.segments.pop();
  }

  // Removes the last segments, but never makes the snake shorter than MIN_SNAKE_LENGTH
  shrink(amount) {
    const n = Math.min(amount, this.length - MIN_SNAKE_LENGTH);
    if (n > 0) this.segments.splice(this.length - n, n);
  }

  // Number of cells of the snake's own body in a straight line from cell and forward in its direction
  runLength(cell, walls) {
    const [dx, dy] = DIR_VECTOR[this.direction];
    let x = cell.x;
    let y = cell.y;
    let n = 0;
    while (n <= this.length && this.occupies(x, y)) {
      n += 1;
      x += dx;
      y += dy;
      if (!walls) {
        x = (x + GRID_SIZE) % GRID_SIZE;
        y = (y + GRID_SIZE) % GRID_SIZE;
      }
    }
    return n;
  }
}
