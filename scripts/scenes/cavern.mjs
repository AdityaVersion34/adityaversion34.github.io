// A dig in a cavern: explorers with lanterns around an ancient machine that the rock has swallowed.
import {
  PI, abs, boulders, box, cos, ellipsoid, fbm, floor, hash, hypot, max, min, noise, rod, sin,
  smoothstep,
} from './sdf.mjs';

const ROCK = 0.35;
const METAL = 1;
const BLOCK = 0.8;
const WOOD = 0.95;

/**
 * Distance to the cavern's inner surface: positive inside the hollow. It is open towards the
 * viewer, with a deeper chamber around the machine.
 */
const hollow = (x, y, z) =>
  max(
    -ellipsoid(x, y - 0.6, max(0, z - 1), 6.4, 5.2, 5.5),
    -ellipsoid(x + 0.4, y - 0.2, max(0, z - 6), 5.4, 6, 5.5),
  );

const floorHeight = (x, z) =>
  -3.3 + 0.4 * noise(x * 0.5, z * 0.5, 0, 3) +
  0.05 * max(0, z) +
  // Rubble banked against the machine, higher towards the right.
  smoothstep(0.2, 3, z) * (0.3 + 1.7 * smoothstep(0.9, 4.6, x) + 0.4 * smoothstep(-1, -2.6, x));

/** Intersection with the edge rounded over k. */
const cutTo = (a, b, k) => {
  const h = max(k - abs(a - b), 0) / k;
  return max(a, b) + (h * h * k) / 4;
};

/**
 * A gear facing along w. All of them have teeth of the same size, so they can mesh.
 * `spokes` is 0 for a solid wheel. `bite` is the angle where a piece has broken out, if any.
 */
const TOOTH = 0.47; // length of rim per tooth
const gear = (u, v, w, { radius, thick, spokes = 0, rim = 0.5, hub = 0.7, phase = 0, bite, seed }) => {
  const r = hypot(u, v);
  if (r > radius + 1.2 || abs(w) > thick + 1.2) return max(r - radius - 0.4, abs(w) - thick - 0.2);
  const angle = Math.atan2(v, u);
  const teeth = Math.round((2 * PI * radius) / TOOTH);
  const part = (((angle / (2 * PI)) * teeth + phase) % 1 + 1) % 1;
  // Teeth are flat-topped wedges, each one worn differently.
  const tooth = floor((angle / (2 * PI)) * teeth + phase);
  const height = 0.34 * (hash(tooth, 0, 0, seed) < 0.1 ? 0.25 : 0.85 + 0.15 * hash(tooth, 1, 0, seed));
  const profile = height * smoothstep(0.08, 0.34, part) * smoothstep(0.92, 0.66, part);

  // The rim and the hub stand out from the web between them.
  const raised = max(smoothstep(radius - rim - 0.02, radius - rim + 0.05, r), smoothstep(hub + 0.05, hub - 0.02, r));
  const face = abs(w) - thick * (0.62 + 0.38 * raised);
  let d = cutTo(r - radius - profile, face, 0.07);

  if (spokes > 0) {
    const fold = (((angle / (2 * PI)) * spokes) % 1 + 1) % 1 - 0.5;
    const aside = abs(r * sin((0.5 - abs(fold)) * ((2 * PI) / spokes)));
    const width = 0.26 + 0.05 * r;
    const missing = floor((angle / (2 * PI)) * spokes + 0.5) === 1 && r > hub + 0.6 && r < radius - rim - 0.35;
    const opening = max(r - radius + rim, hub - r, missing ? -1 : width - aside);
    d = cutTo(d, -opening, 0.1);
  } else {
    // Round holes to save weight
    const holes = 6;
    const fold = ((((angle / (2 * PI)) * holes) % 1 + 1) % 1 - 0.5) * ((2 * PI) / holes);
    const middle = (hub + radius - rim) / 2 + 0.05;
    const size = min((radius - rim - hub) * 0.4, middle * sin(PI / holes) * 0.72);
    d = cutTo(d, size - hypot(r * cos(fold) - middle, r * sin(fold)), 0.08);
  }

  // Bolts around the hub, and grooves turned into the rim
  const bolt = ((((angle / (2 * PI)) * 8) % 1 + 1) % 1 - 0.5) * ((2 * PI) / 8);
  d = min(d, hypot(r * cos(bolt) - hub * 0.72, r * sin(bolt), (abs(w) - thick) * 1.2) - 0.085);
  d += 0.04 * smoothstep(0.06, 0.02, abs(r - radius + rim * 0.5));

  if (bite !== undefined) {
    const bu = u - cos(bite) * (radius + 0.25);
    const bv = v - sin(bite) * (radius + 0.25);
    const ragged = 0.55 * (fbm(u * 1.9, v * 1.9, w, 3, seed + 7) - 0.45);
    d = cutTo(d, 0.38 * radius ** 0.7 + ragged - hypot(bu, bv * 0.9), 0.05);
  }
  return d;
};

