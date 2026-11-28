// physics.js — a small 2D rigid-body engine written for this yard.
// One job: move boxes and circles under gravity, stack them without jitter,
// and settle arguments between them with impulses. No library, no canvas:
// it only reads and writes body objects, so the renderer never touches it.

import { PHYSICS, WORLD } from './config.js';

let nextBodyId = 1;

function densityMass(body) {
  if (body.shape === 'circle') return Math.PI * body.r * body.r * 0.002;
  return body.w * body.h * 0.002;
}

function finishBody(body) {
  body.id = nextBodyId++;
  body.vx = 0;
  body.vy = 0;
  body.av = 0;
  body.sleeping = false;
  body.sleepTimer = 0;
  body.scored = false;
  body.removed = false;
  body.startX = body.x;
  body.startY = body.y;
  body.startAngle = body.angle;
  if (body.isStatic) {
    body.mass = Infinity;
    body.invMass = 0;
    body.invInertia = 0;
  } else {
    body.mass = body.mass ?? densityMass(body);
    body.invMass = 1 / body.mass;
    const inertia =
      body.shape === 'circle'
        ? 0.5 * body.mass * body.r * body.r
        : (body.mass * (body.w * body.w + body.h * body.h)) / 12;
    body.invInertia = 1 / inertia;
  }
  return body;
}

export function makeBox(x, y, w, h, opts = {}) {
  return finishBody({
    shape: 'box', x, y, w, h, angle: opts.angle ?? 0,
    restitution: opts.restitution ?? 0.08,
    friction: opts.friction ?? 0.55,
    isStatic: opts.isStatic ?? false,
    kind: opts.kind ?? 'block',
    color: opts.color ?? '#b07a3f',
    mass: opts.mass, explosive: opts.explosive ?? false,
  });
}

export function makeCircle(x, y, r, opts = {}) {
  return finishBody({
    shape: 'circle', x, y, r, angle: 0,
    restitution: opts.restitution ?? 0.25,
    friction: opts.friction ?? 0.4,
    isStatic: opts.isStatic ?? false,
    kind: opts.kind ?? 'ball',
    color: opts.color ?? '#2f3542',
    mass: opts.mass, explosive: opts.explosive ?? false,
  });
}

export function wakeBody(body) {
  body.sleeping = false;
  body.sleepTimer = 0;
}

export function bodyCorners(body) {
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  const hw = body.w / 2;
  const hh = body.h / 2;
  const local = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]];
  return local.map(([lx, ly]) => ({
    x: body.x + lx * c - ly * s,
    y: body.y + lx * s + ly * c,
  }));
}

function boxAxes(body) {
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  return [{ x: c, y: s }, { x: -s, y: c }];
}

function projectCorners(corners, axis) {
  let min = Infinity;
  let max = -Infinity;
  for (const p of corners) {
    const v = p.x * axis.x + p.y * axis.y;
    if (v < min) min = v;
    if (v > max) max = v;
  }
  return { min, max };
}

function pointInBox(px, py, body) {
  const dx = px - body.x;
  const dy = py - body.y;
  const c = Math.cos(-body.angle);
  const s = Math.sin(-body.angle);
  const lx = dx * c - dy * s;
  const ly = dx * s + dy * c;
  return Math.abs(lx) <= body.w / 2 && Math.abs(ly) <= body.h / 2;
}

function cross2(ax, ay, bx, by) {
  return ax * by - ay * bx;
}

function applyImpulseAt(body, px, py, jx, jy) {
  if (body.isStatic || body.sleeping) return;
  body.vx += jx * body.invMass;
  body.vy += jy * body.invMass;
  const rx = px - body.x;
  const ry = py - body.y;
  body.av += cross2(rx, ry, jx, jy) * body.invInertia;
}

