// The game's rules and state, with no drawing and no browser in it: the skiff, the pool of
// falling shards and meteors, spawning, collisions, score, lives, waves and Fever. step()
// advances one fixed step and returns what happened as bit flags, so the caller can react
// (sound, announcements) without the world knowing about screens or speakers. Nothing here
// allocates after createWorld returns.
import { FIELD, GOLD, LIVES, POOL_SIZE, RISK, SCRAP } from './config.js';
import { createPlayer, grantInvulnerability, resetPlayer, steerPlayer } from './player.js';
import { createShardSpawner, goldInterval, KIND_GOLD, KIND_RISK } from './shards.js';
import { scrapInterval, spawnScrap } from './hazards.js';
import { bankShard, createWaves, resetWaves, tickStorm } from './waves.js';
import {
  EVENT_CATCH, EVENT_FEVER, EVENT_HIT, EVENT_OVER, EVENT_RISK, EVENT_STORM, EVENT_WAVE,
  resolveItem, resolveMiss, shardPoints, startFever, tickFever,
} from './collisions.js';

// Re-exported so the loop (main.js) and the shot scenes read the same event flags.
export { EVENT_CATCH, EVENT_FEVER, EVENT_HIT, EVENT_OVER, EVENT_RISK, EVENT_STORM, EVENT_WAVE };

export function createWorld(random) {
  const player = createPlayer();
  const items = [];
  for (let index = 0; index < POOL_SIZE; index += 1) {
    items.push({
      active: false, kind: KIND_GOLD, x: 0, y: 0, size: 0, speed: 0, drift: 0,
      spin: 0, angle: 0, value: 0, rock: null,
    });
  }
  const waves = createWaves();
  const spawner = createShardSpawner(random);
  const state = {
    player, items, waves,
    score: 0, lives: LIVES,
    combo: 0, bestCombo: 0, riskStreak: 0,
    fever: 0, cause: '', causeTimer: 0,
    bestWave: 1, elapsed: 0,
    goldTimer: 0, riskTimer: 0, scrapTimer: 0,
  };
  // Item rects for the overlap test are the pool items themselves (width/height set from
  // size each step, in step()).

  function reset() {
    resetPlayer(player);
    resetWaves(waves);
    for (const item of items) item.active = false;
    state.score = 0;
    state.lives = LIVES;
    state.combo = 0;
    state.bestCombo = 0;
    state.riskStreak = 0;
    state.fever = 0;
    state.cause = '';
    state.causeTimer = 0;
    state.bestWave = 1;
    state.elapsed = 0;
    state.goldTimer = 0.6;
    state.riskTimer = RISK.interval;
    state.scrapTimer = 1.4;
    spawner.pickPattern(1);
  }

  function freeItem() {
    for (let index = 0; index < items.length; index += 1) if (!items[index].active) return items[index];
    return null;
  }

  function spawnTimers(dt) {
    state.goldTimer -= dt;
    if (state.goldTimer <= 0) {
      // Cap the gold in the air: with a handful falling at once a good player can catch
      // most of them, so a combo can actually grow instead of breaking on every row.
      // A storm lifts the cap: its dense rain is the point.
      const goldCap = waves.storm ? 9 : 3;
      let gold = 0;
      for (let index = 0; index < items.length; index += 1) {
        if (items[index].active && items[index].kind === KIND_GOLD) gold += 1;
      }
      const item = gold < goldCap ? freeItem() : null;
      if (item) spawner.spawnGold(item, waves.wave, waves.storm);
      state.goldTimer += goldInterval(waves.wave, waves.storm);
    }
    state.riskTimer -= dt;
    if (state.riskTimer <= 0) {
      const item = freeItem();
      if (item) spawner.spawnRisk(item, waves.wave);
      state.riskTimer += RISK.interval + random() * 1.6;
    }
    state.scrapTimer -= dt;
    if (state.scrapTimer <= 0) {
      const item = freeItem();
      if (item) spawnScrap(item, waves.wave, random);
      state.scrapTimer += scrapInterval(waves.wave);
    }
  }

  const hooks = {
    catchGold(item) {
      state.combo += 1;
      if (state.combo > state.bestCombo) state.bestCombo = state.combo;
      state.riskStreak = 0;
      state.score += shardPoints(state, item);
      return EVENT_CATCH | waveEvent(bankShard(waves));
    },
    catchRisk(item) {
      state.combo += 1;
      if (state.combo > state.bestCombo) state.bestCombo = state.combo;
      state.riskStreak += 1;
      state.score += shardPoints(state, item);
      let events = EVENT_RISK | waveEvent(bankShard(waves));
      if (state.riskStreak >= 3) {
        startFever(state);
        events |= EVENT_FEVER;
      }
      return events;
    },
    hitScrap() {
      state.lives -= 1;
      state.combo = 0;
      state.riskStreak = 0;
      state.fever = 0;
      state.cause = 'HIT BY SCRAP';
      state.causeTimer = 1.4;
      grantInvulnerability(player);
      if (state.lives <= 0) return EVENT_HIT | EVENT_OVER;
      return EVENT_HIT;
    },
  };

  function waveEvent(change) {
    if (change === 'storm') return EVENT_STORM;
    if (change === 'wave' || change === 'stormEnd') return EVENT_WAVE;
    return 0;
  }

  /**
   * One fixed step. `steer` is {x, y} keys plus an optional mouse target in field
   * coordinates. With `harmless` set (the title screen's backdrop) things fall but nothing
   * touches the player and nothing scores.
   */
  function step(dt, steer, harmless) {
    let events = 0;
    state.elapsed += dt;
    if (state.bestWave < waves.wave) state.bestWave = waves.wave;
    if (state.causeTimer > 0) state.causeTimer = Math.max(0, state.causeTimer - dt);
    if (tickFever(state, dt)) state.fever = 0;
    const stormChange = tickStorm(waves, dt);
    if (stormChange === 'stormEnd') events |= EVENT_WAVE;

    steerPlayer(player, steer, steer.mouse || null, dt);
    if (!harmless) spawnTimers(dt);

    for (let index = 0; index < items.length; index += 1) {
      const item = items[index];
      if (!item.active) continue;
      item.y += item.speed * dt;
      item.x += item.drift * dt;
      item.angle += item.spin * dt;
      if (item.x < -item.size) item.x = -item.size;
      if (item.x > FIELD.width) item.x = FIELD.width;
      if (item.y > FIELD.height + item.size) {
        item.active = false;
        if (!harmless) resolveMiss(state, item);
        continue;
      }
      if (harmless) continue;
      item.width = item.size;
      item.height = item.size;
      if (item.x < player.x + player.width && item.x + item.width > player.x
        && item.y < player.y + player.height && item.y + item.height > player.y) {
        events |= resolveItem(state, item, hooks);
        if (events & EVENT_OVER) break;
      }
    }
    return events;
  }

  reset();
  return { state, reset, step };
}
