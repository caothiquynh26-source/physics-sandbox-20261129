// TumbleWorks — verlet physics engine.
// Points carry position and previous position; constraints hold shapes
// together. Collisions are resolved against the floor, the walls and the
// static platforms the world defines. No dependencies, no network.

export function makePoint(x, y, invMass = 1, roll = 0.5) {
  // roll: how much horizontal speed a point keeps while in contact (1 =
  // rolls freely, 0.5 = grips and stops fast). Balls and wheels roll;
  // crates and planks grip.
  return { x, y, px: x, py: y, invMass, radius: 0, roll };
}

export function makeConstraint(a, b, stiffness = 1) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  return { a, b, rest: Math.hypot(dx, dy), stiffness };
}

export function makeWorld(width, height) {
  return {
    width,
    height,
    points: [],
    constraints: [],
    springs: [],
    platforms: [],
    gravity: 0.55,
    wind: 0,
    airDrag: 0.999,
    iterations: 4,
  };
}

export function addPlatform(world, x, y, w, h) {
  const p = { x, y, w, h };
  world.platforms.push(p);
  return p;
}

// One verlet step: integrate every free point, then relax constraints.
// dt scales the step: callers substep with dt < 1 so fast points (a
// slingshot ball at 30 px/tick) never tunnel deep into a body between
// collision passes — a deep penetration ejects along the wrong axis.
export function stepWorld(world, dt = 1) {
  const g = world.gravity;
  for (const p of world.points) {
    if (p.invMass === 0) continue;
    const vx = (p.x - p.px) * world.airDrag;
    const vy = (p.y - p.py) * world.airDrag;
    p.px = p.x;
    p.py = p.y;
    p.x += vx * dt + world.wind * dt;
    p.y += vy * dt + g * dt * p.invMass;
  }
  for (const s of world.springs) {
    // A spring pulls its two points toward (or away from) its rest length
    // with a force, instead of a hard distance constraint.
    const dx = s.b.x - s.a.x;
    const dy = s.b.y - s.a.y;
    const dist = Math.hypot(dx, dy) || 0.0001;
    const diff = (dist - s.rest) / dist;
    const f = diff * s.strength;
    const im = s.a.invMass + s.b.invMass;
    if (im === 0) continue;
    const ax = (dx * f * s.a.invMass) / im;
    const ay = (dy * f * s.a.invMass) / im;
    const bx = (dx * f * s.b.invMass) / im;
    const by = (dy * f * s.b.invMass) / im;
    s.a.x += ax;
    s.a.y += ay;
    s.b.x -= bx;
    s.b.y -= by;
  }
  for (let i = 0; i < world.iterations; i++) {
    for (const c of world.constraints) {
      const dx = c.b.x - c.a.x;
      const dy = c.b.y - c.a.y;
      const dist = Math.hypot(dx, dy) || 0.0001;
      const diff = ((dist - c.rest) / dist) * c.stiffness;
      const im = c.a.invMass + c.b.invMass;
      if (im === 0) continue;
      const ox = dx * diff;
      const oy = dy * diff;
      c.a.x += (ox * c.a.invMass) / im;
      c.a.y += (oy * c.a.invMass) / im;
      c.b.x -= (ox * c.b.invMass) / im;
      c.b.y -= (oy * c.b.invMass) / im;
    }
  }
  collideWorld(world);
  collideBodies(world);
  collideBodies(world);
}

