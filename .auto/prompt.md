# Autoresearch: unit test runtime (server/)

## Objective
Cut `npm test` wall time in `server/` (node:test, 14 files, 112 tests, all must pass).
Baseline wall ≈ 16.2s. Wall ≈ max(parallel file times): 1 file at ~16s
(ai-agent-runtime), 4 files at ~10.3s each (ai-gateway, ai-security-hardening,
ai-planning, ai-sessions-store), cache at ~1.2s, rest <0.3s.

## Metrics
- **Primary**: test_secs (s, lower is better) — wall time of `npm test`
- **Secondary**: pass, fail — test counts parsed from node:test output

## How to Run
`./.auto/measure.sh` — outputs `METRIC name=value` lines at the end.

## Files in Scope
- `server/package.json` — test script flags only
- `server/test/ai-gateway.test.js` — server-ready wait logic only
- `server/services/ai/client.js` — env/config read timing only
- `server/test/cache.test.js` — TTL wait only

## Off Limits
- Any test assertion, test count, or skip. All 112 tests must run and pass.
- `server/db.js` pool semantics, `server/server.js`, routes, migrations.
- Frontend (`src/`), backend features. No new deps.

## Constraints
- `fail` must stay 0 and `pass` must stay 112. measure.sh exits 1 otherwise.
- No test may be deleted, skipped, or weakened (same assertions, same coverage).
- Prod behavior defaults unchanged when env is unset.
- No overfitting: fixes must be principled (fix waiting logic, not magic sleeps).

## What's Been Tried
- (baseline) `npm test` = 16.2s wall, 112 pass / 0 fail.
- Per-file profile: ai-agent-runtime 16.1s (tests sum ~ms!); ai-gateway,
  ai-security-hardening, ai-planning, ai-sessions-store ~10.3s each (tests sum
  ~ms); cache 1.2s (one real sleep(1100)); rest <0.3s.
- Root causes (hypotheses, verify in loop):
  1. ~10s/file event-loop drain: pg pool idleTimeout (10s default) keeps handles
     open; node:test waits before exit. `--test-force-exit` drops ai-planning
     10.3s → 0.31s (verified manually).
  2. ai-gateway `before()`: ready promise waits for stdout containing
     'listening' but server.js logs `server: http://...` (no such word), and
     the /healthz poll loop condition `!serverProc.exitCode === null` is always
     false → always burns the full 10s Promise.race timeout.
  3. ai-agent-runtime extra ~6s: tests set `AI_RETRY_BASE_MS=1` but client.js
     freezes `MAX_RETRIES/RETRY_BASE_MS` at require-time (800ms base) → real
     backoff sleeps on retry/fallback paths.
  4. cache TTL test: real sleep(1100) for a 1s TTL.
