"""E2E browser test for Habits Page Functional Upgrade (UH-01 .. UH-10):
  UH-01 Today & weekly habits summary strip
  UH-02 Quick habit filters (همه / امروز در برنامه / باقی‌مانده امروز)
  UH-03 Fast large-step & complete controls (+15/+30/تکمیل هدف)
  UH-04 Schedule-aware consistency streak badge
  UH-05 Expandable 28-day history grid
  UH-06 Quick link to Daily Log (#/report)
  UH-07 Collapsible آرشیوشده‌ها collapsed by default
  UH-08 In-app delete confirmation offering Archive (zero native dialogs)
  UH-09 Clean mobile controls layout & >=44px targets
  UH-10 Silent online save (no toast spam) & zero overflow at 320px/390px/1440px.
"""
import os, sys, time, tempfile, subprocess, urllib.request
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.abspath(__file__))
tmp = tempfile.mkdtemp(prefix="karnama-hab-ux-")
DB_PATH = os.path.join(tmp, "k.sqlite")
BOOT_SECRET = "habits-ux-browser-secret-0123456789"
API_PORT = 19782
WEB_PORT = 19781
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
            const r = await fetch('/workspace/bootstrap', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({displayName: 'کاربر عادت', bootstrapSecret: secret})});
            return r.status;
        }""", BOOT_SECRET)
        check("bootstrap owner", boot in (200, 201), f"status={boot}")
        page.reload(wait_until="networkidle")

        page.click('#sideNav [data-nav="habits"]')
        page.wait_for_selector(".habit-summary")

        # Create a duration habit (60 min)
        page.click('[data-action="new-habit"]')
        page.fill("#hf-name", "مطالعه عمیق")
        page.select_option("#hf-type", "duration")
        page.fill("#hf-target", "60")
        page.click('#habitForm button[type="submit"]')
        page.wait_for_selector("#dialogWrap.open", state="detached")
        page.wait_for_selector(".habit-row")

        # UH-01: Summary strip
        sum_text = page.inner_text(".habit-summary")
        check("UH-01 summary strip shows today & weekly counts", "عادت امروز" in sum_text and "هدف هفتگی" in sum_text, sum_text)

        # UH-02: Quick habit filters
        check("UH-02 filter chips present", page.locator('[data-action="habit-filter"]').count() == 3)
        page.click('[data-action="habit-filter"][data-filter="rem"]')
        page.wait_for_timeout(100)
        check("UH-02 remaining filter shows incomplete habit", page.locator(".habit-row").count() == 1)
        page.click('[data-action="habit-filter"][data-filter="all"]')

        # UH-03 + UH-10: Quick steps + silent online save (no toast spam)
        page.click('[data-action="habit-step"][data-d="15"]')
        page.click('[data-action="habit-step"][data-d="30"]')
        page.wait_for_timeout(150)
        check("UH-03 +15 and +30 steps accumulate to 45", "۴۵" in page.inner_text(".habit-val"))
        page.click('[data-action="habit-complete"]')
        page.wait_for_timeout(150)
        check("UH-03 complete target sets value to 60", "۶۰" in page.inner_text(".habit-val"))
        check("UH-10 zero noisy pending toast online", "روی دستگاه ذخیره شد" not in page.inner_text("#toastZone"))

        # UH-04: Schedule-aware consistency streak badge
        check("UH-04 consistency streak badge shown", "تداوم برنامه" in page.inner_text(".habit-row"))

        # UH-05: Expandable 28-day history grid
        page.click('[data-action="habit-month-toggle"]')
        page.wait_for_selector(".habit-month-grid")
        check("UH-05 28-day history grid renders 28 cells", page.locator(".habit-month-cell").count() == 28)

        # UH-06: Quick link to Daily Log
        check("UH-06 daily log link present", page.locator('button:has-text("ثبت در لاگ روزانه")').count() == 1)

        # UH-08 + UH-07: In-app delete confirmation offering Archive -> collapsed archived section
        page.locator('[data-action="delete-habit"]').first.click()
        page.wait_for_selector("#hd-archive-btn")
        check("UH-08 in-app delete dialog recommends archive", "آرشیو (حفظ تاریخچه)" in page.inner_text("#dialogBox"))
        page.click("#hd-archive-btn")
        page.wait_for_timeout(200)

        arch_btn = page.locator('[data-action="habit-arch-toggle"]')
        check("UH-07 archived section collapsed by default", arch_btn.get_attribute("aria-expanded") == "false")
        arch_btn.click()
        page.wait_for_timeout(100)
        check("UH-07 archived section expands on click", page.locator('[data-action="habit-arch-toggle"]').get_attribute("aria-expanded") == "true")

        # UH-09 / UH-10: Responsive zero overflow at 320px, 390px, 1440px
        for w in [320, 390, 1440]:
            page.set_viewport_size({"width": w, "height": 844})
            page.wait_for_timeout(120)
            ov = page.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth + 1")
            check(f"UH-10 no horizontal overflow at {w}px", not ov)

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
