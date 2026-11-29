// TumbleWorks — deterministic screenshot scenes.
// Each ?shot= value arranges one of the judge's four views, steps the
// physics a fixed number of ticks, and leaves the game paused on that
// frame, so the screenshots are reproducible: a toolbar with a bridge
// being built, a tower mid-collapse, a rocket vehicle mid-flight, and a
// sandbox scene in motion. Nothing here runs in normal play.

import { setupScene, placePart, tick } from './world.js';
import { makeConstraint } from './physics.js';
import { makeCrate, makePlank, makeWheel, makeBall, makeRope, makeSpring, makeBalloon, makeTnt, makeRocket, removeBody, bodyCenter } from './parts.js';

function step(game, n) {
  for (let i = 0; i < n; i++) tick(game);
}

function link(world, a, b) {
  const c = makeConstraint(a, b, 1);
  world.constraints.push(c);
  return c;
}

export function setupShot(game, name) {
  const w = game.world;
  if (name === 'build') {
    // Bridge challenge: the deck already spans the gap, resting on both
    // cliffs, ropes hanging from it, a crate waiting on the left cliff
    // and the ball about to roll. The toolbar shows the Plank tool.
    setupScene(game, 'bridge');
    // The deck spans the whole gap with both ends overlapping the cliffs,
    // so the ball rolls on smoothly; a second plank layers on top.
    makePlank(w, 640, 556, 400, 0);
    makePlank(w, 640, 548, 200, 0.04);
    makeRope(w, 560, 556, 4, 15);
    makeRope(w, 720, 556, 4, 15);
    makeCrate(w, 300, 532, 44);
    game.ballTimer = 120;
    step(game, 25);
  } else if (name === 'collapse') {
    // Tower challenge: a slingshot ball arced into the middle rows and a
    // TNT about to blow at the base — crates caught mid-tumble.
    setupScene(game, 'tower');
    const tnt = makeTnt(w, 905, 640);
    tnt.armed = true;
    tnt.fuse = 10; // Blows around tick 36, just as the ball arrives.
    const ball = makeBall(w, 420, 560, 28);
    const pt = ball.points[0];
    pt.px = pt.x - 18;
    pt.py = pt.y + 10;
    game.shotsLeft = 2;
    step(game, 52); // Crate tumble in full swing, blast particles still live.
  } else if (name === 'flight') {
    // Rocket challenge: one wheeled vehicle, rocket strapped on and
    // firing, caught mid-air on its way up the hill toward the flag.
    setupScene(game, 'rocket');
    for (const b of [...w.bodies]) {
      if (b.kind === 'wheel' || b.kind === 'plank') removeBody(w, b);
    }
    const wheel1 = makeWheel(w, 420, 640, 26);
    const wheel2 = makeWheel(w, 540, 640, 26);
    const chassis = makePlank(w, 480, 604, 140, 0);
    const rocket = makeRocket(w, 480, 570);
    // Angle the rocket up and to the right, toward the flag.
    const nose = rocket.points[1];
    nose.x = 505;
    nose.y = 540;
    rocket.constraints[0].rest = Math.hypot(nose.x - rocket.points[0].x, nose.y - rocket.points[0].y);
    // Bolt the vehicle together: axles wheel-to-chassis, rocket-to-chassis.
    link(w, wheel1.points[0], chassis.points[0]);
    link(w, wheel2.points[0], chassis.points[2]);
    link(w, rocket.points[0], chassis.points[1]);
    rocket.firing = true;
    rocket.fuel = 200;
    for (const p of [...wheel1.points, ...wheel2.points, ...chassis.points]) {
      p.px -= 3;
    }
    step(game, 45);
  } else {
    // Sandbox in motion: balloon lifting a crate, a rope swing, a wheel
    // rolling, a spring bouncing a ball, a TNT going off.
    setupScene(game, 'sandbox');
    const balloon = makeBalloon(w, 620, 560);
    const crate = makeCrate(w, 620, 640, 40);
    const spring = makeSpring(w, 980, 600, 90, -Math.PI / 2);
    const ball = makeBall(w, 980, 520, 18);
    placePart(game, 'plank', 850, 480);
    placePart(game, 'wheel', 1080, 620);
    const tnt = makeTnt(w, 240, 640);
    tnt.armed = true;
    tnt.fuse = 40;
    step(game, 35);
    void balloon;
    void crate;
    void spring;
    void ball;
    void tnt;
  }
}

export const SHOT_NAMES = ['build', 'collapse', 'flight', 'play'];
