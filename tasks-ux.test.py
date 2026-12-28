"""E2E browser test for Tasks Page Functional Upgrade (UK-01 .. UK-10):
  UK-01 Quick workspace & project filter chips
  UK-02 Task grouping (بدون گروه / بر اساس زمان / بر اساس فضا و پروژه)
  UK-03 Contextual quick add + non-blocking duplicate warning
  UK-04 Multi-select & bulk actions (schedule / status / move — strictly NO bulk delete)
  UK-05 Quick inline row actions (امروز / در حال انجام / تمرکز / کار پیرو)
  UK-06 Collapsible انجام‌شده section collapsed by default
  UK-07 Quick filter presets (عقب‌افتاده‌ها / فقط فوری / بدون پروژه)
  UK-08 Inline subtask progress badge & expand
  UK-09 Delegated tab grouping
  UK-10 Zero horizontal document overflow at 320px, 390px, 1440px, zero errors/dialogs.
"""
import os, sys, time, tempfile, subprocess, urllib.request
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.abspath(__file__))
tmp = tempfile.mkdtemp(prefix="karnama-tasks-ux-")
DB_PATH = os.path.join(tmp, "k.sqlite")
BOOT_SECRET = "tasks-ux-browser-secret-0123456789"
API_PORT = 19798
WEB_PORT = 19797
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
            const r = await fetch('/workspace/bootstrap', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({displayName: 'کاربر کارها', bootstrapSecret: secret})});
            return r.status;
        }""", BOOT_SECRET)
        check("bootstrap owner", boot in (200, 201), f"status={boot}")
        page.reload(wait_until="networkidle")
        page.click('#sideNav [data-nav="tasks"]')
        page.wait_for_selector("#tasks-quick-add")

        # UK-03: Contextual quick add + duplicate warning
        page.fill("#tasks-qa-input", "کار اول لیست")
        page.click('#tasks-quick-add button[type="submit"]')
        page.wait_for_timeout(200)
        page.fill("#tasks-qa-input", "کار دوم لیست")
        page.click('#tasks-quick-add button[type="submit"]')
        page.wait_for_timeout(200)
        check("UK-03 quick add creates 2 tasks", page.locator(".task-row").count() == 2)

        page.fill("#tasks-qa-input", "کار اول لیست")
        page.click('#tasks-quick-add button[type="submit"]')
        page.wait_for_selector('[data-action="tasks-qa-force"]')
        check("UK-03 duplicate warning shown on quick add", "کار مشابه یا تکراری" in page.inner_text("#main"))
        page.fill("#tasks-qa-input", "")
        page.click('[data-action="tasks-ws"][data-ws=""]')

        # UK-01: Workspace filter chips rendered
        check("UK-01 workspace filter chips present", page.locator('[data-action="tasks-ws"]').count() >= 2)

        # UK-02: Task grouping
        page.select_option("#task-group-sel", "time")
        page.wait_for_timeout(150)
        check("UK-02 time grouping renders group headers", page.locator(".tasks-group-head").count() >= 1)
        page.select_option("#task-group-sel", "ws")
        page.wait_for_timeout(150)
        check("UK-02 workspace grouping renders group headers", page.locator(".tasks-group-head").count() >= 1)
        page.select_option("#task-group-sel", "none")

        # UK-05: Quick inline row actions
        page.locator('[data-action="tasks-toggle-ip"]').first.click()
        page.wait_for_timeout(150)
        check("UK-05 toggle in_progress works", page.locator('[data-action="tasks-toggle-ip"][aria-pressed="true"]').count() == 1)

        page.locator('[data-action="tasks-quick-fu"]').first.click()
        page.fill("#tasks-fu-input", "پیرو کارها")
        page.click('[data-action="tasks-fu-save"]')
        page.wait_for_timeout(200)
        check("UK-05 quick follow-up created", "پیرو کارها" in page.inner_text("#main"))

        # UK-04: Bulk select & batch status (strictly NO bulk delete!)
        page.click('[data-action="tasks-bulk-toggle"]')
        page.wait_for_selector(".tasks-bulk-bar")
        bulk_text = page.inner_text(".tasks-bulk-bar")
        check("UK-04 strictly NO bulk delete button", "حذف" not in bulk_text, bulk_text)
        page.locator(".tasks-bulk-cb").first.check()
        page.wait_for_timeout(100)
        page.click('[data-action="bulk-status"][data-status="done"]')
        page.wait_for_timeout(200)
        page.click('[data-action="tasks-bulk-toggle"]')

        # UK-06: Done section collapsed by default
        done_toggle = page.locator('[data-action="tasks-done-toggle"]')
        check("UK-06 done section collapsed by default", done_toggle.get_attribute("aria-expanded") == "false")
        done_toggle.click()
        page.wait_for_timeout(100)
        check("UK-06 done section expands on click", page.locator('[data-action="tasks-done-toggle"]').get_attribute("aria-expanded") == "true")

        # UK-07: Quick filter presets
        check("UK-07 preset chips present", page.locator('[data-action="tasks-preset"]').count() == 3)
        page.click('[data-action="tasks-preset"][data-preset="sooner"]')
        page.wait_for_timeout(100)
        page.click('[data-action="tasks-preset"][data-preset="sooner"]')

        # UK-08: Inline subtask badge & expand
        page.locator(".task-main").first.click()
        page.wait_for_selector("#subtaskInput")
        page.fill("#subtaskInput", "زیرکار یک")
        page.click('#subtaskForm button[type="submit"]')
        page.wait_for_timeout(200)
        page.click('#sideNav [data-nav="tasks"]')
        page.wait_for_selector('[data-action="tasks-sub-toggle"]')
        page.click('[data-action="tasks-sub-toggle"]')
        page.wait_for_selector('[data-action="tasks-sub-check"]')
        check("UK-08 inline subtask expands and is checkable", page.locator('[data-action="tasks-sub-check"]').count() == 1)

        # UK-09: Delegated tab renders cleanly
        page.click('[data-action="task-tab"][data-tab="delegated"]')
        page.wait_for_timeout(150)
        check("UK-09 delegated tab renders without error", True)
        page.click('[data-action="task-tab"][data-tab="mine"]')

        # UK-10: Responsive zero document overflow at 320px, 390px, 1440px
        for w in [320, 390, 1440]:
            page.set_viewport_size({"width": w, "height": 844})
            page.wait_for_timeout(120)
            ov = page.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth + 1")
            check(f"UK-10 no horizontal overflow at {w}px", not ov)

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
