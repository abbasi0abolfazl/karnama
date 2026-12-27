"""Phase 2.1 dedicated Unified Task Calendar & U20 browser acceptance suite."""
import os
import shutil
import socket
import subprocess
import tempfile
import threading
import time
import urllib.request
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent
BOOT_SECRET = "phase2-1-unified-cal-secret-0123456789"


def free_port():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def start_stack(tmp):
    api_port = free_port()
    web_port = free_port()
    env = os.environ.copy()
    env.update({
        "PORT": str(api_port),
        "BIND": "127.0.0.1",
        "DB_PATH": str(tmp / "cal.sqlite"),
        "APP_ORIGIN": f"http://127.0.0.1:{web_port}",
        "WORKSPACE_BOOTSTRAP_SECRET": BOOT_SECRET,
        "VAPID_PUBLIC_KEY": "",
        "VAPID_PRIVATE_KEY": "",
        "VAPID_SUBJECT": "",
    })
    backend = subprocess.Popen(
        ["node", "reminder-server/server.js"],
        cwd=str(ROOT), env=env,
        stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True,
    )
    for _ in range(100):
        try:
            with urllib.request.urlopen(f"http://127.0.0.1:{api_port}/health", timeout=1) as r:
                if r.status == 200:
                    break
        except Exception:
            time.sleep(0.1)
    else:
        backend.terminate()
        raise RuntimeError("backend failed to start")

    class ProxyHandler(SimpleHTTPRequestHandler):
        def log_message(self, *args):
            pass

        def _proxy(self):
            url = f"http://127.0.0.1:{api_port}{self.path}"
            length = int(self.headers.get("Content-Length", "0"))
            body = self.rfile.read(length) if length else None
            headers = {k: v for k, v in self.headers.items() if k.lower() not in ("connection", "transfer-encoding")}
            req = urllib.request.Request(url, data=body, headers=headers, method=self.command)
            try:
                resp = urllib.request.urlopen(req, timeout=10)
            except urllib.error.HTTPError as e:
                resp = e
            self.send_response(resp.status)
            for k, v in resp.headers.items():
                if k.lower() in ("transfer-encoding", "connection", "content-length"):
                    continue
                self.send_header(k, v)
            data = resp.read()
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)

        def do_GET(self):
            if self.path.startswith(("/api/", "/workspace/", "/calendar/", "/health", "/ready", "/push/")):
                return self._proxy()
            if self.path == "/":
                self.path = "/v5.html"
            return super().do_GET()

        def do_POST(self):
            return self._proxy()

        def do_PATCH(self):
            return self._proxy()

        def do_DELETE(self):
            return self._proxy()

    httpd = ThreadingHTTPServer(("127.0.0.1", web_port), partial(ProxyHandler, directory=str(ROOT)))
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return backend, httpd, f"http://127.0.0.1:{web_port}"


