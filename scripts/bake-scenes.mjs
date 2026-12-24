// Turns the sculpted scenes in scripts/scenes/ into the relief maps in src/scenes/.
// Run with: npm run bake            (all scenes)
//       or: npm run bake -- cavern  (one, by name)
//
// Each point of a map takes 4 bytes: the surface direction (x, y), how far away it is, and how
// light the material is, darkened in creases. The page does the lighting. See src/lib/relief.ts.
import { writeFile } from 'node:fs/promises';
import { deflateRawSync } from 'node:zlib';

const names = process.argv.length > 2 ? process.argv.slice(2) : ['cavern', 'canyon'];

for (const name of names) {
  const started = performance.now();
  const { default: scene } = await import(`./scenes/${name}.mjs`);
  const data = bake(scene);
  // Neighbours are alike, so storing differences compresses far better.
  const [width] = scene.size;
  const planes = new Uint8Array(data.length);
  const count = data.length / 4;
  for (let c = 0; c < 4; c++)
    for (let i = 0; i < count; i++) {
      planes[c * count + i] = data[i * 4 + c] - (i % width ? data[(i - 1) * 4 + c] : 0);
    }
  const file = deflateRawSync(planes, { level: 9 });
  await writeFile(new URL(`../src/scenes/${name}.relief`, import.meta.url), file);
  const seconds = ((performance.now() - started) / 1000).toFixed(1);
  console.log(`${name}: ${scene.size.join('x')}, ${(file.length / 1024).toFixed(0)} KB, ${seconds}s`);
}

function bake(scene) {
  const { size: [width, height], camera, far, steps = 260, caution = 1 } = scene;
  const map = (x, y, z, hit) => scene.map(x, y, z, hit);
  const out = new Uint8Array(width * height * 4);
  const hit = { albedo: 1 };
  const [ox, oy, oz] = camera.position;
  const cosP = Math.cos(camera.pitch);
  const sinP = Math.sin(camera.pitch);
  const aspect = width / height;

  for (let row = 0; row < height; row++)
    for (let column = 0; column < width; column++) {
      // The ray through this point, in view space and then turned by the camera's pitch.
      const vx = ((column + 0.5) / width - 0.5) * 2 * camera.fov * aspect;
      const vy = (0.5 - (row + 0.5) / height) * 2 * camera.fov;
      const dy = vy * cosP + sinP;
      const dz = cosP - vy * sinP;
      const length = Math.hypot(vx, dy, dz);

      let t = 0.05; // depth along the view axis
      let before = t;
      let found = false;
      for (let step = 0; step < steps && t < far; step++) {
        const d = map(ox + vx * t, oy + dy * t, oz + dz * t, hit);
        if (d < 0.0015 * t) {
          found = true;
          // A step can land inside a cliff. Close in on its face from both sides.
          for (let inside = t, i = 0; d < 0 && i < 14; i++) {
            t = (before + inside) / 2;
            if (map(ox + vx * t, oy + dy * t, oz + dz * t, hit) < 0) inside = t;
            else before = t;
          }
          break;
        }
        before = t;
        t += (d * 0.8) / length;
      }

      const i = (row * width + column) * 4;
      if (!found) {
        out[i] = 128;
        out[i + 1] = 128;
        out[i + 2] = 255; // open sky, or darkness
        continue;
      }

      const x = ox + vx * t;
      const y = oy + dy * t;
      const z = oz + dz * t;
      const { albedo } = hit;
      const e = 0.004 * t;
      let nx = map(x + e, y, z, hit) - map(x - e, y, z, hit);
      let ny = map(x, y + e, z, hit) - map(x, y - e, z, hit);
      let nz = map(x, y, z + e, hit) - map(x, y, z - e, hit);
      const n = Math.hypot(nx, ny, nz) || 1;
      nx /= n;
      ny /= n;
      nz /= n;

      // Creases and gaps, where little light gets in.
      let occlusion = 0;
      let weight = 0.5;
      for (let k = 1; k <= 5; k++) {
        const reach = 0.09 * k * k ** 0.4;
        const free = map(x + nx * reach, y + ny * reach, z + nz * reach, hit) / caution;
        occlusion += (weight * Math.max(0, reach - free)) / reach;
        weight *= 0.8;
      }
      const open = Math.min(1, Math.max(0, 1.12 - occlusion * 0.85));

      // Coarser steps than a byte allows look the same as characters, and make a smaller file.
      out[i] = 128 + 4 * Math.round(31 * nx);
      out[i + 1] = 128 + 4 * Math.round(31 * (ny * cosP - nz * sinP));
      out[i + 2] = Math.min(254, Math.round(Math.sqrt(t / far) * 254)); // finer steps up close
      out[i + 3] = 8 * Math.round(31 * albedo * open);
    }
  return out;
}
