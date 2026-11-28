// wrecking.js — the demolition tools: crane, wrecking ball, cannon and
// barrel explosions, plus the scoring that turns rubble into points.
// One job: everything the player uses to break what structures.js built.

import { makeCircle, addBody, wakeBody, removeBody } from './physics.js';
import { CRANE, CANNON, EXPLOSION, SCORE, WORLD } from './config.js';
import { burstBlast, burstDust, burstDebris, addFloatText } from './particles.js';

// ---- Crane and wrecking ball -------------------------------------------

export function createCrane(world) {
  const crane = {
    pivotX: 300,
    pivotY: CRANE.pivotY,
    ropeLength: CRANE.ropeLength,
    ball: null,
  };
  crane.ball = addBody(
    world,
    makeCircle(crane.pivotX, crane.pivotY + CRANE.ropeLength, CRANE.ballRadius, {
      kind: 'wreckingball',
      color: '#2f3542',
      mass: CRANE.ballMass,
      restitution: 0.2,
      friction: 0.35,
    }),
  );
  world.rope = { pivotX: crane.pivotX, pivotY: crane.pivotY, length: CRANE.ropeLength, body: crane.ball };
  return crane;
}

export function moveCrane(crane, world, direction, dt) {
  crane.pivotX += direction * CRANE.trolleySpeed * dt;
  crane.pivotX = Math.max(CRANE.railLeft, Math.min(CRANE.railRight, crane.pivotX));
  world.rope.pivotX = crane.pivotX;
  if (crane.ball.sleeping) wakeBody(crane.ball);
}

export function swingBall(crane, push) {
  const ball = crane.ball;
  if (ball.sleeping) wakeBody(ball);
  ball.vx += push;
}

// ---- Cannon -------------------------------------------------------------

export function createCannon() {
  return {
    x: CANNON.x,
    y: CANNON.y,
    angle: CANNON.startAngle,
    power: CANNON.startPower,
    lastShotAt: 0,
  };
}

export function aimCannon(cannon, dAngle, dPower) {
  cannon.angle = Math.max(CANNON.minAngle, Math.min(CANNON.maxAngle, cannon.angle + dAngle));
  cannon.power = Math.max(CANNON.minPower, Math.min(CANNON.maxPower, cannon.power + dPower));
}

export function cannonMuzzle(cannon) {
  return {
    x: cannon.x - Math.cos(cannon.angle) * 46,
    y: cannon.y - 34 - Math.sin(cannon.angle) * 46,
  };
}

export function fireCannon(world, cannon, nowMs) {
  if (nowMs - cannon.lastShotAt < CANNON.cooldownMs) return null;
  cannon.lastShotAt = nowMs;
  const muzzle = cannonMuzzle(cannon);
  const ball = addBody(
    world,
    makeCircle(muzzle.x, muzzle.y, CANNON.ballRadius, {
      kind: 'cannonball',
      color: '#1f242b',
      mass: CANNON.ballMass,
      restitution: 0.3,
    }),
  );
  ball.vx = -Math.cos(cannon.angle) * cannon.power;
  ball.vy = -Math.sin(cannon.angle) * cannon.power;
  return ball;
}

// ---- Explosions ----------------------------------------------------------

export function applyBlast(game, x, y, radius, power) {
  const { world, particles, sfx } = game;
  burstBlast(particles, x, y);
  if (sfx) sfx.boom();
  const detonating = [];
  for (const body of world.bodies) {
    if (body.isStatic || body.removed) continue;
    const dx = body.x - x;
    const dy = body.y - y;
    const dist = Math.hypot(dx, dy);
    if (dist > radius) continue;
    if (body.sleeping) wakeBody(body);
    const falloff = 1 - dist / radius;
    const shove = power * (0.35 + 0.65 * falloff);
    const nx = dist > 1 ? dx / dist : 0;
    const ny = dist > 1 ? dy / dist : -1;
    body.vx += nx * shove * body.invMass * 12;
    body.vy += (ny * shove - 260 * falloff) * body.invMass * 12;
    body.av += (Math.random() - 0.5) * 6 * falloff;
    if (body.kind === 'barrel' && body.explosive) detonating.push(body);
  }
  // Chain reactions: a barrel caught in a blast goes up too.
  for (const barrel of detonating) {
    if (!barrel.removed) detonateBarrel(game, barrel);
  }
}

export function detonateBarrel(game, barrel) {
  if (barrel.removed) return;
  const { world, particles } = game;
  removeBody(world, barrel);
  burstDebris(particles, barrel.x, barrel.y, 12, '#c0392b');
  burstDust(particles, barrel.x, barrel.y, 8, '#7a6a58');
  addFloatText(particles, barrel.x, barrel.y - 30, `+${SCORE.barrelPoints}`, '#ff8a5c');
  game.addScore(SCORE.barrelPoints, 'barrel');
  applyBlast(game, barrel.x, barrel.y, EXPLOSION.barrelRadius, EXPLOSION.barrelImpulse);
}

// A hard knock sets a barrel off: the impact speed decides.
export function barrelHitByImpact(game, barrel, impactSpeed) {
  if (barrel.removed || !barrel.explosive) return;
  if (impactSpeed > 300) detonateBarrel(game, barrel);
}

// ---- Scoring --------------------------------------------------------------

// A structure piece counts as toppled once it has moved far from where it
// was built, tipped over, or dropped to the floor. Each body pays once.
export function scoreTopples(game) {
  const { world, particles } = game;
  let rubble = 0;
  for (const body of world.bodies) {
    if (body.isStatic || body.removed) continue;
    if (body.kind !== 'crate' && body.kind !== 'beam' && body.kind !== 'block' && body.kind !== 'barrel') continue;
    if (!body.scored) {
      const moved = Math.hypot(body.x - body.startX, body.y - body.startY);
      const tipped = Math.abs(body.angle - body.startAngle) > 0.7;
      const onFloor = body.y > WORLD.groundY - 40 && moved > 60;
      if (moved > 130 || tipped || onFloor) {
        body.scored = true;
        game.addScore(SCORE.topplePoints, 'topple');
        addFloatText(particles, body.x, body.y - 30, `+${SCORE.topplePoints}`, '#f2c230');
        burstDust(particles, body.x, body.y, 4);
      }
    }
    // Rubble is a toppled piece that ended up lying in the dirt — an
    // untouched bottom row is structure, not rubble. This counts scored
    // pieces every call, not just the ones scored this frame.
    if (body.scored && body.y > WORLD.groundY - 46) rubble++;
  }
  game.rubble = rubble;
  return rubble;
}

// Cannonballs that smack a structure at speed earn a small hit bonus.
export function cannonballHit(game, ball, other, impactSpeed) {
  if (impactSpeed < 220) return;
  if (other.kind === 'crate' || other.kind === 'beam' || other.kind === 'block' || other.kind === 'barrel') {
    game.addScore(SCORE.cannonHitPoints, 'hit');
    burstDust(game.particles, ball.x, ball.y, 3, '#d8c9a8');
  }
}
