// TumbleWorks — world state, challenges and scoring.
// The world owns the verlet world, the bodies, the particles, the active
// challenge and the score. Challenges are the game's spine: each one sets
// up a scene, states a goal, and is won when its check passes.

import { makeWorld, addPlatform, stepWorld, explode, pointSpeed, makeRng } from './physics.js';
import { makeCrate, makePlank, makeWheel, makeBall, makeRope, makeSpring, makeBalloon, makeTnt, makeRocket, removeBody, bodyCenter } from './parts.js';

export const WORLD_W = 1280;
export const WORLD_H = 720;
export const FLOOR_Y = WORLD_H - 46;

export const CHALLENGES = [
  {
    id: 'bridge',
    name: 'Bridge the Gap',
    goal: 'Build a bridge across the gap so the red ball rolls into the green zone.',
    hint: 'Planks + ropes hold best. The ball rolls in 3 seconds after you press Start.',
  },
  {
    id: 'tower',
    name: 'Tower Down',
    goal: 'Knock at least 5 of the 8 crates out of the tower. You have 3 shots.',
    hint: 'Drag a ball back like a slingshot and let go — arc it up into the middle rows, or light the TNT.',
  },
  {
    id: 'rocket',
    name: 'Rocket Run',
    goal: 'Build a vehicle and drive it to the flag on the hill.',
    hint: 'Wheels + planks + a rocket. Press F to fire the rocket.',
  },
  {
    id: 'sandbox',
    name: 'Free Sandbox',
    goal: 'No goal. Build, break and launch whatever you like.',
    hint: 'Every part is unlocked. TNT loves company.',
  },
];

export function makeGame() {
  const world = makeWorld(WORLD_W, WORLD_H);
  world.bodies = [];
  const game = {
    world,
    mode: 'sandbox',
    challenge: CHALLENGES[3],
    score: 0,
    stars: 0,
    partsPlaced: 0,
    shotsLeft: 0,
    state: 'playing', // playing | won | lost
    stateMessage: '',
    timer: 0,
    ballTimer: -1,
    ball: null,
    goalZone: null,
    flag: null,
    particles: [],
    rng: makeRng(20261129),
    soundEvents: [],
    time: 0,
    won: false,
  };
  setupScene(game, 'sandbox');
  return game;
}

export function setupScene(game, challengeId) {
  const world = game.world;
  world.points = [];
  world.constraints = [];
  world.springs = [];
  world.platforms = [];
  world.bodies = [];
  world.gravity = 0.55;
  world.wind = 0;
  game.particles = [];
  game.score = 0;
  game.stars = 0;
  game.partsPlaced = 0;
  game.state = 'playing';
  game.stateMessage = '';
  game.timer = 0;
  game.ballTimer = -1;
  game.ball = null;
  game.goalZone = null;
  game.flag = null;
  game.won = false;
  game.challenge = CHALLENGES.find((c) => c.id === challengeId) || CHALLENGES[3];
  game.mode = challengeId;

  if (challengeId === 'bridge') {
    // Two cliffs with a 220px gap; the ball starts on the left cliff.
    addPlatform(world, 60, FLOOR_Y - 120, 420, 120);
    addPlatform(world, 800, FLOOR_Y - 120, 420, 120);
    game.goalZone = { x: 830, y: FLOOR_Y - 120, w: 150, h: 40 };
    game.ball = makeBall(world, 160, FLOOR_Y - 160, 20);
    game.ballTimer = 180; // 3 seconds at 60fps before the ball rolls
  } else if (challengeId === 'tower') {
    // A tower of 8 crates standing on the floor: three rows of 3, 3 and 2.
    // It stands squarely on its own, and falls to a good slingshot shot
    // (arc it into the middle rows) or a TNT at its base.
    const rows = [3, 3, 2];
    for (let row = 0; row < rows.length; row++) {
      for (let col = 0; col < rows[row]; col++) {
        const x = 950 + col * 48;
        const y = FLOOR_Y - 22 - row * 46;
        makeCrate(world, x, y, 44);
      }
    }
    game.towerStart = new Map(
      world.bodies.filter((b) => b.kind === 'crate').map((b) => [b, bodyCenter(b)]),
    );
    game.shotsLeft = 3;
  } else if (challengeId === 'rocket') {
    // A hill on the right with a flag; flat ground and a ramp on the left.
    addPlatform(world, 60, FLOOR_Y, 1220, 46);
    addPlatform(world, 980, FLOOR_Y - 150, 240, 150);
    game.flag = { x: 1060, y: FLOOR_Y - 150, w: 60, h: 150 };
    // Starter parts so the player can drive straight away.
    makeWheel(world, 220, FLOOR_Y - 30, 26);
    makeWheel(world, 320, FLOOR_Y - 30, 26);
    makePlank(world, 270, FLOOR_Y - 66, 130, 0);
  } else {
    // Sandbox: a couple of toys already in the scene.
    makeCrate(world, 300, FLOOR_Y - 24, 44);
    makeCrate(world, 352, FLOOR_Y - 24, 44);
    makeCrate(world, 326, FLOOR_Y - 70, 44);
    makeBalloon(world, 700, FLOOR_Y - 100);
    makePlank(world, 950, FLOOR_Y - 30, 130, -0.2);
    makeWheel(world, 1100, FLOOR_Y - 30, 26);
  }
}

