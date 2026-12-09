// Retry policy: exponential backoff with jitter and a hard budget. No infinite loop:
// the attempt limit and the time budget are both checked.
export function backoffMs(attempt, { base = 2000, max = 5 * 60 * 1000, random = Math.random } = {}) {
  if (!Number.isInteger(attempt) || attempt < 1) throw new Error('backoffMs: attempt starts at 1');
  const cap = Math.min(max, base * 2 ** (attempt - 1));
  // Jitter in the upper half of the cap: spread the retries without ever going below half.
  return Math.round(cap / 2 + random() * (cap / 2));
}

export function retryAllowed(attempt, { maxAttempts = 3, spentMs = 0, budgetMs = 60 * 60 * 1000 } = {}) {
  return attempt < maxAttempts && spentMs < budgetMs;
}
