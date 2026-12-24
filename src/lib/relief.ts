/** A sculpted scene as a map of surfaces, made by scripts/bake-scenes.mjs. The page lights it. */
export interface Relief {
  width: number;
  height: number;
  /** 4 bytes per point: surface direction x and y, distance, and lightness. */
  data: Uint8Array;
}

export async function decodeRelief(
  file: ReadableStream<Uint8Array<ArrayBuffer>>,
  [width, height]: readonly [number, number],
): Promise<Relief> {
  const inflated = file.pipeThrough(new DecompressionStream('deflate-raw'));
  const planes = new Uint8Array(await new Response(inflated).arrayBuffer());
  const count = width * height;
  const data = new Uint8Array(count * 4);
  for (let channel = 0; channel < 4; channel++) {
    for (let i = 0; i < count; i++) {
      // Each value is stored as the difference from the one to its left.
      const left = i % width ? data[(i - 1) * 4 + channel]! : 0;
      data[i * 4 + channel] = planes[channel * count + i]! + left;
    }
  }
  return { width, height, data };
}
