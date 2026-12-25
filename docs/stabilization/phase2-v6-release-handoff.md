# فاز ۲ — تکمیل رفع انسداد V6 روی Debian (2026-12-25)

## مبنا و دامنه

- مبنا: 387519b38915cc8e007db07c48be82de6012e512 روی شاخه private/phase2-unified-task-flow؛ مبنای فاز ۱: 0395e8c3cc9bfcfc31457fb0749ea604136c3f77.
- فایل مرجع اصلی (بدون هیچ تغییر): docs/prototypes/phase2/Karnama-Phase2-Task-Composer-Shortcuts-v6.html
- SHA-256: f0a1a2706ee987f5e4d5e138e045afe7b6b977cc2622b2c922c980c2f9c47c06
- کش جدید: karnama-v143-phase2-taskflow.
- محیط اجرایی QA: Debian، Node v24.24.0، Google Chrome 159.0.8154.58، Playwright 1.66.1 از محیط uv ایزوله. هیچ وابستگی یا credential تولیدی برای آزمون‌ها استفاده نشد.
- فقط اصلاحات لازم فاز ۲؛ نه بازطراحی تقویم، نه تغییر پروتوتایپ، نه تغییر مسیرهای API، شناسه‌های فنی برند، migration یا DB schema. backlog ممیزی مستقل UI/UX خارج از دامنه است.
- Production دست‌نخورده است؛ انتشار فقط بعد از تأیید مالک و توصیه‌های release/rollback.

## اصلاحات

1. فرم desktop modal / mobile sheet: عنوان، یادداشت، گزینه‌های بیشتر، فضا/مسئول، پروژه، تکرار و چهار میانبر ۲×۲ تاریخ انجام، ساعت انجام، سررسید و یادآور مطابق ساختار V6؛ حفظ انتخاب‌گر شمسی و کنترل ساعت ۲۴ ساعتهٔ موجود محصول.
2. پنل قدیمی time-panel و فیلد تکراری tf-planned و quickDate حذف شدند. کنترل مستقل تاریخ و ساعت یادآور در پنل خود آن قرار دارد. هیچ تاریخ/سررسید پیش‌فرضی برای عنوان‌تنها ایجاد نمی‌شود.
3. یادآور مستقل به صورت reminderAt کامل با timezone تهران ذخیره می‌شود. normalization قبلاً فیلد کامل را حذف می‌کرد. اکنون مقدار معتبر سازگار با ساعت نمایشی به صورت reminderAt تنها به سرور ارسال می‌شود؛ برای کلاینت/کش قدیمی، twin ناسازگار حذف می‌شود. تاریخ و ساعت یادآور مستقل از تغییر تاریخ انجام یا سررسید است؛ clear صریح هر دو فیلد را پاک می‌کند. یادآور قدیمی date-only در ویرایش بدون تغییر حفظ می‌شود. تکرار کار، تاریخ یادآور را همراه با انتقال occurrence جابه‌جا می‌کند.
4. خطای ساعت‌های خالی kClock که در محاسبه دقیقه ۰ برداشت می‌شد اصلاح شد. ثبت بازه زمانی فقط از تاریخ/ساعت صریح انجام می‌شود. اگر تاریخ شروع پاک شود، فیلدهای پایان و ساعت وابسته نیز پاک می‌شوند. یادآور دست‌نخورده می‌ماند.
5. فرم محدود assignee نیز تاریخ مستقل یادآور دارد و ویرایش private plan بدون تغییر مشترک حفظ شده است. نمایش یادآور در جزئیات و کارت، تاریخ و ساعت را نشان می‌دهد.
6. تست‌های قدیمی فاز ۱ و ۳ که کار بدون تاریخ را در Today جست‌وجو می‌کردند به Tasks هدایت شدند. بررسی ماندگاری واقعی SQLite، داده‌های چندتب و حذف‌ها بدون تضعیف حفظ شدند. UX workspace از کنترل‌های جدید استفاده می‌کند.
7. تست واقعی phase2-taskflow: یادآور بدون تاریخ انجام و سررسید، جلوگیری از ثبت ناقص تاریخ/ساعت، ذخیره API و reload، ویرایش تاریخ و بازه اجرای مستقل، پاک‌کردن یادآور و حفظ بازه؛ کارهای پیرو و in_progress بدون تاریخ؛ ثبت دقیق abort طبیعی SSE فقط هنگام reload عمدی و شمارنده‌های سختگیرانه دیگر.

## بازتولید QA روی Debian

