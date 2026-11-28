// structures.js — ready-made builds for the yard.
// One job: turn a named idea ("a tower", "a pyramid") into bodies the
// physics engine can knock over. Every preset is a fresh arrangement of
// the same crates, beams and blocks the player spawns by hand.

import { makeBox, makeCircle, addBody } from './physics.js';
import { PALETTE } from './config.js';
import { makeRng } from './rng.js';

const WOODS = [PALETTE.wood, PALETTE.woodLight, '#a9713a'];
const STEELS = [PALETTE.steel, PALETTE.steelLight, '#6e7d8c'];

function crateAt(world, x, y, size, angle = 0) {
  return addBody(world, makeBox(x, y, size, size, { kind: 'crate', color: PALETTE.crate, angle }));
}

function beamAt(world, x, y, w, angle = 0) {
  return addBody(world, makeBox(x, y, w, 22, { kind: 'beam', color: WOODS[Math.floor(Math.random() * WOODS.length)], angle }));
}

function blockAt(world, x, y, w, h, color, angle = 0) {
  return addBody(world, makeBox(x, y, w, h, { kind: 'block', color, angle }));
}

function barrelAt(world, x, y) {
  return addBody(world, makeCircle(x, y, 24, { kind: 'barrel', color: PALETTE.barrel, explosive: true, restitution: 0.15 }));
}

// A barrel in a cradle: two short blocks flanking it on the beam, so the
// round barrel cannot roll away on its own down the beam's slightest tilt.
// A free circle on a tilted plank rolls downhill by itself — the cradle
// keeps the tower's prize where the player put it until something hits it.
function cradleBarrelAt(world, cx, barrelY, beamTopY) {
  const placed = [];
  placed.push(blockAt(world, cx - 33, beamTopY - 15, 26, 30, PALETTE.steelDark));
  placed.push(blockAt(world, cx + 33, beamTopY - 15, 26, 30, PALETTE.steelDark));
  placed.push(barrelAt(world, cx, barrelY));
  return placed;
}

// A tall stack of alternating crates and beams: the classic yard target.
export function buildTower(world, cx, groundY, rows = 6) {
  const placed = [];
  let y = groundY;
  for (let row = 0; row < rows; row++) {
    const size = row % 2 === 0 ? 64 : 56;
    y -= size / 2;
    placed.push(crateAt(world, cx, y, size));
    y -= size / 2;
    // A beam caps every row, the top one included: the crown barrel's
    // cradle needs the beam's full width to stand on.
    y -= 11;
    placed.push(beamAt(world, cx, y, 170));
    y -= 11;
  }
  // A barrel cradled on the crown beam: the prize shot.
  placed.push(...cradleBarrelAt(world, cx, y - 24, y));
  return placed;
}

// A stepped pyramid: wide base, narrow crown, hard to flatten in one hit.
export function buildPyramid(world, cx, groundY, levels = 4) {
  const placed = [];
  const size = 58;
  for (let level = 0; level < levels; level++) {
    const count = levels - level;
    const y = groundY - size / 2 - level * size;
    for (let i = 0; i < count; i++) {
      const x = cx + (i - (count - 1) / 2) * (size + 2);
      placed.push(crateAt(world, x, y, size));
    }
  }
  // A beam caps the pyramid, then the barrel's cradle sits on the beam:
  // the top crate alone is too narrow for the cradle blocks to stand on.
  const crownTop = groundY - size * levels;
  placed.push(beamAt(world, cx, crownTop - 11, 170));
  placed.push(...cradleBarrelAt(world, cx, crownTop - 22 - 24, crownTop - 22));
  return placed;
}

// A long wall with a barrel tucked behind it: the ball must go through.
export function buildWall(world, cx, groundY, count = 7) {
  const placed = [];
  const w = 46;
  const h = 92;
  for (let i = 0; i < count; i++) {
    const x = cx + (i - (count - 1) / 2) * (w + 3);
    placed.push(blockAt(world, x, groundY - h / 2, w, h, STEELS[i % STEELS.length]));
  }
  placed.push(beamAt(world, cx, groundY - h - 11, count * (w + 3) + 20));
  placed.push(barrelAt(world, cx + 130, groundY - 24));
  return placed;
}

// A bridge over two piers: collapse the piers and the deck comes down.
export function buildBridge(world, cx, groundY) {
  const placed = [];
  placed.push(blockAt(world, cx - 130, groundY - 60, 44, 120, PALETTE.steelDark));
  placed.push(blockAt(world, cx + 130, groundY - 60, 44, 120, PALETTE.steelDark));
  placed.push(beamAt(world, cx, groundY - 131, 330));
  placed.push(crateAt(world, cx - 60, groundY - 174, 52));
  placed.push(crateAt(world, cx + 60, groundY - 174, 52));
  placed.push(barrelAt(world, cx, groundY - 144));
  return placed;
}

// The challenge tower: same seed, same tower, every attempt. Fair by build.
export function buildChallengeTower(world, seed = 20261129) {
  const rng = makeRng(seed);
  const cx = 520;
  const groundY = 720;
  const placed = [];
  const rows = 5;
  let y = groundY;
  for (let row = 0; row < rows; row++) {
    const jitter = (rng() - 0.5) * 6;
    const size = 62;
    y -= size / 2;
    placed.push(crateAt(world, cx + jitter, y, size));
    y -= size / 2;
    y -= 11;
    // Beams stay level on purpose: a tilted beam's contact normal pushes
    // sideways every step, and the tower would walk itself apart.
    placed.push(beamAt(world, cx, y, 180, 0));
    y -= 11;
  }
  placed.push(...cradleBarrelAt(world, cx, y - 24, y));
  placed.push(barrelAt(world, cx - 150, groundY - 24));
  placed.push(barrelAt(world, cx + 150, groundY - 24));
  return placed;
}

export function countDynamicBodies(world) {
  return world.bodies.filter((b) => !b.isStatic).length;
}
