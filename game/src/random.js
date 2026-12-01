// Seeded random numbers (mulberry32) plus the small helpers the game
// reaches for everywhere: picking, clamping, angles, distances.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeRng(seed) {
  if (seed === undefined || seed === null || Number.isNaN(seed)) {
    return Math.random;
  }
  return mulberry32(seed >>> 0);
}

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const rand = (rng, lo, hi) => lo + rng() * (hi - lo);
export const pick = (rng, arr) => arr[Math.floor(rng() * arr.length)];
export const TAU = Math.PI * 2;

export function angleTo(ax, ay, bx, by) {
  return Math.atan2(by - ay, bx - ax);
}

export function dist2(ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  return dx * dx + dy * dy;
}

// A point on the arena edge, just outside the view, for spawning.
export function edgePoint(rng, w, h, margin = 30) {
  const side = Math.floor(rng() * 4);
  if (side === 0) return { x: rand(rng, 0, w), y: -margin };
  if (side === 1) return { x: w + margin, y: rand(rng, 0, h) };
  if (side === 2) return { x: rand(rng, 0, w), y: h + margin };
  return { x: -margin, y: rand(rng, 0, h) };
}
