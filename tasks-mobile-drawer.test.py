"""Playwright E2E test for Karnama Mobile Tasks Floating Filter Drawer (UM-01..UM-08)."""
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
BACKEND_PORT = 19791
WEB_PORT = 19792
BOOT_SECRET = secrets.token_hex(24)
COOKIE_SECRET = secrets.token_hex(24)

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


tmp = Path(tempfile.mkdtemp(prefix="karnama-mfs-"))
env = {
    "PATH": os.environ["PATH"], "HOME": os.environ["HOME"], "LANG": "C.UTF-8",
    "PORT": str(BACKEND_PORT),
    "BIND": "127.0.0.1",
    "DB_PATH": str(tmp / "test.db"),
    "APP_ORIGIN": f"http://127.0.0.1:{WEB_PORT}",
    "WORKSPACE_BOOTSTRAP_SECRET": BOOT_SECRET,
}
backend = subprocess.Popen(
    [NODE, "reminder-server/server.js"],
    cwd=str(ROOT),
    env=env,
    stdout=subprocess.DEVNULL,
    stderr=subprocess.PIPE,
)
proxy_code = f"""
import http.server, urllib.request, urllib.error, os
os.chdir({str(ROOT)!r})
BACKEND = 'http://127.0.0.1:{BACKEND_PORT}'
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
static = subprocess.Popen([sys.executable, "-c", proxy_code])

try:
    for _ in range(40):
        try:
            urllib.request.urlopen(f"http://127.0.0.1:{BACKEND_PORT}/ready", timeout=1)
            break
        except Exception:
            time.sleep(0.25)
    else:
        raise RuntimeError("Backend did not become ready")

    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=CHROMIUM)
        ctx = browser.new_context(viewport={"width": 390, "height": 844}, locale="fa-IR", timezone_id="Asia/Tehran")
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
            const r = await fetch('/workspace/bootstrap', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({displayName: 'کاربر موبایل', bootstrapSecret: secret})});
            return r.status;
        }""", BOOT_SECRET)
        check("bootstrap owner", boot in (200, 201), f"status={boot}")
        page.reload(wait_until="networkidle")

        # Navigate to Tasks via mobile bottomNav
        page.click('#bottomNav [data-nav="tasks"]')
        page.wait_for_selector("#tasks-quick-add")

        # Seed 10 tasks via quick add so the page is scrollable
        for i in range(1, 11):
            page.fill("#tasks-qa-input", f"کار آزمایشی {i}")
            page.click('#tasks-quick-add button[type="submit"]')
            page.wait_for_timeout(80)
        page.wait_for_timeout(200)
        check("seeded 10 tasks", page.locator(".task-row").count() == 10)

        # Above-the-fold first task check at 390px and 320px
        for vw in [390, 320]:
            page.set_viewport_size({"width": vw, "height": 844})
            page.wait_for_timeout(120)
            top = page.evaluate("document.querySelector('.list-card').getBoundingClientRect().top")
            check(f"UM-01 first task card above the fold at {vw}px (top={top:.1f})", top <= 280, f"top={top:.1f}")
            ov = page.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth + 1")
            check(f"UM-04 no horizontal overflow at {vw}px", not ov)

        page.set_viewport_size({"width": 390, "height": 844})
        page.wait_for_timeout(120)

        # Floating Filter FAB visible & above bottomNav (no overlap)
        fab_box = page.locator("#tasksMobileFilterFab").bounding_box()
        nav_box = page.locator("#bottomNav").bounding_box()
        check("UM-02 FAB visible on mobile tasks", fab_box is not None)
        check("UM-02 FAB >= 48px height & width", fab_box and fab_box["height"] >= 48 and fab_box["width"] >= 48, str(fab_box))
        check("UM-02 FAB cleanly above bottomNav", fab_box and nav_box and (fab_box["y"] + fab_box["height"]) < nav_box["y"], f"fab={fab_box}, nav={nav_box}")

        # Scroll down and confirm FAB stays visible and opens Bottom Sheet
        page.evaluate("window.scrollTo(0, 600)")
        page.wait_for_timeout(120)
        page.click("#tasksMobileFilterFab")
        page.wait_for_selector(".mobile-filter-sheet")
        check("UM-03 bottom sheet opened from scrolled position", page.locator(".mobile-filter-sheet").is_visible())

        # Live search inside bottom sheet updates apply button count
        page.fill("#mfs-search", "کار آزمایشی 10")
        page.wait_for_timeout(120)
        apply_txt = page.inner_text("#mfs-apply")
        check("UM-03 live result count updates in sheet", "۱" in apply_txt or "1" in apply_txt, apply_txt)

        # Escape closes sheet and returns focus to FAB
        page.keyboard.press("Escape")
        page.wait_for_selector("#dialogWrap.open", state="detached")
        focused_id = page.evaluate("document.activeElement && document.activeElement.id")
        check("UM-03 Escape returns focus to FAB", focused_id == "tasksMobileFilterFab", f"focused={focused_id}")

        # Re-open, apply search, verify active chip + FAB count badge
        page.click("#tasksMobileFilterFab")
        page.wait_for_selector(".mobile-filter-sheet")
        page.fill("#mfs-search", "آزمایشی 1")
        page.select_option("#mfs-group", "time")
        page.click("#mfs-apply")
        page.wait_for_timeout(150)
        check("UM-02 FAB shows active filter badge", page.locator("#tasksMobileFilterFab .cnt").count() == 1)
        check("UM-03 grouping applied from sheet", page.locator(".tasks-group-head").count() >= 1)

        # Clear all from sheet
        page.click("#tasksMobileFilterFab")
        page.wait_for_selector(".mobile-filter-sheet")
        page.click("#mfs-clear")
        page.wait_for_timeout(150)
        check("UM-03 clear all resets filters & badge", page.locator("#tasksMobileFilterFab .cnt").count() == 0 and page.locator(".task-row").count() == 10)

        # Mobile quick-add mic & submit buttons >= 44px
        mic_h = page.locator('#tasks-quick-add button[data-action="dictate"]').bounding_box()
        check("UM-04 quick-add mic >= 44x44px", mic_h and mic_h["height"] >= 44 and mic_h["width"] >= 44, str(mic_h))

        # FAB hidden on other views (#/today)
        page.click('#bottomNav [data-nav="today"]')
        page.wait_for_timeout(150)
        check("UM-02 FAB hidden on Today", not page.locator("#tasksMobileFilterFab").is_visible())

        # FAB hidden on desktop 1440px even on #/tasks
        page.set_viewport_size({"width": 1440, "height": 900})
        page.click('#sideNav [data-nav="tasks"]')
        page.wait_for_selector(".tasks-desktop-filters")
        check("UM-02 FAB hidden on desktop 1440px", not page.locator("#tasksMobileFilterFab").is_visible())
        check("desktop filters remain visible at 1440px", page.locator(".tasks-desktop-filters").is_visible())
        ov_desk = page.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth + 1")
        check("no horizontal overflow at 1440px", not ov_desk)

        # Light theme check on mobile
        page.set_viewport_size({"width": 390, "height": 844})
        page.evaluate("document.documentElement.setAttribute('data-theme', 'light')")
        page.wait_for_timeout(100)
        check("UM-04 light theme FAB visible", page.locator("#tasksMobileFilterFab").is_visible())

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
