/** Estimate the tempo and first beat of a track from its loudness onsets. */
export function estimateTempo(
  samples: Float32Array,
  rate: number
): { bpm: number; firstBeat: number } | null {
  const hop = Math.round(rate / 100);
  const frames = Math.min(3000, Math.floor(samples.length / hop));
  if (frames < 400) return null;
  const onsets = new Float32Array(frames);
  let previous = 0;
  for (let f = 0; f < frames; f++) {
    let energy = 0;
    for (let i = f * hop; i < (f + 1) * hop; i++) energy += samples[i] ** 2;
    const level = Math.log1p((1000 * energy) / hop);
    onsets[f] = Math.max(0, level - previous);
    previous = level;
  }
  const mean = onsets.reduce((sum, v) => sum + v, 0) / frames;
  if (mean < 1e-4) return null;
  const at = (position: number) => {
    const i = Math.floor(position);
    const t = position - i;
    return (onsets[i] ?? 0) * (1 - t) + (onsets[i + 1] ?? 0) * t;
  };
  let best = { score: -Infinity, bpm: 120 };
  for (let bpm = 70; bpm <= 180; bpm += 0.5) {
    const lag = 6000 / bpm;
    let score = 0;
    for (const multiple of [1, 2, 4]) {
      let sum = 0;
      const last = frames - Math.ceil(lag * multiple) - 1;
      for (let f = 0; f < last; f++)
        sum += (onsets[f] - mean) * (at(f + lag * multiple) - mean);
      score += sum / Math.max(1, last);
    }
    // Between a tempo and its double, prefer the one people usually tap.
    score *= Math.exp(-0.5 * (Math.log2(bpm / 120) / 0.9) ** 2);
    if (score > best.score) best = { score, bpm };
  }
  if (best.score <= 0) return null;
  const bpm = Math.round(best.bpm);
  const period = 6000 / best.bpm;
  let firstBeat = 0;
  let strongest = -1;
  for (let start = 0; start < period; start++) {
    let sum = 0;
    for (
      let p = start;
      p < Math.min(frames - 1, start + period * 16);
      p += period
    )
      sum += at(p);
    if (sum > strongest) {
      strongest = sum;
      firstBeat = start;
    }
  }
  return { bpm, firstBeat: firstBeat / 100 };
}
