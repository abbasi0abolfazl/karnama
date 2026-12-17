# Audit Workflow

1. **Verify Baseline**: Run `git status`, `git rev-parse HEAD`, and `git branch -a` to confirm `private/stabilization` at `1a5049aaa97dce688757c54b6e0d65409ffe0cb8`.
2. **Review Test Scripts**: Inspect `.github/workflows/pages.yml` and `reminder-server/package.json` before running tests.
3. **Run Isolated Tests**:
   - Node.js suite: `node --test ./*.test.js ./reminder-server/*.test.cjs`
   - Python Playwright suite (when Playwright + Chromium are installed): `python3 <test>.py`
4. **Static & Security Audit**: Inspect frontend (`core.js`, `team.js`, `views.js`, `sw.js`, `decision.js`) and backend (`reminder-server/worker.js`, `reminder-server/server.js`, `reminder-server/schema.sql`).
5. **Classify Findings**: Separate confirmed bugs, security findings, architectural limitations, and feature requests.
6. **Document**: Update `BUG_BACKLOG.md`, `TEST_MATRIX.md`, and `reports/initial-audit.{md,json}`.
