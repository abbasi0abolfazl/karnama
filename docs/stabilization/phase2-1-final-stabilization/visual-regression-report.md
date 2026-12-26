# Visual Regression Report — Phase 2.1 Final Stabilization

Screenshots captured directly from the live running demo (`http://127.0.0.1:38410/`) via headless Google Chrome CDP in `/tmp/karnama-p21-correction-preview/screenshots/`:
- Desktop (`1440×900`): `desktop-1440-today.png`, `desktop-1440-tasks.png`, `desktop-1440-cal-week.png`, `desktop-1440-cal-day.png`, `desktop-1440-cal-month.png`, `desktop-1440-projects.png`, `desktop-1440-workspaces.png`, `desktop-1440-habits.png`, `desktop-1440-review.png`, `desktop-1440-composer.png`.
- Mobile (`390×844`): `mobile-390-today.png`, `mobile-390-tasks.png`, `mobile-390-cal-month.png`.

## Visually Verified Fixes
- **Today (`desktop-1440-today.png`):** Accurate header count (`۶ کار باز برای امروز · ۳ در حال انجام`), all shared-workspace scheduled tasks visible in both list & timeline, completed `07:30–08:00` muted on timeline, clear `آزاد  ۱ ساعت` / `۲ ساعت` / `۳۰ دقیقه` labels with zero dot collision, multi-day continuation clearly shown as `از ۱۴:۳۰ / ادامه تا روز بعد`.
- **Calendar Week (`desktop-1440-cal-week.png`):** Zero duplicate top-left `+ افزودن کار` button; every single execution time readable in full with zero ellipsis truncation.
- **Mobile Today (`mobile-390-today.png`):** Compact 2-line `.now-bar` wraps cleanly without clipping; zero horizontal overflow.

## Minor Non-Blocking Visual Note
- In Today's page subtitle (`۶ کار باز برای امروز · ۳ در حال انجام`), the middle dot `·` next to Persian digit `۳` can appear slightly close visually depending on font hinting.

## Unverified Widths / Engines
- Full automated multi-viewport Playwright matrix (`320..1920px`, `en-US`, 200% zoom, Firefox/WebKit) remains blocked by missing Python `playwright` / `pip3` on this host.
- Three original HTML prototype files (`Desktop V4`, `Mobile V2`, `Calendar Final V1`) are not present on this Debian host; only `Composer V6` is present and hash-verified.
