"""Browser acceptance on a disposable local database; uses no production data."""
import os, sys, json, time, tempfile, subprocess, urllib.request
from playwright.sync_api import expect
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.abspath(__file__))
tmp = tempfile.mkdtemp(prefix="karnama-p31-e2e-")
DB_PATH = os.path.join(tmp, "k.sqlite")
BOOT_SECRET = "phase31-browser-secret-0123456789abcdef"

env = {
    **os.environ,
    "PORT": "18319",
    "BIND": "127.0.0.1",
    "DB_PATH": DB_PATH,
    "APP_ORIGIN": "http://127.0.0.1:18318",
    "WORKSPACE_BOOTSTRAP_SECRET": BOOT_SECRET,
}

proxy = r'''
import http.server, urllib.request
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def _proxy(self):
        length = int(self.headers.get('Content-Length') or 0)
        body = self.rfile.read(length) if length else None
        req = urllib.request.Request('http://127.0.0.1:18319' + self.path, data=body, method=self.command,
            headers={k: v for k, v in self.headers.items() if k.lower() not in ('host', 'content-length')})
        try:
            with urllib.request.urlopen(req) as r: data = r.read(); code = r.status; hdrs = r.headers
        except urllib.error.HTTPError as e:
            data = e.read(); code = e.code; hdrs = e.headers
        self.send_response(code)
        for k, v in hdrs.items():
            if k.lower() not in ('transfer-encoding', 'content-length', 'connection'): self.send_header(k, v)
        self.send_header('Content-Length', str(len(data))); self.end_headers(); self.wfile.write(data)
    def do_GET(self):
        if self.path.startswith(('/api/', '/workspace/', '/health', '/ready')): return self._proxy()
        if self.path == '/': self.path = '/v5.html'
        return super().do_GET()
    do_POST = _proxy; do_PATCH = _proxy; do_DELETE = _proxy; do_PUT = _proxy
http.server.ThreadingHTTPServer(('127.0.0.1', 18318), H).serve_forever()
'''

backend = subprocess.Popen(["node", "reminder-server/server.js"], cwd=ROOT, env=env,
                           stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
static = subprocess.Popen([sys.executable, "-c", proxy], cwd=ROOT)
results = []

def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" ({detail})" if detail else ""))

