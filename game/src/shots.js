// The screenshot scenes behind ?shot=cover|collapse|bridge|won. Each one plays
// the real rules forward from a fresh world for a fixed number of steps, so the
// frame is what a short game really looks like and the same seed always gives
// the same frame. After staging, the game freezes: the screenshot is stable.
import { STEP } from './config.js';
import { stepWorld } from './physics.js';
import { makeBeam } from './bodies.js';
import { setupChallenge } from './challenges.js';
import { topple } from './tools.js';
import { clearDust, spawnDust } from './render.js';

/** Steps of simulation in each staged scene. Tuned so the frame catches the action. */
const COLLAPSE_STEPS = 58;
const BRIDGE_STEPS = 78;
const WON_STEPS = 110;

function runSteps(game, n) {
  for (let i = 0; i < n; i++) {
    // The bridge cart's wind-up motor runs here too, as in live play.
    if (game.challenges.active === 'bridge') {
      for (const b of game.world.bodies) {
        if (b.label === 'Wheel' && b.group === 'cart') b.av += (9 - b.av) * 0.35;
      }
    }
    stepWorld(game.world, STEP);
    game.time += STEP;
    for (const hit of game.world.impacts) spawnDust(hit.x, hit.y, hit.strength);
  }
}

/**
 * Set `game` to the named scene and freeze it. Any other name is the cover:
 * the finished tower standing, toolbar and challenge card in frame.
 */
export function stageShot(name, game) {
  clearDust();
  game.frozen = true;
  if (name === 'collapse') {
    setupChallenge(game, 'topple');
    topple(game);
    runSteps(game, COLLAPSE_STEPS);
    return;
  }
  if (name === 'bridge') {
    setupChallenge(game, 'bridge');
    // The player's bridge, already built: one long beam spanning the gap, its
    // deck near flush with the banks so the cart can roll straight on.
    const beam = makeBeam(970, 620, 0, true, 'player-bridge');
    game.world.bodies.push(beam);
    game.tools.partsUsed += 1;
    // A rolling start, matching the wheel speed so nothing skids: the cart is
    // already moving when the frame is taken, mid-gap.
    const cart = game.challenges.cart;
    if (cart) {
      cart.vx = 240;
      for (const w of game.world.bodies.filter((b) => b.label === 'Wheel')) w.av = 9.2;
    }
    game.mode = 'simulate';
    runSteps(game, BRIDGE_STEPS);
    return;
  }
  if (name === 'won') {
    setupChallenge(game, 'zone');
    // The shelf is gone: the crate drops straight into the painted zone.
    const shelf = game.world.bodies.find((b) => b.group === 'shelf');
    if (shelf) {
      const i = game.world.bodies.indexOf(shelf);
      game.world.bodies.splice(i, 1);
    }
    game.mode = 'simulate';
    runSteps(game, WON_STEPS);
    game.challenges.won = 'zone';
    game.challenges.score = Math.max(0, 100 - game.tools.partsUsed * 4);
    game.challenges.bannerUntil = game.time + 4;
    return;
  }
  setupChallenge(game, 'topple');
  game.mode = 'build';
  game.tools.ghostX = 640;
  game.tools.ghostY = 606;
}
