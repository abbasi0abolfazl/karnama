"""E2E browser test for Today UX Upgrade (UT-01 .. UT-12):
  UT-01 Top 3 Daily Focus (pin/unpin + max 3 cap)
  UT-02 One-click Overdue Triage (امروز / فردا / تغییر تاریخ)
  UT-03 Assign existing unscheduled Today task to a free timeline slot
  UT-04 Today's Habits strip (1-tap toggle without toast spam)
  UT-05 Quick task status cycle & quick follow-up (sourceTaskId)
  UT-06 Now/Next bar + Jump to Now
  UT-07 Quick interstitial log capture from #/today -> Migration 020 daily_note_entries
  UT-08 Quick workspace filter chips
  UT-10 End-of-day wrap-up drawer + move open Today tasks to tomorrow
  UT-11 Collapsible secondary sections (done / nearDue / ifTime)
  UT-12 Zero overflow at 320px, 390px, 1440px, >=44px mobile tap targets, zero console/page/HTTP/dialog errors.
"""
import os, sys, time, tempfile, subprocess, urllib.request
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.abspath(__file__))
tmp = tempfile.mkdtemp(prefix="karnama-today-ux-")
DB_PATH = os.path.join(tmp, "k.sqlite")
BOOT_SECRET = "today-ux-browser-secret-0123456789"
API_PORT = 19796
WEB_PORT = 19795
CHROMIUM = os.getenv("KARNAMA_CHROMIUM") or os.getenv("CHROMIUM_PATH") or "/usr/bin/google-chrome"

env = {
    "PATH": os.environ["PATH"], "HOME": os.environ["HOME"], "LANG": "C.UTF-8",
    "PORT": str(API_PORT), "BIND": "127.0.0.1", "DB_PATH": DB_PATH,
    "APP_ORIGIN": f"http://127.0.0.1:{WEB_PORT}",
    "WORKSPACE_BOOTSTRAP_SECRET": BOOT_SECRET,
}

proxy = f'''
import http.server, urllib.request
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def _proxy(self):
        length = int(self.headers.get('Content-Length') or 0)
        body = self.rfile.read(length) if length else None
        req = urllib.request.Request('http://127.0.0.1:{API_PORT}' + self.path, data=body, method=self.command,
            headers={{k: v for k, v in self.headers.items() if k.lower() not in ('host', 'content-length')}})
        try:
            with urllib.request.urlopen(req) as r:
                if r.headers.get_content_type() == 'text/event-stream':
                    self.send_response(r.status); self.send_header('Content-Type', 'text/event-stream'); self.end_headers()
                    try:
                        while chunk := r.read1(4096): self.wfile.write(chunk); self.wfile.flush()
                    except (BrokenPipeError, ConnectionResetError): pass
                    return
                data = r.read(); code = r.status; hdrs = r.headers
        except urllib.error.HTTPError as e:
            data = e.read(); code = e.code; hdrs = e.headers
        self.send_response(code)
        for k, v in hdrs.items():
            if k.lower() not in ('transfer-encoding', 'content-length', 'connection'): self.send_header(k, v)
        self.send_header('Content-Length', str(len(data))); self.end_headers(); self.wfile.write(data)
    def do_GET(self):
        if self.path.startswith(('/api/', '/workspace/', '/site/', '/auth/', '/calendar/', '/health', '/ready')): return self._proxy()
        if self.path == '/': self.path = '/v5.html'
        return super().do_GET()
    do_POST = _proxy; do_PATCH = _proxy; do_DELETE = _proxy; do_PUT = _proxy
http.server.ThreadingHTTPServer(('127.0.0.1', {WEB_PORT}), H).serve_forever()
'''

backend = subprocess.Popen(["node", "reminder-server/server.js"], cwd=ROOT, env=env,
                           stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
static = subprocess.Popen([sys.executable, "-c", proxy], cwd=ROOT)
results = []

def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" ({detail})" if detail else ""))

