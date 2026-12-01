// The screenshot scenes behind ?shot=start|play|storm|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a simple autopilot
// (chase the lowest shard, keep clear of meteors), so the frame is what a short game really
// looks like and the same seed always gives the same frame. The end scene's pilot looks only
// a moment ahead, so it is caught out once the meteors speed up, as a hurried player is.
import { FIELD, PLAYER, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { KIND_RISK, KIND_SCRAP } from './shards.js';
import { SCREEN_OVER, SCREEN_PLAY } from './render.js';
import { startFever } from './collisions.js';

const START_SECONDS = 7;
const PLAY_SECONDS = 30;
const STORM_SECONDS = 8;
const END_LIMIT_SECONDS = 600;
const HORIZON_PLAY = 0.8;
const HORIZON_END = 0.22;
const SAMPLE = 1 / 30;
const DIRECTIONS = [0, -1, 1];
/** Extra room, each side, it keeps between the skiff and a meteor. */
const MARGIN = 14;

/** Seconds until moving in `direction` (-1, 0, 1) runs the skiff into a meteor; Infinity when it never does. */
function timeToHit(state, direction, horizon) {
  const player = state.player;
  for (let t = SAMPLE; t <= horizon; t += SAMPLE) {
    const x = Math.min(FIELD.width - player.width, Math.max(0, player.x + direction * PLAYER.speedX * t));
    for (let index = 0; index < state.items.length; index += 1) {
      const item = state.items[index];
      if (!item.active || item.kind !== KIND_SCRAP) continue;
      const y = item.y + item.speed * t;
      const ix = item.x + item.drift * t;
      if (y + item.size > player.y && y < player.y + player.height
        && ix < x + player.width + MARGIN && ix + item.size > x - MARGIN) return t;
    }
  }
  return Infinity;
}

/**
 * Pick the shard to chase: the one with the least slack, the time it has left to fall
 * minus the time the skiff needs to get under it. Chasing the tightest deadline means no
 * shard is left to become unreachable while the pilot is busy with another.
 */
function pickTarget(state) {
  const player = state.player;
  const centre = player.x + player.width / 2;
  let best = null;
  let bestSlack = Infinity;
  for (let index = 0; index < state.items.length; index += 1) {
    const item = state.items[index];
    if (!item.active || item.kind === KIND_SCRAP) continue;
    const tBottom = (FIELD.height - item.y) / item.speed;
    const tReach = Math.abs(item.x + item.size / 2 - centre) / PLAYER.speedX;
    const slack = tBottom - tReach;
    if (slack < 0) continue;
    if (slack < bestSlack) {
      bestSlack = slack;
      best = item;
    }
  }
  if (best) return best;
  // Nothing reachable: the lowest shard, for the centre fallback below.
  let lowest = null;
  for (let index = 0; index < state.items.length; index += 1) {
    const item = state.items[index];
    if (item.active && item.kind !== KIND_SCRAP && (lowest === null || item.y > lowest.y)) lowest = item;
  }
  return lowest;
}

/** Of the safe ways to move, the one toward the target shard (or the centre); the pilot only
 * dodges a meteor at the last moment, so it stays glued to its shard and the combo lives.
 * With `dodge` off the pilot chases shards and never dodges: a hurried player, who gets caught. */
function autopilot(state, horizon, dodge = true) {
  const player = state.player;
  const shard = pickTarget(state);
  const target = shard === null ? FIELD.width / 2 : shard.x + shard.size / 2;
  const centre = player.x + player.width / 2;
  const wanted = target > centre + 8 ? 1 : target < centre - 8 ? -1 : 0;
  if (!dodge) return { x: wanted, y: 0, mouse: null };
  if (timeToHit(state, wanted, horizon) >= 0.35) return { x: wanted, y: 0, mouse: null };
  let best = wanted;
  let bestTime = timeToHit(state, wanted, horizon);
  for (let index = 0; index < DIRECTIONS.length; index += 1) {
    const time = timeToHit(state, DIRECTIONS[index], horizon);
    if (time > bestTime) {
      bestTime = time;
      best = DIRECTIONS[index];
    }
  }
  return { x: best, y: 0, mouse: null };
}

/** True when a risk shard is on screen, mid-fall, where the frame can show it. */
function riskVisible(state) {
  for (let index = 0; index < state.items.length; index += 1) {
    const item = state.items[index];
    if (item.active && item.kind === KIND_RISK && item.y > 60 && item.y < 520) return true;
  }
  return false;
}

/**
 * Set `world` to the named scene (start, play, storm or end; any other name is start) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name === 'storm') {
    // Force wave 3, the first storm, and play through it with Fever lit.
    state.waves.wave = 3;
    state.waves.storm = true;
    state.waves.stormTimer = 20;
    startFever(state);
    state.fever = 5;
    for (let index = 0; index < STORM_SECONDS / STEP; index += 1) {
      world.step(STEP, autopilot(state, HORIZON_PLAY), false);
      if (state.lives === 0) break;
    }
    // Light Fever again at the end so the frame shows it burning, not spent.
    startFever(state);
    return { screen: SCREEN_PLAY, best: state.score };
  }
  if (name === 'play') {
    for (let index = 0; index < PLAY_SECONDS / STEP; index += 1) {
      world.step(STEP, autopilot(state, HORIZON_PLAY), false);
      if (state.lives === 0) break;
    }
    // Keep playing until a real high-combo moment with a risk shard in frame, so the shot
    // shows the scoring system paying for risk; fall back to the frame we have. If the
    // pilot dies while waiting, show the game over it really reached, not a fake play frame.
    for (let index = 0; index < 60 / STEP; index += 1) {
      if (state.combo >= 8 && riskVisible(state)) break;
      if (state.lives === 0) return { screen: SCREEN_OVER, best: state.score };
      if (state.waves.wave > 3) break;
      world.step(STEP, autopilot(state, HORIZON_PLAY), false);
    }
    return { screen: SCREEN_PLAY, best: state.score };
  }
  if (name === 'end') {
    // A hurried player: chases shards, never dodges, so the meteors catch it.
    let over = false;
    for (let index = 0; index < END_LIMIT_SECONDS / STEP; index += 1) {
      if (world.step(STEP, autopilot(state, HORIZON_END, false), false) & EVENT_OVER) {
        over = true;
        break;
      }
    }
    // Still alive (a lucky run): stand still and let the next meteor finish it.
    for (let index = 0; index < 120 / STEP && !over; index += 1) {
      if (world.step(STEP, { x: 0, y: 0, mouse: null }, false) & EVENT_OVER) over = true;
    }
    return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: state.score };
  }
  for (let index = 0; index < START_SECONDS / STEP; index += 1) {
    world.step(STEP, autopilot(state, HORIZON_PLAY), false);
    if (state.lives === 0) break;
  }
  return { screen: SCREEN_PLAY, best: 0 };
}
