"""Phase 2 handoff smoke test: title-only, in-progress, and follow-up provenance.
Tests real Node+SQLite backend + production V5 frontend (v5.html + core.js + v5-app.js).
"""
import os, sys, json, time, tempfile, subprocess, urllib.request, sqlite3
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.abspath(__file__))
SHOT_DIR = os.environ.get("KARNAMA_SHOT_DIR") or tempfile.mkdtemp(prefix="karnama-p31-shots-")
os.makedirs(SHOT_DIR, exist_ok=True)
tmp = tempfile.mkdtemp(prefix="karnama-p31-e2e-")
DB_PATH = os.path.join(tmp, "k.sqlite")
BOOT_SECRET = "phase2-browser-secret-0123456789abcdef"

env = {
    "PATH": os.environ["PATH"], "HOME": os.environ["HOME"], "LANG": "C.UTF-8",
    "PORT": "19764",
    "BIND": "127.0.0.1",
    "DB_PATH": DB_PATH,
    "APP_ORIGIN": "http://127.0.0.1:19763",
    "WORKSPACE_BOOTSTRAP_SECRET": BOOT_SECRET,
}

proxy = r'''
import http.server, urllib.request
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def _proxy(self):
        length = int(self.headers.get('Content-Length') or 0)
        body = self.rfile.read(length) if length else None
        req = urllib.request.Request('http://127.0.0.1:19764' + self.path, data=body, method=self.command,
            headers={k: v for k, v in self.headers.items() if k.lower() not in ('host', 'content-length')})
        try:
            with urllib.request.urlopen(req) as r:
                if r.headers.get_content_type() == 'text/event-stream':
                    self.send_response(r.status)
                    self.send_header('Content-Type', 'text/event-stream')
                    self.end_headers()
                    try:
                        while chunk := r.read1(4096):
                            self.wfile.write(chunk)
                            self.wfile.flush()
                    except (BrokenPipeError, ConnectionResetError):
                        pass  # navigation closes the browser stream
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
http.server.ThreadingHTTPServer(('127.0.0.1', 19763), H).serve_forever()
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
            if urllib.request.urlopen("http://127.0.0.1:19764/ready", timeout=1).status == 200:
                break
        except Exception:
            time.sleep(.2)
    else:
        raise RuntimeError("Backend did not become ready")
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("KARNAMA_CHROMIUM") or os.getenv("CHROMIUM_PATH"))
        ctx = browser.new_context(viewport={"width":1440,"height":900}, locale="fa-IR",timezone_id="Asia/Tehran")
        page = ctx.new_page()
        page.set_default_timeout(10000)
        errors=[]; http=[]; dialogs=[]; failed=[]
        page.on("pageerror",lambda e: errors.append(str(e)))
        page.on("console",lambda m: errors.append(m.text) if m.type=="error" else None)
        page.on("response",lambda r: http.append((r.status,r.url)) if r.status>=400 else None)
        page.on("dialog",lambda d:(dialogs.append(d.type),d.dismiss()))
        page.on("requestfailed",lambda r: failed.append((r.url,r.failure)))
        page.goto("http://127.0.0.1:19763/")
        page.fill('#authForm [name=displayName]',"کاربر آزمایشی")
        page.fill('#authForm [name=bootstrapSecret]',BOOT_SECRET)
        page.click('#authForm button[type=submit]')
        page.locator('#authForm').wait_for(state="hidden")
        def nav(view):
            page.locator('#sideNav [data-nav='+view+']').click()
        def state():
            return page.evaluate("async()=>{const r=await fetch('/api/v5/state');return (await r.json()).state.tasks}")
        def wait_tasks(predicate):
            for _ in range(30):
                rows=state()
                if predicate(rows):return rows
                page.wait_for_timeout(250)
            raise AssertionError("Server state did not converge: "+str(rows))
        nav("tasks")
        page.locator('#main [data-action="new-task"]').first.click()
        assert page.evaluate("document.activeElement.id")=="tf-title"
        assert page.locator('.tf-shortcuts [data-action="tf-sc"]').count()==4
        assert page.input_value('#tf-p-planned')=='' and page.input_value('#tf-p-due')==''
        title="جلسه نمونه بدون تاریخ"
        page.fill('#tf-title',title)
        page.locator('#taskForm button[type=submit]').click()
        rows=wait_tasks(lambda rs:any(x['title']==title for x in rs))
        src=next(x for x in rows if x['title']==title)
        assert not src.get('planned') and not src.get('due'),src
        print("PASS title-only task has no implicit dates, title focus and shortcuts",flush=True)
        nav("tasks")
        page.locator('#main [data-action="open-task"]').filter(has_text=title).first.click()
        page.select_option('#tdStatus','in_progress')
        wait_tasks(lambda rs:any(x['id']==src['id'] and x.get('status')=='in_progress' for x in rs))
        nav("today")
        assert page.locator('section[aria-label="در حال انجام"]').get_by_text(title,exact=True).count()==1
        print("PASS undated in-progress task remains on Today",flush=True)
        page.locator('section[aria-label="در حال انجام"] [data-action="open-task"]').filter(has_text=title).first.click()
        page.select_option('#tdStatus','done')
        page.locator('#followUpInput').fill("پیگیری نمونه اول\nپیگیری نمونه دوم")
        page.locator('#followUpForm button[type=submit]').click()
        rows=wait_tasks(lambda rs:sum(x.get('sourceTaskId')==src['id'] for x in rs)==2)
        children=[x for x in rows if x.get('sourceTaskId')==src['id']]
        assert {x['title'] for x in children}=={"پیگیری نمونه اول","پیگیری نمونه دوم"}
        assert all(x.get('status')=='open' and not x.get('due') and not x.get('planned') for x in children)
        print("PASS two independent source-linked follow-ups persisted",flush=True)
        nav("tasks")
        for width in (320,390,768,1440):
            page.set_viewport_size({"width":width,"height":900})
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"),width
        assert not errors and not http and not dialogs and not failed,(errors,http,dialogs,failed)
        print("PASS responsive task list and zero console/page/HTTP/dialog/request errors",flush=True)
        browser.close()
finally:
    for proc in (static,backend):
        proc.terminate()
        try:proc.wait(timeout=3)
        except Exception:proc.kill()
