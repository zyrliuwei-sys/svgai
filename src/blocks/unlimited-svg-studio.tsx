import { useEffect, useId, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  Check,
  Copy,
  Download,
  ImageUp,
  LoaderCircle,
  RotateCcw,
  Square,
} from 'lucide-react';

import { useSession } from '@/core/auth/client';
import { Link } from '@/core/i18n/navigation';
import {
  UNLIMITED_SVG_INPUT_EDGE,
  type UnlimitedSvgMode,
} from '@/config/unlimited-svg';
import { ApiError, apiGet, apiPostStream } from '@/lib/api-client';
import { getSvgStats, sanitizeSvg, svgToDataUrl } from '@/lib/svg-vectorizer';
import { m } from '@/paraglide/messages.js';
import { SvgComparison } from '@/components/svg-comparison';

const MAX_FILE_BYTES = 20 * 1024 * 1024;
const ACCEPT = 'image/png,image/jpeg,image/webp';

type StudioEvent =
  | { type: 'progress'; tokens: number }
  | {
      type: 'done';
      taskId: string;
      status: 'succeeded' | 'failed';
      credits: number;
      svg?: string;
      reason?: string;
    };

type Phase =
  | { name: 'idle' }
  | { name: 'running'; tokens: number; started: number }
  | { name: 'done'; svg: string; credits: number }
  | { name: 'error'; message: string; action?: 'sign-in' | 'pricing' };

/**
 * The model card's preprocessing, done in the browser: transparent pixels
 * onto white, then the long edge to 2048 centered on a gray square.
 */
async function prepareImage(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file, {
    imageOrientation: 'from-image',
  });
  const edge = UNLIMITED_SVG_INPUT_EDGE;
  const canvas = document.createElement('canvas');
  canvas.width = edge;
  canvas.height = edge;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('canvas');
  context.fillStyle = 'rgb(127,127,127)';
  context.fillRect(0, 0, edge, edge);
  const scale = edge / Math.max(bitmap.width, bitmap.height);
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);
  const x = Math.floor((edge - width) / 2);
  const y = Math.floor((edge - height) / 2);
  context.fillStyle = '#ffffff';
  context.fillRect(x, y, width, height);
  context.imageSmoothingQuality = 'high';
  context.drawImage(bitmap, x, y, width, height);
  bitmap.close();
  return canvas.toDataURL('image/jpeg', 0.92);
}