export function placePart(game, kind, x, y) {
  const w = game.world;
  let body = null;
  if (kind === 'crate') body = makeCrate(w, x, y, 44);
  else if (kind === 'plank') body = makePlank(w, x, y, 110, 0);
  else if (kind === 'wheel') body = makeWheel(w, x, y, 26);
  else if (kind === 'ball') body = makeBall(w, x, y, 20);
  else if (kind === 'rope') body = makeRope(w, x, y, 6, 16);
  else if (kind === 'spring') body = makeSpring(w, x, y, 90, -Math.PI / 2);
  else if (kind === 'balloon') body = makeBalloon(w, x, y);
  else if (kind === 'tnt') body = makeTnt(w, x, y);
  else if (kind === 'rocket') body = makeRocket(w, x, y);
  if (body) {
    game.partsPlaced++;
    game.score += 5;
    game.soundEvents.push({ type: 'place', x, y });
  }
  return body;
}

export function burstParticles(game, x, y, color, count, speed) {
  for (let i = 0; i < count; i++) {
    const a = game.rng() * Math.PI * 2;
    const v = (0.4 + game.rng() * 0.6) * speed;
    game.particles.push({
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v - 1,
      life: 30 + game.rng() * 30,
      color,
      size: 2 + game.rng() * 4,
    });
  }
}

export function tick(game) {
  const world = game.world;
  game.time++;
  game.timer++;

  // Balloons pull up; rockets thrust while firing and fuel lasts.
  for (const b of world.bodies) {
    if (b.kind === 'balloon') {
      const top = b.points[1];
      top.py -= b.lift;
    } else if (b.kind === 'rocket') {
      if (b.firing && b.fuel > 0) {
        b.fuel -= 1;
        const base = b.points[0];
        const nose = b.points[1];
        const dx = nose.x - base.x;
        const dy = nose.y - base.y;
        const d = Math.hypot(dx, dy) || 1;
        nose.py -= (dy / d) * b.thrust;
        nose.px -= (dx / d) * b.thrust * 0.4;
        base.py -= (dy / d) * b.thrust * 0.4;
        if (game.time % 3 === 0) {
          game.particles.push({
            x: base.x + (game.rng() - 0.5) * 8,
            y: base.y + 8,
            vx: (game.rng() - 0.5) * 1.5,
            vy: 2 + game.rng() * 2,
            life: 18,
            color: '#ff9a3c',
            size: 3 + game.rng() * 3,
          });
        }
      }
    } else if (b.kind === 'tnt' && b.armed) {
      b.fuse++;
      if (b.fuse > 45) {
        const c = bodyCenter(b);
        explode(world, c.x, c.y, 190, 16);
        burstParticles(game, c.x, c.y, '#ff5a2a', 42, 7);
        burstParticles(game, c.x, c.y, '#ffd23c', 24, 5);
        game.soundEvents.push({ type: 'boom', x: c.x, y: c.y });
        game.score += 10;
        removeBody(world, b);
      }
    }
  }

  // The bridge ball starts rolling after its countdown.
  if (game.ballTimer > 0) {
    game.ballTimer--;
    if (game.ballTimer === 0 && game.ball) {
      game.ball.points[0].px -= 9;
      game.soundEvents.push({ type: 'roll', x: 160, y: FLOOR_Y - 160 });
    }
  }

  stepWorld(world);

  // Impact sounds: a fast point hitting the floor makes a thud.
  for (const p of world.points) {
    if (p.invMass === 0) continue;
    const s = pointSpeed(p);
    if (s > 9 && Math.abs(p.y - (FLOOR_Y - (p.radius || 0))) < 2) {
      if (game.time % 5 === 0) game.soundEvents.push({ type: 'thud', x: p.x, y: p.y, v: s });
    }
  }

  // Particles drift and fade.
  for (const pt of game.particles) {
    pt.x += pt.vx;
    pt.y += pt.vy;
    pt.vy += 0.08;
    pt.life--;
  }
  game.particles = game.particles.filter((pt) => pt.life > 0);

  checkWin(game);
}

