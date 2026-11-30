// The impulse solver: gravity, collision pairs, friction, restitution and sleeping.
// Rigid rectangles and circles only, no library. Fixed timestep, substeps, and a
// deterministic contact order (bodies are solved in id order) so the same input
// always gives the same yard.
import { GRAVITY, SLEEP, SUBSTEPS } from './config.js';
import { solveJoints } from './joints.js';

let nextId = 1;

/** Make a body. Circles take r; boxes take w and h. Static bodies never move. */
export function createBody(opts) {
  const b = {
    id: nextId++,
    shape: opts.shape,
    x: opts.x,
    y: opts.y,
    angle: opts.angle || 0,
    vx: 0,
    vy: 0,
    av: 0,
    w: opts.w || 0,
    h: opts.h || 0,
    r: opts.r || 0,
    material: opts.material || 'wood',
    density: opts.density,
    friction: opts.friction,
    restitution: opts.restitution,
    isStatic: !!opts.isStatic,
    sleeping: false,
    sleepTimer: 0,
    label: opts.label || '',
    group: opts.group || '',
    color: opts.color || '',
  };
  const area = b.shape === 'circle' ? Math.PI * b.r * b.r : b.w * b.h;
  b.mass = b.isStatic ? 0 : b.density * area;
  b.invMass = b.mass > 0 ? 1 / b.mass : 0;
  if (b.shape === 'circle') {
    b.inertia = b.mass * b.r * b.r * 0.5;
  } else {
    b.inertia = b.mass * (b.w * b.w + b.h * b.h) / 12;
  }
  b.invInertia = b.inertia > 0 ? 1 / b.inertia : 0;
  return b;
}

/** Wake a sleeping body (a touch, a grab, or a hard knock does this). */
export function wake(body) {
  body.sleeping = false;
  body.sleepTimer = 0;
}

/** Wake every body: any structural change (a deletion, a reset) re-checks rest. */
export function wakeAll(world) {
  for (const b of world.bodies) wake(b);
}

/** A body's four corners, in yard coordinates. */
export function boxVertices(b) {
  const c = Math.cos(b.angle);
  const s = Math.sin(b.angle);
  const hw = b.w / 2;
  const hh = b.h / 2;
  const pts = [
    [-hw, -hh],
    [hw, -hh],
    [hw, hh],
    [-hw, hh],
  ];
  return pts.map(([px, py]) => ({ x: b.x + px * c - py * s, y: b.y + px * s + py * c }));
}

function project(vertices, ax, ay) {
  let min = Infinity;
  let max = -Infinity;
  for (const v of vertices) {
    const d = v.x * ax + v.y * ay;
    if (d < min) min = d;
    if (d > max) max = d;
  }
  return { min, max };
}

/** SAT overlap of two boxes: null when separated, else the shallowest push-out. */
function boxBox(a, b) {
  const va = boxVertices(a);
  const vb = boxVertices(b);
  const axes = [];
  const ca = Math.cos(a.angle);
  const sa = Math.sin(a.angle);
  const cb = Math.cos(b.angle);
  const sb = Math.sin(b.angle);
  axes.push({ x: ca, y: sa }, { x: -sa, y: ca }, { x: cb, y: sb }, { x: -sb, y: cb });
  let bestPen = Infinity;
  let bestAxis = null;
  for (const axis of axes) {
    const pa = project(va, axis.x, axis.y);
    const pb = project(vb, axis.x, axis.y);
    const overlap = Math.min(pa.max, pb.max) - Math.max(pa.min, pb.min);
    if (overlap <= 0) return null;
    if (overlap < bestPen) {
      bestPen = overlap;
      bestAxis = axis;
    }
  }
  // Face the axis from a toward b.
  let nx = bestAxis.x;
  let ny = bestAxis.y;
  if ((b.x - a.x) * nx + (b.y - a.y) * ny < 0) {
    nx = -nx;
    ny = -ny;
  }
  // Contact point: the average of every vertex of each box that lies inside the
  // other box (tested in that box's own frame, on both axes). One point has to
  // stand in for the whole contact face, and the face's centre is the honest
  // choice: a single corner would lever a resting box off its support, a corner
  // at a time. Testing on one axis only was wrong: a ground slab's far corners
  // pass a vertical test while standing far outside the box, and the averaged
  // point lands off-centre and spins the box.
  const inside = (v, b) => {
    const c = Math.cos(-b.angle);
    const s = Math.sin(-b.angle);
    const dx = v.x - b.x;
    const dy = v.y - b.y;
    const lx = dx * c - dy * s;
    const ly = dx * s + dy * c;
    return Math.abs(lx) <= b.w / 2 + 0.5 && Math.abs(ly) <= b.h / 2 + 0.5;
  };
  let sx = 0;
  let sy = 0;
  let count = 0;
  for (const v of vb) {
    if (inside(v, a)) {
      sx += v.x;
      sy += v.y;
      count++;
    }
  }
  for (const v of va) {
    if (inside(v, b)) {
      sx += v.x;
      sy += v.y;
      count++;
    }
  }
  const px = count > 0 ? sx / count : (a.x + b.x) / 2;
  const py = count > 0 ? sy / count : (a.y + b.y) / 2;
  return { nx, ny, px, py, pen: bestPen };
}

