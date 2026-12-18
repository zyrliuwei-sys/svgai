/** Browser-only: draw a scene's layers to GIF or video on the device. */
import { gifDelays, GifEncoder, GifPalette } from '@/lib/gif-encoder';
import {
  buildLayers,
  loopSeconds,
  sceneDefs,
  STAGE_WIDTH,
  stageHeight,
  type Layer,
  type Scene,
} from '@/lib/vector-animation';
import { loadImage, newCanvas } from '@/lib/vector-animation-import';

const MAX_EDGE = 2400;

/** Draw one layer at the size it has on the finished frame. */
async function rasterize(scene: Scene, layer: Layer, scale: number) {
  const { x, y, width, height } = layer.box;
  const [a, b] = layer.at?.(0) ?? [1, 0];
  const size = Math.min(
    scale * Math.max(1, Math.hypot(a, b)),
    MAX_EDGE / Math.max(width, height)
  );
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width * size}" height="${height * size}" viewBox="${x} ${y} ${width} ${height}"><defs>${sceneDefs(scene)}</defs>${layer.markup}</svg>`;
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    const image = await loadImage(url);
    const { canvas, context } = newCanvas(width * size, height * size);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Returns a function that paints the scene at any point of its loop. */
export async function scenePainter(scene: Scene, scale: number) {
  const layers = buildLayers(scene);
  const bitmaps: { layer: Layer; canvas: HTMLCanvasElement }[] = [];
  for (const layer of layers)
    bitmaps.push({ layer, canvas: await rasterize(scene, layer, scale) });
  const width = Math.round(STAGE_WIDTH * scale);
  const height = Math.round(stageHeight(scene.vertical) * scale);
  return {
    width,
    height,
    paint(context: CanvasRenderingContext2D, phase: number) {
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.clearRect(0, 0, width, height);
      context.imageSmoothingQuality = 'high';
      for (const { layer, canvas } of bitmaps) {
        const [a, b, c, d, e, f] = layer.at?.(phase) ?? [1, 0, 0, 1, 0, 0];
        context.setTransform(
          a * scale,
          b * scale,
          c * scale,
          d * scale,
          e * scale,
          f * scale
        );
        const { x, y, width: w, height: h } = layer.box;
        context.drawImage(canvas, x, y, w, h);
      }
    },
  };
}

const nextTask = () => new Promise<void>((resolve) => setTimeout(resolve));

export async function exportGif(
  scene: Scene,
  bpm: number,
  onProgress: (fraction: number) => void,
  signal: AbortSignal
): Promise<Blob> {
  const painter = await scenePainter(scene, (scene.vertical ? 360 : 480) / 540);
  const { width, height } = painter;
  const { context } = newCanvas(width, height);
  const delays = gifDelays(loopSeconds(scene.motion, bpm));
  const palette = new GifPalette();
  const samples = Math.min(6, delays.length);
  for (let i = 0; i < samples; i++) {
    painter.paint(context, i / samples);
    palette.add(context.getImageData(0, 0, width, height).data);
  }
  const transparent = !scene.background;
  const encoder = new GifEncoder(
    width,
    height,
    palette.colors(transparent ? 255 : 256),
    transparent
  );
  for (const [i, delay] of delays.entries()) {
    signal.throwIfAborted();
    painter.paint(context, i / delays.length);
    encoder.frame({
      data: context.getImageData(0, 0, width, height).data,
      delay,
    });
    onProgress((i + 1) / delays.length);
    await nextTask();
  }
  return new Blob([encoder.finish()], { type: 'image/gif' });
}

const VIDEO_TYPES = [
  'video/mp4;codecs=avc1.4d0028,mp4a.40.2',
  'video/mp4',
  'video/webm;codecs=vp9,opus',
  'video/webm',
];
export const videoType = () =>
  typeof MediaRecorder === 'undefined' ||
  !('captureStream' in HTMLCanvasElement.prototype)
    ? undefined
    : VIDEO_TYPES.find((type) => MediaRecorder.isTypeSupported(type));

/**
 * Record in real time. `clock` is the audio position in seconds, so picture
 * and sound share one timeline.
 */
export async function exportVideo(options: {
  scene: Scene;
  bpm: number;
  seconds: number;
  audio?: { stream: MediaStream; clock: () => number };
  onProgress: (fraction: number) => void;
  signal: AbortSignal;
}): Promise<{ blob: Blob; extension: 'mp4' | 'webm' }> {
  const { scene, bpm, seconds, audio, onProgress, signal } = options;
  const type = videoType();
  if (!type) throw new Error('unsupported');
  const painter = await scenePainter(scene, 2);
  const { canvas, context } = newCanvas(painter.width, painter.height);
  // Video has no transparency; an unset background would turn black.
  const paint = (phase: number) => {
    painter.paint(context, phase);
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.globalCompositeOperation = 'destination-over';
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.globalCompositeOperation = 'source-over';
  };
  paint(0);
  const stream = canvas.captureStream(30);
  if (audio)
    for (const track of audio.stream.getAudioTracks()) stream.addTrack(track);
  const recorder = new MediaRecorder(stream, {
    mimeType: type,
    videoBitsPerSecond: 8_000_000,
  });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (event) => {
    if (event.data.size) chunks.push(event.data);
  };
  const stopped = new Promise<void>((resolve, reject) => {
    recorder.onstop = () => resolve();
    recorder.onerror = () => reject(new Error('recording'));
  });
  const loop = loopSeconds(scene.motion, bpm);
  const started = performance.now();
  const clock = audio?.clock ?? (() => (performance.now() - started) / 1000);
  let frame = 0;
  recorder.start(1000);
  try {
    await new Promise<void>((resolve, reject) => {
      const tick = () => {
        if (signal.aborted) return reject(signal.reason);
        if (recorder.state === 'inactive') return resolve();
        const time = Math.max(0, clock());
        paint((time / loop) % 1);
        onProgress(Math.min(1, time / seconds));
        if (time >= seconds) return resolve();
        frame = requestAnimationFrame(tick);
      };
      tick();
    });
  } finally {
    cancelAnimationFrame(frame);
    if (recorder.state !== 'inactive') recorder.stop();
    stream.getVideoTracks().forEach((track) => track.stop());
  }
  await stopped;
  return {
    blob: new Blob(chunks, { type: type.split(';')[0] }),
    extension: type.startsWith('video/mp4') ? 'mp4' : 'webm',
  };
}
