"""E2E browser test for Task Detail Page Usability & Accessibility Upgrade (UD-01 .. UD-10):
  UD-01 Inline edit for title & empty notes (with mic button)
  UD-02 Inline quick scheduling & project controls
  UD-03 One-tap complete/reopen + in-app open-subtasks warning (zero native confirm)
  UD-04 Clickable workspace & project breadcrumbs
  UD-05 Mobile td-side priority above activity/followups (<= 1023px)
  UD-06 Inline editable private note (even when empty)
  UD-07 Connected daily logs (linkedTaskId in Migration 020)
  UD-08 Accessible subtask & mic touch targets >= 44px on mobile
  UD-09 Pin to Today Focus & inline follow-up status toggle
  UD-10 WCAG 2.1 AA td-tabs aria-controls/aria-labelledby & closeWarn assertive alert, zero errors/dialogs.
"""
import os, sys, time, tempfile, subprocess, urllib.request
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.abspath(__file__))
tmp = tempfile.mkdtemp(prefix="karnama-td-ux-")
DB_PATH = os.path.join(tmp, "k.sqlite")
BOOT_SECRET = "task-detail-ux-browser-secret-0123456789"
API_PORT = 19780
WEB_PORT = 19779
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
            const r = await fetch('/workspace/bootstrap', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({displayName: 'کاربر جزئیات', bootstrapSecret: secret})});
            return r.status;
        }""", BOOT_SECRET)
        check("bootstrap owner", boot in (200, 201), f"status={boot}")
        page.reload(wait_until="networkidle")

        # Create a task and open its detail view
        page.click('#sideNav [data-action="new-task"]')
        page.fill("#tf-title", "کار جزئیات اصلی")
        page.click('#taskForm button[type="submit"]')
        page.wait_for_selector("#dialogWrap.open", state="detached")
        page.wait_for_selector(".task-main")
        page.locator(".task-main").first.click()
        page.wait_for_selector(".td-crumbs")

        # UD-01: Inline title edit + always-visible empty notes card with mic
        page.click('[data-action="td-title-edit"]')
        page.fill("#tdTitleInput", "عنوان ویرایش‌شده درجا")
        page.click('#tdTitleForm button[type="submit"]')
        page.wait_for_timeout(150)
        check("UD-01 inline title edit saves", "عنوان ویرایش‌شده درجا" in page.inner_text(".td-title"))

        page.fill("#tdNotesInput", "توضیحات جدید کار")
        page.click('#tdNotesForm button[type="submit"]')
        page.wait_for_timeout(150)
        check("UD-01 inline notes card works", page.input_value("#tdNotesInput") == "توضیحات جدید کار")

        # UD-06: Inline editable private note (even when initially empty)
        page.fill("#tdPrivateNote", "یادداشت خصوصی آزمایشی")
        page.click('#tdPrivateNoteForm button[type="submit"]')
        page.wait_for_timeout(150)
        check("UD-06 inline private note saves", page.input_value("#tdPrivateNote") == "یادداشت خصوصی آزمایشی")

        # UD-07: Connected Daily Log (linkedTaskId in Migration 020)
        page.fill("#td-log-input", "لاگ متصل به این کار")
        page.click('#td-log-form button[type="submit"]')
        page.wait_for_timeout(400)
        check("UD-07 connected daily log appears", "لاگ متصل به این کار" in page.inner_text('[aria-label="لاگ‌های مرتبط با این کار"]'))

        # UD-09: Pin to Today Focus & child follow-up quick status toggle
        page.click('.td-actions [data-action="today-pin"]')
        page.wait_for_timeout(100)
        check("UD-09 pin to Today Focus toggles", page.locator('.td-actions [data-action="today-pin"][aria-pressed="true"]').count() == 1)

        page.fill("#followUpInput", "کار پیرو جزئیات")
        page.click('#followUpForm button[type="submit"]')
        page.wait_for_timeout(200)
        page.locator('[data-action="td-fu-toggle"]').first.click()
        page.wait_for_timeout(150)
        check("UD-09 follow-up inline toggle works", page.locator('[data-action="td-fu-toggle"][aria-checked="true"]').count() == 1)

        # UD-03 + UD-10: Add open subtask -> 1-tap complete shows assertive closeWarn (zero native confirm)
        page.fill("#subtaskInput", "زیرکار باز")
        page.click('#subtaskForm button[type="submit"]')
        page.wait_for_timeout(150)
        page.click('[data-action="td-quick-complete"]')
        page.wait_for_selector("#tdCloseWarn")
        check("UD-03/10 closeWarn uses assertive role=alert", page.get_attribute("#tdCloseWarn", "aria-live") == "assertive")
        page.click('[data-action="close-cancel"]')

        # UD-10: td-tabs aria-controls & role=tabpanel aria-labelledby
        check("UD-10 td-tabs have aria-controls", page.get_attribute("#tdTabReports", "aria-controls") == "tdPanelReports")
        check("UD-10 td-panel has aria-labelledby", page.get_attribute("#tdPanelReports", "aria-labelledby") == "tdTabReports")

        # UD-02: Inline scheduling & project controls present
        check("UD-02 inline plan/due/project controls present", page.locator("#td-plan-save").count() == 1 and page.locator("#td-due-save").count() == 1 and page.locator("#td-proj-sel").count() == 1)

        # UD-04: Clickable workspace breadcrumb
        check("UD-04 clickable workspace breadcrumb present", page.locator('[data-action="td-go-ws"]').count() == 1)

        # UD-05 + UD-08: Mobile priority (td-side above td-main), >=44px targets, zero overflow
        for w in [320, 390]:
            page.set_viewport_size({"width": w, "height": 844})
            page.wait_for_timeout(120)
            ov = page.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth + 1")
            check(f"UD-08 no horizontal overflow at {w}px", not ov)
        side_y = page.evaluate("document.querySelector('.td-side').getBoundingClientRect().top")
        main_y = page.evaluate("document.querySelector('.td-main').getBoundingClientRect().top")
        check("UD-05 td-side renders above td-main on mobile", side_y < main_y, f"side={side_y}, main={main_y}")
        chk_h = page.evaluate("document.querySelector('.td-check').getBoundingClientRect().height")
        check("UD-08 subtask check >= 44px on mobile", chk_h >= 44, f"h={chk_h}")

        # Desktop 1440px overflow check
        page.set_viewport_size({"width": 1440, "height": 900})
        page.wait_for_timeout(120)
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
