/**
 * Beat-synced vector animation. A scene becomes a list of layers, and each
 * layer is static markup plus one matrix per moment. The preview, the animated
 * SVG and the GIF/video frames all read the same layers, so they always match.
 */
export const MOTIONS = [
  'headbop',
  'bounce',
  'sway',
  'spin',
  'pulse',
  'float',
] as const;
export type Motion = (typeof MOTIONS)[number];
export const BACKDROPS = ['plain', 'rays', 'rings'] as const;
export type Backdrop = (typeof BACKDROPS)[number];
export const RHYTHMS = ['solo', 'together', 'alternate'] as const;
export type Rhythm = (typeof RHYTHMS)[number];

export const MIN_BPM = 40;
export const MAX_BPM = 220;
export const ART_SIZE = 400;
export const STAGE_WIDTH = 540;
const SVG_FRAMES = 48;

export type Matrix = [number, number, number, number, number, number];
export interface Point {
  x: number;
  y: number;
}

/** Artwork in a 400 x 400 box, optionally split into a body and a head. */
export interface Art {
  defs?: string;
  body: string;
  head?: string;
  /** The point the head turns around. */
  neck?: Point;
  headHeight?: number;
  /** An opaque picture can fill the stage; a cut-out character cannot. */
  photo?: { width: number; height: number };
}

export interface Scene {
  arts: Art[];
  vertical: boolean;
  background: string | null;
  backdrop: Backdrop;
  rhythm: Rhythm;
  motion: Motion;
  /** 0 to 1. */
  intensity: number;
  shadow: boolean;
}

export interface Layer {
  markup: string;
  /** The area the markup draws in, before it is moved. */
  box: { x: number; y: number; width: number; height: number };
  /** Absent for layers that never move. */
  at?: (phase: number) => Matrix;
}

export const loopBeats = (motion: Motion) =>
  motion === 'spin' || motion === 'float' ? 4 : 2;
export const loopSeconds = (motion: Motion, bpm: number) =>
  (loopBeats(motion) * 60) / bpm;
export const stageHeight = (vertical: boolean) => (vertical ? 960 : 540);
export const clampBpm = (bpm: number) =>
  Math.min(MAX_BPM, Math.max(MIN_BPM, Math.round(bpm) || 120));

interface Pose {
  dy?: number;
  rotate?: number;
  sx?: number;
  sy?: number;
}

export function multiply(m: Matrix, n: Matrix): Matrix {
  return [
    m[0] * n[0] + m[2] * n[1],
    m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3],
    m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4],
    m[1] * n[4] + m[3] * n[5] + m[5],
  ];
}

