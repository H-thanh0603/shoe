# Ideas backlog — unit test runtime session

- Gateway spawn boot (~280ms child node + express/zod require tree) now dominates
  the 0.77s floor. A slim test-only express app (only /internal/llm + /assistant
  + /metrics routes with real middleware) could cut ~200ms — but diverges from
  prod assembly, weakening the test. Revisit only if suite grows past ~2s.
- If test files multiply, per-file node startup (~30–50ms each) adds up;
  `node --test` already parallelizes. Do NOT merge test files for speed —
  layout clarity beats ms.
- mailer.test.js churns nodemailer require per test (beforeEach/afterEach cache
  bust for env isolation) — necessary, leave alone.
- Suite floor ~0.71s confirmed: gateway spawn (server.js boot ~280ms) dominates,
  rest parallel <0.5s each. Tried: concurrency 6/10/14 (default 11 optimal),
  in-process gateway (worse, serializes requires). Compile cache kept (0.77→0.73).
  /tmp is tmpfs — cache dir already on RAM disk. Poll 50ms is sweet spot
  (10/25ms starve child CPU; TCP probe/fetch equal; stderr pipe irrelevant).
- mailer.test.js require-cache busting per test — necessary env isolation, leave.
