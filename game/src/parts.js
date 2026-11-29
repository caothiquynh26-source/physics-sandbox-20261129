// TumbleWorks — part factories.
// Every part is a small verlet body: points + constraints registered in the
// world, plus a draw record the renderer reads. Bodies know their own kind
// so the world can score them, explode them and save them.

import { makePoint, makeConstraint } from './physics.js';

let nextId = 1;

function register(world, body) {
  body.id = nextId++;
  for (const p of body.points) world.points.push(p);
  for (const c of body.constraints) world.constraints.push(c);
  for (const s of body.springs || []) world.springs.push(s);
  world.bodies.push(body);
  return body;
}

export function makeCrate(world, x, y, size = 44) {
  const h = size / 2;
  const p = [
    makePoint(x - h, y - h),
    makePoint(x + h, y - h),
    makePoint(x + h, y + h),
    makePoint(x - h, y + h),
    // Edge midpoints: a crate resting on another crate then touches it
    // along its whole bottom edge, not just at the two corners, so a
    // tower stands square instead of walking off its own edges.
    makePoint(x, y - h),
    makePoint(x, y + h),
  ];
  p.forEach((pt) => (pt.radius = 2));
  const c = [
    makeConstraint(p[0], p[1]),
    makeConstraint(p[1], p[2]),
    makeConstraint(p[2], p[3]),
    makeConstraint(p[3], p[0]),
    makeConstraint(p[0], p[2], 0.9),
    makeConstraint(p[1], p[3], 0.9),
    makeConstraint(p[4], p[0]),
    makeConstraint(p[4], p[1]),
    makeConstraint(p[5], p[2]),
    makeConstraint(p[5], p[3]),
  ];
  return register(world, {
    kind: 'crate',
    points: p,
    constraints: c,
    springs: [],
    size,
    color: '#d98e32',
    edge: '#8a5a17',
  });
}

export function makePlank(world, x, y, length = 110, angle = 0) {
  const dx = (Math.cos(angle) * length) / 2;
  const dy = (Math.sin(angle) * length) / 2;
  const a = makePoint(x - dx, y - dy);
  const b = makePoint(x + dx, y + dy);
  a.radius = 4;
  b.radius = 4;
  const mid = makePoint(x, y);
  mid.radius = 4;
  return register(world, {
    kind: 'plank',
    points: [a, mid, b],
    constraints: [makeConstraint(a, mid), makeConstraint(mid, b), makeConstraint(a, b)],
    springs: [],
    length,
    color: '#b07a45',
    edge: '#6e4a22',
  });
}

export function makeWheel(world, x, y, radius = 26) {
  const center = makePoint(x, y, 1, 0.995);
  center.radius = radius;
  const rim = [];
  const spokes = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const rp = makePoint(x + Math.cos(a) * radius, y + Math.sin(a) * radius, 1, 0.995);
    rp.radius = 5;
    rim.push(rp);
    spokes.push(makeConstraint(center, rp, 0.95));
  }
  const ring = [];
  for (let i = 0; i < 6; i++) ring.push(makeConstraint(rim[i], rim[(i + 1) % 6], 0.9));
  return register(world, {
    kind: 'wheel',
    points: [center, ...rim],
    constraints: [...spokes, ...ring],
    springs: [],
    radius,
    color: '#3e6fb0',
    edge: '#1d3f6e',
    angle: 0,
  });
}

export function makeBall(world, x, y, radius = 20) {
  const p = makePoint(x, y, 1, 0.995);
  p.radius = radius;
  return register(world, {
    kind: 'ball',
    points: [p],
    constraints: [],
    springs: [],
    radius,
    color: '#c94f4f',
    edge: '#7e2a2a',
  });
}

// A rope hangs from a fixed anchor point down to a free end.
export function makeRope(world, x, y, segments = 6, segLen = 16) {
  const points = [makePoint(x, y, 0)];
  for (let i = 1; i <= segments; i++) points.push(makePoint(x, y + i * segLen));
  points.forEach((p) => (p.radius = 3));
  const c = [];
  for (let i = 0; i < segments; i++) c.push(makeConstraint(points[i], points[i + 1], 1));
  return register(world, {
    kind: 'rope',
    points,
    constraints: c,
    springs: [],
    color: '#e8dcc0',
    edge: '#a08c5a',
  });
}

export function makeSpring(world, x, y, rest = 90, angle = -Math.PI / 2) {
  const dx = (Math.cos(angle) * rest) / 2;
  const dy = (Math.sin(angle) * rest) / 2;
  const a = makePoint(x - dx, y - dy, 0);
  const b = makePoint(x + dx, y + dy);
  a.radius = 4;
  b.radius = 4;
  return register(world, {
    kind: 'spring',
    points: [a, b],
    constraints: [],
    springs: [{ a, b, rest, strength: 0.06 }],
    rest,
    color: '#58b368',
    edge: '#2c6e38',
  });
}

export function makeBalloon(world, x, y) {
  const anchor = makePoint(x, y);
  anchor.radius = 6;
  const top = makePoint(x, y - 64, 1, 0.9);
  top.radius = 26;
  const c = [makeConstraint(anchor, top, 0.95)];
  const body = register(world, {
    kind: 'balloon',
    points: [anchor, top],
    constraints: c,
    springs: [],
    color: '#e05d8f',
    edge: '#8f2a55',
    lift: 0.34,
  });
  return body;
}

export function makeTnt(world, x, y) {
  const p = makePoint(x, y);
  p.radius = 16;
  return register(world, {
    kind: 'tnt',
    points: [p],
    constraints: [],
    springs: [],
    color: '#c0392b',
    edge: '#6e1b12',
    fuse: 0,
    armed: false,
  });
}

export function makeRocket(world, x, y) {
  const base = makePoint(x, y);
  base.radius = 10;
  const nose = makePoint(x, y - 34);
  nose.radius = 8;
  const c = [makeConstraint(base, nose, 1)];
  return register(world, {
    kind: 'rocket',
    points: [base, nose],
    constraints: c,
    springs: [],
    color: '#e8e8e8',
    edge: '#5a5a5a',
    fuel: 240,
    thrust: 1.15,
    firing: false,
  });
}

// Remove a body from the world (points, constraints and springs alike).
export function removeBody(world, body) {
  world.points = world.points.filter((p) => !body.points.includes(p));
  world.constraints = world.constraints.filter((c) => !body.constraints.includes(c));
  world.springs = world.springs.filter((s) => !(body.springs || []).includes(s));
  world.bodies = world.bodies.filter((b) => b !== body);
}

export function bodyCenter(body) {
  let x = 0;
  let y = 0;
  for (const p of body.points) {
    x += p.x;
    y += p.y;
  }
  return { x: x / body.points.length, y: y / body.points.length };
}
