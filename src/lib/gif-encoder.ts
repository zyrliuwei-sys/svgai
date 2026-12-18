/** Small looping-GIF encoder: one shared palette, whole frames, LZW. */
export interface GifFrame {
  data: Uint8ClampedArray;
  /** Hundredths of a second. */
  delay: number;
}

const bin = (r: number, g: number, b: number) =>
  ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);

type Color = { r: number; g: number; b: number; n: number };

/** Median cut over a 15-bit histogram of every frame. */
export class GifPalette {
  private bins = new Map<number, Color>();
  add(data: Uint8ClampedArray, step = 1) {
    for (let i = 0; i < data.length; i += 4 * step) {
      if (data[i + 3] < 128) continue;
      const key = bin(data[i], data[i + 1], data[i + 2]);
      const color = this.bins.get(key) ?? { r: 0, g: 0, b: 0, n: 0 };
      color.r += data[i];
      color.g += data[i + 1];
      color.b += data[i + 2];
      color.n++;
      this.bins.set(key, color);
    }
  }
  colors(limit: number): [number, number, number][] {
    const all = [...this.bins.values()].map(({ r, g, b, n }) => ({
      r: r / n,
      g: g / n,
      b: b / n,
      n,
    }));
    if (!all.length) return [[0, 0, 0]];
    const describe = (colors: Color[]) => {
      let channel: 'r' | 'g' | 'b' = 'r';
      let range = -1;
      for (const c of ['r', 'g', 'b'] as const) {
        let min = 255;
        let max = 0;
        for (const color of colors) {
          min = Math.min(min, color[c]);
          max = Math.max(max, color[c]);
        }
        if (max - min > range) {
          range = max - min;
          channel = c;
        }
      }
      const count = colors.reduce((sum, color) => sum + color.n, 0);
      return {
        colors,
        channel,
        count,
        score: colors.length > 1 ? range * Math.sqrt(count) : 0,
      };
    };
    const boxes = [describe(all)];
    while (boxes.length < limit) {
      const index = boxes.reduce(
        (best, box, i) => (box.score > boxes[best].score ? i : best),
        0
      );
      const box = boxes[index];
      if (!box.score) break;
      const sorted = [...box.colors].sort(
        (a, b) => a[box.channel] - b[box.channel]
      );
      let cut = 1;
      for (let seen = sorted[0].n; cut < sorted.length - 1; cut++) {
        if (seen >= box.count / 2) break;
        seen += sorted[cut].n;
      }
      boxes.splice(
        index,
        1,
        describe(sorted.slice(0, cut)),
        describe(sorted.slice(cut))
      );
    }
    return boxes.map(({ colors, count }) => {
      const mean = (c: 'r' | 'g' | 'b') =>
        Math.round(colors.reduce((sum, x) => sum + x[c] * x.n, 0) / count);
      return [mean('r'), mean('g'), mean('b')];
    });
  }
}

class Bytes {
  private data = new Uint8Array(1 << 16);
  private length = 0;
  push(...values: number[]) {
    if (this.length + values.length > this.data.length) {
      const grown = new Uint8Array(this.data.length * 2);
      grown.set(this.data);
      this.data = grown;
    }
    for (const value of values) this.data[this.length++] = value;
  }
  short(value: number) {
    this.push(value & 255, (value >> 8) & 255);
  }
  result() {
    return this.data.slice(0, this.length);
  }
}

function lzw(indexes: Uint8Array, out: Bytes) {
  const CLEAR = 256;
  let size = 9;
  let next = 258;
  let table = new Map<number, number>();
  let bits = 0;
  let count = 0;
  let block: number[] = [];
  const flush = () => {
    if (block.length) out.push(block.length, ...block);
    block = [];
  };
  const emit = (code: number) => {
    bits |= code << count;
    count += size;
    while (count >= 8) {
      block.push(bits & 255);
      bits >>>= 8;
      count -= 8;
      if (block.length === 255) flush();
    }
  };
  out.push(8);
  emit(CLEAR);
  let prefix = indexes[0];
  for (let i = 1; i < indexes.length; i++) {
    const key = (prefix << 8) | indexes[i];
    const known = table.get(key);
    if (known !== undefined) {
      prefix = known;
      continue;
    }
    emit(prefix);
    if (next === 4096) {
      emit(CLEAR);
      table = new Map();
      next = 258;
      size = 9;
    } else {
      // The decoder is one entry behind, so widen after the code that fills it.
      if (next === 1 << size) size++;
      table.set(key, next++);
    }
    prefix = indexes[i];
  }
  emit(prefix);
  emit(257);
  if (count) block.push(bits & 255);
  flush();
  out.push(0);
}

export class GifEncoder {
  private out = new Bytes();
  private lookup = new Int16Array(32 ** 3).fill(-1);
  private indexes: Uint8Array;
  constructor(
    private width: number,
    private height: number,
    private palette: [number, number, number][],
    private transparent: boolean
  ) {
    if (palette.length > (transparent ? 255 : 256))
      throw new Error('Too many GIF colors');
    this.indexes = new Uint8Array(width * height);
    const { out } = this;
    out.push(...[...'GIF89a'].map((c) => c.charCodeAt(0)));
    out.short(width);
    out.short(height);
    out.push(0xf7, 0, 0);
    // With transparency, the last palette slot is reserved for it.
    for (let i = 0; i < 256; i++) out.push(...(palette[i] ?? [0, 0, 0]));
    out.push(0x21, 0xff, 11);
    out.push(...[...'NETSCAPE2.0'].map((c) => c.charCodeAt(0)), 3, 1, 0, 0, 0);
  }
  private nearest(r: number, g: number, b: number) {
    const key = bin(r, g, b);
    if (this.lookup[key] >= 0) return this.lookup[key];
    let best = 0;
    let distance = Infinity;
    this.palette.forEach(([pr, pg, pb], i) => {
      const d = 2 * (r - pr) ** 2 + 4 * (g - pg) ** 2 + 3 * (b - pb) ** 2;
      if (d < distance) {
        distance = d;
        best = i;
      }
    });
    return (this.lookup[key] = best);
  }
  frame({ data, delay }: GifFrame) {
    const { out, indexes } = this;
    for (let i = 0; i < indexes.length; i++)
      indexes[i] =
        this.transparent && data[i * 4 + 3] < 128
          ? 255
          : this.nearest(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]);
    out.push(0x21, 0xf9, 4, this.transparent ? 0x09 : 0x04);
    out.short(delay);
    out.push(this.transparent ? 255 : 0, 0, 0x2c, 0, 0, 0, 0);
    out.short(this.width);
    out.short(this.height);
    out.push(0);
    lzw(indexes, out);
  }
  finish() {
    this.out.push(0x3b);
    return this.out.result();
  }
}

/** Split a loop into whole-centisecond delays that add up to its length. */
export function gifDelays(seconds: number, fps = 25): number[] {
  const count = Math.max(2, Math.round(seconds * fps));
  const edge = (i: number) => Math.round((i * seconds * 100) / count);
  return Array.from({ length: count }, (_, i) => edge(i + 1) - edge(i));
}
