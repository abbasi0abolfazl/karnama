# Test Matrix

## Node.js Test Suite (`node --test ./*.test.js ./reminder-server/*.test.cjs`)

Executed on `2026-12-15` under Node.js `v22.23.5`: **102 passed, 0 failed, 0 skipped** (duration: ~2.22s).

| Suite | Status | Notes |
| --- | --- | --- |
| `advisor-countdown.test.js` | Pass | Countdown & advisor timing |
| `clear-tasks.test.js` | Pass | Clear tasks & recovery |
| `decision.test.js` | Pass | 114 decision engine scenarios |
| `graph.test.js` | Pass | Task dependency graph |
| `persian-schedule.test.js` | Pass | Persian date/time parsing |
| `planner-overlap.test.js` | Pass | Planner overlap checks |
| `push-reminders.test.js` | Pass | Android/SW push schedule |
| `study-advisor.test.js` | Pass | 11 study advisor checks |
| `task-clock.test.js` | Pass | Inline clock & Persian digits |
| `task-spaces.test.js` | Pass | Task spaces |
| `task-voice.test.js` | Pass | Voice capture helpers |
| `team-nlp.test.js` | Pass | Assignee & team mention NLP |
| `team-sync.test.js` | Pass | Team sync & calendar client |
| `team-ui.test.js` | Pass | Team UI & outbox flows |
| `weekly-series.test.js` | Pass | Independent recurring series |
| `reminder-server/calendar-sync.test.cjs` | Pass | Google Calendar OAuth & sync |
| `reminder-server/team.test.cjs` | Pass | Worker team/auth/delegation/AI |
| `reminder-server/worker.test.cjs` | Pass | Durable Object alarm dispatch |

## Python Playwright E2E Suite

Executed on `2026-12-15` inside isolated `mcr.microsoft.com/playwright/python:v1.56.0-noble` (Python 3.12, Playwright 1.56.0, Chromium): **8 passed, 0 failed** (duration: ~46s).

| Test File | Status | Scope |
| --- | --- | --- |
| `storage-failure.test.py` | Pass (exit 0) | Storage write failure & retry |
| `shared-menu.test.py` | Pass (exit 0) | Hamburger navigation |
| `project-assignment.test.py` | Pass (exit 0) | Project assignment on compact screens |
| `task-sheet-actions.test.py` | Pass (exit 0) | Task entry & simulated recording |
| `project-task-dates.test.py` | Pass (exit 0) | Scheduled dates in project cards |
| `advisor-date-only.test.py` | Pass (exit 0) | Date-only tasks at local midnight |
| `advisor-card-chips.test.py` | Pass (exit 0) | Card tag colors on state change |
| `weekly-series.test.py` | Pass (exit 0) | Independent recurring task storage |

## Phase 0B/0C Targeted Reproduction Suite

Executed on `2026-12-15` (`node --test docs/stabilization/repro/phase0bc-repro.test.mjs`): **6 passed, 0 failed** (duration: ~81ms).

## Phase 1.1-R (2026-12-17, Debian)
- Node 24.24.0: 112/112 passed, 0 skipped (~2.33 s); includes Phase 0D.1 and Node self-host regression files. Historical buggy-behavior repro 0B/0C is not a passing-fix test.
- Playwright 1.56.0, Python 3.12.3, Chromium: all 8 files passed; isolated, read-only checkout, no network.
- Docker actual image build + internal-only HTTP smoke: 8/8 status checks passed.
- Evidence: reports/phase-1-1-r-remediation.md and .json, logs/phase-1-1-r/.
- Live Google OAuth, device notification delivery, full browser-to-Node user-flow and public deployment: not verified.
