import { createFileRoute } from '@tanstack/react-router';
import { svgViewer } from '@/server/svg-previews';
import {
  hasRunningUnlimitedTask,
  parseUnlimitedSvgInput,
  releaseStaleUnlimitedTasks,
  reserveUnlimitedSvg,
  streamUnlimitedSvg,
  unlimitedTaskId,
} from '@/server/unlimited-svg';

import { unlimitedSvgCredentials } from '@/core/ai/unlimited-svg';
import { envConfigs } from '@/config';
import { UNLIMITED_SVG_CREDITS } from '@/config/generation';
import { TaskBillingError } from '@/modules/ai-tasks/service';
import { getAllConfigs } from '@/modules/config/service';
import { enforceMinIntervalRateLimit } from '@/lib/rate-limit';
import { readRequestBytes } from '@/lib/request-body';
import { isSameOriginRequest } from '@/lib/request-security';
import { respData, respErr } from '@/lib/resp';
import { m } from '@/paraglide/messages.js';

async function GET({ request }: { request: Request }) {
  const limited = enforceMinIntervalRateLimit(request, {
    intervalMs: 500,
    keyPrefix: 'svg-unlimited-status-ip',
  });
  if (limited) return limited;
  return respData(
    {
      ready: !!unlimitedSvgCredentials(await getAllConfigs()),
      credits: UNLIMITED_SVG_CREDITS,
    },
    { headers: { 'cache-control': 'no-store' } }
  );
}

async function POST({ request }: { request: Request }) {
  const limited = enforceMinIntervalRateLimit(request, {
    intervalMs: 3000,
    keyPrefix: 'svg-unlimited-ip',
  });
  if (limited) return limited;
  if (!isSameOriginRequest(request, envConfigs.app_url))
    return respErr(m['svgai.api.not_allowed'](), { status: 403 });
  try {
    const viewer = await svgViewer(request);
    if (!viewer.userId)
      return respErr(m['svgai.unlimited.sign_in_required'](), { status: 401 });
    if (!viewer.paidOrderId)
      return respErr(m['svgai.trial.payment_required'](), { status: 402 });
    const userLimited = enforceMinIntervalRateLimit(request, {
      intervalMs: 5000,
      keyPrefix: 'svg-unlimited-user',
      extraKey: viewer.userId,
    });
    if (userLimited) return userLimited;
    const credentials = unlimitedSvgCredentials(await getAllConfigs());
    if (!credentials)
      return respErr(m['svgai.unlimited.unavailable'](), { status: 503 });
    let input;
    try {
      input = parseUnlimitedSvgInput(
        JSON.parse(
          new TextDecoder().decode(await readRequestBytes(request, 8_500_000))
        )
      );
    } catch {
      return respErr(m['svgai.api.invalid_input'](), { status: 400 });
    }
    const id = await unlimitedTaskId(viewer.userId, input.requestId);
    await releaseStaleUnlimitedTasks(viewer.userId, id);
    // One drawing per account at a time: each run holds a GPU for minutes.
    if (await hasRunningUnlimitedTask(viewer.userId, id))
      return respErr(m['svgai.unlimited.busy'](), { status: 429 });
    const task = await reserveUnlimitedSvg({
      id,
      userId: viewer.userId,
      paidOrderId: viewer.paidOrderId,
      input,
    });
    return streamUnlimitedSvg(task, input, credentials);
  } catch (error) {
    return respErr(
      error instanceof TaskBillingError
        ? error.code === 'insufficient_credits'
          ? m['svgai.api.insufficient_credits']()
          : error.code === 'request_conflict'
            ? m['svgai.api.request_conflict']()
            : m['svgai.trial.payment_required']()
        : m['svgai.api.temporarily_unavailable'](),
      {
        status:
          error instanceof TaskBillingError
            ? error.code === 'request_conflict'
              ? 409
              : 402
            : 503,
      }
    );
  }
}

export const Route = createFileRoute('/api/svg/unlimited')({
  server: { handlers: { GET, POST } },
});
