export function clamp(value: number, min: number, max: number): number {
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Frame-rate independent exponential smoothing toward target */
export function damp(a: number, b: number, lambda: number, dt: number): number {
  return lerp(a, b, 1 - Math.exp(-lambda * dt));
}

export function distSq(ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  return dx * dx + dy * dy;
}

export function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(bx - ax, by - ay);
}

/** Normalize angle difference into [-PI, PI] */
export function wrapAngle(angle: number): number {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function angleDiff(a: number, b: number): number {
  return wrapAngle(b - a);
}

export function isAngleWithinArc(targetAngle: number, centerAngle: number, halfArc: number): boolean {
  return Math.abs(angleDiff(centerAngle, targetAngle)) <= halfArc;
}

export function normalizeVec(x: number, y: number): { x: number; y: number; len: number } {
  const len = Math.hypot(x, y);
  if (len <= 1e-6) return { x: 0, y: 0, len: 0 };
  return { x: x / len, y: y / len, len };
}

/** Closest point distance from point (px,py) to line segment (ax,ay)-(bx,by) */
export function pointToSegmentDist(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  const vx = bx - ax;
  const vy = by - ay;
  const wx = px - ax;
  const wy = py - ay;
  const c1 = wx * vx + wy * vy;
  if (c1 <= 0) return Math.hypot(px - ax, py - ay);
  const c2 = vx * vx + vy * vy;
  if (c2 <= c1) return Math.hypot(px - bx, py - by);
  const t = c1 / c2;
  return Math.hypot(px - (ax + t * vx), py - (ay + t * vy));
}

export function resolveCircleOverlap(
  ax: number,
  ay: number,
  ar: number,
  bx: number,
  by: number,
  br: number
): { hit: boolean; pushX: number; pushY: number; nx: number; ny: number } {
  const dx = ax - bx;
  const dy = ay - by;
  const minDist = ar + br;
  const d2 = dx * dx + dy * dy;
  if (d2 >= minDist * minDist) {
    return { hit: false, pushX: 0, pushY: 0, nx: 0, ny: 0 };
  }
  const d = Math.sqrt(d2) || 0.001;
  const nx = dx / d;
  const ny = dy / d;
  const pen = minDist - d;
  return { hit: true, pushX: nx * pen, pushY: ny * pen, nx, ny };
}

/** Deterministic PRNG (Mulberry32) so procedural courtyard textures never flicker or vary wildly */
export function createSeededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
