"""Loopback-only MCP preview, with a new synthetic SQLite database on every launch."""
import http.client,os,secrets,subprocess,tempfile,time,urllib.request
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
ROOT=Path(__file__).resolve().parents[1]
WEB,API=38420,38421
BASE=f"http://127.0.0.1:{WEB}"
tmp=Path(tempfile.mkdtemp(prefix="karnama-mcp-preview-"))
secret=secrets.token_urlsafe(32)
secret_path=tmp/"bootstrap-secret"
secret_path.write_text(secret)
secret_path.chmod(0o600)
env={**os.environ,"PORT":str(API),"BIND":"127.0.0.1","DB_PATH":str(tmp/"demo.sqlite"),"APP_ORIGIN":BASE,"KARNAMA_MCP_ENABLED":"true","WORKSPACE_BOOTSTRAP_SECRET":secret,"VAPID_PUBLIC_KEY":"","VAPID_PRIVATE_KEY":"","VAPID_SUBJECT":"","GOOGLE_CLIENT_ID":"","GOOGLE_CLIENT_SECRET":"","GEMINI_API_KEY":"","LEGACY_TEAM_ENABLED":"false"}
backend=subprocess.Popen(["node","reminder-server/server.js"],cwd=ROOT,env=env)
assets=set("picker.js picker.css v5.html v5-app.js qr.js index.html privacy.html core.js memory.js behavior.js study.js graph.js decision.js clarify.js team.js views.js style.css manifest.json sw.js icon-192.png icon-512.png icon-maskable.png logo-karnama.png".split())
routes=("/api/","/workspace/","/calendar/","/site/","/auth/","/ai/","/team/","/mcp/","/.well-known/oauth-")
exact={"/mcp","/authorize","/token","/register","/revoke","/health","/ready","/key","/schedule"}
class Proxy(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
    def _proxy(self):
        length=int(self.headers.get("Content-Length","0"))
        if length>4*1024*1024:
            self.send_error(413);return
        data=self.rfile.read(length) if length else None
        headers={k:v for k,v in self.headers.items() if k.lower() not in ("host","connection","transfer-encoding")}
        conn=http.client.HTTPConnection("127.0.0.1",API,timeout=30)
        try:
            conn.request(self.command,self.path,body=data,headers=headers)
            r=conn.getresponse()
            self.send_response(r.status)
            for k,v in r.getheaders():
                if k.lower() not in ("connection","transfer-encoding","server","date"):
                    self.send_header(k,v)
            self.end_headers()
            while True:
                chunk=r.read1(16384)
                if not chunk:break
                self.wfile.write(chunk);self.wfile.flush()
        except (BrokenPipeError,ConnectionResetError,TimeoutError):
            pass
        finally:conn.close()
    def do_GET(self):
        path=urlsplit(self.path).path
        if path in exact or path.startswith(routes): return self._proxy()
        if path in ("/","/v5"):self.path="/v5.html"
        elif path=="/legacy":self.path="/index.html"
        elif path.lstrip("/") not in assets:return self.send_error(404)
        return super().do_GET()
    def do_POST(self): return self._proxy() if urlsplit(self.path).path in exact or urlsplit(self.path).path.startswith(routes) else self.send_error(404)
    do_PATCH=do_POST
    do_DELETE=do_POST
    do_OPTIONS=do_POST
try:
    for _ in range(100):
        try:
            urllib.request.urlopen(f"http://127.0.0.1:{API}/health",timeout=1).close();break
        except Exception: time.sleep(.1)
    else:raise RuntimeError("Isolated backend failed")
    httpd=ThreadingHTTPServer(("127.0.0.1",WEB),partial(Proxy,directory=str(ROOT)))
    print("MCP preview:",BASE,flush=True)
    print("MCP URL:",BASE+"/mcp",flush=True)
    print("Management:",BASE+"/mcp/manage",flush=True)
    print("Synthetic DB:",tmp/"demo.sqlite",flush=True)
    print("Demo setup secret file:",secret_path,flush=True)
    httpd.serve_forever()
finally:
    backend.terminate();backend.wait(timeout=10)
