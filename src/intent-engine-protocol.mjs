// Closed, request-relative projection for IntentEngine recommendation-only v1.1.
// Nothing in this module can open a connection, execute an action or store a record.
const ISSUES = new Set('test build file dependency parallel model recovery budget approval conflict repeat finish docs unknown'.split(' '));
const PHASES = new Set('start inspected analyzed located changed passed verified resolved blocked'.split(' '));
const GOALS = new Set('fix diagnose locate verify coordinate recover conserve clarify'.split(' '));
const ACTIONS = new Set(('INSPECT_CODE READ_FILE SEARCH_REPOSITORY SEARCH_DOCUMENTATION RUN_TEST '
  + 'ANALYZE_FAILURE PROPOSE_CODE_CHANGE REQUEST_REVIEW VERIFY_RESULT REQUEST_USER_INPUT '
  + 'CONTINUE_TASK RETRY_ACTION CHANGE_STRATEGY RESTORE_CHECKPOINT COMPACT_CONTEXT '
  + 'ROUTE_TO_MODEL WAIT_FOR_DEPENDENCY MARK_BLOCKED').split(' '));
// This UI supplies neither parallelism > 1 nor independent proof of completion.
const NEEDS_APPROVAL = new Set(['REQUEST_USER_INPUT', 'PROPOSE_CODE_CHANGE', 'RESTORE_CHECKPOINT', 'ROUTE_TO_MODEL']);
const SCENARIOS = new Map([
  ['none', {}], ['approval', { approval_pending: true }], ['dependency', { dependency_ready: false }],
  ['budget', { budget: 4 }], ['context', { context_pct: 95 }],
]);
const SIGNALS = ['approval', 'dependency', 'budget', 'context'];
const BLOCKERS = [...SIGNALS, 'terminal_phase', 'no_allowed_action', 'model_support'];
const REASONS = ['local', 'out_of_distribution', 'insufficient_support', 'out_of_profile',
  'no_permission', 'low_confidence', 'operational_guidance', 'operational_abstention'];
const GET = ['/v1/capabilities', '/v1/health', '/v1/model/status'];
const POST = ['/v1/explain', '/v1/predict-action'];
const object = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const same = (a, b) => Array.isArray(a) && a.length === b.length && a.every((x, i) => x === b[i]);
const score = (x) => Number.isFinite(x) && x >= 0 && x <= 1;
export const digest = (v) => typeof v === 'string' && /^[0-9a-f]{64}(?![\s\S])/.test(v);
export class Incompatible extends Error {}
function check(ok) {
  if (!ok) throw new Incompatible('Invalid preview contract');
}

// JSON.parse collapses duplicate keys before revivers run. Count member separators
// outside quoted strings and compare the surviving keys, including nested objects.
export function decode(bytes) {
  const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
  let quoted = false, members = 0, depth = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted && c === '\\') { i++; continue; }
    if (c === '"') quoted = !quoted;
    if (quoted) continue;
    if (c === ':') members++;
    else if (c === '{' || c === '[') check(++depth <= 12);
    else if (c === '}' || c === ']') depth--;
  }
  const value = JSON.parse(text, (_k, v) => {
    if (object(v)) members -= Object.keys(v).length;
    if (typeof v === 'number') check(Number.isFinite(v));
    return v;
  });
  check(members === 0 && object(value));
  return value;
}

export function previewInput(body) {
  const scenario = Object.hasOwn(body, 'scenario') ? body.scenario : 'none';
  check(Object.keys(body).every((k) => ['issue', 'phase', 'goal', 'scenario'].includes(k))
    && ISSUES.has(body.issue) && PHASES.has(body.phase) && GOALS.has(body.goal) && SCENARIOS.has(scenario));
  return { state: { issue: body.issue, phase: body.phase, ...SCENARIOS.get(scenario) },
    goal: body.goal, mode: 'guarded' };
}

export function validateOffer(body, size) {
  const spec = body.recommendation_protocol, schema = body.explanation_schema, routes = body.routes;
  check(body.contract_version === 1 && body.scope === 'preview' && body.execution_enabled === false
    && body.batch_assisted === false && body.request_correlation === true
    && spec?.id === 'intentengine.recommendation-only' && spec.major === 1
    && Number.isSafeInteger(spec.minor) && spec.minor >= 1 && spec.preview_mode === 'guarded'
    && object(routes) && Object.keys(routes).length === 2 && same(routes.GET, GET) && same(routes.POST, POST)
    && schema?.version === 1 && schema.execution_allowed === false && same(schema.reasons, REASONS)
    && same(schema.signals, SIGNALS) && same(schema.blockers, BLOCKERS)
    && Number.isSafeInteger(body.limits?.body_bytes) && body.limits.body_bytes >= size);
}