const shaft = (u, v, w, from, to, radius) => cutTo(hypot(u, v) - radius, max(from - w, w - to), 0.06);

const MACHINE = { x: 1.5, y: -0.55, z: 5, turn: 0.42, lean: 0.12, scale: 1.36 };

const machine = (x, y, z) => {
  // Its wheels share a frame that has sunk askew into the ground.
  const dx = (x - MACHINE.x) / MACHINE.scale;
  const dy = (y - MACHINE.y) / MACHINE.scale;
  const dz = (z - MACHINE.z) / MACHINE.scale;
  const u = dx * cos(MACHINE.turn) - dz * sin(MACHINE.turn);
  const w1 = dx * sin(MACHINE.turn) + dz * cos(MACHINE.turn);
  const v = dy * cos(MACHINE.lean) + w1 * sin(MACHINE.lean);
  const w = w1 * cos(MACHINE.lean) - dy * sin(MACHINE.lean);

  // The great wheel, on a shaft that carries a small one in front
  let d = gear(u, v, w, { radius: 3.45, thick: 0.34, spokes: 5, rim: 0.72, hub: 0.85, bite: 2.2, seed: 300 });
  d = min(d, shaft(u, v, w, -2.1, 3.2, 0.3));
  d = min(d, gear(u, v, w + 1.35, { radius: 1.05, thick: 0.22, rim: 0.28, hub: 0.42, phase: 0.3, seed: 310 }));
  d = min(d, box(u, v, w + 2.1, 0.17, 0.17, 0.16, 0.03));

  // A smaller wheel meshing with the great one, up on the left
  const lu = u + 5.2 * cos(0.62);
  const lv = v - 5.2 * sin(0.62);
  d = min(d, gear(lu, lv, w, { radius: 1.42, thick: 0.3, rim: 0.34, hub: 0.46, phase: 0.45, bite: 4.4, seed: 320 }));
  d = min(d, shaft(lu, lv, w, -0.8, 2.6, 0.2));

  // Another one behind, in the dark
  d = min(d, gear(u - 1.4, v - 1.5, w - 2.6, { radius: 2.9, thick: 0.28, spokes: 6, rim: 0.5, hub: 0.6, phase: 0.2, seed: 330 }));
  d = min(d, shaft(u - 1.4, v - 1.5, w, 1.8, 5, 0.22));

  // Corroded surfaces
  return (d + 0.045 * (fbm(x * 3.4, y * 3.4, z * 3.4, 3, 350) - 0.45)) * MACHINE.scale * 0.72;
};

/** A chain hanging from the ceiling, its links turned a quarter each time. */
const chainLinks = (x, y, z) => {
  const top = 5.6;
  const pitch = 0.62;
  const sway = 3.3 + 0.05 * (top - y) + 0.16 * sin(y * 0.55);
  const px = x - sway;
  const pz = z - 1.1;
  if (hypot(px, pz) > 1) return hypot(px, pz) - 0.6;
  let d = Infinity;
  const nearest = floor((top - y) / pitch);
  for (let k = max(0, nearest - 1); k <= min(7, nearest + 1); k++) {
    const middle = top - (k + 0.5) * pitch;
    const [side, flat] = k % 2 ? [px, pz] : [pz * 0.96 + px * 0.28, px * 0.96 - pz * 0.28];
    // A link: a ring stretched along its length
    const ly = max(abs(y - middle) - 0.17, 0);
    d = min(d, hypot(hypot(side, ly) - 0.235, flat) - 0.082);
  }
  return d;
};

