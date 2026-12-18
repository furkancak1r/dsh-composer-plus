import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createLoginRunner } from './login-runner.mjs';

// A fetch (even same-origin) does not establish a human gesture. Ask the local
// Mac user before changing persistence. No request text reaches AppleScript.
async function confirmLogin(on, profile) {
  if (process.platform !== 'darwin') return false;
  const question = (on ? 'Start' : 'Stop starting') + ' dsh ' + (profile === 'desktop' ? 'Desktop' : 'Web') + ' at login?';
  const script = 'display dialog "' + question + '" with title "Composer Plus" buttons {"Cancel", "Confirm"} default button "Cancel" cancel button "Cancel" giving up after 60';
  try {
    const result = await promisify(execFile)('/usr/bin/osascript', ['-e', script], { timeout: 65000, env: { PATH: '/usr/bin:/bin' } });
    return result.stdout.includes('button returned:Confirm') && !result.stdout.includes('gave up:true');
  } catch { return false; }
}

const json = (data, status = 200) => Response.json(data, { status, headers: { 'cache-control': 'no-store' } });
const exact = (body, keys) => body && typeof body === 'object' && Object.keys(body).length === keys.length && keys.every(k => Object.hasOwn(body, k));
const bad = () => json({ error: 'Invalid request' }, 400);

function view(j) {
  const { id, workspaceId, sessionId, kind, state, attempts, nextRun, createdAt, reason, lastError,
    budget, tokensReserved, approvalState, history, checkpoint } = j;
  return { id, workspaceId, sessionId, kind, state, attempts, nextRun, createdAt, reason, lastError,
    budget, tokensReserved, approvalState, history, text: checkpoint.text, taskId: checkpoint.taskId };
}

export function installJobsHost(ctx, { loginRunner = createLoginRunner(), confirm = confirmLogin,
  isClosed, enabled, setEnabled, store, workspace }) {
  let changingLogin = false;
  for (const name of ['durable-jobs', 'login-runner', 'jobs']) {
    ctx.connection.fetch.register({
      path: '/api/composer-plus.' + name, methods: ['GET', 'POST'], requestBody: 'buffered',
      async fetch(request) {
        const post = request.method === 'POST';
        let body;
        if (post) {
          try {
            const raw = await request.text();
            if (raw.length > 1024) return bad();
            body = JSON.parse(raw);
          } catch { return bad(); }
        }
        try {
          if (name !== 'jobs' && post && (!exact(body, ['on']) || typeof body.on !== 'boolean')) return bad();
          if (name === 'login-runner') {
            const current = loginRunner.status();
            if (!post || !current.supported || current.on === body.on) return json(current);
            const site = request.headers.get('sec-fetch-site');
            if (request.headers.has('x-composer-plus-via') || (site && site !== 'same-origin') ||
              !/^application\/json(?:;|$)/i.test(request.headers.get('content-type') ?? '')) return json({ error: 'Local confirmation required' }, 403);
            if (changingLogin) return json({ error: 'Login change in progress' }, 409);
            changingLogin = true;
            try {
              if (isClosed() || !await confirm(body.on, current.profile) || request.signal.aborted || isClosed())
                return json({ error: 'Login change cancelled' }, 403);
              return json(await loginRunner.setOn(body.on));
            } finally { changingLogin = false; }
          }
          if (isClosed()) return json({ error: 'Job storage unavailable' }, 503);
          if (name === 'durable-jobs') {
            if (post) setEnabled(body.on);
            return json({ on: enabled() });
          }
          const q = new URL(request.url).searchParams;
          if ([...q.keys()].some(k => !['workspaceId', 'offset', 'limit'].includes(k) || q.getAll(k).length !== 1)) return bad();
          if (post && (!exact(body, ['action', 'id', 'workspaceId']) || !['pause', 'resume', 'cancel'].includes(body.action)
            || typeof body.id !== 'string' || body.id.length > 64 || (q.has('workspaceId') && body.workspaceId !== q.get('workspaceId')))) return bad();
          const workspaceId = post ? body.workspaceId : q.get('workspaceId');
          const offset = q.get('offset') ?? '0', limit = q.get('limit') ?? '50';
          if (typeof workspaceId !== 'string' || !/^[\w.:-]{1,128}$/.test(workspaceId) || !/^(0|[1-9]\d{0,6})$/.test(offset)
            || !/^[1-9]\d?$/.test(limit) || Number(limit) > 50) return bad();
          let identity;
          try { identity = workspace(workspaceId).identity; } catch { return bad(); }
          const matches = j => j.workspaceId === workspaceId && j.checkpoint.identity === identity;
          const jobs = store();
          if (post) {
            let job;
            try { job = jobs?.get(body.id); } catch { /* unknown job */ }
            if (!job || !matches(job)) return json({ error: 'Unknown job' }, 404);
            if (body.action === 'resume' && !enabled()) return json({ error: 'Durable jobs disabled' }, 409);
            try { jobs[body.action](job.id); } catch { return json({ error: 'Job control unavailable' }, 409); }
          }
          const page = jobs?.list(Number(limit) + 1, Number(offset), matches) ?? [];
          return json({ jobs: page.slice(0, Number(limit)).map(view), more: page.length > Number(limit) });
        } catch { return json({ error: 'Operation unavailable' }, 503); }
      },
    });
  }
}
