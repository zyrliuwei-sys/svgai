/** Browser-only: turn a user's file into animation artwork, on the device. */
import {
  getSvgStats,
  inspectRaster,
  sanitizeSvg,
  svgToDataUrl,
} from '@/lib/svg-vectorizer';
import {
  ART_SIZE,
  fillHole,
  headAnchor,
  outlinePath,
  prefixIds,
  type Art,
  type Point,
} from '@/lib/vector-animation';

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const MAX_SVG_BYTES = 1024 * 1024;
const PHOTO_EDGE = 1024;
const FILL_EDGE = 256;

export type ImportErrorCode = 'type' | 'size' | 'open';
export class ImportError extends Error {
  constructor(public code: ImportErrorCode) {
    super(code);
  }
}

export interface Imported {
  id: string;
  width: number;
  height: number;
  /** Kept when the SVG is simple enough to stay editable. */
  svg?: string;
  canvas: HTMLCanvasElement;
  opaque: boolean;
  /** An SVG whose effects could only be kept as a picture. */
  flattened: boolean;
  previewUrl: string;
}

export function newCanvas(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new ImportError('open');
  return { canvas, context };
}

export async function loadImage(url: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}

/** Most of the edge is solid, so this is a picture rather than a cut-out. */
function isOpaque(context: CanvasRenderingContext2D, w: number, h: number) {
  const { data } = context.getImageData(0, 0, w, h);
  let solid = 0;
  let total = 0;
  const check = (x: number, y: number) => {
    total++;
    if (data[(y * w + x) * 4 + 3] > 240) solid++;
  };
  for (let x = 0; x < w; x++) {
    check(x, 0);
    check(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    check(0, y);
    check(w - 1, y);
  }
  return solid > total * 0.8;
}

export async function importArtwork(file: File): Promise<Imported> {
  const isSvg = file.type === 'image/svg+xml' || /\.svg$/i.test(file.name);
  const id = `u${Math.random().toString(36).slice(2, 8)}`;
  try {
    return isSvg ? await importSvg(file, id) : await importPhoto(file, id);
  } catch (error) {
    throw error instanceof ImportError ? error : new ImportError('open');
  }
}

async function importPhoto(file: File, id: string): Promise<Imported> {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type))
    throw new ImportError('type');
  if (!file.size || file.size > MAX_IMAGE_BYTES) throw new ImportError('size');
  inspectRaster(new Uint8Array(await file.arrayBuffer()), file.type);
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(
      1,
      PHOTO_EDGE / Math.max(bitmap.width, bitmap.height)
    );
    const { canvas, context } = newCanvas(
      bitmap.width * scale,
      bitmap.height * scale
    );
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return finishImport(id, canvas, context, {});
  } finally {
    bitmap.close();
  }
}

function finishImport(
  id: string,
  canvas: HTMLCanvasElement,
  context: CanvasRenderingContext2D,
  extra: { svg?: string; flattened?: boolean; width?: number; height?: number }
): Imported {
  const opaque = isOpaque(context, canvas.width, canvas.height);
  return {
    id,
    width: extra.width ?? canvas.width,
    height: extra.height ?? canvas.height,
    svg: extra.svg,
    canvas,
    opaque,
    flattened: extra.flattened ?? false,
    previewUrl: opaque
      ? canvas.toDataURL('image/jpeg', 0.88)
      : canvas.toDataURL('image/png'),
  };
}

/** Drop editor data that never draws, so ordinary exports stay vectors. */
function trimSvg(source: string) {
  return source
    .replace(/<!DOCTYPE[^>[]*(?:\[[^\]]*\])?[^>]*>/gi, '')
    .replace(/<(title|desc|metadata)\b[^>]*(?:\/>|>[\s\S]*?<\/\1\s*>)/gi, '');
}

