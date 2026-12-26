# Visual Regression Report — Phase 2.1 Correction (`v147`)

## Prototype & Automation Environment Limitations
- **Missing local prototype HTML files:** `Karnama-UIUX-Desktop-Visual-v4.html`, `Karnama-UIUX-Compact-MobileFirst-v2.html`, and `Karnama-Unified-Task-Calendar-Final-v1.html` are not present on this Debian host. Only `Karnama-Phase2-Task-Composer-Shortcuts-v6.html` is present and verified.
- **Browser automation availability:** Python `playwright` is not installed on this host, so automated multi-viewport Playwright screenshot diffs across `320..1920px` and `fa-IR`/`en-US` were **not executed**.
- **Chrome / Firefox binaries:** `/usr/bin/google-chrome` and `/usr/bin/firefox` are installed.
- **Mobile freeze guarantee:** All new layout/density overrides in `v5.html` are strictly wrapped inside `@media(min-width:768px)` / `@media(min-width:1024px)`.
- **Live Debian preview:** Running at `http://127.0.0.1:38410/` (backend `http://127.0.0.1:38411/`) for direct owner visual inspection.
