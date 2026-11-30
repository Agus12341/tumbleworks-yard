// Canvas drawing: a dusk-orange yard with textured materials, dust that shows
// force, and a ghost preview so the player can place parts precisely.
import { FIELD, GAP, PALETTE, ZONE } from './config.js';
import { boxVertices } from './physics.js';

let dust = [];
let rngState = 123456789;

/** Deterministic dust jitter, so a screenshot scene renders the same every run. */
function dustRand() {
  rngState = (rngState * 1664525 + 1013904223) >>> 0;
  return rngState / 4294967296;
}

/** Burst of dust at a hard knock; strength 0-1. */
export function spawnDust(x, y, strength) {
  const n = Math.round(4 + strength * 14);
  for (let i = 0; i < n; i++) {
    dust.push({
      x, y,
      vx: (dustRand() - 0.5) * 260,
      vy: -dustRand() * 160 - 20,
      life: 0.5 + dustRand() * 0.5,
      age: 0,
      size: 3 + dustRand() * 7 * (0.5 + strength),
    });
  }
  if (dust.length > 240) dust.splice(0, dust.length - 240);
}

export function clearDust() {
  dust = [];
  rngState = 123456789;
}

function drawSky(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  g.addColorStop(0, PALETTE.skyTop);
  g.addColorStop(0.55, PALETTE.skyMid);
  g.addColorStop(1, PALETTE.skyLow);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  // Low sun.
  ctx.fillStyle = PALETTE.sun;
  ctx.beginPath();
  ctx.arc(1050, 150, 46, 0, Math.PI * 2);
  ctx.fill();
}

function drawGround(ctx) {
  ctx.fillStyle = PALETTE.ground;
  ctx.fillRect(0, FIELD.groundY, GAP.x0, FIELD.height - FIELD.groundY);
  ctx.fillRect(GAP.x1, FIELD.groundY, FIELD.width - GAP.x1, FIELD.height - FIELD.groundY);
  ctx.fillStyle = PALETTE.groundTop;
  ctx.fillRect(0, FIELD.groundY, GAP.x0, 8);
  ctx.fillRect(GAP.x1, FIELD.groundY, FIELD.width - GAP.x1, 8);
  // Hazard stripes on the gap's lips.
  ctx.save();
  ctx.beginPath();
  ctx.rect(GAP.x0 - 26, FIELD.groundY, 26, 14);
  ctx.rect(GAP.x1, FIELD.groundY, 26, 14);
  ctx.clip();
  for (let x = -14; x < 60; x += 14) {
    ctx.fillStyle = PALETTE.hazard;
    ctx.beginPath();
    ctx.moveTo(GAP.x0 - 26 + x, FIELD.groundY + 14);
    ctx.lineTo(GAP.x0 - 26 + x + 7, FIELD.groundY);
    ctx.lineTo(GAP.x0 - 26 + x + 14, FIELD.groundY);
    ctx.lineTo(GAP.x0 - 26 + x + 7, FIELD.groundY + 14);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(GAP.x1 + x, FIELD.groundY + 14);
    ctx.lineTo(GAP.x1 + x + 7, FIELD.groundY);
    ctx.lineTo(GAP.x1 + x + 14, FIELD.groundY);
    ctx.lineTo(GAP.x1 + x + 7, FIELD.groundY + 14);
    ctx.fill();
  }
  ctx.restore();
  // The painted landing zone.
  ctx.fillStyle = PALETTE.zone;
  ctx.globalAlpha = 0.55;
  ctx.fillRect(ZONE.x0, FIELD.groundY, ZONE.x1 - ZONE.x0, 10);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = PALETTE.zoneLine;
  ctx.lineWidth = 2;
  ctx.strokeRect(ZONE.x0, FIELD.groundY, ZONE.x1 - ZONE.x0, 10);
  ctx.fillStyle = PALETTE.zone;
  ctx.font = 'bold 13px ' + 'system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('LAND HERE', (ZONE.x0 + ZONE.x1) / 2, FIELD.groundY + 28);
}

function drawGrid(ctx) {
  ctx.fillStyle = 'rgba(245, 233, 216, 0.14)';
  for (let x = 20; x < FIELD.width; x += 20) {
    for (let y = 20; y < FIELD.groundY; y += 20) {
      ctx.fillRect(x, y, 2, 2);
    }
  }
}

function woodGrain(ctx, b) {
  ctx.strokeStyle = 'rgba(125, 85, 39, 0.7)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-b.w / 2 + 8, -b.h / 4);
  ctx.lineTo(b.w / 2 - 8, -b.h / 4);
  ctx.moveTo(-b.w / 2 + 8, b.h / 4);
  ctx.lineTo(b.w / 2 - 8, b.h / 4);
  ctx.stroke();
}

