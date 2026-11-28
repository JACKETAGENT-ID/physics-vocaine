// main.js — the entry point: builds the yard, runs the loop, owns the
// game state. One job: wire the engine, the tools, the UI and the input
// together, and keep the simulation marching in fixed 1/60s steps.

import { WORLD, PHYSICS, SCORE, CANNON } from './config.js';
import { createWorld, addBody, removeBody, stepWorld, makeBox, makeCircle, wakeBody } from './physics.js';
import { buildTower, buildPyramid, buildWall, buildBridge, buildChallengeTower, countDynamicBodies } from './structures.js';
import { createCrane, moveCrane, swingBall, createCannon, aimCannon, fireCannon, detonateBarrel, barrelHitByImpact, cannonballHit, scoreTopples, applyBlast } from './wrecking.js';
import { createParticles, updateParticles, burstDust, addFloatText } from './particles.js';
import { createSfx } from './audio.js';
import { drawScene } from './render.js';
import { attachInput } from './input.js';
import { buildUi } from './ui.js';

const STEP = PHYSICS.step;

function createGame() {
  const game = {
    world: null,
    crane: null,
    cannon: null,
    particles: createParticles(),
    sfx: createSfx(),
    mode: 'sandbox',
    tool: 'crate',
    ghost: null,
    mouse: { x: 640, y: 400 },
    score: 0,
    rubble: 0,
    pieceCount: 0,
    shotsLeft: 0,
    challengeWon: false,
    paused: false,
    lastSoundAt: 0,
    actions: { moveCrane, aimCannon },
  };

  // Impacts: barrels blow, cannonballs score, everything else thuds.
  game.world = createWorld((a, b, speed, px, py) => {
    if (speed < 120) return;
    // A hard hit shakes the neighbourhood awake: the shock runs through
    // the stack, so the tower above a smashed level tumbles instead of
    // hanging asleep in mid-air while one brick flies out.
    if (speed > 400) {
      for (const body of game.world.bodies) {
        if (!body.isStatic && !body.removed && Math.hypot(body.x - px, body.y - py) < 160) wakeBody(body);
      }
    }
    const barrel = a.kind === 'barrel' ? a : b.kind === 'barrel' ? b : null;
    if (barrel) {
      barrelHitByImpact(game, barrel, speed);
      return;
    }
    const cannonball = a.kind === 'cannonball' ? a : b.kind === 'cannonball' ? b : null;
    if (cannonball) {
      const other = cannonball === a ? b : a;
      cannonballHit(game, cannonball, other, speed);
    }
    const now = performance.now();
    if (now - game.lastSoundAt > 70) {
      game.lastSoundAt = now;
      const strength = Math.min(1, speed / 700);
      if (a.kind === 'block' || b.kind === 'block') game.sfx.clank(strength);
      else game.sfx.thud(strength);
    }
    if (speed > 450) burstDust(game.particles, px, py, 3);
  });

  game.crane = createCrane(game.world);
  game.cannon = createCannon();

  game.addScore = function addScore(points, kind) {
    game.score += points;
    if (game.mode === 'challenge' && !game.challengeWon && game.score >= SCORE.challengeTarget) {
      game.challengeWon = true;
      game.sfx.win();
      game.ui.showBanner(`🏆 CHALLENGE CLEARED — ${game.score} points! The yard is yours.`, 'win');
    }
    void kind;
  };

  game.setTool = function setTool(tool) {
    game.tool = tool;
    game.ghost = null;
    game.ui.refreshTool();
  };

  game.cycleTool = function cycleTool() {
    const order = ['crate', 'beam', 'block', 'barrel', 'grab', 'erase'];
    game.setTool(order[(order.indexOf(game.tool) + 1) % order.length]);
  };

  game.spawnAt = function spawnAt(kind, x, y) {
    if (countDynamicBodies(game.world) >= PHYSICS.maxBodies) {
      game.ui.showBanner('The yard is full — erase something first.', 'warn');
      return;
    }
    let body = null;
    if (kind === 'crate') body = makeBox(x, y, 64, 64, { kind: 'crate', color: '#c98f3d' });
    else if (kind === 'beam') body = makeBox(x, y, 170, 22, { kind: 'beam', color: '#b07a3f' });
    else if (kind === 'block') body = makeBox(x, y, 46, 92, { kind: 'block', color: '#7d8a99' });
    else if (kind === 'barrel') body = makeCircle(x, y, 24, { kind: 'barrel', color: '#c0392b', explosive: true, restitution: 0.15 });
    if (!body) return;
    addBody(game.world, body);
    burstDust(game.particles, x, y, 3);
    game.sfx.click();
  };

  game.eraseBody = function eraseBody(body) {
    burstDust(game.particles, body.x, body.y, 8);
    removeBody(game.world, body);
    game.sfx.click();
  };

  game.clearYard = function clearYard() {
    for (const body of game.world.bodies) {
      if (!body.isStatic && body.kind !== 'wreckingball') removeBody(game.world, body);
    }
    game.world.bodies = game.world.bodies.filter((b) => !b.removed);
    game.score = 0;
    game.rubble = 0;
    game.challengeWon = false;
  };

  game.buildPreset = function buildPreset(name) {
    game.clearYard();
    game.mode = 'sandbox';
    if (name === 'tower') buildTower(game.world, 560, WORLD.groundY, 6);
    else if (name === 'pyramid') buildPyramid(game.world, 560, WORLD.groundY, 4);
    else if (name === 'wall') buildWall(game.world, 560, WORLD.groundY, 7);
    else if (name === 'bridge') buildBridge(game.world, 560, WORLD.groundY);
    game.ui.showBanner(`Built a ${name}. Now knock it down.`);
  };

  game.resetYard = function resetYard() {
    game.clearYard();
    game.mode = 'sandbox';
    buildTower(game.world, 560, WORLD.groundY, 6);
    game.ui.showBanner('Fresh yard — a tower waits in the drop zone.');
  };

  game.startChallenge = function startChallenge() {
    game.clearYard();
    game.mode = 'challenge';
    game.shotsLeft = 5;
    game.challengeWon = false;
    // A clean attempt: the ball hangs dead still, the cannon re-aims.
    const ball = game.crane.ball;
    ball.x = game.crane.pivotX;
    ball.y = game.crane.pivotY + game.crane.ropeLength;
    ball.vx = 0;
    ball.vy = 0;
    ball.av = 0;
    wakeBody(ball);
    game.cannon.angle = CANNON.startAngle;
    game.cannon.power = CANNON.startPower;
    buildChallengeTower(game.world);
    game.ui.showBanner(`🎯 CHALLENGE: topple the tower with ${game.shotsLeft} cannonballs. Target ${SCORE.challengeTarget} points.`, 'challenge');
  };

  game.tryFireCannon = function tryFireCannon() {
    if (game.paused) return;
    if (game.mode === 'challenge') {
      if (game.shotsLeft <= 0) {
        game.ui.showBanner('Out of cannonballs — press C to retry the challenge.', 'warn');
        return;
      }
      game.shotsLeft--;
    }
    const ball = fireCannon(game.world, game.cannon, performance.now());
    if (ball) game.sfx.fire();
  };

  game.toggleSound = function toggleSound() {
    const on = game.sfx.toggle();
    game.ui.setSoundLabel(on);
    return on;
  };

  game.togglePause = function togglePause() {
    game.paused = !game.paused;
    game.ui.showBanner(game.paused ? 'Paused — press P to resume.' : 'Back to work.');
  };

  return game;
}

