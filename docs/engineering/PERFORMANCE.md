# Chat switch measurements

## PERF-11 setup

We compared Git archives of `f4a40567` and `593304d6` (HEAD at the start of the run) on dsh 0.2.1-rc.2. Both used the same copy of `test/browser-perf.mjs` (SHA-1 `2abfb9384ad278df1b8f1abc09728d2dc698137b`), Node 26.15.1, Playwright 1.58.0 and headless Chrome. Each invocation starts a separate Host with temporary HOME and DSH_HOME and a loopback model. Auto-update is off. Watchers and durable jobs stay off. The control repeats HEAD with `OFF=worktreeChats,assistantTodos`. The Assistant to-do Host switch stayed on.

Each run warms the Assistant chat, then alternates 20 times between a three-turn project chat and a 1,000-turn Assistant chat with 40 subagents. Each turn contains a synthetic file read. The timer starts before Playwright clicks the row and ends when the destination's final answer is visible (`Short answer 3: the` or `Answer 1000: the`). This includes Playwright action and visibility polling. It does not measure the exact first painted frame. The CPU throttle applies only to later scroll, typing and streaming probes.

## Results

The long chat's median fell 7.5 ms from baseline to HEAD, while its p95 rose 15 ms. The short chat's median rose 4.5 ms and its p95 was unchanged. This run gives no consistent direction for a release-level speed claim.

Each cell shows median / p95 in milliseconds except the request count.

| Archive | Destination | Visible answer | Browser task | Host CPU | Composer Plus requests |
| --- | --- | ---: | ---: | ---: | ---: |
| f4a40567 | Short | 62.5 / 82 | 53 / 61 | 10 / 20 | 5 / 5 |
| f4a40567 | Long | 117.5 / 135 | 101 / 115 | 60 / 180 | 8 / 8 |
| 593304d6 | Short | 67 / 82 | 55 / 62 | 20 / 60 | 5 / 5 |
| 593304d6 | Long | 110 / 150 | 93 / 123 | 60 / 70 | 7 / 8 |
| 593304d6 control | Short | 59.5 / 74 | 49 / 60 | 10 / 20 | 4 / 4 |
| 593304d6 control | Long | 106.5 / 145 | 92 / 122 | 60 / 180 | 6 / 7 |

The long destination took more time even after the Playwright click returned. At HEAD the median remaining wait was 44 ms for long and 4 ms for short. The baseline values were 56 and 4 ms. The destinations also differ in row type, workspace and Assistant features, so this comparison cannot isolate the effect of turn count.

- Chrome observed overlapping `composer-plus.worktrees` and `composer-plus.assistant-todos` requests in all 40 default long switches. Their median durations were 48.5 and 49.5 ms at baseline and 51 ms each at HEAD. Three HEAD todo requests finished after the answer was visible.
- Native `/api/session/page` requests appeared on 7 of 20 long switches at HEAD. Median switch time was 132 ms with that request and 99 ms without. At baseline the split was 12 of 20, with medians of 124.5 and 105 ms. No short switch fetched that page. This difference in the sample mix matters when comparing overall medians. The trace cannot determine whether pagination caused the extra work.
- In the control, `test/browser-perf.mjs` applied `OFF` only to browser `localStorage`. At feature setup, `client.js` uses `createMobile(TODOS_ROUTE)` for Assistant to-dos. The Host owns that switch through `mobileSwitch(join(dir, 'assistant-todos-switch.json'), true)` in `index.js`. It defaults to on in a fresh profile, and the local preference did not change it. No switch called `worktrees`, but `assistant-todos` still appeared on all 20 long switches (median 50.5 ms). Long visibility fell by 3.5 ms at the median and 5 ms at p95. Only four long switches fetched a session page. This trial cannot assign savings to either feature or isolate the cost of the todo request.
- Enter to visible reply for five local probes measured 158 / 165 ms at baseline, 167 / 174 ms at HEAD and 154 / 160 ms in the control. These samples say nothing about live model latency.

## Reading the trace

`PATHS=1` prints one `SWITCH PATHS` JSON record per measured switch. Each call is a triple of start offset from click start in ms, API path without query, and elapsed ms to Playwright's request-finished event. A null duration means no completion observed by sampling time. Requests may overlap, include background work and finish after visibility. These are browser observations, so adding their durations would double count time. WebSocket messages and server internals are outside this trace.

`clickMs` measures the Playwright click promise. `taskMs` is the change in Chrome's TaskDuration around the click and visibility wait. Host process CPU and call counts include 600 ms of settling time after each switch. CPU comes from ps with roughly 10 ms resolution. The existing RESULT switch CPU and Composer Plus call counts pool both directions. The trace keeps them separate. Turn CPU and call counts include 2.5 s after each visible reply.