function resolveContact(a, b, nx, ny, px, py, penetration, onImpact, weight = 1, dt = 1 / 60) {
  const rax = px - a.x;
  const ray = py - a.y;
  const rbx = px - b.x;
  const rby = py - b.y;
  // Relative velocity at the contact point, including spin.
  const rvx = (b.vx + -b.av * rby) - (a.vx + -a.av * ray);
  const rvy = (b.vy + b.av * rbx) - (a.vy + a.av * rax);
  const vn = rvx * nx + rvy * ny;
  // Baumgarte velocity bias: a penetrating contact aims for a small
  // SEPARATING speed proportional to the penetration, so the solver pushes
  // resting bodies apart with velocity, not just position. Without it, a
  // stack's bodies all fall together, their relative speed stays near
  // zero, the impulses see nothing to remove — and the whole tower sinks
  // through itself, then tips, untouched. The bias is capped, and a real
  // impact still bounces off the restitution threshold below.
  const bias = Math.min(180, (0.15 / dt) * Math.max(0, penetration - PHYSICS.slop));
  let targetVn = bias;
  if (vn < -60) {
    const e = Math.min(a.restitution, b.restitution);
    targetVn = Math.max(bias, -e * vn);
  }
  // A sleeping body is a rock: only a real impact wakes it. The bias
  // hum of a resting neighbour must not — or nothing would ever stay
  // asleep and the stack would lean forever on its own hum. Waking comes
  // before the effective masses, so a body woken by this very impact is
  // already counted as movable in the impulse below.
  if (vn < -60) {
    if (a.sleeping) wakeBody(a);
    if (b.sleeping) wakeBody(b);
  }
  // Effective masses: a sleeping body counts as static here, so the
  // impulse fully corrects the awake partner against it instead of
  // assuming the sleeper absorbs a share it never moves.
  const effMassA = a.isStatic || a.sleeping ? 0 : a.invMass;
  const effInertiaA = a.isStatic || a.sleeping ? 0 : a.invInertia;
  const effMassB = b.isStatic || b.sleeping ? 0 : b.invMass;
  const effInertiaB = b.isStatic || b.sleeping ? 0 : b.invInertia;
  if (vn < targetVn) {
    if (onImpact && vn < 0) onImpact(a, b, -vn, px, py);
    const rnA = cross2(rax, ray, nx, ny);
    const rnB = cross2(rbx, rby, nx, ny);
    const denom = effMassA + effMassB + rnA * rnA * effInertiaA + rnB * rnB * effInertiaB;
    if (denom > 0) {
      const j = (targetVn - vn) / denom;
      applyImpulseAt(a, px, py, -nx * j, -ny * j);
      applyImpulseAt(b, px, py, nx * j, ny * j);
      // Friction: scrub sideways motion at the same contact.
      const tx = -ny;
      const ty = nx;
      const rvx2 = (b.vx + -b.av * rby) - (a.vx + -a.av * ray);
      const rvy2 = (b.vy + b.av * rbx) - (a.vy + a.av * rax);
      const vt = rvx2 * tx + rvy2 * ty;
      const mu = Math.sqrt(a.friction * b.friction);
      const jt = Math.max(-mu * Math.abs(j), Math.min(mu * Math.abs(j), (-vt / denom)));
      applyImpulseAt(a, px, py, -tx * jt, -ty * jt);
      applyImpulseAt(b, px, py, tx * jt, ty * jt);
    }
  }
  // Positional correction: push the pair apart so towers stop sinking.
  // Shared across the contact points of one pair, so a two-point contact
  // does not shove twice as hard as a one-point contact.
  const slop = PHYSICS.slop;
  const depth = Math.max(penetration - slop, 0);
  if (depth > 0) {
    const totalInv = effMassA + effMassB;
    if (totalInv > 0) {
      const push = (depth * PHYSICS.correctionPercent * weight) / totalInv;
      if (!a.isStatic && !a.sleeping) {
        a.x -= nx * push * effMassA;
        a.y -= ny * push * effMassA;
      }
      if (!b.isStatic && !b.sleeping) {
        b.x += nx * push * effMassB;
        b.y += ny * push * effMassB;
      }
    }
  }
}

