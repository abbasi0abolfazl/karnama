# Visual Regression & Mobile Freeze Report — Phase 2.1 (`v146`)

- **Calendar Final V1:** `Karnama-Unified-Task-Calendar-Final-v1.html` (`SHA-256: 4b181cc25dbc8a0146d6f2d23a1d839a85645db20770272387f7e10be7a41de1`)
- **Desktop V4 Reference:** `Karnama-UIUX-Desktop-Visual-v4.html` (`SHA-256: 61fc33bf9fa257c4a3aec6b8f939f8d544d645dadbf14af82697926edb100325`)
- **Mobile V2 Frozen Reference (non-calendar):** `Karnama-UIUX-Compact-MobileFirst-v2.html` (`SHA-256: 70f279f9dbea69af3f94993063ff0bd92511e022927c0f2455c925289ed90646`)

## Mobile Non-Calendar Freeze (`<768px`)
- Non-calendar desktop visual refinements in `v5.html` remain strictly wrapped inside `@media(min-width:768px)`.
- Non-calendar mobile visual items `U15` and `U23` remain explicitly owner-deferred.
- Mobile overflow verified at zero across `320×568`, `390×844`, `768×1024`, and `360..1920px`.

## Desktop V4, Calendar Final V1 & Composer V6 Inspection
Inspected fresh rendered Chromium screenshots under `/tmp/karnama-p21-preview/screenshots/`:
- `desktop-1440-today.png`, `desktop-1440-cal-day.png`, `desktop-1440-cal-week.png`, `desktop-1440-cal-month.png`, `desktop-1440-tasks.png`, `desktop-1440-workspace.png`, `desktop-1440-composer-today-default.png`
- `mobile-390-today.png`, `mobile-390-tasks.png`, `mobile-390-cal-month.png`, `mobile-390-cal-week.png`

Verified visually:
- Today Desktop two-column layout powered strictly by scheduled Tasks and free gaps (`+ کار جدید`), muted done task, nonblocking `تداخل` tag on overlapping intervals, start-time-only task showing `ساعت ۱۴:۰۰` with no invented duration.
- Composer opened from Today displays `تاریخ انجام = امروز` cleanly inside the V6 shortcut grid with focus on `#tf-title` and zero `#tf-block` selector.
- Month mobile view displays `.evdot` task dots (`U04`) with zero horizontal overflow.
- Workspace view shows `برنامهٔ مشترک پیش رو` populated by scheduled workspace Tasks with zero legacy block buttons.
