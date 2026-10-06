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