function collideBoxBox(a, b, onImpact, dt) {
  const cornersA = bodyCorners(a);
  const cornersB = bodyCorners(b);
  const axes = [...boxAxes(a), ...boxAxes(b)];
  let bestOverlap = Infinity;
  let bestAxis = null;
  for (const axis of axes) {
    const pa = projectCorners(cornersA, axis);
    const pb = projectCorners(cornersB, axis);
    const overlap = Math.min(pa.max, pb.max) - Math.max(pa.min, pb.min);
    if (overlap <= 0) return;
    if (overlap < bestOverlap) {
      bestOverlap = overlap;
      bestAxis = axis;
    }
  }
  let nx = bestAxis.x;
  let ny = bestAxis.y;
  if ((b.x - a.x) * nx + (b.y - a.y) * ny < 0) {
    nx = -nx;
    ny = -ny;
  }
  // Contact manifold: every corner buried inside the other box is its own
  // contact point. One averaged point cannot hold a beam level on a crate —
  // the single point gives no couple to resist rotation, so any offset
  // walks the stack apart. Two points, one at each end of the support,
  // hold it level the way a real face contact does. Each point carries its
  // OWN penetration depth, measured along the contact normal: a tilted
  // body's low corner is buried deeper than its high corner, so the low
  // corner gets pushed harder and the body is levered back flat. A single
  // shared depth would push both corners equally and leave the tilt
  // standing forever, creeping sideways one step at a time.
  const projA = projectCorners(cornersA, { x: nx, y: ny });
  const projB = projectCorners(cornersB, { x: nx, y: ny });
  const points = [];
  for (const p of cornersA) {
    if (pointInBox(p.x, p.y, b)) points.push({ x: p.x, y: p.y, depth: p.x * nx + p.y * ny - projB.min });
  }
  for (const p of cornersB) {
    if (pointInBox(p.x, p.y, a)) points.push({ x: p.x, y: p.y, depth: projA.max - (p.x * nx + p.y * ny) });
  }
  if (points.length === 0) points.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, depth: bestOverlap });
  const share = 1 / points.length;
  points.forEach((p, index) => {
    resolveContact(a, b, nx, ny, p.x, p.y, Math.max(p.depth, 0), index === 0 ? onImpact : null, share, dt);
  });
}

function collideCircleBox(circle, box, onImpact, dt) {
  const dx = circle.x - box.x;
  const dy = circle.y - box.y;
  const c = Math.cos(-box.angle);
  const s = Math.sin(-box.angle);
  const lx = dx * c - dy * s;
  const ly = dx * s + dy * c;
  const cx = Math.max(-box.w / 2, Math.min(box.w / 2, lx));
  const cy = Math.max(-box.h / 2, Math.min(box.h / 2, ly));
  let nx;
  let ny;
  let px;
  let py;
  let penetration;
  if (cx === lx && cy === ly) {
    // Centre inside the box: shove out along the shallowest side.
    const pushLeft = lx + box.w / 2;
    const pushRight = box.w / 2 - lx;
    const pushTop = ly + box.h / 2;
    const pushBottom = box.h / 2 - ly;
    const m = Math.min(pushLeft, pushRight, pushTop, pushBottom);
    let localNx = 0;
    let localNy = 0;
    if (m === pushLeft) localNx = -1;
    else if (m === pushRight) localNx = 1;
    else if (m === pushTop) localNy = -1;
    else localNy = 1;
    const cw = Math.cos(box.angle);
    const sw = Math.sin(box.angle);
    nx = localNx * cw - localNy * sw;
    ny = localNx * sw + localNy * cw;
    px = circle.x;
    py = circle.y;
    penetration = circle.r + m;
  } else {
    const cw = Math.cos(box.angle);
    const sw = Math.sin(box.angle);
    px = box.x + cx * cw - cy * sw;
    py = box.y + cx * sw + cy * cw;
    let ddx = circle.x - px;
    let ddy = circle.y - py;
    const dist = Math.hypot(ddx, ddy);
    if (dist >= circle.r) return;
    if (dist < 0.0001) { ddx = 0; ddy = -1; }
    else { ddx /= dist; ddy /= dist; }
    nx = ddx;
    ny = ddy;
    penetration = circle.r - dist;
  }
  resolveContact(box, circle, nx, ny, px, py, penetration, onImpact, 1, dt);
}

