# Phase 1.2 — Upstream Delta Analysis

- **Baseline Commit:** `1a5049aaa97dce688757c54b6e0d65409ffe0cb8`
- **Reviewed Upstream:** `0562bd35b6d79c6725472c90eba4935043b92113` (`upstream/main`)
- **Newer Upstream Commits:** None

## Integration Matrix

| Version | Commit | Scope | Classification | Notes |
|---|---|---|---|---|
| v115 | `0fb4c5b` | iOS MediaRecorder + Gemini audio transcription | **DEFER** | Deferred to future phase; requires authenticated endpoint, explicit consent, MIME/size limits, and UI approval. |
| v116 | `5d54390` | Team delete/leave + unified capture sheet outbox edit | **DEFER / REJECT** | Hard deletion of teams/members rejected to preserve task history; unified editing UI deferred to Phase 2. |
| v117 | `1c910ad` | Persian fractional/spoken clocks, duration guards, voice schedule preservation | **ADOPT / ADAPT** | Adopted `taskDuration`, `parseClockHourWord`, `parseClockMinuteExpr`, `scanClockMatch`, `classify`, `stripTitleScheduleTokens`, and `views.js` `analysisText` voice preservation. |
| v118 | `0562bd3` | Calendar popup reminders (15/0), Web Push sync, persistent push cache | **ADAPT / REJECT** | Adapted `ensureTeamPushSynced` & `lastRegisteredTeamPushSig` in `team.js`. Persistent push cache (`karnama-push-v1`) already implemented in `sw.js`. Rejected 15/0-minute reminder policy to preserve 15/5-minute policy. |
