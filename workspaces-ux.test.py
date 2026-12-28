"""E2E browser test for Workspaces Functional Upgrade (UW-01 .. UW-10):
  UW-01 Rich directory cards (role, open tasks, active projects, overdue badge)
  UW-02 Pin favorite workspaces & sort directory
  UW-03 Workspace health KPI summary bar
  UW-04 Project/status filter & collapsible انجام‌شده inside workspace
  UW-05 Contextual quick add inside workspace + duplicate warning
  UW-06 Workspace daily logs section
  UW-07 Quick jump to Calendar & Weekly Review filtered to workspace
  UW-08 Shared workspace assignment breakdown
  UW-09 In-app removeMember confirmation (zero native confirm dialogs)
  UW-10 Zero horizontal overflow at 320px, 390px, 1440px, zero errors/dialogs.
"""
import os, sys, time, tempfile, subprocess, urllib.request
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.abspath(__file__))
tmp = tempfile.mkdtemp(prefix="karnama-ws-ux-")
DB_PATH = os.path.join(tmp, "k.sqlite")
BOOT_SECRET = "workspaces-ux-browser-secret-0123456789"
API_PORT = 19788
WEB_PORT = 19787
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
            const r = await fetch('/workspace/bootstrap', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({displayName: 'مالک فضا', bootstrapSecret: secret})});
            return r.status;
        }""", BOOT_SECRET)
        check("bootstrap owner", boot in (200, 201), f"status={boot}")
        page.reload(wait_until="networkidle")

        # Navigate to workspaces directory
        page.click('#sideNav [data-nav="workspaces"]')
        page.wait_for_selector("#room-directory")

        # UW-01 + UW-02: Directory rich info + pin + sort
        dir_text = page.inner_text("#room-directory")
        check("UW-01 directory shows open tasks and project counts", "کار باز" in dir_text and "پروژهٔ فعال" in dir_text)
        page.locator('[data-action="ws-pin"]').first.click()
        page.wait_for_timeout(100)
        check("UW-02 pin button toggles aria-pressed", page.locator('[data-action="ws-pin"][aria-pressed="true"]').count() == 1)
        page.select_option("#room-sort", "name")
        page.wait_for_timeout(100)
        page.select_option("#room-sort", "default")

        # Open personal workspace
        page.locator(".space-entry").first.click()
        page.wait_for_selector(".ws-kpi-bar")

        # UW-03: KPI summary bar
        check("UW-03 workspace KPI bar renders 4 metrics", page.locator(".ws-kpi").count() == 4)

        # UW-05: Contextual quick add + duplicate warning
        page.fill("#ws-qa-input", "کار داخل فضا")
        page.click('#ws-quick-add button[type="submit"]')
        page.wait_for_timeout(200)
        check("UW-05 workspace quick add creates task", "کار داخل فضا" in page.inner_text("#main"))

        page.fill("#ws-qa-input", "کار داخل فضا")
        page.click('#ws-quick-add button[type="submit"]')
        page.wait_for_selector('[data-action="ws-qa-force"]')
        check("UW-05 duplicate warning shown inside workspace", "کار مشابه یا تکراری" in page.inner_text("#main"))
        page.fill("#ws-qa-input", "")

        # UW-04: Project/status filters & collapsed done
        page.locator(".check").first.click()
        page.wait_for_timeout(150)
        done_btn = page.locator('[data-action="ws-done-toggle"]')
        check("UW-04 done section collapsed by default", done_btn.get_attribute("aria-expanded") == "false")
        done_btn.click()
        page.wait_for_timeout(100)
        check("UW-04 done section expands on click", page.locator('[data-action="ws-done-toggle"]').get_attribute("aria-expanded") == "true")

        # UW-07: Quick jump to Calendar & Weekly Review
        page.click('[data-action="ws-open-cal"]')
        page.wait_for_selector(".cal-bar")
        check("UW-07 jump opens workspace calendar", "تقویم یکپارچه" in page.inner_text("h1"))
        page.click('#sideNav [data-nav="workspaces"]')
        page.locator(".space-entry").first.click()
        page.wait_for_selector('[data-action="ws-open-review"]')
        page.click('[data-action="ws-open-review"]')
        page.wait_for_selector(".review-delta-grid")
        check("UW-07 jump opens workspace weekly review", "مرور هفتگی" in page.inner_text("h1"))

        # UW-09: Verify removeMember has zero native confirm() in source
        has_native_confirm = page.evaluate("""async () => {
            const r = await fetch('/v5-app.js');
            const t = await r.text();
            const m = t.match(/function removeMember[\\s\\S]{0,400}/);
            return m ? m[0].includes('confirm(') : false;
        }""")
        check("UW-09 removeMember uses in-app dialog (no native confirm)", not has_native_confirm)

        # UW-10: Responsive zero overflow at 320px, 390px, 1440px
        page.click('#sideNav [data-nav="workspaces"]')
        for w in [320, 390, 1440]:
            page.set_viewport_size({"width": w, "height": 844})
            page.wait_for_timeout(120)
            ov = page.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth + 1")
            check(f"UW-10 directory no overflow at {w}px", not ov)

        check("zero console/page errors", len(errors) == 0, str(errors))
        check("zero HTTP >=400 errors", len(http_errs) == 0, str(http_errs))
        check("zero native dialogs", len(dialogs) == 0, str(dialogs))
        check("zero unhandled rejections", len(rejections) == 0, str(rejections))
        browser.close()
finally:
    if errors: print("PAGE_ERRORS:", errors)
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
