import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { eq } from 'drizzle-orm';

const directory = await mkdtemp(join(tmpdir(), 'svgai-unlimited-'));
Object.assign(process.env, {
  DATABASE_PROVIDER: 'sqlite',
  DATABASE_URL: `file:${directory}/test.db`,
  AUTH_SECRET: 'isolated-test-secret-for-unlimited-svg',
  VITE_APP_URL: 'https://svg.example.test',
  NODE_ENV: 'test',
});
execFileSync(
  process.execPath,
  [
    'node_modules/drizzle-kit/bin.cjs',
    'push',
    '--dialect=sqlite',
    '--schema=./src/config/db/schema.sqlite.ts',
    `--url=${process.env.DATABASE_URL}`,
    '--force',
  ],
  { stdio: 'pipe', env: process.env }
);
const { db } = await import('../src/core/db');
const { aiTask, order, user } = await import('../src/config/db/schema');
const { getBalance, grant } = await import('../src/modules/credits/service');
const { setAtomicModeForTests } = await import('../src/core/db/atomic');
const {
  hasRunningUnlimitedTask,
  normalizeModelSvg,
  parseUnlimitedSvgInput,
  releaseStaleUnlimitedTasks,
  reserveUnlimitedSvg,
  streamUnlimitedSvg,
  unlimitedTaskId,
} = await import('../src/server/unlimited-svg');
const { normalizeUnlimitedSvgBaseUrl } =
  await import('../src/config/unlimited-svg');
const { unlimitedSvgCredentials } =
  await import('../src/core/ai/unlimited-svg');
const { UNLIMITED_SVG_CREDITS } = await import('../src/config/generation');
setAtomicModeForTests('batch');
const realFetch = globalThis.fetch;
after(async () => {
  globalThis.fetch = realFetch;
  await rm(directory, { recursive: true, force: true });
});

/** Smallest PNG header that reports 2048 × 2048 (only the header is read). */
function pngHeader(width = 2048, height = 2048) {
  const bytes = Buffer.alloc(33);
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]).copy(bytes);
  bytes.writeUInt32BE(13, 8);
  bytes.write('IHDR', 12, 'ascii');
  bytes.writeUInt32BE(width, 16);
  bytes.writeUInt32BE(height, 20);
  return bytes.toString('base64');
}

const SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><clipPath id="c"><circle cx="50" cy="50" r="40"/></clipPath></defs><g id="bg" clip-path="url(#c)"><path fill="#dce5ff" d="M0 0H100V100H0Z"/></g><text x="10" y="90" font-size="8">Q4 &amp; growth</text></svg>';

function sse(chunks: string[]) {
  const body =
    chunks
      .map(
        (c) =>
          `data: ${JSON.stringify({ choices: [{ delta: { content: c } }] })}\n\n`
      )
      .join('') + 'data: [DONE]\n\n';
  return new Response(body, {
    headers: { 'content-type': 'text/event-stream' },
  });
}

let count = 0;
async function fixture(balance = 1000) {
  const userId = `unlimited-${++count}`;
  await db()
    .insert(user)
    .values({ id: userId, email: `${userId}@example.test`, name: 'Test' });
  if (balance) await grant({ userId, credits: balance });
  const paidOrderId = `order-${userId}`;
  await db().insert(order).values({
    id: paidOrderId,
    orderNo: paidOrderId,
    userId,
    status: 'paid',
    amount: 700,
    currency: 'usd',
    productId: 'starter_monthly',
    paymentProvider: 'test',
    checkoutInfo: '{}',
  });
  const input = parseUnlimitedSvgInput({
    requestId: crypto.randomUUID(),
    image: pngHeader(),
    mode: 'exact',
  });
  const id = await unlimitedTaskId(userId, input.requestId);
  return { userId, paidOrderId, input, id };
}

const credentials = {
  baseUrl: 'https://gpu.example.test/v1',
  apiKey: 'test-key',
  model: 'Unlimited-SVG',
};

