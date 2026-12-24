// A canyon at sunrise, seen from the rim, with buttes and mountains towards the horizon.
import { abs, clamp, fbm, floor, hash, hypot, max, min, mix, noise, sin, smoothstep } from './sdf.mjs';

const RIM = 2.5;
const RIVER = -3.4;

const riverX = (z) => 0.5 + 1.9 * sin(z * 0.21 + 0.5) * smoothstep(0, 9, z) - 0.03 * z;

/** Cuts a slope into cliffs and ledges, like layers of rock. */
const terrace = (t, steps) => {
  const s = t * steps;
  return (floor(s) + smoothstep(0.55, 0.95, s - floor(s))) / steps;
};

const butte = (x, z, cx, cz, radius, top, seed) => {
  const d = hypot(x - cx, (z - cz) * 0.8) / radius + 0.35 * (fbm(x * 0.9, z * 0.9, 0, 3, seed) - 0.45);
  return top * (0.62 * (1 - smoothstep(0.42, 0.56, d)) + 0.38 * (1 - smoothstep(0.5, 1.3, d)));
};

// x, z, radius, height, seed
const BUTTES = [
  [-5.2, 13.5, 2.4, 4.4, 21],
  [5.9, 17.5, 2.8, 6, 22],
  [-13, 26, 4, 7.4, 23],
  [-2.6, 33, 2.6, 5.6, 24],
  [15, 33, 4.4, 8.4, 25],
];

const height = (x, z) => {
  const across = abs(x - riverX(z));
  const rough = 1.7 * (fbm(x * 0.36, z * 0.36, 0, 3, 31) - 0.45);
  const t = clamp((across - 0.45 + rough * smoothstep(0.2, 1.4, across)) / (3.1 + 0.05 * z));
  let h = mix(RIVER, RIM, terrace(t, 5));
  if (t >= 1) h += 0.35 * (fbm(x * 0.3, z * 0.3, 0, 3, 36) - 0.4);
  if (z > 9) for (const [cx, cz, r, top, seed] of BUTTES) if (hypot(x - cx, z - cz) < r * 2.4) h += butte(x, z, cx, cz, r, top, seed);
  // Two mountain ranges, the second one higher.
  if (z > 40) {
    const ridge = 1 - 2.4 * abs(fbm(x * 0.11 + 3.1, z * 0.09, 0, 5, 41) - 0.47);
    h += smoothstep(40, 56, z) * 12 * max(0, ridge - 0.35);
    h += smoothstep(66, 84, z) * 17 * fbm(x * 0.06, z * 0.05, 0, 5, 44);
  }
  // The ledge the viewer stands on.
  const ledge = smoothstep(3.4, 2.7, z + 0.5 * noise(x * 1.4, z, 0, 50) - 0.35 * x) * smoothstep(1.4, 0.4, x);
  return mix(h, max(h, 2.72 + 0.12 * noise(x * 3, z * 3, 0, 51)), ledge);
};

export default {
  size: [400, 320],
  camera: { position: [0, 4.35, -0.6], pitch: -0.13, fov: 0.6 },
  far: 95,
  steps: 1500, // cliffs next to flat ground need small ones
  caution: 0.42, // the share of the true distance to open ground that map() dares to report

  map(x, y, z, hit) {
    const h = height(x, z);
    // Thin layers of harder and softer rock show on the cliffs.
    const layer = hash(floor((y + 0.12 * noise(x * 0.8, z * 0.8, 0, 60)) * 4.5), 0, 0, 61);
    hit.albedo = y < RIVER + 0.12 ? 1 : 0.68 + 0.32 * layer;
    return min((y - h) * this.caution, 1.6);
  },
};
