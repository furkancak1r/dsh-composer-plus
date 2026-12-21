#!/usr/bin/env node
// Action audit log verify/repair CLI (8B.5 follow-up): metadata and hashes only; never prints event contents.
// Usage: node scripts/audit-log.mjs verify [--home <dsh home>]
//        node scripts/audit-log.mjs repair [--home <dsh home>]
// `repair` moves a broken log (events.jsonl and events.N.jsonl) into an owner-only audit/broken-<timestamp>/ folder.
// It never deletes or rewrites events. No action when the chain is healthy.
import { homedir } from 'node:os';
import { join } from 'node:path';
import { repairAuditLog, verifyAuditLog } from '../src/audit-policy.mjs';

const args = process.argv.slice(2);
const command = args[0];
if (!['verify', 'repair'].includes(command)) {
  console.error('Usage: node scripts/audit-log.mjs verify|repair [--home <dsh home>]');
  process.exit(2);
}
let home = process.env.DSH_HOME || join(homedir(), '.dsh');
for (let i = 1; i < args.length; i += 2) {
  if (args[i] !== '--home' || args[i + 1] === undefined) { console.error('Usage: node scripts/audit-log.mjs verify|repair [--home <dsh home>]'); process.exit(2); }
  home = args[i + 1];
}
if (command === 'verify') {
  const result = verifyAuditLog(home);
  console.log(JSON.stringify({ ok: result.ok, files: result.files, events: result.events, problems: result.problems }));
  process.exit(result.ok ? 0 : 1);
}
const result = repairAuditLog(home);
console.log(JSON.stringify({ ok: result.ok, moved: result.moved, backup: result.backup, problems: result.problems }));
process.exit(result.ok ? 0 : 1);
