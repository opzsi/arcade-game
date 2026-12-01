// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical area;
// the renderer scales it to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, skiffTop: 430, skiffBottom: 652 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const PLAYER = {
  width: 66,
  height: 34,
  speedX: 660,
  speedY: 470,
  invulnerable: 1.6,
};

export const LIVES = 3;

export const GOLD = {
  size: 26,
  speed: 150,
  speedPerWave: 14,
  points: 10,
  interval: 0.95,
  intervalScale: 0.94,
  minInterval: 0.34,
};

export const RISK = {
  size: 26,
  speed: 350,
  speedPerWave: 16,
  points: 50,
  /** Seconds between risk shards, roughly; each one spawns near a screen edge. */
  interval: 4.6,
  edgeMargin: 90,
};

export const SCRAP = {
  minSize: 30,
  maxSize: 48,
  speed: 260,
  speedPerWave: 18,
  speedJitter: 80,
  /** Sideways drift, px/s, either way. */
  maxDrift: 110,
  interval: 1.7,
  intervalScale: 0.93,
  minInterval: 0.55,
};

/** Shards banked to climb one wave; every third wave is a shard storm. */
export const WAVE = {
  shardsPerWave: 12,
  stormEvery: 3,
  stormSeconds: 12,
  max: 99,
};

/** Combo: +1 multiplier every COMBO_STEP consecutive catches, capped at COMBO_MAX. */
export const COMBO = { step: 4, max: 8 };
/** Risk shards caught in a row to trigger Fever; Fever doubles points for FEVER_SECONDS. */
export const FEVER = { streak: 3, seconds: 6 };

/** How many falling things can exist at once; the pool is allocated once, at boot. */
export const POOL_SIZE = 96;

export const PALETTE = {
  backdrop: '#04081a',
  skyTop: '#0a1334',
  skyBottom: '#04081a',
  star: '#cdd8ff',
  gold: '#ffd23f',
  goldCore: '#fff3b0',
  risk: '#ff4d5e',
  riskCore: '#ffc2c8',
  scrap: '#8a93a6',
  scrapDark: '#565e70',
  skiff: '#35e0ff',
  skiffDark: '#0e7fa8',
  claw: '#b8f4ff',
  panel: '#0d1730',
  panelEdge: '#2a3f6e',
  text: '#eef4ff',
  muted: '#9fb0d0',
  fever: '#ff9f1c',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'starfall-salvage.best';
