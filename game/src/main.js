// Boots the game, owns the fixed-step loop and the mode switch (build / simulate).
// In build mode the world is paused so parts land exactly where the player puts
// them; Play runs the physics, Topple swings the wrecking ball, and the three
// challenge cards give the yard its goals.
import { FIELD, STEP } from './config.js';
import { createWorld, stepWorld, bodyAt, wake, wakeAll } from './physics.js';
import { createTools, selectTool, placeSelected, deleteAt, grabAt, dragTo, rotateGhost, topple, TOOLBAR } from './tools.js';
import { CHALLENGES, activeChallenge, checkWin, createChallenges, setupChallenge } from './challenges.js';
import { bindInput, createInput } from './input.js';
import { clearDust, fitCanvas, render, spawnDust } from './render.js';
import { creak, thud, toggleMute, unlockAudio } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const bannerEl = document.getElementById('banner');
const modeEl = document.getElementById('mode');
const partsEl = document.getElementById('parts');
const cardTitleEl = document.getElementById('card-title');
const cardTextEl = document.getElementById('card-text');

/** The whole game in one object, so the page and the tests read the same state. */
export const game = {
  world: createWorld(),
  tools: createTools(),
  challenges: createChallenges(),
  input: createInput(),
  mode: 'build',
  time: 0,
  frozen: false,
  dragged: null,
  shot: null,
};

function resize() {
  canvas.width = canvas.clientWidth;
  canvas.height = canvas.clientHeight;
}

function showCard() {
  const card = activeChallenge(game.challenges.active);
  cardTitleEl.textContent = card.title;
  cardTextEl.textContent = card.text;
  for (const el of document.querySelectorAll('.card-btn')) {
    el.classList.toggle('active', el.dataset.challenge === game.challenges.active);
  }
}

function showToolbar() {
  for (const el of document.querySelectorAll('.tool-btn')) {
    el.classList.toggle('active', el.dataset.tool === game.tools.selected);
  }
  modeEl.textContent = game.mode === 'build' ? 'Build mode' : 'Running';
  partsEl.textContent = `Parts used: ${game.tools.partsUsed}`;
}

function showBanner() {
  const c = game.challenges;
  if (c.won && game.time < c.bannerUntil) {
    bannerEl.textContent = `Challenge complete! Score ${c.score} - parts used ${game.tools.partsUsed}`;
    bannerEl.hidden = false;
  } else {
    bannerEl.hidden = true;
  }
}

function setStatus(text) {
  statusEl.textContent = text;
}

/** Switch to a challenge: fresh yard, fresh card, build mode. */
function pickChallenge(id) {
  setupChallenge(game, id);
  game.time = 0;
  clearDust();
  showCard();
  showToolbar();
  showBanner();
  setStatus(`${activeChallenge(id).title}. ${activeChallenge(id).text}`);
}

/** Start or pause the simulation. */
function togglePlay() {
  game.mode = game.mode === 'build' ? 'simulate' : 'build';
  if (game.mode === 'simulate') {
    for (const b of game.world.bodies) wake(b);
  }
  showToolbar();
  setStatus(game.mode === 'build' ? 'Build mode: place parts, then press Play.' : 'Running: watch it work, or break it.');
}

/** Remove every part the player placed (challenge pieces stay). */
function clearPlaced() {
  game.world.bodies = game.world.bodies.filter((b) => b.isStatic || b.group !== '');
  game.world.joints = game.world.joints.filter((j) => j.a.group !== '' || j.b.group !== '');
  game.tools.partsUsed = 0;
  wakeAll(game.world);
  showToolbar();
}

function bindToolbar() {
  for (const el of document.querySelectorAll('.tool-btn')) {
    el.addEventListener('click', () => {
      selectTool(game.tools, el.dataset.tool);
      showToolbar();
    });
  }
  for (const el of document.querySelectorAll('.card-btn')) {
    el.addEventListener('click', () => pickChallenge(el.dataset.challenge));
  }
  document.getElementById('btn-play').addEventListener('click', togglePlay);
  document.getElementById('btn-topple').addEventListener('click', () => {
    topple(game);
    showToolbar();
    setStatus('Wrecking ball away! Watch the tower.');
  });
  document.getElementById('btn-reset').addEventListener('click', () => pickChallenge(game.challenges.active));
  document.getElementById('btn-clear').addEventListener('click', clearPlaced);
  document.getElementById('btn-mute').addEventListener('click', () => {
    document.getElementById('btn-mute').textContent = toggleMute() ? 'Unmute' : 'Mute';
  });
}

