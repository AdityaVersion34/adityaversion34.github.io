/** Geometry of the AV monogram and its shadow, in a 160x100 unit space. */

export type Pt = readonly [number, number];

export const GLYPHS: readonly (readonly Pt[])[] = [
  [[0, 100], [38, 0], [56, 0], [94, 100], [76, 100], [47, 23.7], [18, 100]], // A legs
  [[30, 62], [64, 62], [69, 76], [25, 76]], // A crossbar
  [[66, 0], [84, 0], [113, 76.3], [142, 0], [160, 0], [122, 100], [104, 100]], // V
];

/** Lamp position when there is no pointer. */
export const REST: Pt = [-10, -60];

const CENTER: Pt = [80, 50];
const MAX_R = 150;
const K = 0.35;

export function toPath(points: readonly Pt[]): string {
  return `M${points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}Z`;
}

/** Keeps the lamp within MAX_R of the monogram, so the shadow never stretches away. */
export function clampLight(p: Pt): Pt {
  const dx = p[0] - CENTER[0];
  const dy = p[1] - CENTER[1];
  const r = Math.hypot(dx, dy);
  if (r <= MAX_R) return p;
  return [CENTER[0] + (dx * MAX_R) / r, CENTER[1] + (dy * MAX_R) / r];
}

// Overlapping subpaths cancel out under `fill-rule: nonzero` unless they all wind the same way.
function sameWinding(points: readonly Pt[]): readonly Pt[] {
  let area = 0;
  points.forEach(([x, y], i) => {
    const [nx, ny] = points[(i + 1) % points.length]!;
    area += x * ny - nx * y;
  });
  return area < 0 ? points.toReversed() : points;
}

/** The area each raised letter sweeps between itself and its projection away from the lamp. */
export function shadowPath(light: Pt): string {
  const project = ([x, y]: Pt): Pt => [x + (x - light[0]) * K, y + (y - light[1]) * K];
  return GLYPHS.flatMap((glyph) => [
    glyph.map(project),
    ...glyph.map((a, i): Pt[] => {
      const b = glyph[(i + 1) % glyph.length]!;
      return [a, b, project(b), project(a)];
    }),
  ])
    .map((shape) => toPath(sameWinding(shape)))
    .join('');
}
