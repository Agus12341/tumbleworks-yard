// Rope distance joints and wheel axle joints, solved as position constraints.
// A rope only pulls when it is stretched past its rest length (it goes slack);
// an axle pin holds two anchor points together.
import { wake } from './physics.js';

/** A rope or rod between two bodies, anchored at local offsets from each centre. */
export function createDistanceJoint(a, b, ax, ay, bx, by, restLength, rope) {
  return { kind: 'distance', a, b, ax, ay, bx, by, restLength, rope: !!rope };
}

/** A pin: body b's local anchor stays glued to body a's local anchor. */
export function createPinJoint(a, b, ax, ay, bx, by) {
  return { kind: 'pin', a, b, ax, ay, bx, by, restLength: 0, rope: false };
}

function worldAnchor(b, lx, ly) {
  const c = Math.cos(b.angle);
  const s = Math.sin(b.angle);
  return { x: b.x + lx * c - ly * s, y: b.y + lx * s + ly * c };
}

/** Velocity of a body at a world point, including its spin. */
function velAt(b, px, py) {
  const rx = px - b.x;
  const ry = py - b.y;
  return { x: b.vx - b.av * ry, y: b.vy + b.av * rx };
}

/** Apply an impulse at a world point (linear plus the spin it causes). */
function applyImpulse(b, jx, jy, px, py) {
  const rx = px - b.x;
  const ry = py - b.y;
  b.vx += jx * b.invMass;
  b.vy += jy * b.invMass;
  b.av += (rx * jy - ry * jx) * b.invInertia;
}

/**
 * One velocity pass for pin joints: the two anchor points must move together,
 * or the axle tows its chassis by position alone and the wheels drift off it.
 * A sequential impulse along each axis, using the effective mass at the anchor.
 */
function solvePinVelocities(world) {
  for (const j of world.joints) {
    if (j.kind !== 'pin') continue;
    const pa = worldAnchor(j.a, j.ax, j.ay);
    const pb = worldAnchor(j.b, j.bx, j.by);
    const va = velAt(j.a, pa.x, pa.y);
    const vb = velAt(j.b, pb.x, pb.y);
    const dvx = vb.x - va.x;
    const dvy = vb.y - va.y;
    const raX = pa.x - j.a.x;
    const raY = pa.y - j.a.y;
    const rbX = pb.x - j.b.x;
    const rbY = pb.y - j.b.y;
    // X axis: the lever arm is the vertical offset from the centre.
    const mx = j.a.invMass + j.b.invMass + raY * raY * j.a.invInertia + rbY * rbY * j.b.invInertia;
    if (mx > 0) {
      const jx = -dvx / mx;
      applyImpulse(j.a, -jx, 0, pa.x, pa.y);
      applyImpulse(j.b, jx, 0, pb.x, pb.y);
    }
    const my = j.a.invMass + j.b.invMass + raX * raX * j.a.invInertia + rbX * rbX * j.b.invInertia;
    if (my > 0) {
      const jy = -dvy / my;
      applyImpulse(j.a, 0, -jy, pa.x, pa.y);
      applyImpulse(j.b, 0, jy, pb.x, pb.y);
    }
  }
}

/** One pass over every joint, nudging bodies so each joint holds. */
export function solveJoints(world) {
  for (let iter = 0; iter < 3; iter++) {
    for (const j of world.joints) {
      const pa = worldAnchor(j.a, j.ax, j.ay);
      const pb = worldAnchor(j.b, j.bx, j.by);
      let dx = pb.x - pa.x;
      let dy = pb.y - pa.y;
      const dist = Math.hypot(dx, dy) || 0.0001;
      const target = j.kind === 'pin' ? 0 : j.restLength;
      // A slack rope does nothing.
      if (j.rope && dist <= target) continue;
      const diff = dist - target;
      dx /= dist;
      dy /= dist;
      const invSum = j.a.invMass + j.b.invMass;
      if (invSum === 0) continue;
      const corr = (diff / invSum) * 0.8;
      if (!j.a.isStatic) {
        j.a.x += dx * corr * j.a.invMass;
        j.a.y += dy * corr * j.a.invMass;
      }
      if (!j.b.isStatic) {
        j.b.x -= dx * corr * j.b.invMass;
        j.b.y -= dy * corr * j.b.invMass;
      }
      if (j.a.sleeping) wake(j.a);
      if (j.b.sleeping) wake(j.b);
    }
  }
  solvePinVelocities(world);
}
