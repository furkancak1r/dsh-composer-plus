import { request as httpRequest } from 'node:http';

export const INTENT_ENGINE_PATH = '/api/composer-plus.intent-engine';
export const INTENT_ENGINE_STATUS_PATH = '/api/composer-plus.intent-engine-status';
const ISSUES = new Set('test build file dependency parallel model recovery budget approval conflict repeat finish docs unknown'.split(' '));
const PHASES = new Set('start inspected analyzed located changed passed verified resolved blocked'.split(' '));
const GOALS = new Set('fix diagnose locate verify coordinate recover conserve clarify'.split(' '));
const ACTIONS = new Set(('INSPECT_CODE READ_FILE SEARCH_REPOSITORY SEARCH_DOCUMENTATION RUN_TEST '
  + 'ANALYZE_FAILURE PROPOSE_CODE_CHANGE REQUEST_REVIEW VERIFY_RESULT REQUEST_USER_INPUT '
  + 'DELEGATE_TASK CONTINUE_TASK RETRY_ACTION CHANGE_STRATEGY RESTORE_CHECKPOINT '
  + 'COMPACT_CONTEXT ROUTE_TO_MODEL WAIT_FOR_DEPENDENCY MARK_BLOCKED PROPOSE_COMPLETION').split(' '));
const TIMEOUT = 2500;
const INPUT_LIMIT = 1024;
const OUTPUT_LIMIT = 8192;
const mimeJson = (contentType) => typeof contentType === 'string'
  && contentType.split(';')[0].trim().toLowerCase() === 'application/json';
const validScore = (s) => s === null || (Number.isFinite(s) && s >= 0 && s <= 1);
const respond = (body, status = 200) => Response.json(body, {
  status, headers: { 'Cache-Control': 'no-store' },
});

async function readInput(req) {
  const length = req.headers.get('Content-Length');
  if (!mimeJson(req.headers.get('Content-Type')) || !req.body
      || (length !== null && (!/^[0-9]{1,4}(?![\s\S])/.test(length) || Number(length) > INPUT_LIMIT))) {
    throw new Error('invalid');
  }
  const stream = req.body.getReader();
  const chunks = [];
  let size = 0;
  let timer;
  const deadline = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('invalid')), TIMEOUT);
  });
  try {
    while (true) {
      const { done, value } = await Promise.race([stream.read(), deadline]);
      if (done) break;
      size += value.byteLength;
      if (size > INPUT_LIMIT) throw new Error('invalid');
      chunks.push(value);
    }
    const body = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)));
    if (!body || typeof body !== 'object' || Array.isArray(body)
        || Object.keys(body).length !== 3 || !ISSUES.has(body.issue)
        || !PHASES.has(body.phase) || !GOALS.has(body.goal)) throw new Error('invalid');
    return { state: { issue: body.issue, phase: body.phase }, goal: body.goal, mode: 'guarded' };
  } finally {
    clearTimeout(timer);
    void stream.cancel().catch(() => {});
  }
}

function predict(port, token, input) {
  const body = JSON.stringify(input);
  return new Promise((resolve, reject) => {
    const signal = AbortSignal.timeout(TIMEOUT);
    const upstream = httpRequest({
      host: '127.0.0.1', port, family: 4, path: '/v1/predict-action', method: 'POST',
      agent: false, signal, maxHeaderSize: OUTPUT_LIMIT,
      headers: {
        Host: `127.0.0.1:${port}`, Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body),
      },
    }, (res) => {
      const fail = () => {
        res.destroy();
        reject(new Error('unavailable'));
      };
      res.on('error', fail);
      if (res.statusCode !== 200 || !mimeJson(res.headers['content-type'])) {
        fail(); // Never follow redirects or forward upstream errors.
        return;
      }
      const chunks = [];
      let size = 0;
      res.on('data', (chunk) => {
        size += chunk.length;
        if (size > OUTPUT_LIMIT) fail();
        else chunks.push(chunk);
      });
      res.on('end', () => {
        try {
          const r = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)));
          if (r.execution_allowed !== false || typeof r.requires_approval !== 'boolean'
              || !(r.action === null || (ACTIONS.has(r.action) && r.action !== 'PROPOSE_COMPLETION'))
              || r.fallback_required !== (r.action === null)
              || !validScore(r.confidence) || !validScore(r.predicted_success)) {
            throw new Error('unavailable');
          }
          resolve({ status: r.action === null ? 'abstained' : 'suggested', action: r.action,
            confidence: r.confidence, predictedSuccess: r.predicted_success,
            requiresApproval: r.requires_approval });
        } catch { fail(); }
      });
    });
    upstream.on('error', () => reject(new Error('unavailable')));
    upstream.end(body);
  });
}

export function installIntentEngine(ctx, env = process.env) {
  const value = env.COMPOSER_PLUS_INTENTENGINE_PORT ?? '8765';
  const port = typeof value === 'string' && /^[1-9][0-9]{0,4}(?![\s\S])/.test(value) ? Number(value) : 0;
  const token = env.INTENTENGINE_TOKEN;
  const enabled = env.COMPOSER_PLUS_INTENTENGINE === '1' && port > 0 && port <= 65535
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
        let input;
        try { input = await readInput(req); } catch { return respond({ status: 'invalid' }, 400); }
        try { return respond(await predict(port, token, input)); }
        catch { return respond({ status: 'unavailable' }, 502); }
      } finally {
        running = false;
      }
    },
  });
}
