// Tiny math helpers. No dependencies, no drama.

export const TAU = Math.PI * 2;

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (t) => t * t * (3 - 2 * t);

// Frame-rate independent easing toward a target (like THREE.MathUtils.damp).
export const damp = (a, b, lambda, dt) => lerp(a, b, 1 - Math.exp(-lambda * dt));

export const rand = (a = 1, b, rng = Math.random) => (b === undefined ? rng() * a : a + rng() * (b - a));
export const randInt = (a, b) => Math.floor(rand(a, b + 1));
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

// Shortest signed angle from a to b, in (-PI, PI].
export function angleDiff(a, b) {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}

export const lerpAngle = (a, b, t) => a + angleDiff(a, b) * t;

// Turn a heading (radians, 0 = +Z, matching THREE.Object3D.rotation.y) into a unit vector.
export function headingToVec(h, out) {
  out.set(Math.sin(h), 0, Math.cos(h));
  return out;
}

export const vecHeading = (x, z) => Math.atan2(x, z);

// Friendly race positions: 1st, 2nd, 3rd, 4th…
export function positionName(n) {
  const suffix = n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th';
  return n + suffix;
}

export const ordinalMedal = (n) => ['🥇', '🥈', '🥉', '🌟'][Math.min(n - 1, 3)];

// A tiny seeded random (mulberry32) so decorations look the same every visit.
export function makeRng(seed = 1234567) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
