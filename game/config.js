// config.js — tuning constants and palette for DEMOLITION YARD.
// One job: hold every number the rest of the game agrees on, so a tweak
// lives in exactly one place.

export const WORLD = {
  width: 1280,
  height: 800,
  gravity: 1500, // px per second squared; heavy enough that drops read as weighty
  groundY: 720, // top surface of the yard floor
  wallLeft: 8,
  wallRight: 1272,
};

export const PHYSICS = {
  step: 1 / 60, // fixed timestep: the sim advances in identical slices
  solverIterations: 10, // impulse passes per step; a tall stack needs many
  // passes for the ground's "stop" to reach the top before the next step
  // adds fresh gravity — with too few, each level keeps a little of its
  // fall and the whole tower sinks, then tips, on its own
  slop: 0.5, // allowed overlap in px before positional correction bites
  correctionPercent: 0.2, // how much of the overlap each pass pushes apart (kept small: the velocity bias does the heavy lifting now)
  sleepSpeed: 40, // px/s under which a calm body starts dozing off (resting contacts hum at the bias speed, so the bar sits above it)
  sleepFrames: 12, // calm frames before a body sleeps (~a fifth of a second: fast enough to lock a fresh tower before the stack's own hum can build into a lean)
  maxBodies: 160, // yard capacity; spawning past it refuses politely
};

export const CRANE = {
  pivotY: 84, // jib height; the ball hangs from here
  railLeft: 120,
  railRight: 1160,
  trolleySpeed: 260, // px/s while a crane key is held
  ropeLength: 300,
  ballRadius: 34,
  ballMass: 26, // the ball outweighs any single block, so it wins every shove
};

export const CANNON = {
  x: 1140,
  y: 700, // muzzle base sits on the yard floor
  minAngle: 0.15, // radians above the horizontal, aiming LEFT at the yard
  maxAngle: 1.25, // (the angle is measured from the leftward horizontal)
  startAngle: 0.62,
  minPower: 500,
  maxPower: 1500,
  startPower: 1050, // the shot must actually reach the tower, 580 px away
  ballRadius: 13,
  ballMass: 5,
  cooldownMs: 550,
  challengeShots: 5, // cannonballs allowed in one challenge round
};

export const EXPLOSION = {
  barrelRadius: 210, // px reach of a barrel blast
  barrelImpulse: 950, // peak shove at point blank
  cannonSplash: 90, // small pop when a cannonball lands hard
};

export const SCORE = {
  topplePoints: 60, // a block knocked off its perch
  rubblePoints: 25, // a block that ends up lying in the dirt
  barrelPoints: 150, // a barrel blown sky-high
  cannonHitPoints: 10, // a solid cannonball smack
  challengeTarget: 900, // points that clear the challenge tower
};

export const PALETTE = {
  skyTop: '#8ec9ee',
  skyBottom: '#dceefb',
  sun: '#ffd66b',
  cloud: '#ffffff',
  skylineFar: '#a8c4d8',
  skylineNear: '#7fa3bd',
  ground: '#6b5a44',
  groundTop: '#8a755a',
  hazardYellow: '#f2c230',
  hazardDark: '#2b2b2b',
  wood: '#b07a3f',
  woodDark: '#8a5c2b',
  woodLight: '#d09a5c',
  steel: '#7d8a99',
  steelDark: '#5a6673',
  steelLight: '#a7b4c2',
  crate: '#c98f3d',
  crateDark: '#9c6c26',
  barrel: '#c0392b',
  barrelDark: '#8e2a20',
  barrelBand: '#f4d03f',
  ball: '#2f3542',
  ballShine: '#57606f',
  rope: '#3d2f1d',
  craneYellow: '#f5a623',
  craneDark: '#c77f0a',
  textDark: '#22303c',
  panel: 'rgba(20, 32, 44, 0.88)',
  panelEdge: '#f2c230',
  accent: '#f2c230',
};

export const TOOL_NAMES = ['crate', 'beam', 'block', 'barrel', 'grab', 'erase'];
