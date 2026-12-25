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
    tmp = tempfile.mkdtemp(prefix="karnama-phase1-full-")
    backend, static, db_path = start_stack(tmp)
    results = []
    tracker = ErrorTracker()

    def check(name, ok, detail=""):
        results.append((name, bool(ok), detail))
        print(("PASS " if ok else "FAIL ") + name + (f" ({detail})" if detail else ""), flush=True)

    try:
        check("backend ready", True)

        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=EXEC_PATH, args=["--no-sandbox"])
            ctx = browser.new_context(locale="fa-IR", viewport={"width": 390, "height": 844})
            ctx.add_init_script(FAULT_INIT_SCRIPT)
            page = ctx.new_page()
            tracker.attach(page)
            page.set_default_timeout(8000)

            bootstrap_login(page)
            b = read_banner(page)
            check("initial online ok", b["hidden"] is True and "همگام شد" in b["status"], str(b))

            # --- L: Normal offline control without storage failures ---
            tracker.offline = True
            ctx.set_offline(True)
            t_l = "سناریو-L-کنترل-عادی"
            add_task(page, t_l)
            page.wait_for_timeout(1000)
            b = read_banner(page)
            check("L: offline safe shows wait banner",
                  b["hidden"] is False and b["mode"] == "wait" and b["retryHidden"] is True, str(b))
            tracker.reloading = True
            page.reload(wait_until="domcontentloaded")
            page.wait_for_timeout(900)
            tracker.reloading = False
            check("L: survives offline reload", task_visible(page, t_l))
            tracker.offline = False
            ctx.set_offline(False)
            page.wait_for_timeout(2500)
            check("L: synced once to SQLite", db_task_count(db_path, t_l) == 1)

            # --- A: dirty failure + offline reload + reconnect (NO manual Retry) ---
            tracker.offline = True
            ctx.set_offline(True)
            page.evaluate("window.__faultKeys = new Set(['dirty'])")
            t_a = "سناریو-A-شکست-dirty-ریلود"
            add_task(page, t_a)
            page.wait_for_timeout(1100)
            snap_a = page.evaluate("""t => {
                const sk = Object.keys(localStorage).find(k => k.endsWith(':snapshot'));
                const env = sk ? JSON.parse(localStorage.getItem(sk)) : null;
                return {hasSnap: !!env, dirty: env ? env.dirty : null, hasTask: env ? JSON.stringify(env.state).includes(t) : false};
            }""", t_a)
            check("A: atomic snapshot persisted dirty=true despite legacy :dirty failure",
                  snap_a["hasSnap"] and snap_a["dirty"] is True and snap_a["hasTask"], str(snap_a))
            page.evaluate("window.__faultKeys.clear()")
            tracker.reloading = True
            page.reload(wait_until="domcontentloaded")
            page.wait_for_timeout(1000)
            tracker.reloading = False
            check("A: task visible after offline reload", task_visible(page, t_a))
            tracker.offline = False
            ctx.set_offline(False)
            page.wait_for_timeout(3000)
            check("A: synced ONCE to SQLite after reconnect (NO Retry)",
                  db_task_count(db_path, t_a) == 1 and task_visible(page, t_a))
            b = read_banner(page)
            check("A: final status ok", b["hidden"] is True and "همگام شد" in b["status"], str(b))

            # --- C: snapshot+state write failure + reconnect while same tab open ---
            tracker.offline = True
            ctx.set_offline(True)
            page.evaluate("window.__faultKeys = new Set(['snapshot', 'state'])")
            t_c = "سناریو-C-شکست-snapshot-تب-باز"
            add_task(page, t_c)
            page.wait_for_timeout(1000)
            b = read_banner(page)
            check("C: snapshot+state failure shows error banner + retry",
                  b["hidden"] is False and b["mode"] == "error" and b["role"] == "alert"
                  and "ذخیرهٔ تغییرات کامل نشد" in b["title"] and b["retryHidden"] is False, str(b))
            for w, h in [(320, 568), (390, 640), (525, 552), (768, 1024), (1440, 900)]:
                page.set_viewport_size({"width": w, "height": h})
                ok_vp = page.evaluate("""() => {
                    const b = document.getElementById('syncBanner');
                    const r = document.getElementById('syncRetry');
                    if (!b || !r || b.hidden || r.hidden) return false;
                    return b.scrollWidth <= b.clientWidth + 1 && document.documentElement.scrollWidth <= window.innerWidth + 1 && r.getBoundingClientRect().height >= 44;
                }""")
                check(f"viewport {w}x{h} banner fits & retry >=44px", ok_vp)
            page.set_viewport_size({"width": 390, "height": 844})
            page.evaluate("window.__faultKeys.clear()")
            tracker.offline = False
            ctx.set_offline(False)
            page.evaluate("window.dispatchEvent(new Event('online'))")
            page.wait_for_timeout(2500)
            check("C: synced once after reconnect in same tab", db_task_count(db_path, t_c) == 1)

            # --- D: deleted metadata failure + reload + reconnect ---
            t_d = "سناریو-D-حذف-آفلاین"
            add_task(page, t_d)
            page.wait_for_timeout(1800)
            check("D: target created on server", db_task_count(db_path, t_d) == 1)
            tracker.offline = True
            ctx.set_offline(True)
            page.evaluate("window.__faultKeys = new Set(['deleted'])")
            page.locator(f'[data-action="open-task"]:has-text("{t_d}")').first.click()
            page.wait_for_timeout(300)
            page.locator('[data-action="delete-task"]:visible').first.click()
            page.wait_for_timeout(900)
            page.evaluate("window.__faultKeys.clear()")
            tracker.reloading = True
            page.reload(wait_until="domcontentloaded")
            page.wait_for_timeout(1000)
            tracker.reloading = False
            tracker.offline = False
            ctx.set_offline(False)
            page.wait_for_timeout(3000)
            check("D: deletion preserved across reload & deleted on SQLite", db_task_count(db_path, t_d) == 0)

            # --- E: version metadata failure + reload ---
            ver_before = page.evaluate("""() => {
                const sk = Object.keys(localStorage).find(k => k.endsWith(':snapshot'));
                return sk ? JSON.parse(localStorage.getItem(sk)).version : 0;
            }""")
            page.evaluate("window.__faultKeys = new Set(['version'])")
            t_e = "سناریو-E-خطای-version"
            add_task(page, t_e)
            page.wait_for_timeout(2000)
            page.evaluate("window.__faultKeys.clear()")
            tracker.reloading = True
            page.reload(wait_until="domcontentloaded")
            page.wait_for_timeout(1000)
            tracker.reloading = False
            ver_after = page.evaluate("""() => {
                const sk = Object.keys(localStorage).find(k => k.endsWith(':snapshot'));
                return sk ? JSON.parse(localStorage.getItem(sk)).version : 0;
            }""")
            check("E: version preserved in atomic snapshot across reload",
                  ver_after >= ver_before and db_task_count(db_path, t_e) == 1, f"{ver_before}->{ver_after}")

            # --- F: removal of dirty marker fails after server confirmation ---
            page.evaluate("window.__faultRemoveKeys = new Set(['dirty'])")
            t_f = "سناریو-F-شکست-حذف-dirty"
            add_task(page, t_f)
            page.wait_for_timeout(2000)
            b = read_banner(page)
            check("F: removeItem(dirty) failure shows server-saved / offline-stale wait + retry",
                  b["hidden"] is False and b["mode"] == "wait" and "روی سرور ذخیره شد" in b["title"] and b["retryHidden"] is False, str(b))
            page.evaluate("window.__faultRemoveKeys.clear()")
            page.locator('#syncRetry').click()
            page.wait_for_timeout(1200)
            b = read_banner(page)
            check("F: retry after recovery clears to ok",
                  b["hidden"] is True and "همگام شد" in b["status"] and db_task_count(db_path, t_f) == 1, str(b))

            # --- G: multiple offline edits before reconnect ---
            tracker.offline = True
            ctx.set_offline(True)
            t_g1 = "سناریو-G-ویرایش-۱"
            t_g2 = "سناریو-G-ویرایش-۲"
            add_task(page, t_g1)
            page.wait_for_timeout(300)
            add_task(page, t_g2)
            page.wait_for_timeout(800)
            tracker.offline = False
            ctx.set_offline(False)
            page.evaluate("window.dispatchEvent(new Event('online'))")
            page.wait_for_timeout(2800)
            check("G: multiple offline edits synced once each",
                  db_task_count(db_path, t_g1) == 1 and db_task_count(db_path, t_g2) == 1)

            # --- H: interrupted sync after server commit -> idempotent retry ---
            t_h = "سناریو-H-قطع-پاسخ-sync"
            intercepted = {"done": False}
            def handle_sync(route):
                if not intercepted["done"] and route.request.method == "POST":
                    intercepted["done"] = True
                    # Let the server commit, then abort response back to browser!
                    resp = route.fetch()
                    assert resp.status == 200
                    tracker.expected_route_abort = True
                    route.abort("failed")
                    return
                route.continue_()
            page.route("**/api/v5/sync", handle_sync)
            add_task(page, t_h)
            page.wait_for_timeout(2200)
            page.unroute("**/api/v5/sync", handle_sync)
            tracker.expected_route_abort = False
            page.evaluate("window.dispatchEvent(new Event('online'))")
            page.wait_for_timeout(2200)
            check("H: interrupted sync after commit is idempotent (exactly 1 row)",
                  intercepted["done"] and db_task_count(db_path, t_h) == 1)

            # --- J: corrupted :snapshot cache offline is NOT overwritten ---
            snap_key = page.evaluate("""() => {
                const k = Object.keys(localStorage).find(x => x.endsWith(':snapshot'));
                if (k) localStorage.setItem(k, '{BROKEN_SNAPSHOT');
                return k;
            }""")
            tracker.offline = True
            ctx.set_offline(True)
            tracker.reloading = True
            page.reload(wait_until="domcontentloaded")
            page.wait_for_timeout(900)
            tracker.reloading = False
            raw_after = page.evaluate("k => localStorage.getItem(k)", snap_key)
            b = read_banner(page)
            check("J: corrupt :snapshot not overwritten offline", raw_after == "{BROKEN_SNAPSHOT", f"raw={raw_after}")
            check("J: corrupt :snapshot shows error banner", b["hidden"] is False and b["mode"] == "error", str(b))
            tracker.offline = False
            ctx.set_offline(False)
            page.evaluate("window.dispatchEvent(new Event('online'))")
            page.wait_for_timeout(2000)

            # --- M: concurrent tab receives atomic snapshot update without error ---
            tab2 = ctx.new_page()
            tracker.attach(tab2)
            tab2.set_default_timeout(8000)
            tab2.goto(ORIGIN + "/")
            tab2.wait_for_timeout(1200)
            t_m = "سناریو-M-تب-دوم"
            add_task(page, t_m)
            page.wait_for_timeout(2500)
            check("M: concurrent tab synced without losing task",
                  db_task_count(db_path, t_m) == 1 and task_visible(tab2, t_m))
            # --- I: a committed response is delayed while a newer edit occurs ---
            hold_fetch = """() => {
                const orig=window.fetch;
                window.fetch=async function(...args){
                    const r=await orig.apply(this,args);
                    if(String(args[0].url||args[0]).includes('/api/v5/sync')&&!window.__held){
                        window.__held=true;
                        await new Promise(resolve=>window.__release=resolve);
                    }
                    return r;
                };
            }"""
            tracker.reloading=True
            tab2.close()
            tracker.reloading=False
            page.evaluate(hold_fetch)
            i1,i2="I-اول","I-دوم"
            add_task(page,i1)
            page.wait_for_function("typeof window.__release==='function'")
            add_task(page,i2)
            check("I: newer edit is not acknowledged prematurely", "همگام شد ✓" not in read_banner(page)["status"])
            page.evaluate("window.__release()")
            page.wait_for_timeout(2500)
            check("I: both edits sync exactly once", all(db_task_count(db_path,t)==1 for t in (i1,i2)))
            tab2=ctx.new_page()
            tracker.attach(tab2)
            tab2.goto(ORIGIN+"/")
            tab2.wait_for_timeout(900)

            def offline():
                tracker.offline=True
                ctx.set_offline(True)

            def reconnect():
                ctx.set_offline(False)
                tracker.offline=False
                page.wait_for_timeout(2800)

            def reload_offline(*pages):
                tracker.reloading=True
                for item in pages:
                    item.reload(wait_until="domcontentloaded")
                    item.wait_for_timeout(600)
                tracker.reloading=False

            def visible(p,titles):
                tasks_view(p)
                return all(p.locator("#main [data-action=open-task]").filter(has_text=t).count() > 0 for t in titles)

            def durable(p,titles):
                return p.evaluate("""ts=>{
                    const raw=Object.keys(localStorage).find(k=>k.endsWith(':snapshot'));
                    const env=JSON.parse(localStorage.getItem(raw));
                    return env.dirty&&ts.every(t=>env.state.tasks.some(x=>x.title===t));
                }""",titles)

            def sync_counts(titles):
                return [db_task_count(db_path,t) for t in titles]

            # M2/M3/M4: two active tabs, including the exact independent failure
            # and reverse ordering. Reload offline before automatic reconnect.
            for label,order in (("M2",[page,tab2]),("M3",[page,tab2,page]),("M4",[tab2,page,tab2])):
                titles=[f"{label}-کار-{i}" for i in range(len(order))]
                offline()
                for item,title in zip(order,titles):
                    add_task(item,title)
                    item.wait_for_timeout(220)
                page.wait_for_timeout(850)
                check(f"{label}: authoritative dirty snapshot has all tasks",durable(page,titles))
                reload_offline(page,tab2)
                check(f"{label}: all tasks after offline reload",visible(page,titles) and visible(tab2,titles))
                reconnect()
                check(f"{label}: all tasks exactly once after reconnect",sync_counts(titles)==[1]*len(titles),str(sync_counts(titles)))
                check(f"{label}: final sync is successful",read_banner(page)["hidden"] and read_banner(tab2)["hidden"])

            # M5: close the writer and recover in the remaining tab.
            offline()
            m5=["M5-اول","M5-دوم"]
            add_task(page,m5[0])
            add_task(tab2,m5[1])
            tab2.wait_for_timeout(850)
            tracker.reloading=True
            tab2.close()
            tracker.reloading=False
            reload_offline(page)
            check("M5: both tasks retained after closing a tab",visible(page,m5) and durable(page,m5))
            reconnect()
            check("M5: exactly once",sync_counts(m5)==[1,1])
            tab2=ctx.new_page()
            tracker.attach(tab2)
            tab2.goto(ORIGIN+"/")
            tab2.wait_for_timeout(900)

            # M6: deletion must not be resurrected by a stale tab.
            target="M6-حذف"
            add_task(page,target)
            page.wait_for_timeout(2000)
            offline()
            page.locator(f'[data-action="open-task"]:has-text("{target}")').first.click()
            page.locator('[data-action="delete-task"]:visible').first.click()
            m6=["M6-جدید-الف","M6-جدید-ب"]
            add_task(tab2,m6[0])
            add_task(page,m6[1])
            page.wait_for_timeout(900)
            reload_offline(page,tab2)
            check("M6: deletion remains absent locally",not visible(page,[target]) and not visible(tab2,[target]))
            reconnect()
            check("M6: deletion and independent additions reach SQLite",sync_counts([target]+m6)==[0,1,1],str(sync_counts([target]+m6)))

            # M7: stage two mutations synchronously in separate page tasks
            # using real form submission with minimal intervening delay.
            offline()
            burst=[]
            for i in range(10):
                a,b=f"M7-A-{i}",f"M7-B-{i}"
                burst.extend([a,b])
                for item,title in ((page,a),(tab2,b)):
                    item.locator('[data-action="new-task"]:visible').first.click()
                    item.fill('#tf-title',title)
                page.locator('#taskForm [type="submit"]').click(no_wait_after=True)
                tab2.locator('#taskForm [type="submit"]').click(no_wait_after=True)
            page.wait_for_timeout(900)
            check("M7: 20 independent creations in dirty snapshot",durable(page,burst))
            reload_offline(page,tab2)
            reconnect()
            check("M7: 20 records exactly once",sync_counts(burst)==[1]*20)

            # M8: one tab cannot write snapshot or mutation; its in-memory
            # draft must survive another tab's successful save.
            offline()
            page.evaluate("""()=>{window.__faultKeys=new Set(['snapshot','state']);
                const set=Storage.prototype.setItem;
                window.__beforeMutationFault=set;
                Storage.prototype.setItem=function(k,v){
                    if(k.includes(':mutation:'))throw new DOMException('Quota exceeded','QuotaExceededError');
                    return set.call(this,k,v);
                };}""")
            m8=["M8-خرابی","M8-سالم"]
            add_task(page,m8[0])
            page.wait_for_timeout(300)
            assert task_visible(page,m8[0]), "M8: failed draft missing from open tab"
            assert read_banner(page)["mode"]=="error", ("M8: failed draft not surfaced",read_banner(page))
            add_task(tab2,m8[1])
            tab2.wait_for_timeout(700)
            page.evaluate("""()=>{window.__faultKeys.clear();
                Storage.prototype.setItem=window.__beforeMutationFault;}""")
            # A failed local write is not recoverable after closing a tab
            # until the exact draft reaches durable storage. Wait on the
            # atomic snapshot (not a fixed sleep). If a peer already
            # compacted the draft, do not click a stale Retry button.
            ready_js = """ts=>{
                const key=Object.keys(localStorage).find(k=>k.endsWith(':snapshot'));
                const env=JSON.parse(localStorage.getItem(key));
                return env.dirty&&ts.every(t=>env.state.tasks.some(x=>x.title===t));
            }"""
            page.wait_for_function("""ts=>{
                const key=Object.keys(localStorage).find(k=>k.endsWith(':snapshot'));
                const env=JSON.parse(localStorage.getItem(key));
                const b=document.getElementById('syncRetry');
                return (env.dirty&&ts.every(t=>env.state.tasks.some(x=>x.title===t)))||(!b.hidden&&!b.disabled);
            }""", arg=m8, timeout=12000)
            page.evaluate("""ts=>{
                const key=Object.keys(localStorage).find(k=>k.endsWith(':snapshot'));
                const env=JSON.parse(localStorage.getItem(key));
                if(env.dirty&&ts.every(t=>env.state.tasks.some(x=>x.title===t)))return;
                const b=document.getElementById('syncRetry');
                if(!b.hidden&&!b.disabled)b.click();
            }""",m8)
            page.wait_for_function(ready_js,arg=m8,timeout=12000)
            check("M8: recovery merges healthy and failed tab edits",durable(page,m8))
            reload_offline(page,tab2)
            reconnect()
            check("M8: both tasks exactly once",sync_counts(m8)==[1,1],str(sync_counts(m8)))

            # M9: delayed acknowledgement in A while B writes newer work.
            # Either tab may acquire the sync lock first. Hold both, then
            # add the second edit in the tab that is not awaiting the response.
            for item in (page,tab2):
                item.evaluate(hold_fetch)
            m9=["M9-اول","M9-دوم"]
            add_task(page,m9[0])
            held=None
            until=time.monotonic()+8
            while held is None and time.monotonic()<until:
                for item in (page,tab2):
                    if item.evaluate("typeof window.__release==='function'"):
                        held=item
                        break
                if held is None: page.wait_for_timeout(100)
            assert held is not None, "M9: sync response was never held"
            other=tab2 if held==page else page
            other.evaluate("window.__held=true")
            add_task(other,m9[1])
            other.wait_for_timeout(600)
            held.evaluate("window.__release()")
            page.wait_for_timeout(3000)
            check("M9: older ack preserves other tab's edit",sync_counts(m9)==[1,1],str(sync_counts(m9)))

            # Unsupported coordination APIs must never permit unsafe snapshot
            # replacement. The durable journal can be recovered in a tab with
            # working Web Locks.
            offline()
            page.evaluate("Object.defineProperty(navigator,'locks',{value:undefined,configurable:true})")
            fallback="M11-بدون-قفل"
            add_task(page,fallback)
            page.wait_for_timeout(800)
            check("M11: unavailable Web Locks is surfaced",
                  read_banner(page)["mode"]=="error")
            # The healthy tab can compact the durable journal without relying
            # on the faulty tab's in-memory state.
            page.evaluate("delete navigator.locks")
            reload_offline(page,tab2)
            check("M11: durable edit recovered after restoring coordination",visible(page,[fallback]) and visible(tab2,[fallback]))
            reconnect()
            check("M11: journal synchronizes once",sync_counts([fallback])==[1])
            tracker.reloading=True
            tab2.close()
            tracker.reloading=False

            # --- Error classification assertions ---
            check("zero native dialogs", len(tracker.dialogs) == 0, str(tracker.dialogs))
            check("zero page errors", len(tracker.page_errors) == 0, str(tracker.page_errors))
            check("zero unhandled rejections", len(tracker.unhandled_rejections) == 0, str(tracker.unhandled_rejections))
            check("zero unexpected console errors", len(tracker.console_errors) == 0, str(tracker.console_errors))
            check("zero unexpected HTTP >=400", len(tracker.bad_responses) == 0, str(tracker.bad_responses))
            check("zero unexpected requestfailed", len(tracker.unexpected_req_failures) == 0, str(tracker.unexpected_req_failures))
            print(f"INFO expected_console_net={len(tracker.expected_console_net)} expected_req_failures={len(tracker.expected_req_failures)}")
            browser.close()
    finally:
        stop_stack(backend, static, tmp)

    # Run Scenario B (browser context restart) on its own clean disposable DB
    tmp_b = tempfile.mkdtemp(prefix="karnama-phase1-b-")
    backend_b, static_b, db_path_b = start_stack(tmp_b)
    try:
        with sync_playwright() as pw:
            pdir = os.path.join(tmp_b, "profile")
            os.makedirs(pdir, exist_ok=True)
            pctx = pw.chromium.launch_persistent_context(
                pdir, executable_path=EXEC_PATH, locale="fa-IR",
                viewport={"width": 390, "height": 844}, args=["--no-sandbox"]
            )
            pctx.add_init_script(FAULT_INIT_SCRIPT)
            pp = pctx.pages[0] if pctx.pages else pctx.new_page()
            pp.set_default_timeout(8000)
            tracker.attach(pp)
            bootstrap_login(pp, "کاربر ریستارت")
            pp_b=pctx.new_page()
            tracker.attach(pp_b)
            pp_b.goto(ORIGIN+"/")
            pp_b.wait_for_timeout(900)
            tracker.offline=True
            pctx.set_offline(True)
            pp.evaluate("window.__faultKeys = new Set(['dirty'])")
            t_b = "سناریو-B-ریستارت-مرورگر"
            add_task(pp, t_b)
            pp.wait_for_timeout(1100)
            restart_titles=["M10-تب-دوم","M10-تب-اول"]
            add_task(pp_b,restart_titles[0])
            add_task(pp,restart_titles[1])
            pp.wait_for_timeout(900)
            tracker.reloading=True
            pctx.close()
            tracker.reloading=False
            tracker.offline=False

            # Reopen browser context with persistent storage while online
            pctx2 = pw.chromium.launch_persistent_context(
                pdir, executable_path=EXEC_PATH, locale="fa-IR",
                viewport={"width": 390, "height": 844}, args=["--no-sandbox"]
            )
            pp2 = pctx2.pages[0] if pctx2.pages else pctx2.new_page()
            pctx2.add_init_script(FAULT_INIT_SCRIPT)
            pp2.set_default_timeout(8000)
            tracker.attach(pp2)
            pp2.goto(ORIGIN + "/")
            pp2.wait_for_timeout(3000)
            check("B: dirty failure survives full browser restart & syncs once",
                  db_task_count(db_path_b, t_b) == 1 and task_visible(pp2, t_b))
            check("M10: alternating writes survive browser restart",all(db_task_count(db_path_b,t)==1 for t in restart_titles))
            tracker.reloading=True
            pctx2.close()
            tracker.reloading=False
    finally:
        stop_stack(backend_b, static_b, tmp_b)

    check("every page: zero native dialogs",not tracker.dialogs,str(tracker.dialogs))
    check("every page: zero page errors",not tracker.page_errors,str(tracker.page_errors))
    check("every page: zero unhandled rejections",not tracker.unhandled_rejections,str(tracker.unhandled_rejections))
    check("every page: zero unexpected console errors",not tracker.console_errors,str(tracker.console_errors))
    check("every page: zero unexpected HTTP >=400",not tracker.bad_responses,str(tracker.bad_responses))
    check("every page: zero unexpected requestfailed",not tracker.unexpected_req_failures,str(tracker.unexpected_req_failures))
    print(f"ALL PAGES expected_console_net={len(tracker.expected_console_net)} expected_req_failures={len(tracker.expected_req_failures)}")
    failed = [r for r in results if not r[1]]
    print(f"SUMMARY: {len(results) - len(failed)}/{len(results)} passed")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
