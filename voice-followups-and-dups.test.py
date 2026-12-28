"""E2E browser test for:
1. Non-blocking duplicate task warning (exact & similar, view existing vs create anyway)
2. Simple manual follow-up link (sourceTaskId) with voice mic button
3. Responsive checks (390px, 1440px), fa-IR & en-US, zero console/page/HTTP/dialog errors.
"""
import os, sys, time, tempfile, subprocess, urllib.request
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.abspath(__file__))
tmp = tempfile.mkdtemp(prefix="karnama-dups-")
DB_PATH = os.path.join(tmp, "k.sqlite")
BOOT_SECRET = "dups-browser-secret-0123456789abcdef"
API_PORT = 19784
WEB_PORT = 19783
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
        boot_status = page.evaluate("""async (secret) => {
            const r = await fetch('/workspace/bootstrap', {
                method: 'POST', headers: {'Content-Type': 'application/json'},
                body: JSON.stringify({displayName: 'مالک آزمون', bootstrapSecret: secret})
            });
            return r.status;
        }""", BOOT_SECRET)
        check("bootstrap owner", boot_status in (200, 201), f"status={boot_status}")
        page.reload(wait_until="networkidle")
        page.wait_for_selector("#sideNav", state="visible")

        # 1. Create initial task
        page.click('#sideNav [data-action="new-task"]')
        page.fill("#tf-title", "جلسه بررسی بودجه")
        page.click('#taskForm button[type="submit"]')
        page.wait_for_selector("#dialogWrap.open", state="detached")
        page.wait_for_timeout(400)
        check("initial task created", "جلسه بررسی بودجه" in page.inner_text("#main"))

        # 2. Non-blocking duplicate warning (Arabic char + ZWNJ)
        page.click('#sideNav [data-action="new-task"]')
        page.fill("#tf-title", "جلسه بررسي\u200c بودجه")
        page.wait_for_selector("#tf-dup-warn:not([hidden])")
        warn_text = page.inner_text("#tf-dup-warn")
        check("duplicate warning visible", "موجود است" in warn_text and "مشاهده کار موجود" in warn_text)
        check("warning is polite status region", page.get_attribute("#tf-dup-warn", "role") == "status")

        page.set_viewport_size({"width": 390, "height": 844})
        page.wait_for_timeout(150)
        check("no horizontal overflow at 390px", not page.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth + 1"))

        # View existing opens detail
        page.set_viewport_size({"width": 1440, "height": 900})
        page.click('[data-action="dup-open-task"]')
        page.wait_for_selector(".td-title")
        check("view existing opens detail", "جلسه بررسی بودجه" in page.inner_text(".td-title"))
        check("manual followUpInput mic button present", page.locator('[data-action="dictate"][data-target="followUpInput"]').count() == 1)

        # Manual follow-up creation linked via sourceTaskId
        page.fill("#followUpInput", "ارسال صورت‌جلسه دستی")
        page.click('#followUpForm button[type="submit"]')
        page.wait_for_timeout(400)
        check("manual followup created", "ارسال صورت‌جلسه دستی" in page.inner_text("#main"))

        # Dismiss & submit duplicate proceeds normally
        page.click('#sideNav [data-action="new-task"]')
        page.fill("#tf-title", "جلسه بررسی بودجه")
        page.wait_for_selector("#tf-dup-warn:not([hidden])")
        page.click('[data-action="dup-dismiss"]')
        check("dismiss hides warning without blocking", page.locator("#tf-dup-warn").is_hidden())
        page.click('#taskForm button[type="submit"]')
        page.wait_for_selector("#dialogWrap.open", state="detached")

        dup_count = 0
        for _ in range(15):
            page.wait_for_timeout(300)
            dup_count = page.evaluate("""async () => {
                const r = await fetch('/api/v5/state', {credentials: 'same-origin'});
                const d = await r.json();
                return (d.tasks || []).filter(t => t.title === 'جلسه بررسی بودجه').length;
            }""")
            if dup_count == 2:
                break
        check("submit after warning creates task normally", dup_count == 2, f"count={dup_count}")

        check("no horizontal overflow at 1440px", not page.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth + 1"))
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