function checkWin(game) {
  if (game.state !== 'playing') return;
  if (game.mode === 'bridge' && game.ball && game.goalZone) {
    const c = bodyCenter(game.ball);
    const g = game.goalZone;
    if (c.x > g.x && c.x < g.x + g.w && c.y > g.y - 60 && c.y < FLOOR_Y) {
      winGame(game, 'The ball crossed! Bridge holds.');
    } else if (c.y > FLOOR_Y - 5 && (c.x < 480 || c.x > 800) && game.ballTimer === 0 && game.timer > 400) {
      // The ball fell into the gap or rolled off — a soft fail, keep playing.
      game.stateMessage = 'The ball fell. Press R to reset and try a sturdier bridge.';
    }
  } else if (game.mode === 'tower') {
    // A crate counts as knocked down when it has been shoved more than
    // 50 px from where the tower started (off its spot, on the floor).
    const fallen = game.world.bodies.filter((b) => {
      if (b.kind !== 'crate') return false;
      const s = game.towerStart?.get(b);
      if (!s) return false;
      const c = bodyCenter(b);
      return Math.hypot(c.x - s.x, c.y - s.y) > 50;
    }).length;
    if (fallen >= 5) {
      winGame(game, `Tower down! ${fallen} crates knocked off.`);
    } else if (game.shotsLeft <= 0 && game.world.bodies.filter((b) => b.kind === 'ball').length === 0) {
      game.state = 'lost';
      game.stateMessage = `Out of shots — ${fallen} of 5 crates down. Press R to retry.`;
    }
  } else if (game.mode === 'rocket' && game.flag) {
    for (const b of game.world.bodies) {
      const c = bodyCenter(b);
      if (c.x > game.flag.x - 10 && c.x < game.flag.x + game.flag.w && c.y > game.flag.y - 40 && c.y < FLOOR_Y) {
        winGame(game, 'Flag reached! Your vehicle made it up the hill.');
        break;
      }
    }
  }
}

function winGame(game, message) {
  game.state = 'won';
  game.won = true;
  game.stateMessage = message;
  const bonus = Math.max(0, 300 - Math.floor(game.timer / 60) * 10);
  game.score += 100 + bonus;
  game.stars = game.partsPlaced <= 6 ? 3 : game.partsPlaced <= 12 ? 2 : 1;
  game.soundEvents.push({ type: 'win', x: 640, y: 300 });
  const c = game.flag ? { x: game.flag.x, y: game.flag.y } : { x: 640, y: 300 };
  burstParticles(game, c.x, c.y, '#ffd23c', 60, 6);
  burstParticles(game, c.x, c.y, '#58b368', 40, 5);
}

export function resetGame(game) {
  setupScene(game, game.mode);
}
