import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  ImagePlus,
  LoaderCircle,
  Music,
  Pause,
  Play,
  RotateCcw,
  ScanFace,
  Sparkles,
} from 'lucide-react';
import { toast } from 'sonner';

import { SVG_IMAGE_CREDITS, SVG_RESERVED_CREDITS } from '@/config/generation';
import {
  CHARACTER_IDS,
  CHARACTERS,
  type CharacterId,
} from '@/config/vector-characters';
import {
  animatedSvg,
  BACKDROPS,
  buildLayers,
  clampBpm,
  fillsStage,
  loopSeconds,
  matrixText,
  MAX_BPM,
  MIN_BPM,
  MOTIONS,
  previewSvg,
  RHYTHMS,
  type Art,
  type Backdrop,
  type Motion,
  type Point,
  type Rhythm,
  type Scene,
} from '@/lib/vector-animation';
import type { Sound, Track } from '@/lib/vector-animation-audio';
import type { Imported } from '@/lib/vector-animation-import';
import { m } from '@/paraglide/messages.js';
import {
  CharacterGenerationError,
  useCharacterGeneration,
  type GenerationProblem,
} from '@/hooks/use-character-generation';
import { HeadPicker } from '@/blocks/vector-animation-head-picker';
import {
  AnimationPaywall,
  type PaywallReason,
} from '@/blocks/vector-animation-paywall';

const BACKGROUNDS = [
  '#e9edff',
  '#f4fbd9',
  '#ffd9c7',
  '#d7ff3d',
  '#3b5bff',
  '#0a0d1a',
  '#ffffff',
];
const DEFAULTS = { motion: 'headbop' as Motion, bpm: 120, intensity: 70 };
const VIDEO_SECONDS = [6, 10, 15] as const;

type Upload = { source: Imported; outline: Point[] | null; drawn: boolean };
type ExportKind = 'video' | 'gif' | 'svg';

const PROMPT_MAX = 600;
const problemText: Record<GenerationProblem, () => string> = {
  payment_required: m['svgai.animate.need_plan'],
  credits: m['svgai.animate.need_credits'],
  top_up: m['svgai.generator.top_up_required'],
  unavailable: m['svgai.generator.model_unavailable'],
  processing: m['svgai.animate.still_drawing'],
  failed: m['svgai.generator.failed_refunded'],
  connection: m['svgai.animate.connection'],
};

const motionLabels: Record<Motion, () => string> = {
  headbop: m['svgai.animate.motion_headbop'],
  bounce: m['svgai.animate.motion_bounce'],
  sway: m['svgai.animate.motion_sway'],
  spin: m['svgai.animate.motion_spin'],
  pulse: m['svgai.animate.motion_pulse'],
  float: m['svgai.animate.motion_float'],
};
const characterLabels: Record<CharacterId, () => string> = {
  fox: m['svgai.animate.character_fox'],
  duck: m['svgai.animate.character_duck'],
  astronaut: m['svgai.animate.character_astronaut'],
  mushroom: m['svgai.animate.character_mushroom'],
  telly: m['svgai.animate.character_telly'],
};
const backdropLabels: Record<Backdrop, () => string> = {
  plain: m['svgai.animate.backdrop_plain'],
  rays: m['svgai.animate.backdrop_rays'],
  rings: m['svgai.animate.backdrop_rings'],
};
const rhythmLabels: Record<Rhythm, () => string> = {
  solo: m['svgai.animate.rhythm_solo'],
  together: m['svgai.animate.rhythm_together'],
  alternate: m['svgai.animate.rhythm_alternate'],
};

function Segment<T extends string | number>({
  label,
  values,
  value,
  text,
  onChange,
}: {
  label: string;
  values: readonly T[];
  value: T;
  text: (value: T) => string;
  onChange: (value: T) => void;
}) {
  return (
    <div className="va-field">
      <span className="va-label">{label}</span>
      <div className="va-segment" role="group" aria-label={label}>
        {values.map((item) => (
          <button
            key={item}
            type="button"
            aria-pressed={item === value}
            onClick={() => onChange(item)}
          >
            {text(item)}
          </button>
        ))}
      </div>
    </div>
  );
}

