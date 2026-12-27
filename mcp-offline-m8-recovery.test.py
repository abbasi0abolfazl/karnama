"""Phase 1 offline durability & atomic snapshot browser acceptance suite (scenarios A-M).

Runs against a disposable local SQLite database and synthetic accounts.
Uses KARNAMA_CHROMIUM or CHROMIUM_PATH if set.
Strictly classifies browser errors: never blanket-ignores ERR_FAILED or HTTP >=400.
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.request
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.abspath(__file__))
PORT_FE = int(os.environ.get('KARNAMA_TEST_PORT_BASE','18458'))
PORT_BE = PORT_FE+1
ORIGIN = f"http://127.0.0.1:{PORT_FE}"
BOOT_SECRET = "phase1-offline-test-secret-0123456789abcdef"
EXEC_PATH = os.environ.get("KARNAMA_CHROMIUM") or os.environ.get("CHROMIUM_PATH") or None

PROXY_CODE = rf'''
import http.server, urllib.request
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def _proxy(self):
        length = int(self.headers.get('Content-Length') or 0)
        body = self.rfile.read(length) if length else None
        req = urllib.request.Request('http://127.0.0.1:{PORT_BE}' + self.path, data=body, method=self.command,
            headers={{k: v for k, v in self.headers.items() if k.lower() not in ('host', 'content-length')}})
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
                        pass
                    return
                data = r.read(); code = r.status; hdrs = r.headers
        except urllib.error.HTTPError as e:
            data = e.read(); code = e.code; hdrs = e.headers
        self.send_response(code)
        for k, v in hdrs.items():
            if k.lower() not in ('transfer-encoding', 'content-length', 'connection'): self.send_header(k, v)
        try:
            self.send_header('Content-Length', str(len(data))); self.end_headers(); self.wfile.write(data)
        except (BrokenPipeError, ConnectionResetError):
            pass
    def do_GET(self):
        if self.path.startswith(('/api/', '/workspace/', '/site/', '/auth/', '/calendar/', '/health', '/ready')): return self._proxy()
        if self.path == '/': self.path = '/v5.html'
        return super().do_GET()
    do_POST = _proxy; do_PATCH = _proxy; do_DELETE = _proxy; do_PUT = _proxy
http.server.ThreadingHTTPServer(('127.0.0.1', {PORT_FE}), H).serve_forever()
'''

FAULT_INIT_SCRIPT = """
    window.__faultKeys = new Set();
    window.__faultRemoveKeys = new Set();
    window.addEventListener('unhandledrejection', e => {
        console.error('UNHANDLED_REJECTION:' + (e && e.reason ? (e.reason.name || e.reason.message || String(e.reason)) : 'unknown'));
    });
    const origSet = Storage.prototype.setItem;
    Storage.prototype.setItem = function(k, v) {
        for (const fk of window.__faultKeys) {
            if (k.endsWith(':' + fk)) {
                throw new DOMException('Quota exceeded', 'QuotaExceededError');
            }
        }
        return origSet.call(this, k, v);
    };
    const origRm = Storage.prototype.removeItem;
    Storage.prototype.removeItem = function(k) {
        for (const fk of window.__faultRemoveKeys) {
            if (k.endsWith(':' + fk)) {
                throw new DOMException('Security error', 'SecurityError');
            }
        }
        return origRm.call(this, k);
    };