از worktree پروژه:
- export PATH="$HOME/.nvm/versions/node/v24.24.0/bin:$PATH"
- export KARNAMA_CHROMIUM=/usr/bin/google-chrome-stable CHROMIUM_PATH=/usr/bin/google-chrome-stable
- node --test --test-concurrency=1 ./*.test.js ./reminder-server/*.test.cjs ./reminder-server/tests/*.test.mjs
- bash scripts/test-backup-scheduled.sh
- برای هر *.test.py در ریشه: uv run --offline --no-project --with playwright python -u FILE.test.py
- برای phase2-taskflow.test.py با KARNAMA_LOCALE=fa-IR و en-US؛ برای clock24.test.py و picker-legacy.test.py با CLOCK_LOCALE=fa-IR و en-US.
- لاگ‌ها و اسکرین‌شات‌های واقعی (روی Debian): /tmp/karnama-p2-final-qa/؛ اسکرین‌شات‌های فرم و پنل یادآور در پنج عرض 320/390/525/768/1440 برای هر Locale در fa-IR/ و en-US/. مرجع مقایسه همان HTML هش‌شدهٔ V6 است. اسکرین‌شات و SQLite موقت وارد Git نشده‌اند.

## محدودیت‌ها

- مقایسه با V6 بر پایهٔ ساختار و مشاهده تصویر واقعی است، نه pixel diff؛ کنترل‌های واقعی انتخاب تاریخ و ساعت و وضعیت غیرفعال دکمه ثبت در حالت عنوان خالی از محصول حفظ شده‌اند.
- Chrome واقعی روی Debian و دو Locale تست شده است؛ Firefox، WebKit، دستگاه واقعی موبایل، Push واقعی و OAuth زنده تست نشده‌اند. تست محصول با حساب/SQLite موقت بوده است.
- در بررسی بصری اولیه toastهای باقی‌مانده روی فرم را می‌پوشاندند؛ برای ثبت تصاویر بدون پوشانندگی منتظر پایان toastها شدیم. تغییر سیستم toast خارج از دامنه مصوب بوده و برای ممیزی بعدی باقی می‌ماند.
- استقرار، migration تولید و smoke test زنده انجام نشده‌اند. AGY باید گیت‌های عملیاتی production (backup/restore، rollback، preflight سلامت و migration) را جداگانه اجرا کند.

## توقف انتشار و اصلاح رگرسیون ناپایدار M8

- اجرای نخست فاز ۱ 66/66 پاس شد، اما اجرای تکراری پیش از commit نشان داد M8 در ۲ assertion شکست خورد: 64/66، SQLite counts=[0,1]. به همین دلیل commit و push متوقف شد.
- بررسی نشان داد پیام‌های وضعیت نباید در حضور LOCAL_DRAFTS (تغییر فقط در حافظه) به طور عمومی success نمایش دهند. Retry و recovery از snapshot تب همتا باید تغییر فقط در حافظه را نیز در نظر بگیرند.
- شرط ایمنی renderSyncNotice و آستانهٔ Retry/پیام وضعیت عمومی بر وجود LOCAL_DRAFTS حساس شد؛ شنوندهٔ storage امکان ثبت draftهای حافظه‌ای را پس از دریافت snapshot تب دیگر نیز دارد.
- تست M8 پیش از Reload آفلاین به جای تأخیر ثابت، اثبات ذخیرهٔ هر دو رکورد در snapshot اتمیک را انتظار می‌کشد؛ نمایش خطا و وجود draft در تب باز نیز پیش از Retry بررسی می‌شود. هیچ assertion ماندگاری SQLite حذف نشده و timeout شبکه به‌صورت عمومی نادیده گرفته نشده است.
- ۵ تکرار مستقل M8 با تعویض نقش تب‌ها، ایجاد ویرایش قبلی و overlap همگام‌سازی، خرابی snapshot/state/journal، Reload آفلاین و اثبات SQLite دقیقاً یک بار: 5/5 PASS، شمارنده‌های خطای مرورگر صفر.
- لاگ اجرای شکست: /tmp/karnama-p2-final-qa/recheck/phase1-offline-save.test.py.log؛ اجرای موفق نهایی و آزمون تکراری: /tmp/karnama-p2-final-qa/final-m8/.

## نتیجه نهایی گیت‌ها — READY FOR RELEASE HANDOFF (NOT DEPLOYED)

- Node v24.24.0: 302/302، fail/cancelled/skipped=0.
- Backup script: PASS.
- Browser: 15/15 اسکریپت ریشه PASS روی نسخه نهایی؛ فاز ۲ در هر دو Locale fa-IR/en-US (۵ سناریو)، فاز ۱ 66/66، فاز 3 e2e: 17/17، فاز 3.1: 19/19، UX workspaces و ۱۰ اسکریپت دیگر PASS.
- clock24 و picker-legacy در fa-IR/en-US PASS؛ بررسی عرض‌های 320، 390، 525، 768، 1440.
- صفر خطای غیرمنتظرهٔ مرورگر، HTTP و requestfailed و unhandled rejection در گیت‌های دقیق فاز ۱ و ۲. فاز ۲ در هر Locale، یک SSE abort مورد انتظار هنگام reload صریح داشت.
- رخدادهای شبکهٔ مورد انتظار فاز ۱ در اجرای نهایی: ALL PAGES expected_console_net=86 expected_req_failures=106.
- فایل مرجع V6 بدون تغییر و SHA-256 منطبق است. در Dockerfile.web فقط فایل‌های واقعی محصول کپی می‌شوند و docs/prototypes منتشر نمی‌شود.
- مالک commit/push به شاخهٔ private/phase2-unified-task-flow را تأیید کرده است. هیچ deploy/merge به main یا upstream مجاز نشده است.
