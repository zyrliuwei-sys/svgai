import assert from 'node:assert/strict';
import { test } from 'node:test';

import { CHARACTERS } from '../src/config/vector-characters';
import { gifDelays, GifEncoder, GifPalette } from '../src/lib/gif-encoder';
import { traceRaster } from '../src/lib/svg-trace-options';
import { estimateTempo } from '../src/lib/tempo';
import {
  animatedSvg,
  buildLayers,
  fillHole,
  fillsStage,
  MOTIONS,
  prefixIds,
  type Scene,
} from '../src/lib/vector-animation';

const scene = (change: Partial<Scene> = {}): Scene => ({
  arts: [CHARACTERS.fox, CHARACTERS.duck],
  vertical: false,
  background: '#e9edff',
  backdrop: 'rays',
  rhythm: 'alternate',
  motion: 'headbop',
  intensity: 1,
  shadow: true,
  ...change,
});

test('every motion loops without a jump', () => {
  for (const motion of MOTIONS)
    for (const layer of buildLayers(scene({ motion, backdrop: 'rings' }))) {
      if (!layer.at) continue;
      const start = layer.at(0);
      layer
        .at(0.9999)
        .forEach((value, i) =>
          assert.ok(Math.abs(value - start[i]) < 1, `${motion} ${i}`)
        );
      for (let p = 0; p < 1; p += 0.05)
        assert.ok(layer.at(p).every(Number.isFinite));
    }
});

test('alternating characters nod half a beat apart', () => {
  const layers = buildLayers(scene({ backdrop: 'plain', shadow: false }));
  const heads = [layers[2], layers[4]];
  const drop = (i: number, phase: number) => {
    const [, b, , d, , f] = heads[i].at!(phase);
    return b * 200 + d * 60 + f;
  };
  assert.ok(drop(0, 0) > drop(0, 0.25) + 5);
  assert.ok(drop(1, 0.25) > drop(1, 0) + 5);
});

test('a photo with a marked head fills the stage and its body stays still', () => {
  const photo = scene({
    rhythm: 'solo',
    arts: [
      {
        body: '<image/>',
        head: '<image/>',
        neck: { x: 200, y: 200 },
        headHeight: 120,
        photo: { width: 400, height: 300 },
      },
    ],
  });
  assert.equal(fillsStage(photo), true);
  const [, body, head] = buildLayers(photo);
  assert.deepEqual(body.at!(0), body.at!(0.25));
  assert.notDeepEqual(head.at!(0), head.at!(0.25));
  assert.equal(fillsStage({ ...photo, motion: 'bounce' }), false);
});

