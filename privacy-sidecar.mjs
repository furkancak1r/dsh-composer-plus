import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const DEFAULT_WORKER_PATH = path.join(__dirname, 'assets', 'privacy', 'worker.py');
const MAX_LINE_BYTES = 32 * 1024 * 1024;

const safePath = (p) => {
  const s = typeof p === 'string' ? p.trim() : '';
  return s && !s.includes('\0') ? s : '';
};
const safeExists = (p) => {
  const clean = safePath(p);
  if (!clean) return false;
  try { return fs.existsSync(clean); } catch { return false; }
};

export function resolveSidecarPaths({ home = '', pythonBin = '', modelDir = '', workerPath = '' } = {}) {
  const envPy = safePath(process.env.DSH_PRIVACY_PYTHON);
  const envDir = safePath(process.env.DSH_PRIVACY_MODEL_DIR);
  const cleanHome = safePath(home);
  const defaultDir = cleanHome ? path.join(cleanHome, 'storages', 'dsh-composer-plus', 'privacy-engine') : '';
  const resolvedDir = safePath(modelDir) || envDir || (defaultDir && safeExists(defaultDir) ? defaultDir : '');
  let resolvedPy = safePath(pythonBin) || envPy;
  if (!resolvedPy && resolvedDir) {
    const candidates = [
      path.join(resolvedDir, '.venv', 'bin', 'python3'),
      path.join(resolvedDir, '.venv', 'bin', 'python'),
      path.join(resolvedDir, '.venv', 'Scripts', 'python.exe'),
    ];
    for (const c of candidates) {
      if (safeExists(c)) {
        resolvedPy = c;
        break;
      }
    }
  }
  const resolvedWorker = safePath(workerPath) || DEFAULT_WORKER_PATH;
  return { pythonBin: resolvedPy, modelDir: resolvedDir, workerPath: resolvedWorker };
}

export class PrivacySidecar {
  constructor(opts = {}) {
    this.home = opts.home || '';
    this.pythonBin = opts.pythonBin || '';
    this.modelDir = opts.modelDir || '';
    this.workerPath = opts.workerPath || DEFAULT_WORKER_PATH;
    this.command = opts.command || '';
    this.args = Array.isArray(opts.args) ? opts.args : null;
    this.requestTimeoutMs = Number(opts.requestTimeoutMs) || 15000;
    this.imageTimeoutMs = Number(opts.imageTimeoutMs) || 45000;
    this.eager = Boolean(opts.eager);
    this._spawn = opts.spawn || spawn;

    this._proc = null;
    this._buf = '';
    this._nextId = 1;
    this._pending = new Map(); // id -> { resolve, reject, timer }
    this._stderr = [];
    this._healthy = false;
    this._lastHealth = null;
    this._lastError = '';
  }

  configure(opts = {}) {
    const prev = `${this.pythonBin}|${this.modelDir}|${this.workerPath}|${this.command}`;
    if (opts.pythonBin !== undefined) this.pythonBin = safePath(opts.pythonBin);
    if (opts.modelDir !== undefined) this.modelDir = safePath(opts.modelDir);
    if (opts.workerPath !== undefined) this.workerPath = safePath(opts.workerPath) || DEFAULT_WORKER_PATH;
    if (opts.command !== undefined) this.command = safePath(opts.command);
    if (opts.args !== undefined) this.args = Array.isArray(opts.args) ? opts.args : null;
    const next = `${this.pythonBin}|${this.modelDir}|${this.workerPath}|${this.command}`;
    if (prev !== next && this._proc) this.dispose();
  }

  _resolvedLaunch() {
    if (this.command) {
      return { cmd: this.command, args: this.args || [], configured: true, modelDir: this.modelDir };
    }
    const { pythonBin, modelDir, workerPath } = resolveSidecarPaths({
      home: this.home,
      pythonBin: this.pythonBin,
      modelDir: this.modelDir,
      workerPath: this.workerPath,
    });
    if (!pythonBin || !safeExists(pythonBin)) {
      return { configured: false, reason: 'Sidecar Python binary not found' };
    }
    if (!workerPath || !safeExists(workerPath)) {
      return { configured: false, reason: 'Sidecar worker.py not found' };
    }
    const args = ['-u', workerPath];
    if (modelDir) args.push('--model-dir', modelDir);
    if (this.eager) args.push('--eager');
    return { cmd: pythonBin, args, configured: true, modelDir };
  }

  isConfigured() {
    return this._resolvedLaunch().configured;
  }

  status() {
    const launch = this._resolvedLaunch();
    return {
      configured: launch.configured,
      running: Boolean(this._proc && this._proc.exitCode === null && !this._proc.killed),
      healthy: this._healthy,
      lastHealth: this._lastHealth,
      lastError: this._lastError || (!launch.configured ? launch.reason : ''),
      stderrTail: this._stderr.slice(-5).join('\n'),
    };
  }

