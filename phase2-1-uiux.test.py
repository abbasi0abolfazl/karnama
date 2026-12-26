"""Phase 2.1 UI/UX audit remediation behavioral regression tests."""
import json
import os
import shutil
import socket
import subprocess
import sys
import tempfile
import threading
import time
import urllib.request
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent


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
        "DB_PATH": str(tmp / "test.sqlite"),
        "APP_ORIGIN": f"http://127.0.0.1:{web_port}",
        "WORKSPACE_BOOTSTRAP_SECRET": "phase2-1-uiux-test-secret-0123456789ab",
        "VAPID_PUBLIC_KEY": "",
        "VAPID_PRIVATE_KEY": "",
        "VAPID_SUBJECT": "",
        "NODE_ENV": "test",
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
            if self.path.startswith(("/api/", "/workspace/", "/calendar/", "/health", "/ready", "/push/", "/site/", "/auth/")):
                return self._proxy()
            if self.path == "/" or self.path.startswith(("/today", "/tasks", "/calendar", "/habits", "/projects", "/spaces", "/review", "/settings")):
                self.path = "/v5.html"
            return super().do_GET()

        def do_POST(self):
            return self._proxy()

        def do_PATCH(self):
            return self._proxy()

        def do_DELETE(self):
            return self._proxy()

    handler = partial(ProxyHandler, directory=str(ROOT))
    httpd = ThreadingHTTPServer(("127.0.0.1", web_port), handler)
    thread = threading.Thread(target=httpd.serve_forever, daemon=True)
    thread.start()
    return backend, httpd, f"http://127.0.0.1:{web_port}"