export function validateStatus(status, pins) {
  check(status.execution_enabled === false && status.assisted === false
    && digest(status.model_version) && digest(status.policy_sha256)
    && (pins.model === undefined || pins.model === status.model_version)
    && (pins.policy === undefined || pins.policy === status.policy_sha256));
  return { model: status.model_version, policy: status.policy_sha256 };
}

function constraints(state, supported, eligible) {
  const active = [];
  if (state.approval_pending || ['approval', 'conflict'].includes(state.issue)) active.push('approval');
  if (state.dependency_ready === false) active.push('dependency');
  if (state.budget < 5) active.push('budget');
  if (state.context_pct >= 95) active.push('context');
  const signal = active[0] ?? null;
  if (['resolved', 'blocked'].includes(state.phase)) active.push('terminal_phase');
  const permitted = (a) => ACTIONS.has(a) && state.issue !== 'unknown' && !active.includes('terminal_phase')
    && (a !== 'VERIFY_RESULT' || state.issue === 'finish' || ['passed', 'verified'].includes(state.phase))
    && (!active.includes('approval') || ['REQUEST_USER_INPUT', 'MARK_BLOCKED'].includes(a))
    && (!(active.includes('budget') || active.includes('dependency'))
      || ['WAIT_FOR_DEPENDENCY', 'MARK_BLOCKED', 'REQUEST_USER_INPUT'].includes(a))
    && (!active.includes('context')
      || ['COMPACT_CONTEXT', 'WAIT_FOR_DEPENDENCY', 'MARK_BLOCKED', 'REQUEST_USER_INPUT'].includes(a));
  check(Number.isSafeInteger(eligible) && eligible >= 0 && eligible <= [...ACTIONS].filter(permitted).length);
  if (!eligible) active.push('no_allowed_action');
  if (!supported) active.push('model_support');
  return { active, signal, permitted };
}

export function project(input, envelope, identity) {
  const p = envelope.prediction, x = envelope.explanation;
  check(object(p) && object(x) && p.mode === 'guarded' && x.schema_version === 1
    && p.model_version === identity.model && x.policy_sha256 === identity.policy
    && p.execution_allowed === false && x.execution_allowed === false
    && [p.advisor_calls, p.llm_calls, p.input_tokens, p.output_tokens].every((v) => v === 0)
    && REASONS.includes(p.reason) && x.reason === p.reason
    && typeof x.supported_family === 'boolean' && typeof x.operational_guidance === 'boolean');
  const eligible = x.eligible_count;
  const { active, signal, permitted } = constraints(input.state, x.supported_family, eligible);
  const present = p.action !== null, guidance = p.reason === 'operational_guidance';
  check(x.policy_signal === signal && same(x.active_blockers, active)
    && x.operational_guidance === (guidance || p.reason === 'operational_abstention')
    && (!x.operational_guidance || (signal !== null && x.supported_family && eligible > 0))
    && x.model_scored === Boolean(eligible && x.supported_family && !x.operational_guidance)
    && present === (guidance || p.reason === 'local')
    && p.fallback_required === !present && p.requires_approval === NEEDS_APPROVAL.has(p.action)
    && (guidance ? p.confidence === null : score(p.confidence))
    && (present ? score(p.predicted_success) : p.predicted_success === null)
    && Array.isArray(p.candidates) && p.candidates.length <= Math.min(3, eligible)
    && p.candidates.every(permitted) && new Set(p.candidates).size === p.candidates.length
    && (!present || (x.supported_family && p.candidates.includes(p.action))));
  if (!x.supported_family) {
    check(['out_of_distribution', 'insufficient_support', 'out_of_profile'].includes(p.reason));
  } else if (!eligible) {
    check(p.reason === 'no_permission');
  } else if (!x.operational_guidance) {
    check(p.reason === (present ? 'local' : 'low_confidence'));
  }
  if (!x.model_scored && !guidance) check(p.candidates.length === 0 && p.confidence === 0);
  if (guidance) {
    const options = { approval: ['REQUEST_USER_INPUT', 'MARK_BLOCKED'],
      dependency: ['WAIT_FOR_DEPENDENCY', 'MARK_BLOCKED'], budget: ['MARK_BLOCKED', 'REQUEST_USER_INPUT'],
      context: ['COMPACT_CONTEXT', 'MARK_BLOCKED'] };
    check(options[signal].includes(p.action) && same(p.candidates, [p.action]));
  }
  if (present) return { status: 'suggested', action: p.action, confidence: p.confidence,
    predictedSuccess: p.predicted_success, requiresApproval: p.requires_approval, guidance };
  const reason = active.includes('terminal_phase') ? 'terminal' : !x.supported_family ? 'unsupported'
    : p.reason === 'low_confidence' && eligible ? 'uncertain' : 'restricted';
  return { status: 'abstained', reason };
}
