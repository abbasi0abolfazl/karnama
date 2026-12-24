"""Browser acceptance on a disposable local database; uses no production data."""
import os, sys, time, tempfile, subprocess, urllib.request
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.abspath(__file__))
tmp = tempfile.mkdtemp(prefix="karnama-clock24-")
DB_PATH = os.path.join(tmp, "k.sqlite")
BOOT_SECRET = "phase31-browser-secret-0123456789abcdef"

env = {
    **os.environ,
    "PORT": "18419",
    "BIND": "127.0.0.1",
    "DB_PATH": DB_PATH,
    "APP_ORIGIN": "http://127.0.0.1:18418",
    "WORKSPACE_BOOTSTRAP_SECRET": BOOT_SECRET,
}

proxy = r'''
import http.server, urllib.request
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def _proxy(self):
        length = int(self.headers.get('Content-Length') or 0)
        body = self.rfile.read(length) if length else None
        req = urllib.request.Request('http://127.0.0.1:18419' + self.path, data=body, method=self.command,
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
http.server.ThreadingHTTPServer(('127.0.0.1', 18418), H).serve_forever()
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
            if urllib.request.urlopen("http://127.0.0.1:18419/ready", timeout=1).status == 200:
                ready = True
                break
        except Exception:
            time.sleep(0.2)
    check("backend ready", ready)
    if not ready:
        raise RuntimeError("Backend did not become ready")

    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get('KARNAMA_CHROMIUM'), args=['--no-sandbox'])
        ctx = browser.new_context(locale=os.getenv("CLOCK_LOCALE","fa-IR"), viewport={"width": 1366, "height": 900})
        page = ctx.new_page()
        errors = []
        expecting_offline = {"on": False}
        def on_console(m):
            if m.type == "error":
                if expecting_offline["on"] and "net::ERR_FAILED" in m.text:
                    return
                errors.append(m.text+' '+m.location.get('url','').split('?')[0])
        page.on("console", on_console)
        page.on("pageerror", lambda e: errors.append(str(e)))

        page.set_default_timeout(6000)
        page.goto("http://127.0.0.1:18418/")
        page.locator('#authForm [name=displayName]').fill('کاربر آزمایشی')
        page.locator('#authForm [name=bootstrapSecret]').fill(BOOT_SECRET)
        page.locator('#authForm button[type=submit]').click()
        page.locator('#authForm').wait_for(state='hidden')
        def nav(view):
            page.locator('[data-nav='+view+']:visible').first.click()
        def put(hour,minute,end,minutes):
            for selector,value in zip(['bf-start-hour','bf-start-minute','bf-end-hour','bf-end-minute'],[hour,minute,end,minutes]):
                page.fill('#'+selector,value)
            page.keyboard.press('Tab')
        nav('calendar')
        print('calendar URL',page.url)
        page.locator('[data-action=new-block]:visible').first.click()
        page.fill('#bf-title','تمرکز آزمایشی')
        save=page.locator('#blockForm [type=submit]')
        for width,height in [(320,568),(390,640),(525,552),(768,1024),(1440,900)]:
            page.set_viewport_size(dict(width=width,height=height))
            assert page.evaluate("""()=>{const r=document.querySelector('.kc-range');return r.scrollWidth<=r.clientWidth+1 && r.children[0].offsetTop===r.children[1].offsetTop && document.querySelector('#dialogBox').scrollWidth<=document.querySelector('#dialogBox').clientWidth+1}"""),width
        for values in ['13 37 24 01','15 45 13 37','13 37 13 37','24 00 24 00','22 60 23 59']:
            put(*values.split())
            assert save.is_disabled(),values
        put('۱۳','۳۷','١٥','٤٥')
        assert page.input_value('#bf-start')=='13:37'
        assert page.input_value('#bf-end')=='15:45'
        save.click()
        page.wait_for_timeout(1400)
        page.locator('[data-action=edit-block]').first.click()
        put('13','37','24','00')
        save.click()
        page.wait_for_timeout(1500)
        page.reload()
        nav('calendar')
        page.locator('[data-action=edit-block]').first.click()
        assert page.input_value('#bf-end')=='24:00'
        assert page.input_value('#bf-end-hour')=='۲۴'
        page.locator('#blockForm [data-action=close-dialog]').click()
        nav('habits')
        page.locator('[data-action=new-habit]').first.click()
        page.fill('#hf-name','ورزش')
        page.fill('#hf-reminder-hour','۰۹')
        page.fill('#hf-reminder-minute','٣٠')
        assert page.input_value('#hf-reminder')=='09:30'
        def save_and_reopen_habit():
            page.click('#habitForm [type=submit]')
            page.wait_for_timeout(1500)
            page.reload()
            nav('habits')
            page.locator('[data-action=edit-habit]').first.click()
        save_and_reopen_habit()
        assert page.input_value('#hf-reminder')=='09:30'
        page.locator('#habitForm .kc-clear').click()
        save_and_reopen_habit()
        assert page.input_value('#hf-reminder')==''
        assert not errors,errors
        print('PASS 24h')
finally:
  for proc in (backend,static):
   proc.terminate()
  for proc in (backend,static):
   try: proc.wait(timeout=3)
   except subprocess.TimeoutExpired: proc.kill();proc.wait()
