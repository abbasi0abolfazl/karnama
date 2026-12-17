# Phase 1.2 — Selective Upstream Integration Report

- **Branch:** `private/stabilization`
- **Checkpoint:** `/tmp/karnama-checkpoint-phase1.2-A.tar.gz` (verified)
- **Runtime:** Node.js `v22.23.5`, npm `10.9.9`, Google Chrome (`/usr/bin/google-chrome`)

## Summary of Changes

1. **Persian NLP (`core.js`, `persian-schedule.test.js`, `views.js`)**:
   - Integrated `taskDuration` word boundaries, `parseClockHourWord`, `parseClockMinuteExpr`, `scanClockMatch` (fractional/spoken Persian times, idiomatic "before the hour", chapter/page false-positive guards), `classify` duration masking, and `stripTitleScheduleTokens`.
   - Adapted `views.js` (`updatePv` `analysisText` and `dr.input` `S.pv.touched`) for voice-input schedule preservation.
2. **Web Push Reliability (`team.js`, `sw.js`)**:
   - Added `lastRegisteredTeamPushSig` and `ensureTeamPushSynced()` in `team.js`, invoked on `syncTeamData()`.
   - Preserved `karnama-push-v1` persistent push cache and `PUBLIC_ASSET_PATHS` / `isApiRequest` security guards in `sw.js`.
3. **Google Calendar (`reminder-server/`)**:
   - Preserved 15-minute and 5-minute popup reminder policy, encrypted tokens, signed state, and incomplete-snapshot protection.

## Validation Results

- **Node.js Suite (`node --test ./*.test.js ./reminder-server/*.test.cjs ./reminder-server/tests/*.test.cjs`):** 103/103 PASSED
- **Python Playwright E2E (8 suites, baseline with `CHROMIUM_PATH=/usr/bin/google-chrome`):** 8/8 PASSED
- **`git diff --check`:** PASSED (0 issues)
- **Live Google OAuth & Calendar Acceptance (Phase 1.2-G):** BLOCKED (no `.env` / Google OAuth credentials configured)
