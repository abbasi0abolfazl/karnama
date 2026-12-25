"""Phase 3 browser E2E: real backend (Node+SQLite temp DB) + V5 frontend.
Run: /tmp/pw-venv/bin/python phase3-e2e.test.py  (or any python with playwright)
"""
import os, subprocess, tempfile, time, urllib.request, json, sys
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.abspath(__file__))
tmp = tempfile.mkdtemp(prefix="karnama-phase3-")
env = {**os.environ, "PORT": "18099", "BIND": "127.0.0.1",
       "DB_PATH": os.path.join(tmp, "k.sqlite"),
       "APP_ORIGIN": "http://127.0.0.1:18099",
       "WORKSPACE_BOOTSTRAP_SECRET": "phase3-test-secret-0123456789abcdef"}
# static+api same origin: backend only serves API; use a tiny proxy via python? Instead serve v5.html from backend origin is not supported,
# so run a static server and rely on same-origin check disabled by matching APP_ORIGIN to static origin and proxying API paths.
proxy = r'''
import http.server, urllib.request, sys
class H(http.server.SimpleHTTPRequestHandler):
    def _proxy(self):
        length=int(self.headers.get('Content-Length') or 0)
        body=self.rfile.read(length) if length else None
        req=urllib.request.Request('http://127.0.0.1:18099'+self.path,data=body,method=self.command,
            headers={k:v for k,v in self.headers.items() if k.lower() not in ('host','content-length')})
        try:
            with urllib.request.urlopen(req) as r: data=r.read(); code=r.status; hdrs=r.headers
        except urllib.error.HTTPError as e:
            data=e.read(); code=e.code; hdrs=e.headers
        self.send_response(code)
        for k,v in hdrs.items():
            if k.lower() not in ('transfer-encoding','content-length','connection'): self.send_header(k,v)
        self.send_header('Content-Length',str(len(data))); self.end_headers(); self.wfile.write(data)
    def do_GET(self):
        if self.path.startswith(('/api/','/workspace/','/health','/ready')): return self._proxy()
        if self.path=='/': self.path='/v5.html'
        return super().do_GET()
    do_POST=_proxy; do_PATCH=_proxy; do_DELETE=_proxy; do_PUT=_proxy
http.server.ThreadingHTTPServer(('127.0.0.1',18098),H).serve_forever()
'''
env["APP_ORIGIN"] = "http://127.0.0.1:18098"
backend = subprocess.Popen(["node", "reminder-server/server.js"], cwd=ROOT, env=env,
                           stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
static = subprocess.Popen([sys.executable, "-c", proxy], cwd=ROOT)
results = []
def check(name, ok, detail=""):
    results.append((name, bool(ok), detail)); print(("PASS " if ok else "FAIL ") + name, detail)
try:
    ready = False
    for _ in range(50):
        try:
            if urllib.request.urlopen("http://127.0.0.1:18099/ready", timeout=1).status == 200:
                ready = True
                break
        except Exception:
            time.sleep(0.2)
    check("backend ready", ready)
    if not ready:
        raise RuntimeError("Backend did not become ready within timeout")
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('KARNAMA_CHROMIUM') or os.getenv('CHROMIUM_PATH'))
        page = browser.new_page(viewport={"width": 390, "height": 844})
        errors = []
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        page.goto("http://127.0.0.1:18098/")
        page.wait_for_selector("#authForm", timeout=10000)
        check("bootstrap form shown", True)
        page.fill("input[name=displayName]", "ابوالفضل")
        page.fill("input[name=bootstrapSecret]", env["WORKSPACE_BOOTSTRAP_SECRET"])
        page.click("#authForm button[type=submit]")
        page.wait_for_timeout(1500)
        check("auth dialog closed after bootstrap", page.query_selector("#authForm") is None)
        check("today view renders", "امروز" in page.inner_text("body"))
        # create task via header add button if present
        body = page.inner_text("body")
        check("no demo data", "همکار نمونه" not in body and "ارسال تمرین دانشگاه" not in body)
        for w in (360, 390, 430, 768, 1024, 1366, 1920):
            page.set_viewport_size({"width": w, "height": 900})
            page.wait_for_timeout(300)
            overflow = page.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
            check(f"no h-overflow @{w}", overflow <= 1, f"overflow={overflow}")
            page.screenshot(path=os.path.join(tmp, f"v5-{w}.png"))
        check("console errors", len(errors) == 0, "; ".join(errors[:3]))
        # create a real task through the V5 sheet, sync, reload, verify persistence
        page.click("[data-action=new-task]:visible")
        page.wait_for_selector("#tf-title", timeout=5000)
        page.fill("#tf-title", "کار آزمایشی فاز سه")
        page.click("button:has-text('ثبت کار')")
        page.wait_for_timeout(2000)
        page.locator("[data-nav=tasks]:visible").first.click()
        check("task created in UI", "کار آزمایشی فاز سه" in page.inner_text("body"))
        check("sync status synced", "همگام شد" in page.inner_text("body"))
        # persistence: reload keeps session+state
        page.reload(); page.wait_for_timeout(1500)
        check("session persists after reload", page.query_selector("#authForm") is None)
        page.locator("[data-nav=tasks]:visible").first.click()
        check("task persists after reload (server state)", "کار آزمایشی فاز سه" in page.inner_text("body"))
        browser.close()
finally:
    backend.terminate(); static.terminate()
failed = [r for r in results if not r[1]]
print(f"E2E {len(results)-len(failed)}/{len(results)} passed; artifacts in {tmp}")
sys.exit(1 if failed else 0)
