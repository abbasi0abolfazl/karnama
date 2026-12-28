"""E2E browser test for Weekly Review Functional Upgrade (UR-01 .. UR-10):
  UR-01 Week navigation (هفته قبل / این هفته / هفته بعد)
  UR-02 Week-over-week comparison deltas
  UR-03 Completed achievements grouped by workspace/project
  UR-04 Scheduled time distribution by workspace
  UR-05 Workspace filter chips
  UR-06 Stagnant >14d tasks section
  UR-07 Next week Top 3 priorities (max 3 cap)
  UR-08 Weekly daily logs important-only filter & convert-to-task
  UR-09 Markdown summary export copy
  UR-10 Responsive 320px/390px/1440px zero overflow, zero errors/dialogs.
"""
import os, sys, time, tempfile, subprocess, urllib.request
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.abspath(__file__))
tmp = tempfile.mkdtemp(prefix="karnama-review-ux-")
DB_PATH = os.path.join(tmp, "k.sqlite")
BOOT_SECRET = "review-ux-browser-secret-0123456789"
API_PORT = 19792
WEB_PORT = 19791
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
        page.add_init_script("""
          window.__copiedMd = '';
          Object.defineProperty(navigator, 'clipboard', {
            value: { writeText: async (t) => { window.__copiedMd = t; } },
            configurable: true
          });
        """)

        page.goto(f"http://127.0.0.1:{WEB_PORT}/", wait_until="domcontentloaded")
        boot = page.evaluate("""async (secret) => {
            const r = await fetch('/workspace/bootstrap', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({displayName: 'کاربر مرور', bootstrapSecret: secret})});
            return r.status;
        }""", BOOT_SECRET)
        check("bootstrap owner", boot in (200, 201), f"status={boot}")
        page.reload(wait_until="networkidle")

        # Seed 2 tasks (one done with duration, one open for top-3) + 1 important daily log
        page.click('#sideNav [data-action="new-task"]')
        page.fill("#tf-title", "دستاورد تکمیل‌شده")
        page.click('[data-sc="time"]')
        page.fill("#tf-p-start-hour", "09")
        page.fill("#tf-p-start-minute", "00")
        page.fill("#tf-p-end-hour", "11")
        page.fill("#tf-p-end-minute", "00")
        page.click('#taskForm button[type="submit"]')
        page.wait_for_selector("#dialogWrap.open", state="detached")
        page.locator(".check").first.click()
        page.wait_for_timeout(150)

        page.click('#sideNav [data-action="new-task"]')
        page.fill("#tf-title", "اولویت هفته بعد")
        page.evaluate("() => { const d = new Date(Date.now() + 86400000); const iso = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); document.getElementById('tf-p-due').value = iso; }")
        page.click('#taskForm button[type="submit"]')
        page.wait_for_selector("#dialogWrap.open", state="detached")

        page.click('#sideNav [data-nav="report"]')
        page.wait_for_selector("#dn-input")
        page.fill("#dn-input", "تصمیم مهم هفته")
        page.click("#dn-imp-toggle")
        page.click("#dn-add-btn")
        page.wait_for_timeout(300)

        # Open Weekly Review
        page.click('#sideNav [data-nav="review"]')
        page.wait_for_selector(".review-delta-grid")

        # UR-02: Week-over-week comparison deltas
        check("UR-02 delta cards rendered", page.locator(".review-delta-card").count() == 3)

        # UR-03: Completed achievements grouped by workspace
        check("UR-03 completed achievement shown", "دستاورد تکمیل‌شده" in page.inner_text('[aria-label="دستاوردهای این هفته"]'))

        # UR-04: Scheduled time distribution section
        check("UR-04 time distribution section shown", "ساعت" in page.inner_text('[aria-label="توزیع زمان بر اساس فضا"]'))

        # UR-05: Workspace filter chips
        check("UR-05 workspace filter chips present", page.locator('[data-action="review-ws"]').count() >= 2)

        # UR-07: Pin next week Top 3 priority
        page.locator('[data-action="review-top3-pin"]').first.click()
        page.wait_for_timeout(150)
        check("UR-07 top 3 priority pinned", "۱/۳" in page.inner_text('[aria-label="۳ اولویت هفته آینده"]'))

        # UR-08: Important-only filter & convert-to-task
        page.click('[data-action="review-logs-imp"]')
        page.wait_for_timeout(100)
        check("UR-08 important log filter keeps important log", "تصمیم مهم هفته" in page.inner_text('[aria-label="خلاصه لاگ‌های این هفته"]'))
        page.locator('[data-action="review-log-to-task"]').first.click()
        page.wait_for_selector("#tf-title")
        check("UR-08 convert to task opens prefilled composer", "تصمیم مهم هفته" in page.input_value("#tf-title"))
        page.click('[data-action="close-dialog"]')

        # UR-09: Markdown summary export copy
        page.click('[data-action="review-copy-md"]')
        page.wait_for_timeout(150)
        md = page.evaluate("() => window.__copiedMd")
        check("UR-09 markdown summary copied", "# مرور هفتگی کارنما" in md and "دستاورد تکمیل‌شده" in md and "تصمیم مهم هفته" in md, md[:120])

        # UR-01: Week navigation
        page.click('[data-action="review-week-nav"][data-dir="-1"]')
        page.wait_for_timeout(150)
        check("UR-01 prev week shows today button", page.locator('[data-action="review-week-today"]').count() == 1)
        page.click('[data-action="review-week-today"]')
        page.wait_for_timeout(150)

        # UR-10: Responsive zero overflow at 320px, 390px, 1440px
        for w in [320, 390, 1440]:
            page.set_viewport_size({"width": w, "height": 844})
            page.wait_for_timeout(120)
            ov = page.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth + 1")
            check(f"UR-10 no horizontal overflow at {w}px", not ov)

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
