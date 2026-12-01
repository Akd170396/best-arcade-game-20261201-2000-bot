// NOVA HARVEST — entry point. Owns the game loop and the state machine
// (menu → playing → paused → game over), wires input, audio, world and
// renderer together, and keeps the best score in localStorage.
//
// Screenshot hooks (for the maker's own captures, never shown in play):
//   ?shot=menu  — stay on the title screen
//   ?shot=play  — start a game and seed the arena with action
//   ?shot=end   — start a game, then show the game-over screen
//   &seed=N     — fixed RNG seed so a capture is reproducible
// window.__nova exposes { game, start, gameOver } for driving the game
// from a browser-automation script.
import { VIEW } from './config.js';
import { SoundBank } from './audio.js';
import { Input } from './input.js';
import { makePlayer } from './entities.js';
import { World } from './world.js';
import { Renderer } from './render.js';
import { makeRng } from './random.js';

const BEST_KEY = 'nova-harvest-best';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
canvas.width = VIEW.w;
canvas.height = VIEW.h;

const params = new URLSearchParams(window.location.search);
const seedParam = params.get('seed');
const rng = makeRng(seedParam === null ? undefined : Number(seedParam));
const sound = new SoundBank();
const input = new Input(canvas);
const world = new World(rng, sound);
const renderer = new Renderer(canvas);

const ui = {
  best: Number(window.localStorage.getItem(BEST_KEY) || 0) || 0,
  newBest: false,
  muted: false,
};

let state = 'menu'; // menu | playing | paused | gameover
let last = performance.now();
let announceTimer = 0;

function saveBest() {
  if (world.score > ui.best) {
    ui.best = world.score;
    ui.newBest = true;
    window.localStorage.setItem(BEST_KEY, String(ui.best));
  }
}

function startGame() {
  world.reset();
  world.start(makePlayer(VIEW.w / 2, VIEW.h / 2));
  ui.newBest = false;
  state = 'playing';
  sound.ensure();
  sound.click();
  announce('Game started. Wave 1.');
}

function endGame() {
  state = 'gameover';
  saveBest();
  announce(`Game over. Final score ${world.score}, wave ${world.wave}.`);
}

function announce(text) {
  if (statusEl) statusEl.textContent = text;
}

function togglePause() {
  if (state === 'playing') {
    state = 'paused';
    announce('Paused.');
  } else if (state === 'paused') {
    state = 'playing';
    announce('Resumed.');
  }
}

function toggleMute() {
  ui.muted = !ui.muted;
  sound.setMuted(ui.muted);
}

// --- screenshot staging -------------------------------------------------
// ?shot=play drops the player into a busy wave 2 arena with spores on
// the field; ?shot=end plays a short scripted loss and shows the final
// score. Both run the real game code, nothing is faked.
function stageShot(shot) {
  if (shot === 'play') {
    startGame();
    world.wave = 1;
    world.waveState = 'fighting';
    world.spawnQueue = [];
    const spots = [
      ['thorn', 200, 180], ['thorn', 700, 150], ['darter', 620, 300],
      ['thorn', 300, 420], ['spinner', 760, 420], ['darter', 180, 320],
      ['thorn', 480, 200], ['splitter', 560, 480],
    ];
    for (const [type, x, y] of spots) {
      const { makeEnemy } = window.__novaInternals;
      const e = makeEnemy(type, x, y, 1, rng);
      e.spawnTimer = 0;
      world.enemies.push(e);
    }
    world.score = 1240;
    world.combo = 4;
    world.comboTimer = 2.5;
    for (let i = 0; i < 7; i++) {
      const { makeSpore } = window.__novaInternals;
      world.spores.push(makeSpore(380 + i * 24, 300 + (i % 3) * 26, rng));
    }
    world.player.x = 430;
    world.player.y = 380;
  } else if (shot === 'end') {
    startGame();
    world.score = 2870;
    world.wave = 3;
    world.kills = 41;
    world.bestCombo = 6;
    world.lastDeathCause = 'rammed by a darter';
    world.player.alive = false;
    world.player.lives = 0;
    endGame();
  }
  // shot=menu (or anything else) leaves the title screen up.
}

// Debug handle for browser automation (screenshots, play-testing).
import { makeEnemy, makeSpore } from './entities.js';
window.__novaInternals = { makeEnemy, makeSpore };
window.__nova = {
  get state() { return state; },
  get world() { return world; },
  start: startGame,
  end: endGame,
  stage: stageShot,
};

stageShot(params.get('shot') || 'menu');

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  // Global keys, whatever the state.
  if (input.wasPressed('KeyM')) toggleMute();
  if (input.wasPressed('KeyP') || input.wasPressed('Escape')) togglePause();

  if (state === 'menu') {
    if (input.wasPressed('Enter') || input.wasPressed('Space') || input.wasPressed('Mouse0') || input.wasPressed('Touch0')) {
      startGame();
    }
  } else if (state === 'playing') {
    const result = world.update(input, dt);
    if (result === 'dead' || !world.player.alive) endGame();
    announceTimer -= dt;
    if (announceTimer <= 0) {
      announceTimer = 5;
      announce(`Score ${world.score}, wave ${world.wave}, ${world.player.lives} lives.`);
    }
  } else if (state === 'paused') {
    if (input.wasPressed('Mouse0') || input.wasPressed('Touch0')) togglePause();
  } else if (state === 'gameover') {
    // Instant restart: R, Enter, Space or a click starts a fresh game.
    if (input.wasPressed('KeyR') || input.wasPressed('Enter') || input.wasPressed('Space') || input.wasPressed('Mouse0') || input.wasPressed('Touch0')) {
      startGame();
    }
  }

  sound.update(dt, state === 'playing');
  const drawState = state === 'playing' && world.waveState === 'clear' ? 'waveclear' : state;
  renderer.draw(world, drawState, ui);
  input.endFrame();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
