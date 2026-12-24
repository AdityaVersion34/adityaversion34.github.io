// Andy Sloane's spinning donut: https://www.a1k0n.net/2011/07/20/donut-math.html

const COLUMNS = 80;
const ROWS = 24;
const SHADES = '.,-~:;=!*#$@';
const TUBE = 1; // R1 in the article
const RING = 2; // R2
const DISTANCE = 5; // K2
const ZOOM = 30; // K1, in columns. Characters are twice as tall as wide, so rows use half.

/** Returns the frame at `t` seconds, as lines of text. */
export default function donut(t: number): string {
  const chars = new Array<string>(COLUMNS * ROWS).fill(' ');
  const depth = new Float32Array(COLUMNS * ROWS); // 1/z, so 0 is infinitely far away
  const cosA = Math.cos(1 + 1.4 * t);
  const sinA = Math.sin(1 + 1.4 * t);
  const cosB = Math.cos(1 + 0.6 * t);
  const sinB = Math.sin(1 + 0.6 * t);

  for (let theta = 0; theta < 2 * Math.PI; theta += 0.07) {
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);
    const ring = RING + TUBE * cosT;
    const tube = TUBE * sinT;

    for (let phi = 0; phi < 2 * Math.PI; phi += 0.02) {
      const cosP = Math.cos(phi);
      const sinP = Math.sin(phi);

      const x = ring * (cosB * cosP + sinA * sinB * sinP) - tube * cosA * sinB;
      const y = ring * (sinB * cosP - sinA * cosB * sinP) + tube * cosA * cosB;
      const invZ = 1 / (DISTANCE + cosA * ring * sinP + tube * sinA);

      const column = Math.floor(COLUMNS / 2 + ZOOM * invZ * x);
      const row = Math.floor(ROWS / 2 - (ZOOM / 2) * invZ * y);
      const cell = column + COLUMNS * row;
      if (row < 0 || row >= ROWS || invZ <= depth[cell]!) continue;

      const light =
        cosP * cosT * sinB -
        cosA * cosT * sinP -
        sinA * sinT +
        cosB * (cosA * sinT - cosT * sinA * sinP);
      depth[cell] = invZ;
      chars[cell] = SHADES[Math.max(0, Math.floor(light * 8))]!;
    }
  }

  return Array.from({ length: ROWS }, (_, row) =>
    chars.slice(row * COLUMNS, (row + 1) * COLUMNS).join(''),
  ).join('\n');
}