/** Scale and rotate around a pivot, then shift. */
function poseMatrix(
  { dy = 0, rotate = 0, sx = 1, sy = 1 }: Pose,
  pivot: Point
): Matrix {
  const angle = (rotate * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const m: Matrix = [cos * sx, sin * sx, -sin * sy, cos * sy, 0, 0];
  m[4] = pivot.x - (m[0] * pivot.x + m[2] * pivot.y);
  m[5] = pivot.y + dy - (m[1] * pivot.x + m[3] * pivot.y);
  return m;
}

const wrap = (value: number) => value - Math.floor(value);
/** 1 exactly on the beat, 0 halfway to the next one. */
const hit = (beat: number) =>
  Math.pow((1 + Math.cos(2 * Math.PI * beat)) / 2, 1.6);

const ART_BOX = { x: -20, y: -20, width: 440, height: 440 };
const BASE: Point = { x: 200, y: 385 };
const CENTER: Point = { x: 200, y: 200 };

/** Height above the floor, 0 to 1, shared by the artwork and its shadow. */
function lift(motion: Motion, beats: number, phase: number) {
  if (motion === 'bounce') {
    const u = wrap(beats);
    return 4 * u * (1 - u);
  }
  if (motion === 'float') return 0.5 + 0.5 * Math.sin(2 * Math.PI * phase);
  return 0;
}

function bodyMatrix(
  motion: Motion,
  phase: number,
  a: number,
  art: Art
): Matrix {
  const beats = phase * loopBeats(motion);
  const d = hit(beats);
  const turn = 2 * Math.PI * phase;
  switch (motion) {
    case 'headbop':
      if (art.head) return poseMatrix({ sy: 1 - 0.04 * a * d }, BASE);
      return poseMatrix(
        {
          sy: 1 - 0.1 * a * d,
          sx: 1 + 0.06 * a * d,
          rotate: 5 * a * Math.cos(Math.PI * beats) * d,
        },
        BASE
      );
    case 'bounce': {
      const u = wrap(beats);
      const squash = Math.exp(-((Math.min(u, 1 - u) / 0.1) ** 2));
      return poseMatrix(
        {
          dy: -90 * a * lift(motion, beats, phase),
          sy: 1 - 0.18 * a * squash,
          sx: 1 + 0.12 * a * squash,
        },
        BASE
      );
    }
    case 'sway':
      return poseMatrix({ rotate: 15 * a * Math.cos(turn) }, BASE);
    case 'spin': {
      const scale = 1 - 0.18 * a * (1 - d);
      return poseMatrix({ rotate: 360 * phase, sx: scale, sy: scale }, CENTER);
    }
    case 'pulse': {
      const scale = 1 + 0.2 * a * (d - 0.5);
      return poseMatrix({ sx: scale, sy: scale }, CENTER);
    }
    case 'float':
      return poseMatrix(
        {
          dy: -60 * a * lift(motion, beats, phase),
          rotate: 4 * a * Math.sin(turn + 1),
        },
        CENTER
      );
  }
}

function headMatrix(motion: Motion, phase: number, a: number, art: Art) {
  const body = bodyMatrix(motion, phase, a, art);
  if (motion !== 'headbop' || !art.neck) return body;
  const beats = phase * loopBeats(motion);
  const d = hit(beats);
  const height = art.headHeight ?? 180;
  return multiply(
    body,
    poseMatrix(
      {
        dy: 0.13 * height * a * d,
        rotate: 8 * a * Math.cos(Math.PI * beats) * d,
        sy: 1 - 0.07 * a * d,
        sx: 1 + 0.04 * a * d,
      },
      art.neck
    )
  );
}

/** Where a 400-unit art box sits on the stage. */
function placements(scene: Scene): { x: number; y: number; scale: number }[] {
  const height = stageHeight(scene.vertical);
  if (scene.rhythm !== 'solo' && scene.arts.length > 1) {
    const scale = 0.62;
    const y = (height - ART_SIZE * scale) / 2 + 20;
    return [14, STAGE_WIDTH - ART_SIZE * scale - 14].map((x) => ({
      x,
      y,
      scale,
    }));
  }
  const art = scene.arts[0];
  // A photo whose head moves is the scene itself, so it covers the stage.
  if (fillsStage(scene)) {
    const { width, height: h } = art.photo!;
    const scale = Math.max(STAGE_WIDTH / width, height / h);
    return [
      {
        x: STAGE_WIDTH / 2 - CENTER.x * scale,
        y: height / 2 - CENTER.y * scale,
        scale,
      },
    ];
  }
  const scale = art?.photo ? 0.98 : 1.1;
  return [
    {
      x: (STAGE_WIDTH - ART_SIZE * scale) / 2,
      y: (height - ART_SIZE * scale) / 2 + 12,
      scale,
    },
  ];
}

export function fillsStage(scene: Scene) {
  const art = scene.arts[0];
  return (
    !!art?.photo &&
    !!art.head &&
    scene.motion === 'headbop' &&
    (scene.rhythm === 'solo' || scene.arts.length < 2)
  );
}

function tint(color: string, amount: number) {
  const n = parseInt(color.slice(1), 16);
  const channels = [n >> 16, (n >> 8) & 255, n & 255];
  const light = channels[0] * 0.3 + channels[1] * 0.59 + channels[2] * 0.11;
  const target = light > 128 ? 0 : 255;
  return (
    '#' +
    channels
      .map((c) =>
        Math.round(c + (target - c) * amount)
          .toString(16)
          .padStart(2, '0')
      )
      .join('')
  );
}

const RAY_COUNT = 12;

function backdropLayer(scene: Scene): Layer | undefined {
  if (scene.backdrop === 'plain') return;
  const width = STAGE_WIDTH;
  const height = stageHeight(scene.vertical);
  const center = { x: width / 2, y: height / 2 };
  const reach = Math.hypot(width, height) / 2 + 30;
  const box = {
    x: center.x - reach,
    y: center.y - reach,
    width: 2 * reach,
    height: 2 * reach,
  };
  const color = tint(scene.background ?? '#ffffff', 0.07);
  if (scene.backdrop === 'rays') {
    let d = '';
    for (let i = 0; i < RAY_COUNT; i++) {
      const from = ((i * 360) / RAY_COUNT) * (Math.PI / 180);
      const to = from + Math.PI / RAY_COUNT;
      const edge = reach / Math.cos(Math.PI / RAY_COUNT / 2);
      const at = (angle: number) =>
        `${num(center.x + edge * Math.cos(angle))} ${num(center.y + edge * Math.sin(angle))}`;
      d += `M${center.x} ${center.y}L${at(from)}L${at(to)}Z`;
    }
    return {
      markup: `<path fill="${color}" d="${d}"/>`,
      box,
      // One ray further per loop looks identical, so the turn never jumps.
      at: (phase) => poseMatrix({ rotate: (360 / RAY_COUNT) * phase }, center),
    };
  }
  const rings = [90, 170, 250, 330]
    .map(
      (r) =>
        `<circle cx="${center.x}" cy="${center.y}" r="${r}" fill="none" stroke="${color}" stroke-width="26"/>`
    )
    .join('');
  return {
    markup: rings,
    box,
    at: (phase) => {
      const scale = 1 + 0.12 * hit(phase * loopBeats(scene.motion));
      return poseMatrix({ sx: scale, sy: scale }, center);
    },
  };
}

export function buildLayers(scene: Scene): Layer[] {
  const height = stageHeight(scene.vertical);
  const layers: Layer[] = [];
  if (scene.background)
    layers.push({
      markup: `<rect width="${STAGE_WIDTH}" height="${height}" fill="${scene.background}"/>`,
      box: { x: 0, y: 0, width: STAGE_WIDTH, height },
    });
  const filled = fillsStage(scene);
  const backdrop = filled ? undefined : backdropLayer(scene);
  if (backdrop) layers.push(backdrop);
  const spots = placements(scene);
  const beats = loopBeats(scene.motion);
  const a = Math.min(1, Math.max(0, scene.intensity));
  spots.forEach((spot, index) => {
    const art = scene.arts[index];
    if (!art) return;
    const offset = index && scene.rhythm === 'alternate' ? 0.5 / beats : 0;
    const local = (phase: number) => wrap(phase + offset);
    const place: Matrix = [spot.scale, 0, 0, spot.scale, spot.x, spot.y];
    // The second copy of the same artwork faces the first one.
    const mirror: Matrix | null =
      index && scene.arts[0] === art ? [-1, 0, 0, 1, ART_SIZE, 0] : null;
    const onStage = (matrix: Matrix) =>
      multiply(place, mirror ? multiply(matrix, mirror) : matrix);
    if (scene.shadow && !art.photo && scene.motion !== 'spin')
      layers.push({
        markup: `<ellipse cx="200" cy="389" rx="104" ry="12" fill="#0a0d1a" fill-opacity=".16"/>`,
        box: ART_BOX,
        at: (phase) => {
          const up = lift(scene.motion, local(phase) * beats, local(phase));
          const scale = 1 - 0.4 * a * up;
          return multiply(
            place,
            poseMatrix({ sx: scale, sy: scale }, { x: 200, y: 389 })
          );
        },
      });
    layers.push({
      markup: art.body,
      box: ART_BOX,
      at: (phase) =>
        onStage(
          filled
            ? [1, 0, 0, 1, 0, 0]
            : bodyMatrix(scene.motion, local(phase), a, art)
        ),
    });
    if (art.head)
      layers.push({
        markup: art.head,
        box: ART_BOX,
        at: (phase) =>
          onStage(
            filled
              ? multiply(
                  inverseBody(scene.motion, local(phase), a, art),
                  headMatrix(scene.motion, local(phase), a, art)
                )
              : headMatrix(scene.motion, local(phase), a, art)
          ),
      });
  });
  return layers;
}

/** Cancels the body's squash, which a stage-filling photo does not have. */
function inverseBody(motion: Motion, phase: number, a: number, art: Art) {
  const [, , , sy, , ty] = bodyMatrix(motion, phase, a, art);
  return [1, 0, 0, 1 / sy, 0, -ty / sy] as Matrix;
}

const num = (value: number) => String(+value.toFixed(3) || 0);
export const matrixText = (matrix: Matrix) =>
  `matrix(${matrix.map((n) => String(+n.toFixed(4) || 0)).join(' ')})`;

export const sceneDefs = (scene: Scene) =>
  [...new Set(scene.arts.map((art) => art.defs ?? ''))].join('');

/** Stage markup whose layers are moved from outside (the live preview). */
export function previewSvg(scene: Scene, layers: Layer[]): string {
  const viewBox = `0 0 ${STAGE_WIDTH} ${stageHeight(scene.vertical)}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="100%" height="100%"><defs>${sceneDefs(scene)}</defs>${layers
    .map(
      (layer) =>
        `<g data-layer transform="${matrixText(layer.at?.(0.5 / loopBeats(scene.motion)) ?? [1, 0, 0, 1, 0, 0])}">${layer.markup}</g>`
    )
    .join('')}</svg>`;
}

/** A self-contained animated SVG: CSS keyframes only, no scripts. */
export function animatedSvg(scene: Scene, bpm: number): string {
  const layers = buildLayers(scene);
  const height = stageHeight(scene.vertical);
  const seconds = num(loopSeconds(scene.motion, bpm));
  let css = '';
  const groups = layers.map((layer, index) => {
    if (!layer.at) return layer.markup;
    const frames = Array.from({ length: SVG_FRAMES + 1 }, (_, i) =>
      cssMatrix(layer.at!(i === SVG_FRAMES ? 0 : i / SVG_FRAMES))
    );
    // Rotations wrap from 360 to 0; both ends are the same matrix.
    if (new Set(frames).size === 1)
      return `<g transform="${matrixText(layer.at(0))}">${layer.markup}</g>`;
    css += `@keyframes m${index}{${frames
      .map((frame, i) => `${num((i * 100) / SVG_FRAMES)}%{transform:${frame}}`)
      .join('')}}.m${index}{animation:m${index} ${seconds}s linear infinite}`;
    return `<g class="m${index}">${layer.markup}</g>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${STAGE_WIDTH} ${height}" width="${STAGE_WIDTH}" height="${height}"><style>${css}</style><defs>${sceneDefs(scene)}</defs>${groups.join('')}</svg>`;
}
const cssMatrix = (matrix: Matrix) =>
  `matrix(${matrix.map((n) => String(+n.toFixed(4) || 0)).join(',')})`;

/** Prefix ids and their local references so two artworks cannot collide. */
export function prefixIds(svg: string, prefix: string): string {
  return svg
    .replace(/(\sid=")([^"]+)"/g, `$1${prefix}$2"`)
    .replace(/url\(\s*#([^)\s]+)\s*\)/g, `url(#${prefix}$1)`);
}

export function outlinePath(points: Point[]): string {
  return `M${points.map((p) => `${num(p.x)} ${num(p.y)}`).join('L')}Z`;
}

export function ovalOutline(
  center: Point,
  width: number,
  height: number
): Point[] {
  return Array.from({ length: 40 }, (_, i) => {
    const angle = (i / 40) * 2 * Math.PI;
    return {
      x: center.x + (width / 2) * Math.cos(angle),
      y: center.y + (height / 2) * Math.sin(angle),
    };
  });
}

/** The neck sits just above the lowest point of the head outline. */
export function headAnchor(points: Point[]) {
  const ys = points.map((p) => p.y);
  const xs = points.map((p) => p.x);
  const top = Math.min(...ys);
  const height = Math.max(...ys) - top;
  return {
    neck: {
      x: (Math.min(...xs) + Math.max(...xs)) / 2,
      y: top + height * 0.94,
    },
    headHeight: height,
  };
}

/**
 * Fill a hole from its surroundings: average known pixels down a pyramid, then
 * read the gaps back from the coarser levels. Transparent surroundings stay
 * transparent because alpha is averaged like any other channel.
 */
export function fillHole(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  hole: Uint8Array
): Uint8ClampedArray<ArrayBuffer> {
  type Level = { w: number; h: number; c: Float32Array; k: Float32Array };
  const first: Level = {
    w: width,
    h: height,
    c: new Float32Array(width * height * 4),
    k: new Float32Array(width * height),
  };
  for (let i = 0; i < width * height; i++) {
    if (hole[i]) continue;
    const alpha = pixels[i * 4 + 3] / 255;
    first.k[i] = 1;
    for (let c = 0; c < 3; c++) first.c[i * 4 + c] = pixels[i * 4 + c] * alpha;
    first.c[i * 4 + 3] = pixels[i * 4 + 3];
  }
  const levels = [first];
  while (levels[levels.length - 1].w > 1 || levels[levels.length - 1].h > 1) {
    const fine = levels[levels.length - 1];
    const w = Math.ceil(fine.w / 2);
    const h = Math.ceil(fine.h / 2);
    const next: Level = {
      w,
      h,
      c: new Float32Array(w * h * 4),
      k: new Float32Array(w * h),
    };
    for (let y = 0; y < fine.h; y++)
      for (let x = 0; x < fine.w; x++) {
        const from = y * fine.w + x;
        if (!fine.k[from]) continue;
        const to = (y >> 1) * w + (x >> 1);
        next.k[to]++;
        for (let c = 0; c < 4; c++) next.c[to * 4 + c] += fine.c[from * 4 + c];
      }
    for (let i = 0; i < w * h; i++)
      if (next.k[i]) {
        for (let c = 0; c < 4; c++) next.c[i * 4 + c] /= next.k[i];
        next.k[i] = 1;
      }
    levels.push(next);
  }
  for (let l = levels.length - 2; l >= 0; l--) {
    const fine = levels[l];
    const coarse = levels[l + 1];
    for (let y = 0; y < fine.h; y++)
      for (let x = 0; x < fine.w; x++) {
        const i = y * fine.w + x;
        if (fine.k[i]) continue;
        // Bilinear read keeps the fill smooth instead of blocky.
        const u = Math.max(0, (x + 0.5) / 2 - 0.5);
        const v = Math.max(0, (y + 0.5) / 2 - 0.5);
        const x0 = Math.min(coarse.w - 1, Math.floor(u));
        const y0 = Math.min(coarse.h - 1, Math.floor(v));
        const x1 = Math.min(coarse.w - 1, x0 + 1);
        const y1 = Math.min(coarse.h - 1, y0 + 1);
        for (let c = 0; c < 4; c++) {
          const at = (px: number, py: number) =>
            coarse.c[(py * coarse.w + px) * 4 + c];
          const top = at(x0, y0) + (at(x1, y0) - at(x0, y0)) * (u - x0);
          const bottom = at(x0, y1) + (at(x1, y1) - at(x0, y1)) * (u - x0);
          fine.c[i * 4 + c] = top + (bottom - top) * (v - y0);
        }
      }
  }
  const result = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const alpha = first.c[i * 4 + 3];
    result[i * 4 + 3] = alpha;
    if (alpha)
      for (let c = 0; c < 3; c++)
        result[i * 4 + c] = (first.c[i * 4 + c] * 255) / alpha;
  }
  return result;
}
