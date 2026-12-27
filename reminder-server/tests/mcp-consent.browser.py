"""Isolated real OAuth consent/revocation browser test; no production account."""
import base64,hashlib,os,re,secrets,socket,subprocess,tempfile,time,urllib.request
from pathlib import Path
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from urllib.parse import urlencode
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[2]
class Callback(BaseHTTPRequestHandler):
    def log_message(self,*args): pass
    def do_GET(self):
        body=b'<!doctype html><title>OAuth callback received</title><p>OAuth callback received</p>'
        self.send_response(200)
        self.send_header('Content-Type','text/html')
        self.send_header('Content-Length',str(len(body)))
        self.end_headers();self.wfile.write(body)
callback_server=ThreadingHTTPServer(('127.0.0.1',0),Callback)
Thread(target=callback_server.serve_forever,daemon=True).start()
with tempfile.TemporaryDirectory(prefix="karnama-mcp-browser-") as tmp:
    with socket.socket() as s:
        s.bind(("127.0.0.1",0))
        port = s.getsockname()[1]
    base = f"http://127.0.0.1:{port}"
    secret = secrets.token_urlsafe(32)
    env = {**os.environ,"PORT":str(port),"BIND":"127.0.0.1","APP_ORIGIN":base,"DB_PATH":str(Path(tmp)/"test.sqlite"),"KARNAMA_MCP_ENABLED":"true","WORKSPACE_BOOTSTRAP_SECRET":secret,"VAPID_PUBLIC_KEY":"","VAPID_PRIVATE_KEY":"","VAPID_SUBJECT":"","GOOGLE_CLIENT_ID":"","GOOGLE_CLIENT_SECRET":""}
    backend = subprocess.Popen(["node","reminder-server/server.js"],cwd=root,env=env,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    try:
        for _ in range(100):
            try:
                urllib.request.urlopen(base+"/health",timeout=1).close()
                break
            except Exception:
                time.sleep(.1)
        else:
            raise RuntimeError("backend failed")
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=os.getenv("KARNAMA_CHROMIUM") or os.getenv("CHROMIUM_PATH"),args=["--no-sandbox"])
            ctx=browser.new_context(locale="fa-IR")
            r=ctx.request.post(base+"/workspace/bootstrap",data={"displayName":"مالک آزمایش MCP","bootstrapSecret":secret,"deviceName":"browser-test"},headers={"Origin":base})
            assert r.status==201
            callback=f"http://127.0.0.1:{callback_server.server_port}/callback"
            reg=ctx.request.post(base+"/register",data={"client_name":"Example Agent","redirect_uris":[callback],"token_endpoint_auth_method":"none","grant_types":["authorization_code","refresh_token"],"response_types":["code"]})
            assert reg.status==201
            client_id=reg.json()["client_id"]
            page=ctx.new_page()
            errs={"page":[],"console":[],"http":[],"request":[],"dialog":[],"rejection":[]}
            page.add_init_script("window.__rejections=[];window.addEventListener('unhandledrejection',e=>window.__rejections.push(String(e.reason)))")
            page.on("pageerror",lambda e:errs["page"].append(str(e)))
            page.on("console",lambda m:errs["console"].append(m.text) if m.type=="error" else None)
            page.on("response",lambda r:errs["http"].append((r.status,r.url.split("?")[0])) if r.status>=400 else None)
            page.on("requestfailed",lambda r:errs["request"].append((r.failure,r.url.split("?")[0])))
            page.on("dialog",lambda d:(errs["dialog"].append(d.type),d.dismiss()))
            for width in [320,390,1440]:
                page.set_viewport_size({"width":width,"height":844})
                verifier=secrets.token_urlsafe(32)
                challenge=base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).rstrip(b"=").decode()
                requested_scopes = "karnama:read karnama:write" + (" habits:write projects:write workspaces:write" if width==390 else "")
                query=urlencode({"client_id":client_id,"response_type":"code","redirect_uri":callback,"code_challenge":challenge,"code_challenge_method":"S256","resource":base+"/mcp","scope":requested_scopes,"state":"browser-state"})
                res=page.goto(base+"/authorize?"+query)
                assert res.status==200
                assert page.get_by_role("heading",name="اتصال ایجنت به کارنما").is_visible()
                for scope in ["habits:write","projects:write","workspaces:write"]:
                    assert page.get_by_text(scope,exact=True).is_visible() == (width==390)
                assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
                assert page.get_by_role("button",name="اجازه می‌دهم").bounding_box()["height"]>=44
                page.keyboard.press("Tab")
                assert page.evaluate("document.activeElement.tagName==='BUTTON'")
                out=os.environ.get("KARNAMA_MCP_SCREENSHOTS")
                if out: page.screenshot(path=str(Path(out)/f"consent-{width}.png"),full_page=True)
                page.get_by_role("button",name="اجازه می‌دهم" if width==390 else "رد درخواست").click()
                try:
                    page.wait_for_url(callback+"**",timeout=8000)
                except Exception:
                    print("CALLBACK_DEBUG",page.url.split("?")[0],page.locator("body").inner_text()[:400],errs)
                    raise
                assert ("code=" in page.url) if width==390 else ("error=access_denied" in page.url)
                errs["rejection"].extend(page.evaluate("window.__rejections"))
                if width==390:
                    from urllib.parse import parse_qs,urlsplit
                    code=parse_qs(urlsplit(page.url).query)["code"][0]
                    tok=ctx.request.post(base+"/token",form={"grant_type":"authorization_code","client_id":client_id,"redirect_uri":callback,"code":code,"code_verifier":verifier,"resource":base+"/mcp"})
                    assert tok.status==200
                    assert set(tok.json()["scope"].split()) == set(requested_scopes.split())
                    page.goto(base+"/mcp/manage")
                    assert page.get_by_text("Example Agent",exact=True).is_visible()
                    for scope in ["habits:write","projects:write","workspaces:write"]:
                        assert scope in page.locator("body").inner_text()
                    if out: page.screenshot(path=str(Path(out)/"manage-390.png"),full_page=True)
                    page.get_by_role("button",name="لغو دسترسی").click()
                    page.get_by_text("اتصال فعالی وجود ندارد.").wait_for()
            assert not any(errs.values()),errs
            print("MCP_CONSENT_BROWSER_PASS widths=320,390,1440 errors=",errs)
            browser.close()
    finally:
        backend.terminate()
        backend.wait(timeout=10)
        callback_server.shutdown()
        callback_server.server_close()
