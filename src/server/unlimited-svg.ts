import { and, eq, lt, ne, sql } from 'drizzle-orm';

import {
  runUnlimitedSvg,
  UnlimitedSvgError,
  type UnlimitedSvgCredentials,
} from '@/core/ai/unlimited-svg';
import { db } from '@/core/db';
import { aiTask } from '@/config/db/schema';
import {
  UNLIMITED_SVG_CREDITS,
  UNLIMITED_SVG_PROVIDER,
  UNLIMITED_SVG_STALE_MS,
  UNLIMITED_SVG_TASK_MODEL,
} from '@/config/generation';
import {
  UNLIMITED_SVG_INPUT_EDGE,
  UNLIMITED_SVG_MODES,
  type UnlimitedSvgMode,
} from '@/config/unlimited-svg';
import {
  reserveGeneration,
  settleGeneration,
} from '@/modules/ai-tasks/service';
import { getSvgStats, inspectRaster, sanitizeSvg } from '@/lib/svg-vectorizer';
import { svgIdentityHash } from '@/lib/svg-visitor';

import { archivedTaskSvg } from './svg-archive';

type Task = typeof aiTask.$inferSelect;

export interface UnlimitedSvgInput {
  requestId: string;
  /** Base64 JPEG or PNG, already padded to the model's square input. */
  image: string;
  mime: 'image/jpeg' | 'image/png';
  mode: UnlimitedSvgMode;
}

export function parseUnlimitedSvgInput(raw: unknown): UnlimitedSvgInput {
  if (!raw || typeof raw !== 'object') throw new Error('invalid_input');
  const input = raw as Record<string, unknown>;
  if (
    typeof input.requestId !== 'string' ||
    !/^[a-f0-9-]{36}$/i.test(input.requestId) ||
    typeof input.image !== 'string' ||
    input.image.length > 8_000_000 ||
    !/^[A-Za-z0-9+/]+={0,2}$/.test(input.image) ||
    typeof input.mode !== 'string' ||
    !Object.hasOwn(UNLIMITED_SVG_MODES, input.mode)
  )
    throw new Error('invalid_input');
  const info = inspectRaster(
    new Uint8Array(Buffer.from(input.image.slice(0, 200_000), 'base64'))
  );
  if (
    (info.type !== 'image/jpeg' && info.type !== 'image/png') ||
    info.width !== UNLIMITED_SVG_INPUT_EDGE ||
    info.height !== UNLIMITED_SVG_INPUT_EDGE
  )
    throw new Error('invalid_input');
  return {
    requestId: input.requestId,
    image: input.image,
    mime: info.type,
    mode: input.mode as UnlimitedSvgMode,
  };
}

const DROPPED_ELEMENTS =
  /<(title|desc|metadata|style|filter|mask|pattern)\b[^>]*?(?:\/>|>[\s\S]*?<\/\1\s*>)/gi;
const STYLE_PROPERTIES = new Set([
  'fill',
  'stroke',
  'stroke-width',
  'stroke-linecap',
  'stroke-linejoin',
  'opacity',
  'fill-opacity',
  'stroke-opacity',
  'fill-rule',
  'font-size',
  'font-family',
  'font-weight',
  'text-anchor',
  'stop-color',
  'stop-opacity',
]);

/**
 * Bring model output into the shared safe dialect: drop decorative elements
 * the dialect has no use for, and turn simple inline styles into attributes.
 * The result still goes through sanitizeSvg, which fails closed.
 */
export function normalizeModelSvg(raw: string): string {
  const withoutExtras = raw
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(DROPPED_ELEMENTS, '');
  const svg = withoutExtras.replace(
    /<([A-Za-z][\w]*)\b([^>]*?)\sstyle\s*=\s*"([^"]*)"([^>]*?)(\/?)>/g,
    (_, tag: string, before: string, style: string, after: string, end) => {
      const present = new Set(
        [...`${before} ${after}`.matchAll(/([\w:-]+)\s*=/g)].map((m) => m[1])
      );
      const extra = style
        .split(';')
        .map((rule) => rule.split(':').map((part) => part.trim()))
        .filter(
          ([name, value]) =>
            name &&
            value &&
            STYLE_PROPERTIES.has(name) &&
            !present.has(name) &&
            !/[<>"&`]/.test(value)
        )
        .map(([name, value]) => ` ${name}="${value.replace(/'/g, '')}"`)
        .join('');
      return `<${tag}${before}${after}${extra}${end}>`;
    }
  );
  const clean = sanitizeSvg(svg);
  const stats = getSvgStats(clean);
  if (
    !stats.paths &&
    !/<(?:rect|circle|ellipse|polygon|polyline|line|text)\b/.test(clean)
  )
    throw new Error('invalid_svg');
  return clean;
}

