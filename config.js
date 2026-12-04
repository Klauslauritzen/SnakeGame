// ---- Constants for the whole game ----

// Board
const GRID_SIZE = 20;          // cells per side
const CANVAS_SIZE = 400;       // pixels
const CELL = CANVAS_SIZE / GRID_SIZE;

// The font for all text, also the text drawn on the board. The first one the computer has is used
const UI_FONT = `"Segoe UI", system-ui, -apple-system, Roboto, "Helvetica Neue", Arial, sans-serif`;

// Score, combo and high scores
const BASE_POINTS = 10;        // points for the first apple
const POINTS_INCREMENT = 2;    // extra points per apple you have eaten
const COMBO_WINDOW = 4000;     // ms you have to reach the next fruit to keep the combo
const COMBO_BUFF_BONUS = 1000; // extra combo time in ms per buff you have
const COMBO_BLINK_MS = 3000;   // the combo meter blinks when this little time is left
const MAX_MULTIPLIER = 4;      // highest combo multiplier
const SCOREBOARD_KEY = "snake-scoreboard";
const VOLUME_KEY = "snake-volume";  // the volume (0 to 1) from the slider by the sound button
const NAME_KEY = "snake-player-name"; // the last name typed, so the name field is filled in next time

// Video settings: how big the board is on a computer. "share" goes from the old size (400 px, 0)
// to the biggest that fits the screen (1). Saved in the browser
const BOARD_SIZES = [
  { name: "Small", share: 0 },
  { name: "Medium", share: 1 / 3 },
  { name: "Large", share: 2 / 3 },
  { name: "Max", share: 1 },
];
const BOARD_SIZE_KEY = "snake-board-size";
// Where the score panel sits during the game on a computer: above the board, or to its left or right
const SCORE_PLACES = [
  { name: "Top", value: "top" },
  { name: "Left", value: "left" },
  { name: "Right", value: "right" },
];
const SCORE_PLACE_KEY = "snake-score-place";
const DEFAULT_BOARD_SIZE = 2; // Large, until the player picks something else (the choice is then remembered)
const SCOREBOARD_SIZE = 5;     // entries on the short leaderboard
// Rockets when you make the top 5 for a period. "All time" gets the big fireworks show
const FIREWORK_ROCKETS = { day: 1, week: 2, month: 10 };
const SCOREBOARD_MAX = 100;    // games kept per leaderboard (shown in the full list)
const OLD_HIGH_SCORE_KEY = "snake-highscore"; // only used to migrate an old single high score

// Shared online leaderboard (Supabase). If these are empty, only the local leaderboard in the browser is used.
// The key is the public "publishable"/"anon" key, which is safe in the code. Never put the "secret"/"service_role" key here
const ONLINE_URL = "https://wgsvzcwpoxlxgrqscedl.supabase.co";
const ONLINE_KEY = "sb_publishable__XuYWX-pxsv6UjAjifM8Jg_nIJWZi3-";
const ONLINE_TABLE = "scores"; // the table with games

// Bonus fruits and power-ups
const BONUS_CHANCE = 0.25;     // chance that a bonus spawns with a new apple (after the intro)
// Intro at the start of a game, so new players get used to bonus fruits and power-ups:
// nothing before apple 2, then always a bonus fruit, then a power-up after apple 4, 5 or 6
const INTRO_FRUIT_APPLE = 2;   // the guaranteed bonus fruit spawns after this apple
const INTRO_POWERUP_APPLES = [ // the guaranteed power-up spawns after one of these apples, with these chances
  { apple: 4, chance: 0.4 },
  { apple: 5, chance: 0.4 },
  { apple: 6, chance: 0.2 },
];
// Slow and Buff always spawn at least once before you have eaten this many fruits, so you get both
const GUARANTEED_POWERUPS = ["slow", "buff"];
const GUARANTEE_FROM_FRUIT = 8;  // at the earliest after this many fruits (if they have not spawned on their own)
const GUARANTEE_BY_FRUIT = 40;   // and at the latest before this many
const BONUS_LIFETIME = 6000;   // ms before a bonus despawns
const BONUS_MIN_FACTOR = 1.1;  // a bonus fruit gives at least this many times the apple's points (when it is about to despawn)
const BONUS_MAX_FACTOR = 2;    // and at most this many (right after it spawns)
const STAR_CHANCE = 0.10;      // chance that the bonus is the golden Star
const SHIELD_CHANCE = 0.10;    // chance that the bonus is a Shield
const SLOW_CHANCE = 0.10;      // chance that the bonus is the Slow clock
const SHRINK_CHANCE = 0.10;    // chance that the bonus is Shrink
const DOUBLE_CHANCE = 0.10;    // chance that the bonus is Double points
const BUFF_CHANCE = 0.10;      // chance that the bonus is a Buff
const DOUBLE_DURATION = 8000;  // ms Double points lasts
const BUFF_MAX_LEVEL = 3;      // a Buff lasts the rest of the game. Each one makes bonuses, Star and Double last 1x longer, up to this many. After that Buffs stop spawning
const SHIELD_FLASH_MS = 800;   // ms the shield flashes after it is used
const STAR_DURATION = 6000;    // ms you can eat birds after a Star
const SLOW_STEPS = 3;          // each Slow takes the speed this many stages down from the current speed (one stage = 5 fruits)
// After a pause the game counts down 3, 2, 1 before the snake moves again, so you are ready
const RESUME_COUNTDOWN = 3;      // seconds
const MIN_SPEED_STAGE = -5;    // Slows can take you below the starting speed (stage 0), but no lower than this
const SLOW_POINT_STAGES = 2;   // and sets the apple's points back this many stages per Slow
const MAX_SHIELDS = 9;         // max shields you can stack
const SHRINK_SHARE = 0.2;      // Shrink removes this share of the snake (20 %)
const SHRINK_MIN = 4;          // but always at least this many segments
const MIN_SNAKE_LENGTH = 2;    // the snake is never shorter than this
const BONUS_FRUITS = {
  pear: { color: "#b5c94b" },
  mango: { color: "#ffb703" },
  watermelon: { color: "#e63946" },
  star: { color: "#ffd60a" },
  shield: { color: "#4cc9f0" },
  slow: { color: "#9b5de5" },
  shrink: { color: "#f72585" },
  double: { color: "#ff9f1c" },
  buff: { color: "#2ec4b6" },
};
// Power-ups give an effect instead of points. The label is shown in the panel above the board
const POWERUP_TYPES = ["star", "shield", "slow", "shrink", "double", "buff"];
const POWERUP_LABELS = {
  star: "Star",
  shield: "Shield",
  slow: "Slow",
  shrink: "Shrink",
  double: "Double",
  buff: "Buff",
};
const APPLE_COLOR = "#d62828";

