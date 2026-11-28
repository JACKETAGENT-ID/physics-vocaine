// particles.js — dust, debris, blast flashes and floating score text.
// One job: own the short-lived visual clutter that makes impacts feel
// heavy. It never draws anything itself; the renderer reads its lists.

export function createParticles() {
  return { sparks: [], puffs: [], rings: [], texts: [] };
}

function jitter(range) {
  return (Math.random() * 2 - 1) * range;
}

export function burstDust(ps, x, y, count, color = '#cbb894') {
  for (let i = 0; i < count; i++) {
    ps.puffs.push({
      x: x + jitter(14), y: y + jitter(10),
      vx: jitter(60), vy: -Math.random() * 70 - 10,
      r: 4 + Math.random() * 9, life: 0.5 + Math.random() * 0.5, age: 0, color,
    });
  }
}

export function burstDebris(ps, x, y, count, color = '#8a5c2b') {
  for (let i = 0; i < count; i++) {
    ps.sparks.push({
      x, y,
      vx: jitter(320), vy: -Math.random() * 380 - 60,
      w: 4 + Math.random() * 8, h: 3 + Math.random() * 5,
      angle: Math.random() * Math.PI, av: jitter(9),
      life: 0.6 + Math.random() * 0.7, age: 0, color,
    });
  }
}

export function burstBlast(ps, x, y) {
  ps.rings.push({ x, y, r: 12, maxR: 190, life: 0.45, age: 0 });
  ps.rings.push({ x, y, r: 6, maxR: 120, life: 0.3, age: 0 });
  burstDebris(ps, x, y, 22, '#3a3a3a');
  burstDebris(ps, x, y, 10, '#f2a541');
  burstDust(ps, x, y, 16, '#9c8d78');
  burstDust(ps, x, y, 8, '#5c5348');
}

export function addFloatText(ps, x, y, text, color = '#f2c230') {
  ps.texts.push({ x, y, text, color, life: 1.1, age: 0 });
}

export function updateParticles(ps, dt) {
  for (const p of ps.sparks) {
    p.age += dt;
    p.vy += 900 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.angle += p.av * dt;
    if (p.y > 716) { p.y = 716; p.vy *= -0.3; p.vx *= 0.7; }
  }
  for (const p of ps.puffs) {
    p.age += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.98;
    p.vy *= 0.98;
    p.r += 14 * dt;
  }
  for (const r of ps.rings) {
    r.age += dt;
    r.r = 12 + (r.maxR - 12) * (r.age / r.life);
  }
  for (const t of ps.texts) {
    t.age += dt;
    t.y -= 42 * dt;
  }
  ps.sparks = ps.sparks.filter((p) => p.age < p.life);
  ps.puffs = ps.puffs.filter((p) => p.age < p.life);
  ps.rings = ps.rings.filter((r) => r.age < r.life);
  ps.texts = ps.texts.filter((t) => t.age < t.life);
}
