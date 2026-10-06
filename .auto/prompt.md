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
- (baseline) `npm test` = 16.1s wall, 112 pass / 0 fail.
- Per-file profile: ai-agent-runtime 16.1s (tests sum ~ms!); ai-gateway,
  ai-security-hardening, ai-planning, ai-sessions-store ~10.3s each (tests sum
  ~ms); cache 1.2s (one real sleep(1100)); rest <0.3s.
- KEPT #2 `--test-force-exit` in test script: 16.1 → 10.4s (pg idle-pool drain).
- KEPT #3 gateway `before()`: match real log string + fix dead poll loop:
  10.4 → 6.4s.
- KEPT #4 client.js lazy env reads (retries/backoff/timeout per call):
  6.4 → 1.5s. Prod defaults identical when env unset.
- KEPT #5 cache TTL window 1s → 50ms (same assertions): 1.5 → 0.87s.
- KEPT #6 sessions-store 10ms sleep → setImmediate: → 0.77s.
- DISCARDED #7 JOBS_ENABLED=false in gateway spawn (boot cost is require+listen).
- DISCARDED #8 lazy ioredis require (express require dominates boot).
- DISCARDED #9 in-process gateway boot (0.57s vs 0.50s spawn — spawn
  parallelizes child boot with parent startup).
- Floor ≈ 0.77s: gateway child-process boot (~280ms) + per-file node startup.
  Suite verified stable ~0.77–0.87s across repeats, 112 pass / 0 fail.