test('the animated SVG is self-contained and has no scripts', () => {
  const svg = animatedSvg(scene(), 120);
  assert.match(svg, /@keyframes m1\{/);
  assert.match(svg, /animation:m1 1s linear infinite/);
  assert.doesNotMatch(svg, /<script|on\w+=|javascript:|NaN|undefined/);
  assert.equal(
    svg.replace('http://www.w3.org/2000/svg', '').includes('http'),
    false
  );
});

test('ids of imported artwork are prefixed with their references', () => {
  assert.equal(
    prefixIds('<path id="a" fill="url(#a)" clip-path="url( #b )"/>', 'x-'),
    '<path id="x-a" fill="url(#x-a)" clip-path="url(#x-b)"/>'
  );
});

test('holes take the surrounding color, and stay clear in a cut-out', () => {
  const size = 16;
  const hole = new Uint8Array(size * size);
  for (let y = 5; y < 11; y++)
    for (let x = 5; x < 11; x++) hole[y * size + x] = 1;
  const solid = new Uint8ClampedArray(size * size * 4);
  for (let i = 0; i < hole.length; i++)
    solid.set(hole[i] ? [255, 0, 0, 255] : [20, 120, 220, 255], i * 4);
  const middle = (8 * size + 8) * 4;
  const filled = fillHole(solid, size, size, hole);
  [20, 120, 220, 255].forEach((value, c) =>
    assert.ok(Math.abs(filled[middle + c] - value) <= 1)
  );
  const clear = new Uint8ClampedArray(size * size * 4);
  for (let i = 0; i < hole.length; i++)
    if (hole[i]) clear.set([255, 0, 0, 255], i * 4);
  assert.equal(fillHole(clear, size, size, hole)[middle + 3], 0);
});

/** Minimal decoder, to check the encoder against the format itself. */
function decodeGif(bytes: Uint8Array) {
  const frames: { delay: number; pixels: number[] }[] = [];
  const short = (i: number) => bytes[i] | (bytes[i + 1] << 8);
  let at = 13 + 768;
  let delay = 0;
  while (bytes[at] !== 0x3b) {
    if (bytes[at] === 0x21) {
      if (bytes[at + 1] === 0xf9) delay = short(at + 4);
      at += 2;
      while (bytes[at]) at += bytes[at] + 1;
      at++;
      continue;
    }
    assert.equal(bytes[at], 0x2c);
    at += 11;
    const data: number[] = [];
    while (bytes[at]) {
      data.push(...bytes.slice(at + 1, at + 1 + bytes[at]));
      at += bytes[at] + 1;
    }
    at++;
    const pixels: number[] = [];
    let table: number[][] = [];
    let size = 9;
    let previous: number[] | undefined;
    const reset = () => {
      table = Array.from({ length: 258 }, (_, i) => [i]);
      size = 9;
      previous = undefined;
    };
    reset();
    for (let bit = 0; ;) {
      let code = 0;
      for (let i = 0; i < size; i++, bit++)
        code |= ((data[bit >> 3] >> (bit & 7)) & 1) << i;
      if (code === 256) {
        reset();
        continue;
      }
      if (code === 257) break;
      const entry: number[] = table[code] ?? [...previous!, previous![0]];
      for (const value of entry) pixels.push(value);
      if (previous && table.length < 4096) {
        table.push([...previous, entry[0]]);
        if (table.length === 1 << size && size < 12) size++;
      }
      previous = entry;
    }
    frames.push({ delay, pixels });
  }
  return frames;
}

test('GIF frames survive encoding, including a full code table', () => {
  const width = 160;
  const height = 120;
  const palette: [number, number, number][] = Array.from(
    { length: 32 },
    (_, i) => [i * 8, 255 - i * 8, (i * 40) % 256]
  );
  const encoder = new GifEncoder(width, height, palette, true);
  const expected: number[][] = [];
  let seed = 7;
  for (let f = 0; f < 2; f++) {
    const data = new Uint8ClampedArray(width * height * 4);
    const indexes: number[] = [];
    for (let i = 0; i < width * height; i++) {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      const index = (seed >> 8) % 33;
      indexes.push(index === 32 ? 255 : index);
      if (index < 32) data.set([...palette[index], 255], i * 4);
    }
    expected.push(indexes);
    encoder.frame({ data, delay: 4 + f });
  }
  const frames = decodeGif(encoder.finish());
  assert.deepEqual(
    frames.map((frame) => frame.delay),
    [4, 5]
  );
  frames.forEach((frame, i) => assert.deepEqual(frame.pixels, expected[i]));
});

test('GIF palettes stay within the limit and delays add up to the loop', () => {
  const palette = new GifPalette();
  const data = new Uint8ClampedArray(4096 * 4);
  for (let i = 0; i < 4096; i++)
    data.set([(i * 7) % 256, (i * 13) % 256, (i * 29) % 256, 255], i * 4);
  palette.add(data);
  assert.ok(palette.colors(255).length <= 255);
  assert.ok(palette.colors(255).length > 200);
  for (const seconds of [1, 60 / 130, 4 * (60 / 73)]) {
    const delays = gifDelays(seconds);
    assert.equal(
      delays.reduce((sum, d) => sum + d, 0),
      Math.round(seconds * 100)
    );
    assert.ok(delays.every((d) => d >= 2));
  }
});

test('tempo detection finds the beat of a click track', () => {
  const rate = 8000;
  for (const bpm of [92, 120, 140]) {
    const samples = new Float32Array(rate * 20);
    for (let t = 0.3; t < 19.5; t += 60 / bpm)
      for (let i = 0; i < 400; i++)
        samples[Math.round(t * rate) + i] =
          Math.sin(i * 0.4) * Math.exp(-i / 90);
    const result = estimateTempo(samples, rate)!;
    assert.ok(Math.abs(result.bpm - bpm) <= 1, `${bpm} -> ${result.bpm}`);
    const error = (result.firstBeat - 0.3) / (60 / bpm);
    assert.ok(Math.abs(error - Math.round(error)) < 0.08);
  }
  assert.equal(estimateTempo(new Float32Array(rate * 10), rate), null);
});

test('photos can be traced from a browser ImageData', async () => {
  // Like the real class: the size lives on the prototype.
  class BrowserPixels {
    data = new Uint8ClampedArray(96 * 64 * 4);
    get width() {
      return 96;
    }
    get height() {
      return 64;
    }
  }
  const image = new BrowserPixels();
  for (let i = 0; i < 96 * 64; i++)
    image.data.set(
      [(i % 96) * 2.6, Math.floor(i / 96) * 3.9, (i * 37) % 256, 255],
      i * 4
    );
  assert.match(await traceRaster(image, 12), /viewBox="0 0 96 64"/);
});
