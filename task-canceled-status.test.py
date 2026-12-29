"""Playwright E2E test for Karnama v153 Canceled Task Status (Migration 021)."""
import os
import secrets
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent
NODE = shutil.which("node") or "node"
CHROMIUM = os.environ.get("KARNAMA_CHROMIUM", "/usr/bin/google-chrome")
API_PORT = 19795
WEB_PORT = 19796
BOOT_SECRET = secrets.token_hex(24)

tmp = Path(tempfile.mkdtemp(prefix="karnama-canceled-"))
env = {
    "PATH": os.environ["PATH"], "HOME": os.environ["HOME"], "LANG": "C.UTF-8",
    "PORT": str(API_PORT), "BIND": "127.0.0.1", "DB_PATH": str(tmp / "k.sqlite"),
    "APP_ORIGIN": f"http://127.0.0.1:{WEB_PORT}",
    "WORKSPACE_BOOTSTRAP_SECRET": BOOT_SECRET,
}
proxy_code = f"""
import http.server, urllib.request, urllib.error, os
os.chdir({str(ROOT)!r})
BACKEND = 'http://127.0.0.1:{API_PORT}'
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def _proxy(self):
        n = int(self.headers.get('Content-Length') or 0)
        body = self.rfile.read(n) if n else None
        req = urllib.request.Request(BACKEND + self.path, data=body, method=self.command)
        for k, v in self.headers.items():
            if k.lower() not in ('host', 'connection'): req.add_header(k, v)
        try:
            with urllib.request.urlopen(req, timeout=15) as r:
                data = r.read(); self.send_response(r.status)
                for k, v in r.getheaders():
                    if k.lower() not in ('transfer-encoding', 'connection', 'content-length'): self.send_header(k, v)
                self.send_header('Content-Length', str(len(data))); self.end_headers(); self.wfile.write(data)
        except urllib.error.HTTPError as e:
            data = e.read(); self.send_response(e.code)
            for k, v in e.headers.items():
                if k.lower() not in ('transfer-encoding', 'connection', 'content-length'): self.send_header(k, v)
            self.send_header('Content-Length', str(len(data))); self.end_headers(); self.wfile.write(data)
    def do_GET(self):
        if self.path.startswith(('/api/', '/workspace/', '/site/', '/auth/', '/calendar/', '/health', '/ready')): return self._proxy()
        if self.path in ('/', '/index.html'): self.path = '/v5.html'
        return super().do_GET()
    def do_POST(self): return self._proxy()
    def do_PUT(self): return self._proxy()
    def do_PATCH(self): return self._proxy()
    def do_DELETE(self): return self._proxy()
http.server.ThreadingHTTPServer(('127.0.0.1', {WEB_PORT}), H).serve_forever()
"""
backend = subprocess.Popen([NODE, "reminder-server/server.js"], cwd=ROOT, env=env, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
static = subprocess.Popen([sys.executable, "-c", proxy_code])
passed = 0
failed = 0

def check(name, cond, detail=""):
    global passed, failed
    if cond:
        passed += 1
        print(f"PASS {name}" + (f" ({detail})" if detail else ""))
    else:
        failed += 1
        print(f"FAIL {name}" + (f" ({detail})" if detail else ""))

try:
    for _ in range(50):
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
            const r = await fetch('/workspace/bootstrap', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({displayName: 'کاربر لغو', bootstrapSecret: secret})});
            return r.status;
        }""", BOOT_SECRET)
        check("bootstrap owner", boot in (200, 201), f"status={boot}")
        page.reload(wait_until="networkidle")

        # Create a project first
        page.click('#sideNav [data-nav="projects"]')
        page.wait_for_selector('[data-action="new-project"]')
        page.click('[data-action="new-project"]')
        page.fill("#pf-name", "پروژه آزمایشی")
        page.click('#projectForm button[type="submit"]')
        page.wait_for_selector("#dialogWrap.open", state="detached")

        # Create task A (will be completed) and task B (will be canceled) directly in the project
        page.click('[data-action="proj-add-task"]')
        page.fill("#tf-title", "کار انجام‌شده")
        page.click('#taskForm button[type="submit"]')
        page.wait_for_selector("#dialogWrap.open", state="detached")

        page.click('[data-action="proj-add-task"]')
        page.fill("#tf-title", "کار لغو کردنی")
        page.click('#taskForm button[type="submit"]')
        page.wait_for_selector("#dialogWrap.open", state="detached")

        # Complete task A
        page.click('#sideNav [data-nav="tasks"]')
        page.wait_for_selector(".task-row")
        page.locator(".task-row", has_text="کار انجام‌شده").locator('[data-action="toggle-task"]').click()
        page.wait_for_timeout(150)

        # Open task B detail -> cancel with quick chip 'تکراری'
        page.locator(".task-main", has_text="کار لغو کردنی").click()
        page.wait_for_selector('[data-action="cancel-task-dialog"]')
        page.click('[data-action="cancel-task-dialog"]')
        page.wait_for_selector("#cancelTaskForm")
        page.click('[data-cancel-chip="تکراری"]')
        page.click('#cancelTaskForm button[type="submit"]')
        page.wait_for_selector(".cancel-banner")
        banner = page.inner_text(".cancel-banner")
        check("detail shows cancel banner with reason", "لغو‌شده" in banner and "تکراری" in banner, banner)

        # Reopen from detail then re-cancel with custom reason
        page.click('[data-action="td-quick-reopen"]')
        page.wait_for_timeout(150)
        check("reopen removes cancel banner", page.locator(".cancel-banner").count() == 0)
        page.click('[data-action="cancel-task-dialog"]')
        page.fill("#cancel-reason-input", "اولویت تغییر کرد")
        page.click('#cancelTaskForm button[type="submit"]')
        page.wait_for_selector(".cancel-banner")
        check("re-cancel saves custom reason", "اولویت تغییر کرد" in page.inner_text(".cancel-banner"))

        # Reload verifies SQLite sync persistence
        page.wait_for_timeout(900)
        page.reload(wait_until="networkidle")
        check("canceled status and reason persist after reload", "اولویت تغییر کرد" in page.inner_text(".cancel-banner"))

        # Tasks view: separate collapsed لغو‌شده (1), NOT mixed into انجام‌شده (1)
        page.click('#sideNav [data-nav="tasks"]')
        page.wait_for_selector('[data-action="tasks-canceled-toggle"]')
        check("tasks shows separate collapsed لغو‌شده section", page.locator('[data-action="tasks-canceled-toggle"]').get_attribute("aria-expanded") == "false")
        check("tasks shows separate انجام‌شده (۱)", "۱" in page.inner_text('[data-action="tasks-done-toggle"]'))
        page.click('[data-action="tasks-canceled-toggle"]')
        check("expanding لغو‌شده shows canceled task badge", "لغو‌شده" in page.inner_text(".task-row.is-canceled"))

        # Today excludes canceled task
        page.click('#sideNav [data-nav="today"]')
        page.wait_for_timeout(150)
        check("today excludes canceled task", "کار لغو کردنی" not in page.inner_text("#main"))

        # Weekly Review shows canceled count separately, NOT in achievements
        page.click('#sideNav [data-nav="review"]')
        page.wait_for_selector(".review-snapshot")
        rev_text = page.inner_text("#main")
        check("review snapshot mentions 1 canceled task", "لغو‌شده" in rev_text)
        ach_text = page.inner_text('[aria-label="دستاوردهای این هفته"]')
        check("review achievements exclude canceled task", "کار لغو کردنی" not in ach_text)

        # Projects progress ignores canceled task (1 done / (1 done + 0 open) = 100%)
        page.click('#sideNav [data-nav="projects"]')
        page.wait_for_selector(".proj-card")
        prog_val = page.locator(".proj-card .progress").first.get_attribute("aria-valuenow")
        check("project progress ignores canceled task (100%)", prog_val == "100", f"valuenow={prog_val}")

        # Duplicate warning surfaces prior canceled task + reason
        page.click('#sideNav [data-action="new-task"]')
        page.fill("#tf-title", "کار لغو کردنی")
        page.wait_for_selector("#tf-dup-warn .cancel-badge")
        dup_text = page.inner_text("#tf-dup-warn")
        check("duplicate warning shows prior canceled badge + reason", "لغو‌شده قبلی" in dup_text and "اولویت تغییر کرد" in dup_text, dup_text)
        page.keyboard.press("Escape")
        page.wait_for_selector("#tf-dirty-discard")
        page.click("#tf-dirty-discard")
        page.wait_for_selector("#dialogWrap.open", state="detached")

        # Responsive overflow checks at 320px, 390px, 1440px
        page.click('#sideNav [data-nav="tasks"]')
        for vw in [320, 390, 1440]:
            page.set_viewport_size({"width": vw, "height": 844})
            page.wait_for_timeout(120)
            ov = page.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth + 1")
            check(f"no horizontal overflow at {vw}px", not ov)

        check("zero console/page errors", len(errors) == 0, str(errors))
        check("zero HTTP >=400 errors", len(http_errs) == 0, str(http_errs))
        check("zero native dialogs", len(dialogs) == 0, str(dialogs))
        check("zero unhandled rejections", len(rejections) == 0, str(rejections))
        browser.close()
finally:
    static.terminate()
    backend.terminate()
    shutil.rmtree(tmp, ignore_errors=True)

print(f"\nSUMMARY: {passed}/{passed + failed} passed")
sys.exit(0 if failed == 0 else 1)
