/** Browser-only: a synthesized drum loop or the user's own track. */
import { estimateTempo } from '@/lib/tempo';

const MAX_AUDIO_BYTES = 15 * 1024 * 1024;

export interface Track {
  name: string;
  buffer: AudioBuffer;
  bpm?: number;
  firstBeat: number;
}

export async function loadTrack(file: File): Promise<Track> {
  if (!file.size || file.size > MAX_AUDIO_BYTES) throw new Error('size');
  const context = new OfflineAudioContext(1, 1, 44100);
  const buffer = await context.decodeAudioData(await file.arrayBuffer());
  const tempo = estimateTempo(buffer.getChannelData(0), buffer.sampleRate);
  return {
    name: file.name,
    buffer,
    bpm: tempo?.bpm,
    firstBeat: tempo?.firstBeat ?? 0,
  };
}

/** Kick on every beat, snare on 2 and 4, hats between: one bar of four. */
function drumBar(context: BaseAudioContext, bpm: number): AudioBuffer {
  const rate = context.sampleRate;
  const beat = 60 / bpm;
  const length = Math.round(beat * 4 * rate);
  const buffer = context.createBuffer(1, length, rate);
  const out = buffer.getChannelData(0);
  const add = (at: number, seconds: number, sample: (t: number) => number) => {
    const start = Math.round(at * rate);
    const count = Math.round(seconds * rate);
    for (let i = 0; i < count; i++)
      out[(start + i) % length] += sample(i / rate);
  };
  let previous = 0;
  const highNoise = () => {
    const noise = Math.random() * 2 - 1;
    const value = noise - previous;
    previous = noise;
    return value;
  };
  for (let i = 0; i < 4; i++) {
    add(i * beat, 0.28, (t) => {
      const turn = 2 * Math.PI * (48 * t + 5 * (1 - Math.exp(-t * 34)));
      return 0.85 * Math.sin(turn) * Math.exp(-t * 13);
    });
    if (i % 2)
      add(
        i * beat,
        0.16,
        (t) =>
          (0.22 * highNoise() + 0.2 * Math.sin(2 * Math.PI * 190 * t)) *
          Math.exp(-t * 24)
      );
    for (const half of [0, 0.5])
      add(
        (i + half) * beat,
        0.05,
        (t) => (half ? 0.16 : 0.08) * highNoise() * Math.exp(-t * 90)
      );
  }
  for (let i = 0; i < length; i++) out[i] = Math.tanh(out[i]);
  return buffer;
}

/** Plays from beat one; `clock` is the seconds heard so far. */
export async function playSound(options: {
  source: 'drums' | Track;
  bpm: number;
  /** Where in the track to start, in seconds. */
  from: number;
  record?: boolean;
}) {
  const context = new AudioContext();
  await context.resume();
  const node = context.createBufferSource();
  const { source, bpm, from } = options;
  let offset = 0;
  if (source === 'drums') node.buffer = drumBar(context, bpm);
  else {
    node.buffer = source.buffer;
    offset = Math.min(from, Math.max(0, source.buffer.duration - 1));
    node.loopStart = offset;
    node.loopEnd = source.buffer.duration;
  }
  node.loop = true;
  const destination = options.record
    ? context.createMediaStreamDestination()
    : undefined;
  node.connect(destination ?? context.destination);
  const start = context.currentTime + 0.06;
  node.start(start, offset);
  return {
    stream: destination?.stream,
    clock: () => context.currentTime - start,
    stop: () => {
      try {
        node.stop();
      } catch {
        // Already stopped.
      }
      void context.close();
    },
  };
}
export type Sound = Awaited<ReturnType<typeof playSound>>;