async function importSvg(file: File, id: string): Promise<Imported> {
  if (!file.size || file.size > MAX_SVG_BYTES) throw new ImportError('size');
  const source = trimSvg(await file.text());
  let svg: string | undefined;
  let url: string;
  try {
    svg = sanitizeSvg(source);
    url = svgToDataUrl(svg);
  } catch {
    // Styles, filters and the like: an <img> draws them without running
    // scripts or loading anything, and the pixels are all we keep.
    url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(source)}`;
  }
  let width = 0;
  let height = 0;
  if (svg) ({ width, height } = getSvgStats(svg));
  const image = await loadImage(url);
  if (!(width > 0 && height > 0)) {
    width = image.naturalWidth || 512;
    height = image.naturalHeight || 512;
  }
  const scale = PHOTO_EDGE / Math.max(width, height);
  const { canvas, context } = newCanvas(width * scale, height * scale);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return finishImport(id, canvas, context, {
    svg,
    flattened: !svg,
    ...(svg ? { width, height } : {}),
  });
}

function tracePoints(
  context: CanvasRenderingContext2D,
  points: Point[],
  grow = 0
) {
  context.beginPath();
  points.forEach((p, i) =>
    i ? context.lineTo(p.x, p.y) : context.moveTo(p.x, p.y)
  );
  context.closePath();
  context.fill();
  if (grow > 0) {
    context.lineWidth = grow * 2;
    context.lineJoin = 'round';
    context.stroke();
  }
}

/** `outline` uses fractions of the image size; null moves the whole image. */
export async function makeArt(
  source: Imported,
  outline: Point[] | null
): Promise<Art> {
  const scale = ART_SIZE / Math.max(source.width, source.height);
  const width = source.width * scale;
  const height = source.height * scale;
  const x = (ART_SIZE - width) / 2;
  // Cut-outs stand on the floor; pictures are centered.
  const y = source.opaque ? (ART_SIZE - height) / 2 : 388 - height;
  const top = Math.max(0, y);
  const boxPoints = outline?.map((p) => ({
    x: x + p.x * width,
    y: top + p.y * height,
  }));
  const anchor = boxPoints ? headAnchor(boxPoints) : {};
  const photo = source.opaque ? { width, height } : undefined;
  if (source.svg)
    return {
      ...vectorArt(source, boxPoints, x, top, width, height),
      ...anchor,
      photo,
    };

  const { canvas } = source;
  const place = `x="${x}" y="${top}" width="${width}" height="${height}"`;
  const image = (url: string) => `<image ${place} href="${url}"/>`;
  const encode = (c: HTMLCanvasElement) =>
    source.opaque ? c.toDataURL('image/jpeg', 0.9) : c.toDataURL('image/png');
  if (!outline) return { body: image(encode(canvas)), photo };
  const { head, body } = splitPhoto(canvas, outline);
  return {
    body: image(encode(body)),
    head: image(head.toDataURL('image/png')),
    ...anchor,
    photo,
  };
}

/** Cut the head out and paint the gap behind it from its surroundings. */
function splitPhoto(source: HTMLCanvasElement, outline: Point[]) {
  const { width, height } = source;
  const edge = Math.max(width, height);
  const points = outline.map((p) => ({ x: p.x * width, y: p.y * height }));
  const head = newCanvas(width, height);
  // A shadow of an off-canvas shape is a soft mask that every browser draws.
  const shift = width * 2;
  head.context.shadowColor = '#000';
  head.context.shadowBlur = edge * 0.006;
  head.context.shadowOffsetX = shift;
  tracePoints(
    head.context,
    points.map((p) => ({ x: p.x - shift, y: p.y }))
  );
  head.context.shadowColor = 'transparent';
  head.context.globalCompositeOperation = 'source-in';
  head.context.drawImage(source, 0, 0);

  const scale = Math.min(1, FILL_EDGE / edge);
  const small = newCanvas(width * scale, height * scale);
  const { width: w, height: h } = small.canvas;
  small.context.drawImage(source, 0, 0, w, h);
  const pixels = small.context.getImageData(0, 0, w, h);
  const mask = newCanvas(w, h);
  mask.context.fillStyle = mask.context.strokeStyle = '#000';
  tracePoints(
    mask.context,
    outline.map((p) => ({ x: p.x * w, y: p.y * h })),
    5
  );
  const maskData = mask.context.getImageData(0, 0, w, h).data;
  const hole = new Uint8Array(w * h);
  for (let i = 0; i < hole.length; i++) hole[i] = maskData[i * 4 + 3] ? 1 : 0;
  const filled = newCanvas(w, h);
  filled.context.putImageData(
    new ImageData(fillHole(pixels.data, w, h, hole), w, h),
    0,
    0
  );

  const body = newCanvas(width, height);
  body.context.drawImage(source, 0, 0);
  // Erase a little past the outline so no halo of the old head is left.
  const grow = edge * 0.008;
  body.context.globalCompositeOperation = 'destination-out';
  tracePoints(body.context, points, grow);
  // The fill goes into that hole only, never around a cut-out's edge.
  const patch = newCanvas(width, height);
  tracePoints(patch.context, points, grow + 1);
  patch.context.globalCompositeOperation = 'source-in';
  patch.context.imageSmoothingQuality = 'high';
  patch.context.drawImage(filled.canvas, 0, 0, width, height);
  body.context.globalCompositeOperation = 'destination-over';
  body.context.drawImage(patch.canvas, 0, 0);
  return { head: head.canvas, body: body.canvas };
}

/** Real paths stay real paths: the head is a clip of the same artwork. */
function vectorArt(
  source: Imported,
  points: Point[] | undefined,
  x: number,
  y: number,
  width: number,
  height: number
): Art {
  const prefix = `${source.id}-`;
  const root = source.svg!.match(/^<svg\b[^>]*>/)![0];
  const viewBox =
    root.match(/\bviewBox="([^"]+)"/)?.[1] ??
    `0 0 ${source.width} ${source.height}`;
  // Keep inherited paint from the root, drop its own size.
  const paint = [
    ...root.matchAll(
      /\s(?:fill|stroke|stroke-width|stroke-linecap|stroke-linejoin|fill-rule)="[^"]*"/g
    ),
  ].join('');
  const inner = source.svg!.slice(
    root.length,
    source.svg!.lastIndexOf('</svg>')
  );
  const art = `<g id="${prefix}art"><svg x="${x}" y="${y}" width="${width}" height="${height}" viewBox="${viewBox}"${paint}>${prefixIds(inner, prefix)}</svg></g>`;
  const use = `<use href="#${prefix}art"/>`;
  if (!points) return { defs: art, body: use };
  const head = outlinePath(points);
  const hole = `M-400 -400H800V800H-400Z${head}`;
  const fill = patchColor(source, points, x, y, width, height);
  return {
    defs: `${art}<clipPath id="${prefix}head"><path d="${head}"/></clipPath><clipPath id="${prefix}body"><path clip-rule="evenodd" d="${hole}"/></clipPath>`,
    body: `${fill ? `<path d="${head}" fill="${fill}" stroke="${fill}" stroke-width="2"/>` : ''}<g clip-path="url(#${prefix}body)">${use}</g>`,
    head: `<g clip-path="url(#${prefix}head)">${use}</g>`,
  };
}

/** The color just outside the outline, when there is something to patch. */
function patchColor(
  source: Imported,
  points: Point[],
  x: number,
  y: number,
  width: number,
  height: number
): string | null {
  const { canvas } = source;
  const context = canvas.getContext('2d')!;
  const cx = points.reduce((sum, p) => sum + p.x, 0) / points.length;
  const cy = points.reduce((sum, p) => sum + p.y, 0) / points.length;
  const counts = new Map<string, number>();
  let solid = 0;
  for (const p of points) {
    const px = Math.round(
      ((cx + (p.x - cx) * 1.06 - x) / width) * canvas.width
    );
    const py = Math.round(
      ((cy + (p.y - cy) * 1.06 - y) / height) * canvas.height
    );
    if (px < 0 || py < 0 || px >= canvas.width || py >= canvas.height) continue;
    const [r, g, b, a] = context.getImageData(px, py, 1, 1).data;
    if (a < 200) continue;
    solid++;
    const key =
      '#' + [r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('');
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  if (solid < points.length * 0.5) return null;
  return [...counts].sort((a, b) => b[1] - a[1])[0][0];
}
