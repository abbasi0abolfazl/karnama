"""Phase 3.1 comprehensive browser regression & adversarial security/sync test suite.
Tests real Node+SQLite backend + production V5 frontend (v5.html + core.js + v5-app.js).
"""
import os, sys, json, time, tempfile, subprocess, urllib.request, sqlite3
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.abspath(__file__))
SHOT_DIR = os.environ.get("KARNAMA_SHOT_DIR") or tempfile.mkdtemp(prefix="karnama-p31-shots-")
os.makedirs(SHOT_DIR, exist_ok=True)
tmp = tempfile.mkdtemp(prefix="karnama-p31-e2e-")
DB_PATH = os.path.join(tmp, "k.sqlite")
BOOT_SECRET = "phase31-browser-secret-0123456789abcdef"

env = {
    **os.environ,
    "PORT": "18299",
    "BIND": "127.0.0.1",
    "DB_PATH": DB_PATH,
    "APP_ORIGIN": "http://127.0.0.1:18298",
    "WORKSPACE_BOOTSTRAP_SECRET": BOOT_SECRET,
}

proxy = r'''
import http.server, urllib.request
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def _proxy(self):
        length = int(self.headers.get('Content-Length') or 0)
        body = self.rfile.read(length) if length else None
        req = urllib.request.Request('http://127.0.0.1:18299' + self.path, data=body, method=self.command,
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
http.server.ThreadingHTTPServer(('127.0.0.1', 18298), H).serve_forever()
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
            if urllib.request.urlopen("http://127.0.0.1:18299/ready", timeout=1).status == 200:
                ready = True
                break
        except Exception:
            time.sleep(0.2)
    check("backend ready", ready)
    if not ready:
        raise RuntimeError("Backend did not become ready")

    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('KARNAMA_CHROMIUM'))
        ctx = browser.new_context(viewport={"width": 1366, "height": 900})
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

        # 1. Bootstrap User A
        page.goto("http://127.0.0.1:18298/")
        page.wait_for_selector("#authForm", timeout=10000)
        page.fill("input[name=displayName]", "ابوالفضل")

        page.fill("input[name=bootstrapSecret]", BOOT_SECRET)
        page.click("#authForm button[type=submit]")
        page.wait_for_timeout(1200)
        check("A bootstrapped & title clean", page.title() == "کارنما", page.title())

        # Owner bootstrap now creates a personal workspace only.
        ws1 = page.evaluate("""async () => {
            const st = await fetch('/workspace/status').then(r=>r.json());
            const r = await fetch('/api/v5/workspaces', {
                method:'POST', headers:{'Content-Type':'application/json','X-CSRF-Token':st.csrfToken},
                body:JSON.stringify({name:'آزمایشگاه الف',color:'#7CC7F2'})
            }).then(r=>r.json());
            return r.workspace.id;
        }""")
        page.reload()
        page.wait_for_selector('#sideNav [data-nav=settings]')
        # 2. Settings account display (C4)
        page.click("[data-nav=settings]")
        page.wait_for_timeout(300)
        acc_text = page.inner_text(".set-account-card")
        check("settings shows live account name", "ابوالفضل" in acc_text and "بررسی" not in acc_text, acc_text)
        page.screenshot(path=os.path.join(SHOT_DIR, "p31-settings-1366.png"))

        # 3. Real Persian parser integration (D2)
        page.click("[data-nav=today]")
        page.wait_for_timeout(200)
        p_spoken = page.evaluate("window.__karnamaV5Parse('جلسه با تیم فردا ساعت نه و نیم')")
        check("parser handles spoken/fractional clock",
              p_spoken["time"] == "۹:۳۰" and bool(p_spoken["date"]) and "جلسه" in p_spoken["title"],
              json.dumps(p_spoken, ensure_ascii=False))
        p_false = page.evaluate("window.__karnamaV5Parse('خواندن فصل ۵ کتاب')")
        check("parser avoids false positive on فصل ۵",
              p_false["time"] is None and p_false["date"] is None,
              json.dumps(p_false, ensure_ascii=False))

        # Test parser inside Add-Task sheet + manual override preservation
        page.click("[data-action=new-task]:visible")
        page.wait_for_selector("#tf-title")
        page.fill("#tf-title", "گزارش پروژه فردا ساعت چهار و ربع عصر")
        page.locator("#tf-title").blur()
        page.wait_for_timeout(200)
        parsed_rem = page.eval_on_selector("#tf-reminder", "el => el.value")
        parsed_title = page.eval_on_selector("#tf-title", "el => el.value")
        check("add-task sheet applies core.js parser", parsed_rem == "۱۶:۱۵" and "گزارش" in parsed_title,
              f"title={parsed_title}, rem={parsed_rem}")
        page.click("button:has-text('ثبت کار')")
        page.wait_for_timeout(1200)

        # 4. Durable deletion propagation (B1) — Task, Block, Habit
        page.click("[data-nav=tasks]")
        page.wait_for_timeout(300)
        page.click("[data-action=delete-task]")
        page.wait_for_timeout(1400)  # allow debounced 700ms sync to complete
        page.reload()
        page.wait_for_timeout(1200)
        page.click("[data-nav=tasks]")
        page.wait_for_timeout(300)
        check("deleted task stays deleted after sync & reload", "گزارش پروژه" not in page.inner_text("#main"))

        # Habit create -> sync -> delete -> sync -> reload
        page.click("[data-nav=habits]")
        page.wait_for_timeout(300)
        page.click("[data-action=new-habit]")
        page.wait_for_selector("#hf-name")
        page.fill("#hf-name", "عادت موقت حذف")
        page.click("#habitForm button[type=submit]")
        page.wait_for_timeout(1300)
        page.click("[data-action=delete-habit]")
        page.wait_for_selector("#hd-delete-btn")
        page.click("#hd-delete-btn")
        page.wait_for_timeout(1300)
        page.reload()
        page.wait_for_timeout(1000)
        page.click("[data-nav=habits]")
        page.wait_for_timeout(300)
        check("deleted habit stays deleted after sync & reload", "عادت موقت حذف" not in page.inner_text("#main"))

        # Canonical timed Task created from calendar slot -> sync -> reload -> delete -> sync -> reload
        page.click("[data-nav=calendar]")
        page.wait_for_selector(".week-grid [data-action=new-task-slot], .cal-day-card [data-action=new-task-slot]")
        page.locator(".week-grid [data-action=new-task-slot], .cal-day-card [data-action=new-task-slot]").first.click()
        page.wait_for_selector("#tf-title")
        page.fill("#tf-title", "کار زمان‌دار موقت حذف")
        page.click("#taskForm button[type=submit]")
        page.wait_for_timeout(1300)
        page.reload()
        page.wait_for_timeout(1000)
        page.click("[data-nav=calendar]")
        page.wait_for_selector("[data-action=open-task]")
        page.locator("[data-action=open-task]", has_text="کار زمان‌دار موقت حذف").first.click()
        page.wait_for_selector("[data-action=delete-task]")
        page.click("[data-action=delete-task]")
        page.wait_for_timeout(1300)
        page.reload()
        page.wait_for_timeout(1000)
        page.click("[data-nav=calendar]")
        page.wait_for_timeout(300)
        check("deleted timed task stays deleted after sync & reload", "کار زمان‌دار موقت حذف" not in page.inner_text("#main"))

        # 5. Dynamic Persian Calendar (C2) — nav + leap year + New Year
        page.click("[data-action=cal-tab][data-tab=month]")
        page.wait_for_timeout(300)
        m0 = page.inner_text("#main h2.sec")
        page.click("[data-action=cal-month-nav][data-dir='1']")
        page.wait_for_timeout(200)
        m1 = page.inner_text("#main h2.sec")
        page.click("[data-action=cal-today]")
        page.wait_for_timeout(200)
        m_back = page.inner_text("#main h2.sec")
        cal_leap = page.evaluate("""() => ({
            esfand1403: window.__karnamaJalaliMonth('2025-03-01', 0).days.length,
            esfand1404: window.__karnamaJalaliMonth('2026-03-01', 0).days.length,
            farvardin1405: window.__karnamaJalaliMonth('2026-03-25', 0).days.length,
            farvardinName: window.__karnamaJalaliMonth('2026-03-25', 0).monthName
        })""")
        check("dynamic Jalali calendar navigation & leap years",
              m0 != m1 and m_back == m0 and cal_leap["esfand1403"] == 30 and cal_leap["esfand1404"] == 29 and cal_leap["farvardin1405"] == 31,
              f"{m0} -> {m1}; {cal_leap}")
        page.screenshot(path=os.path.join(SHOT_DIR, "p31-calendar-month-1366.png"))

        # 6. Concurrent Local Mutation Safety (B2) — edit while sync is in flight
        page.click("[data-nav=today]")
        page.wait_for_timeout(200)
        sync_hits = {"n": 0}
        def delay_first_sync(route):
            sync_hits["n"] += 1
            if sync_hits["n"] == 1:
                time.sleep(0.9)
            route.continue_()
        page.route("**/api/v5/sync", delay_first_sync)
        # Create Task 1
        page.click("[data-action=new-task]:visible")
        page.wait_for_selector("#tf-title")
        page.fill("#tf-title", "کار همزمان اول")
        page.click("button:has-text('ثبت کار')")
        page.wait_for_timeout(850)  # sync #1 is now in-flight
        # Create Task 2 WHILE sync #1 is in flight
        page.click("[data-action=new-task]:visible")
        page.wait_for_selector("#tf-title")
        page.fill("#tf-title", "کار همزمان دوم")
        page.click("button:has-text('ثبت کار')")
        page.wait_for_timeout(2200)  # wait for sync #1 + follow-up sync #2
        page.unroute("**/api/v5/sync")
        page.reload()
        page.wait_for_timeout(1200)
        page.locator("[data-nav=tasks]:visible").first.click()
        body_after_conc = page.inner_text("#main")
        check("concurrent local edit during in-flight sync not lost",
              "کار همزمان اول" in body_after_conc and "کار همزمان دوم" in body_after_conc)

        # 7. Multiple Shared Workspaces (C3)
        ws2_created = page.evaluate("""async () => {
            const st = await fetch('/workspace/status').then(r=>r.json());
            const r = await fetch('/api/v5/workspaces', {
                method: 'POST', credentials: 'same-origin',
                headers: {'Content-Type': 'application/json', 'X-CSRF-Token': st.csrfToken},
                body: JSON.stringify({name: 'فضای مشترک دوم', color: '#7CC7F2'})
            }).then(r=>r.json());
            await fetch('/api/v5/workspaces/' + r.workspace.id + '/teams', {
                method: 'POST', credentials: 'same-origin',
                headers: {'Content-Type': 'application/json', 'X-CSRF-Token': st.csrfToken},
                body: JSON.stringify({name: 'تیم فضای دوم'})
            });
            return r.workspace.id;
        }""")
        page.reload()
        page.wait_for_timeout(1000)
        page.click("[data-action=new-task]:visible")
        page.wait_for_selector("#tf-title")
        dest_texts = page.evaluate("[...document.querySelectorAll('[data-kind=dest]')].map(b=>b.innerText)")
        check("add-task picker shows multiple shared workspaces",
              any("آزمایشگاه الف" in d for d in dest_texts) and any("فضای مشترک دوم" in d for d in dest_texts),
              str(dest_texts))
        page.click("[data-picker=dest]")
        page.click(f"[data-kind=dest][data-value='{ws2_created}']")
        page.wait_for_timeout(200)
        team_opts = page.evaluate("[...document.querySelectorAll('#tf-team-sel option')].map(o=>o.textContent)")
        check("switching shared workspace updates team selector", any("تیم فضای دوم" in o for o in team_opts), str(team_opts))
        page.click("[data-action=close-dialog]")

        # 8. Stored XSS prevention in browser (A1) + Invite User B + Assignment Lifecycle (C1) + Cross-Account Cache Isolation (A2)
        # Create XSS-title task, invite B, get pairing code for A, and create an offline unsynced task for A
        xss_title = '"><img src=x onerror="window.__xss=1">عنوان امن'
        invite_and_pair = page.evaluate(f"""async () => {{
            const st = await fetch('/workspace/status').then(r=>r.json());
            const h = {{'Content-Type': 'application/json', 'X-CSRF-Token': st.csrfToken}};
            const inv = await fetch('/workspace/invitations', {{method:'POST', credentials:'same-origin', headers:h, body:JSON.stringify({{workspaceId:{json.dumps(ws1)}}})}}).then(r=>r.json());
            const pair = await fetch('/workspace/devices/pair', {{method:'POST', credentials:'same-origin', headers:h, body:JSON.stringify({{deviceName:'A-relogin'}})}}).then(r=>r.json());
            const v5 = await fetch('/api/v5/state', {{credentials:'same-origin'}}).then(r=>r.json());
            const sharedWs = v5.workspaces.find(w => w.name === 'آزمایشگاه الف');
            await fetch('/api/v5/tasks', {{
                method:'POST', credentials:'same-origin', headers:h,
                body: JSON.stringify({{title: {json.dumps(xss_title)}, ws: sharedWs.id}})
            }});
            return {{inviteToken: inv.token, pairCode: pair.pairing.code, sharedWsId: sharedWs.id}};
        }}""")
        # Inject legacy unsafe color directly into SQLite to verify backend+frontend sanitization
        con = sqlite3.connect(DB_PATH)
        con.execute("UPDATE workspaces SET color = ? WHERE id = ?", ('"><img src=x onerror="window.__xss=2">', invite_and_pair["sharedWsId"]))
        con.commit()
        con.close()

        # Simulate offline unsynchronized change for User A before logout
        expecting_offline["on"] = True
        page.route("**/api/v5/sync", lambda r: r.abort())
        page.click("[data-action=new-task]:visible")
        page.wait_for_selector("#tf-title")
        page.fill("#tf-title", "تغییر آفلاین محرمانه الف")
        page.click("button:has-text('ثبت کار')")
        page.wait_for_timeout(900)
        page.unroute("**/api/v5/sync")
        expecting_offline["on"] = False

        # User A logs out
        page.click("[data-nav=settings]")
        page.wait_for_timeout(200)
        page.click('.set-account-card')
        page.once('dialog',lambda d:d.accept())
        page.click("[data-action=logout]")
        page.wait_for_selector("#authForm", timeout=5000)

        # User B logs in on the SAME browser (same localStorage!)
        page.click('[data-auth-method=invite]')
        page.fill("#authFormInvite input[name=displayName]", "سارا")
        page.fill("#authFormInvite input[name=token]", invite_and_pair["inviteToken"])
        page.click("#authFormInvite button[type=submit]")
        page.wait_for_timeout(1500)
        b_body = page.inner_text("body")
        xss_triggered = page.evaluate("Boolean(window.__xss)")
        check("XSS prevented on untrusted title & legacy DB color", not xss_triggered, f"__xss={xss_triggered}")
        check("cross-account isolation: B cannot see A offline/private tasks",
              "تغییر آفلاین محرمانه الف" not in b_body and "کار همزمان اول" not in b_body)

        # Verify A's offline task was NOT synced into B's account on server
        b_tasks_server = page.evaluate("fetch('/api/v5/tasks?scope=all').then(r=>r.json()).then(d=>d.tasks.map(t=>t.title))")
        check("cross-account isolation: B server has none of A offline tasks",
              "تغییر آفلاین محرمانه الف" not in b_tasks_server)

        # User B logs out, User A logs back in via pairing code -> A recovers offline task!
        page.click("[data-nav=settings]")
        page.wait_for_timeout(200)
        page.click('.set-account-card')
        page.once('dialog',lambda d:d.accept())
        page.click("[data-action=logout]")
        page.wait_for_selector("#authForm", timeout=5000)
        page.fill("input[name=pairCode]", invite_and_pair["pairCode"])
        page.click("#authForm button[type=submit]")
        page.wait_for_timeout(1600)
        a_recovered = page.evaluate("fetch('/api/v5/tasks?scope=all').then(r=>r.json()).then(d=>d.tasks.map(t=>t.title))")
        check("identity-scoped recovery: A offline task synced after A re-login",
              "تغییر آفلاین محرمانه الف" in a_recovered)

        # 9. Responsive viewports & V5 fidelity (Batch H)
        page.click("[data-nav=today]")
        page.wait_for_timeout(300)
        vp_ok = True
        vp_details = []
        for w in (360, 390, 430, 768, 1024, 1366, 1920):
            page.set_viewport_size({"width": w, "height": 900})
            page.wait_for_timeout(200)
            m = page.evaluate("""() => {
                const ov = document.documentElement.scrollWidth - document.documentElement.clientWidth;
                const sb = document.querySelector('.sidebar');
                const sbW = sb && getComputedStyle(sb).display !== 'none' ? sb.getBoundingClientRect().width : 0;
                const chk = document.querySelector('.check');
                const chkBox = chk ? chk.getBoundingClientRect() : null;
                return {ov, sbW, chkW: chkBox ? chkBox.width : 44, chkH: chkBox ? chkBox.height : 44};
            }""")
            if m["ov"] > 1 or (w >= 1024 and m["sbW"] < 200) or m["chkW"] < 44 or m["chkH"] < 44:
                vp_ok = False
            vp_details.append(f"{w}:ov={m['ov']},sb={int(m['sbW'])}")
            if w in (390, 1024, 1366):
                page.screenshot(path=os.path.join(SHOT_DIR, f"p31-today-{w}.png"))
        check("responsive 360..1920 (no overflow, 1024px desktop sidebar, 44px check)", vp_ok, " ".join(vp_details))
        check("zero console/page errors", len(errors) == 0, "; ".join(errors[:3]))

        browser.close()
finally:
    backend.terminate()
    static.terminate()

failed = [r for r in results if not r[1]]
print(f"PHASE 3.1 BROWSER SUITE: {len(results)-len(failed)}/{len(results)} passed; shots in {SHOT_DIR}")
sys.exit(1 if failed else 0)
