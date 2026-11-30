// Body factory: every part the yard builds with, each with its material.
// A part's look (colour, label) travels with it so the renderer never guesses.
import { createBody } from './physics.js';
import { MATERIALS, PALETTE, PARTS } from './config.js';

function spawn(opts) {
  const mat = MATERIALS[opts.material];
  return createBody({ ...opts, density: mat.density, friction: mat.friction, restitution: mat.restitution });
}

export function makeBeam(x, y, angle, long, group) {
  const def = long ? PARTS.beamLong : PARTS.beam;
  return spawn({
    shape: 'box', x, y, angle, w: def.w, h: def.h, material: 'wood',
    label: def.label, group: group || '', color: PALETTE.wood,
  });
}

export function makeCrate(x, y, angle, group) {
  return spawn({
    shape: 'box', x, y, angle: angle || 0, w: PARTS.crate.w, h: PARTS.crate.h, material: 'wood',
    label: 'Crate', group: group || '', color: PALETTE.crate,
  });
}

export function makeBarrel(x, y, group) {
  return spawn({
    shape: 'circle', x, y, r: PARTS.barrel.r, material: 'steel',
    label: 'Barrel', group: group || '', color: PALETTE.steel,
  });
}

export function makeWheel(x, y, group) {
  return spawn({
    shape: 'circle', x, y, r: PARTS.wheel.r, material: 'rubber',
    label: 'Wheel', group: group || '', color: PALETTE.rubber,
  });
}

export function makeBall(x, y, group) {
  return spawn({
    shape: 'circle', x, y, r: PARTS.ball.r, material: 'steel',
    label: 'Wrecking ball', group: group || '', color: PALETTE.steelDark,
  });
}

/** The bridge cart: a wooden chassis on two rubber wheels, pinned by axle joints. */
export function makeCart(x, y, group) {
  const chassis = spawn({
    shape: 'box', x, y, w: 110, h: 26, material: 'wood',
    label: 'Cart', group: group || '', color: PALETTE.woodLight,
  });
  const wheelL = makeWheel(x - 38, y + 34, group);
  const wheelR = makeWheel(x + 38, y + 34, group);
  return { chassis, wheels: [wheelL, wheelR] };
}

/** The yard itself: ground in two slabs with the bridge gap between them, plus walls. */
export function makeGround(world, addBody) {
  const ground = (x, w) => spawn({
    shape: 'box', x, y: 620 + 50, w, h: 100, material: 'wood',
    isStatic: true, label: 'Ground', color: PALETTE.ground,
  });
  // Ground slabs: left of the gap, and right of the gap (the zone sits on it).
  addBody(world, ground(440, 880));
  addBody(world, ground(1170, 220));
  // Side walls keep runaway parts in the yard.
  const wall = (x) => spawn({
    shape: 'box', x, y: 360, w: 40, h: 720, material: 'wood',
    isStatic: true, label: 'Wall', color: PALETTE.ground,
  });
  addBody(world, wall(-20));
  addBody(world, wall(1300));
}
