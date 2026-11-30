// Every tuning number and colour in one place. The yard is a fixed 1280x720 logical
// area; the renderer scales it to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, groundY: 620 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Substeps per fixed step: stacks stay fair when the yard gets chaotic. */
export const SUBSTEPS = 4;

/** Gravity in px/s^2. */
export const GRAVITY = 1500;

/** The gap in the ground the bridge challenge spans: [x0, x1] in yard coordinates. */
export const GAP = { x0: 880, x1: 1060 };

/** The painted landing zone for the crate challenge: [x0, x1] on the ground. */
export const ZONE = { x0: 1085, x1: 1225 };

/** Where the cart starts for the bridge challenge. */
export const CART_START = { x: 700, y: 560 };

/** Parts the player may place, and what each costs in the parts-used count. */
export const PARTS = {
  beam: { label: 'Beam', w: 150, h: 14, material: 'wood', cost: 1 },
  beamLong: { label: 'Long beam', w: 240, h: 14, material: 'wood', cost: 1 },
  crate: { label: 'Crate', w: 56, h: 56, material: 'wood', cost: 1 },
  barrel: { label: 'Barrel', r: 30, material: 'steel', cost: 1 },
  wheel: { label: 'Wheel', r: 26, material: 'rubber', cost: 1 },
  ball: { label: 'Wrecking ball', r: 34, material: 'steel', cost: 1 },
  rope: { label: 'Rope', material: 'rope', cost: 1 },
};

/** Density (mass per area), friction and bounce per material. */
export const MATERIALS = {
  wood: { density: 0.0011, friction: 0.85, restitution: 0.08 },
  steel: { density: 0.0032, friction: 0.35, restitution: 0.12 },
  rubber: { density: 0.0009, friction: 0.95, restitution: 0.55 },
  rope: { density: 0.0002, friction: 0.4, restitution: 0.0 },
};

/** Sleep: a body at rest this long (seconds) with speed under this (px/s) naps until touched. */
export const SLEEP = { speed: 12, time: 0.6 };

export const PALETTE = {
  skyTop: '#2b1d3a',
  skyMid: '#b34a26',
  skyLow: '#e8803a',
  sun: '#ffd27a',
  ground: '#4a3226',
  groundTop: '#6b4a33',
  hazard: '#f2c94c',
  hazardDark: '#2b2118',
  zone: '#7ed07e',
  zoneLine: '#3f7a3f',
  wood: '#b07a3e',
  woodDark: '#7d5527',
  woodLight: '#d9a05b',
  steel: '#8d99a6',
  steelDark: '#5d6a76',
  steelLight: '#c3ced8',
  rubber: '#33373d',
  rubberHub: '#c8ccd2',
  crate: '#a86f35',
  crateEdge: '#7d5527',
  panel: '#241a12',
  panelEdge: '#4a3226',
  text: '#f5e9d8',
  muted: '#c9a87f',
  accent: '#ffb347',
  danger: '#e5534b',
  ok: '#7ed07e',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
