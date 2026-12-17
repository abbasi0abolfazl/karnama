# Karnama | Phase 2.5 handoff

Design review only. No UI option has been approved for production. No deployment, merge or upstream PR update. Base 278c1ff plus local integration work in progress. This checkpoint supersedes earlier release-readiness conclusions.

## Review on another machine

Open any file directly, or serve only the preview directory on loopback.

    python3 -m http.server 8787 --bind 127.0.0.1 --directory docs/design/phase-2.5

- [A · Minimal](docs/design/phase-2.5/Karnama-A-Minimal.html) starts with the task list and compact day.
- [B · Calendar](docs/design/phase-2.5/Karnama-B-Calendar.html) starts with the hourly week. Select a free slot or use the interval editor. Scroll the grid horizontally on phones.
- [C · Balanced](docs/design/phase-2.5/Karnama-C-Balanced.html) starts with the daily plan and unscheduled queue.

Each file is independent. Tasks and projects use browser storage. Use More > Backup for JSON transfer. Only use sample data. The demo has one interval per task, no cross-midnight blocks, no separate deadline and no live identity, reminders, provider access or synchronization. Secondary screens are wireframes. The form uses the native date picker with a Persian date label.

Review capture, planning, search, changing day, overlap suggestion, completion, undo, project navigation and JSON roundtrip. Check phone, tablet and desktop. No additional decision engine is in scope.

    CHROMIUM_PATH=/usr/bin/google-chrome uv run --with playwright python3 docs/design/phase-2.5/check.py

## Resume engineering

Read AGENTS.md first. Use Node 24, isolated SQLite and synthetic configuration. Use .env.example as a template, never commit credentials or runtime databases. Review docs/deployment/self-host-local.md before local startup. Never use a real workspace for tests. The new browser suite needs a free loopback port 18080 and Node on PATH.

    node --test ./*.test.js ./reminder-server/*.test.cjs ./reminder-server/tests/*.test.mjs docs/stabilization/repro/phase0d1-regression.test.mjs
    export CHROMIUM_PATH=/usr/bin/google-chrome
    for f in ./*.test.py; do uv run --with playwright python3 "$f" || exit 1; done

Prior audit on local work in progress: 115/116 Node tests, 9/9 Python suites. Hold merge. Recheck session continuity across tabs, account separation, delegation views and the failing identity test before release. Preserve personal offline data. Then verify Persian interval parsing and title cleanup, free month navigation on empty calendars, state after reload, touch target size and a consistent scope for All Tasks. Validate reminder offsets of 15 and 5 minutes separately from device delivery. Google Calendar remains optional. Live event sync and device notification delivery are unverified.

Keep private operational diagnostics, local addresses, OAuth material and user data outside Git. Existing historical reports describe earlier snapshots. Review design with the owner before changing the product UI. Personal sync is deferred until the task, deadline and multiple-block model is agreed.