// Bodies colliding with each other: without this, crates could not stack
// and a ball could not roll across a plank bridge — the two things the
// challenges are built on. Each point is pushed out of every body it is
// not part of: crates as oriented boxes, planks as capsules, balls, wheels,
// TNT and balloon envelopes as circles. A point landing on a body's top
// face also loses some horizontal speed, so things rest instead of sliding.
export function collideBodies(world) {
  // One-sided support: a body only pushes points of bodies at or above
  // its own height. Without this, two stacked crates push each other's
  // points apart (the upper crate squashes the lower one down, the lower
  // one shoves the upper one sideways) and a tower walks itself apart.
  // With it, the lower crate supports the upper one and is left alone.
  const owner = new Map();
  for (const b of world.bodies) {
    for (const p of b.points) owner.set(p, b);
  }
  const centerOf = (b) => {
    let x = 0;
    let y = 0;
    for (const p of b.points) {
      x += p.x;
      y += p.y;
    }
    return { x: x / b.points.length, y: y / b.points.length };
  };
  const centers = new Map(world.bodies.map((b) => [b, centerOf(b)]));
  const below = (p, body) => {
    const o = owner.get(p);
    return o && o !== body && centers.get(o).y > centers.get(body).y + 2;
  };
  // Newton's third law: when a body pushes a point out of itself, the
  // point pushes the body back. The reaction grows with the point's
  // speed, so a fast ball shoves a tower while a resting crate barely
  // disturbs the crate below it (a fixed strong reaction walks a tower
  // apart on its own weight).
  const react = (body, pushX, pushY, p, speed) => {
    const k = Math.min(0.5, 0.08 + speed * 0.015);
    for (const q of body.points) {
      q.x -= pushX * k;
      q.y -= pushY * k;
    }
  };

  for (const body of world.bodies) {
    const pts = body.points;
    if (body.kind === 'crate') {
      const [a, b, c, d] = pts;
      const ux = b.x - a.x;
      const uy = b.y - a.y;
      const len = Math.hypot(ux, uy) || 1;
      const u = { x: ux / len, y: uy / len };
      const v = { x: -u.y, y: u.x };
      const cx = (a.x + b.x + c.x + d.x) / 4;
      const cy = (a.y + b.y + c.y + d.y) / 4;
      const hx = len / 2;
      const hy = Math.hypot(d.x - a.x, d.y - a.y) / 2;
      for (const p of world.points) {
        if (pts.includes(p) || below(p, body)) continue;
        const r = p.radius || 0;
        const dx = p.x - cx;
        const dy = p.y - cy;
        const lx = dx * u.x + dy * u.y;
        const ly = dx * v.x + dy * v.y;
        if (Math.abs(lx) < hx + r && Math.abs(ly) < hy + r) {
          const sp = Math.hypot(p.x - p.px, p.y - p.py);
          const penX = hx + r - Math.abs(lx);
          const penY = hy + r - Math.abs(ly);
          // A point resting on the top (or bottom) face must be pushed
          // straight out of that face, not shoved sideways off the edge:
          // prefer the vertical axis when the penetrations are close.
          // (Without this, a stacked crate's corner points get pushed
          // sideways instead of up, the crate rotates, and the tower
          // walks itself apart.)
          const useHorizontal = penX < penY && penY > penX + 3;
          if (useHorizontal) {
            const s = lx >= 0 ? 1 : -1;
            const pushX = u.x * s * penX;
            const pushY = u.y * s * penX;
            p.x += pushX;
            p.y += pushY;
            react(body, pushX, pushY, p, sp);
          } else {
            const s = ly >= 0 ? 1 : -1;
            const pushX = v.x * s * penY;
            const pushY = v.y * s * penY;
            p.x += pushX;
            p.y += pushY;
            react(body, pushX, pushY, p, sp);
            if (s < 0) p.px = p.x - (p.x - p.px) * (p.roll ?? 0.5);
          }
        }
      }
    } else if (body.kind === 'plank') {
      const a = pts[0];
      const b = pts[2];
      const abx = b.x - a.x;
      const aby = b.y - a.y;
      const ab2 = abx * abx + aby * aby || 1;
      for (const p of world.points) {
        if (pts.includes(p) || below(p, body)) continue;
        const r = (p.radius || 0) + 6;
        let t = ((p.x - a.x) * abx + (p.y - a.y) * aby) / ab2;
        t = Math.max(0, Math.min(1, t));
        const qx = a.x + abx * t;
        const qy = a.y + aby * t;
        const dx = p.x - qx;
        const dy = p.y - qy;
        const dist = Math.hypot(dx, dy);
        if (dist < r && dist > 0.001) {
          const sp = Math.hypot(p.x - p.px, p.y - p.py);
          const push = r - dist;
          let pushX;
          let pushY;
          if ((t === 0 || t === 1) && dy < 0) {
            // At a plank's end, a body above it hops up onto the deck
            // instead of bouncing back off the end.
            pushX = 0;
            pushY = -push;
          } else {
            pushX = (dx / dist) * push;
            pushY = (dy / dist) * push;
          }
          p.x += pushX;
          p.y += pushY;
          react(body, pushX, pushY, p, sp);
          // Resting on the plank: the point keeps its own roll of its speed.
          if (dy < 0) p.px = p.x - (p.x - p.px) * (p.roll ?? 0.5);
        } else if (dist <= 0.001) {
          p.y -= r;
        }
      }
    } else if (body.kind === 'ball' || body.kind === 'wheel' || body.kind === 'tnt' || body.kind === 'balloon') {
      const center = body.kind === 'balloon' ? pts[1] : pts[0];
      const R = body.kind === 'balloon' ? 26 : body.kind === 'tnt' ? 16 : body.radius || 20;
      for (const p of world.points) {
        if (pts.includes(p) || below(p, body)) continue;
        const r = R + (p.radius || 0);
        const dx = p.x - center.x;
        const dy = p.y - center.y;
        const dist = Math.hypot(dx, dy);
        if (dist < r && dist > 0.001) {
          const sp = Math.hypot(p.x - p.px, p.y - p.py);
          const push = r - dist;
          const pushX = (dx / dist) * push;
          const pushY = (dy / dist) * push;
          p.x += pushX;
          p.y += pushY;
          react(body, pushX, pushY, p, sp);
        } else if (dist <= 0.001) {
          p.y -= r;
        }
      }
    }
  }
}

