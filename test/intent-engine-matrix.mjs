// Optional, offline parity test using an explicitly installed standalone engine.
// node test/intent-engine-matrix.mjs /absolute/path/to/engine-venv/bin/python
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { isAbsolute, join } from 'node:path';
import { decode, previewInput, project, validateStatus } from '../src/intent-engine-protocol.mjs';

const python = process.argv[2];
if (process.argv.length !== 3 || !isAbsolute(python)) {
  throw new Error('Pass the absolute Python path of an environment with IntentEngine installed.');
}

const fixture = [
  'import json',
  'from itertools import product',
  'from intentengine.engine import Engine',
  'from intentengine.presets import PRESETS',
  'from intentengine.preview import project',
  'from intentengine.reference import reference_model',
  'from intentengine.schema import GOALS, ISSUES, PHASES',
  'scenarios = {"none": {}, "approval": {"approval_pending": True}, "dependency": {"dependency_ready": False},',
  '             "budget": {"budget": 4}, "context": {"context_pct": 95}}',
  'for profile, permissions in PRESETS.items():',
  '    engine = Engine(reference_model(), permissions=permissions)',
  '    status = engine.status()',
  '    for issue, phase, goal, scenario in product(ISSUES, PHASES, GOALS, scenarios):',
  '        browser = dict(issue=issue, phase=phase, goal=goal, scenario=scenario)',
  '        request = dict(state=dict(issue=issue, phase=phase, **scenarios[scenario]), goal=goal, mode="guarded")',
  '        reply = engine.explain(request)',
  '        print(json.dumps(dict(browser=browser, profile=profile, request=request, status=status, reply=reply,',
  '                              expected=project(request, reply, status)), allow_nan=False))',
].join('\n');

function projected(expected) {
  assert.equal(expected.execution_allowed, false);
  if (expected.action !== null) {
    return { status: 'suggested', action: expected.action, confidence: expected.confidence,
      predictedSuccess: expected.predicted_success, requiresApproval: expected.requires_approval,
      guidance: expected.reason === 'operational_guidance' };
  }
  const blockers = expected.active_blockers;
  const reason = blockers.includes('terminal_phase') ? 'terminal' : blockers.includes('model_support') ? 'unsupported'
    : expected.reason === 'low_confidence' ? 'uncertain' : 'restricted';
  return { status: 'abstained', reason };
}

const home = mkdtempSync(join(tmpdir(), 'cp-ie-matrix-'));
const counts = { cases: 0, guidance: 0, abstentions: 0, suggestions: 0 };
const seen = new Set();
const profiles = new Map([['default', 0], ['diagnostic', 0], ['review', 0]]);
try {
  const output = execFileSync(python, ['-IB', '-c', fixture], {
    cwd: home, env: { HOME: home, TMPDIR: home, OPENBLAS_NUM_THREADS: '1', OMP_NUM_THREADS: '1',
      MKL_NUM_THREADS: '1', VECLIB_MAXIMUM_THREADS: '1' },
    timeout: 30000, maxBuffer: 40 * 1024 * 1024, encoding: 'utf8',
  });
  for (const line of output.trimEnd().split('\n')) {
    assert.ok(Buffer.byteLength(line) <= 8192, 'One fixture exceeded the size budget');
    const { browser, profile, request, status, reply, expected } = decode(Buffer.from(line));
    const key = [profile, browser.issue, browser.phase, browser.goal, browser.scenario].join('/');
    assert.ok(profiles.has(profile) && !seen.has(key), 'Unexpected or duplicate fixture');
    seen.add(key);
    const input = previewInput(browser);
    assert.deepEqual(input, request, key);
    const actual = project(input, reply, validateStatus(status, {}));
    assert.deepEqual(actual, projected(expected), key);
    profiles.set(profile, profiles.get(profile) + 1);
    counts.cases++;
    if (actual.status === 'abstained') counts.abstentions++;
    else if (actual.guidance) counts.guidance++;
    else counts.suggestions++;
  }
  for (const [profile, count] of profiles) assert.equal(count, 14 * 9 * 8 * 5, profile);
  assert.ok(counts.guidance > 0 && counts.abstentions > 0 && counts.suggestions > 0);
  console.log(JSON.stringify(counts));
} finally {
  rmSync(home, { recursive: true, force: true });
}
