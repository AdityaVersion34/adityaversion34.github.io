import { createGlyphs, type Glyphs } from './glyphs';
import type { Relief } from './relief';
import type { Frame, Grid, Painter, SceneDefinition } from '../scenes/scene';
import { ACROSS, DOWN, createGrid } from '../scenes/scene';

const CELL = { width: 5, height: 9 };
const MAX_CELLS = 12500; // larger panels get larger characters, to stay fast
const AFTERGLOW = 4000; // ms the light keeps flickering once the pointer is still

/**
 * Draws a scene on a canvas and lets the pointer move its light. Nothing runs while nothing
 * changes. Returns a function that stops it.
 */
export function playScene(canvas: HTMLCanvasElement, scene: SceneDefinition, relief: Relief) {
  const context = canvas.getContext('2d')!;
  const stopping = new AbortController();
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  let grid: Grid | undefined;
  let paint: Painter;
  let frame: Frame;
  let glyphs: Glyphs;
  let cellWidth = 0;
  let cellHeight = 0;
  // What the canvas shows now, to redraw only what changed.
  let shownCharacter: Uint8Array;
  let shownColor: Uint8Array;

  let [x, y] = reducedMotion.matches ? scene.rest : scene.start;
  let target = scene.rest;
  let pace = 700; // ms to cover most of the way: slow at the start, quick under a pointer
  let request = 0;
  let last = 0;
  let seconds = 0;
  let activeUntil = 0;

  function resize() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (width === 0 || height === 0) return;
    const pixels = devicePixelRatio;
    const zoom = Math.max(1, Math.sqrt((width * height) / (CELL.width * CELL.height * MAX_CELLS)));
    canvas.width = Math.round(width * pixels);
    canvas.height = Math.round(height * pixels);
    cellWidth = Math.round(CELL.width * zoom * pixels);
    cellHeight = Math.round(CELL.height * zoom * pixels);

    const columns = Math.ceil(canvas.width / cellWidth);
    const rows = Math.ceil(canvas.height / cellHeight);
    grid = createGrid(relief, scene, columns, rows, (columns * cellWidth) / (rows * cellHeight));
    paint = scene.prepare(grid);
    frame = {
      amount: new Float32Array(grid.width * grid.height),
      color: new Uint8Array(columns * rows),
    };
    shownCharacter = new Uint8Array(columns * rows).fill(32);
    shownColor = new Uint8Array(columns * rows);
    glyphs = createGlyphs(scene.colors, cellWidth, cellHeight);
    wake();
  }

  function draw(now: number) {
    request = 0;
    if (!grid) return;
    const elapsed = last ? Math.min(now - last, 100) : 16;
    last = now;
    if (reducedMotion.matches) {
      [x, y] = target;
      seconds = 10;
    } else {
      const step = 1 - Math.exp(-elapsed / pace);
      x += (target[0] - x) * step;
      y += (target[1] - y) * step;
      seconds += elapsed / 1000;
    }

    paint(x, y, seconds, frame);
    for (let row = 0, cell = 0; row < grid.rows; row++) {
      for (let column = 0; column < grid.columns; column++, cell++) {
        const character =
          grid.figure[cell] ||
          glyphs.match(frame.amount, row * DOWN * grid.width + column * ACROSS, grid.width);
        const color = frame.color[cell]!;
        if (character === shownCharacter[cell] && color === shownColor[cell]) continue;
        shownCharacter[cell] = character;
        shownColor[cell] = color;
        const left = column * cellWidth;
        const top = row * cellHeight;
        context.clearRect(left, top, cellWidth, cellHeight);
        if (character === 32) continue;
        context.drawImage(
          glyphs.image,
          (character - 32) * cellWidth, color * cellHeight, cellWidth, cellHeight,
          left, top, cellWidth, cellHeight,
        );
      }
    }

    const moving = Math.hypot(target[0] - x, target[1] - y) > 0.002;
    if (!reducedMotion.matches && (moving || now < activeUntil)) request = requestAnimationFrame(draw);
    else last = 0;
  }

  function wake() {
    activeUntil = performance.now() + AFTERGLOW;
    request ||= requestAnimationFrame(draw);
  }

  function follow(event: PointerEvent) {
    if (!grid) return;
    const box = canvas.getBoundingClientRect();
    const { rayX, rayY, width } = grid;
    const across = (event.clientX - box.left) / box.width;
    const down = (event.clientY - box.top) / box.height;
    target = [
      rayX[0]! + (rayX[width - 1]! - rayX[0]!) * across,
      rayY[0]! + (rayY.at(-1)! - rayY[0]!) * down,
    ];
    pace = 90;
    wake();
  }

  function rest(event: PointerEvent) {
    if (event.pointerType === 'touch') return; // a tap leaves the light where it was put
    target = scene.rest;
    pace = 500;
    wake();
  }

  const listening = { signal: stopping.signal, passive: true };
  canvas.addEventListener('pointerdown', follow, listening);
  canvas.addEventListener('pointermove', follow, listening);
  canvas.addEventListener('pointerleave', rest, listening);
  canvas.addEventListener('pointercancel', rest, listening);
  let settling = 0;
  const observer = new ResizeObserver(() => {
    clearTimeout(settling);
    if (grid) settling = window.setTimeout(resize, 150); // stretch until the size settles
    else resize(); // the first time
  });
  observer.observe(canvas);

  return () => {
    stopping.abort();
    observer.disconnect();
    clearTimeout(settling);
    cancelAnimationFrame(request);
  };
}