try:
    ready = False
    for _ in range(50):
        try:
            if urllib.request.urlopen("http://127.0.0.1:18319/ready", timeout=1).status == 200:
                ready = True
                break
        except Exception:
            time.sleep(0.2)
    check("backend ready", ready)
    if not ready:
        raise RuntimeError("Backend did not become ready")

    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get('KARNAMA_CHROMIUM'), args=['--no-sandbox'])
        ctx = browser.new_context(viewport={"width": 1366, "height": 900})
        page = ctx.new_page()
        errors = []
        expecting_offline = {"on": False}
        def on_console(m):
            if m.type == "error":
                if expecting_offline["on"] and "net::ERR_FAILED" in m.text:
                    return
                errors.append(m.text)
        page.on("console", on_console)
        page.on("pageerror", lambda e: errors.append(str(e)))

        page.set_default_timeout(6000)
        page.goto("http://127.0.0.1:18318/")
        page.locator('#authForm [name=displayName]').fill('کاربر آزمایشی')
        page.locator('#authForm [name=bootstrapSecret]').fill(BOOT_SECRET)
        page.locator('#authForm button[type=submit]').click()
        page.locator('#authForm').wait_for(state='hidden')
        main=page.locator('#main')
        dlg=page.locator('#dialogBox')
        def nav(id, width):
            page.locator(('#sideNav' if width>700 else '#bottomNav')+' [data-nav='+id+']').click()
        for width in [1440,768,390,320]:
            page.set_viewport_size({'width':width,'height':850})
            for id in ['today','tasks','calendar','habits','workspaces']:
                nav(id,width)
                expect(main.locator('h1')).to_be_visible()
                assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'), (width,id)
            assert page.locator('#bottomNav [data-nav=habits]').count()==1
        page.set_viewport_size({'width':1440,'height':850})
        nav('workspaces',1440)
        main.locator('[data-action=new-workspace]').click()
        dlg.locator('#ws-name').fill('تیم محصول آزمایشی')
        dlg.locator('#wsForm [type=submit]').click()
        expect(main.locator('h1')).to_have_text('تیم محصول آزمایشی')
        for cmd in ['new-team','new-task-room','new-project','new-block-room']:
            expect(main.locator('[data-action='+cmd+']').first).to_be_visible()
        main.locator('[data-action=room-detail][data-id=manage]').click()
        main.locator('[data-action=edit-workspace]').click()
        expect(page.get_by_role('dialog',name='ویرایش فضا')).to_be_visible()
        dlg.locator('#ws-edit-name').fill('فضای محصول')
        dlg.locator('#ws-edit-color').select_option('#7CC7F2')
        dlg.locator('[type=submit]').click()
        expect(main.locator('h1')).to_have_text('فضای محصول')
        main.locator('[data-action=room-detail][data-id=overview]').click()
        main.locator('[data-action=new-task-room]').first.click()
        expect(dlg.locator('#tf-target-confirm')).to_contain_text('فضای محصول')
        for key in ['Tab']*20+['Shift+Tab']*20:
            page.keyboard.press(key)
            assert page.evaluate('!!document.activeElement.closest("#dialogBox")')
        picker=page.locator('#karnama-picker')
        initial=dlg.locator('#tf-quickdate').input_value()
        tomorrow=page.evaluate('addDays(TODAY(),1)')
        for width in [320,390,768,1440]:
            page.set_viewport_size({'width':width,'height':850})
            if width==390 and os.getenv('KARNAMA_SCREENSHOT_DIR'):
                page.screenshot(path=os.path.join(os.environ['KARNAMA_SCREENSHOT_DIR'],'actual-task-form-390.png'))
            dlg.locator('[data-action=tf-date-open]').click()
            expect(picker).to_be_visible()
            if width==390 and os.getenv('KARNAMA_SCREENSHOT_DIR'):
                page.screenshot(path=os.path.join(os.environ['KARNAMA_SCREENSHOT_DIR'],'actual-date-picker-390.png'))
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
            assert picker.evaluate('el=>el.scrollWidth<=el.clientWidth')
            assert picker.locator('[data-kp-date]').count()>=28
            picker.locator('[data-kp-quick="'+tomorrow+'"]').first.click()
            expect(picker.locator('[data-kp-date="'+tomorrow+'"]')).to_have_attribute('aria-pressed','true')
            # Child Escape must cancel without dismissing the task form.
            page.keyboard.press('Escape')
            expect(picker).to_be_hidden()
            expect(dlg.locator('#taskForm')).to_be_visible()
            expect(dlg.locator('#tf-quickdate')).to_have_value(initial)
        dlg.locator('[data-action=tf-date-open]').click()
        picker.locator('[data-kp-quick="'+tomorrow+'"]').first.click()
        picker.locator('[data-kp-confirm]').click()
        expect(dlg.locator('#tf-quickdate')).to_have_value(tomorrow)
        expect(dlg.locator('#tf-date-val')).to_contain_text('فردا')
        dlg.locator('[data-action=tf-time-open]').click()
        picker.locator('#kp-hour').fill('۲۴')
        picker.locator('[data-kp-confirm]').click()
        expect(picker.locator('.kp-error')).to_contain_text('۲۳')
        picker.locator('#kp-hour').fill('۱۴')
        picker.locator('#kp-minute').fill('۳۷')
        picker.locator('[data-kp-confirm]').click()
        expect(dlg.locator('#tf-time-val')).to_have_text('۱۴:۳۷')
        # Date clear and cancellation must not mutate the committed form.
        dlg.locator('[data-action=tf-date-open]').click()
        picker.locator('[data-kp-clear]').click()
        picker.locator('[data-kp-cancel]').click()
        expect(dlg.locator('#tf-quickdate')).to_have_value(tomorrow)
        dlg.locator('#tf-title').fill('کار اول')
        dlg.locator('button[type=submit]').click()
        expect(main.get_by_text('کار اول',exact=True)).to_be_visible()
        page.wait_for_function("document.querySelector('#syncStatus').textContent.includes('همگام شد')")
        saved=page.evaluate("async () => (await (await fetch('/api/v5/state')).json()).state.tasks.find(t=>t.title==='کار اول')")
        assert saved['due']==tomorrow and saved['reminder'] in ('14:37','۱۴:۳۷'), saved
        main.get_by_text('کار اول',exact=True).click()
        expect(main.locator('h1')).to_have_text('کار اول')
        main.locator('[data-action=edit-task]').click()
        dlg.locator('#tf-title').fill('کار ویرایش‌شده')
        dlg.locator('button[type=submit]').click()
        expect(main.locator('h1')).to_have_text('کار ویرایش‌شده')
        page.wait_for_function("document.querySelector('#syncStatus').textContent.includes('همگام شد')")
        main.locator('[data-action=detail-tab][data-tab=history]').click()
        expect(main.locator('#tdPanelHistory')).to_contain_text('کار اول')
        expect(main.locator('#tdPanelHistory')).to_contain_text('کار ویرایش‌شده')
        nav('workspaces',1440)
        main.locator('#room-search').fill('محصول')
        main.locator('[data-action=room-go]').click()
        main.locator('[data-action=room-detail][data-id=manage]').click()
        main.locator('[data-action=delete-workspace]').click()
        expect(dlg).to_contain_text('وابستگی')
        expect(dlg).to_contain_text('کارها')
        page.keyboard.press('Escape')
        main.locator('[data-nav=workspaces]').click()
        expect(main.locator('#room-search')).to_have_value('محصول')
        nav('calendar',1440)
        main.locator('[data-action=reserve-gap]').first.click()
        dlg.locator('#bf-date-day').click()
        picker.locator('#kp-year').select_option('1403')
        picker.locator('#kp-month').select_option('12')
        picker.locator('[data-kp-date="2025-03-20"]').click()
        picker.locator('[data-kp-confirm]').click()
        expect(dlg.locator('#bf-date')).to_have_value('2025-03-20')
        dlg.locator('#bf-date-day').click()
        picker.locator('.kp-manual-link').click()
        picker.locator('#kp-manual-date').fill('۱۴۰۴/۱۲/۳۰')
        picker.locator('[data-kp-manual]').click()
        expect(picker.locator('.kp-error')).to_contain_text('معتبر نیست')
        picker.locator('#kp-manual-date').fill('۱۴۰۴/۱۲/۲۹')
        picker.locator('[data-kp-manual]').click()
        picker.locator('[data-kp-confirm]').click()
        expect(dlg.locator('#bf-date')).to_have_value('2026-03-20')
        expect(dlg.locator('#bf-date-day .kp-value')).to_contain_text('۲۹ اسفند ۱۴۰۴')
        page.keyboard.press('Escape')
        # The picker is served as a cached public asset when offline; it is
        # not an API response and must not require a connection to choose a date.
        page.wait_for_function("!!navigator.serviceWorker.controller")
        page.wait_for_function("async()=>{const c=await caches.open('karnama-v136-unified-picker');return !!(await c.match('/picker.js')) && !!(await c.match('/picker.css'))}")
        expecting_offline['on']=True
        ctx.set_offline(True)
        cached=page.evaluate("async()=>{const j=await fetch('/picker.js'),c=await fetch('/picker.css');return j.ok&&c.ok&&(await j.text()).includes('openDate')&&(await c.text()).includes('.kp-dialog')}")
        assert cached
        ctx.set_offline(False)
        expecting_offline['on']=False
        assert not errors, errors
        print('PASS: workspace directory, retained mobile navigation, actions, role-safe delete, edit history, date conversion and keyboard focus')
finally:
  for proc in (backend,static):
   proc.terminate()
  for proc in (backend,static):
   try: proc.wait(timeout=3)
   except subprocess.TimeoutExpired: proc.kill();proc.wait()
