import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  SvgAvailability,
  SvgGenerationResult,
} from '@/types/svg-generator';

import { useSession } from '@/core/auth/client';
import { ApiError, apiGet, apiPost } from '@/lib/api-client';
import { prepareImagePng } from '@/lib/svg-vectorizer';

export type CharacterSource = { image: File } | { prompt: string };
export type GenerationProblem =
  | 'payment_required'
  | 'credits'
  | 'top_up'
  | 'unavailable'
  | 'processing'
  | 'failed'
  | 'connection';

export class CharacterGenerationError extends Error {
  constructor(public problem: GenerationProblem) {
    super(problem);
  }
}

const POLL_MS = 3500;
const WAIT_MS = 5 * 60_000;
const COLORS = 16;
/** A clear neck and an empty background make the head easy to cut out. */
const POSE =
  'One cartoon character, full body, standing, seen from the front, with a large head clearly separated from the shoulders. Nothing overlaps the head. Empty transparent background, no ground and no text. The character: ';

interface Pending {
  fingerprint: string;
  requestId: string;
  taskId?: string;
}

const storageKey = (owner: string) => `svgai-animate-task-${owner}`;
// Kept in memory too, for browsers that block storage.
const memory = new Map<string, Pending>();

function readPending(owner: string): Pending | null {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey(owner)) ?? 'null');
    if (
      typeof saved?.fingerprint === 'string' &&
      /^[a-f0-9-]{36}$/i.test(saved.requestId)
    )
      return saved;
  } catch {
    /* Optional storage. */
  }
  return memory.get(owner) ?? null;
}

function writePending(owner: string, pending: Pending | null) {
  if (pending) memory.set(owner, pending);
  else memory.delete(owner);
  try {
    if (pending)
      localStorage.setItem(storageKey(owner), JSON.stringify(pending));
    else localStorage.removeItem(storageKey(owner));
  } catch {
    /* Optional storage. */
  }
}

async function hash(text: string) {
  const bytes = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(text)
  );
  return Array.from(new Uint8Array(bytes), (b) =>
    b.toString(16).padStart(2, '0')
  ).join('');
}

const statusOf = (error: unknown) =>
  error instanceof ApiError ? (error.status ?? 0) : 0;

/**
 * Paid character artwork for the animation studio, over the same endpoints as
 * the main generator. The server checks payment, reserves credits and returns
 * them when a run fails. Repeating a request reuses its ID, so a lost
 * connection never charges twice.
 */
export function useCharacterGeneration() {
  const { data: session } = useSession();
  const queryClient = useQueryClient();
  const owner = session?.user.id;
  const [generating, setGenerating] = useState(false);
  const availability = useQuery({
    queryKey: ['svg-generation-availability', owner],
    queryFn: () => apiGet<SvgAvailability>('/api/svg/generate'),
    staleTime: 60_000,
    retry: 1,
  });

  /** Asks the server again before saying no: a plan may just have been bought. */
  async function checkPaid() {
    if (availability.data?.paid) return true;
    const { data, isError } = await availability.refetch();
    if (isError || !data) throw new CharacterGenerationError('connection');
    return data.paid;
  }

  async function finish(
    user: string,
    pending: Pending,
    first?: SvgGenerationResult
  ) {
    const url = `/api/svg/generate?taskId=${encodeURIComponent(pending.taskId!)}`;
    const deadline = Date.now() + WAIT_MS;
    let result = first;
    while (!result || result.status === 'processing') {
      if (Date.now() > deadline)
        throw new CharacterGenerationError('processing');
      if (result) await new Promise((r) => setTimeout(r, POLL_MS));
      try {
        result = await apiGet<SvgGenerationResult>(url);
      } catch (error) {
        const status = statusOf(error);
        if (status === 404) {
          writePending(user, null);
          throw new CharacterGenerationError('failed');
        }
        if (status === 401 || status === 402)
          throw new CharacterGenerationError('payment_required');
        // Anything else is a hiccup; the task keeps running on the server.
        await new Promise((r) => setTimeout(r, POLL_MS));
      }
    }
    // The drawing exists and waits for more credits, so keep its ID.
    if (result.status === 'awaiting_credits')
      throw new CharacterGenerationError('top_up');
    writePending(user, null);
    if (result.status !== 'succeeded' || !result.svg)
      throw new CharacterGenerationError('failed');
    return { svg: result.svg, credits: result.credits };
  }

  async function run<T>(work: () => Promise<T>) {
    setGenerating(true);
    try {
      return await work();
    } catch (error) {
      throw error instanceof CharacterGenerationError
        ? error
        : new CharacterGenerationError('connection');
    } finally {
      setGenerating(false);
      for (const key of [
        'svg-generation-availability',
        'user-credits',
        'credits',
      ])
        void queryClient.invalidateQueries({ queryKey: [key] });
    }
  }

  const generate = (source: CharacterSource) =>
    run(async () => {
      if (!(await checkPaid()) || !owner)
        throw new CharacterGenerationError('payment_required');
      const body =
        'image' in source
          ? {
              image: await prepareImagePng(source.image),
              colors: COLORS,
              removeBackground: true,
              method: 'ai',
            }
          : {
              prompt: POSE + source.prompt,
              style: 'illustration',
              aspect: '1:1',
            };
      const fingerprint = await hash(JSON.stringify(body));
      let pending = readPending(owner);
      if (pending?.fingerprint !== fingerprint)
        pending = { fingerprint, requestId: crypto.randomUUID() };
      if (pending.taskId) return finish(owner, pending);
      writePending(owner, pending);
      let first: SvgGenerationResult;
      try {
        first = await apiPost<SvgGenerationResult>(
          'image' in source ? '/api/svg/image' : '/api/svg/generate',
          { ...body, requestId: pending.requestId }
        );
      } catch (error) {
        const status = statusOf(error);
        if ([400, 401, 402, 403, 409].includes(status))
          writePending(owner, null);
        // The plan was checked above, so a 402 here means too few credits.
        if (status === 402) throw new CharacterGenerationError('credits');
        if (status === 401)
          throw new CharacterGenerationError('payment_required');
        if (status === 503) throw new CharacterGenerationError('unavailable');
        throw error;
      }
      pending = { ...pending, taskId: first.taskId };
      writePending(owner, pending);
      return finish(owner, pending, first);
    });

  /** A drawing that was still running when the page was closed. */
  const resume = () => {
    const pending = owner ? readPending(owner) : null;
    return pending?.taskId ? run(() => finish(owner!, pending)) : null;
  };

  return {
    owner,
    generating,
    generate,
    resume,
    checkPaid,
    paid: availability.data?.paid ?? false,
    /** False only when the server said so. */
    imageReady: availability.data?.imageEdit !== false,
    textReady: availability.data?.ready !== false,
  };
}
