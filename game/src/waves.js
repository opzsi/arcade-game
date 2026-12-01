// Waves: the number climbs as shards are banked, each wave faster and denser than the last.
// Every third wave is a shard storm: a dense bonus rain on a short timer, then the next wave.
// The wave state lives here; the world asks it what to spawn and when the wave turns.
import { WAVE } from './config.js';

export function createWaves() {
  return {
    wave: 1,
    banked: 0,
    storm: false,
    stormTimer: 0,
    stormBanked: 0,
  };
}

export function resetWaves(waves) {
  waves.wave = 1;
  waves.banked = 0;
  waves.storm = false;
  waves.stormTimer = 0;
  waves.stormBanked = 0;
}

export function isStormWave(wave) {
  return wave % WAVE.stormEvery === 0;
}

/**
 * Called when a shard is banked. Returns 'wave' when the wave turns, 'storm' when a storm
 * wave starts, 'stormEnd' when a storm's timer runs out, or '' when nothing changes.
 */
export function bankShard(waves) {
  waves.banked += 1;
  if (waves.storm) {
    waves.stormBanked += 1;
    return '';
  }
  if (waves.banked >= WAVE.shardsPerWave) {
    waves.banked = 0;
    waves.wave = Math.min(WAVE.max, waves.wave + 1);
    if (isStormWave(waves.wave)) {
      waves.storm = true;
      waves.stormTimer = WAVE.stormSeconds;
      waves.stormBanked = 0;
      return 'storm';
    }
    return 'wave';
  }
  return '';
}

/** Tick the storm timer; returns 'stormEnd' when the storm is over and the wave turns. */
export function tickStorm(waves, dt) {
  if (!waves.storm) return '';
  waves.stormTimer -= dt;
  if (waves.stormTimer > 0) return '';
  waves.storm = false;
  waves.stormTimer = 0;
  waves.wave = Math.min(WAVE.max, waves.wave + 1);
  waves.banked = 0;
  return 'stormEnd';
}
