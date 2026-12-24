import { ACROSS, DOWN } from '../scenes/scene';

const FONT = 'ui-monospace, "Cascadia Code", Consolas, monospace';
const FIRST = 32;
const LAST = 126;
const POINTS = ACROSS * DOWN;
// Even areas use characters that spread their ink, edges use ones with a shape.
const EVEN = codes(' .:;+*xoX%#&@');
const SHAPED = codes(' .,\'`"-_:;~=+*^|/\\!()<>[]{}?iljrLJTYVv7xXo%#&@');
const TONES = 64;
const LEVELS = 5; // tones per point of an edge; a cell has LEVELS ** POINTS possible patterns
const EDGE = 0.2; // difference in ink within a cell that makes it an edge

function codes(characters: string): number[] {
  return [...characters].map((character) => character.charCodeAt(0));
}

export interface Glyphs {
  /** Every printable character in every colour, ready to copy onto a canvas. */
  image: OffscreenCanvas;
  /** The character code whose shape comes closest to the ink wanted at the points of a cell. */
  match: (amount: Float32Array, cellStart: number, pointsPerRow: number) => number;
}

export function createGlyphs(colors: readonly string[], width: number, height: number): Glyphs {
  const count = LAST - FIRST + 1;
  const image = new OffscreenCanvas(width * count, height * colors.length);
  const context = image.getContext('2d')!;
  context.font = `100px ${FONT}`;
  const advance = context.measureText('0').width / 100;
  context.font = `${width / advance}px ${FONT}`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  colors.forEach((color, row) => {
    context.fillStyle = color;
    for (let glyph = 0; glyph < count; glyph++) {
      const character = String.fromCharCode(FIRST + glyph);
      context.fillText(character, (glyph + 0.5) * width, (row + 0.5) * height);
    }
  });

  // Measure how much ink each character puts at each point of its cell.
  const { data } = context.getImageData(0, 0, image.width, height);
  const ink = new Float32Array(count * POINTS);
  for (let glyph = 0; glyph < count; glyph++) {
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) {
        const point = Math.floor((y / height) * DOWN) * ACROSS + Math.floor((x / width) * ACROSS);
        ink[glyph * POINTS + point]! += data[(y * image.width + glyph * width + x) * 4 + 3]!;
      }
  }
  const inkAt = (code: number, point: number) => ink[(code - FIRST) * POINTS + point]!;
  const totalInk = (code: number) => {
    let sum = 0;
    for (let point = 0; point < POINTS; point++) sum += inkAt(code, point);
    return sum;
  };

  // Work out the best character for every tone and pattern now, to only look them up later.
  const fullest = Math.max(...EVEN.map(totalInk));
  const tones = Uint8Array.from({ length: TONES }, (_, tone) =>
    closest(EVEN, (code) => Math.abs(totalInk(code) / fullest - tone / (TONES - 1))),
  );
  const densest = fullest / POINTS;
  const patterns = Uint8Array.from({ length: LEVELS ** POINTS }, (_, pattern) =>
    closest(SHAPED, (code) => {
      let error = 0;
      for (let point = 0, rest = pattern; point < POINTS; point++) {
        error += (Math.min(inkAt(code, point) / densest, 1.2) - (rest % LEVELS) / (LEVELS - 1)) ** 2;
        rest = Math.floor(rest / LEVELS);
      }
      return error;
    }),
  );

  return {
    image,
    match(amount, cellStart, pointsPerRow) {
      let least = 1;
      let most = 0;
      let sum = 0;
      for (let point = 0; point < POINTS; point++) {
        const i = cellStart + Math.floor(point / ACROSS) * pointsPerRow + (point % ACROSS);
        const value = Math.min(Math.max(amount[i]!, 0), 1);
        least = Math.min(least, value);
        most = Math.max(most, value);
        sum += value;
      }
      if (most - least < EDGE) return tones[Math.round((sum / POINTS) * (TONES - 1))]!;

      // Stretch the contrast within the cell, so that its darkest part stays empty.
      let pattern = 0;
      for (let point = POINTS - 1; point >= 0; point--) {
        const i = cellStart + Math.floor(point / ACROSS) * pointsPerRow + (point % ACROSS);
        const share = (Math.min(Math.max(amount[i]!, 0), 1) - least) / (most - least);
        pattern = pattern * LEVELS + Math.round((least * 0.5 + share * (most - least * 0.5)) * (LEVELS - 1));
      }
      return patterns[pattern]!;
    },
  };
}

function closest(candidates: number[], error: (code: number) => number): number {
  let best = candidates[0]!;
  let least = Infinity;
  for (const code of candidates) {
    const own = error(code);
    if (own < least) {
      least = own;
      best = code;
    }
  }
  return best;
}