function bindPointer() {
  bindInput(canvas, {
    onPointerDown(x, y, button) {
      unlockAudio();
      game.tools.ghostX = x;
      game.tools.ghostY = y;
      if (button === 2) {
        deleteAt(game, x, y);
        return;
      }
      const hit = bodyAt(game.world, x, y);
      if (hit && game.mode === 'build') {
        game.dragged = hit;
        grabAt(game, x, y);
        return;
      }
      if (game.mode === 'build') placeSelected(game);
      showToolbar();
    },
    onPointerMove(x, y) {
      game.tools.ghostX = x;
      game.tools.ghostY = y;
      if (game.dragged) dragTo(game, game.dragged, x, y);
    },
    onPointerUp() {
      game.dragged = null;
    },
    onKey(key) {
      unlockAudio();
      const tool = TOOLBAR.find((t) => t.key === key);
      if (tool) {
        selectTool(game.tools, tool.id);
        showToolbar();
        return;
      }
      if (key === ' ' || key === 'Enter') togglePlay();
      else if (key === 't' || key === 'T') {
        topple(game);
        showToolbar();
      } else if (key === 'r' || key === 'R') rotateGhost(game.tools);
      else if (key === 'g' || key === 'G') game.tools.snap = !game.tools.snap;
      else if (key === 'm' || key === 'M') {
        document.getElementById('btn-mute').textContent = toggleMute() ? 'Unmute' : 'Mute';
      } else if (key === 'Delete' || key === 'Backspace') {
        deleteAt(game, game.tools.ghostX, game.tools.ghostY);
      }
    },
  });
}

/** The cart's wind-up motor: its wheels roll right while the bridge runs. */
function driveCart() {
  if (game.challenges.active !== 'bridge' || game.mode !== 'simulate') return;
  for (const b of game.world.bodies) {
    if (b.label === 'Wheel' && b.group === 'cart') {
      // A strong wind-up motor: the wheels re-spin faster than step friction
      // can drain them, so the cart can climb a beam's lip onto the deck.
      b.av += (9 - b.av) * 0.35;
    }
  }
  const cart = game.challenges.cart;
  if (cart && Math.abs(cart.vx) < 5 && cart.x < 900) {
    cart.vx = 40;
  }
}

let last = performance.now();
let acc = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;
  if (game.frozen) {
    render(fitCanvas(canvas), game, 0);
    showBanner();
    return;
  }
  acc += dt;
  let guard = 0;
  while (acc >= STEP && guard < 5) {
    if (game.mode === 'simulate') {
      driveCart();
      stepWorld(game.world, STEP);
      game.time += STEP;
      // Parts that fall through the gap are gone, not piling up below the yard.
      for (const b of [...game.world.bodies]) {
        if (!b.isStatic && b.y > 1000) {
          const i = game.world.bodies.indexOf(b);
          if (i >= 0) game.world.bodies.splice(i, 1);
          game.world.joints = game.world.joints.filter((j) => j.a !== b && j.b !== b);
          if (game.challenges.cart === b) game.challenges.cart = null;
          if (game.challenges.crate === b) game.challenges.crate = null;
          wakeAll(game.world);
        }
      }
      for (const hit of game.world.impacts) {
        spawnDust(hit.x, hit.y, hit.strength);
        thud(hit.strength);
        if (hit.strength > 0.7) creak();
      }
      checkWin(game);
    }
    acc -= STEP;
    guard++;
  }
  render(fitCanvas(canvas), game, dt);
  showBanner();
}

function boot() {
  resize();
  window.addEventListener('resize', resize);
  bindToolbar();
  bindPointer();
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (shot) {
    game.shot = shot;
    stageShot(shot, game);
  } else {
    setupChallenge(game, 'topple');
  }
  showCard();
  showToolbar();
  setStatus('Tumbleworks Yard: build with the toolbar, press Play, topple the tower.');
  // For play-tests: the same state the page shows, reachable from the console.
  window.__game = game;
  window.__tumbleworks = {
    bodyCount: () => game.world.bodies.length,
    mode: () => game.mode,
    won: () => game.challenges.won,
    cartX: () => (game.challenges.cart ? game.challenges.cart.x : null),
    towerFallen: () => {
      const t = game.challenges.towerStart;
      if (!t.length) return 0;
      let fallen = 0;
      for (const s of t) {
        if (Math.hypot(s.body.x - s.x, s.body.y - s.y) > 60 || Math.abs(s.body.angle - s.angle) > 0.5) fallen++;
      }
      return fallen / t.length;
    },
  };
  requestAnimationFrame(frame);
}

boot();