function collideCircleCircle(a, b, onImpact, dt) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const minDist = a.r + b.r;
  if (dist >= minDist || dist < 0.0001) return;
  const nx = dx / dist;
  const ny = dy / dist;
  resolveContact(a, b, nx, ny, (a.x + b.x) / 2, (a.y + b.y) / 2, minDist - dist, onImpact, 1, dt);
}

function collidePair(a, b, onImpact, dt) {
  if (a.shape === 'box' && b.shape === 'box') collideBoxBox(a, b, onImpact, dt);
  else if (a.shape === 'circle' && b.shape === 'box') collideCircleBox(a, b, onImpact, dt);
  else if (a.shape === 'box' && b.shape === 'circle') collideCircleBox(b, a, onImpact, dt);
  else collideCircleCircle(a, b, onImpact, dt);
}

function integrateBody(body, dt) {
  if (body.isStatic || body.sleeping) return;
  body.vy += WORLD.gravity * dt;
  body.vx *= 0.999;
  body.vy *= 0.9995;
  body.av *= 0.985;
  body.x += body.vx * dt;
  body.y += body.vy * dt;
  body.angle += body.av * dt;
}

// Does any other body hold this one up? A body's expanded box (a few px
// below its own bottom) overlapping another body's box means support; a
// body with nothing under it must not be allowed to sleep, or it would
// hang in mid-air after its support is knocked away.
function hasSupport(world, body) {
  const pad = 8;
  let minX;
  let maxX;
  let minY;
  let maxY;
  if (body.shape === 'circle') {
    minX = body.x - body.r;
    maxX = body.x + body.r;
    minY = body.y - body.r;
    maxY = body.y + body.r + pad;
  } else {
    const hw = (Math.abs(Math.cos(body.angle)) * body.w + Math.abs(Math.sin(body.angle)) * body.h) / 2;
    const hh = (Math.abs(Math.sin(body.angle)) * body.w + Math.abs(Math.cos(body.angle)) * body.h) / 2;
    minX = body.x - hw;
    maxX = body.x + hw;
    minY = body.y - hh;
    maxY = body.y + hh + pad;
  }
  for (const other of world.bodies) {
    if (other === body || other.removed) continue;
    let ominX;
    let omaxX;
    let ominY;
    let omaxY;
    if (other.shape === 'circle') {
      ominX = other.x - other.r;
      omaxX = other.x + other.r;
      ominY = other.y - other.r;
      omaxY = other.y + other.r;
    } else {
      const ohw = (Math.abs(Math.cos(other.angle)) * other.w + Math.abs(Math.sin(other.angle)) * other.h) / 2;
      const ohh = (Math.abs(Math.sin(other.angle)) * other.w + Math.abs(Math.cos(other.angle)) * other.h) / 2;
      ominX = other.x - ohw;
      omaxX = other.x + ohw;
      ominY = other.y - ohh;
      omaxY = other.y + ohh;
    }
    if (maxX > ominX && minX < omaxX && maxY > ominY && minY < omaxY) return true;
  }
  return false;
}

// Sleep runs AFTER the collision solver, on post-solver velocities: the
// check inside integration saw gravity's fresh +25 px/s before the solver
// had removed it, so a resting body never looked calm and never slept —
// and a stack that never sleeps accumulates lean forever. Asleep bodies
// wake the moment their support goes missing, so a knocked-out bottom
// row still brings the tower down with it.
function updateSleep(world) {
  for (const body of world.bodies) {
    if (body.isStatic || body.removed) continue;
    if (body.sleeping) {
      if (!hasSupport(world, body)) wakeBody(body);
      continue;
    }
    if (body.kind === 'wreckingball') continue;
    // A resting stack hums at the bias speed with brief spikes; judge calm
    // by a moving average, or the timer resets forever and nothing sleeps.
    const speed = Math.hypot(body.vx, body.vy);
    body.smoothSpeed = body.smoothSpeed === undefined ? speed : body.smoothSpeed * 0.85 + speed * 0.15;
    body.smoothAv = body.smoothAv === undefined ? Math.abs(body.av) : body.smoothAv * 0.85 + Math.abs(body.av) * 0.15;
    if (body.smoothSpeed < PHYSICS.sleepSpeed && body.smoothAv < 0.12) {
      body.sleepTimer++;
      if (body.sleepTimer > PHYSICS.sleepFrames) {
        body.sleeping = true;
        body.vx = 0;
        body.vy = 0;
        body.av = 0;
      }
    } else {
      body.sleepTimer = 0;
    }
  }
}

