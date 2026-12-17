import os
import subprocess
import tempfile
import time
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.abspath(__file__))
DB_FD, DB_PATH = tempfile.mkstemp(prefix="karnama-e2e-", suffix=".db")
os.close(DB_FD)
os.unlink(DB_PATH)

SERVER_JS = f"""
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {{ openDatabase }} from './reminder-server/src/db/database.js';
import {{ createApp }} from './reminder-server/src/app.js';

const db = openDatabase({DB_PATH!r});
const app = createApp({{ db, config: {{ appOrigin: 'http://127.0.0.1:18080', bootstrapSecret: 'e2e-secret-key-at-least-32-chars-long' }} }});
const MIME = {{ '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' }};
const server = http.createServer((req, res) => {{
  const u = new URL(req.url, 'http://127.0.0.1:18080');
  if (u.pathname === '/' || u.pathname === '/index.html' || /\\.(js|css|json|png)$/.test(u.pathname)) {{
    const fp = path.join({ROOT!r}, u.pathname === '/' ? 'index.html' : u.pathname.slice(1));
    if (fs.existsSync(fp) && fs.statSync(fp).isFile()) {{
      res.writeHead(200, {{ 'Content-Type': MIME[path.extname(fp)] || 'application/octet-stream' }});
      return fs.createReadStream(fp).pipe(res);
    }}
  }}
  return app(req, res);
}});
server.listen(18080, '127.0.0.1', () => console.log('E2E_READY'));
"""

proc = subprocess.Popen(["node", "--input-type=module", "-e", SERVER_JS], cwd=ROOT, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
try:
    for _ in range(30):
        line = proc.stdout.readline()
        if "E2E_READY" in line:
            break
        time.sleep(0.1)

    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
        ctx1 = browser.new_context()
        page1 = ctx1.new_page()
        page1.goto("http://127.0.0.1:18080/")
        page1.click("#menu-btn")
        page1.click("#menu-workspace")
        page1.fill("#ws-boot-owner", "مالک تست")
        page1.fill("#ws-boot-secret", "e2e-secret-key-at-least-32-chars-long")
        page1.click("text=ایجاد فضای کاری و ورود")
        page1.wait_for_selector("text=خروج از نشست")

        # Reload & verify session persistence
        page1.reload()
        page1.click("#menu-btn")
        page1.click("#menu-workspace")
        page1.wait_for_selector("text=خروج از نشست")

        # Verify Team tab works under Workspace session & create a team
        page1.click("#menu-btn")
        page1.click("#menu-teams")
        page1.wait_for_selector("#team-create-name")
        page1.wait_for_load_state("networkidle")
        page1.wait_for_timeout(300)
        page1.fill("#team-create-name", "تیم فنی")
        page1.click("#team-create-btn")
        page1.wait_for_selector("text=تیم فنی")

        # Return to Management tab & create invitation
        page1.click("#menu-btn")
        page1.click("#menu-workspace")
        page1.wait_for_selector("text=ساخت لینک دعوت تک‌مصرفی")

        # Create invitation
        page1.click("text=ساخت لینک دعوت تک‌مصرفی")
        page1.wait_for_selector("code")
        invite_url = page1.inner_text("code")
        assert "workspace_invite=" in invite_url

        # Separate browser context redeems invitation
        ctx2 = browser.new_context()
        page2 = ctx2.new_page()
        page2.goto(invite_url)
        page2.click("#menu-btn")
        page2.click("#menu-workspace")
        page2.fill("#ws-inv-name", "عضو تست")
        page2.click("text=پذیرش دعوت و ورود")
        page2.wait_for_selector("text=خروج از نشست")

        # Logout
        page2.click("text=خروج از نشست")
        page2.wait_for_selector("text=ورود با دعوت‌نامه")
        browser.close()
    print("workspace-e2e.test.py: ALL SCENARIOS PASSED")
finally:
    proc.terminate()
    proc.wait(timeout=5)
    for ext in ("", "-wal", "-shm"):
        if os.path.exists(DB_PATH + ext):
            os.unlink(DB_PATH + ext)
