# AGENTS.md — Karnama Private Edition

## Repository Rules

1. **Git Safety**: Never modify `upstream` or `main`. Work on `private/*` branches. Do not automatically commit, push, merge, or deploy.
2. **Test Execution**:
   - Node.js suite: `node --test ./*.test.js ./reminder-server/*.test.cjs`
   - Always run tests in an isolated environment without production credentials.
3. **Scope & Constraints**:
   - Preserve existing decision engine (`decision.js`, `memory.js`, `behavior.js`, `study.js`) and UI/UX unless explicitly approved.
   - Do not implement Jev-like models, fine-tuning, or local AI inference.
   - Keep Gemini integration optional and authenticated.
4. **Documentation**:
   - Stabilization docs live in `docs/stabilization/`.
   - Architecture docs live in `docs/architecture/`.
   - Roadmap lives in `docs/roadmap/PRIVATE_EDITION.md`.