/** Circle against a box: null when separated. Normal points from the box to the circle. */
function circleBox(circle, box) {
  const c = Math.cos(-box.angle);
  const s = Math.sin(-box.angle);
  const dx = circle.x - box.x;
  const dy = circle.y - box.y;
  const lx = dx * c - dy * s;
  const ly = dx * s + dy * c;
  const cx = Math.max(-box.w / 2, Math.min(box.w / 2, lx));
  const cy = Math.max(-box.h / 2, Math.min(box.h / 2, ly));
  const ox = lx - cx;
  const oy = ly - cy;
  const d2 = ox * ox + oy * oy;
  if (d2 > circle.r * circle.r) return null;
  const cc = Math.cos(box.angle);
  const ss = Math.sin(box.angle);
  if (d2 > 1e-9) {
    const d = Math.sqrt(d2);
    const wx = (ox / d) * cc - (oy / d) * ss;
    const wy = (ox / d) * ss + (oy / d) * cc;
    return { nx: wx, ny: wy, px: box.x + cx * cc - cy * ss, py: box.y + cx * ss + cy * cc, pen: circle.r - d };
  }
  // Centre inside the box: push out along the shallowest face.
  const px = box.w / 2 - Math.abs(lx);
  const py = box.h / 2 - Math.abs(ly);
  if (px < py) {
    const sign = lx >= 0 ? 1 : -1;
    return { nx: sign * cc, ny: sign * ss, px: circle.x, py: circle.y, pen: circle.r + px };
  }
  const sign = ly >= 0 ? 1 : -1;
  return { nx: -sign * ss, ny: sign * cc, px: circle.x, py: circle.y, pen: circle.r + py };
}

/** Circle against circle: null when separated. Normal points from a to b. */
function circleCircle(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d2 = dx * dx + dy * dy;
  const rSum = a.r + b.r;
  if (d2 >= rSum * rSum) return null;
  const d = Math.sqrt(d2) || 0.0001;
  return { nx: dx / d, ny: dy / d, px: a.x + (dx / d) * a.r, py: a.y + (dy / d) * a.r, pen: rSum - d };
}

/** One contact between two bodies, or null. Normal always points from a to b. */
export function collide(a, b) {
  if (a.shape === 'circle' && b.shape === 'circle') return circleCircle(a, b);
  if (a.shape === 'circle' && b.shape === 'box') {
    const c = circleBox(a, b);
    if (!c) return null;
    return { nx: -c.nx, ny: -c.ny, px: c.px, py: c.py, pen: c.pen };
  }
  if (a.shape === 'box' && b.shape === 'circle') return circleBox(b, a);
  return boxBox(a, b);
}

function cross(ax, ay, bx, by) {
  return ax * by - ay * bx;
}

/** Velocity of a body at a world point, including its spin. */
function pointVelocity(b, px, py) {
  const rx = px - b.x;
  const ry = py - b.y;
  return { x: b.vx - b.av * ry, y: b.vy + b.av * rx };
}

/**
 * Solve one contact's velocity with a sequential impulse: bounce when the
 * incoming speed earns it, friction clamped by the normal impulse.
 * A sleeping body counts as static here (its inverse mass is zero): the stack
 * above it rests on it solidly instead of shoving it around a little every
 * step, which is what made tall towers walk apart. Returns the normal impulse
 * magnitude, for dust and sound.
 */
