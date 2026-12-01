// Collisions: catches, hits, the combo multiplier and Fever. One rule, paid for with risk:
// catch gold to build the combo, miss one and it breaks; risk shards pay five times gold, and
// three risk catches in a row light a short Fever that doubles every point.
import { COMBO, FEVER } from './config.js';
import { KIND_GOLD, KIND_RISK, KIND_SCRAP } from './shards.js';

export const EVENT_CATCH = 1;
export const EVENT_RISK = 2;
export const EVENT_HIT = 4;
export const EVENT_OVER = 8;
export const EVENT_FEVER = 16;
export const EVENT_WAVE = 32;
export const EVENT_STORM = 64;

/** The multiplier for the current combo: +1 every COMBO.step catches, capped. */
export function comboMultiplier(combo) {
  return Math.min(COMBO.max, 1 + Math.floor(combo / COMBO.step));
}

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

/**
 * Resolve one falling thing against the skiff. `state` is the world's state; `onCatch`,
 * `onHit` and `onMiss` are the world's hooks (they score, sound and flash). Returns events.
 */
export function resolveItem(state, item, hooks) {
  const player = state.player;
  if (!overlaps(item, player)) return 0;
  if (item.kind === KIND_SCRAP) {
    if (state.player.invulnerable > 0) return 0;
    item.active = false;
    return hooks.hitScrap();
  }
  item.active = false;
  if (item.kind === KIND_RISK) return hooks.catchRisk(item);
  return hooks.catchGold(item);
}

/**
 * A shard that reached the bottom uncaught. A missed gold shard breaks the combo, and with
 * it the risk streak. A missed risk shard breaks only the risk streak: risk shards are a
 * bonus off the combo's chain, and chasing one to the edge must not cost the multiplier
 * the player built. Scrap reaching the bottom is a dodge, not a miss: nothing breaks.
 */
export function resolveMiss(state, item) {
  if (item.kind === KIND_GOLD) {
    state.combo = 0;
    state.riskStreak = 0;
    return true;
  }
  if (item.kind === KIND_RISK) {
    state.riskStreak = 0;
    return true;
  }
  return false;
}

/** Score a caught shard: base value times the combo multiplier, doubled in Fever. */
export function shardPoints(state, item) {
  const points = item.value * comboMultiplier(state.combo);
  return state.fever > 0 ? points * 2 : points;
}

/** Start Fever: double points, brighter colours, a rising tone, for FEVER.seconds. */
export function startFever(state) {
  state.fever = FEVER.seconds;
  state.riskStreak = 0;
}

/** Tick Fever down; returns true on the frame it ends. */
export function tickFever(state, dt) {
  if (state.fever <= 0) return false;
  state.fever = Math.max(0, state.fever - dt);
  return state.fever === 0;
}
