import { request as httpRequest } from 'node:http';
import { randomBytes } from 'node:crypto';
import { decode, digest, Incompatible, previewInput, project, validateOffer, validateStatus } from './intent-engine-protocol.mjs';

export const INTENT_ENGINE_PATH = '/api/composer-plus.intent-engine';
export const INTENT_ENGINE_STATUS_PATH = '/api/composer-plus.intent-engine-status';
const TIMEOUT = 2500;
const INPUT_LIMIT = 1024;
const OUTPUT_LIMIT = 8192;
const mimeJson = (contentType) => typeof contentType === 'string'
  && contentType.split(';')[0].trim().toLowerCase() === 'application/json';
const respond = (body, status = 200) => Response.json(body, {
  status, headers: { 'Cache-Control': 'no-store' },
});

async function readInput(req, signal) {
  const length = req.headers.get('Content-Length');
  if (!mimeJson(req.headers.get('Content-Type')) || !req.body
      || (length !== null && (!/^[0-9]{1,4}(?![\s\S])/.test(length) || Number(length) > INPUT_LIMIT))) {
    throw new Error('invalid');
  }
  const stream = req.body.getReader();
  const chunks = [];
  let size = 0;
  const cancel = () => { void stream.cancel().catch(() => {}); };
  signal.addEventListener('abort', cancel, { once: true });
  try {
    signal.throwIfAborted();
    while (true) {
      const { done, value } = await stream.read();
      signal.throwIfAborted();
      if (done) break;
      size += value.byteLength;
      if (size > INPUT_LIMIT) throw new Error('invalid');
      chunks.push(value);
    }
    if (length !== null && size !== Number(length)) throw new Error('invalid');
    return previewInput(decode(Buffer.concat(chunks)));
  } finally {
    signal.removeEventListener('abort', cancel);
    cancel();
  }
}

class RateLimited extends Error {}

// A single deadline covers all three calls. No URLs from the browser or listener,
// redirects, retries, ambient proxies, pooled connections or legacy token fallback.
async function negotiate(port, token, pins, input, signal) {
  function call(path, body = null) {
    signal.throwIfAborted();
    const id = randomBytes(16).toString('hex');
    return new Promise((resolve, reject) => {
      const upstream = httpRequest({
        host: '127.0.0.1', port, family: 4, path, method: body ? 'POST' : 'GET',
        agent: false, signal, maxHeaderSize: OUTPUT_LIMIT,
        headers: {
          Host: `127.0.0.1:${port}`, Authorization: `Bearer ${token}`,
          'X-IntentEngine-Request-ID': id, Connection: 'close',
          ...(body ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) } : {}),
        },
      }, (res) => {
        const fail = (error = new Error('unavailable')) => {
          reject(error);
          res.destroy();
        };
        res.on('error', () => fail());
        if (res.statusCode === 429) return fail(new RateLimited());
        if (res.statusCode !== 200) return fail();
        const h = res.headersDistinct;
        const length = h['content-length']?.[0];
        if (h['x-intentengine-request-id']?.length !== 1 || h['x-intentengine-request-id'][0] !== id
            || h['content-type']?.length !== 1 || !mimeJson(h['content-type'][0])
            || h['transfer-encoding'] || h['content-encoding'] || h['content-length']?.length !== 1
            || !/^[1-9][0-9]{0,3}$/.test(length) || Number(length) > OUTPUT_LIMIT) {
          return fail(new Incompatible());
        }
        const chunks = [];
        let size = 0;
        res.on('data', (chunk) => {
          size += chunk.length;
          if (size > Number(length)) fail(new Incompatible());
          else chunks.push(chunk);
        });
        res.on('end', () => {
          if (!res.complete || size !== Number(length)) return fail(new Incompatible());
          try { resolve(decode(Buffer.concat(chunks))); } catch { fail(new Incompatible()); }
        });
      });
      upstream.on('error', () => reject(new Error('unavailable')));
      upstream.end(body);
    });
  }
  const body = JSON.stringify(input);
  validateOffer(await call('/v1/capabilities'), Buffer.byteLength(body));
  const identity = validateStatus(await call('/v1/model/status'), pins);
  const result = project(input, await call('/v1/explain', body), identity);
  signal.throwIfAborted();
  return result;
}

export function installIntentEngine(ctx, env = process.env) {
  const value = env.COMPOSER_PLUS_INTENTENGINE_PORT ?? '8765';
  const port = typeof value === 'string' && /^[1-9][0-9]{0,4}(?![\s\S])/.test(value) ? Number(value) : 0;
  const token = env.INTENTENGINE_PREVIEW_TOKEN;
  const pins = { model: env.COMPOSER_PLUS_INTENTENGINE_MODEL_SHA256, policy: env.COMPOSER_PLUS_INTENTENGINE_POLICY_SHA256 };
  const enabled = env.COMPOSER_PLUS_INTENTENGINE === '1' && port > 0 && port <= 65535
    && !env.INTENTENGINE_TOKEN && Object.values(pins).every((v) => v === undefined || digest(v))
    && typeof token === 'string' && /^[A-Za-z0-9_.~+/-]{32,256}={0,2}(?![\s\S])/.test(token);
  let running = false;
  ctx.connection.fetch.register({
    path: INTENT_ENGINE_STATUS_PATH, methods: ['GET'], requestBody: 'buffered',
    fetch: async () => respond({ enabled }),
  });
  ctx.connection.fetch.register({
    path: INTENT_ENGINE_PATH, methods: ['POST'], requestBody: 'streaming',
    fetch: async (req) => {
      if (req.method !== 'POST') return respond({ status: 'invalid' }, 405);
      if (!enabled) return respond({ status: 'disabled' }, 503);
      if (running) return respond({ status: 'busy' }, 409);
      running = true;
      try {
        const timeout = AbortSignal.timeout(TIMEOUT);
        const signal = req.signal ? AbortSignal.any([timeout, req.signal]) : timeout;
        let input;
        try { input = await readInput(req, signal); } catch { return respond({ status: 'invalid' }, 400); }
        try { return respond(await negotiate(port, token, pins, input, signal)); }
        catch (error) {
          if (error instanceof Incompatible) return respond({ status: 'incompatible' }, 502);
          if (error instanceof RateLimited) return respond({ status: 'limited' }, 429);
          return respond({ status: 'unavailable' }, 502);
        }
      } finally {
        running = false;
      }
    },
  });
}