All reported pairs in PERF-11 use the sample median (mean of the middle two for even counts) and nearest-rank p95 (sorted observation at one-based rank ceil(0.95 × n)). With 20 switches per direction p95 is the 19th observation. With five local replies it is the maximum. Each configuration ran once in sequence. Machine load, caches, tracing and run order can affect differences. The two-second idle interval keeps this check short and cannot support idle power conclusions.

## PERF-10 context

On 0.2.1-rc.2 the earlier replay logs gave short/long switch medians of 59/106 ms at `f4a40567` and 69/113 ms at `d280ecba`. The reverse-order control gave 61/88 and 64/109 ms respectively. The plugin-disabled replay gave 54/74 ms via the native session row. On 0.2.0-rc.2 the replay gave 63/98 and 61/102 ms respectively. Those RESULT lines used the upper middle observation for even samples. They contain no individual switch times from which to recover p95. The revision, statistics and instrumentation differ from PERF-11.

## Reproduce

Run from the checkout containing this benchmark. The following commands create disposable archives and logs under a fresh temporary directory. Use a free loopback port and run the three trials sequentially.

```sh
set -eo pipefail
tmp=$(mktemp -d /private/tmp/cp-perf11.XXXXXXXX)
export PLAYWRIGHT="$HOME/Desktop/FurkanPRS/Kodlar/Projeler/test/Mergen/node_modules/playwright"
bin="$HOME/Documents/testdeepseekharness/work/dsh-0.2.1-rc.2/node_modules/@deepseek-ai/dsh/lib/bin.js"
for rev in f4a40567 593304d6; do
  mkdir "$tmp/$rev"
  git archive "$rev" | tar -xf - -C "$tmp/$rev"
  cp test/browser-perf.mjs "$tmp/$rev/test/"
  (cd "$tmp/$rev" && shasum test/browser-perf.mjs && PORT=38903 PATHS=1 TURNS=1000 SWITCHES=20 IDLE_S=2 /opt/homebrew/bin/node test/browser-perf.mjs "$bin") > "$tmp/$rev.log" 2>&1 || { tail -10 "$tmp/$rev.log"; exit 1; }
  tail -2 "$tmp/$rev.log"
done
rev=593304d6
(cd "$tmp/$rev" && shasum test/browser-perf.mjs && OFF=worktreeChats,assistantTodos PORT=38903 PATHS=1 TURNS=1000 SWITCHES=20 IDLE_S=2 /opt/homebrew/bin/node test/browser-perf.mjs "$bin") > "$tmp/off.log" 2>&1 || { tail -10 "$tmp/off.log"; exit 1; }
tail -2 "$tmp/off.log"
```

## Agent-layer microbenchmark (U26, 2026-12-21)

Setup: `scripts/bench-agent-layer.mjs --iterations 5000` on Node v26.15.1, darwin/arm64, working tree based on `main 8f978af6` (U22–U25 changes uncommitted at run time). The script installs the real `installAgentProfiles` and `installAuditPolicy` Host modules with a mock Cordis context (real `tools/pre-execute` listener chain, desktop route calls only for setup), enables switches through their routes, binds one profile to chat `chat-1`, and calls the full chain 300 times warmup + 5,000 measured calls with a `read` tool call (`{file_path:'README.md', offset:1}`). Audit writes go to a temporary DSH_HOME and rotate at the default 256 KiB limit. Each call is one asynchronous promise chain; timing uses `performance.now()` around the chain only.

| Scenario | Median | p95 | Notes |
| --- | ---: | ---: | --- |
| both switches off | 0.29 µs | 0.71 µs | listeners registered, no work |
| profile on, bound, audit off | 0.38 µs | 1.25 µs | allowlist/approval check |
| profile off, audit on | 33.71 µs | 83.58 µs | hash chain + append + rotation (9 archives for 5,000 events) |
| both on | 30.33 µs | 73.83 µs | profile allow + audit append |

Reading: the off path adds sub-microsecond async-chain overhead per tool call; the audit path is dominated by synchronous hash/JSONL append and occasional rotation, tens of microseconds per tool call. This is an in-process microbenchmark of the tool gate only: it excludes model latency, browser rendering, dsh's own pre-execute work, and real disk-read cost, and the two on rows are not ordered by profile cost (difference is within run-to-run variance). No release-level speed claim is made from this table; the existing chat-switch measurement above remains the browser-level baseline. Reproduce: `node scripts/bench-agent-layer.mjs --iterations 5000` (the script creates and removes its own temporary home and makes no network calls).
