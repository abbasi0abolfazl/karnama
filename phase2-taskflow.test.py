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
        ctx = browser.new_context(viewport={"width":1440,"height":900}, locale=os.getenv("KARNAMA_LOCALE","fa-IR"),timezone_id="Asia/Tehran")
        page = ctx.new_page()
        page.set_default_timeout(10000)
        errors=[]; http=[]; dialogs=[]; failed=[]; expected_aborts=[]; rejections=[]
        reloading={"active":False}
        page.on("pageerror",lambda e: errors.append(str(e)))
        page.on("console",lambda m: errors.append(m.text) if m.type=="error" else None)
        page.on("response",lambda r: http.append((r.status,r.url)) if r.status>=400 else None)
        page.on("dialog",lambda d:(dialogs.append(d.type),d.dismiss()))
        def request_failed(r):
            if reloading["active"] and r.url=="http://127.0.0.1:19763/api/v5/events" and r.failure=="net::ERR_ABORTED":
                expected_aborts.append((r.url,r.failure))
            else:
                failed.append((r.url,r.failure))
        page.on("requestfailed",request_failed)
        page.expose_function("recordUnhandledRejection",lambda msg:rejections.append(msg))
        page.add_init_script("window.addEventListener('unhandledrejection',e=>window.recordUnhandledRejection(String(e.reason)))")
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
        page.locator('#sideNav [data-action="new-task"]').first.click()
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
        # The approved V6 reminder is independent even when both task dates are empty.
        page.locator('#sideNav [data-action="new-task"]').first.click()
        assert page.locator('#taskForm .time-panel').count()==0
        assert page.locator('#tf-planned').count()==0
        assert page.locator('#tf-rem-date').count()==1
        page.fill('#tf-title','یادآور مستقل')
        page.locator('[data-sc=rem]').click()
        page.locator('#tf-hour').fill('۱۴')
        page.locator('#tf-minute').fill('۳۰')
        page.locator('#taskForm button[type=submit]').click()
        assert page.locator('#tf-plan-error').is_visible() # no implicit reminder date
        tomorrow=page.evaluate('addDays(TODAY(),1)')
        page.locator('#tf-rem-date-day').click()
        page.locator('#karnama-picker [data-kp-date="'+tomorrow+'"]').click()
        page.locator('#karnama-picker [data-kp-confirm]').click()
        page.locator('#taskForm button[type=submit]').click()
        rows=wait_tasks(lambda rs:any(x['title']=='یادآور مستقل' for x in rs))
        rem=next(x for x in rows if x['title']=='یادآور مستقل')
        assert not rem.get('planned') and not rem.get('due') and rem['reminderAt']==tomorrow+'T14:30:00+03:30',rem
        reloading["active"]=True
        page.reload()
        page.locator('#sideNav [data-nav=tasks]').click()
        reloading["active"]=False
        page.locator('#main [data-action=open-task]').filter(has_text='یادآور مستقل').first.click()
        page.locator('[data-action=edit-task]').click()
        page.locator('[data-sc=planned]').click()
        page.locator('#tf-p-planned-day').click()
        today=page.evaluate('TODAY()')
        page.locator('#karnama-picker [data-kp-date="'+today+'"]').click()
        page.locator('#karnama-picker [data-kp-confirm]').click()
        page.locator('[data-sc=time]').click()
        page.locator('#tf-p-start-hour').fill('09')
        page.locator('#tf-p-start-minute').fill('15')
        page.locator('#tf-p-end-hour').fill('10')
        page.locator('#tf-p-end-minute').fill('45')
        page.locator('#taskForm button[type=submit]').click()
        rows=wait_tasks(lambda rs:any(x['id']==rem['id'] and x.get('planned')==today for x in rs))
        updated=next(x for x in rows if x['id']==rem['id'])
        assert updated['reminderAt']==rem['reminderAt'] and not updated.get('due'),updated
        assert updated['plannedStartMin']==555 and updated['plannedEndMin']==645,updated
        page.locator('[data-action=edit-task]').click()
        page.locator('[data-sc=rem]').click()
        assert page.input_value('#tf-rem-date')==tomorrow
        page.locator('[data-action=tf-clear-time]').click()
        page.locator('#taskForm button[type=submit]').click()
        rows=wait_tasks(lambda rs:any(x['id']==rem['id'] and not x.get('reminderAt') for x in rs))
        assert next(x for x in rows if x['id']==rem['id'])['plannedStartMin']==555
        print("PASS independent reminder date/time, reload, plan edit, range, explicit clear",flush=True)

        nav("tasks")
        page.locator('#main [data-action="open-task"]').filter(has_text=title).first.click()
        page.select_option('#tdStatus','in_progress')
        wait_tasks(lambda rs:any(x['id']==src['id'] and x.get('status')=='in_progress' for x in rs))
        nav("today")
        assert page.locator('section[aria-label="در حال انجام"]').get_by_text(title,exact=True).count()==1
        print("PASS undated in-progress task remains on Today",flush=True)
        page.locator('section[aria-label="در حال انجام"] [data-action="open-task"]').filter(has_text=title).first.click()
        page.select_option('#tdStatus','done')
        wait_tasks(lambda rs:any(x['id']==src['id'] and x.get('status')=='done' for x in rs))
        page.wait_for_function("document.getElementById('syncBanner').hidden")
        # Reproduce opening a locally-created child before its sync ACK.
        page.evaluate("""() => {
            const original=window.fetch;
            window.fetch=async (...args)=>{
                const response=await original(...args);
                if(String(args[0]).includes('/api/v5/sync')&&!window.__releaseFollowup){
                    await new Promise(resolve=>window.__releaseFollowup=resolve);
                }
                return response;
            };
        }""")
        page.locator('#followUpInput').fill("پیگیری نمونه اول\nپیگیری نمونه دوم")
        page.locator('#followUpForm button[type=submit]').click()
        page.locator('.td-followup-link').filter(has_text='پیگیری نمونه اول').click()
        route_before=page.evaluate("location.hash")
        page.wait_for_function("typeof window.__releaseFollowup==='function'")
        page.evaluate("window.__releaseFollowup()")
        page.wait_for_function("document.getElementById('syncBanner').hidden")
        rows=wait_tasks(lambda rs:sum(x.get('sourceTaskId')==src['id'] for x in rs)==2)
        children=[x for x in rows if x.get('sourceTaskId')==src['id']]
        assert {x['title'] for x in children}=={"پیگیری نمونه اول","پیگیری نمونه دوم"}
        assert all(x.get('status')=='open' and not x.get('due') and not x.get('planned') for x in children)
        child=next(x for x in children if x['title']=='پیگیری نمونه اول')
        assert page.evaluate("decodeURIComponent(location.hash)")==('#/tasks/'+child['id']), (route_before,child['id'],page.evaluate("location.hash"))
        assert not page.get_by_text('این کار دیگر وجود ندارد',exact=True).is_visible()
        assert page.locator('#main').get_by_text('پیگیری نمونه اول',exact=True).first.is_visible()
        reloading["active"]=True
        page.reload()
        page.locator('#main').get_by_text('پیگیری نمونه اول',exact=True).first.wait_for()
        reloading["active"]=False
        assert not page.get_by_text('این کار دیگر وجود ندارد',exact=True).is_visible()
        print("PASS two independent source-linked follow-ups persisted; immediate open, ACK and reload preserve detail",flush=True)
        nav("tasks")
        page.wait_for_function("!document.querySelector('#toastZone .toast')",timeout=20000)
        for width in (320,390,525,768,1440):
            page.set_viewport_size({"width":width,"height":900})
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"),width
            page.locator('[data-action=new-task]:visible').first.click()
            assert page.locator('.task-dialog').evaluate("el=>el.scrollWidth<=el.clientWidth+1"),width
            page.screenshot(path=os.path.join(SHOT_DIR,f'composer-{width}.png'))
            page.locator('[data-sc=rem]').click()
            assert page.locator('.task-dialog').evaluate("el=>el.scrollWidth<=el.clientWidth+1"),width
            page.screenshot(path=os.path.join(SHOT_DIR,f'reminder-{width}.png'))
            page.keyboard.press('Escape')
            assert page.locator('#taskForm').count()==0
        assert not errors and not http and not dialogs and not failed and not rejections,(errors,http,dialogs,failed,rejections)
        print(f"ERROR COUNTS: console/page={len(errors)}, HTTP={len(http)}, dialogs={len(dialogs)}, requestfailed={len(failed)}, unhandledrejection={len(rejections)}, expected SSE navigation abort={len(expected_aborts)}",flush=True)
        print("PASS responsive task list and zero console/page/HTTP/dialog/request errors",flush=True)
        browser.close()
finally:
    for proc in (static,backend):
        proc.terminate()
        try:proc.wait(timeout=3)
        except Exception:proc.kill()
