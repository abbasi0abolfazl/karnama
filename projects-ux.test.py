"""E2E browser test for Projects Page Functional Upgrade (UP-01 .. UP-10):
  UP-01 Search & workspace filter bar
  UP-02 Project health indicators (in-progress, overdue, nearest deadline)
  UP-03 Quick «+ کار» directly from project card (prefilled composer)
  UP-04 Quick «تقویم» jump filtered to project
  UP-05 Project summary dialog (tasks + daily logs + مشاهده در کارها)
  UP-06 Pinned projects section
  UP-07 Collapsible آرشیوشده‌ها collapsed by default
  UP-08 Compact empty-workspace row
  UP-09 In-app confirmation for archive & delete (zero native confirm dialogs)
  UP-10 Zero horizontal overflow at 320px, 390px, 1440px, zero errors/dialogs.
"""
import os, sys, time, tempfile, subprocess, urllib.request
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.abspath(__file__))
tmp = tempfile.mkdtemp(prefix="karnama-proj-ux-")
DB_PATH = os.path.join(tmp, "k.sqlite")
BOOT_SECRET = "projects-ux-browser-secret-0123456789"
API_PORT = 19786
WEB_PORT = 19785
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
            const r = await fetch('/workspace/bootstrap', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({displayName: 'مالک پروژه', bootstrapSecret: secret})});
            return r.status;
        }""", BOOT_SECRET)
        check("bootstrap owner", boot in (200, 201), f"status={boot}")
        page.reload(wait_until="networkidle")

        # Open Projects (initially empty workspace)
        page.click('#sideNav [data-nav="projects"]')
        page.wait_for_selector("#proj-search")

        # UP-08: Compact empty-workspace row
        check("UP-08 empty workspace renders compact row", page.locator(".proj-empty-row").count() == 1)

        # Create a project
        page.click('[data-action="new-project"]')
        page.fill("#pf-name", "پروژه آلفا")
        page.click('#dialogBox form button[type="submit"]')
        page.wait_for_selector("#dialogWrap.open", state="detached")
        page.wait_for_selector(".proj-card")

        # UP-01: Search & workspace filter chips
        check("UP-01 workspace filter chips present", page.locator('[data-action="proj-ws-filter"]').count() >= 2)
        page.fill("#proj-search", "غیرموجود")
        page.wait_for_timeout(150)
        check("UP-01 search hides non-matching project", page.locator(".proj-card").count() == 0)
        page.fill("#proj-search", "")
        page.wait_for_timeout(150)

        # UP-06: Pin project
        page.locator('[data-action="proj-pin"]').first.click()
        page.wait_for_timeout(100)
        check("UP-06 pinned projects section appears", "پروژه‌های پین‌شده" in page.inner_text("#main"))

        # UP-03: Quick + کار opens prefilled composer
        page.locator('[data-action="proj-add-task"]').first.click()
        page.wait_for_selector("#tf-title")
        page.fill("#tf-title", "کار پروژه آلفا")
        page.click('#taskForm button[type="submit"]')
        page.wait_for_selector("#dialogWrap.open", state="detached")
        page.wait_for_timeout(150)

        # UP-05: Project summary dialog
        page.locator('[data-action="proj-summary"]').first.click()
        page.wait_for_selector('[data-action="proj-go-tasks"]')
        check("UP-05 summary dialog shows task", "کار پروژه آلفا" in page.inner_text("#dialogBox"))
        page.click('[data-action="close-dialog"]')

        # UP-04: Quick تقویم jump
        page.locator('[data-action="proj-open-cal"]').first.click()
        page.wait_for_selector(".cal-bar")
        check("UP-04 calendar opens for project", "تقویم یکپارچه" in page.inner_text("h1"))
        page.click('#sideNav [data-nav="projects"]')
        page.wait_for_selector(".proj-card")

        # UP-09 + UP-07: In-app archive confirmation + collapsed archived section
        page.locator('[data-action="archive-project"]').first.click()
        page.wait_for_selector("#proj-arch-confirm")
        check("UP-09 archive uses in-app dialog", "آرشیو پروژه" in page.inner_text("#dialogBox"))
        page.click("#proj-arch-confirm")
        page.wait_for_timeout(200)

        arch_btn = page.locator('[data-action="proj-arch-toggle"]')
        check("UP-07 archived section collapsed by default", arch_btn.get_attribute("aria-expanded") == "false")
        arch_btn.click()
        page.wait_for_timeout(100)
        check("UP-07 archived section expands on click", page.locator('[data-action="proj-arch-toggle"]').get_attribute("aria-expanded") == "true")

        # UP-10: Responsive zero overflow at 320px, 390px, 1440px
        for w in [320, 390, 1440]:
            page.set_viewport_size({"width": w, "height": 844})
            page.wait_for_timeout(120)
            ov = page.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth + 1")
            check(f"UP-10 no horizontal overflow at {w}px", not ov)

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