// Speed
const START_TICK_DELAY = 100;  // starting speed in ms per tick
const MIN_TICK_DELAY = 50;     // top speed: fastest tick in ms
const SPEED_STEP_EVERY = 5;    // speed goes up one stage every 5 fruits
const TOP_SPEED_FRUITS = 45;   // fruits needed to reach top speed
// the tick time is multiplied by this factor per stage, so the speed goes smoothly from start speed to top speed
const SPEED_FACTOR = Math.pow(MIN_TICK_DELAY / START_TICK_DELAY, SPEED_STEP_EVERY / TOP_SPEED_FRUITS);

// Achievements are only saved in the browser under this key
const ACHIEVEMENTS_KEY = "snake-achievements-v2"; // v2: goals count per game (v1 added all games together)

// Birdrush: only birds and stars. The snake never grows but gets faster, and more and more birds spawn
const RUSH_START_LENGTH = 5;          // the snake has this length the whole game
const RUSH_START_BIRDS = 2;           // birds on the board at the start
const RUSH_STAR_MIN_INTERVAL = 8000;  // ms between stars (min)
const RUSH_STAR_MAX_INTERVAL = 12000; // ms between stars (max)
const RUSH_STAR_DURATION = 10000;     // ms you can eat birds after a Star
const RUSH_BIRD_INTERVAL = 3000;      // ms between new birds at the start
const RUSH_BIRD_FACTOR = 0.94;        // the time between new birds is multiplied by this for each bird you eat
const RUSH_BIRD_MIN_INTERVAL = 350;   // but never shorter than this
const RUSH_MAX_FILL = 0.4;            // at most this share of the board can be birds (otherwise there is no room)

// Birds
const BIRD_FACTOR = 2;           // a bird gives this many times the apple's points
const BIRD_MIN_LIFETIME = 3000;  // ms a bird stays on the board (min)
const BIRD_MAX_LIFETIME = 10000; // ms a bird stays on the board (max)
const BIRD_MIN_INTERVAL = 4000;  // ms between bird spawns (min)
const BIRD_MAX_INTERVAL = 9000;  // ms between bird spawns (max)
const MAX_BIRDS = 3;             // max birds on the board at once
const MAX_BIRDS_WITH_STAR = 4;   // the Star spawns an extra bird, but only if there are fewer than this many
const BIRD_MIN_DISTANCE = 3;     // a new bird spawns at least this many cells from the head (also across the edge)
const BIRD_COLORS = {
  red: { body: "#e63946", wing: "#9d0208", beak: "#ffb703" },
  yellow: { body: "#ffd60a", wing: "#e09f3e", beak: "#f77f00" },
};

// Directions: how a step moves the head, what the opposite is, and which keys steer
const DIR_VECTOR = { RIGHT: [1, 0], LEFT: [-1, 0], UP: [0, -1], DOWN: [0, 1] };
const OPPOSITE = { UP: "DOWN", DOWN: "UP", LEFT: "RIGHT", RIGHT: "LEFT" };
const KEY_DIRECTIONS = {
  ArrowUp: "UP",
  ArrowDown: "DOWN",
  ArrowLeft: "LEFT",
  ArrowRight: "RIGHT",
};

// Phone or tablet: controlled with swipes and buttons instead of arrow keys
const IS_TOUCH = window.matchMedia("(hover: none) and (pointer: coarse)").matches;
const SWIPE_MIN_PX = 24; // how far the finger has to move before it counts as a swipe
// For this long (ms) after game over, Space and Enter are ignored, so a key press from right before you died does not start a new game
const RESTART_KEY_DELAY_MS = 500;

// Center of a cell in pixels
function cellCenterPx(n) {
  return n * CELL + CELL / 2;
}

function randomBetween(min, max) {
  return min + Math.random() * (max - min);
}
