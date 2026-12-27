"""Isolated MCP to browser E2E: real OAuth consent, entity writes and SSE."""
import os, socket, subprocess, tempfile, threading, time, urllib.request, urllib.error, json, base64, hashlib, secrets, http.client, sqlite3
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from functools import partial
from pathlib import Path
from urllib.parse import urlencode, urlsplit, parse_qs
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parent
class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*a,**kw): return None
opener=urllib.request.build_opener(NoRedirect)
def free_port():
    with socket.socket() as s:
        s.bind(('127.0.0.1',0)); return s.getsockname()[1]
class Callback(SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
    def do_GET(self):
        self.send_response(200); self.end_headers(); self.wfile.write(b'OK')
def main():
    api=free_port(); web=free_port(); base=f'http://127.0.0.1:{web}'; secret=secrets.token_urlsafe(32)
    with tempfile.TemporaryDirectory(prefix='karnama-mcp-sync-') as tmp:
        env={**os.environ,'PORT':str(api),'BIND':'127.0.0.1','APP_ORIGIN':base,'DB_PATH':str(Path(tmp)/'db.sqlite'),'WORKSPACE_BOOTSTRAP_SECRET':secret,'KARNAMA_MCP_ENABLED':'true','VAPID_PUBLIC_KEY':'','VAPID_PRIVATE_KEY':'','VAPID_SUBJECT':'','GOOGLE_CLIENT_ID':'','GOOGLE_CLIENT_SECRET':''}
        backend=subprocess.Popen(['node','reminder-server/server.js'],cwd=ROOT,env=env,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
        class Proxy(SimpleHTTPRequestHandler):
            def log_message(self,*a): pass
            def proxy(self):
                body=self.rfile.read(int(self.headers.get('Content-Length','0'))) if self.headers.get('Content-Length') else None
                req=urllib.request.Request(f'http://127.0.0.1:{api}'+self.path,data=body,method=self.command,headers={k:v for k,v in self.headers.items() if k.lower() not in ('host','connection','content-length')})
                try: r=opener.open(req,timeout=40)
                except urllib.error.HTTPError as e: r=e
                try:
                    self.send_response(r.status)
                    for k,v in r.headers.items():
                        if k.lower() not in ('connection','transfer-encoding','content-length'): self.send_header(k,v)
                    if r.headers.get_content_type()=='text/event-stream':
                        self.end_headers()
                        while chunk:=r.read1(4096):
                            self.wfile.write(chunk);self.wfile.flush()
                    else:
                        b=r.read();self.send_header('Content-Length',str(len(b)));self.end_headers();self.wfile.write(b)
                except (BrokenPipeError,ConnectionResetError,http.client.IncompleteRead): pass
                finally:r.close()
            def do_GET(self):
                if self.path.startswith(('/api/','/workspace/','/health','/ready','/site/','/auth/','/calendar/','/push/','/authorize','/mcp','/.well-known/')):return self.proxy()
                if urlsplit(self.path).path=='/':self.path='/v5.html'
                return super().do_GET()
            do_POST=proxy;do_PATCH=proxy;do_DELETE=proxy
        httpd=ThreadingHTTPServer(('127.0.0.1',web),partial(Proxy,directory=str(ROOT)));threading.Thread(target=httpd.serve_forever,daemon=True).start()
        cb=ThreadingHTTPServer(('127.0.0.1',0),Callback);threading.Thread(target=cb.serve_forever,daemon=True).start()
        try:
            for _ in range(100):
                try:
                    urllib.request.urlopen(f'http://127.0.0.1:{api}/ready',timeout=1).close();break
                except Exception:time.sleep(.1)
            else:raise AssertionError('backend not ready')
            with sync_playwright() as pw:
                browser=pw.chromium.launch(executable_path=os.getenv('KARNAMA_CHROMIUM') or os.getenv('CHROMIUM_PATH'),args=['--no-sandbox'])
                ctx=browser.new_context(viewport={'width':1440,'height':900},locale='fa-IR')
                page=ctx.new_page();p2=ctx.new_page(); errors=[];expected=[];offline={'active':False}
                for p in [page,p2]:
                    p.on('pageerror',lambda e:errors.append(('page',str(e))))
                    p.on('console',lambda m:(expected.append(('offline console',m.text)) if offline['active'] and m.text in ('Failed to load resource: net::ERR_INTERNET_DISCONNECTED','Failed to load resource: net::ERR_FAILED') else errors.append(('console',m.text))) if m.type=='error' else None)
                    p.on('response',lambda r:errors.append(('http',r.status,urlsplit(r.url).path)) if r.status>=400 else None)
                    p.on('requestfailed',lambda r:expected.append('SSE abort') if urlsplit(r.url).path=='/api/v5/events' and r.failure=='net::ERR_ABORTED' else (expected.append(('offline request',r.failure,urlsplit(r.url).path)) if offline['active'] and r.failure in ('net::ERR_INTERNET_DISCONNECTED','net::ERR_FAILED') and urlsplit(r.url).path in ('/api/v5/state','/api/v5/sync','/api/v5/events','/workspace/status') else errors.append(('request',r.failure,urlsplit(r.url).path))))
                    p.on('dialog',lambda d:(errors.append(('dialog',d.type)),d.dismiss()))
                    p.add_init_script("window.__rej=[];window.addEventListener('unhandledrejection',e=>window.__rej.push(String(e.reason)));window.__qaSseOpen=false;const NativeES=window.EventSource;window.EventSource=class extends NativeES{constructor(...args){super(...args);this.addEventListener('open',()=>window.__qaSseOpen=true);}};")
                r=ctx.request.post(base+'/workspace/bootstrap',data={'displayName':'QA MCP Owner','bootstrapSecret':secret,'deviceName':'QA'},headers={'Origin':base});assert r.status==201
                csrf=r.json()['csrfToken']
                redirect=f'http://127.0.0.1:{cb.server_port}/callback'
                reg=ctx.request.post(base+'/register',data={'client_name':'QA MCP Sync','redirect_uris':[redirect],'token_endpoint_auth_method':'none','grant_types':['authorization_code','refresh_token'],'response_types':['code']});assert reg.status==201
                cid=reg.json()['client_id'];verifier=secrets.token_urlsafe(32);challenge=base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).rstrip(b'=').decode()
                auth=ctx.new_page()
                scope='karnama:read karnama:write habits:write projects:write workspaces:write'
                auth.goto(base+'/authorize?'+urlencode({'client_id':cid,'response_type':'code','redirect_uri':redirect,'code_challenge':challenge,'code_challenge_method':'S256','resource':base+'/mcp','scope':scope,'state':'qa'}))
                auth.get_by_role('button',name='اجازه می‌دهم').click();auth.wait_for_url(redirect+'**')
                code=parse_qs(urlsplit(auth.url).query)['code'][0]
                tok=ctx.request.post(base+'/token',form={'grant_type':'authorization_code','client_id':cid,'redirect_uri':redirect,'code':code,'code_verifier':verifier,'resource':base+'/mcp'});assert tok.status==200
                token=tok.json()['access_token'];auth.close()
                seq=0
                def call(name,args):
                    nonlocal seq
                    seq+=1
                    r=ctx.request.post(base+'/mcp',headers={'Authorization':'Bearer '+token,'Accept':'application/json, text/event-stream'},data={'jsonrpc':'2.0','id':seq,'method':'tools/call','params':{'name':name,'arguments':args}})
                    assert r.status==200, (name,r.status)
                    p=r.json()['result'];assert not p.get('isError'),name
                    return p.get('structuredContent') or json.loads(p['content'][0]['text'])
                for p in [page,p2]:
                    p.goto(base+'/');p.locator('[data-nav=habits]:visible').first.wait_for(timeout=10000);p.locator('[data-nav=habits]:visible').first.click();p.wait_for_function('window.__qaSseOpen === true',timeout=10000);print('READY',p.url,p.locator('body').inner_text()[:200],flush=True)
                h=call('create_habit',{'name':'QA habit first','type':'duration','target':120,'unit':'minutes','weeklyTarget':7,'idempotencyKey':'qa-sync-habit'})['habit']
                for p in [page,p2]:
                    try:p.get_by_text('QA habit first',exact=True).first.wait_for(timeout=12000)
                    except Exception:
                        print('HABIT_DEBUG',p.url,p.locator('body').inner_text()[:1500],errors,p.evaluate('window.__qaSseOpen'),flush=True);raise
                call('update_habit',{'habitId':h['id'],'name':'QA habit revised','target':60})
                for p in [page,p2]:p.get_by_text('QA habit revised',exact=True).first.wait_for(timeout=12000)
                print('PASS habit create/update across two open tabs',flush=True)
                for p in [page,p2]:p.locator('[data-nav=workspaces]:visible').first.click()
                w=call('create_workspace',{'name':'QA workspace first','color':'#7CC7F2','idempotencyKey':'qa-sync-workspace'})['workspace']
                for p in [page,p2]:p.get_by_text('QA workspace first',exact=True).first.wait_for(timeout=12000)
                call('update_workspace',{'workspaceId':w['id'],'name':'QA workspace revised'})
                for p in [page,p2]:p.get_by_text('QA workspace revised',exact=True).first.wait_for(timeout=12000)
                print('PASS workspace create/update across two open tabs',flush=True)
                for p in [page,p2]:p.locator('[data-nav=projects]:visible').first.click()
                pr=call('create_project',{'workspaceId':w['id'],'name':'QA project first','idempotencyKey':'qa-sync-project'})['project']
                for p in [page,p2]:p.get_by_text('QA project first',exact=True).first.wait_for(timeout=12000)
                call('update_project',{'projectId':pr['id'],'name':'QA project revised'})
                for p in [page,p2]:p.get_by_text('QA project revised',exact=True).first.wait_for(timeout=12000)
                print('PASS project create/update across two open tabs',flush=True)
                # An agent can still write while both browser tabs are offline.
                page.locator('[data-nav=tasks]:visible').first.click()
                old=ctx.request.get(base+'/api/v5/state').json()
                offline['active']=True;ctx.set_offline(True)
                page.locator('[data-action=new-task]:visible').first.click()
                page.locator('#tf-title').fill('QA offline browser task')
                page.locator('#taskForm [type=submit]').click()
                page.get_by_text('QA offline browser task',exact=True).first.wait_for(timeout=10000)
                call('update_habit',{'habitId':h['id'],'name':'QA agent during offline','target':90})
                legacy=ctx.request.post(base+'/api/v5/sync',headers={'Origin':base,'X-CSRF-Token':csrf},data={'baseVersion':old['version'],'state':old['state']})
                assert legacy.status==409 and legacy.json()['error']=='sync_base_conflict',legacy.status
                legacy_no_version=ctx.request.post(base+'/api/v5/sync',headers={'Origin':base,'X-CSRF-Token':csrf},data={'state':old['state']})
                assert legacy_no_version.status==409,legacy_no_version.status
                print('PASS stale legacy client and missing base cannot overwrite MCP mutation',flush=True)
                ctx.set_offline(False);offline['active']=False
                deadline=time.monotonic()+15
                while time.monotonic()<deadline:
                    with sqlite3.connect(Path(tmp)/'db.sqlite') as db:
                        n=db.execute("SELECT count(*) FROM tasks WHERE title=? AND deleted_at IS NULL",('QA offline browser task',)).fetchone()[0]
                        habit=db.execute("SELECT name,target FROM habits WHERE id=?",(h['id'],)).fetchone()
                    if n==1 and habit==('QA agent during offline',90):break
                    page.wait_for_timeout(200)
                assert n==1 and habit==('QA agent during offline',90),(n,habit)
                for p in [page,p2]:
                    p.locator('[data-nav=habits]:visible').first.click()
                    p.get_by_text('QA agent during offline',exact=True).first.wait_for(timeout=12000)
                print('PASS offline task and agent habit update both persist and visible across two tabs',flush=True)
                for p in [page,p2]:errors.extend(p.evaluate('window.__rej || []'))
                assert not errors,errors
                print('MCP_BROWSER_SYNC_PASS errors=0 expected_network_events='+str(len(expected)),flush=True);browser.close()
        finally:
            backend.terminate()
            try:backend.wait(timeout=3)
            except subprocess.TimeoutExpired:backend.kill();backend.wait()
            httpd.shutdown();cb.shutdown()
if __name__=='__main__':main()
