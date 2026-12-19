# Phase 4 — Open Issues & Prioritized Backlog

## P0 (Critical)
- None.

## P1 (High)
- None.

## P2 (Medium)
- **P2-01 (Remote Staging Infrastructure):** Remote Debian VPS deployment and TLS certificate verification are **BLOCKED** pending owner-provided server access and domain. Local Docker staging rehearsal passed all gates.
- **P2-02 (Interactive Sync Conflict UI):** `POST /api/v5/sync` uses deterministic entity-level LWW + tombstone-wins and returns `staleBaseVersion: true`, but V5 UI does not display an interactive field-merge dialog. Deferred until after daily-use trial feedback.

## P3 (Low)
- **P3-01 (Persian Bare-Clock Word List):** During live Phase 4 testing, `"کار چنددستگاهی فاز ۴"` parsed `"فاز ۴"` as bare clock `04:00` because `فاز` is not in `core.js`'s `BARE_CLOCK_BEFORE` exclusion list (alongside `فصل`, `صفحه`, `شماره`). Low-impact parser refinement to consider after trial.
- **P3-02 (Optional Integrations):** Live Google Calendar OAuth, live Gemini API, physical-device Web Push delivery, and real iOS Safari `fa-IR` SpeechRecognition remain `NOT VERIFIED` until tested on the owner's staging host and physical devices.
