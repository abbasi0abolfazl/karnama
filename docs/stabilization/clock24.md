# Inline 24-hour clocks

Approved reference — Karnama-Time-24h-v2.html, 2026-12-24. Base b806ecf1e250cfa5894af789c9ea2f959277eca4.

Shared kClock in picker.js normalizes Latin, Persian and Arabic digits. The original fields retain canonical HH:mm values. Invalid partial edits block the V5 form or Legacy action. An empty optional time clears the original value. Block endpoints use minutes, with 1440 accepted only for the end. No schema or API change. The two block clocks share one row on narrow screens. Cache version karnama-v138-clock24.

V5 covers block start/end, assignee and habit reminders. Legacy covers defer, follow-up, rescheduling and outbox edits. Time-bearing localized status messages use h23. The separate task composer keeps its existing parser and inline fields.

The browser regression fixture now follows personal-only bootstrap, creates the first shared workspace explicitly, forwards account and calendar requests and streams SSE. During logout a version event previously triggered a state read after session invalidation. Close the stream before requesting logout while retaining the existing cleanup.

## Verification

Use Node 24, npm ci in reminder-server, disposable SQLite, Python Playwright and Chromium. Use only test fixtures.

```bash
TZ=UTC node --test --test-concurrency=1 --test-reporter=tap ./*.test.js ./reminder-server/*.test.cjs ./reminder-server/tests/*.test.mjs
bash scripts/test-backup-scheduled.sh
for lang in fa-IR en-US; do
  CLOCK_LOCALE="$lang" python clock24.test.py
  CLOCK_LOCALE="$lang" python picker-legacy.test.py
done
python phase3-1-browser.test.py
```

Set KARNAMA_CHROMIUM and CHROMIUM_PATH to the local Chromium executable if needed. Check a block 13:37–15:45, edit the end to 24:00 and reopen after sync. Reject 24:01, minute 60 and reversed or equal ranges. Create, edit and clear a habit reminder and verify after reload. Confirm optional Legacy times can be cleared and defer requires a valid time.

Physical mobile acceptance, delivery of push notifications and Google Calendar are separate checks. Existing Google Calendar export constrains duration to 5–720 minutes. No routing or storage policy change is included. No deployment is implied.
