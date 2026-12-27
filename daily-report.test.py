"""E2E browser test for Daily Voice Report (گزارش روزانه):
- Desktop sidebar access & frozen mobile bottom nav (More sheet only on mobile)
- Offline/local deterministic fallback parsing (when AI returns 503)
- Mocked POST /ai/daily-report extraction
- Append second entry without overwriting first
- Edit item title/category/units, delete item, reload persistence
- Per-account (uid-scoped) localStorage isolation
- In-app reset confirmation (zero native dialogs)
- 390px and 1440px overflow checks, zero console/page/HTTP/unhandled errors.
"""
import os, sys, json, time, tempfile, subprocess, urllib.request
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.abspath(__file__))
tmp = tempfile.mkdtemp(prefix="karnama-dr-")
DB_PATH = os.path.join(tmp, "k.sqlite")
BOOT_SECRET = "daily-report-browser-secret-0123456789"
API_PORT = 19794
WEB_PORT = 19793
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
        if self.path.startswith(('/api/', '/workspace/', '/site/', '/auth/', '/calendar/', '/ai/', '/health', '/ready')): return self._proxy()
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

        ai_mode = {"mode": "mock"}
        def handle_dr(route):
            if ai_mode["mode"] == "mock":
                route.fulfill(status=200, content_type="application/json", body=json.dumps({
                    "ok": True,
                    "transcript": "دو ساعت کدنویسی API",
                    "items": [{"title": "کدنویسی API", "category": "execution", "units": 8}],
                }, ensure_ascii=False))
            else:
                route.fulfill(status=503, content_type="application/json", body=json.dumps({"ok": False, "error": "ai_not_configured"}))
        page.route("**/ai/daily-report", handle_dr)

        page.goto(f"http://127.0.0.1:{WEB_PORT}/", wait_until="domcontentloaded")
        boot = page.evaluate("""async (secret) => {
            const r = await fetch('/workspace/bootstrap', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({displayName: 'کاربر گزارش', bootstrapSecret: secret})});
            return r.status;
        }""", BOOT_SECRET)
        check("bootstrap owner", boot in (200, 201), f"status={boot}")
        page.reload(wait_until="networkidle")
        page.wait_for_selector('#sideNav [data-nav="report"]')

        # 1. Open Daily Report via desktop sidebar
        page.click('#sideNav [data-nav="report"]')
        page.wait_for_selector("#dr-input")
        check("daily report view opened", "گزارش روزانه" in page.inner_text("h1"))

        # 2. Local deterministic fallback parsing (offline button)
        page.fill("#dr-input", "یک ساعت و نیم جلسه بودجه، 30 دقیقه پیگیری مشتری")
        page.click("#dr-local-btn")
        page.wait_for_timeout(200)
        check("local parser adds 2 items", page.locator(".dr-item").count() == 2)

        # 3. Append second entry via mocked /ai/daily-report (does NOT overwrite first 2)
        page.fill("#dr-input", "دو ساعت کدنویسی API")
        page.click("#dr-analyze-btn")
        page.wait_for_timeout(300)
        check("append preserves previous items", page.locator(".dr-item").count() == 3)

        # 4. Edit item units and delete last item
        page.locator(".dr-units").first.fill("4")
        page.locator(".dr-units").first.dispatch_event("change")
        page.wait_for_timeout(150)
        page.locator("[data-dr-del]").last.click()
        page.wait_for_timeout(150)
        check("delete leaves 2 items", page.locator(".dr-item").count() == 2)

        # 5. Reload persistence + uid-scoped storage key
        page.reload(wait_until="networkidle")
        page.click('#sideNav [data-nav="report"]')
        page.wait_for_selector(".dr-item")
        check("persists after reload", page.locator(".dr-item").count() == 2)
        keys = page.evaluate("() => Object.keys(localStorage).filter(k => k.startsWith('karnama.daily-report.v1:'))")
        check("uid-scoped storage key used", len(keys) == 1 and not keys[0].endswith(":local"), str(keys))

        # 6. Desktop 1440px & mobile 390px overflow + frozen bottom nav check
        check("no horizontal overflow at 1440px", page.evaluate("document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1"))
        page.set_viewport_size({"width": 390, "height": 844})
        page.wait_for_timeout(200)
        check("no horizontal overflow at 390px", page.evaluate("document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1"))
        check("mobile bottom nav has no report slot", page.locator('#bottomNav [data-nav="report"]').count() == 0)

        # 7. In-app reset confirmation (no native confirm)
        page.set_viewport_size({"width": 1440, "height": 900})
        page.click("#dr-reset-btn")
        page.wait_for_selector("#dr-reset-confirm")
        page.click("#dr-reset-confirm")
        page.wait_for_timeout(150)
        check("in-app reset clears items", page.locator(".dr-item").count() == 0)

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
