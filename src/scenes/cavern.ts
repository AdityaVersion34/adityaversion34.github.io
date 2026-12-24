import type { SceneDefinition } from './scene';
import { ACROSS, DOWN, gradient, outlines, smoothstep } from './scene';

const COLD_STEPS = 6;
const WARM_STEPS = 20;
const COLORS = [
  ...gradient(['#232c32', '#5d6f79'], COLD_STEPS),
  ...gradient(['#3d2f1f', '#8f6732', '#dd9d3f', '#ffd27f', '#fff4dc'], WARM_STEPS),
];
const FLAME = COLORS.length - 1;
const LANTERN = '*'.charCodeAt(0);

/** An excavation by lamplight. The visitor's pointer carries the lamp. */
const cavern: SceneDefinition = {
  theme: 'dark',
  label:
    'A cavern drawn in text characters. Explorers with lanterns stand among the gears of a colossal ancient machine, half buried in the rock.',
  size: [400, 333],
  fov: 0.57,
  far: 18,
  focus: [0.55, 0.5],
  rest: [0.01, 0.0],
  start: [-0.3, 0.6],
  figures: [
    { at: [0.4, 0.885], rows: [' o *', '/|\\|', '/ \\'] },
    { at: [0.6, 0.9], rows: ['* o', '|/|\\', ' / \\'] },
    { at: [0.17, 0.335], rows: [' o', '/|\\', '/ \\'] },
  ],
  colors: COLORS,

  prepare(grid) {
    const { columns, rows, width, height, rayX, rayY, depth, normalX, normalY, normalZ } = grid;
    const count = width * height;
    const outline = outlines(grid);
    // Metal and worked stone are light, rock is dark. Raising it sets them further apart.
    const surface = grid.tone.map((tone, i) => -1.2 * (tone * outline[i]!) ** 1.7);
    const ambient = normalZ.map(
      (nz, i) => 0.3 * (0.45 - 0.4 * nz + 0.55 * normalY[i]! + 0.3 * normalX[i]!),
    );
    const nearby = blur(depth, width, height, Math.ceil(width / 9));

    /** Light that reaches point i from a lamp at (x, y, z), if nothing is in the way. */
    function light(i: number, x: number, y: number, z: number, reach: number): number {
      const dx = x - rayX[i]! * depth[i]!;
      const dy = y - rayY[i]! * depth[i]!;
      const dz = z - depth[i]!;
      const squared = dx * dx + dy * dy + dz * dz;
      const facing = (normalX[i]! * dx + normalY[i]! * dy + normalZ[i]! * dz) / Math.sqrt(squared);
      return facing <= 0 ? 0 : (facing * reach * reach) / (reach * reach * 0.6 + squared);
    }

    // This runs over 100,000 times per frame, so it avoids function calls and repeated work.
    const strides = Float32Array.from({ length: 14 }, (_, s) => ((s + 1) / 15) ** 1.4);
    const zeroX = grid.pointX(0);
    const zeroY = grid.pointY(0);
    const perRayX = grid.pointX(1) - zeroX;
    const perRayY = grid.pointY(1) - zeroY;

    /** Walks from point i to the lamp. Returns 0 when something blocks the path, else up to 1. */
    function clearance(i: number, x: number, y: number, z: number): number {
      const fromZ = depth[i]!;
      const fromX = rayX[i]! * fromZ;
      const fromY = rayY[i]! * fromZ;
      const alongX = x - fromX;
      const alongY = y - fromY;
      const alongZ = z - fromZ;
      let deepest = 0;
      for (let s = 0; s < strides.length; s++) {
        const t = strides[s]!;
        const pathZ = fromZ + alongZ * t;
        const px = (zeroX + ((fromX + alongX * t) / pathZ) * perRayX) | 0;
        const py = (zeroY + ((fromY + alongY * t) / pathZ) * perRayY) | 0;
        if (px < 0 || py < 0 || px >= width || py >= height) break;
        const gap = pathZ - depth[py * width + px]!;
        if (gap > deepest && gap < 2.8) {
          deepest = gap;
          if (gap > 0.28) return 0;
        }
      }
      return 1 - smoothstep(0.06, 0.28, deepest);
    }

    // The explorers' lanterns stay put, so their light is worked out once.
    const lanterns = new Float32Array(count);
    grid.figure.forEach((code, cell) => {
      if (code !== LANTERN) return;
      const j = (Math.floor(cell / columns) * DOWN + 1) * width + (cell % columns) * ACROSS;
      const z = depth[j]! - 0.5;
      const x = rayX[j]! * z;
      const y = rayY[j]! * z;
      for (let i = 0; i < count; i++) {
        if (depth[i] === Infinity) continue;
        const arriving = light(i, x, y, z, 0.95);
        if (arriving > 0.01) lanterns[i]! += arriving * (0.1 + 0.9 * clearance(i, x, y, z));
      }
    });

    return (rayToX, rayToY, seconds, { amount, color }) => {
      const px = Math.min(Math.max(Math.round(grid.pointX(rayToX)), 0), width - 1);
      const py = Math.min(Math.max(Math.round(grid.pointY(rayToY)), 0), height - 1);
      const z = Math.max(1.8, nearby[py * width + px]! - 3.5);
      const x = rayToX * z;
      const y = rayToY * z;
      const kindled = Math.min(1, 0.2 + seconds * 0.8);
      const lamp = 3.6 * kindled * (1 + 0.05 * Math.sin(seconds * 11) * Math.sin(seconds * 7.3));
      const glimmer = 1.7 * (1 + 0.1 * Math.sin(seconds * 8.1) * Math.sin(seconds * 5.7));

      for (let row = 0, cell = 0; row < rows; row++) {
        for (let column = 0; column < columns; column++, cell++) {
          const corner = row * DOWN * width + column * ACROSS;
          if (grid.figure[cell]) {
            color[cell] = grid.figure[cell] === LANTERN ? FLAME : FLAME - 4;
            continue;
          }
          // Light for each point in the character, but one shadow for all of them.
          let arriving = 0;
          for (let j = 0; j < DOWN; j++) {
            for (let k = 0; k < ACROSS; k++) {
              const i = corner + j * width + k;
              amount[i] = depth[i] === Infinity ? 0 : light(i, x, y, z, 4.4);
              arriving += amount[i]!;
            }
          }
          const middle = corner + width;
          const reaches =
            arriving < 0.02 || depth[middle] === Infinity
              ? 0
              : 0.16 + 0.84 * clearance(middle, x, y, z);
          let total = 0;
          let warmth = 0;
          for (let j = 0; j < DOWN; j++) {
            for (let k = 0; k < ACROSS; k++) {
              const i = corner + j * width + k;
              if (depth[i] === Infinity) continue;
              const warm = amount[i]! * reaches * lamp + lanterns[i]! * glimmer;
              const cold = ambient[i]!;
              const bright = 1 - Math.exp(surface[i]! * (warm + cold));
              amount[i] = bright < 0.012 ? 0 : 0.05 + 0.95 * bright;
              total += bright;
              warmth += warm - cold;
            }
          }
          const bright = total / (ACROSS * DOWN);
          color[cell] =
            warmth < 0
              ? Math.min(COLD_STEPS - 1, Math.floor(bright * 6 * COLD_STEPS))
              : COLD_STEPS + Math.min(WARM_STEPS - 1, Math.floor(bright ** 0.8 * WARM_STEPS));
        }
      }
    };
  },
};

export default cavern;

/** Averages depths over a square around each point, so the lamp glides instead of jumping. */
function blur(values: Float32Array, width: number, height: number, radius: number): Float32Array {
  const pass = (from: Float32Array, step: number, size: number, place: (i: number) => number) =>
    from.map((_, i) => {
      const at = place(i);
      let sum = 0;
      for (let k = -radius; k <= radius; k += 2) {
        sum += Math.min(from[i + (Math.min(Math.max(at + k, 0), size - 1) - at) * step]!, 18);
      }
      return sum / (Math.floor(radius) + 1);
    });
  const across = pass(values, 1, width, (i) => i % width);
  return pass(across, width, height, (i) => Math.floor(i / width));
}