def main():
    tmp = Path(tempfile.mkdtemp(prefix="karnama-ucal-"))
    backend, httpd, base = start_stack(tmp)
    try:
        exe = os.getenv("KARNAMA_CHROMIUM") or os.getenv("CHROMIUM_PATH")
        with sync_playwright() as pw:
            b = pw.chromium.launch(executable_path=exe, args=["--no-sandbox"])
            ctx = b.new_context(viewport={"width": 1440, "height": 900}, locale="fa-IR", timezone_id="Asia/Tehran")
            page = ctx.new_page()
            errs = {"page": [], "console": [], "rej": [], "http": [], "req": [], "dialog": []}
            page.add_init_script("window.__rej=[];window.addEventListener('unhandledrejection',e=>window.__rej.push(String(e.reason)))")
            page.on("pageerror", lambda e: errs["page"].append(str(e)))
            page.on("console", lambda m: errs["console"].append(m.text) if m.type == "error" else None)
            page.on("dialog", lambda d: (errs["dialog"].append(d.type), d.dismiss()))
            page.on("response", lambda r: errs["http"].append((r.status, r.url)) if r.status >= 400 else None)
            page.on("requestfailed", lambda req: errs["req"].append((req.failure, req.url)) if "/api/v5/events" not in req.url else None)

            page.goto(base + "/", wait_until="networkidle")
            page.fill('#authForm [name=displayName]', "مالک تقویم")
            page.fill('#authForm [name=bootstrapSecret]', BOOT_SECRET)
            page.click('#authForm button[type=submit]')
            page.locator('#authForm').wait_for(state="hidden")

            # 1. Weekly default calendar & complete absence of active legacy block controls
            page.click('[data-nav="calendar"]')
            page.wait_for_selector('.week-grid')
            assert page.locator('[data-action="cal-tab"][data-tab="week"][aria-selected="true"]').count() == 1
            for sel in ('new-block', 'new-block-room', 'edit-block', 'delete-block', 'review-legacy-blocks'):
                assert page.locator(f'[data-action="{sel}"]').count() == 0, f"unexpected {sel}"
            assert page.locator('.cal-block').count() == 0
            print("PASS weekly default view & zero legacy block controls")

            # 2. U20 dirty-state protection & absence of tf-block selector
            page.locator('.week-grid [data-action="new-task-slot"], .cal-day-card [data-action="new-task-slot"]').first.click()
            page.wait_for_selector('#tf-title')
            assert page.locator('#tf-block').count() == 0, "tf-block must be removed"
            page.fill('#tf-title', 'پیش‌نویس ذخیره‌نشده')
            page.keyboard.press('Escape')
            page.wait_for_selector('#tf-dirty-bar')
            page.click('#tf-dirty-keep')
            assert page.input_value('#tf-title') == 'پیش‌نویس ذخیره‌نشده'
            page.keyboard.press('Escape')
            page.wait_for_selector('#tf-dirty-discard')
            page.click('#tf-dirty-discard')
            page.locator('#dialogWrap').wait_for(state="hidden")
            print("PASS U20 dirty draft preserved on keep, discarded on confirm, zero tf-block")

            # 3. Canonical task creation with execution interval from today's calendar slot
            page.click('[data-action="cal-tab"][data-tab="day"]')
            page.wait_for_selector('.cal-day-card')
            page.locator('.cal-day-card [data-action="new-task-slot"]').first.click()
            page.wait_for_selector('#tf-title')
            page.fill('#tf-title', 'پیش‌نویس برای تایم‌لاین')
            page.locator('[data-action="tf-sc"][data-sc="time"]').click()
            page.fill('#tf-p-start-hour', '10')
            page.fill('#tf-p-start-minute', '00')
            page.fill('#tf-p-end-hour', '11')
            page.fill('#tf-p-end-minute', '30')
            page.click('#taskForm button[type=submit]')
            page.locator('#dialogWrap').wait_for(state="hidden")
            page.wait_for_timeout(300)
            assert 'پیش‌نویس برای تایم‌لاین' in page.inner_text('#main')
            print("PASS canonical task created from calendar with execution interval")

            # 3b. Adjacent vs overlapping intervals & start-time-only task in Day timeline
            assert '۱۰:۰۰ – ۱۱:۳۰' in page.inner_text('.cal-day-card')
            assert page.locator('.cal-day-card .conflict-tag').count() == 0

            # Adjacent [11:30, 12:30): must NOT trigger overlap against [10:00, 11:30)
            page.locator('.cal-day-card [data-action="new-task-slot"]').first.click()
            page.fill('#tf-title', 'کار چسبیده پیوسته')
            page.locator('[data-action="tf-sc"][data-sc="time"]').click()
            page.fill('#tf-p-start-hour', '11')
            page.fill('#tf-p-start-minute', '30')
            page.fill('#tf-p-end-hour', '12')
            page.fill('#tf-p-end-minute', '30')
            page.click('#taskForm button[type=submit]')
            page.locator('#dialogWrap').wait_for(state="hidden")
            page.wait_for_timeout(200)
            assert page.locator('.cal-day-card .conflict-tag').count() == 0, "adjacent [11:30,12:30) must not conflict"

            # Start-time-only task (14:00, no end time): must NOT invent duration
            page.locator('.cal-day-card [data-action="new-task-slot"]').first.click()
            page.fill('#tf-title', 'کار فقط با ساعت شروع')
            page.locator('[data-action="tf-sc"][data-sc="time"]').click()
            page.fill('#tf-p-start-hour', '14')
            page.fill('#tf-p-start-minute', '00')
            page.fill('#tf-p-end-hour', '')
            page.fill('#tf-p-end-minute', '')
            page.click('#taskForm button[type=submit]')
            page.locator('#dialogWrap').wait_for(state="hidden")
            page.wait_for_timeout(200)
            start_row = page.locator('.ag-row', has_text='کار فقط با ساعت شروع')
            assert 'ساعت ۱۴:۰۰' in start_row.inner_text()
            assert 'دقیقه' not in start_row.locator('.ag-time').inner_text()

            # Overlapping task [10:30, 12:00): MUST show nonblocking conflict tag
            page.locator('.cal-day-card [data-action="new-task-slot"]').first.click()
            page.fill('#tf-title', 'کار هم‌پوشان')
            page.locator('[data-action="tf-sc"][data-sc="time"]').click()
            page.fill('#tf-p-start-hour', '10')
            page.fill('#tf-p-start-minute', '30')
            page.fill('#tf-p-end-hour', '12')
            page.fill('#tf-p-end-minute', '00')
            page.click('#taskForm button[type=submit]')
            page.locator('#dialogWrap').wait_for(state="hidden")
            page.wait_for_timeout(200)
            assert page.locator('.cal-day-card .conflict-tag').count() >= 2
            print("PASS Task timeline, start-time-only, half-open adjacent vs overlap")

            # 3c. Completed-task toggle visibility in Calendar
            page.locator('.cal-tasks [data-action="open-task"]', has_text='کار هم‌پوشان').click()
            page.wait_for_selector('#tdStatus')
            page.select_option('#tdStatus', 'done')
            page.wait_for_timeout(200)
            page.click('[data-nav="calendar"]')
            page.wait_for_selector('[data-action="cal-toggle-done"]')
            assert 'کار هم‌پوشان' in page.inner_text('#main')
            page.click('[data-action="cal-toggle-done"]')
            page.wait_for_timeout(200)
            assert 'کار هم‌پوشان' not in page.inner_text('#main')
            page.click('[data-action="cal-toggle-done"]')
            page.wait_for_timeout(200)
            print("PASS completed-task visibility toggle")

            # Optional desktop Gantt: retain original month view and preserve mobile month view.
            page.click('[data-action="cal-tab"][data-tab="month"]')
            page.wait_for_selector('.month-grid')
            page.click('[data-action="cal-gantt-toggle"]')
            page.wait_for_selector('.gantt-scroll')
            assert not page.locator('.month-grid').is_visible()
            assert page.locator('.gantt-row', has_text='پیش‌نویس برای تایم‌لاین').locator('.gantt-bar').count() == 1
            assert page.locator('.gantt-row.gantt-done', has_text='کار هم‌پوشان').count() == 1
            page.click('[data-action="cal-toggle-done"]')
            assert page.locator('.gantt-row', has_text='کار هم‌پوشان').count() == 0
            page.click('[data-action="cal-toggle-done"]')
            assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
            page.set_viewport_size({"width": 390, "height": 844})
            assert page.locator('.month-grid').is_visible()
            assert not page.locator('.gantt-scroll').is_visible()
            page.set_viewport_size({"width": 1440, "height": 900})
            page.click('[data-action="cal-gantt-toggle"]')
            assert page.locator('.month-grid').is_visible()
            print("PASS desktop Gantt toggle, completed filter and frozen mobile month")

            # 4. Month view mobile task indicators (U04) & clickable day drill-down (U05)
            page.set_viewport_size({"width": 390, "height": 844})
            page.click('[data-action="cal-tab"][data-tab="month"]')
            page.wait_for_selector('.month-grid')
            assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
            dots = page.locator('.month-cell .evdot .dot').count()
            assert dots >= 1, f"expected >=1 mobile task indicator dot, got {dots}"
            page.locator('.month-cell .month-day').first.click()
            page.wait_for_selector('.cal-day-card')
            print("PASS U04 mobile month task dots & U05 day drill-down")

            # 5. Desktop Today fixed two-column layout, scheduled tasks timeline & Today-only default execution date
            page.set_viewport_size({"width": 1440, "height": 900})
            page.click('[data-nav="today"]')
            page.wait_for_selector('.today-grid')
            assert page.locator('[data-action="new-block"]').count() == 0
            assert 'پیش‌نویس برای تایم‌لاین' in page.inner_text('.today-grid')

            # Today composer defaults planned=today, but clears implicit planned if user sets independent due date
            today_iso = page.evaluate('TODAY()')
            tomorrow_iso = page.evaluate('addDays(TODAY(), 1)')
            page.locator('#sideNav [data-action="new-task"]').first.click()
            page.wait_for_selector('#tf-title')
            assert page.input_value('#tf-p-planned') == today_iso
            page.fill('#tf-title', 'کار پیش‌فرض امروز')
            page.click('#taskForm button[type=submit]')
            page.locator('#dialogWrap').wait_for(state="hidden")

            page.locator('#sideNav [data-action="new-task"]').first.click()
            page.wait_for_selector('#tf-title')
            assert page.input_value('#tf-p-planned') == today_iso
            page.fill('#tf-title', 'کار سررسید مستقل')
            page.locator('[data-action="tf-sc"][data-sc="due"]').click()
            page.click('#tf-p-due-day')
            page.click(f'#karnama-picker [data-kp-date="{tomorrow_iso}"]')
            page.click('#karnama-picker [data-kp-confirm]')
            assert page.input_value('#tf-p-planned') == ''
            page.click('#taskForm button[type=submit]')
            page.locator('#dialogWrap').wait_for(state="hidden")

            # Tasks view composer still opens with empty planned date
            page.click('[data-nav="tasks"]')
            page.locator('#sideNav [data-action="new-task"]').first.click()
            page.wait_for_selector('#tf-title')
            assert page.input_value('#tf-p-planned') == ''
            page.keyboard.press('Escape')
            page.locator('#dialogWrap').wait_for(state="hidden")
            print("PASS desktop Today two-column layout & scoped Today-default rule")

            page.click('[data-nav="calendar"]')
            page.click('[data-action="cal-tab"][data-tab="month"]')
            page.click('[data-action="cal-gantt-toggle"]')
            deadline = page.locator('.gantt-row', has_text='کار سررسید مستقل')
            assert deadline.locator('.gantt-due').count() == 1
            assert deadline.locator('.gantt-bar').count() == 0
            page.click('[data-nav="review"]')
            page.wait_for_selector('.review-snapshot')
            due_group = page.locator('.review-snapshot details', has_text='سررسید هفت روز پیش رو')
            due_group.locator('summary').click()
            assert due_group.locator('[data-action="open-task"]', has_text='کار سررسید مستقل').is_visible()
            assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
            print("PASS independent deadline marker and weekly review summary")

            # 6. Shared workspace scheduled tasks section renders canonical Tasks without legacy block strings
            page.click('[data-nav="workspaces"]')
            page.wait_for_selector('[data-action="new-workspace"]')
            page.click('[data-action="new-workspace"]')
            page.fill('#ws-name', 'فضای مشترک آزمایشی')
            page.click('#wsForm button[type=submit]')
            page.locator('#dialogWrap').wait_for(state="hidden")
            page.wait_for_selector('[data-action="new-task-room"]')
            page.click('[data-action="new-task-room"]')
            page.fill('#tf-title', 'کار زمان‌دار فضای مشترک')
            page.locator('[data-action="tf-sc"][data-sc="planned"]').click()
            page.click('#tf-p-planned-day')
            page.click(f'#karnama-picker [data-kp-date="{today_iso}"]')
            page.click('#karnama-picker [data-kp-confirm]')
            page.locator('[data-action="tf-sc"][data-sc="time"]').click()
            page.fill('#tf-p-start-hour', '16')
            page.fill('#tf-p-start-minute', '00')
            page.fill('#tf-p-end-hour', '17')
            page.fill('#tf-p-end-minute', '00')
            page.click('#taskForm button[type=submit]')
            page.locator('#dialogWrap').wait_for(state="hidden")
            page.wait_for_timeout(200)
            ws_txt = page.inner_text('#main')
            assert 'کار زمان‌دار فضای مشترک' in ws_txt
            assert 'بلوک مشترکی ثبت نشده' not in ws_txt
            assert page.locator('[data-action="edit-block"]').count() == 0
            print("PASS shared workspace upcoming schedule powered by canonical Tasks")

            # 7. Clean state & zero .cal-block elements
            conv_removed = page.evaluate("""async () => {
                const st = await fetch('/api/v5/state').then(r => r.json());
                return { hasState: !!(st && st.state), blocksRemovedFromUI: document.querySelectorAll('.cal-block').length === 0 };
            }""")
            assert conv_removed["hasState"] and conv_removed["blocksRemovedFromUI"]
            print("PASS clean state & zero .cal-block elements")

            errs["rej"] = page.evaluate("window.__rej")
            assert not any(errs.values()), f"unexpected browser errors: {errs}"
            print("PASS zero browser errors:", errs)
            b.close()
    finally:
        httpd.shutdown()
        backend.terminate()
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    main()