"""


def wait_for_ready(url, timeout=10.0):
    deadline = time.time() + timeout
    while time.time() < deadline:
        try:
            if urllib.request.urlopen(url, timeout=1).status == 200:
                return True
        except Exception:
            time.sleep(0.15)
    return False


def db_task_count(db_path, title):
    out = subprocess.check_output(
        [
            "node",
            "-e",
            f"""
            const {{ DatabaseSync }} = require('node:sqlite');
            const db = new DatabaseSync({json.dumps(db_path)}, {{ readOnly: true }});
            const r = db.prepare('SELECT COUNT(*) AS c FROM tasks WHERE title = ? AND deleted_at IS NULL').get({json.dumps(title)});
            console.log(r.c);
            """,
        ],
        cwd=ROOT,
        text=True,
    ).strip()
    return int(out)


def read_banner(page):
    return page.evaluate("""() => {
        const b = document.getElementById('syncBanner');
        const t = document.getElementById('syncBannerTitle');
        const m = document.getElementById('syncBannerMsg');
        const r = document.getElementById('syncRetry');
        const s = document.getElementById('syncStatus');
        return {
            hidden: b ? b.hidden : true,
            mode: b ? b.dataset.mode : '',
            role: b ? b.getAttribute('role') : '',
            title: t ? t.textContent : '',
            msg: m ? m.textContent : '',
            retryHidden: r ? r.hidden : true,
            status: s ? s.textContent : '',
        };
    }""")


def tasks_view(page):
    page.locator("[data-nav=tasks]:visible").first.click()


def task_visible(page, title):
    tasks_view(page)
    return page.locator("#main [data-action=open-task]").filter(has_text=title).count() > 0


def add_task(page, title):
    tasks_view(page)
    page.locator('[data-action="new-task"]:visible').first.click()
    page.fill('#tf-title', title)
    page.locator('#taskForm [type="submit"]').click()


def bootstrap_login(page, name="کاربر تست فاز۱"):
    page.goto(ORIGIN + "/")
    page.locator('#authForm [name=displayName]').fill(name)
    page.locator('#authForm [name=bootstrapSecret]').fill(BOOT_SECRET)
    page.locator('#authForm button[type=submit]').click()
    page.locator('#authForm').wait_for(state='hidden')
    page.wait_for_timeout(800)
    page.evaluate("() => navigator.serviceWorker?.ready")


class ErrorTracker:
    """Strict error classifier: never blanket-ignores ERR_FAILED or HTTP >=400."""

    def __init__(self):
        self.offline = False
        self.reloading = False
        self.expected_route_abort = False
        self.console_errors = []
        self.expected_console_net = []
        self.page_errors = []
        self.unhandled_rejections = []
        self.dialogs = []
        self.bad_responses = []
        self.expected_req_failures = []
        self.unexpected_req_failures = []

    @staticmethod
    def expected_offline_path(path):
        return path in {
            "/workspace/status", "/api/v5/state", "/api/v5/sync",
            "/api/v5/events", "/api/v5/push/status", "/calendar/status",
            "/api/v5/notifications/status", "/workspace/devices",
        }

    def attach(self, page):
        def on_console(m):
            if m.type != "error":
                return
            txt = m.text
            if "UNHANDLED_REJECTION:" in txt:
                self.unhandled_rejections.append(txt)
                return
            path=(m.location.get("url","") or "").split("?")[0].replace(ORIGIN,"")
            if self.offline and "ERR_INTERNET_DISCONNECTED" in txt and self.expected_offline_path(path):
                self.expected_console_net.append(txt)
                return
            if self.expected_route_abort and ("/api/v5/sync" in (m.location.get("url", "") or "") and "net::ERR_FAILED" in txt):
                self.expected_console_net.append(txt)
                return
            self.console_errors.append(f"{txt} @ {m.location.get('url', '').split('?')[0]}")

        def on_reqfailed(r):
            path = r.url.split("?")[0].replace(ORIGIN, "")
            reason = r.failure or ""
            if self.offline and reason == "net::ERR_INTERNET_DISCONNECTED" and self.expected_offline_path(path):
                self.expected_req_failures.append((path, reason))
                return
            if (self.offline or self.reloading) and path == "/api/v5/events" and reason == "net::ERR_ABORTED":
                self.expected_req_failures.append((path, reason))
                return
            if self.expected_route_abort and path == "/api/v5/sync" and reason == "net::ERR_FAILED":
                self.expected_req_failures.append((path, reason))
                return
            self.unexpected_req_failures.append((path, reason))

        def on_response(r):
            if r.status >= 400:
                self.bad_responses.append(f"{r.status} {r.url.split('?')[0].replace(ORIGIN, '')}")

        page.on("console", on_console)
        page.on("requestfailed", on_reqfailed)
        page.on("response", on_response)
        page.on("pageerror", lambda e: self.page_errors.append(str(e)))
        page.on("dialog", lambda d: (self.dialogs.append(d.type), d.dismiss()))


def start_stack(tmp):
    db_path = os.path.join(tmp, "k.sqlite")
    env = {
        **os.environ,
        "PORT": str(PORT_BE),
        "BIND": "127.0.0.1",
        "DB_PATH": db_path,
        "APP_ORIGIN": ORIGIN,
        "WORKSPACE_BOOTSTRAP_SECRET": BOOT_SECRET,
    }
    backend = subprocess.Popen(["node", "reminder-server/server.js"], cwd=ROOT, env=env,
                               stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    static = subprocess.Popen([sys.executable, "-c", PROXY_CODE], cwd=ROOT)
    if not wait_for_ready(f"http://127.0.0.1:{PORT_BE}/ready"):
        backend.terminate()
        static.terminate()
        raise RuntimeError("Backend did not become ready")
    return backend, static, db_path


def stop_stack(backend, static, tmp):
    backend.terminate()
    static.terminate()
    for p in (backend, static):
        try:
            p.wait(timeout=3)
        except Exception:
            p.kill()
    shutil.rmtree(tmp, ignore_errors=True)


def main():
    tmp = tempfile.mkdtemp(prefix="karnama-m8-focused-")
    backend, static, db_path = start_stack(tmp)
    tracker = ErrorTracker()
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=EXEC_PATH, args=["--no-sandbox"])
            ctx = browser.new_context(locale="fa-IR", viewport={"width":390,"height":844})
            ctx.add_init_script(FAULT_INIT_SCRIPT)
            page = ctx.new_page()
            tracker.attach(page)
            bootstrap_login(page)
            tab2=ctx.new_page()
            tracker.attach(tab2)
            tab2.goto(ORIGIN+"/")
            tab2.wait_for_timeout(900)
            for i in range(5):
                tracker.offline=True
                ctx.set_offline(True)
                page.evaluate("""()=>{window.__faultKeys=new Set(['snapshot','state']);
                    const set=Storage.prototype.setItem;
                    window.__beforeMutationFault=set;
                    Storage.prototype.setItem=function(k,v){
                        if(k.includes(':mutation:'))throw new DOMException('Quota exceeded','QuotaExceededError');
                        return set.call(this,k,v);
                    };}""")
                titles=[f"M8-failed-{i}",f"M8-peer-{i}"]
                add_task(page,titles[0])
                page.wait_for_timeout(300)
                assert task_visible(page,titles[0])
                assert read_banner(page)["mode"]=="error"
                add_task(tab2,titles[1])
                tab2.wait_for_timeout(700)
                page.evaluate("""()=>{window.__faultKeys.clear();
                    Storage.prototype.setItem=window.__beforeMutationFault;}""")
                # Recovery must not require a click or an online transition.
                page.wait_for_function("""ts=>{
                    const key=Object.keys(localStorage).find(k=>k.endsWith(':snapshot'));
                    const env=JSON.parse(localStorage.getItem(key));
                    return env.dirty&&ts.every(t=>env.state.tasks.some(x=>x.title===t));
                }""",arg=titles,timeout=12000)
                tracker.reloading=True
                for p in (page,tab2):
                    p.reload(wait_until="domcontentloaded")
                    p.wait_for_timeout(650)
                    assert all(task_visible(p,t) for t in titles)
                tracker.reloading=False
                ctx.set_offline(False)
                tracker.offline=False
                deadline=time.monotonic()+12
                while time.monotonic()<deadline and any(db_task_count(db_path,t)!=1 for t in titles):
                    page.wait_for_timeout(200)
                assert all(db_task_count(db_path,t)==1 for t in titles)
                page.wait_for_function("document.getElementById('syncBanner').hidden",timeout=8000)
                print(f"M8 auto recovery {i+1}/5 PASS",flush=True)
            assert not (tracker.dialogs or tracker.page_errors or tracker.unhandled_rejections or tracker.console_errors or tracker.bad_responses or tracker.unexpected_req_failures), "unexpected browser errors"
            browser.close()
    finally:
        stop_stack(backend,static,tmp)

if __name__=="__main__":
    main()