function drawBody(ctx, b) {
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.angle);
  if (b.shape === 'circle') {
    ctx.beginPath();
    ctx.arc(0, 0, b.r, 0, Math.PI * 2);
    ctx.fillStyle = b.color;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.stroke();
    if (b.label === 'Wheel') {
      ctx.fillStyle = PALETTE.rubberHub;
      ctx.beginPath();
      ctx.arc(0, 0, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(b.r - 3, 0);
      ctx.stroke();
    } else if (b.label === 'Barrel') {
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.4)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-b.r + 4, -b.r * 0.45);
      ctx.lineTo(b.r - 4, -b.r * 0.45);
      ctx.moveTo(-b.r + 4, b.r * 0.45);
      ctx.lineTo(b.r - 4, b.r * 0.45);
      ctx.stroke();
    } else if (b.label === 'Wrecking ball') {
      ctx.fillStyle = PALETTE.steelLight;
      ctx.beginPath();
      ctx.arc(-b.r * 0.3, -b.r * 0.3, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.fillStyle = b.color;
    ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.strokeRect(-b.w / 2, -b.h / 2, b.w, b.h);
    if (b.label === 'Crate') {
      ctx.strokeStyle = PALETTE.crateEdge;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-b.w / 2, -b.h / 2);
      ctx.lineTo(b.w / 2, b.h / 2);
      ctx.moveTo(b.w / 2, -b.h / 2);
      ctx.lineTo(-b.w / 2, b.h / 2);
      ctx.stroke();
    } else if (b.label === 'Beam' || b.label === 'Long beam') {
      woodGrain(ctx, b);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.beginPath();
      ctx.arc(-b.w / 2 + 8, 0, 2.5, 0, Math.PI * 2);
      ctx.arc(b.w / 2 - 8, 0, 2.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (b.label === 'Cart') {
      woodGrain(ctx, b);
    }
  }
  ctx.restore();
}

function drawJoint(ctx, j) {
  const a = j.a;
  const b = j.b;
  const ca = Math.cos(a.angle);
  const sa = Math.sin(a.angle);
  const cb = Math.cos(b.angle);
  const sb = Math.sin(b.angle);
  const ax = a.x + j.ax * ca - j.ay * sa;
  const ay = a.y + j.ax * sa + j.ay * ca;
  const bx = b.x + j.bx * cb - j.by * sb;
  const by = b.y + j.bx * sb + j.by * cb;
  ctx.strokeStyle = j.kind === 'pin' ? PALETTE.steelDark : '#d8c9a3';
  ctx.lineWidth = j.kind === 'pin' ? 4 : 2.5;
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(bx, by);
  ctx.stroke();
  if (j.kind === 'pin') {
    ctx.fillStyle = PALETTE.steelLight;
    ctx.beginPath();
    ctx.arc(bx, by, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawGhost(ctx, game) {
  const { tools } = game;
  if (game.mode !== 'build') return;
  const def = { beam: [150, 14], beamLong: [240, 14], crate: [56, 56], barrel: [60, 60], wheel: [52, 52], ball: [68, 68], rope: [0, 0] }[tools.selected];
  if (!def) return;
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.translate(tools.ghostX, tools.ghostY);
  ctx.rotate(tools.ghostAngle);
  ctx.fillStyle = '#ffffff';
  if (tools.selected === 'barrel' || tools.selected === 'wheel' || tools.selected === 'ball') {
    ctx.beginPath();
    ctx.arc(0, 0, def[0] / 2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillRect(-def[0] / 2, -def[1] / 2, def[0], def[1]);
  }
  ctx.restore();
  if (tools.selected === 'rope' && tools.ropeFrom) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(tools.ropeFrom.x, tools.ropeFrom.y);
    ctx.lineTo(tools.ghostX, tools.ghostY);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawDust(ctx, dt) {
  for (const p of dust) {
    p.age += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 300 * dt;
    const a = Math.max(0, 1 - p.age / p.life);
    ctx.fillStyle = `rgba(214, 178, 138, ${0.55 * a})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (1 + p.age), 0, Math.PI * 2);
    ctx.fill();
  }
  dust = dust.filter((p) => p.age < p.life);
}

/** Draw the whole yard. `game` carries world, tools, mode and the dust clock. */
export function render(ctx, game, dt) {
  ctx.clearRect(0, 0, FIELD.width, FIELD.height);
  drawSky(ctx);
  drawGround(ctx);
  if (game.mode === 'build') drawGrid(ctx);
  for (const b of game.world.bodies) {
    if (b.label === 'Ground' || b.label === 'Wall' || b.label === 'Crane') continue;
    drawBody(ctx, b);
  }
  for (const j of game.world.joints) drawJoint(ctx, j);
  drawGhost(ctx, game);
  drawDust(ctx, dt);
  // Crane gantry the wrecking ball hangs from.
  ctx.fillStyle = 'rgba(43, 29, 58, 0.8)';
  ctx.fillRect(292, 20, 16, 60);
  ctx.fillRect(292, 20, 120, 12);
}

/** Draw a fitted 1280x720 view onto a canvas of any size, letterboxed. */
export function fitCanvas(canvas) {
  const scale = Math.min(canvas.clientWidth / FIELD.width, canvas.clientHeight / FIELD.height);
  const ox = (canvas.clientWidth - FIELD.width * scale) / 2;
  const oy = (canvas.clientHeight - FIELD.height * scale) / 2;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(scale, 0, 0, scale, ox, oy);
  return ctx;
}

export { boxVertices };
