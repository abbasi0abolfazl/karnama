# Karnama V5 — Approved Design Freeze Reference

- **Authoritative Visual Prototype:** [`docs/design/Karnama-v5-FROZEN.html`](./Karnama-v5-FROZEN.html)
- **Original Source File:** `Karnama-v5-Prototype (2).html` (1,852 lines, user-approved prototype preserved verbatim after privacy/secret verification)
- **SHA-256 Checksum:** `626a5cbc948a1c310ed4d7444dae26a9a6f0f7102f86a29bdf0d8e82055dac3c`
- **Production Implementation:** `v5.html` + `v5-app.js` + `core.js` + `manifest.json` + `sw.js`

## Preserved V5 Design Invariants

1. **Color & Surface Tokens:** Dark theme (`--bg:#0B0C0F`, `--surface:#14161B`, `--surface2:#1B1E25`, `--border:#262A33`, `--text:#F2F4EE`, `--muted:#A8AFBB`, `--lime:#C6F16D`, `--lime-ink:#16200A`, `--danger:#FF8A7A`).
2. **Typography & RTL:** Persian-first `lang="fa" dir="rtl"`, minimum typography floor `12px` (`.bottomnav .badge` updated from `11.5px` to `12px`).
3. **Completion Control:** `44×44px` circular touch target (`.check`) with `26px` ring, `role="checkbox"`, `aria-checked`, and Persian `aria-label`.
4. **Today Dashboard:** Displays Now/Next card, Today's time-block agenda with free-time gaps & conflict tags, incoming triage (when pending), and Today's tasks. **No** habits widget, **no** study widget, and **no** large quick-capture bar on Today.
5. **Add-Task Sheet:** Title input (`عنوان کار (بنویس یا ضبط صدا بزن)`), collapsible `+ یادداشت`, `ساعت انجام کار` panel with selector rows (تاریخ، پروژه، تکرار، مقصد/مسئول) + hour/minute steppers + `بدون ساعت`, progressive disclosure `گزینه‌های بیشتر`, and footer `ضبط صدا` + `ثبت کار`.
6. **Entity Model:** Shared workspaces contain teams and projects; `دانشگاه`, `تدریس`, `تحقیق` are personal projects (never destinations); Task, Time Block, and Habit are independent entities; private planning is never visible to teammates.
7. **Responsive Breakpoints:** Mobile (`≤700px`) bottom navigation + dual FABs (voice + add); Tablet (`701–1023px`) compact 92px rail; Desktop (`≥1024px`) fixed 236px RTL-start sidebar.
8. **Production Hardening Deltas vs. Prototype:** Demo seed data and prototype title (`نمونهٔ نسخهٔ ۵`) removed; hardcoded `آذر ۱۴۰۵` month view replaced with dynamic Jalali calendar + navigation; inline `<script>` externalized to `v5-app.js` for strict CSP (`script-src 'self'`); `core.js` real Persian parser wired; PWA manifest & Service Worker registered. No visual redesign was performed.
