"""E2E browser test for Integrated Calendar Functional Upgrade (UC-01 .. UC-10):
  UC-01 Daily scheduled hours summary (Week & Day)
  UC-02 Separation & ordering inside Week columns (timed / date-only / deadline)
  UC-03 Quick move +/-1 day, +/-30m duration, quick status toggle
  UC-04 Collapsible «کارهای بدون زمان» drawer + 1-click schedule
  UC-05 Project filter <select>
  UC-06 Monthly Gantt today marker line + workspace/project grouping
  UC-07 Non-blocking conflict helper (move to earliest free slot)
  UC-08 Quick Jalali date jump control
  UC-09 Day view daily-log indicator
  UC-10 Responsive 320px/390px/1440px zero overflow, zero errors/dialogs.
"""
import os, sys, time, tempfile, subprocess, urllib.request
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.abspath(__file__))
tmp = tempfile.mkdtemp(prefix="karnama-cal-ux-")
DB_PATH = os.path.join(tmp, "k.sqlite")
BOOT_SECRET = "cal-ux-browser-secret-0123456789"
API_PORT = 19790
WEB_PORT = 19789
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
            const r = await fetch('/workspace/bootstrap', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({displayName: 'کاربر تقویم', bootstrapSecret: secret})});
            return r.status;
        }""", BOOT_SECRET)
        check("bootstrap owner", boot in (200, 201), f"status={boot}")
        page.reload(wait_until="networkidle")

        # Seed a timeless task + a daily log for today + two overlapping timed tasks on today
        page.click('#sideNav [data-nav="tasks"]')
        page.wait_for_selector("#tasks-qa-input")
        page.fill("#tasks-qa-input", "کار بدون زمان تقویم")
        page.click('#tasks-quick-add button[type="submit"]')
        page.wait_for_timeout(200)

        page.click('#sideNav [data-nav="today"]')
        page.fill("#today-log-input", "لاگ روز تقویم")
        page.click('#today-log-form button[type="submit"]')
        page.wait_for_timeout(300)

        # Create 2 overlapping timed tasks today via Calendar
        page.click('#sideNav [data-nav="calendar"]')
        page.wait_for_selector(".week-grid")
        today_date = page.evaluate("() => new Date().toISOString().slice(0,10)")

        for title in ["جلسه هم‌پوشان الف", "جلسه هم‌پوشان ب"]:
            page.locator('.day-col.today .day-add').click()
            page.fill("#tf-title", title)
            page.click('[data-sc="time"]')
            page.fill("#tf-p-start-hour", "10")
            page.fill("#tf-p-start-minute", "00")
            page.fill("#tf-p-end-hour", "11")
            page.fill("#tf-p-end-minute", "00")
            page.click('#taskForm button[type="submit"]')
            page.wait_for_selector("#dialogWrap.open", state="detached")
            page.wait_for_timeout(150)

        # UC-01: Daily scheduled hours summary in Week header
        check("UC-01 week shows scheduled hours badge", page.locator(".day-col.today .cal-dur-badge").count() == 1)

        # UC-08: Quick Jalali jump control present
        check("UC-08 quick Jalali jump control present", page.locator('[data-action="cal-jump-go"]').count() == 1)

        # UC-04: Collapsible timeless backlog drawer + 1-click schedule
        page.click('[data-action="cal-backlog-toggle"]')
        page.wait_for_selector('[data-action="cal-assign-timeless"]')
        page.locator('[data-action="cal-assign-timeless"]').first.click()
        page.wait_for_timeout(200)
        check("UC-04 assigns timeless task from drawer", "کار بدون زمان تقویم" in page.inner_text(".week-grid"))

        # UC-02: Separation label «بدون ساعت» appears inside Week column
        check("UC-02 date-only planned separated clearly", "بدون ساعت" in page.inner_text(".week-grid"))

        # UC-03 + UC-07: Quick popover + duration edit + conflict move-to-free-slot
        page.locator(".day-col.today .cal-chip-qbtn").first.click()
        page.wait_for_selector('[data-action="cal-q-dur"]')
        check("UC-03 quick duration/move/status controls present", page.locator('[data-action="cal-q-move"]').count() == 2 and page.locator('[data-action="cal-q-dur"]').count() == 2)
        check("UC-07 conflict resolve button offered", page.locator('[data-action="cal-q-resolve"]').count() == 1)
        page.click('[data-action="cal-q-resolve"]')
        page.wait_for_selector("#dialogWrap.open", state="detached")
        page.wait_for_timeout(200)

        # UC-09: Day view daily-log indicator & duration badge
        page.click('[data-action="cal-tab"][data-tab="day"]')
        page.wait_for_selector(".cal-day-card")
        check("UC-01 day header shows duration badge", page.locator(".cal-day-card .cal-dur-badge").count() == 1)
        check("UC-09 day view shows daily log indicator", "لاگ روزانه" in page.inner_text(".cal-day-card"))

        # UC-06: Monthly Gantt today line & workspace grouping
        page.click('[data-action="cal-tab"][data-tab="month"]')
        page.click('[data-action="cal-gantt-toggle"]')
        page.wait_for_selector(".gantt-scroll")
        check("UC-06 Gantt renders today line", page.locator(".gantt-today-line").count() >= 1)
        check("UC-06 Gantt renders workspace group header", page.locator(".gantt-group-head").count() >= 1)

        # UC-10: Responsive zero overflow at 320px, 390px, 1440px
        for w in [320, 390, 1440]:
            page.set_viewport_size({"width": w, "height": 844})
            page.wait_for_timeout(120)
            ov = page.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth + 1")
            check(f"UC-10 no horizontal overflow at {w}px", not ov)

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