function solveContact(a, b, c, restitutionVelocity) {
  const aIM = (a.isStatic || a.sleeping) ? 0 : a.invMass;
  const aII = (a.isStatic || a.sleeping) ? 0 : a.invInertia;
  const bIM = (b.isStatic || b.sleeping) ? 0 : b.invMass;
  const bII = (b.isStatic || b.sleeping) ? 0 : b.invInertia;
  const raX = c.px - a.x;
  const raY = c.py - a.y;
  const rbX = c.px - b.x;
  const rbY = c.py - b.y;
  const va = pointVelocity(a, c.px, c.py);
  const vb = pointVelocity(b, c.px, c.py);
  const rvx = vb.x - va.x;
  const rvy = vb.y - va.y;
  const vn = rvx * c.nx + rvy * c.ny;
  if (vn > 0) return 0;
  const raCn = cross(raX, raY, c.nx, c.ny);
  const rbCn = cross(rbX, rbY, c.nx, c.ny);
  const massSum = aIM + bIM + raCn * raCn * aII + rbCn * rbCn * bII;
  if (massSum === 0) return 0;
  const e = vn < restitutionVelocity ? Math.min(a.restitution, b.restitution) : 0;
  let jn = (-(1 + e) * vn) / massSum;
  if (jn < 0) jn = 0;
  const jx = jn * c.nx;
  const jy = jn * c.ny;
  a.vx -= jx * aIM;
  a.vy -= jy * aIM;
  a.av -= cross(raX, raY, jx, jy) * aII;
  b.vx += jx * bIM;
  b.vy += jy * bIM;
  b.av += cross(rbX, rbY, jx, jy) * bII;
  // Friction, clamped by the normal impulse just applied.
  const mu = Math.sqrt(a.friction * b.friction);
  const tx = -c.ny;
  const ty = c.nx;
  const vt = (vb.x - va.x) * tx + (vb.y - va.y) * ty;
  const raCt = cross(raX, raY, tx, ty);
  const rbCt = cross(rbX, rbY, tx, ty);
  const massT = aIM + bIM + raCt * raCt * aII + rbCt * rbCt * bII;
  let jt = -vt / massT;
  jt = Math.max(-mu * jn, Math.min(mu * jn, jt));
  a.vx -= jt * tx * aIM;
  a.vy -= jt * ty * aIM;
  a.av -= cross(raX, raY, jt * tx, jt * ty) * aII;
  b.vx += jt * tx * bIM;
  b.vy += jt * ty * bIM;
  b.av += cross(rbX, rbY, jt * tx, jt * ty) * bII;
  return jn;
}

/**
 * Push two overlapping bodies apart along the contact normal, split by inverse
 * mass, with a hair of slop. This runs ONCE per substep, after the velocity
 * iterations: repeating it per iteration re-applies the same stale penetration
 * and launches a resting stack apart, a corner at a time. A sleeping body
 * counts as static here, as in the velocity solve.
 */
function pushApart(a, b, c) {
  const aIM = (a.isStatic || a.sleeping) ? 0 : a.invMass;
  const bIM = (b.isStatic || b.sleeping) ? 0 : b.invMass;
  const slop = 0.5;
  const corr = Math.max(c.pen - slop, 0) * 0.8 / (aIM + bIM || 1);
  a.x -= c.nx * corr * aIM;
  a.y -= c.ny * corr * aIM;
  b.x += c.nx * corr * bIM;
  b.y += c.ny * corr * bIM;
}

/** A fresh world: the yard's bodies, joints and the impacts of the last step. */
export function createWorld() {
  return { bodies: [], joints: [], impacts: [], time: 0 };
}

export function addBody(world, body) {
  world.bodies.push(body);
  return body;
}

export function removeBody(world, body) {
  const i = world.bodies.indexOf(body);
  if (i >= 0) world.bodies.splice(i, 1);
  world.joints = world.joints.filter((j) => j.a !== body && j.b !== body);
}