// Advance the sim N fixed steps without waiting for the frame loop: the
// screenshot stager uses this to freeze a collapse mid-flight.
function simulateSteps(game, count) {
  for (let i = 0; i < count; i++) {
    stepWorld(game.world, STEP);
    updateParticles(game.particles, STEP);
    if (i % 6 === 0) scoreTopples(game);
  }
  game.pieceCount = countDynamicBodies(game.world);
}

// The ?shot= parameter stages a scene for screenshots: the same game,
// caught at four different moments. Real simulation, never a still image.
function stageShot(game, shot) {
  if (!shot) return;
  game.ui.hideBanner();
  if (shot === 'build') {
    game.setTool('crate');
    game.ghost = { x: 760, y: 480, kind: 'crate', valid: true };
    return;
  }
  if (shot === 'cannon') {
    game.cannon.lastShotAt = -10000;
    fireCannon(game.world, game.cannon, 0);
    swingBall(game.crane, 240);
    simulateSteps(game, 10);
    return;
  }
  if (shot === 'collapse') {
    const ball = game.crane.ball;
    ball.x = game.crane.pivotX - 230;
    ball.y = game.crane.pivotY + 190;
    ball.vx = 560;
    ball.vy = 60;
    wakeBody(ball);
    const crown = game.world.bodies
      .filter((b) => b.kind === 'barrel' && !b.removed)
      .sort((a, b) => a.y - b.y)[0];
    if (crown) detonateBarrel(game, crown);
    // A cannonball into the midsection as well: the collapse is a combined
    // assault, the way a player would actually bring the tower down.
    game.cannon.lastShotAt = -10000;
    fireCannon(game.world, game.cannon, 0);
    simulateSteps(game, 16);
    return;
  }
  if (shot === 'rubble') {
    const barrels = game.world.bodies.filter((b) => b.kind === 'barrel' && !b.removed);
    for (const barrel of barrels) detonateBarrel(game, barrel);
    const ball = game.crane.ball;
    ball.x = game.crane.pivotX - 200;
    ball.y = game.crane.pivotY + 170;
    ball.vx = 480;
    wakeBody(ball);
    game.cannon.lastShotAt = -10000;
    fireCannon(game.world, game.cannon, 0);
    simulateSteps(game, 40);
    fireCannon(game.world, game.cannon, 600);
    simulateSteps(game, 280);
    return;
  }
}

function main() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const game = createGame();
  attachInput(canvas, game);
  buildUi(game);
  game.resetYard();

  const params = new URLSearchParams(window.location.search);
  stageShot(game, params.get('shot'));

  let last = performance.now();
  let accumulator = 0;
  let frame = 0;
  let scoreTimer = 0;

  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (!game.paused) {
      accumulator += dt;
      let steps = 0;
      while (accumulator >= STEP && steps < 4) {
        game.pollHeldKeys(STEP);
        stepWorld(game.world, STEP);
        updateParticles(game.particles, STEP);
        accumulator -= STEP;
        steps++;
        frame++;
        if (frame % 6 === 0) scoreTopples(game);
      }
      if (steps === 4) accumulator = 0;
    }
    scoreTimer += dt;
    if (scoreTimer > 0.15) {
      scoreTimer = 0;
      game.pieceCount = countDynamicBodies(game.world);
      game.ui.refreshScore();
    }
    drawScene(ctx, game);
  }
  requestAnimationFrame(loop);

  // A handle for play-testing and screenshots; the game itself never reads it.
  window.__yard = game;
}

main();
