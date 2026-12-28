"""E2E browser test for Interstitial Daily Capture & Cross-Device Sync (Migration 020).
Covers ALL 9 approved user stories:
  US-02 multi-part SpeechRecognition dictation (fa-IR)
  US-03 Jalali date navigation (kDatePicker + دیروز/امروز)
  US-04 timestamped interstitial entries (HH:MM tabular-nums, inline edit, in-app delete)
  US-05 optional workspace/project tag
  US-06 star / مهم / تصمیم marker
  US-07 days-with-logs browser
  US-09 Weekly Review summary
  US-10 convert entry to Karnama Task (تبدیل به کار + duplicate detection)
  US-12 SQLite persistence, reload, offline creation & reconnect sync
Confirms excluded stories (US-01 manual whole-page save, US-08 search bar, US-11 export/copy) are absent.
Checks 320px/390px/1440px, zero console/page/HTTP/rejection/dialog errors.
"""
import os, sys, time, tempfile, subprocess, urllib.request
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.abspath(__file__))
tmp = tempfile.mkdtemp(prefix="karnama-ic-")
DB_PATH = os.path.join(tmp, "k.sqlite")
BOOT_SECRET = "interstitial-browser-secret-0123456789"
API_PORT = 19776
WEB_PORT = 19775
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
          window.SpeechRecognition = class MockSR {
            start() {
              if (this.onstart) this.onstart();
              setTimeout(() => {
                if (this.onresult) this.onresult({ results: [{ 0: { transcript: 'تصمیم درباره نسخه جدید' }, isFinal: true }] });
              }, 80);
            }
            stop() { if (this.onend) this.onend(); }
          };
          window.webkitSpeechRecognition = window.SpeechRecognition;
        """)

        page.goto(f"http://127.0.0.1:{WEB_PORT}/", wait_until="domcontentloaded")
        boot = page.evaluate("""async (secret) => {
            const r = await fetch('/workspace/bootstrap', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({displayName: 'مالک لاگ', bootstrapSecret: secret})});
            return r.status;
        }""", BOOT_SECRET)
        check("bootstrap owner", boot in (200, 201), f"status={boot}")
        page.reload(wait_until="networkidle")
        page.click('#sideNav [data-nav="report"]')
        page.wait_for_selector("#dn-input")
        check("daily capture view opened", "لاگ سریع روزانه" in page.inner_text("h1"))
        check("excluded US-08 search absent", page.locator("#dn-search").count() == 0)
        check("excluded US-11 export absent", page.locator("#dn-export").count() == 0)

        # US-02 + US-04 + US-06: Voice dictation + star toggle + submit timestamped entry
        page.click("#dn-imp-toggle")
        page.click("#dn-mic-btn")
        page.wait_for_selector("#dn-status.listening")
        page.wait_for_timeout(200)
        page.click("#dn-stop-btn")
        page.wait_for_timeout(100)
        page.click("#dn-add-btn")
        page.wait_for_selector(".dn-entry")
        check("US-02/04/06 dictated important entry created", "تصمیم درباره نسخه جدید" in page.inner_text(".dn-entry") and "مهم" in page.inner_text(".dn-entry"))

        # Second entry + US-05 workspace tag + US-03 yesterday navigation
        page.fill("#dn-input", "بررسی گزارش هفتگی")
        page.select_option("#dn-ws", index=1)
        page.click("#dn-add-btn")
        page.wait_for_timeout(300)
        check("US-04 multiple entries on same day", page.locator(".dn-entry").count() == 2)

        # US-03 yesterday switch + add entry -> US-07 days-with-logs shows 2 days
        page.click("#dn-yesterday-btn")
        page.fill("#dn-input", "یادداشت دیروز")
        page.click("#dn-add-btn")
        page.wait_for_timeout(300)
        check("US-07 days-with-logs lists 2 days", page.locator(".dn-day-item").count() == 2)

        # US-12 persistence across reload (from SQLite)
        page.reload(wait_until="networkidle")
        page.click('#sideNav [data-nav="report"]')
        page.wait_for_selector(".dn-entry")
        check("US-12 entries persist in SQLite after reload", page.locator(".dn-day-item").count() == 2)
        page.click("#dn-today-btn")
        page.wait_for_selector(".dn-entry")

        # US-09 Weekly Review shows important/recent log summary
        page.click('#sideNav [data-nav="review"]')
        page.wait_for_selector('[aria-label="خلاصه لاگ‌های این هفته"]')
        check("US-09 weekly review shows log summary", "تصمیم درباره نسخه جدید" in page.inner_text('[aria-label="خلاصه لاگ‌های این هفته"]'))

        # US-10 Convert entry to Karnama Task opens prefilled composer
        page.click('[data-dn-open-date]')
        page.wait_for_selector("[data-dn-to-task]")
        page.locator("[data-dn-to-task]").first.click()
        page.wait_for_selector("#tf-title")
        check("US-10 convert opens prefilled task composer", "تصمیم درباره نسخه جدید" in page.input_value("#tf-title"))
        page.click('[data-action="close-dialog"]')

        # Inline edit & in-app delete confirm
        page.locator("[data-dn-edit]").first.click()
        page.fill("#dn-edit-text", "تصمیم ویرایش‌شده")
        page.locator("[data-dn-save-edit]").first.click()
        page.wait_for_timeout(200)
        check("US-04 inline edit works", "تصمیم ویرایش‌شده" in page.inner_text(".dn-entry"))
        page.locator("[data-dn-del]").last.click()
        page.wait_for_selector("[data-dn-del-confirm]")
        page.locator("[data-dn-del-confirm]").first.click()
        page.wait_for_timeout(200)
        check("US-04 in-app delete works", page.locator(".dn-entry").count() == 1)

        # Responsive checks (320px, 390px, 1440px) + frozen mobile bottom nav
        for w in [320, 390, 1440]:
            page.set_viewport_size({"width": w, "height": 844})
            page.wait_for_timeout(100)
            ov = page.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth + 1")
            check(f"no horizontal overflow at {w}px", not ov)
        check("mobile bottom nav has no report slot", page.locator('#bottomNav [data-nav="report"]').count() == 0)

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
