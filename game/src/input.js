// TumbleWorks — mouse and keyboard input, plus the toolbar state.
// The toolbar is plain DOM buttons (index.html); this module wires them to
// the game: the selected part, the grab tool, the slingshot, TNT arming and
// the rocket trigger. Pointer coordinates are converted from the canvas's
// displayed size to the world's 1280x720 space.

import { placePart, resetGame, setupScene, CHALLENGES } from './world.js';
import { removeBody, bodyCenter } from './parts.js';

export const PARTS = [
  { id: 'crate', label: '📦 Crate', key: '1' },
  { id: 'plank', label: '🪵 Plank', key: '2' },
  { id: 'wheel', label: '🛞 Wheel', key: '3' },
  { id: 'ball', label: '🔴 Ball', key: '4' },
  { id: 'rope', label: '🪢 Rope', key: '5' },
  { id: 'spring', label: '〰️ Spring', key: '6' },
  { id: 'balloon', label: '🎈 Balloon', key: '7' },
  { id: 'tnt', label: '🧨 TNT', key: '8' },
  { id: 'rocket', label: '🚀 Rocket', key: '9' },
  { id: 'grab', label: '✋ Grab', key: '0' },
  { id: 'erase', label: '🧽 Erase', key: 'E' },
];

export function makeInput(game, canvas, ui) {
  const input = {
    selected: 'plank',
    mouse: { x: 0, y: 0, down: false },
    grab: null, // { body, point, ox, oy } while dragging a body
    sling: null, // { x, y } slingshot anchor while aiming (tower mode)
    paused: false,
    soundOn: true,
  };

  function toWorld(clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((clientX - r.left) / r.width) * 1280,
      y: ((clientY - r.top) / r.height) * 720,
    };
  }

  function nearestBody(x, y, maxDist = 46) {
    let best = null;
    let bestD = maxDist;
    for (const b of game.world.bodies) {
      const c = bodyCenter(b);
      const d = Math.hypot(c.x - x, c.y - y);
      if (d < bestD) {
        bestD = d;
        best = b;
      }
    }
    return best;
  }

  function nearestPoint(x, y, maxDist = 30) {
    let best = null;
    let bestD = maxDist;
    for (const p of game.world.points) {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  canvas.addEventListener('pointerdown', (e) => {
    const p = toWorld(e.clientX, e.clientY);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
    input.mouse.down = true;
    canvas.setPointerCapture(e.pointerId);
    if (input.selected === 'grab') {
      const pt = nearestPoint(p.x, p.y, 40);
      if (pt) input.grab = { point: pt, x: p.x, y: p.y };
    } else if (input.selected === 'erase') {
      const b = nearestBody(p.x, p.y, 60);
      // Anything may be erased except the challenge ball itself.
      if (b && b !== game.ball) removeBody(game.world, b);
      else if (b) game.soundEvents.push({ type: 'deny', x: p.x, y: p.y });
    } else if (game.mode === 'tower' && input.selected === 'ball' && game.shotsLeft > 0) {
      // Slingshot: drag back from the anchor, release to fling.
      input.sling = { ax: 180, ay: 560, x: p.x, y: p.y };
    } else if (p.y < 700) {
      placePart(game, input.selected, p.x, p.y);
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    const p = toWorld(e.clientX, e.clientY);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
    if (input.grab) {
      input.grab.x = p.x;
      input.grab.y = p.y;
    }
    if (input.sling) {
      input.sling.x = p.x;
      input.sling.y = p.y;
    }
  });

  canvas.addEventListener('pointerup', () => {
    if (input.sling) {
      const dx = input.sling.ax - input.sling.x;
      const dy = input.sling.ay - input.sling.y;
      const power = Math.min(18, Math.hypot(dx, dy) * 0.45);
      if (power > 3) {
        const b = placePart(game, 'ball', input.sling.ax, input.sling.ay);
        if (b) {
          const pt = b.points[0];
          // A wrecking ball: bigger than a normal ball, so its circle
          // reaches the tower crates' corners and shoves them.
          b.radius = 28;
          pt.radius = 28;
          pt.px = pt.x - (dx / (Math.hypot(dx, dy) || 1)) * power;
          pt.py = pt.y - (dy / (Math.hypot(dx, dy) || 1)) * power;
          game.shotsLeft--;
          game.soundEvents.push({ type: 'fling', x: input.sling.ax, y: input.sling.ay });
        }
      }
      input.sling = null;
    }
    input.grab = null;
    input.mouse.down = false;
  });

  // The grab tool pulls the held point toward the pointer each frame.
  input.applyGrab = () => {
    if (!input.grab) return;
    const { point, x, y } = input.grab;
    point.x += (x - point.x) * 0.35;
    point.y += (y - point.y) * 0.35;
  };

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    const k = e.key.toLowerCase();
    if (k === ' ') {
      input.paused = !input.paused;
      e.preventDefault();
    } else if (k === 'r') {
      resetGame(game);
    } else if (k === 'g') {
      game.world.gravity = game.world.gravity > 0 ? 0 : 0.55;
      ui.setGravityLabel(game.world.gravity > 0);
    } else if (k === 'f') {
      for (const b of game.world.bodies) if (b.kind === 'rocket') b.firing = true;
    } else if (k === 't') {
      for (const b of game.world.bodies) if (b.kind === 'tnt' && !b.armed) b.armed = true;
    } else if (k === 'm') {
      input.soundOn = !input.soundOn;
      ui.setSoundLabel(input.soundOn);
    } else {
      const part = PARTS.find((p) => p.key.toLowerCase() === k);
      if (part) selectPart(part.id);
    }
  });

  window.addEventListener('keyup', (e) => {
    if (e.key.toLowerCase() === 'f') {
      for (const b of game.world.bodies) if (b.kind === 'rocket') b.firing = false;
    }
  });

  function selectPart(id) {
    input.selected = id;
    ui.markSelected(id);
  }
  input.selectPart = selectPart;

  // Wire the DOM toolbar buttons.
  for (const part of PARTS) {
    const btn = document.getElementById(`tool-${part.id}`);
    if (btn) btn.addEventListener('click', () => selectPart(part.id));
  }
  const byId = (id, fn) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('click', fn);
  };
  byId('btn-gravity', () => {
    game.world.gravity = game.world.gravity > 0 ? 0 : 0.55;
    ui.setGravityLabel(game.world.gravity > 0);
  });
  byId('btn-pause', () => {
    input.paused = !input.paused;
    ui.setPauseLabel(input.paused);
  });
  byId('btn-reset', () => resetGame(game));
  byId('btn-tnt', () => {
    let n = 0;
    for (const b of game.world.bodies) {
      if (b.kind === 'tnt' && !b.armed) {
        b.armed = true;
        n++;
      }
    }
    if (n > 0) game.soundEvents.push({ type: 'fuse', x: 640, y: 360 });
  });
  byId('btn-rocket', () => {
    for (const b of game.world.bodies) if (b.kind === 'rocket') b.firing = true;
    setTimeout(() => {
      for (const b of game.world.bodies) if (b.kind === 'rocket') b.firing = false;
    }, 900);
  });
  byId('btn-sound', () => {
    input.soundOn = !input.soundOn;
    ui.setSoundLabel(input.soundOn);
  });
  const challengeSelect = document.getElementById('challenge');
  if (challengeSelect) {
    for (const c of CHALLENGES) {
      const opt = document.createElement('option');
      opt.value = c.id;
      opt.textContent = c.name;
      challengeSelect.appendChild(opt);
    }
    challengeSelect.value = game.mode;
    challengeSelect.addEventListener('change', () => {
      setupScene(game, challengeSelect.value);
      ui.setHint(game.challenge.hint);
    });
  }
  ui.setHint(game.challenge.hint);
  selectPart('plank');
  return input;
}
