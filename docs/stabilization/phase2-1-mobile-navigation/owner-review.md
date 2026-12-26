# Mobile V2 navigation restoration — v148

- Scope: mobile navigation only; existing desktop navigation, task flows and backend unchanged. Baseline worktree: private/phase2-1-production-uiux-correction (uncommitted v147 fixes preserved).
- Reference: Karnama-UIUX-Compact-MobileFirst-v2.html, SHA-256 70f279f9dbea69af3f94993063ff0bd92511e022927c0f2455c925289ed90646 (verified original from owner Library).
- Below 768px: Today / Tasks / Add / Calendar / More, in RTL reading order; central Add opens existing canonical composer; prior floating Add/Mic controls removed; voice remains available under More and in the existing task composer. More exposes all five other existing destinations. Existing accessible dialog retained instead of prototype-only dummy menu.
- Cache: karnama-v148-mobile-nav-v2. Local preview serves the new SW; no production changes.
- Node v24.24.0: 316/316 pass; backup script pass; git diff --check pass. Mobile nav browser suite EXIT=0, with zero page, console, HTTP, request, native dialog and unhandled rejection errors; widths 320/390/700/767/768 verified. Workspace suite EXIT=0 (test proxy logged a broken pipe at teardown). Test proxy now forwards /site/ and /auth/ like production, rather than treating them as static files. No errors suppressed.
- Final browser regression: 17/17 suites PASS, including offline recovery and mobile navigation. Results verified from /tmp/karnama-v148-qa/browser-summary.log. Existing v147 reports remain historical, not evidence for v148.
- Owner explicitly approved commit, push and production deployment after green gates. Physical device testing remains unverified in automated QA.
