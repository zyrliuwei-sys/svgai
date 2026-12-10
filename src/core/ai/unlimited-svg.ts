import {
  normalizeUnlimitedSvgBaseUrl,
  UNLIMITED_SVG_DEFAULT_MODEL,
  UNLIMITED_SVG_MAX_TOKENS,
  UNLIMITED_SVG_PROMPT,
} from '@/config/unlimited-svg';

export class UnlimitedSvgError extends Error {
  constructor(
    public readonly reason:
      'unavailable' | 'rejected' | 'timeout' | 'incomplete' | 'aborted'
  ) {
    super('The Unlimited-SVG service could not complete this request.');
    this.name = 'UnlimitedSvgError';
  }
}

export interface UnlimitedSvgCredentials {
  baseUrl: string;
  apiKey: string;
  model: string;
}

export function unlimitedSvgCredentials(
  configs: Record<string, string | undefined>
): UnlimitedSvgCredentials | undefined {
  try {
    const baseUrl = normalizeUnlimitedSvgBaseUrl(
      configs.unlimited_svg_base_url || ''
    );
    if (!baseUrl) return undefined;
    const apiKey = configs.unlimited_svg_api_key?.trim() || '';
    if (apiKey.startsWith('••')) return undefined;
    return {
      baseUrl,
      apiKey,
      model: configs.unlimited_svg_model?.trim() || UNLIMITED_SVG_DEFAULT_MODEL,
    };
  } catch {
    return undefined;
  }
}

function headers(credentials: UnlimitedSvgCredentials) {
  return {
    'Content-Type': 'application/json',
    ...(credentials.apiKey
      ? { Authorization: `Bearer ${credentials.apiKey}` }
      : {}),
  };
}

/** The first complete <svg>…</svg> in the model text, as the model card does. */
export function extractSvg(raw: string): string | undefined {
  return raw.match(/<svg\b[\s\S]*?<\/svg>/)?.[0];
}

/**
 * Streams one image through the model. Progress reports the number of
 * streamed chunks (about one token each). Deltas never leave the server, so a
 * caller that disconnects early gets no partial artwork.
 */
export async function runUnlimitedSvg(
  credentials: UnlimitedSvgCredentials,
  params: {
    imageDataUrl: string;
    temperature: number;
    signal?: AbortSignal;
    onProgress?: (tokens: number) => void;
    /** Abort when no chunk arrives for this long. */
    idleMs?: number;
    totalMs?: number;
  }
): Promise<string> {
  const controller = new AbortController();
  const abort = () => controller.abort();
  params.signal?.addEventListener('abort', abort, { once: true });
  const total = setTimeout(abort, params.totalMs ?? 15 * 60_000);
  let idle = setTimeout(abort, params.idleMs ?? 120_000);
  let timedOut = false;
  const markTimeout = () => {
    timedOut = !params.signal?.aborted;
  };
  controller.signal.addEventListener('abort', markTimeout, { once: true });
  try {
    let response: Response;
    try {
      response = await fetch(`${credentials.baseUrl}/chat/completions`, {
        method: 'POST',
        redirect: 'manual',
        signal: controller.signal,
        headers: headers(credentials),
        body: JSON.stringify({
          model: credentials.model,
          stream: true,
          temperature: params.temperature,
          top_p: 1,
          top_k: 0,
          repetition_penalty: 1,
          max_tokens: UNLIMITED_SVG_MAX_TOKENS,
          messages: [
            {
              role: 'user',
              content: [
                { type: 'image_url', image_url: { url: params.imageDataUrl } },
                { type: 'text', text: UNLIMITED_SVG_PROMPT },
              ],
            },
          ],
        }),
      });
    } catch {
      throw new UnlimitedSvgError(
        params.signal?.aborted
          ? 'aborted'
          : timedOut
            ? 'timeout'
            : 'unavailable'
      );
    }
    if (!response.ok || !response.body) {
      await response.body?.cancel();
      throw new UnlimitedSvgError(
        [400, 413, 422].includes(response.status) ? 'rejected' : 'unavailable'
      );
    }
    const reader = response.body
      .pipeThrough(new TextDecoderStream())
      .getReader();
    let buffer = '';
    let text = '';
    let tokens = 0;
    let finished = false;
    try {
      while (!finished) {
        const { done, value } = await reader.read();
        if (done) break;
        clearTimeout(idle);
        idle = setTimeout(abort, params.idleMs ?? 120_000);
        buffer += value;
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';
        for (const line of lines) {
          const data = line.trim().replace(/^data:\s*/, '');
          if (!line.trim().startsWith('data:') || !data) continue;
          if (data === '[DONE]') {
            finished = true;
            break;
          }
          let chunk: {
            choices?: { delta?: { content?: unknown } }[];
          };
          try {
            chunk = JSON.parse(data);
          } catch {
            continue;
          }
          const delta = chunk.choices?.[0]?.delta?.content;
          if (typeof delta === 'string' && delta) {
            text += delta;
            tokens++;
            if (text.length > 2_000_000)
              throw new UnlimitedSvgError('incomplete');
            params.onProgress?.(tokens);
          }
        }
      }
    } catch (error) {
      if (error instanceof UnlimitedSvgError) throw error;
      throw new UnlimitedSvgError(
        params.signal?.aborted
          ? 'aborted'
          : timedOut
            ? 'timeout'
            : 'unavailable'
      );
    } finally {
      await reader.cancel().catch(() => undefined);
    }
    const svg = extractSvg(text);
    if (!svg) throw new UnlimitedSvgError('incomplete');
    return svg;
  } finally {
    clearTimeout(total);
    clearTimeout(idle);
    params.signal?.removeEventListener('abort', abort);
  }
}

/** Admin settings check: the endpoint answers and serves the configured model. */
export async function testUnlimitedSvgConnection(
  configs: Record<string, string>
) {
  const credentials = unlimitedSvgCredentials(configs);
  if (!credentials)
    return { success: false, message: 'Set a valid HTTPS Base URL first.' };
  try {
    const response = await fetch(`${credentials.baseUrl}/models`, {
      redirect: 'manual',
      signal: AbortSignal.timeout(15_000),
      headers: headers(credentials),
    });
    if (!response.ok) {
      await response.body?.cancel();
      return {
        success: false,
        message: `The endpoint answered with HTTP ${response.status}.`,
      };
    }
    const data = (await response.json()) as { data?: { id?: unknown }[] };
    const ids = (data.data ?? [])
      .map((item) => item.id)
      .filter((id): id is string => typeof id === 'string');
    return ids.includes(credentials.model)
      ? {
          success: true,
          message: `Connected. Serving ${credentials.model}.`,
        }
      : {
          success: false,
          message: `Connected, but the endpoint does not list "${credentials.model}".`,
          details: { models: ids.slice(0, 10).join(', ') },
        };
  } catch {
    return { success: false, message: 'Could not reach the endpoint.' };
  }
}