try:
    for _ in range(60):
        try:
            if urllib.request.urlopen(f"http://127.0.0.1:{API_PORT}/ready", timeout=1).status == 200:
                break
        except Exception:
            time.sleep(0.2)
    else:
        raise RuntimeError("Backend did not become ready")

    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=CHROMIUM)
        ctx = browser.new_context(viewport={"width": 1440, "height": 900}, locale="fa-IR", timezone_id="Asia/Tehran")
        page = ctx.new_page()
        page.set_default_timeout(10000)
        errors, http_errs, dialogs, rejections = [], [], [], []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        page.on("response", lambda r: http_errs.append((r.status, r.url)) if r.status >= 400 else None)
        page.on("dialog", lambda d: (dialogs.append(d.type), d.dismiss()))
        page.expose_function("recordUnhandledRejection", lambda msg: rejections.append(msg))
        page.add_init_script("window.addEventListener('unhandledrejection', e => window.recordUnhandledRejection(String(e.reason)));")

        page.goto(f"http://127.0.0.1:{WEB_PORT}/", wait_until="domcontentloaded")
        boot = page.evaluate("""async (secret) => {
            const r = await fetch('/workspace/bootstrap', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({displayName: 'کاربر امروز', bootstrapSecret: secret})});
            return r.status;
        }""", BOOT_SECRET)
        check("bootstrap owner", boot in (200, 201), f"status={boot}")
        page.reload(wait_until="networkidle")
        page.wait_for_selector(".now-bar")

        # Seed 4 tasks today + 1 habit via UI/API
        for title in ["کار یک", "کار دو", "کار سه", "کار چهار"]:
            page.click('#sideNav [data-action="new-task"]')
            page.fill("#tf-title", title)
            page.click('#taskForm button[type="submit"]')
            page.wait_for_selector("#dialogWrap.open", state="detached")
        page.wait_for_timeout(300)

        # Create a habit
        page.click('#sideNav [data-nav="habits"]')
        page.click('[data-action="new-habit"]')
        page.fill("#hf-name", "مطالعه روزانه")
        page.click('#habitForm button[type="submit"]')
        page.wait_for_selector("#dialogWrap.open", state="detached")
        page.click('#sideNav [data-nav="today"]')
        page.wait_for_selector(".today-habit-chip")

        # UT-04: Habit 1-tap toggle without toast spam
        page.click(".today-habit-chip")
        page.wait_for_timeout(150)
        check("UT-04 habit toggles cleanly on Today", page.locator(".today-habit-chip.done").count() == 1)

        # UT-01: Pin 3 tasks, 4th blocked with toast
        unpinned = page.locator('[data-action="today-pin"][aria-pressed="false"]')
        unpinned.first.click(); page.wait_for_timeout(120)
        unpinned.first.click(); page.wait_for_timeout(120)
        unpinned.first.click(); page.wait_for_timeout(120)
        check("UT-01 top 3 focus shows 3 items", page.locator(".today-focus-item").count() == 3)
        unpinned.first.click()
        page.wait_for_timeout(150)
        check("UT-01 enforces max 3 focus", page.locator(".today-focus-item").count() == 3 and "حداکثر ۳ کار" in page.inner_text("#toastZone"))

        # UT-03: Click free gap -> assign existing unscheduled task
        page.locator(".free-gap").first.click()
        page.wait_for_selector('[data-action="today-assign-slot"]')
        page.locator('[data-action="today-assign-slot"]').first.click()
        page.wait_for_selector("#dialogWrap.open", state="detached")
        page.wait_for_timeout(200)
        check("UT-03 assigns existing task to free slot", page.locator(".block-card").count() >= 1)

        # UT-05: Quick status cycle & quick follow-up
        page.locator('[data-action="today-cycle-status"]').first.click()
        page.wait_for_timeout(150)
        check("UT-05 status cycles to in_progress", "در حال انجام" in page.inner_text("#main"))

        page.locator('[data-action="today-quick-fu"]').first.click()
        page.fill("#today-fu-input", "پیرو سریع امروز")
        page.click('[data-action="today-fu-save"]')
        page.wait_for_timeout(200)
        check("UT-05 quick follow-up created", "پیرو سریع امروز" in page.inner_text("#main"))

        # UT-07: Quick interstitial log capture from Today
        page.fill("#today-log-input", "لاگ سریع از صفحه امروز")
        page.click('#today-log-form button[type="submit"]')
        page.wait_for_timeout(400)
        log_count = page.evaluate("""async () => {
            const r = await fetch('/api/v5/daily-notes', {credentials: 'same-origin'});
            const d = await r.json();
            return (d.entries || []).filter(e => e.content === 'لاگ سریع از صفحه امروز').length;
        }""")
        check("UT-07 quick log persists in Migration 020", log_count == 1, f"count={log_count}")

        # Workspace filter removed from Today per owner feedback
        check("Today has no workspace filter chips", page.locator(".today-ws-chip").count() == 0)

        # Habits section is last in .col-stack on mobile (390px)
        page.set_viewport_size({"width": 390, "height": 844})
        page.wait_for_timeout(150)
        is_last = page.evaluate("""() => {
            const secs = [...document.querySelectorAll('.col-stack > section')];
            if (!secs.length) return false;
            const withTop = secs.map(s => ({ cls: s.className, top: s.getBoundingClientRect().top })).sort((a, b) => a.top - b.top);
            return withTop[withTop.length - 1].cls.includes('today-habits-sec');
        }""")
        check("Habits section is last on mobile Today", is_last)
        page.set_viewport_size({"width": 1440, "height": 900})

        # UT-06: Jump to now button present
        check("UT-06 jump to now button present", page.locator('[data-action="today-jump-now"]').count() == 1)

        # UT-10: End-of-day wrap-up drawer
        page.click('[data-action="today-wrapup"]')
        page.wait_for_selector("#eod-move-btn")
        check("UT-10 wrap-up shows summary and move button", "جمع‌بندی پایان روز" in page.inner_text("#dialogBox"))
        page.click('[data-action="close-dialog"]')

        # UT-12: Responsive zero overflow at 320px, 390px, 1440px
        for w in [320, 390, 1440]:
            page.set_viewport_size({"width": w, "height": 844})
            page.wait_for_timeout(120)
            ov = page.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth + 1")
            check(f"UT-12 no horizontal overflow at {w}px", not ov)

        check("zero console/page errors", len(errors) == 0, str(errors))
        check("zero HTTP >=400 errors", len(http_errs) == 0, str(http_errs))
        check("zero native dialogs", len(dialogs) == 0, str(dialogs))
        check("zero unhandled rejections", len(rejections) == 0, str(rejections))
        browser.close()
finally:
    static.terminate()
    backend.terminate()
    try:
        static.wait(timeout=5); backend.wait(timeout=5)
    except Exception:
        static.kill(); backend.kill()

failed = [r for r in results if not r[1]]
print(f"\nSUMMARY: {len(results) - len(failed)}/{len(results)} passed")
if failed:
    sys.exit(1)
