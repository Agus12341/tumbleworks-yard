// The three challenge cards: what to build, how to win, and the result banner.
// A challenge is won by the player's construction, not by a button: the tower
// must actually fall, the crate must actually land in the zone, the cart must
// actually roll across the bridge.
import { FIELD, GAP, ZONE, CART_START } from './config.js';
import { makeBeam, makeCart, makeCrate, makeGround } from './bodies.js';
import { createPinJoint } from './joints.js';
import { addBody } from './physics.js';

/** The three challenges, in card order. */
export const CHALLENGES = [
  { id: 'topple', title: 'Topple the tower', text: 'Swing the wrecking ball (T) and bring the tower down. 70% of its parts must fall.' },
  { id: 'zone', title: 'Land the crate', text: 'Drop a crate into the green painted zone on the right. It must come to rest inside.' },
  { id: 'bridge', title: 'Bridge the gap', text: 'Span the gap with beams, then roll the cart across. The cart must reach the far side.' },
];

export function createChallenges() {
  return { active: 'topple', won: null, bannerUntil: 0, score: 0, towerStart: [], cart: null, crate: null };
}

/** Lay out the yard for a challenge: ground, then that challenge's pieces. */
export function setupChallenge(game, id) {
  const { world } = game;
  world.bodies.length = 0;
  world.joints.length = 0;
  world.impacts.length = 0;
  world.time = 0;
  game.challenges.active = id;
  game.challenges.won = null;
  game.challenges.bannerUntil = 0;
  game.challenges.towerStart = [];
  game.challenges.cart = null;
  game.challenges.crate = null;
  game.tools.partsUsed = 0;
  game.mode = 'build';
  makeGround(world, addBody);
  if (id === 'topple') setupTower(game);
  if (id === 'zone') setupZone(game);
  if (id === 'bridge') setupBridge(game);
}

function setupTower(game) {
  const { world, challenges } = game;
  const cx = 330;
  // A tower of crates and beams, five levels high, standing on the ground.
  // Each level rests exactly on the one below (no gaps to drop through), so
  // the tower stands still until the wrecking ball earns its fall.
  const levels = [
    [makeCrate(cx - 32, 592, 0, 'tower'), makeCrate(cx + 32, 592, 0, 'tower')],
    [makeBeam(cx, 557, 0, false, 'tower')],
    [makeCrate(cx - 32, 522, 0, 'tower'), makeCrate(cx + 32, 522, 0, 'tower')],
    [makeBeam(cx, 487, 0, false, 'tower')],
    [makeCrate(cx - 32, 452, 0, 'tower'), makeCrate(cx + 32, 452, 0, 'tower')],
    [makeBeam(cx, 417, 0, false, 'tower')],
    [makeCrate(cx, 382, 0, 'tower')],
  ];
  for (const row of levels) {
    for (const b of row) {
      addBody(world, b);
      challenges.towerStart.push({ body: b, x: b.x, y: b.y, angle: b.angle });
    }
  }
}

function setupZone(game) {
  const { world, challenges } = game;
  // One crate on a ledge above the yard; the player drops it (or builds a ramp).
  const crate = makeCrate(1150, 302, 0, 'zone-crate');
  addBody(world, crate);
  challenges.crate = crate;
  // A small shelf to rest the crate on until play starts.
  const shelf = makeBeam(1150, 340, 0, false, 'shelf');
  shelf.isStatic = true;
  shelf.invMass = 0;
  shelf.invInertia = 0;
  addBody(world, shelf);
}

function setupBridge(game) {
  const { world, challenges } = game;
  const cart = makeCart(CART_START.x, CART_START.y, 'cart');
  addBody(world, cart.chassis);
  for (const w of cart.wheels) addBody(world, w);
  world.joints.push(createPinJoint(cart.chassis, cart.wheels[0], -38, 34, 0, 0));
  world.joints.push(createPinJoint(cart.chassis, cart.wheels[1], 38, 34, 0, 0));
  challenges.cart = cart.chassis;
  // Two long beams lying ready on the left bank, clear of the cart's wheels,
  // for the player to span the gap with.
  const spare1 = makeBeam(450, 600, 0, true, 'spare');
  const spare2 = makeBeam(450, 581, 0, true, 'spare');
  addBody(world, spare1);
  addBody(world, spare2);
}

/** Check the active challenge's win condition; returns the challenge id when just won. */
export function checkWin(game) {
  const { challenges, world } = game;
  if (challenges.won) return null;
  if (challenges.active === 'topple') {
    let fallen = 0;
    for (const s of challenges.towerStart) {
      const moved = Math.hypot(s.body.x - s.x, s.body.y - s.y);
      const tipped = Math.abs(s.body.angle - s.angle) > 0.5;
      if (moved > 60 || tipped) fallen++;
    }
    if (challenges.towerStart.length > 0 && fallen / challenges.towerStart.length >= 0.7) {
      return win(game, 'topple');
    }
  }
  if (challenges.active === 'zone') {
    const c = challenges.crate;
    if (c && !c.sleeping) {
      // Wait until it settles; a rolling crate is not a landed crate.
    } else if (c && c.x > ZONE.x0 && c.x < ZONE.x1 && c.y > FIELD.groundY - 60) {
      return win(game, 'zone');
    }
  }
  if (challenges.active === 'bridge') {
    const cart = challenges.cart;
    if (cart && cart.x > GAP.x1 + 40 && cart.y < FIELD.groundY + 40) {
      return win(game, 'bridge');
    }
  }
  return null;
}

function win(game, id) {
  const { challenges, tools } = game;
  challenges.won = id;
  challenges.bannerUntil = game.time + 4;
  challenges.score = Math.max(0, 100 - tools.partsUsed * 4);
  return id;
}

/** The challenge card for the given id. */
export function activeChallenge(id) {
  return CHALLENGES.find((c) => c.id === id) ?? CHALLENGES[0];
}