async function readEvents(response: Response) {
  const text = await response.text();
  return text
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

test('input must be a 2048 square PNG/JPEG with a known mode', () => {
  assert.equal(
    parseUnlimitedSvgInput({
      requestId: crypto.randomUUID(),
      image: pngHeader(),
      mode: 'natural',
    }).mode,
    'natural'
  );
  for (const bad of [
    { requestId: 'x', image: pngHeader(), mode: 'exact' },
    {
      requestId: crypto.randomUUID(),
      image: pngHeader(1024, 1024),
      mode: 'exact',
    },
    { requestId: crypto.randomUUID(), image: pngHeader(), mode: 'hot' },
    { requestId: crypto.randomUUID(), image: 'not base64!', mode: 'exact' },
  ])
    assert.throws(() => parseUnlimitedSvgInput(bad));
});

test('endpoint settings require https (or localhost) and normalize to /v1', () => {
  assert.equal(
    normalizeUnlimitedSvgBaseUrl('https://gpu.example.com'),
    'https://gpu.example.com/v1'
  );
  assert.equal(
    normalizeUnlimitedSvgBaseUrl('http://127.0.0.1:10000/v1/'),
    'http://127.0.0.1:10000/v1'
  );
  for (const bad of [
    'http://gpu.example.com',
    'https://user:pass@gpu.example.com',
    'https://gpu.example.com/v1?x=1',
  ])
    assert.throws(() => normalizeUnlimitedSvgBaseUrl(bad));
  assert.equal(unlimitedSvgCredentials({}), undefined);
  assert.equal(
    unlimitedSvgCredentials({ unlimited_svg_base_url: 'http://evil.test' }),
    undefined
  );
});

test('model output keeps local structure and text but loses active content', () => {
  const clean = normalizeModelSvg(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><title>x</title><style>*{}</style><rect width="10" height="10" style="fill:#ff0000;cursor:url(http://x)" onclick="alert(1)"/><circle r="2" fill="url(http://evil/#a)"/></svg>`
  );
  assert.match(clean, /<rect width="10" height="10" fill="#ff0000"\/>/);
  assert.doesNotMatch(clean, /style|onclick|title|evil|url\(http/);
  assert.match(normalizeModelSvg(SVG), /clip-path="url\(#c\)"/);
  assert.match(normalizeModelSvg(SVG), /<text[^>]*>Q4 &amp; growth<\/text>/);
  assert.throws(() =>
    normalizeModelSvg(
      '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'
    )
  );
  assert.throws(() =>
    normalizeModelSvg(
      '<svg xmlns="http://www.w3.org/2000/svg"><text><a/></text></svg>'
    )
  );
});

test('a finished drawing charges once; the stream reports progress and the SVG', async () => {
  const { userId, paidOrderId, input, id } = await fixture();
  let sent: any;
  globalThis.fetch = (async (url, init) => {
    assert.equal(String(url), 'https://gpu.example.test/v1/chat/completions');
    assert.equal(
      new Headers(init?.headers).get('Authorization'),
      'Bearer test-key'
    );
    sent = JSON.parse(String(init?.body));
    return sse(SVG.match(/.{1,3}/gs)!);
  }) as typeof fetch;
  const task = await reserveUnlimitedSvg({ id, userId, paidOrderId, input });
  assert.equal(await getBalance(userId), 1000 - UNLIMITED_SVG_CREDITS);
  const events = await readEvents(streamUnlimitedSvg(task, input, credentials));
  assert.equal(sent.temperature, 0);
  assert.equal(sent.messages[0].content[1].text, '<image> SVG:');
  assert.match(
    sent.messages[0].content[0].image_url.url,
    /^data:image\/png;base64,/
  );
  assert.ok(events.some((e) => e.type === 'progress' && e.tokens > 0));
  const done = events.at(-1);
  assert.equal(done.type, 'done');
  assert.equal(done.status, 'succeeded');
  assert.equal(done.credits, UNLIMITED_SVG_CREDITS);
  assert.match(done.svg, /<text/);
  assert.equal(await getBalance(userId), 1000 - UNLIMITED_SVG_CREDITS);
  // Replaying the same request returns the stored result without new GPU work.
  globalThis.fetch = (async () => assert.fail('no second run')) as typeof fetch;
  const replay = await reserveUnlimitedSvg({ id, userId, paidOrderId, input });
  const again = await readEvents(
    streamUnlimitedSvg(replay, input, credentials)
  );
  assert.equal(again.at(-1).status, 'succeeded');
  assert.equal(await getBalance(userId), 1000 - UNLIMITED_SVG_CREDITS);
});

test('an unusable model answer or endpoint failure returns the credits', async () => {
  for (const reply of [
    () => sse(['<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0']),
    () => new Response('busy', { status: 503 }),
    () => sse(['<svg xmlns="http://www.w3.org/2000/svg"><script/></svg>']),
  ]) {
    const { userId, paidOrderId, input, id } = await fixture();
    globalThis.fetch = (async () => reply()) as typeof fetch;
    const task = await reserveUnlimitedSvg({ id, userId, paidOrderId, input });
    const events = await readEvents(
      streamUnlimitedSvg(task, input, credentials)
    );
    assert.equal(events.at(-1).status, 'failed');
    assert.equal(await getBalance(userId), 1000);
    const [row] = await db().select().from(aiTask).where(eq(aiTask.id, id));
    assert.equal(row.status, 'failed');
  }
});

test('a browser that leaves stops the GPU run and gets its credits back', async () => {
  const { userId, paidOrderId, input, id } = await fixture();
  let upstreamAborted = false;
  globalThis.fetch = (async (_url, init) => {
    const signal = init?.signal as AbortSignal;
    return new Response(
      new ReadableStream({
        start(controller) {
          controller.enqueue(
            new TextEncoder().encode(
              `data: ${JSON.stringify({ choices: [{ delta: { content: '<svg' } }] })}\n\n`
            )
          );
          signal.addEventListener('abort', () => {
            upstreamAborted = true;
            controller.error(new Error('aborted'));
          });
        },
      })
    );
  }) as typeof fetch;
  const task = await reserveUnlimitedSvg({ id, userId, paidOrderId, input });
  const response = streamUnlimitedSvg(task, input, credentials);
  const reader = response.body!.getReader();
  await reader.read().catch(() => undefined);
  await reader.cancel();
  for (let i = 0; i < 50 && (await getBalance(userId)) !== 1000; i++)
    await new Promise((resolve) => setTimeout(resolve, 20));
  assert.equal(upstreamAborted, true);
  assert.equal(await getBalance(userId), 1000);
});

test('one run per account; runs that never settled are refunded later', async () => {
  const { userId, paidOrderId, input, id } = await fixture();
  await reserveUnlimitedSvg({ id, userId, paidOrderId, input });
  assert.equal(await hasRunningUnlimitedTask(userId, 'other'), true);
  assert.equal(await hasRunningUnlimitedTask(userId, id), false);
  // Not stale yet: nothing changes.
  await releaseStaleUnlimitedTasks(userId, 'other');
  assert.equal(await getBalance(userId), 1000 - UNLIMITED_SVG_CREDITS);
  await db()
    .update(aiTask)
    .set({ createdAt: new Date(Date.now() - 60 * 60_000) })
    .where(eq(aiTask.id, id));
  await releaseStaleUnlimitedTasks(userId, 'other');
  assert.equal(await getBalance(userId), 1000);
  assert.equal(await hasRunningUnlimitedTask(userId, 'other'), false);
});

test('without credits nothing is reserved and the model is never called', async () => {
  const { userId, paidOrderId, input, id } = await fixture(100);
  await assert.rejects(
    reserveUnlimitedSvg({ id, userId, paidOrderId, input }),
    /insufficient_credits/
  );
  assert.equal(await getBalance(userId), 100);
});