function CharacterThumb({ art }: { art: Art }) {
  return (
    <svg
      viewBox="0 0 400 400"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: art.body + (art.head ?? '') }}
    />
  );
}

function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function VectorAnimationStudio() {
  const [character, setCharacter] = useState<CharacterId>('fox');
  const [upload, setUpload] = useState<Upload | null>(null);
  const [uploadArt, setUploadArt] = useState<Art | null>(null);
  const [partner, setPartner] = useState<CharacterId | 'same'>('same');
  const [picking, setPicking] = useState(false);
  const [importing, setImporting] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [motion, setMotion] = useState<Motion>(DEFAULTS.motion);
  const [bpm, setBpm] = useState(DEFAULTS.bpm);
  const [intensity, setIntensity] = useState(DEFAULTS.intensity);
  const [background, setBackground] = useState<string | null>(BACKGROUNDS[0]);
  const [backdrop, setBackdrop] = useState<Backdrop>('rays');
  const [rhythm, setRhythm] = useState<Rhythm>('solo');
  const [vertical, setVertical] = useState(false);
  const [playing, setPlaying] = useState(true);
  const [soundSource, setSoundSource] = useState<'none' | 'drums' | 'track'>(
    'none'
  );
  const [track, setTrack] = useState<Track | null>(null);
  const [from, setFrom] = useState(0);
  const [audible, setAudible] = useState(false);
  const [seconds, setSeconds] = useState<(typeof VIDEO_SECONDS)[number]>(10);
  const [exporting, setExporting] = useState<ExportKind | null>(null);
  const [progress, setProgress] = useState(0);
  const [canRecord, setCanRecord] = useState(true);
  const [origin, setOrigin] = useState<'picture' | 'words'>('picture');
  const [prompt, setPrompt] = useState('');
  const [paywall, setPaywall] = useState<PaywallReason | null>(null);
  const maker = useCharacterGeneration();
  const { generating, owner, paid } = maker;
  const stage = useRef<HTMLDivElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const audioInput = useRef<HTMLInputElement>(null);
  const abort = useRef<AbortController | null>(null);
  const sound = useRef<Sound | null>(null);
  const phase = useRef(0);
  const taps = useRef<number[]>([]);
  const importRun = useRef(0);

  const mainArt = upload && uploadArt ? uploadArt : CHARACTERS[character];
  const partnerArt = partner === 'same' ? mainArt : CHARACTERS[partner];
  const scene = useMemo<Scene>(
    () => ({
      arts: rhythm === 'solo' ? [mainArt] : [mainArt, partnerArt],
      vertical,
      background,
      backdrop,
      rhythm,
      motion,
      intensity: intensity / 100,
      shadow: true,
    }),
    [
      mainArt,
      partnerArt,
      vertical,
      background,
      backdrop,
      rhythm,
      motion,
      intensity,
    ]
  );
  const layers = useMemo(() => buildLayers(scene), [scene]);
  const filled = fillsStage(scene);
  const layerText = layers.map((layer) => layer.markup).join('');
  // Motion and intensity only move layers, so they must not rebuild the stage.
  const markup = useMemo(
    () => ({ __html: previewSvg(scene, layers) }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [layerText, vertical, mainArt, partnerArt, filled]
  );

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches)
      setPlaying(false);
    void import('@/lib/vector-animation-export').then((lib) =>
      setCanRecord(!!lib.videoType())
    );
    return () => {
      abort.current?.abort();
      sound.current?.stop();
    };
  }, []);

  useEffect(() => {
    const groups = stage.current?.querySelectorAll('[data-layer]');
    if (!groups?.length) return;
    const draw = () =>
      layers.forEach((layer, i) => {
        if (layer.at)
          groups[i]?.setAttribute(
            'transform',
            matrixText(layer.at(phase.current))
          );
      });
    draw();
    if (!playing || exporting === 'video') return;
    let previous = performance.now();
    let frame = 0;
    const loop = loopSeconds(motion, bpm);
    const tick = (now: number) => {
      const heard = sound.current?.clock();
      phase.current =
        heard === undefined
          ? (phase.current + (now - previous) / 1000 / loop) % 1
          : (Math.max(0, heard) / loop) % 1;
      previous = now;
      draw();
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [layers, markup, playing, motion, bpm, exporting]);

  // Restart the sound whenever something it depends on changes.
  useEffect(() => {
    if (!audible || !playing || soundSource === 'none' || exporting) return;
    if (soundSource === 'track' && !track) return;
    let current: Sound | null = null;
    let cancelled = false;
    const timer = setTimeout(async () => {
      const { playSound } = await import('@/lib/vector-animation-audio');
      const next = await playSound({
        source: soundSource === 'drums' ? 'drums' : track!,
        bpm,
        from,
      });
      if (cancelled) return next.stop();
      current = sound.current = next;
    }, 120);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      current?.stop();
      if (sound.current === current) sound.current = null;
    };
  }, [audible, playing, soundSource, track, bpm, from, exporting]);

  const applyUpload = useCallback(async (next: Upload) => {
    const run = ++importRun.current;
    setImporting(true);
    try {
      const { makeArt } = await import('@/lib/vector-animation-import');
      const art = await makeArt(next.source, next.outline);
      if (run !== importRun.current) return;
      setUploadArt(art);
      setUpload(next);
      setPicking(false);
    } catch {
      toast.error(m['svgai.animate.error_open']());
    } finally {
      if (run === importRun.current) setImporting(false);
    }
  }, []);

  const openFile = async (file?: File, drawn = false) => {
    if (!file || exporting || (generating && !drawn)) return;
    const run = ++importRun.current;
    setImporting(true);
    try {
      const { importArtwork } = await import('@/lib/vector-animation-import');
      const source = await importArtwork(file);
      if (run !== importRun.current) return;
      if (source.flattened) toast.info(m['svgai.animate.svg_flattened']());
      setUploadArt(null);
      setUpload({ source, outline: null, drawn });
      setMotion('headbop');
      setPicking(true);
    } catch (error) {
      const code = (error as { code?: string }).code;
      toast.error(
        code === 'type'
          ? m['svgai.animate.error_type']()
          : code === 'size'
            ? m['svgai.animate.error_size']()
            : m['svgai.animate.error_open']()
      );
    } finally {
      if (run === importRun.current) setImporting(false);
    }
  };

  const showProblem = (error: unknown) => {
    const problem =
      error instanceof CharacterGenerationError ? error.problem : 'connection';
    if (problem === 'payment_required') setPaywall('plan');
    else if (problem === 'credits' || problem === 'top_up') setPaywall(problem);
    else toast.error(problemText[problem]());
  };

  const showDrawing = async (
    work: Promise<{ svg: string; credits: number }>
  ) => {
    try {
      const { svg, credits } = await work;
      await openFile(
        new File([svg], 'character.svg', { type: 'image/svg+xml' }),
        true
      );
      toast.success(m['svgai.animate.drawn']({ credits }));
    } catch (error) {
      showProblem(error);
    }
  };

  const draw = async () => {
    if (generating || importing || exporting) return;
    if (origin === 'words') {
      if (!prompt.trim()) return toast.error(m['svgai.animate.words_empty']());
      return showDrawing(maker.generate({ prompt: prompt.trim() }));
    }
    if (!upload || upload.drawn) return fileInput.current?.click();
    const blob = await new Promise<Blob | null>((resolve) =>
      upload.source.canvas.toBlob(resolve, 'image/png')
    );
    if (!blob) return toast.error(m['svgai.animate.error_open']());
    return showDrawing(
      maker.generate({
        image: new File([blob], 'picture.png', { type: 'image/png' }),
      })
    );
  };

  // Pick up a paid drawing that was still running when the page was closed.
  const resumed = useRef(false);
  useEffect(() => {
    if (!owner || resumed.current) return;
    resumed.current = true;
    const work = maker.resume();
    if (work) void showDrawing(work);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [owner]);

  const openTrack = async (file?: File) => {
    if (!file) return;
    try {
      const { loadTrack } = await import('@/lib/vector-animation-audio');
      const next = await loadTrack(file);
      setTrack(next);
      setFrom(next.firstBeat);
      if (next.bpm) setBpm(clampBpm(next.bpm));
      setSoundSource('track');
      setAudible(true);
      setPlaying(true);
    } catch {
      toast.error(m['svgai.animate.error_audio']());
    }
  };

  const tap = () => {
    const now = performance.now();
    const recent = taps.current.filter((time) => now - time < 8000);
    if (recent.length && now - recent[recent.length - 1] > 2000)
      recent.length = 0;
    recent.push(now);
    taps.current = recent.slice(-8);
    const list = taps.current;
    if (list.length > 2)
      setBpm(
        clampBpm(
          (60_000 * (list.length - 1)) / (list[list.length - 1] - list[0])
        )
      );
  };

  const runExport = async (kind: ExportKind) => {
    try {
      if (!(await maker.checkPaid())) return setPaywall('plan');
    } catch (error) {
      return showProblem(error);
    }
    const controller = new AbortController();
    abort.current = controller;
    setProgress(0);
    setExporting(kind);
    const name = `vector-${motion}-${bpm}bpm`;
    let recording: Sound | null = null;
    try {
      if (kind === 'svg') {
        save(
          new Blob([animatedSvg(scene, bpm)], { type: 'image/svg+xml' }),
          `${name}.svg`
        );
      } else {
        const lib = await import('@/lib/vector-animation-export');
        if (kind === 'gif')
          save(
            await lib.exportGif(scene, bpm, setProgress, controller.signal),
            `${name}.gif`
          );
        else {
          if (soundSource !== 'none' && (soundSource === 'drums' || track)) {
            const { playSound } = await import('@/lib/vector-animation-audio');
            recording = await playSound({
              source: soundSource === 'drums' ? 'drums' : track!,
              bpm,
              from,
              record: true,
            });
          }
          const { blob, extension } = await lib.exportVideo({
            scene,
            bpm,
            seconds,
            audio: recording
              ? { stream: recording.stream!, clock: recording.clock }
              : undefined,
            onProgress: setProgress,
            signal: controller.signal,
          });
          save(blob, `${name}.${extension}`);
        }
      }
      toast.success(m['svgai.animate.export_done']());
    } catch {
      if (!controller.signal.aborted)
        toast.error(m['svgai.animate.export_failed']());
    } finally {
      recording?.stop();
      setExporting(null);
    }
  };

  const reset = () => {
    setMotion(DEFAULTS.motion);
    setBpm(DEFAULTS.bpm);
    setIntensity(DEFAULTS.intensity);
  };
  const canPickHead = !!upload && !picking;
  const picture = !!upload && !upload.drawn;

  return (
    <div className="va-studio" id="studio">
      <div className="va-left">
        <div
          className={[
            'va-stage',
            vertical && !picking && 'is-vertical',
            !background && 'is-transparent',
            dragging && 'is-dragging',
          ]
            .filter(Boolean)
            .join(' ')}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            void openFile(event.dataTransfer.files[0]);
          }}
        >
          {picking && upload ? (
            <HeadPicker
              key={upload.source.id}
              imageUrl={upload.source.previewUrl}
              width={upload.source.canvas.width}
              height={upload.source.canvas.height}
              onApply={(outline) => applyUpload({ ...upload, outline })}
              onWhole={() => applyUpload({ ...upload, outline: null })}
            />
          ) : (
            <div
              ref={stage}
              className="va-canvas"
              role="img"
              aria-label={m['svgai.animate.stage_label']({
                motion: motionLabels[motion](),
                bpm,
              })}
              dangerouslySetInnerHTML={markup}
            />
          )}
          {(importing || generating) && (
            <div className="va-busy" role="status">
              <LoaderCircle size={22} aria-hidden="true" />
              {generating
                ? m['svgai.animate.drawing']()
                : m['svgai.animate.importing']()}
            </div>
          )}
        </div>

        <div className="va-transport">
          <button
            type="button"
            className="va-play"
            aria-label={
              playing ? m['svgai.animate.pause']() : m['svgai.animate.play']()
            }
            onClick={() => setPlaying(!playing)}
          >
            {playing ? <Pause size={18} /> : <Play size={18} />}
          </button>
          <div
            className="va-cast"
            role="group"
            aria-label={m['svgai.animate.cast']()}
          >
            {CHARACTER_IDS.map((id) => (
              <button
                key={id}
                type="button"
                title={characterLabels[id]()}
                aria-label={characterLabels[id]()}
                aria-pressed={!upload && character === id}
                onClick={() => {
                  importRun.current++;
                  setImporting(false);
                  setPicking(false);
                  setUpload(null);
                  setUploadArt(null);
                  setCharacter(id);
                }}
              >
                <CharacterThumb art={CHARACTERS[id]} />
              </button>
            ))}
          </div>
          <input
            ref={fileInput}
            type="file"
            hidden
            accept="image/png,image/jpeg,image/webp,image/svg+xml,.svg"
            aria-label={m['svgai.animate.upload']()}
            onChange={(event) => {
              void openFile(event.target.files?.[0]);
              event.target.value = '';
            }}
          />
        </div>

        {canPickHead && (
          <div className="va-upload-tools">
            <button
              type="button"
              className="va-button"
              onClick={() => setPicking(true)}
            >
              <ScanFace size={16} aria-hidden="true" />
              {m['svgai.animate.adjust_head']()}
            </button>
          </div>
        )}
        <div className="va-maker">
          <Segment
            label={m['svgai.animate.maker']()}
            values={['picture', 'words'] as const}
            value={origin}
            text={(value) =>
              value === 'picture'
                ? m['svgai.animate.from_picture']()
                : m['svgai.animate.from_words']()
            }
            onChange={setOrigin}
          />
          {origin === 'words' && (
            <textarea
              value={prompt}
              rows={2}
              maxLength={PROMPT_MAX}
              aria-label={m['svgai.animate.from_words']()}
              placeholder={m['svgai.animate.words_placeholder']()}
              onChange={(event) => setPrompt(event.target.value)}
            />
          )}
          <div className="va-maker-actions">
            {origin === 'picture' && (
              <button
                type="button"
                className={
                  picture ? 'va-button' : 'va-button va-button--primary'
                }
                disabled={generating || importing}
                onClick={() => fileInput.current?.click()}
              >
                <ImagePlus size={17} aria-hidden="true" />
                {picture
                  ? m['svgai.animate.change_picture']()
                  : m['svgai.animate.upload']()}
              </button>
            )}
            {(origin === 'words' || picture) && (
              <button
                type="button"
                className="va-button va-button--primary"
                disabled={
                  generating ||
                  importing ||
                  !!exporting ||
                  !(origin === 'words' ? maker.textReady : maker.imageReady)
                }
                onClick={() => void draw()}
              >
                <Sparkles size={16} aria-hidden="true" />
                {origin === 'words'
                  ? m['svgai.animate.draw_words']()
                  : m['svgai.animate.draw_picture']()}
              </button>
            )}
          </div>
          <p className="va-note">
            {!(origin === 'words' ? maker.textReady : maker.imageReady)
              ? m['svgai.generator.model_unavailable']()
              : origin === 'words'
                ? m['svgai.animate.words_note']({
                    credits: SVG_RESERVED_CREDITS,
                  })
                : m['svgai.animate.picture_note']({
                    credits: SVG_IMAGE_CREDITS,
                  })}
          </p>
        </div>
      </div>

      <div className="va-controls">
        <div className="va-field">
          <div className="va-label-row">
            <span className="va-label">{m['svgai.animate.motion']()}</span>
            <button type="button" className="va-text-button" onClick={reset}>
              <RotateCcw size={13} aria-hidden="true" />
              {m['svgai.animate.reset']()}
            </button>
          </div>
          <div
            className="va-motions"
            role="group"
            aria-label={m['svgai.animate.motion']()}
          >
            {MOTIONS.map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={motion === value}
                onClick={() => setMotion(value)}
              >
                {motionLabels[value]()}
              </button>
            ))}
          </div>
        </div>

        <div className="va-field">
          <div className="va-label-row">
            <label className="va-label" htmlFor="va-bpm">
              {m['svgai.animate.tempo']()}
            </label>
            <button type="button" className="va-text-button" onClick={tap}>
              {m['svgai.animate.tap']()}
            </button>
            <output htmlFor="va-bpm">{bpm} BPM</output>
          </div>
          <input
            id="va-bpm"
            type="range"
            min={MIN_BPM}
            max={MAX_BPM}
            value={bpm}
            onChange={(event) => setBpm(Number(event.target.value))}
          />
        </div>
        <div className="va-field">
          <div className="va-label-row">
            <label className="va-label" htmlFor="va-intensity">
              {m['svgai.animate.intensity']()}
            </label>
            <output htmlFor="va-intensity">{intensity}%</output>
          </div>
          <input
            id="va-intensity"
            type="range"
            min={10}
            max={100}
            value={intensity}
            onChange={(event) => setIntensity(Number(event.target.value))}
          />
        </div>

        <Segment
          label={m['svgai.animate.rhythm']()}
          values={RHYTHMS}
          value={rhythm}
          text={(value) => rhythmLabels[value]()}
          onChange={setRhythm}
        />
        {rhythm !== 'solo' && (
          <label className="va-field va-select">
            <span className="va-label">{m['svgai.animate.partner']()}</span>
            <select
              value={partner}
              onChange={(event) =>
                setPartner(event.target.value as CharacterId | 'same')
              }
            >
              <option value="same">{m['svgai.animate.partner_same']()}</option>
              {CHARACTER_IDS.map((id) => (
                <option key={id} value={id}>
                  {characterLabels[id]()}
                </option>
              ))}
            </select>
          </label>
        )}

        {!filled && (
          <>
            <div className="va-field">
              <span className="va-label">
                {m['svgai.animate.background']()}
              </span>
              <div className="va-swatches">
                {BACKGROUNDS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    style={{ background: color }}
                    aria-label={color}
                    aria-pressed={background === color}
                    onClick={() => setBackground(color)}
                  />
                ))}
                <button
                  type="button"
                  className="is-transparent"
                  title={m['svgai.animate.transparent']()}
                  aria-label={m['svgai.animate.transparent']()}
                  aria-pressed={background === null}
                  onClick={() => {
                    setBackground(null);
                    setBackdrop('plain');
                  }}
                />
              </div>
            </div>
            <Segment
              label={m['svgai.animate.backdrop']()}
              values={BACKDROPS}
              value={backdrop}
              text={(value) => backdropLabels[value]()}
              onChange={setBackdrop}
            />
          </>
        )}
        <Segment
          label={m['svgai.animate.format']()}
          values={['square', 'vertical'] as const}
          value={vertical ? 'vertical' : 'square'}
          text={(value) =>
            value === 'square'
              ? m['svgai.animate.format_square']()
              : m['svgai.animate.format_vertical']()
          }
          onChange={(value) => setVertical(value === 'vertical')}
        />

        <div className="va-field">
          <span className="va-label">{m['svgai.animate.sound']()}</span>
          <div
            className="va-segment"
            role="group"
            aria-label={m['svgai.animate.sound']()}
          >
            <button
              type="button"
              aria-pressed={soundSource === 'none'}
              onClick={() => setSoundSource('none')}
            >
              {m['svgai.animate.sound_none']()}
            </button>
            <button
              type="button"
              aria-pressed={soundSource === 'drums'}
              onClick={() => {
                setSoundSource('drums');
                setAudible(true);
                setPlaying(true);
              }}
            >
              {m['svgai.animate.sound_drums']()}
            </button>
            <button
              type="button"
              aria-pressed={soundSource === 'track'}
              onClick={() => audioInput.current?.click()}
            >
              <Music size={14} aria-hidden="true" />
              {m['svgai.animate.sound_track']()}
            </button>
          </div>
          <input
            ref={audioInput}
            type="file"
            hidden
            accept="audio/*"
            aria-label={m['svgai.animate.sound_track']()}
            onChange={(event) => {
              void openTrack(event.target.files?.[0]);
              event.target.value = '';
            }}
          />
          {soundSource === 'track' && track && (
            <label className="va-track">
              <span>
                {m['svgai.animate.track_start']({
                  name: track.name,
                  time: from.toFixed(2),
                })}
              </span>
              <input
                type="range"
                min={0}
                max={Math.max(0.1, track.buffer.duration - 2)}
                step={0.01}
                value={from}
                onChange={(event) => setFrom(Number(event.target.value))}
              />
            </label>
          )}
        </div>

        <div className="va-export">
          {exporting && exporting !== 'svg' ? (
            <div className="va-progress" role="status">
              <span>
                {exporting === 'video'
                  ? m['svgai.animate.recording']({
                      percent: Math.round(progress * 100),
                    })
                  : m['svgai.animate.rendering']({
                      percent: Math.round(progress * 100),
                    })}
              </span>
              <progress value={progress} max={1} />
              <button
                type="button"
                className="va-button"
                onClick={() => abort.current?.abort()}
              >
                {m['svgai.animate.cancel']()}
              </button>
            </div>
          ) : (
            <>
              <div className="va-export-row">
                <button
                  type="button"
                  className="va-button va-button--primary"
                  disabled={!canRecord || picking || importing || generating}
                  onClick={() => void runExport('video')}
                >
                  <Download size={16} aria-hidden="true" />
                  {m['svgai.animate.export_video']()}
                </button>
                <button
                  type="button"
                  className="va-button"
                  disabled={picking || importing || generating}
                  onClick={() => void runExport('gif')}
                >
                  GIF
                </button>
                <button
                  type="button"
                  className="va-button"
                  disabled={picking || importing || generating}
                  onClick={() => void runExport('svg')}
                >
                  SVG
                </button>
              </div>
              {canRecord ? (
                <label className="va-length">
                  {m['svgai.animate.video_length']()}
                  <select
                    value={seconds}
                    onChange={(event) =>
                      setSeconds(
                        Number(
                          event.target.value
                        ) as (typeof VIDEO_SECONDS)[number]
                      )
                    }
                  >
                    {VIDEO_SECONDS.map((value) => (
                      <option key={value} value={value}>
                        {value} s
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <p className="va-note">{m['svgai.animate.no_video']()}</p>
              )}
              {!paid && (
                <p className="va-note">{m['svgai.animate.save_note']()}</p>
              )}
            </>
          )}
        </div>
      </div>
      <AnimationPaywall reason={paywall} onClose={() => setPaywall(null)} />
    </div>
  );
}