/** Refund this user's runs that never settled (worker crash, deploy). */
export async function releaseStaleUnlimitedTasks(
  userId: string,
  exceptId: string
) {
  const stale = await db()
    .select({ id: aiTask.id })
    .from(aiTask)
    .where(
      and(
        eq(aiTask.userId, userId),
        eq(aiTask.provider, UNLIMITED_SVG_PROVIDER),
        eq(aiTask.status, 'pending'),
        ne(aiTask.id, exceptId),
        lt(aiTask.createdAt, new Date(Date.now() - UNLIMITED_SVG_STALE_MS))
      )
    )
    .limit(5);
  for (const task of stale)
    await settleGeneration({
      taskId: task.id,
      credits: 0,
      failed: true,
      result: { reason: 'abandoned' },
    }).catch(() => undefined);
}

/** True while another run of this user is still in flight. */
export async function hasRunningUnlimitedTask(
  userId: string,
  exceptId: string
) {
  const [row] = await db()
    .select({ count: sql<number>`count(*)` })
    .from(aiTask)
    .where(
      and(
        eq(aiTask.userId, userId),
        eq(aiTask.provider, UNLIMITED_SVG_PROVIDER),
        eq(aiTask.status, 'pending'),
        ne(aiTask.id, exceptId)
      )
    );
  return Number(row?.count ?? 0) > 0;
}

export async function unlimitedTaskId(userId: string, requestId: string) {
  return 'unlimited_' + (await svgIdentityHash(`${userId}:${requestId}`));
}

export async function reserveUnlimitedSvg(params: {
  id: string;
  userId: string;
  paidOrderId: string;
  input: UnlimitedSvgInput;
}) {
  return reserveGeneration({
    id: params.id,
    userId: params.userId,
    paidOrderId: params.paidOrderId,
    provider: UNLIMITED_SVG_PROVIDER,
    model: UNLIMITED_SVG_TASK_MODEL,
    prompt: '',
    options: JSON.stringify({
      imageHash: await svgIdentityHash(params.input.image),
      mode: params.input.mode,
    }),
    credits: UNLIMITED_SVG_CREDITS,
  });
}

export type UnlimitedSvgEvent =
  | { type: 'progress'; tokens: number }
  | {
      type: 'done';
      taskId: string;
      status: 'succeeded' | 'failed';
      credits: number;
      svg?: string;
      reason?: string;
    };

async function finished(task: Task): Promise<UnlimitedSvgEvent> {
  if (task.status === 'success')
    return {
      type: 'done',
      taskId: task.id,
      status: 'succeeded',
      credits: task.costCredits,
      svg: await archivedTaskSvg(task),
    };
  let reason: string | undefined;
  try {
    reason = JSON.parse(task.taskResult || '{}').reason;
  } catch {
    /* Older rows may hold no reason. */
  }
  return {
    type: 'done',
    taskId: task.id,
    status: 'failed',
    credits: 0,
    reason,
  };
}

/**
 * Runs a reserved task and streams NDJSON events. Credits stay reserved
 * while the model draws; success charges them, any failure returns them.
 */
export function streamUnlimitedSvg(
  task: Task,
  input: UnlimitedSvgInput,
  credentials: UnlimitedSvgCredentials
): Response {
  const encoder = new TextEncoder();
  const abort = new AbortController();
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: UnlimitedSvgEvent) => {
        try {
          controller.enqueue(encoder.encode(JSON.stringify(event) + '\n'));
        } catch {
          /* The browser left; settlement below still runs. */
        }
      };
      const settleFailed = async (reason: string) =>
        send(
          await finished(
            await settleGeneration({
              taskId: task.id,
              credits: 0,
              failed: true,
              result: { reason },
            })
          )
        );
      try {
        if (task.status === 'success' || task.status === 'failed') {
          send(await finished(task));
          return;
        }
        let lastSent = 0;
        // Tell the browser the run started before the model's first token.
        send({ type: 'progress', tokens: 0 });
        // Heartbeat keeps proxies from closing a quiet connection during prefill.
        const heartbeat = setInterval(
          () => send({ type: 'progress', tokens: lastSent }),
          10_000
        );
        let raw: string;
        try {
          raw = await runUnlimitedSvg(credentials, {
            imageDataUrl: `data:${input.mime};base64,${input.image}`,
            temperature: UNLIMITED_SVG_MODES[input.mode],
            signal: abort.signal,
            onProgress: (tokens) => {
              if (tokens - lastSent >= 40) {
                lastSent = tokens;
                send({ type: 'progress', tokens });
              }
            },
          });
        } finally {
          clearInterval(heartbeat);
        }
        let svg: string;
        try {
          svg = normalizeModelSvg(raw);
        } catch {
          await settleFailed('invalid_output');
          return;
        }
        send(
          await finished(
            await settleGeneration({
              taskId: task.id,
              credits: UNLIMITED_SVG_CREDITS,
              failed: false,
              result: { svg },
            })
          )
        );
      } catch (error) {
        const reason =
          error instanceof UnlimitedSvgError ? error.reason : 'unavailable';
        await settleFailed(reason).catch(() => undefined);
      } finally {
        try {
          controller.close();
        } catch {
          /* Already closed by a cancel. */
        }
      }
    },
    cancel() {
      // Stop the GPU work; the failed run is refunded in start().
      abort.abort();
    },
  });
  return new Response(body, {
    headers: {
      'content-type': 'application/x-ndjson; charset=utf-8',
      'cache-control': 'no-store',
      'x-accel-buffering': 'no',
    },
  });
}
