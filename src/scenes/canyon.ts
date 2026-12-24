import type { SceneDefinition } from './scene';
import { ACROSS, DOWN, gradient, outlines, smoothstep } from './scene';

// Three ramps, each from faint to strong: warm light, cool distance, and shade up close.
const STEPS = 10;
const COLORS = [
  ...gradient(['#e3a94f', '#cc7a22', '#a04c22'], STEPS),
  ...gradient(['#b3b8bf', '#8d8796', '#5c5f72'], STEPS),
  ...gradient(['#b08a68', '#6b4530', '#1b1a1c'], STEPS),
];
const WARM = 0;
const COOL = 1;
const SHADE = 2;
const HORIZON = 0.13; // the camera looks down a little

/** Sunrise over a canyon. The visitor's pointer is the sun. */
const canyon: SceneDefinition = {
  theme: 'light',
  label:
    'A canyon at sunrise drawn in text characters. A traveller stands on the rim, facing buttes and mountains.',
  size: [400, 320],
  fov: 0.6,
  far: 95,
  focus: [0.5, 0.34],
  rest: [0.03, 0.29],
  start: [0.03, -0.05],
  figures: [{ at: [0.455, 0.797], rows: [' o', '/|\\', '/ \\'] }],
  colors: COLORS,

  prepare(grid) {
    const { columns, rows, width, rayX, rayY, depth, normalX, normalY, normalZ } = grid;
    const outline = outlines(grid);
    const surface = grid.tone.map((tone, i) => tone * outline[i]!);
    const clouds = Float32Array.from(rayX, (x, i) => {
      const y = rayY[i]!;
      const streaks = waves(x * 2.1 + 3 * y, y * 19) + 0.5 * waves(x * 6.3 + 1.7, y * 37 + 4);
      return smoothstep(0.3, 1.1, streaks) * smoothstep(0.24, 0.34, y) * smoothstep(0.62, 0.42, y);
    });

    return (sunX, sunY, _seconds, { amount, color }) => {
      const day = smoothstep(-0.1, 0.42, sunY - HORIZON);

      for (let row = 0, cell = 0; row < rows; row++) {
        for (let column = 0; column < columns; column++, cell++) {
          const corner = row * DOWN * width + column * ACROSS;
          let total = 0;
          let ramp = SHADE;
          for (let j = 0; j < DOWN; j++) {
            for (let k = 0; k < ACROSS; k++) {
              const i = corner + j * width + k;
              const dx = sunX - rayX[i]!;
              const dy = sunY - rayY[i]!;
              const distance = Math.sqrt(dx * dx + dy * dy);
              const glow = Math.exp(-distance * 2.6);
              let ink: number;

              if (depth[i] === Infinity) {
                const angle = Math.atan2(dy, dx);
                const ray = Math.sin(angle * 20 + 1.2 * Math.sin(angle * 5));
                const dusk = (0.55 - 0.4 * day) * smoothstep(0.02, 1.1, distance);
                ink =
                  distance < 0.075
                    ? 0 // the sun itself is bare paper
                    : dusk + ray * (0.06 + 0.2 * glow) + 0.1 * glow + clouds[i]! * (0.3 - 0.35 * glow);
                ramp = distance < 0.6 + 0.12 * ray ? WARM : COOL;
              } else {
                // The sun stands behind the scene, so it rakes across from the side and above.
                const sx = dx * 1.7;
                const sy = dy * 1.4 + 0.12;
                const facing =
                  (normalX[i]! * sx + normalY[i]! * sy + normalZ[i]! * 0.1) /
                  Math.sqrt(sx * sx + sy * sy + 0.01);
                const lit = Math.max(0, facing) * (0.3 + 0.7 * day);
                // Morning haze fills the distance, and thins out as the sun climbs.
                const haze = 1 - Math.exp(-depth[i]! * (0.036 - 0.018 * day));
                const bright = surface[i]! * (0.1 + 0.15 * day + 1.5 * lit);
                ink = Math.max(0, 1 - bright) * (1 - 0.78 * haze) - 0.3 * glow * haze;
                ramp = haze > 0.55 ? (distance < 0.5 ? WARM : COOL) : lit > 0.22 ? WARM : SHADE;
              }
              amount[i] = ink;
              total += Math.min(Math.max(ink, 0), 1);
            }
          }
          const ink = grid.figure[cell] ? 1 : total / (ACROSS * DOWN);
          color[cell] =
            (grid.figure[cell] ? SHADE : ramp) * STEPS +
            Math.min(STEPS - 1, Math.floor(ink ** 0.8 * STEPS));
        }
      }
    };
  },
};

export default canyon;

/** Smooth bumps between about -1 and 1. */
function waves(x: number, y: number): number {
  return Math.sin(x + 1.3 * Math.sin(y * 0.7)) * Math.sin(y + 1.1 * Math.sin(x * 0.6));
}
