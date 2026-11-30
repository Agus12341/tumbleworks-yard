// The build/spawn toolbar: pick a part, drag to place it, rotate it, delete it.
// In build mode the world is paused so parts land exactly where the player
// puts them; Play starts the simulation, Topple swings the wrecking ball.
import { bodyAt, wake, wakeAll } from './physics.js';
import { makeBall, makeBarrel, makeBeam, makeCrate, makeWheel } from './bodies.js';
import { createDistanceJoint } from './joints.js';
import { FIELD, PARTS } from './config.js';

/** Toolbar buttons, in the order the page shows them. */
export const TOOLBAR = [
  { id: 'beam', label: 'Beam', key: '1' },
  { id: 'beamLong', label: 'Long beam', key: '2' },
  { id: 'crate', label: 'Crate', key: '3' },
  { id: 'barrel', label: 'Barrel', key: '4' },
  { id: 'wheel', label: 'Wheel', key: '5' },
  { id: 'rope', label: 'Rope', key: '6' },
  { id: 'ball', label: 'Wrecking ball', key: '7' },
];

/** Fresh toolbar state: beam selected, ghost at the yard's centre. */
export function createTools() {
  return {
    selected: 'beam',
    ghostX: FIELD.width / 2,
    ghostY: 300,
    ghostAngle: 0,
    snap: true,
    dragging: null,
    ropeFrom: null,
    partsUsed: 0,
  };
}

export function selectTool(tools, id) {
  if (TOOLBAR.some((t) => t.id === id)) {
    tools.selected = id;
    tools.ropeFrom = null;
  }
}

/** Snap a coordinate to the 10 px grid when snapping is on. */
function snap(v, on) {
  return on ? Math.round(v / 10) * 10 : v;
}

/** Build the selected part at the ghost's spot and drop it in the world. */
export function placeSelected(game) {
  const { tools, world } = game;
  const x = snap(tools.ghostX, tools.snap);
  const y = snap(tools.ghostY, tools.snap);
  const angle = tools.ghostAngle;
  let body = null;
  switch (tools.selected) {
    case 'beam': body = makeBeam(x, y, angle, false); break;
    case 'beamLong': body = makeBeam(x, y, angle, true); break;
    case 'crate': body = makeCrate(x, y, angle); break;
    case 'barrel': body = makeBarrel(x, y); break;
    case 'wheel': body = makeWheel(x, y); break;
    case 'ball': body = makeBall(x, y); break;
    case 'rope': return placeRope(game, x, y);
    default: return null;
  }
  if (body) {
    world.bodies.push(body);
    tools.partsUsed += 1;
    game.onPlaced?.(body);
  }
  return body;
}

/** Rope tool: first click picks an anchor body, second click ties the rope. */
function placeRope(game, x, y) {
  const { tools, world } = game;
  const hit = bodyAt(world, x, y);
  if (!hit) return null;
  if (!tools.ropeFrom) {
    tools.ropeFrom = hit;
    return null;
  }
  const a = tools.ropeFrom;
  const b = hit;
  tools.ropeFrom = null;
  if (a === b) return null;
  const rest = Math.hypot(b.x - a.x, b.y - a.y);
  world.joints.push(createDistanceJoint(a, b, 0, 0, 0, 0, rest, true));
  tools.partsUsed += 1;
  game.onPlaced?.(null);
  return b;
}

/** Delete the topmost body under the point, shelves included; returns it or null. */
export function deleteAt(game, x, y) {
  const hit = bodyAt(game.world, x, y, true);
  if (!hit) return null;
  const i = game.world.bodies.indexOf(hit);
  if (i >= 0) game.world.bodies.splice(i, 1);
  game.world.joints = game.world.joints.filter((j) => j.a !== hit && j.b !== hit);
  // The support is gone: anything resting on it must fall, not hang asleep.
  wakeAll(game.world);
  return hit;
}

/** Start dragging a placed body in build mode; returns the body or null. */
export function grabAt(game, x, y) {
  const hit = bodyAt(game.world, x, y);
  if (!hit) return null;
  wake(hit);
  return hit;
}

/** Move a dragged body with the pointer, waking it if the world is running. */
export function dragTo(game, body, x, y) {
  body.x = snap(x, game.tools.snap);
  body.y = snap(y, game.tools.snap);
  body.vx = 0;
  body.vy = 0;
  body.av = 0;
  wake(body);
}

/** Rotate the ghost (and a dragged beam) by 15 degrees. */
export function rotateGhost(tools) {
  tools.ghostAngle = (tools.ghostAngle + Math.PI / 12) % Math.PI;
}

/** Swing the wrecking ball: hang it from the crane and let it go. */
export function topple(game) {
  const { world } = game;
  const old = world.bodies.filter((b) => b.group === 'wrecker');
  for (const b of old) {
    const i = world.bodies.indexOf(b);
    if (i >= 0) world.bodies.splice(i, 1);
  }
  world.joints = world.joints.filter((j) => j.a.group !== 'wrecker' && j.b.group !== 'wrecker');
  wakeAll(world);
  const anchor = { x: 300, y: 40 };
  const ball = makeBall(anchor.x - 260, anchor.y + 300, 'wrecker');
  ball.vx = 420;
  world.bodies.push(ball);
  const crane = world.bodies.find((b) => b.label === 'Crane');
  if (crane) {
    world.joints.push(createDistanceJoint(crane, ball, 0, 0, 0, 0, 340, true));
  } else {
    // No crane body: anchor the rope to a fixed point above the yard.
    const pin = { x: anchor.x, y: anchor.y, angle: 0, isStatic: true, invMass: 0, invInertia: 0, sleeping: false, shape: 'circle', r: 1, label: 'Crane', group: 'wrecker' };
    world.bodies.push(pin);
    world.joints.push(createDistanceJoint(pin, ball, 0, 0, 0, 0, 340, true));
  }
  game.mode = 'simulate';
  return ball;
}

export function partLabel(id) {
  return PARTS[id]?.label ?? id;
}