def main():
    tmp = Path(tempfile.mkdtemp(prefix="karnama-p21-"))
    backend, httpd, base = start_stack(tmp)
    try:
        # Static manifest & legacy checks (U17, U18)
        manifest = json.loads((ROOT / "manifest.json").read_text(encoding="utf-8"))
        assert "orientation" not in manifest, "U17: portrait lock should be removed"
        legacy_html = (ROOT / "index.html").read_text(encoding="utf-8")
        assert "maximum-scale=1" not in legacy_html and "user-scalable=no" not in legacy_html, "U18: legacy zoom must be allowed"
        print("PASS U17 manifest orientation unlocked & U18 legacy zoom allowed")

        exe = os.getenv("KARNAMA_CHROMIUM") or os.getenv("CHROMIUM_PATH")
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=exe, args=["--no-sandbox"])
            ctx = browser.new_context(viewport={"width": 1440, "height": 900}, locale="fa-IR")
            page = ctx.new_page()
            errors = {"page": [], "console": [], "rej": [], "http": [], "req": [], "dialog": [], "sse_abort": 0}
            page.add_init_script("window.__rej=[];window.addEventListener('unhandledrejection',e=>window.__rej.push(String(e.reason)))")
            page.on("pageerror", lambda e: errors["page"].append(str(e)))
            page.on("console", lambda m: errors["console"].append(m.text) if m.type == "error" else None)
            page.on("dialog", lambda d: (errors["dialog"].append(d.message), d.dismiss()))
            page.on("response", lambda r: errors["http"].append((r.status, r.url)) if r.status >= 400 and "/api/v5/events" not in r.url else None)
            page.on("requestfailed", lambda req: (
                errors.__setitem__("sse_abort", errors["sse_abort"] + 1)
                if "/api/v5/events" in req.url and "ABORTED" in str(req.failure)
                else errors["req"].append((req.failure, req.url))
            ))

            page.goto(base + "/", wait_until="networkidle")
            # Bootstrap synthetic owner account
            page.fill('#authForm [name=displayName]', "مالک آزمون")
            page.fill('#authForm [name=bootstrapSecret]', "phase2-1-uiux-test-secret-0123456789ab")
            page.click("#authForm button[type=submit]")
            try:
                page.locator("#authForm").wait_for(state="hidden", timeout=8000)
            except Exception:
                print("AUTH_DEBUG:", page.inner_text("#authWrap"), "ERRORS:", errors)
                raise

            # Create a task with Persian Yeh, Kaf, Persian digits, and ZWNJ
            page.click('[data-action="new-task"]')
            page.wait_for_selector("#tf-title")
            page.fill("#tf-title", "بررسی مستندات نیم‌فاصله ۱۲۳")
            page.click('#taskForm button[type=submit]')
            page.locator('#dialogWrap').wait_for(state="hidden")

            # U03: Hash URL routing & browser history
            page.click('[data-nav="tasks"]')
            page.wait_for_selector("#taskSearch")
            assert page.url.endswith("#/tasks"), f"U03: expected #/tasks, got {page.url}"
            page.click('[data-nav="habits"]')
            assert page.url.endswith("#/habits"), f"U03: expected #/habits, got {page.url}"
            page.go_back()
            page.wait_for_selector("#taskSearch")
            assert page.url.endswith("#/tasks"), f"U03: Back should return to #/tasks, got {page.url}"
            print("PASS U03 URL routing and browser Back")

            # U09: Persian search normalization (Arabic Yeh + Latin digits + space instead of ZWNJ)
            page.fill("#taskSearch", "بررسي مستندات نيم فاصله 123")
            page.wait_for_timeout(150)
            body = page.inner_text("#main")
            assert "بررسی مستندات نیم‌فاصله ۱۲۳" in body, "U09: normalized Persian search failed"
            assert "۱ نتیجه" in page.inner_text("#task-result-count"), "U22: live result count missing"
            print("PASS U09 Persian search normalization & U22 live result count")

            # U10: Filtered empty state with clear CTA
            page.fill("#taskSearch", "عبارت-ناموجود-xyz")
            page.wait_for_timeout(150)
            assert "نتیجه‌ای مطابق فیلتر یا جست‌وجو نیست" in page.inner_text("#main"), "U10: filtered empty state missing"
            page.click('[data-action="clear-filters"]')
            page.wait_for_timeout(150)
            assert "بررسی مستندات نیم‌فاصله ۱۲۳" in page.inner_text("#main"), "U10: clear filters should restore task"
            print("PASS U10 empty vs filtered state & clear CTA")

            # U12: aria-describedby on task row
            task_btn = page.locator('[data-action="open-task"]').first
            assert task_btn.get_attribute("aria-label"), "U12: aria-label required"
            print("PASS U12 accessible task row labeling")

            # U08: Roving tabindex & ArrowLeft keyboard navigation on tabs
            active_tab = page.locator('[role="tablist"] [role="tab"][aria-selected="true"]').first
            assert active_tab.get_attribute("tabindex") == "0", "U08: active tab must have tabindex=0"
            inactive_tab = page.locator('[role="tablist"] [role="tab"][aria-selected="false"]').first
            assert inactive_tab.get_attribute("tabindex") == "-1", "U08: inactive tab must have tabindex=-1"
            active_tab.focus()
            page.keyboard.press("ArrowLeft")
            page.wait_for_timeout(100)
            focused_sel = page.evaluate("document.activeElement?.getAttribute('aria-selected')")
            if focused_sel != "true":
                print("ACTIVE_DBG:", page.evaluate("({tag:document.activeElement?.tagName, id:document.activeElement?.id, tabs:[...document.querySelectorAll('[role=tablist] [role=tab]')].map(t=>({a:t.dataset.action,v:t.dataset.tab||t.dataset.filter,sel:t.getAttribute('aria-selected'),ti:t.tabIndex}))})"))
            assert focused_sel == "true", "U08: ArrowLeft should move & select next tab"
            print("PASS U08 roving tabindex & ArrowLeft keyboard tabs")

            # U14: Mobile "بیشتر" nav ARIA (zero visual change)
            page.set_viewport_size({"width": 390, "height": 844})
            page.wait_for_timeout(150)
            ov = page.evaluate("document.documentElement.scrollWidth - window.innerWidth")
            assert ov == 0, f"mobile 390 overflow={ov}"
            more_btn = page.locator('#bottomNav [data-action="more"]')
            assert more_btn.get_attribute("aria-haspopup") == "dialog", "U14: aria-haspopup missing"
            assert more_btn.get_attribute("aria-expanded") in ("true", "false"), "U14: aria-expanded missing"
            for width in [320,390,700,767]:
                page.set_viewport_size({"width":width,"height":844})
                assert page.locator('#bottomNav').is_visible()
                assert not page.locator('.sidebar').is_visible()
                buttons=page.locator('#bottomNav > button')
                assert [b.locator('span:not(.badge):not(.quick-add-icon)').last.inner_text() for b in buttons.all()]==['امروز','کارها','افزودن','تقویم','بیشتر']
                assert all(b.bounding_box()['width']>=44 and b.bounding_box()['height']>=44 for b in buttons.all())
                assert page.locator('#bottomNav .quick-add-icon').is_visible()
                assert page.locator('#fabPair').count()==0
                assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
            page.set_viewport_size({"width":390,"height":844})
            for dest in ['habits','workspaces','projects','review','settings']:
                more_btn.click()
                assert more_btn.get_attribute('aria-expanded')=='true'
                assert page.locator('#dialogBox [data-action=voice-new]').is_visible()
                page.locator('#dialogBox [data-action=go][data-view='+dest+']').click()
                page.locator('#dialogWrap').wait_for(state='hidden')
                assert more_btn.get_attribute('aria-current')=='page'
                assert more_btn.get_attribute('aria-expanded')=='false'
            more_btn.click()
            page.keyboard.press('Escape')
            page.locator('#dialogWrap').wait_for(state='hidden')
            assert more_btn.get_attribute('aria-expanded')=='false'
            page.locator('#bottomNav [data-action=new-task]').click()
            page.locator('#taskForm').wait_for(state='visible')
            page.keyboard.press('Escape')
            page.locator('#dialogWrap').wait_for(state='hidden')
            page.set_viewport_size({"width":768,"height":844})
            assert not page.locator('#bottomNav').is_visible()
            assert page.locator('#sideNav').is_visible()
            print("PASS Mobile V2 navigation order, touch targets, More destinations, add composer, desktop boundary, ARIA and overflow")

            # Check strict error counters
            errors["rej"] = page.evaluate("window.__rej")
            assert not errors["page"], f"pageerror: {errors['page']}"
            assert not errors["console"], f"console.error: {errors['console']}; HTTP: {errors['http']}"
            assert not errors["rej"], f"unhandledrejection: {errors['rej']}"
            assert not errors["http"], f"http>=400: {errors['http']}"
            assert not errors["req"], f"requestfailed: {errors['req']}"
            assert not errors["dialog"], f"native dialogs: {errors['dialog']}"
            print("PASS error counters all zero:", errors)
            browser.close()
    finally:
        httpd.shutdown()
        backend.terminate()
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    main()
