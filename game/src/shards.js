// Gold and risk shards: what they are, how they spawn, and how they fall. Patterns keep the
// rain readable: curtains (a row across the field), diagonals (a slanting line), spirals (a
// winding column), and plain rain. Risk shards are worth five times a gold shard, fall fast,
// and spawn near the screen edges, so chasing them is a real decision.
import { FIELD, GOLD, RISK } from './config.js';

export const KIND_GOLD = 0;
export const KIND_RISK = 1;
export const KIND_SCRAP = 2;

const PATTERNS = ['curtain', 'diagonal', 'spiral', 'rain'];

/**
 * A shard pattern's next spawn. The gold falls as one wandering stream: each spawn lands
 * near the last one's x, so consecutive shards are always within easy reach and a good
 * player can catch a long streak. The pattern shapes the stream: a curtain sweeps across
 * the field, a diagonal drifts steadily, a spiral winds, plain rain wanders. The stream
 * never jumps across the field when the pattern changes.
 */
export function createShardSpawner(random) {
  let pattern = 'rain';
  let patternLeft = 0;
  let angle = 0;
  let streamX = FIELD.width / 2;
  let streamDir = 1;
  // Height stagger inside a pattern: each shard in a curtain, diagonal or spiral starts a
  // little higher than the last, so the pattern arrives as a sequence the skiff can sweep
  // across and catch, instead of a row that lands all at once and breaks every combo.
  let stagger = 0;

  function pickPattern(wave) {
    pattern = wave < 2 ? 'rain' : PATTERNS[Math.floor(random() * PATTERNS.length)];
    patternLeft = 4 + Math.floor(random() * 4);
    // A spiral starts where the stream already is, so it never jumps.
    angle = Math.asin(Math.min(1, Math.max(-1, (streamX - FIELD.width / 2) / 340)));
    streamDir = random() < 0.5 ? -1 : 1;
    stagger = 0;
  }

  /** The next spawn's x, stepping the stream along the current pattern. */
  function patternX() {
    if (pattern === 'curtain' || pattern === 'diagonal') {
      const step = pattern === 'curtain' ? 145 : 130;
      streamX += step * streamDir;
      if (streamX > FIELD.width - 60) {
        streamX = FIELD.width - 60;
        streamDir = -1;
      } else if (streamX < 60) {
        streamX = 60;
        streamDir = 1;
      }
      return streamX;
    }
    if (pattern === 'spiral') {
      angle += 0.55;
      streamX = FIELD.width / 2 + Math.sin(angle) * 340;
      return streamX;
    }
    streamX += (random() - 0.5) * 360;
    streamX = Math.min(FIELD.width - 40, Math.max(40, streamX));
    return streamX;
  }

  function advancePattern(wave, storm) {
    // A storm rains dense and flat: no stagger, its density is the point.
    if (!storm && pattern !== 'rain') stagger += 115;
    patternLeft -= 1;
    if (patternLeft <= 0) pickPattern(wave);
  }

  function spawnGold(item, wave, storm) {
    item.active = true;
    item.kind = KIND_GOLD;
    item.size = GOLD.size + random() * 6;
    item.x = patternX();
    item.y = -item.size - (storm ? 0 : stagger);
    item.speed = GOLD.speed + GOLD.speedPerWave * (wave - 1) + random() * 40;
    if (storm) item.speed *= 1.15;
    item.drift = (random() - 0.5) * 36;
    item.spin = (random() - 0.5) * 2.4;
    item.angle = random() * Math.PI * 2;
    item.value = GOLD.points;
    advancePattern(wave, storm);
  }

  function spawnRisk(item, wave) {
    item.active = true;
    item.kind = KIND_RISK;
    item.size = RISK.size;
    // Near an edge, left or right, so the player must leave the safe middle to chase it.
    const left = random() < 0.5;
    item.x = left
      ? 20 + random() * RISK.edgeMargin
      : FIELD.width - 20 - RISK.edgeMargin - item.size + random() * RISK.edgeMargin;
    item.y = -item.size;
    item.speed = RISK.speed + RISK.speedPerWave * (wave - 1) + random() * 50;
    item.drift = 0;
    item.spin = (random() - 0.5) * 3;
    item.angle = 0;
    item.value = RISK.points;
  }

  pickPattern(1);
  return { spawnGold, spawnRisk, pickPattern };
}

/** Gold spawn gap for this wave; a storm rains much faster. */
export function goldInterval(wave, storm) {
  const base = Math.max(GOLD.minInterval, GOLD.interval * Math.pow(GOLD.intervalScale, wave - 1));
  return storm ? base * 0.28 : base;
}
