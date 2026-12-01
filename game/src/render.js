// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. One bold palette for the whole game, HUD included: deep-space navy, gold shards,
// cyan skiff, grey scrap, red risk shards. The nearest threat is the brightest thing on
// screen, so shards glow and meteors carry a hot rim.
import { COMBO, FIELD, FONT, LIVES, PALETTE } from './config.js';
import { comboMultiplier } from './collisions.js';
import { KIND_RISK, KIND_SCRAP } from './shards.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** The panel's width; its height grows with its lines: room for the title, the lines and the prompt. */
const PANEL = { width: 640, top: 150, line: 36, bottom: 76 };
const LIFE_SIZE = 26;
const LIFE_GAP = 10;

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas, random) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0, cssScale: 1, cssX: 0, cssY: 0 };
  const scoreLabel = cachedLabel('SCORE ');
  const waveLabel = cachedLabel('WAVE ');
  const comboLabel = cachedLabel('x');
  const finalLabel = cachedLabel('FINAL SCORE ');
  const bestWaveLabel = cachedLabel('BEST WAVE ');
  const bestComboLabel = cachedLabel('BEST COMBO x');

  // The starfield: fixed positions from the seeded random, drawn every frame, twinkling
  // by time so the field feels alive without moving.
  const stars = [];
  for (let i = 0; i < 130; i += 1) {
    stars.push({
      x: random() * FIELD.width,
      y: random() * FIELD.height * 0.9,
      r: 0.6 + random() * 1.6,
      phase: random() * Math.PI * 2,
      speed: 0.6 + random() * 1.8,
    });
  }

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const cssW = window.innerWidth;
    const cssH = window.innerHeight;
    canvas.width = Math.round(cssW * ratio);
    canvas.height = Math.round(cssH * ratio);
    view.cssScale = Math.min(cssW / FIELD.width, cssH / FIELD.height);
    view.cssX = (cssW - FIELD.width * view.cssScale) / 2;
    view.cssY = (cssH - FIELD.height * view.cssScale) / 2;
    view.scale = view.cssScale * ratio;
    view.x = view.cssX * ratio;
    view.y = view.cssY * ratio;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `bold ${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function drawBackground(state, now) {
    const grad = context.createLinearGradient(0, 0, 0, FIELD.height);
    grad.addColorStop(0, state.fever > 0 ? '#141038' : PALETTE.skyTop);
    grad.addColorStop(1, PALETTE.skyBottom);
    context.fillStyle = grad;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    for (const star of stars) {
      const twinkle = 0.45 + 0.55 * Math.abs(Math.sin(now * star.speed + star.phase));
      context.globalAlpha = twinkle * 0.9;
      context.fillStyle = PALETTE.star;
      context.fillRect(star.x, star.y, star.r, star.r);
    }
    context.globalAlpha = 1;
    // A faint salvage lane along the skiff's band, so the eye knows where home is.
    context.fillStyle = 'rgba(53, 224, 255, 0.05)';
    context.fillRect(0, FIELD.skiffTop - 30, FIELD.width, FIELD.skiffBottom - FIELD.skiffTop + 60);
  }

  function drawStar(x, y, size, color, core, angle, pulse) {
    const r = size / 2;
    const inner = r * 0.34 * pulse;
    context.save();
    context.translate(x + r, y + r);
    context.rotate(angle);
    context.shadowColor = color;
    context.shadowBlur = 14;
    context.fillStyle = color;
    context.beginPath();
    for (let i = 0; i < 8; i += 1) {
      const a = (i * Math.PI) / 4 - Math.PI / 2;
      const rad = i % 2 === 0 ? r : inner;
      const px = Math.cos(a) * rad;
      const py = Math.sin(a) * rad;
      if (i === 0) context.moveTo(px, py);
      else context.lineTo(px, py);
    }
    context.closePath();
    context.fill();
    context.shadowBlur = 0;
    context.fillStyle = core;
    context.beginPath();
    context.arc(0, 0, r * 0.3, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawScrap(item) {
    const cx = item.x + item.size / 2;
    const cy = item.y + item.size / 2;
    context.save();
    context.translate(cx, cy);
    context.rotate(item.angle);
    context.shadowColor = '#ff6b5e';
    context.shadowBlur = 8;
    context.fillStyle = PALETTE.scrap;
    context.beginPath();
    for (let i = 0; i < 5; i += 1) {
      const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
      const rad = (item.size / 2) * (item.rock ? item.rock[i] : 1);
      const px = Math.cos(a) * rad;
      const py = Math.sin(a) * rad;
      if (i === 0) context.moveTo(px, py);
      else context.lineTo(px, py);
    }
    context.closePath();
    context.fill();
    context.shadowBlur = 0;
    context.fillStyle = PALETTE.scrapDark;
    context.beginPath();
    context.arc(-item.size * 0.14, -item.size * 0.1, item.size * 0.16, 0, Math.PI * 2);
    context.arc(item.size * 0.16, item.size * 0.12, item.size * 0.11, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawSkiff(player, now) {
    // Blink while invulnerable after a hit: hidden on every other tenth of a second.
    if (player.invulnerable > 0 && Math.floor(player.invulnerable * 10) % 2 === 0) return;
    const x = player.x;
    const y = player.y;
    const w = player.width;
    const h = player.height;
    context.save();
    context.shadowColor = PALETTE.skiff;
    context.shadowBlur = 18;
    // Hull: a bright wedge, nose up, with a swept tail.
    context.fillStyle = PALETTE.skiff;
    context.beginPath();
    context.moveTo(x + w / 2, y - 6);
    context.lineTo(x + w, y + h * 0.62);
    context.lineTo(x + w * 0.78, y + h);
    context.lineTo(x + w * 0.22, y + h);
    context.lineTo(x, y + h * 0.62);
    context.closePath();
    context.fill();
    context.shadowBlur = 0;
    // Cockpit and cargo claw: the claw hangs under the nose and does the catching.
    context.fillStyle = PALETTE.skiffDark;
    context.beginPath();
    context.arc(x + w / 2, y + h * 0.42, 7, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = PALETTE.claw;
    context.lineWidth = 4;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(x + w / 2 - 10, y + h * 0.72);
    context.lineTo(x + w / 2 - 13, y + h + 12);
    context.moveTo(x + w / 2 + 10, y + h * 0.72);
    context.lineTo(x + w / 2 + 13, y + h + 12);
    context.stroke();
    // Engine glow, flickering with time.
    const flicker = 0.7 + 0.3 * Math.sin(now * 22);
    context.fillStyle = `rgba(255, 180, 60, ${0.75 * flicker})`;
    context.beginPath();
    context.moveTo(x + w * 0.32, y + h);
    context.lineTo(x + w / 2, y + h + 12 * flicker);
    context.lineTo(x + w * 0.68, y + h);
    context.closePath();
    context.fill();
    context.restore();
  }

  function drawField(state, now) {
    drawBackground(state, now);
    for (let index = 0; index < state.items.length; index += 1) {
      const item = state.items[index];
      if (!item.active) continue;
      if (item.kind === KIND_SCRAP) drawScrap(item);
      else if (item.kind === KIND_RISK) drawStar(item.x, item.y, item.size, PALETTE.risk, PALETTE.riskCore, item.angle, 1 + 0.12 * Math.sin(now * 6));
      else drawStar(item.x, item.y, item.size, PALETTE.gold, PALETTE.goldCore, item.angle, 1 + 0.1 * Math.sin(now * 5 + item.x));
    }
    drawSkiff(state.player, now);
    // Hit flash: a red edge and the cause line, so every death names its reason.
    if (state.causeTimer > 0) {
      context.fillStyle = `rgba(255, 60, 70, ${0.16 * (state.causeTimer / 1.4)})`;
      context.fillRect(0, 0, FIELD.width, FIELD.height);
      context.textBaseline = 'alphabetic';
      text(state.cause, FIELD.width / 2, 300, 44, '#ff8a92', 'center');
    }
    if (state.fever > 0) {
      context.textBaseline = 'alphabetic';
      text(`FEVER x2  ${state.fever.toFixed(1)}s`, FIELD.width / 2, 96, 30, PALETTE.fever, 'center');
    }
  }

  function drawLifeIcon(x, y, filled) {
    context.fillStyle = filled ? PALETTE.skiff : 'rgba(53, 224, 255, 0.18)';
    context.beginPath();
    context.moveTo(x + LIFE_SIZE / 2, y - 3);
    context.lineTo(x + LIFE_SIZE, y + LIFE_SIZE * 0.62);
    context.lineTo(x + LIFE_SIZE * 0.78, y + LIFE_SIZE);
    context.lineTo(x + LIFE_SIZE * 0.22, y + LIFE_SIZE);
    context.lineTo(x, y + LIFE_SIZE * 0.62);
    context.closePath();
    context.fill();
  }

  function drawHud(state, screen) {
    context.textBaseline = 'top';
    const mult = comboMultiplier(state.combo);
    text(scoreLabel(state.score), 24, 18, 30, PALETTE.text, 'left');
    // The multiplier only shows once it pays: x1 next to the score says nothing.
    if (state.combo >= COMBO.step) {
      const scoreWidth = context.measureText(scoreLabel(state.score)).width;
      text(comboLabel(mult), 24 + scoreWidth + 18, 18, 30, state.fever > 0 ? PALETTE.fever : PALETTE.gold, 'left');
    }
    text(waveLabel(state.waves.wave), FIELD.width / 2, 18, 30, PALETTE.text, 'center');
    if (state.waves.storm && screen === SCREEN_PLAY) {
      text(`STORM ${Math.ceil(state.waves.stormTimer)}s`, FIELD.width / 2, 56, 22, PALETTE.gold, 'center');
    }
    const firstLife = FIELD.width - 24 - LIVES * (LIFE_SIZE + LIFE_GAP) + LIFE_GAP;
    text('LIVES', firstLife - 14, 20, 24, PALETTE.muted, 'right');
    for (let life = 0; life < LIVES; life += 1) {
      drawLifeIcon(firstLife + life * (LIFE_SIZE + LIFE_GAP), 22, life < state.lives);
    }
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 82, 46, PALETTE.text, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 22, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 24, PALETTE.gold, 'center');
  }

  const TITLE_LINES = [
    'Catch the gold shards. Dodge the grey scrap.',
    'Red risk shards pay 5x. Three in a row lights FEVER.',
    'Move with arrows or WASD, or steer with the mouse.  P pauses.',
    '',
  ];
  const PAUSED_LINES = ['The shards will wait for you.'];
  const OVER_LINES = ['', '', ''];

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best) {
    const now = performance.now() / 1000;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawField(state, now);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[3] = `Best ${best}`;
      drawPanel('STARFALL SALVAGE', TITLE_LINES, 'Press Space or click to start');
      return;
    }
    drawHud(state, screen);
    if (screen === SCREEN_PAUSED) drawPanel('Paused', PAUSED_LINES, 'Press P to resume');
    else if (screen === SCREEN_OVER) {
      OVER_LINES[0] = finalLabel(state.score);
      OVER_LINES[1] = bestWaveLabel(state.bestWave);
      OVER_LINES[2] = bestComboLabel(state.bestCombo);
      drawPanel('GAME OVER', OVER_LINES, 'Press R to play again');
    }
  }

  /** Map a client-pixel pointer position to field coordinates. */
  function toField(clientX, clientY) {
    return {
      x: (clientX - view.cssX) / view.cssScale,
      y: (clientY - view.cssY) / view.cssScale,
    };
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toField };
}