/** Advance the world one fixed step. Impacts of hard knocks are collected for dust and sound. */
export function stepWorld(world, dt) {
  world.impacts.length = 0;
  const h = dt / SUBSTEPS;
  for (let s = 0; s < SUBSTEPS; s++) {
    for (const b of world.bodies) {
      if (b.isStatic || b.sleeping) continue;
      b.vy += GRAVITY * h;
    }
    solveJoints(world);
    const contacts = [];
    const bodies = world.bodies;
    // Bodies pinned together by an axle joint never collide with each other:
    // a cart's wheels tuck under its chassis, and the solver must not push
    // them apart. (Rope joints do not disable collision.)
    const pinned = new Set();
    for (const j of world.joints) {
      if (j.kind === 'pin') pinned.add(`${j.a.id}:${j.b.id}`);
    }
    for (let i = 0; i < bodies.length; i++) {
      for (let j = i + 1; j < bodies.length; j++) {
        const a = bodies[i];
        const b = bodies[j];
        if (a.isStatic && b.isStatic) continue;
        if (a.sleeping && b.sleeping) continue;
        if (pinned.has(`${a.id}:${b.id}`) || pinned.has(`${b.id}:${a.id}`)) continue;
        const c = collide(a, b);
        if (c) contacts.push({ a, b, ...c });
      }
    }
    for (const c of contacts) {
      // A knock from a moving body wakes a sleeper; the static ground never
      // does, and a body merely resting on the sleeper does not either: the
      // partner has to be coming in fast (a wrecking ball, a dropped crate).
      const speedA = Math.hypot(c.a.vx, c.a.vy) + Math.abs(c.a.av) * 20;
      const speedB = Math.hypot(c.b.vx, c.b.vy) + Math.abs(c.b.av) * 20;
      if (c.a.sleeping && !c.b.isStatic && speedB > 150) wake(c.a);
      if (c.b.sleeping && !c.a.isStatic && speedA > 150) wake(c.b);
    }
    for (let iter = 0; iter < 20; iter++) {
      for (const c of contacts) {
        const jn = solveContact(c.a, c.b, c, -60);
        if (s === SUBSTEPS - 1 && iter === 0 && jn > 900) {
          world.impacts.push({ x: c.px, y: c.py, strength: Math.min(jn / 4000, 1) });
        }
      }
    }
    // Positional passes per substep: the velocities above did not move any
    // body, so these penetrations are still the true ones. Two passes settle
    // a tall stack; one leaves it sinking a little every step.
    for (const c of contacts) pushApart(c.a, c.b, c);
    for (const c of contacts) pushApart(c.a, c.b, c);
    for (const b of world.bodies) {
      if (b.isStatic || b.sleeping) continue;
      b.x += b.vx * h;
      b.y += b.vy * h;
      b.angle += b.av * h;
      // Mild air drag keeps wild spins honest.
      b.vx *= 0.9995;
      b.av *= 0.999;
    }
  }
  world.time += dt;
  // Sleep: bodies barely moving, on the ground or in a pile, take a nap.
  for (const b of world.bodies) {
    if (b.isStatic) continue;
    const speed = Math.hypot(b.vx, b.vy) + Math.abs(b.av) * 20;
    if (speed < SLEEP.speed) {
      b.sleepTimer += dt;
      if (b.sleepTimer > SLEEP.time) {
        b.sleeping = true;
        b.vx = 0;
        b.vy = 0;
        b.av = 0;
      }
    } else {
      b.sleepTimer = 0;
    }
  }
}

/** The body whose shape contains the point, topmost last, or null. Static bodies
 *  count only when `includeStatic` is set (deleting a shelf, never the ground). */
export function bodyAt(world, x, y, includeStatic = false) {
  for (let i = world.bodies.length - 1; i >= 0; i--) {
    const b = world.bodies[i];
    if (b.isStatic && !includeStatic) continue;
    if (b.isStatic && (b.label === 'Ground' || b.label === 'Wall')) continue;
    if (b.shape === 'circle') {
      if (Math.hypot(x - b.x, y - b.y) <= b.r) return b;
    } else {
      const c = Math.cos(-b.angle);
      const s = Math.sin(-b.angle);
      const dx = x - b.x;
      const dy = y - b.y;
      const lx = dx * c - dy * s;
      const ly = dx * s + dy * c;
      if (Math.abs(lx) <= b.w / 2 && Math.abs(ly) <= b.h / 2) return b;
    }
  }
  return null;
}
