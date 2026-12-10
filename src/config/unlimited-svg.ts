import type { Setting, SettingGroup } from '@/modules/config/settings';
import type { TestSpec } from '@/modules/config/settings-test-specs';

/**
 * Baidu's open-source Unlimited-SVG model (MIT), served by an
 * OpenAI-compatible endpoint such as the `vllm serve baidu/Unlimited-SVG`
 * deployment from the model card. The model needs an NVIDIA GPU, so this app
 * only calls a server the admin runs or rents.
 */
export const UNLIMITED_SVG_DEFAULT_MODEL = 'Unlimited-SVG';
export const UNLIMITED_SVG_PROMPT = '<image> SVG:';
/** The model card's input: the long edge padded onto a gray square. */
export const UNLIMITED_SVG_INPUT_EDGE = 2048;
export const UNLIMITED_SVG_MAX_TOKENS = 30_000;
/** Model card: low temperature for exact detail, higher for photos. */
export const UNLIMITED_SVG_MODES = {
  exact: 0,
  natural: 0.6,
} as const;
export type UnlimitedSvgMode = keyof typeof UNLIMITED_SVG_MODES;

export const unlimitedSvgSettingGroup = {
  name: 'unlimited_svg',
  title: 'Unlimited-SVG',
  description:
    'OpenAI-compatible endpoint serving baidu/Unlimited-SVG (for example vLLM)',
  tab: 'ai',
} satisfies SettingGroup;

export const unlimitedSvgSettings = [
  {
    name: 'unlimited_svg_base_url',
    title: 'Base URL',
    type: 'text',
    placeholder: 'https://your-gpu-host.example.com/v1',
    group: 'unlimited_svg',
    tab: 'ai',
  },
  {
    name: 'unlimited_svg_api_key',
    title: 'API Key',
    type: 'password',
    placeholder: 'Bearer token for the endpoint (optional for open servers)',
    group: 'unlimited_svg',
    tab: 'ai',
  },
  {
    name: 'unlimited_svg_model',
    title: 'Served model name',
    type: 'text',
    placeholder: UNLIMITED_SVG_DEFAULT_MODEL,
    defaultValue: UNLIMITED_SVG_DEFAULT_MODEL,
    group: 'unlimited_svg',
    tab: 'ai',
  },
] satisfies Setting[];

// Lists the endpoint's models and checks the served name; no GPU work.
export const unlimitedSvgTestSpec = {
  group: 'unlimited_svg',
  fields: [],
} satisfies TestSpec;

/** HTTPS origin plus optional path, always ending in /v1. */
export function normalizeUnlimitedSvgBaseUrl(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return '';
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    throw new Error('Unlimited-SVG Base URL must be a valid URL.');
  }
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if (
    !(url.protocol === 'https:' || (local && url.protocol === 'http:')) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  )
    throw new Error(
      'Unlimited-SVG Base URL must use https without credentials, query or fragment.'
    );
  const path = url.pathname.replace(/\/+$/, '');
  return `${url.origin}${path.endsWith('/v1') ? path : `${path}/v1`}`;
}

export function normalizeUnlimitedSvgConfigs(
  values: Record<string, string>
): Record<string, string> {
  const result = { ...values };
  if (typeof values.unlimited_svg_base_url === 'string')
    result.unlimited_svg_base_url = normalizeUnlimitedSvgBaseUrl(
      values.unlimited_svg_base_url
    );
  if (typeof values.unlimited_svg_model === 'string') {
    const model = values.unlimited_svg_model.trim();
    if (model && !/^[\w./:-]{1,128}$/.test(model))
      throw new Error('Unlimited-SVG model name has invalid characters.');
    result.unlimited_svg_model = model;
  }
  if (
    typeof values.unlimited_svg_api_key === 'string' &&
    !values.unlimited_svg_api_key.startsWith('••')
  ) {
    const key = values.unlimited_svg_api_key.trim();
    if (key.length > 4096 || /\s/.test(key))
      throw new Error('Unlimited-SVG API Key must not contain spaces.');
    result.unlimited_svg_api_key = key;
  }
  return result;
}
