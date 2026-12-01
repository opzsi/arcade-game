// The salvage skiff: where it is, how it moves, and its brief invulnerability after a hit.
// Keys steer it in the frame they are pressed; the mouse steers it too, the skiff easing fast
// toward the pointer so the mouse answers in the same frame it moves.
import { FIELD, PLAYER } from './config.js';

export function createPlayer() {
  return {
    x: (FIELD.width - PLAYER.width) / 2,
    y: FIELD.skiffBottom - PLAYER.height,
    width: PLAYER.width,
    height: PLAYER.height,
    invulnerable: 0,
    /** Mouse steering target in field coordinates, or null when keys drive. */
    mouseX: null,
    mouseY: null,
  };
}

export function resetPlayer(player) {
  player.x = (FIELD.width - player.width) / 2;
  player.y = FIELD.skiffBottom - player.height;
  player.invulnerable = 0;
  player.mouseX = null;
  player.mouseY = null;
}

export function steerPlayer(player, dir, mouse, dt) {
  if (mouse && mouse.active) {
    // Mouse steering: chase the pointer fast, so it feels attached to the hand.
    const tx = Math.min(FIELD.width - player.width, Math.max(0, mouse.x - player.width / 2));
    const ty = Math.min(FIELD.skiffBottom - player.height, Math.max(FIELD.skiffTop, mouse.y - player.height / 2));
    const rate = 1 - Math.pow(0.0001, dt);
    player.x += (tx - player.x) * rate;
    player.y += (ty - player.y) * rate;
    player.mouseX = tx;
    player.mouseY = ty;
  } else {
    player.x = Math.min(FIELD.width - player.width, Math.max(0, player.x + dir.x * PLAYER.speedX * dt));
    player.y = Math.min(FIELD.skiffBottom - player.height, Math.max(FIELD.skiffTop, player.y + dir.y * PLAYER.speedY * dt));
    player.mouseX = null;
    player.mouseY = null;
  }
  if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);
}

/** True while the skiff is flashing after a hit and cannot be hurt again. */
export function isInvulnerable(player) {
  return player.invulnerable > 0;
}

export function grantInvulnerability(player) {
  player.invulnerable = PLAYER.invulnerable;
}