function solveRope(world, dt) {
  const rope = world.rope;
  if (!rope || !rope.body || rope.body.removed) return;
  const ball = rope.body;
  for (let i = 0; i < 3; i++) {
    const dx = ball.x - rope.pivotX;
    const dy = ball.y - rope.pivotY;
    const dist = Math.hypot(dx, dy);
    if (dist > rope.length && dist > 0.0001) {
      const nx = dx / dist;
      const ny = dy / dist;
      ball.x = rope.pivotX + nx * rope.length;
      ball.y = rope.pivotY + ny * rope.length;
      // A taut rope eats outward velocity but never pulls the ball back in.
      const radial = ball.vx * nx + ball.vy * ny;
      if (radial > 0) {
        ball.vx -= nx * radial;
        ball.vy -= ny * radial;
      }
    }
  }
  void dt;
}

function solveGrab(world, dt) {
  const grab = world.grab;
  if (!grab || !grab.body || grab.body.removed) return;
  const body = grab.body;
  if (body.sleeping) wakeBody(body);
  // A stiff spring to the pointer: the player can haul the ball or a crate.
  const kx = 60;
  const damp = 10;
  body.vx += ((grab.x - body.x) * kx - body.vx * damp) * dt;
  body.vy += ((grab.y - body.y) * kx - body.vy * damp) * dt;
}

export function createWorld(onImpact) {
  const world = {
    bodies: [],
    rope: null,
    grab: null,
    onImpact: onImpact ?? null,
  };
  // The yard itself: floor and side walls that never move.
  world.bodies.push(makeBox(WORLD.width / 2, WORLD.groundY + 40, WORLD.width, 80, { isStatic: true, kind: 'ground' }));
  world.bodies.push(makeBox(WORLD.wallLeft - 40, WORLD.height / 2, 80, WORLD.height * 2, { isStatic: true, kind: 'wall' }));
  world.bodies.push(makeBox(WORLD.wallRight + 40, WORLD.height / 2, 80, WORLD.height * 2, { isStatic: true, kind: 'wall' }));
  return world;
}

export function addBody(world, body) {
  world.bodies.push(body);
  return body;
}

export function removeBody(world, body) {
  body.removed = true;
}

export function stepWorld(world, dt) {
  solveGrab(world, dt);
  for (const body of world.bodies) integrateBody(body, dt);
  solveRope(world, dt);
  for (let iter = 0; iter < PHYSICS.solverIterations; iter++) {
    const list = world.bodies;
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      if (a.removed) continue;
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        if (b.removed) continue;
        if (a.isStatic && b.isStatic) continue;
        if (a.sleeping && b.sleeping) continue;
        // Cheap broadphase: skip pairs whose bounding circles cannot touch.
        const ra = a.shape === 'circle' ? a.r : Math.hypot(a.w, a.h) / 2;
        const rb = b.shape === 'circle' ? b.r : Math.hypot(b.w, b.h) / 2;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        if (dx * dx + dy * dy > (ra + rb) * (ra + rb)) continue;
        collidePair(a, b, iter === 0 ? world.onImpact : null, dt);
      }
    }
  }
  // Sweep away the dead: bodies that fell out of the world or were flagged.
  world.bodies = world.bodies.filter((b) => !b.removed && b.y < 1400);
  updateSleep(world);
}