// A stair of cut stone on the left, each block shifted a little.
const ledge = (x, y, z) => {
  let d = Infinity;
  const h = 0.72;
  for (let row = 0; row < 7; row++) {
    const cy = -3.2 + (row + 0.5) * h;
    if (abs(y - cy) > h) continue;
    const edge = -3.0 - 0.27 * row + (row === 6 ? 0.25 : 0);
    for (let n = 0; n < 4; n++) {
      const w = 0.62 + 0.25 * hash(row, n, 0, 5);
      const cx = edge - 0.75 - n * 1.45 + 0.3 * (hash(row, n, 0, 6) - 0.5);
      const cz = 1.6 + 0.45 * (hash(row, n, 0, 7) - 0.5);
      d = min(d, box(x - cx, y - cy, z - cz, w, h / 2 - 0.03, 1.5, 0.07));
    }
  }
  return d;
};

const crane = (x, y, z) => {
  let d = rod(x, y, z, [-4.4, 1.8, 0.9], [-4.4, 3.1, 0.9], 0.1);
  d = min(d, rod(x, y, z, [-4.5, 2.85, 0.9], [-2.6, 3.1, 0.6], 0.085));
  d = min(d, rod(x, y, z, [-4.4, 2.1, 0.9], [-3.4, 2.95, 0.75], 0.065));
  d = min(d, hypot(hypot(x + 2.6, y - 3.05) - 0.27, z - 0.55) - 0.07); // pulley
  const r = hypot(x + 2.32, z - 0.55);
  const side = max(r - 0.28 - 0.1 * (y - 0.3), abs(y - 0.3) - 0.28);
  return min(d, max(side, -max(r - 0.22, 0.15 - y))); // bucket
};

export default {
  size: [400, 333],
  camera: { position: [0.2, 0.2, -7.2], pitch: 0.03, fov: 0.57 },
  far: 18,

  /** Returns the distance to the nearest surface, and sets `hit.albedo` to how light it is. */
  map(x, y, z, hit) {
    const cave = hollow(x, y, z);
    let rock = cave;
    if (cave < 1.9) {
      rock = min(rock, boulders(x, y, z, 2.1, 11, (a, b, c) => abs(hollow(a, b, c)) < 0.85));
      rock = min(rock, boulders(x + 3, y, z, 1.3, 12, (a, b, c) => abs(hollow(a - 3, b, c) - 0.2) < 0.4));
    }
    const ground = y - floorHeight(x, z);
    rock = min(rock, ground * 0.8);
    if (ground < 1.6) {
      rock = min(rock, boulders(x, y, z, 0.8, 13, (a, b, c) => {
        // Loose rocks lie thick against the machine and leave a clearing in front of it.
        const spare = c > 1.6 || a > 2.6 ? 0.9 : a < -1.9 || c < -2 ? 0.55 : 0.12;
        return abs(b - floorHeight(a, c)) < 0.4 && hash(floor(a * 7), floor(c * 7), 0, 2) < spare;
      }));
    }
    rock += 0.035 * (fbm(x * 3.1, y * 3.1, z * 3.1, 3, 4) - 0.45);

    const metal = min(machine(x, y, z), chainLinks(x, y, z));

    const block = ledge(x, y, z) + 0.03 * (noise(x * 4, y * 4, z * 4, 8) - 0.5);
    const wood = crane(x, y, z);

    const d = min(rock, metal, block, wood);
    hit.albedo = wood <= d ? WOOD : block <= d ? BLOCK : metal <= d ? METAL : ROCK;
    return d;
  },
};