function formatSeconds(ms: number) {
  const seconds = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

export function UnlimitedSvgStudio() {
  const inputId = useId();
  const modeName = useId();
  const queryClient = useQueryClient();
  const { data: session } = useSession();
  const fileInput = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const [image, setImage] = useState<string | null>(null);
  const [fileName, setFileName] = useState('');
  const [mode, setMode] = useState<UnlimitedSvgMode>('exact');
  const [phase, setPhase] = useState<Phase>({ name: 'idle' });
  const [dragging, setDragging] = useState(false);
  const [copied, setCopied] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const status = useQuery({
    queryKey: ['unlimited-svg-status'],
    queryFn: () =>
      apiGet<{ ready: boolean; credits: number }>('/api/svg/unlimited'),
    staleTime: 60_000,
  });

  useEffect(() => {
    if (phase.name !== 'running') return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [phase.name]);
  useEffect(() => () => abortRef.current?.abort(), []);

  const running = phase.name === 'running';
  const ready = status.data?.ready ?? false;

  async function choose(file: File | undefined) {
    if (!file || running) return;
    if (!ACCEPT.split(',').includes(file.type) || file.size > MAX_FILE_BYTES) {
      setPhase({ name: 'error', message: m['svgai.unlimited.file_invalid']() });
      return;
    }
    try {
      setImage(await prepareImage(file));
      setFileName(file.name);
      setPhase({ name: 'idle' });
    } catch {
      setPhase({ name: 'error', message: m['svgai.unlimited.file_invalid']() });
    }
  }

  async function generate() {
    if (!image || running) return;
    if (!session?.user) {
      setPhase({
        name: 'error',
        message: m['svgai.unlimited.sign_in_required'](),
        action: 'sign-in',
      });
      return;
    }
    const controller = new AbortController();
    abortRef.current = controller;
    setPhase({ name: 'running', tokens: 0, started: Date.now() });
    setNow(Date.now());
    let result: Extract<StudioEvent, { type: 'done' }> | undefined;
    try {
      await apiPostStream<StudioEvent>(
        '/api/svg/unlimited',
        {
          requestId: crypto.randomUUID(),
          image: image.slice(image.indexOf(',') + 1),
          mode,
        },
        (event) => {
          if (event.type === 'progress')
            setPhase((current) =>
              current.name === 'running'
                ? { ...current, tokens: Math.max(current.tokens, event.tokens) }
                : current
            );
          else result = event;
        },
        controller.signal
      );
      if (result?.status === 'succeeded' && result.svg)
        setPhase({
          name: 'done',
          svg: sanitizeSvg(result.svg),
          credits: result.credits,
        });
      else
        setPhase({
          name: 'error',
          message:
            result?.reason === 'invalid_output' ||
            result?.reason === 'incomplete'
              ? m['svgai.unlimited.failed_output']()
              : m['svgai.unlimited.failed_refunded'](),
        });
    } catch (error) {
      if (controller.signal.aborted) {
        setPhase({ name: 'idle' });
        return;
      }
      const code = error instanceof ApiError ? error.status : undefined;
      setPhase({
        name: 'error',
        message:
          error instanceof ApiError
            ? error.message
            : m['svgai.unlimited.connection_lost'](),
        action: code === 401 ? 'sign-in' : code === 402 ? 'pricing' : undefined,
      });
    } finally {
      abortRef.current = null;
      void queryClient.invalidateQueries({ queryKey: ['user-credits'] });
      void queryClient.invalidateQueries({ queryKey: ['credits'] });
    }
  }

  function download(svg: string) {
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${fileName.replace(/\.[^.]+$/, '') || 'unlimited'}.svg`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const stats = phase.name === 'done' ? getSvgStats(phase.svg) : undefined;

  return (
    <div className="us-studio" aria-busy={running}>
      <div className="us-studio-bar">
        <span className="us-studio-dot" aria-hidden="true" />
        <span>{m['svgai.unlimited.studio_label']()}</span>
        <span className="us-studio-model">baidu/Unlimited-SVG</span>
      </div>

      {phase.name === 'done' && image ? (
        <div className="us-result">
          <SvgComparison
            className="us-result-compare"
            colorSrc={svgToDataUrl(phase.svg)}
            outlineSrc={image}
            alt={m['svgai.unlimited.result_alt']()}
            width={stats?.width ?? 1024}
            height={stats?.height ?? 1024}
            autoplay={false}
            copy={{
              color: m['svgai.unlimited.result_svg'](),
              outline: m['svgai.unlimited.result_source'](),
              hint: m['svgai.compare.hint'](),
              label: (title) => m['svgai.compare.label']({ title }),
              valueText: (percent) =>
                m['svgai.unlimited.compare_value']({
                  svg: percent,
                  source: 100 - percent,
                }),
            }}
          />
          <dl className="us-result-stats">
            <div>
              <dt>{m['svgai.unlimited.stat_paths']()}</dt>
              <dd>{stats?.paths ?? 0}</dd>
            </div>
            <div>
              <dt>{m['svgai.unlimited.stat_colors']()}</dt>
              <dd>{stats?.colors.length ?? 0}</dd>
            </div>
            <div>
              <dt>{m['svgai.unlimited.stat_size']()}</dt>
              <dd>{Math.max(1, Math.round((stats?.bytes ?? 0) / 1024))} KB</dd>
            </div>
          </dl>
          <div className="us-actions">
            <button
              type="button"
              className="us-button us-button--primary"
              onClick={() => download(phase.svg)}
            >
              <Download size={16} aria-hidden="true" />
              {m['svgai.unlimited.download']()}
            </button>
            <button
              type="button"
              className="us-button"
              onClick={async () => {
                await navigator.clipboard.writeText(phase.svg);
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              }}
            >
              {copied ? (
                <Check size={16} aria-hidden="true" />
              ) : (
                <Copy size={16} aria-hidden="true" />
              )}
              {copied
                ? m['svgai.unlimited.copied']()
                : m['svgai.unlimited.copy']()}
            </button>
            <button
              type="button"
              className="us-button us-button--ghost"
              onClick={() => {
                setImage(null);
                setPhase({ name: 'idle' });
              }}
            >
              <RotateCcw size={16} aria-hidden="true" />
              {m['svgai.unlimited.again']()}
            </button>
          </div>
          <p className="us-note" role="status">
            {m['svgai.unlimited.charged']({ credits: phase.credits })}
          </p>
        </div>
      ) : (
        <>
          <label
            htmlFor={inputId}
            className={[
              'us-drop',
              dragging && 'is-dragging',
              image && 'has-image',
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
              void choose(event.dataTransfer.files[0]);
            }}
          >
            {image ? (
              <img src={image} alt={m['svgai.unlimited.source_alt']()} />
            ) : (
              <span className="us-drop-empty">
                <ImageUp size={30} strokeWidth={1.6} aria-hidden="true" />
                <strong>{m['svgai.unlimited.drop_title']()}</strong>
                <span>{m['svgai.unlimited.drop_hint']()}</span>
              </span>
            )}
            {running && (
              <span className="us-scan" aria-hidden="true">
                <span />
              </span>
            )}
          </label>
          <input
            ref={fileInput}
            id={inputId}
            type="file"
            accept={ACCEPT}
            className="sr-only"
            disabled={running}
            onChange={(event) => {
              void choose(event.target.files?.[0]);
              event.target.value = '';
            }}
          />

          <fieldset className="us-modes" disabled={running}>
            <legend>{m['svgai.unlimited.mode_label']()}</legend>
            {(['exact', 'natural'] as const).map((value) => (
              <label key={value} className={mode === value ? 'is-active' : ''}>
                <input
                  type="radio"
                  name={modeName}
                  value={value}
                  checked={mode === value}
                  onChange={() => setMode(value)}
                />
                <strong>
                  {value === 'exact'
                    ? m['svgai.unlimited.mode_exact']()
                    : m['svgai.unlimited.mode_natural']()}
                </strong>
                <span>
                  {value === 'exact'
                    ? m['svgai.unlimited.mode_exact_hint']()
                    : m['svgai.unlimited.mode_natural_hint']()}
                </span>
              </label>
            ))}
          </fieldset>

          {running ? (
            <div className="us-progress" role="status" aria-live="polite">
              <LoaderCircle size={18} className="us-spin" aria-hidden="true" />
              <span>
                {phase.tokens > 0
                  ? m['svgai.unlimited.progress_drawing']({
                      tokens: phase.tokens.toLocaleString('en-US'),
                    })
                  : m['svgai.unlimited.progress_reading']()}
              </span>
              <span className="us-progress-time">
                {formatSeconds(now - phase.started)}
              </span>
              <button
                type="button"
                className="us-button us-button--ghost"
                onClick={() => abortRef.current?.abort()}
              >
                <Square size={14} aria-hidden="true" />
                {m['svgai.unlimited.stop']()}
              </button>
            </div>
          ) : (
            <div className="us-actions">
              <button
                type="button"
                className="us-button us-button--primary"
                disabled={!image || !ready}
                onClick={() => void generate()}
              >
                {m['svgai.unlimited.generate']()}
                <ArrowRight size={16} aria-hidden="true" />
              </button>
              {status.data && (
                <span className="us-cost">
                  {ready
                    ? m['svgai.unlimited.cost']({
                        credits: status.data.credits,
                      })
                    : m['svgai.unlimited.not_ready']()}
                </span>
              )}
            </div>
          )}

          {phase.name === 'error' && (
            <p className="us-error" role="alert">
              {phase.message}{' '}
              {phase.action === 'sign-in' && (
                <Link href="/sign-in?callbackUrl=%2Funlimited-svg">
                  {m['svgai.unlimited.sign_in']()}
                </Link>
              )}
              {phase.action === 'pricing' && (
                <Link href="/pricing#pricing">
                  {m['svgai.unlimited.see_plans']()}
                </Link>
              )}
            </p>
          )}
          <p className="us-note">{m['svgai.unlimited.time_note']()}</p>
        </>
      )}
    </div>
  );
}
