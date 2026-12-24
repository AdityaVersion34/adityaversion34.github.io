import type { Relief } from '../lib/relief';

/** A small figure made of characters, standing on the picture. */
export interface Figure {
  /** Position of the bottom left character, as fractions of the picture from its top left. */
  at: readonly [number, number];
  rows: readonly string[];
}

export interface SceneDefinition {
  theme: 'light' | 'dark';
  /** What the scene shows, for screen readers. */
  label: string;
  /** Size of the relief map. */
  size: readonly [number, number];
  /** The camera that baked it: half the view's height at distance 1, and the furthest distance. */
  fov: number;
  far: number;
  /** The part of the picture to keep in view when the panel has another shape. */
  focus: readonly [number, number];
  /** Where the light rests without a pointer, and where it comes from at the start. */
  rest: readonly [number, number];
  start: readonly [number, number];
  figures: readonly Figure[];
  colors: readonly string[];
  /** Prepares a grid once, and returns the function that lights it. */
  prepare: (grid: Grid) => Painter;
}

/** Each character cell is made of 2 by 3 points, so that a character can match the shape inside. */
export const ACROSS = 2;
export const DOWN = 3;

/** The picture, sampled at every point. */
export interface Grid {
  /** Size in characters. */
  columns: number;
  rows: number;
  /** Size in points. */
  width: number;
  height: number;
  /** Direction of the view ray through a point; the surface lies at (x, y, 1) * depth. */
  rayX: Float32Array;
  rayY: Float32Array;
  /** Infinity for open sky. */
  depth: Float32Array;
  normalX: Float32Array;
  normalY: Float32Array;
  normalZ: Float32Array;
  tone: Float32Array;
  /** Converts ray directions back to points. */
  pointX: (rayX: number) => number;
  pointY: (rayY: number) => number;
  /** Character codes of the figures by cell, or 0. */
  figure: Uint8Array;
}

/** What to draw. */
export interface Frame {
  /** How much ink each point gets, from 0 to 1. */
  amount: Float32Array;
  /** Index into the scene's colours for each cell. */
  color: Uint8Array;
}

/** Lights the scene from ray direction (x, y), `seconds` after it started. */
export type Painter = (x: number, y: number, seconds: number, frame: Frame) => void;

/** Even steps through a list of hex colours, both ends included. */
export function gradient(stops: readonly string[], steps: number): string[] {
  return Array.from({ length: steps }, (_, i) => {
    const place = (i / (steps - 1)) * (stops.length - 1);
    const from = Math.min(Math.floor(place), stops.length - 2);
    const share = Math.round((place - from) * 100);
    return `color-mix(in oklab, ${stops[from + 1]} ${share}%, ${stops[from]})`;
  });
}

export function smoothstep(from: number, to: number, value: number): number {
  const t = Math.min(Math.max((value - from) / (to - from), 0), 1);
  return t * t * (3 - 2 * t);
}

/**
 * 1 where a surface continues into its neighbours, lower where something nearer cuts it off.
 * Darkening those points draws an outline around whatever stands in front.
 */
export function outlines({ depth, width, height }: Grid): Float32Array {
  return depth.map((own, i) => {
    if (own === Infinity) return 1;
    const x = i % width;
    const y = Math.floor(i / width);
    let jump = 0;
    for (const [at, size, step] of [[x, width, 1], [y, height, width]] as const) {
      const before = at > 0 ? own - depth[i - step]! : 0;
      const after = at < size - 1 ? own - depth[i + step]! : 0;
      // On a slope one side is nearer and the other as much further. Only a real step counts.
      jump = Math.max(jump, Math.max(before, after) + Math.min(before, after, 0));
    }
    return 1 - smoothstep(0.02, 0.07, jump / own);
  });
}

/** Samples a relief map for a panel, filling it like object-fit: cover. */
export function createGrid(
  relief: Relief,
  scene: SceneDefinition,
  columns: number,
  rows: number,
  panelRatio: number,
): Grid {
  const width = columns * ACROSS;
  const height = rows * DOWN;
  const count = width * height;
  const pictureRatio = relief.width / relief.height;
  // The visible share of the picture, and where it begins.
  const shareX = Math.min(1, panelRatio / pictureRatio);
  const shareY = Math.min(1, pictureRatio / panelRatio);
  const left = Math.min(Math.max(scene.focus[0] - shareX / 2, 0), 1 - shareX);
  const top = Math.min(Math.max(scene.focus[1] - shareY / 2, 0), 1 - shareY);
  const spanX = 2 * scene.fov * pictureRatio;
  const spanY = 2 * scene.fov;

  const grid: Grid = {
    columns,
    rows,
    width,
    height,
    rayX: new Float32Array(count),
    rayY: new Float32Array(count),
    depth: new Float32Array(count),
    normalX: new Float32Array(count),
    normalY: new Float32Array(count),
    normalZ: new Float32Array(count),
    tone: new Float32Array(count),
    pointX: (rayX) => ((rayX / spanX + 0.5 - left) / shareX) * width,
    pointY: (rayY) => ((0.5 - rayY / spanY - top) / shareY) * height,
    figure: new Uint8Array(columns * rows),
  };

  for (let y = 0; y < height; y++) {
    const v = top + ((y + 0.5) / height) * shareY;
    for (let x = 0; x < width; x++) {
      const u = left + ((x + 0.5) / width) * shareX;
      const i = y * width + x;
      const j = (Math.floor(v * relief.height) * relief.width + Math.floor(u * relief.width)) * 4;
      const nx = (relief.data[j]! - 128) / 127;
      const ny = (relief.data[j + 1]! - 128) / 127;
      const distance = relief.data[j + 2]!;
      grid.rayX[i] = (u - 0.5) * spanX;
      grid.rayY[i] = (0.5 - v) * spanY;
      grid.depth[i] = distance === 255 ? Infinity : (distance / 254) ** 2 * scene.far;
      grid.normalX[i] = nx;
      grid.normalY[i] = ny;
      grid.normalZ[i] = -Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
      grid.tone[i] = relief.data[j + 3]! / 255;
    }
  }

  for (const { at, rows: lines } of scene.figures) {
    const column = Math.round(((at[0] - left) / shareX) * columns);
    const bottom = Math.round(((at[1] - top) / shareY) * rows);
    lines.forEach((line, y) => {
      [...line].forEach((character, x) => {
        const c = column + x;
        const r = bottom - lines.length + 1 + y;
        if (character !== ' ' && c >= 0 && c < columns && r >= 0 && r < rows) {
          grid.figure[r * columns + c] = character.charCodeAt(0);
        }
      });
    });
  }
  return grid;
}
