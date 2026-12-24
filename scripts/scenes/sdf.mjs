// Distance functions for sculpting scenes. Units are arbitrary; x is right, y up, z into the screen.

export const { abs, min, max, sqrt, sin, cos, floor, hypot, PI } = Math;

export const clamp = (v, lo = 0, hi = 1) => min(max(v, lo), hi);
export const mix = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, v) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

export const ellipsoid = (x, y, z, rx, ry, rz) => {
  const k0 = hypot(x / rx, y / ry, z / rz);
  const k1 = hypot(x / (rx * rx), y / (ry * ry), z / (rz * rz));
  return k1 === 0 ? -min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
};

export const box = (x, y, z, hx, hy, hz, r = 0) => {
  const qx = abs(x) - hx + r;
  const qy = abs(y) - hy + r;
  const qz = abs(z) - hz + r;
  return hypot(max(qx, 0), max(qy, 0), max(qz, 0)) + min(max(qx, qy, qz), 0) - r;
};

/** A rod from a to b whose radius goes from ra to rb. */
export const rod = (x, y, z, a, b, ra, rb = ra) => {
  const bx = b[0] - a[0];
  const by = b[1] - a[1];
  const bz = b[2] - a[2];
  const px = x - a[0];
  const py = y - a[1];
  const pz = z - a[2];
  const t = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz));
  return hypot(px - bx * t, py - by * t, pz - bz * t) - mix(ra, rb, t);
};

export const hash = (i, j = 0, k = 0, seed = 0) => {
  let h = (i * 374761393 + j * 668265263 + k * 2147483647 + seed * 1274126177) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 16), 2246822519);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
};

export const noise = (x, y, z = 0, seed = 0) => {
  const i = floor(x);
  const j = floor(y);
  const k = floor(z);
  const fx = x - i;
  const fy = y - j;
  const fz = z - k;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const w = fz * fz * (3 - 2 * fz);
  const at = (a, b, c) => hash(i + a, j + b, k + c, seed);
  return mix(
    mix(mix(at(0, 0, 0), at(1, 0, 0), u), mix(at(0, 1, 0), at(1, 1, 0), u), v),
    mix(mix(at(0, 0, 1), at(1, 0, 1), u), mix(at(0, 1, 1), at(1, 1, 1), u), v),
    w,
  );
};

export const fbm = (x, y, z = 0, octaves = 4, seed = 0) => {
  let sum = 0;
  let amplitude = 0.5;
  for (let o = 0; o < octaves; o++) {
    sum += amplitude * noise(x, y, z, seed + o);
    x *= 2.03;
    y *= 2.03;
    z *= 2.03;
    amplitude /= 2;
  }
  return sum;
};

/**
 * Boulders on a jittered grid, each a sphere with a few flat faces cut into it.
 * `keep(x, y, z)` decides whether a boulder may sit at a point.
 */
export const boulders = (x, y, z, size, seed, keep) => {
  const ci = floor(x / size);
  const cj = floor(y / size);
  const ck = floor(z / size);
  let d = Infinity;
  for (let i = ci - 1; i <= ci + 1; i++)
    for (let j = cj - 1; j <= cj + 1; j++)
      for (let k = ck - 1; k <= ck + 1; k++) {
        const bx = (i + 0.5 + 0.7 * (hash(i, j, k, seed) - 0.5)) * size;
        const by = (j + 0.5 + 0.7 * (hash(i, j, k, seed + 1) - 0.5)) * size;
        const bz = (k + 0.5 + 0.7 * (hash(i, j, k, seed + 2) - 0.5)) * size;
        const r = size * (0.42 + 0.26 * hash(i, j, k, seed + 3));
        const px = x - bx;
        const py = y - by;
        const pz = z - bz;
        let b = hypot(px, py * 1.15, pz) - r;
        if (b >= d || !keep(bx, by, bz)) continue;
        for (let f = 0; f < 5; f++) {
          const a = 2 * PI * hash(i, j, k, seed + 10 + f);
          const c = 2 * hash(i, j, k, seed + 20 + f) - 1;
          const s = sqrt(1 - c * c);
          b = max(b, px * s * cos(a) + py * c + pz * s * sin(a) - r * 0.78);
        }
        d = min(d, b);
      }
  return d;
};
