// TumbleWorks — entry point: the loop, the wiring, the screenshot hook.
// A fixed 1280x720 world is letterboxed onto the canvas; the loop steps
// the physics once per animation frame and drains the sound queue. With
// ?shot=<name> in the URL the game arranges one screenshot scene, steps
// it a fixed number of ticks and holds that frame (see shots.js).

import { makeGame, tick } from './world.js';
import { drawGame } from './render.js';
import { makeInput } from './input.js';
import { playEvents, setSoundEnabled } from './audio.js';
import { setupShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const game = makeGame();
window.__game = game;

const ui = {
  markSelected(id) {
    for (const el of document.querySelectorAll('#toolbar .tool')) {
      el.classList.toggle('active', el.id === `tool-${id}`);
    }
  },
  setGravityLabel(on) {
    const b = document.getElementById('btn-gravity');
    if (b) b.textContent = on ? '🌍 Gravity: on' : '🌍 Gravity: off';
  },
  setPauseLabel(paused) {
    const b = document.getElementById('btn-pause');
    if (b) b.textContent = paused ? '▶️ Resume' : '⏸️ Pause';
  },
  setSoundLabel(on) {
    const b = document.getElementById('btn-sound');
    if (b) b.textContent = on ? '🔊 Sound: on' : '🔇 Sound: off';
    setSoundEnabled(on);
  },
  setHint(text) {
    const el = document.getElementById('hint');
    if (el) el.textContent = text;
  },
};

const input = makeInput(game, canvas, ui);

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = 1280 * dpr;
  canvas.height = 720 * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  // Fit the 16:9 world inside the stage without stretching it.
  const stage = document.getElementById('stage');
  const availW = stage.clientWidth;
  const availH = stage.clientHeight;
  const scale = Math.min(availW / 1280, availH / 720);
  canvas.style.width = `${Math.floor(1280 * scale)}px`;
  canvas.style.height = `${Math.floor(720 * scale)}px`;
}

window.addEventListener('resize', resize);
resize();

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
let shotMode = false;
if (shot) {
  setupShot(game, shot);
  shotMode = true;
  // The cover scene wants the bridge toolbar state visible.
  if (shot === 'build') input.selectPart('plank');
  // setupShot changed the challenge after the toolbar was built: sync it.
  const sel = document.getElementById('challenge');
  if (sel) sel.value = game.mode;
  ui.setHint(game.challenge.hint);
  document.title = `TumbleWorks — ${shot}`;
}

function frame() {
  if (!input.paused && !shotMode) {
    input.applyGrab();
    tick(game);
    playEvents(game.soundEvents);
  }
  const view = { width: 1280, height: 720, grab: null };
  if (input.grab) {
    view.grab = { active: true, x: input.grab.x, y: input.grab.y, px: input.grab.point.x, py: input.grab.point.y };
  }
  drawGame(ctx, game, view);
  // Slingshot band while aiming in Tower Down mode.
  if (input.sling) {
    ctx.strokeStyle = 'rgba(255,210,60,0.95)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(input.sling.ax, input.sling.ay);
    ctx.lineTo(input.sling.x, input.sling.y);
    ctx.stroke();
    ctx.fillStyle = '#ffd23c';
    ctx.beginPath();
    ctx.arc(input.sling.ax, input.sling.ay, 8, 0, Math.PI * 2);
    ctx.fill();
  }
  if (!shotMode) requestAnimationFrame(frame);
}

if (shotMode) {
  // One still frame for the screenshot; the scene is already stepped.
  drawGame(ctx, game, { width: 1280, height: 720, grab: null });
  document.body.classList.add('shot-ready');
} else {
  requestAnimationFrame(frame);
}
