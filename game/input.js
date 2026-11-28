// input.js — mouse and keyboard for the yard.
// One job: translate pointer and key events into game actions (place a
// crate, grab the wrecking ball, fire the cannon) and keep the ghost
// preview honest about where the next piece will land.

import { WORLD } from './config.js';

function canvasPoint(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * WORLD.width,
    y: ((event.clientY - rect.top) / rect.height) * WORLD.height,
  };
}

function bodyAtPoint(world, x, y) {
  // Topmost first: the last body drawn is the one the player means.
  for (let i = world.bodies.length - 1; i >= 0; i--) {
    const body = world.bodies[i];
    if (body.isStatic || body.removed) continue;
    if (body.shape === 'circle') {
      if (Math.hypot(body.x - x, body.y - y) <= body.r + 6) return body;
    } else {
      const dx = x - body.x;
      const dy = y - body.y;
      const c = Math.cos(-body.angle);
      const s = Math.sin(-body.angle);
      const lx = dx * c - dy * s;
      const ly = dx * s + dy * c;
      if (Math.abs(lx) <= body.w / 2 + 4 && Math.abs(ly) <= body.h / 2 + 4) return body;
    }
  }
  return null;
}

function ghostIsValid(game, x, y) {
  if (x < 40 || x > WORLD.width - 40) return false;
  if (y < 120 || y > WORLD.groundY - 30) return false;
  return true;
}

export function attachInput(canvas, game) {
  const keys = new Set();
  game.keys = keys;

  function updateGhost(point) {
    if (game.tool === 'crate' || game.tool === 'beam' || game.tool === 'block' || game.tool === 'barrel') {
      game.ghost = { x: point.x, y: point.y, kind: game.tool, valid: ghostIsValid(game, point.x, point.y) };
    } else {
      game.ghost = null;
    }
  }

  canvas.addEventListener('pointerdown', (event) => {
    game.sfx.ensure();
    const point = canvasPoint(canvas, event);
    if (game.tool === 'grab') {
      const body = bodyAtPoint(game.world, point.x, point.y);
      if (body) {
        game.world.grab = { body, x: point.x, y: point.y };
        canvas.setPointerCapture(event.pointerId);
      }
      return;
    }
    if (game.tool === 'erase') {
      const body = bodyAtPoint(game.world, point.x, point.y);
      if (body && body.kind !== 'wreckingball') game.eraseBody(body);
      return;
    }
    if (game.ghost && game.ghost.valid) {
      game.spawnAt(game.tool, point.x, point.y);
      updateGhost(point);
    }
  });

  canvas.addEventListener('pointermove', (event) => {
    const point = canvasPoint(canvas, event);
    game.mouse = point;
    if (game.world.grab) {
      game.world.grab.x = point.x;
      game.world.grab.y = point.y;
    }
    updateGhost(point);
  });

  canvas.addEventListener('pointerup', () => {
    game.world.grab = null;
  });

  canvas.addEventListener('pointerleave', () => {
    game.ghost = null;
  });

  window.addEventListener('keydown', (event) => {
    if (event.target && (event.target.tagName === 'INPUT' || event.target.tagName === 'BUTTON')) return;
    const key = event.key.toLowerCase();
    if ([' ', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown'].includes(key)) event.preventDefault();
    if (event.repeat) {
      keys.add(key);
      return;
    }
    keys.add(key);
    game.sfx.ensure();
    if (key === '1') game.setTool('crate');
    else if (key === '2') game.setTool('beam');
    else if (key === '3') game.setTool('block');
    else if (key === '4') game.setTool('barrel');
    else if (key === '5') game.setTool('grab');
    else if (key === '6') game.setTool('erase');
    else if (key === ' ') game.tryFireCannon();
    else if (key === 'r') game.resetYard();
    else if (key === 'c') game.startChallenge();
    else if (key === 'm') game.toggleSound();
    else if (key === 'p') game.togglePause();
    else if (key === 'q') game.cycleTool();
  });

  window.addEventListener('keyup', (event) => {
    keys.delete(event.key.toLowerCase());
  });

  // Held keys steer the crane and the cannon every frame; the loop polls them.
  game.pollHeldKeys = function pollHeldKeys(dt) {
    const { aimCannon, moveCrane } = game.actions;
    if (keys.has('arrowleft') || keys.has('a')) moveCrane(game.crane, game.world, -1, dt);
    if (keys.has('arrowright') || keys.has('d')) moveCrane(game.crane, game.world, 1, dt);
    if (keys.has('arrowup') || keys.has('w')) aimCannon(game.cannon, 0.9 * dt, 0);
    if (keys.has('arrowdown') || keys.has('s')) aimCannon(game.cannon, -0.9 * dt, 0);
  };

  return keys;
}
