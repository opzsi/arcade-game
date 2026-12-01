// Grey scrap meteors: the thing to dodge. They fall faster than gold, some drift sideways
// across the field, and they tumble as they fall, so a meteor's path is readable a second out.
import { FIELD, SCRAP } from './config.js';
import { KIND_SCRAP } from './shards.js';

export function spawnScrap(item, wave, random) {
  item.active = true;
  item.kind = KIND_SCRAP;
  item.size = SCRAP.minSize + random() * (SCRAP.maxSize - SCRAP.minSize);
  item.x = random() * (FIELD.width - item.size);
  item.y = -item.size;
  item.speed = SCRAP.speed + SCRAP.speedPerWave * (wave - 1) + random() * SCRAP.speedJitter;
  item.drift = (random() - 0.5) * 2 * SCRAP.maxDrift;
  item.spin = (random() - 0.5) * 3.2;
  item.angle = random() * Math.PI * 2;
  // Irregular rock outline: five radii, fixed per meteor, drawn by the renderer.
  item.rock = [0.78, 1, 0.82, 0.95, 0.86].map((r) => r * (0.9 + random() * 0.2));
  item.value = 0;
}

/** Scrap spawn gap for this wave. */
export function scrapInterval(wave) {
  return Math.max(SCRAP.minInterval, SCRAP.interval * Math.pow(SCRAP.intervalScale, wave - 1));
}