  start() {
    if (this._proc && this._proc.exitCode === null && !this._proc.killed) {
      return { ok: true };
    }
    const launch = this._resolvedLaunch();
    if (!launch.configured) {
      this._healthy = false;
      this._lastError = launch.reason || 'Sidecar not configured';
      return { ok: false, error: this._lastError };
    }

    this._buf = '';
    this._lastError = '';
    const env = { ...process.env, PYTHONUNBUFFERED: '1' };
    if (launch.modelDir) env.DSH_PRIVACY_MODEL_DIR = launch.modelDir;

    const child = this._spawn(launch.cmd, launch.args, {
      stdio: ['pipe', 'pipe', 'pipe'],
      env,
      windowsHide: true,
    });
    this._proc = child;

    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (chunk) => {
      if (this._proc !== child) return;
      this._onStdout(chunk);
    });
    child.stderr.setEncoding('utf8');
    child.stderr.on('data', (chunk) => {
      if (this._proc !== child) return;
      for (const line of String(chunk).split(/\r?\n/)) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        this._stderr.push(trimmed);
        if (this._stderr.length > 30) this._stderr.shift();
      }
    });
    child.on('error', (err) => {
      if (this._proc !== child) return;
      this._handleExit(`Sidecar spawn error: ${err?.message || err}`);
    });
    child.on('exit', (code, signal) => {
      if (this._proc !== child) return;
      this._handleExit(`Sidecar exited (code=${code}, signal=${signal})`);
    });
    return { ok: true };
  }

  _onStdout(chunk) {
    this._buf += chunk;
    if (this._buf.length > MAX_LINE_BYTES) {
      this._buf = '';
      this._lastError = 'Sidecar stdout line exceeded maximum size';
      this.dispose(this._lastError);
      return;
    }
    let idx = this._buf.indexOf('\n');
    while (idx !== -1) {
      const line = this._buf.slice(0, idx).trim();
      this._buf = this._buf.slice(idx + 1);
      if (line) this._dispatchLine(line);
      idx = this._buf.indexOf('\n');
    }
  }

  _dispatchLine(line) {
    let msg;
    try {
      msg = JSON.parse(line);
    } catch {
      return;
    }
    const id = msg?.id;
    if (id == null || !this._pending.has(id)) return;
    const entry = this._pending.get(id);
    this._pending.delete(id);
    clearTimeout(entry.timer);
    if (msg.error) {
      entry.reject(new Error(typeof msg.error === 'string' ? msg.error : msg.error.message || 'Sidecar error'));
    } else {
      entry.resolve(msg.result ?? msg);
    }
  }

  _handleExit(reason) {
    this._proc = null;
    this._healthy = false;
    this._lastError = reason;
    for (const [id, entry] of this._pending.entries()) {
      clearTimeout(entry.timer);
      entry.reject(new Error(reason));
      this._pending.delete(id);
    }
  }

  request(method, params = {}, timeoutMs = this.requestTimeoutMs) {
    const started = this.start();
    if (!started.ok) return Promise.reject(new Error(started.error || 'Sidecar unavailable'));
    if (!this._proc || !this._proc.stdin || this._proc.stdin.destroyed) {
      return Promise.reject(new Error('Sidecar stdin unavailable'));
    }
    const id = this._nextId++;
    const payload = `${JSON.stringify({ id, method, params })}\n`;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this._pending.delete(id);
        const errMsg = `Sidecar timeout on ${method} after ${timeoutMs}ms`;
        // Recycle wedged single-threaded worker so subsequent calls don't queue behind a hung request.
        this.dispose(errMsg);
        this._lastError = errMsg;
        reject(new Error(errMsg));
      }, timeoutMs);
      if (typeof timer.unref === 'function') timer.unref();
      this._pending.set(id, { resolve, reject, timer });
      try {
        this._proc.stdin.write(payload, 'utf8');
      } catch (err) {
        clearTimeout(timer);
        this._pending.delete(id);
        this._healthy = false;
        this._lastError = `Sidecar write failed: ${err?.message || err}`;
        reject(new Error(this._lastError));
      }
    });
  }

  async health(timeoutMs = this.requestTimeoutMs) {
    try {
      const res = await this.request('health', {}, timeoutMs);
      this._healthy = Boolean(res?.ok);
      this._lastHealth = res;
      this._lastError = res?.ok ? '' : (res?.error || 'Sidecar unhealthy');
      return { ok: this._healthy, ...res };
    } catch (err) {
      this._healthy = false;
      this._lastError = err?.message || String(err);
      return { ok: false, error: this._lastError };
    }
  }

  async detect(text, timeoutMs = this.requestTimeoutMs) {
    const res = await this.request('detect', { text: String(text || '') }, timeoutMs);
    if (!res?.ok) throw new Error(res?.error || 'Sidecar detect failed');
    return Array.isArray(res.spans) ? res.spans : [];
  }

  async maskImage({ base64, mimeType = 'image/png', knownMappings = [], excludes = [] }, timeoutMs = this.imageTimeoutMs) {
    const res = await this.request(
      'mask_image',
      { base64, mimeType, knownMappings, excludes },
      timeoutMs,
    );
    if (!res?.ok || !res.maskedBase64) {
      throw new Error(res?.error || 'Sidecar image masking failed');
    }
    return res;
  }

  async restart() {
    this.dispose();
    return this.health();
  }

  dispose(reason = 'Sidecar disposed') {
    const proc = this._proc;
    this._proc = null;
    this._healthy = false;
    this._buf = '';
    for (const [id, entry] of this._pending.entries()) {
      clearTimeout(entry.timer);
      entry.reject(new Error(reason));
      this._pending.delete(id);
    }
    if (!proc) return;
    try { proc.stdin?.end(); } catch {}
    try { proc.kill('SIGTERM'); } catch {}
    const killTimer = setTimeout(() => {
      try {
        if (proc.exitCode === null) proc.kill('SIGKILL');
      } catch {}
    }, 1500);
    if (typeof killTimer.unref === 'function') killTimer.unref();
  }
}