function collideWorld(world) {
  const floorY = world.height - 46;
  for (const p of world.points) {
    if (p.invMass === 0) continue;
    const r = p.radius || 0;
    if (p.y > floorY - r) {
      p.y = floorY - r;
      // Ground friction: a point keeps its own roll of its horizontal speed.
      p.px = p.x - (p.x - p.px) * (p.roll ?? 0.5);
    }
    if (p.x < r) {
      p.x = r;
    } else if (p.x > world.width - r) {
      p.x = world.width - r;
    }
    if (p.y < r) {
      p.y = r;
    }
    for (const pl of world.platforms) {
      if (p.x > pl.x - r && p.x < pl.x + pl.w + r && p.y > pl.y - r && p.y < pl.y + pl.h + r) {
        // Push the point out along the smallest overlap axis.
        const left = p.x - (pl.x - r);
        const right = pl.x + pl.w + r - p.x;
        const top = p.y - (pl.y - r);
        const bottom = pl.y + pl.h + r - p.y;
        const m = Math.min(left, right, top, bottom);
        if (m === top) {
          p.y = pl.y - r;
          p.px = p.x - (p.x - p.px) * (p.roll ?? 0.5);
        } else if (m === bottom) {
          p.y = pl.y + pl.h + r;
        } else if (m === left) {
          p.x = pl.x - r;
        } else {
          p.x = pl.x + pl.w + r;
        }
      }
    }
  }
}

// Radial blast: push every point away from (x, y) inside radius.
export function explode(world, x, y, radius, power) {
  let hit = 0;
  for (const p of world.points) {
    if (p.invMass === 0) continue;
    const dx = p.x - x;
    const dy = p.y - y;
    const d = Math.hypot(dx, dy);
    if (d < radius && d > 0.001) {
      const f = (1 - d / radius) * power;
      p.px -= (dx / d) * f;
      p.py -= (dy / d) * f;
      hit++;
    }
  }
  return hit;
}

// Speed of a point, used for impact sounds and break checks.
export function pointSpeed(p) {
  return Math.hypot(p.x - p.px, p.y - p.py);
}

// Seeded random (mulberry32) so screenshot scenes are reproducible.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
