import express from 'express';
import {createHash,randomBytes,randomUUID} from 'node:crypto';
import {mcpAuthRouter,createOAuthMetadata,getOAuthProtectedResourceMetadataUrl} from '@modelcontextprotocol/sdk/server/auth/router.js';
import {InvalidGrantError,InvalidRequestError,InvalidScopeError,InvalidClientMetadataError} from '@modelcontextprotocol/sdk/server/auth/errors.js';
import {StreamableHTTPServerTransport} from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import {authenticateSession,verifyCsrf,sessionCookieHeader} from './auth.js';
import {createKarnamaMcpServer,READ,WRITE,HABITS_WRITE,PROJECTS_WRITE,WORKSPACES_WRITE,ALL_SCOPES} from './mcp-tools.js';

const hash=s=>createHash('sha256').update(s).digest('hex');
const opaque=prefix=>prefix+randomBytes(32).toString('base64url');
const scopesOf=s=>s.split(' ').filter(Boolean);
const scopesStr=s=>[...new Set(s)].sort().join(' ');
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ACCESS_TTL=900_000, REFRESH_TTL=30*86400_000, CODE_TTL=300_000;
const paths=new Set(['/mcp','/authorize','/token','/register','/revoke','/mcp/consent','/mcp/manage','/mcp/manage/revoke','/.well-known/oauth-authorization-server','/.well-known/oauth-protected-resource/mcp','/.well-known/oauth-protected-resource']);
function page(res,status,title,body,callbackOrigin=null){
  res.status(status).set({'Cache-Control':'no-store','Referrer-Policy':'same-origin','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'"+(callbackOrigin?" "+callbackOrigin:"")+"; base-uri 'none'; frame-ancestors 'none'"}).type('html').send('<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+escape(title)+' | کارنما</title><style>body{margin:0;background:#0e1014;color:#e5e7eb;font:15px system-ui,sans-serif;line-height:1.9}main{max-width:520px;margin:8vh auto;padding:22px}section{background:#16181d;border:1px solid #30333a;padding:24px;border-radius:16px}h1{font-size:23px;margin:0}button,a{font:inherit}button{min-height:44px;padding:8px 16px;border:1px solid #46505b;border-radius:9px;background:#20242b;color:#eee;cursor:pointer}button.primary{background:#c6f16d;color:#111;border-color:#c6f16d}a{color:#c6f16d}button:focus-visible,a:focus-visible{outline:3px solid #a9d55e;outline-offset:3px}.muted{color:#a5aab4}.actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:18px}code{overflow-wrap:anywhere;direction:ltr;display:inline-block}li{margin:.3em 0}hr{border:0;border-top:1px solid #30333a}</style></head><body><main><section><h1>'+escape(title)+'</h1>'+body+'</section></main></body></html>');
}
const hidden=(k,v)=>'<input type="hidden" name="'+escape(k)+'" value="'+escape(v)+'">';
function permittedRedirect(uri){
  try{const u=new URL(uri);return uri.length<=2048&&!u.username&&!u.password&&!u.hash&&(u.protocol==='https:'||(u.protocol==='http:'&&['127.0.0.1','localhost','[::1]'].includes(u.hostname)));}
  catch{return false;}
}
function validSession(db,id,userId){
  return !!db.prepare('SELECT 1 FROM auth_sessions s JOIN devices d ON d.id=s.device_id JOIN users u ON u.id=s.user_id WHERE s.id=? AND s.user_id=? AND s.revoked_at IS NULL AND s.expires_at>? AND d.status=\'active\' AND u.disabled_at IS NULL').get(id,userId,Date.now());
}
export function createKarnamaMcp({db,config,domain,clientKey=req=>req.socket?.remoteAddress||"unknown"}){
  if(!config.mcpEnabled)return null;
  const origin=new URL(config.appOrigin).origin;
  if(!config.appOriginValid||(!origin.startsWith('https://')&&!['localhost','127.0.0.1'].includes(new URL(origin).hostname)))throw Error('MCP requires a valid HTTPS APP_ORIGIN');
  const resource=new URL('/mcp',origin),resourceId=resource.href;
  const meta=getOAuthProtectedResourceMetadataUrl(resource);
  const app=express();
  app.disable('x-powered-by');
  const now=()=>Date.now();
  // OAuth endpoints are public. Bound unauthenticated work before parsing
  // request bodies, with the same trusted-proxy IP policy as normal auth.
  const rateBuckets=new Map();
  const limits={'/register':[20,3600000],'/authorize':[100,900000],'/token':[100,900000],'/revoke':[60,900000],'/mcp/consent':[60,900000],'/mcp/manage/revoke':[60,900000],'/mcp':[240,60000]};
  app.use((req,res,next)=>{
    res.set({'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'});
    const limit=limits[req.path];
    if(!limit)return next();
    const t=now(),key=req.path+':'+clientKey(req);
    if(rateBuckets.size>=2000)for(const [k,v] of rateBuckets)if(t>=v.until)rateBuckets.delete(k);
    let entry=rateBuckets.get(key);
    if(!entry&&rateBuckets.size>=2000)return res.set('Retry-After','60').status(429).json({error:'rate_limited'});
    if(!entry||t>=entry.until){entry={count:0,until:t+limit[1]};rateBuckets.set(key,entry);}
    if(++entry.count>limit[0])return res.set('Retry-After',String(Math.ceil((entry.until-t)/1000))).status(429).json({error:'rate_limited'});
    next();
  });
  // Limit parsing independently of SDK defaults (which accept larger bodies).
  app.use(['/register','/token','/revoke','/authorize'],express.json({limit:'16kb'}),express.urlencoded({extended:false,limit:'16kb',parameterLimit:30}));
  const userById=id=>db.prepare("SELECT id,display_name FROM users u WHERE id=? AND disabled_at IS NULL AND EXISTS(SELECT 1 FROM workspace_memberships wm WHERE wm.user_id=u.id AND wm.status='active')").get(id);
  const tx=fn=>{
    db.exec('BEGIN IMMEDIATE');
    try{const v=fn();db.exec('COMMIT');return v;}catch(e){db.exec('ROLLBACK');throw e;}
  };
  const checkResource=r=>{if(!r||r.href!==resourceId)throw new InvalidRequestError('Invalid resource');};
  const allowedScopes=new Set(ALL_SCOPES);
  const checkScopes=s=>{
    const a=s?.length?s:[READ];
    if(a.some(x=>!allowedScopes.has(x))||!a.includes(READ))throw new InvalidScopeError('Unsupported scopes');
    return scopesStr(a);
  };
  const session=(req,res)=>{
    const s=authenticateSession(db,req);
    if(!s?.viaCookie)return null;
    if(s.sessionRenewed)res.setHeader('Set-Cookie',sessionCookieHeader(s.sessionToken,{secure:origin.startsWith('https:')}));
    return s;
  };
  const clientById=id=>{
    const row=db.prepare('SELECT info_json FROM mcp_clients WHERE id=?').get(id);
    return row?JSON.parse(row.info_json):undefined;
  };
  const grantTokens=(g,access,refresh)=>({access_token:access,token_type:'Bearer',expires_in:Math.floor(ACCESS_TTL/1000),refresh_token:refresh,scope:g.scopes});
  const codeRow=(client,code)=>{
    if(typeof code!=='string'||!code.startsWith('kmcp_code_'))throw new InvalidGrantError('Invalid authorization code');
    const row=db.prepare('SELECT * FROM mcp_authorizations WHERE code_hash=? AND client_id=? AND approved_at IS NOT NULL AND expires_at>?').get(hash(code),client.client_id,now());
    if(!row||!userById(row.user_id)||!validSession(db,row.session_id,row.user_id))throw new InvalidGrantError('Invalid authorization code');
    return row;
  };
  const provider={
    clientsStore:{
      getClient:clientById,
      registerClient(client){
        if(client.token_endpoint_auth_method!=='none'||!Array.isArray(client.redirect_uris)||client.redirect_uris.length<1||client.redirect_uris.length>5||!client.redirect_uris.every(permittedRedirect))throw new InvalidClientMetadataError('Public PKCE client with HTTPS or loopback callback required');
        // Abandoned registration cannot permanently exhaust the registry.
        db.prepare('DELETE FROM mcp_authorizations WHERE expires_at<=?').run(now());
        db.prepare('DELETE FROM mcp_clients WHERE created_at<? AND NOT EXISTS(SELECT 1 FROM mcp_grants g WHERE g.client_id=mcp_clients.id) AND NOT EXISTS(SELECT 1 FROM mcp_authorizations a WHERE a.client_id=mcp_clients.id)').run(now()-86400000);
        if(db.prepare('SELECT COUNT(*) n FROM mcp_clients').get().n>=1000)throw new InvalidClientMetadataError('Registration capacity reached');
        const safe={client_id:client.client_id,client_id_issued_at:client.client_id_issued_at,redirect_uris:client.redirect_uris,token_endpoint_auth_method:'none',grant_types:['authorization_code','refresh_token'],response_types:['code'],client_name:String(client.client_name||'MCP client').slice(0,100)};
        db.prepare('INSERT INTO mcp_clients(id,info_json,created_at) VALUES(?,?,?)').run(safe.client_id,JSON.stringify(safe),now());return safe;
      },
    },
    async authorize(client,params,res){
      checkResource(params.resource);
      const scopes=checkScopes(params.scopes);
      if(!/^[A-Za-z0-9_-]{43}$/.test(params.codeChallenge)||String(params.state??'').length>1024)throw new InvalidRequestError('Invalid authorization parameters');
      const s=session(res.req,res);
      if(!s||!userById(s.userId))return page(res,200,'ورود به کارنما','<p>برای ادامه با حساب کارنما وارد شوید، سپس همین صفحه را دوباره بارگذاری کنید.</p><a href="/" target="_blank" rel="noopener noreferrer">ورود به کارنما</a>');
      const nonce=opaque('kmcp_nonce_');
      db.prepare('DELETE FROM mcp_authorizations WHERE expires_at<=?').run(now());
      if(db.prepare('SELECT COUNT(*) n FROM mcp_authorizations WHERE user_id=?').get(s.userId).n>=50)throw new InvalidRequestError('Too many pending authorizations');
      db.prepare('INSERT INTO mcp_authorizations(nonce_hash,user_id,session_id,client_id,redirect_uri,state,challenge,scopes,resource,expires_at) VALUES(?,?,?,?,?,?,?,?,?,?)').run(hash(nonce),s.userId,s.sessionId,client.client_id,params.redirectUri,params.state??null,params.codeChallenge,scopes,resourceId,now()+CODE_TTL);
      const cb=new URL(params.redirectUri);
      const sList=scopesOf(scopes);
      const perms=['<li>خواندن کارها، تقویم، پروژه‌ها، عادت‌ها و همهٔ فضاهای مجاز حساب</li>'];
      if(sList.includes(WRITE))perms.push('<li>ایجاد، ویرایش و تکمیل کارها (<code>karnama:write</code>)</li>');
      if(sList.includes(HABITS_WRITE))perms.push('<li>ایجاد و ویرایش مشخصات عادت‌ها بدون تغییر تاریخچه (<code>habits:write</code>)</li>');
      if(sList.includes(PROJECTS_WRITE))perms.push('<li>ایجاد و ویرایش نام/رنگ پروژه‌های مجاز (<code>projects:write</code>)</li>');
      if(sList.includes(WORKSPACES_WRITE))perms.push('<li>ایجاد فضای کاری جدید و ویرایش نام/رنگ فضاهای تحت مالکیت (<code>workspaces:write</code>)</li>');
      perms.push('<li>بدون مجوز حذف، مدیریت اعضا/دسترسی، مدیریت حساب یا انتقال اطلاعات نشست</li>');
      page(res,200,'اتصال ایجنت به کارنما','<p class="muted">حساب: '+escape(s.displayName)+'</p><p><b>'+escape(client.client_name)+'</b> درخواست دسترسی دارد.</p><p class="muted">نشانی بازگشت: <code>'+escape(cb.origin)+'</code></p><ul>'+perms.join('')+'</ul><p class="muted">فقط در صورت اعتماد به این ایجنت تأیید کنید؛ دسترسی را هر زمان می‌توانید لغو کنید.</p><form method="post" action="/mcp/consent">'+hidden('nonce',nonce)+hidden('csrf',s.csrfToken)+'<div class="actions"><button class="primary" name="decision" value="approve">اجازه می‌دهم</button><button name="decision" value="deny">رد درخواست</button></div></form>',cb.origin);
    },
    async challengeForAuthorizationCode(client,code){return codeRow(client,code).challenge;},
    async exchangeAuthorizationCode(client,code,_verifier,redirectUri,r){
      checkResource(r);
      return tx(()=>{
        const row=codeRow(client,code);
        if(row.resource!==resourceId||redirectUri!==row.redirect_uri)throw new InvalidGrantError('Invalid redirect or resource');
        const access=opaque('kmcp_at_'), refresh=opaque('kmcp_rt_'),id=randomUUID(),t=now();
        db.prepare('DELETE FROM mcp_authorizations WHERE nonce_hash=?').run(row.nonce_hash);
        db.prepare('INSERT INTO mcp_grants(id,user_id,client_id,scopes,resource,access_hash,refresh_hash,access_expires_at,refresh_expires_at,created_at) VALUES(?,?,?,?,?,?,?,?,?,?)').run(id,row.user_id,client.client_id,row.scopes,resourceId,hash(access),hash(refresh),t+ACCESS_TTL,t+REFRESH_TTL,t);
        return grantTokens(row,access,refresh);
      });
    },
    async exchangeRefreshToken(client,refresh,scopes,r){
      checkResource(r);
      if(typeof refresh!=='string'||!refresh.startsWith('kmcp_rt_'))throw new InvalidGrantError('Invalid refresh token');
      const h=hash(refresh);
      // Detect reuse outside of a transaction that will be rolled back on error.
      const spent=db.prepare('SELECT g.id FROM mcp_spent_refresh s JOIN mcp_grants g ON g.id=s.grant_id WHERE s.token_hash=? AND g.client_id=?').get(h,client.client_id);
      if(spent){db.prepare('UPDATE mcp_grants SET revoked_at=? WHERE id=? AND revoked_at IS NULL').run(now(),spent.id);throw new InvalidGrantError('Reused refresh token');}
      return tx(()=>{
        const g=db.prepare('SELECT * FROM mcp_grants WHERE refresh_hash=? AND client_id=? AND resource=? AND revoked_at IS NULL AND refresh_expires_at>?').get(h,client.client_id,resourceId,now());
        if(!g||!userById(g.user_id))throw new InvalidGrantError('Invalid refresh token');
        const nextScopes=scopes?.length?checkScopes(scopes):g.scopes;
        if(scopesOf(nextScopes).some(s=>!scopesOf(g.scopes).includes(s)))throw new InvalidScopeError('Scope escalation denied');
        const access=opaque('kmcp_at_'),next=opaque('kmcp_rt_');
        db.prepare('INSERT INTO mcp_spent_refresh(token_hash,grant_id) VALUES(?,?)').run(h,g.id);
        db.prepare('UPDATE mcp_grants SET access_hash=?,refresh_hash=?,access_expires_at=?,scopes=? WHERE id=?').run(hash(access),hash(next),now()+ACCESS_TTL,nextScopes,g.id);
        return grantTokens({...g,scopes:nextScopes},access,next);
      });
    },
    async verifyAccessToken(token){
      if(typeof token!=='string'||!/^kmcp_at_[A-Za-z0-9_-]{43}$/.test(token))throw new InvalidGrantError('Invalid access token');
      const g=db.prepare('SELECT * FROM mcp_grants WHERE access_hash=? AND resource=? AND revoked_at IS NULL AND access_expires_at>?').get(hash(token),resourceId,now());
      const user=g&&userById(g.user_id);
      if(!user)throw new InvalidGrantError('Invalid access token');
      return {token,clientId:g.client_id,scopes:scopesOf(g.scopes),expiresAt:Math.floor(g.access_expires_at/1000),resource,extra:{user,grantId:g.id}};
    },
    async revokeToken(client,req){
      if(typeof req.token==='string')db.prepare('UPDATE mcp_grants SET revoked_at=? WHERE client_id=? AND revoked_at IS NULL AND (access_hash=? OR refresh_hash=?)').run(now(),client.client_id,hash(req.token),hash(req.token));
    },
  };
  app.post('/mcp/consent',express.urlencoded({extended:false,limit:'4kb'}),(req,res)=>{
    const s=session(req,res);
    if(!s||req.headers.origin!==origin||!verifyCsrf({...req,headers:{...req.headers,'x-csrf-token':String(req.body.csrf||'')},method:'POST'},s))return page(res,403,'دسترسی نامعتبر','<p>درخواست را از ابتدا آغاز کنید.</p>');
    const nonce=typeof req.body.nonce==='string'&&req.body.nonce;
    const decision=req.body.decision;
    if(!nonce||!['approve','deny'].includes(decision))return page(res,400,'درخواست نامعتبر','');
    const result=tx(()=>{
      const row=db.prepare('SELECT * FROM mcp_authorizations WHERE nonce_hash=? AND user_id=? AND session_id=? AND approved_at IS NULL AND expires_at>?').get(hash(nonce),s.userId,s.sessionId,now());
      if(!row)return null;
      const redirect=new URL(row.redirect_uri);
      if(row.state!==null)redirect.searchParams.set('state',row.state);
      if(decision==='deny'){db.prepare('DELETE FROM mcp_authorizations WHERE nonce_hash=?').run(row.nonce_hash);redirect.searchParams.set('error','access_denied');}
      else{const code=opaque('kmcp_code_');db.prepare('UPDATE mcp_authorizations SET code_hash=?,approved_at=?,expires_at=? WHERE nonce_hash=?').run(hash(code),now(),now()+CODE_TTL,row.nonce_hash);redirect.searchParams.set('code',code);}
      return redirect.href;
    });
    if(!result)return page(res,400,'درخواست منقضی شده','<p>درخواست اتصال را دوباره آغاز کنید.</p>');
    res.set({'Cache-Control':'no-store','Referrer-Policy':'no-referrer'}).redirect(303,result);
  });
  app.get('/mcp/manage',(req,res)=>{
    const s=session(req,res);
    if(!s)return page(res,200,'ورود به کارنما','<a href="/">ورود به کارنما</a>');
    const rows=db.prepare('SELECT g.id,g.scopes,g.created_at,g.refresh_expires_at,c.info_json FROM mcp_grants g JOIN mcp_clients c ON c.id=g.client_id WHERE g.user_id=? AND g.revoked_at IS NULL AND g.refresh_expires_at>? ORDER BY g.created_at DESC').all(s.userId,now());
    page(res,200,'اتصال‌های ایجنت','<p class="muted">حساب: '+escape(s.displayName)+'</p>'+(rows.length?rows.map(g=>'<hr><b>'+escape(JSON.parse(g.info_json).client_name)+'</b><p>'+escape(g.scopes)+'</p><form method="post" action="/mcp/manage/revoke">'+hidden('id',g.id)+hidden('csrf',s.csrfToken)+'<button>لغو دسترسی</button></form>').join(''):'<p>اتصال فعالی وجود ندارد.</p>')+'<p><a href="/">بازگشت به کارنما</a></p>');
  });
  app.post('/mcp/manage/revoke',express.urlencoded({extended:false,limit:'4kb'}),(req,res)=>{
    const s=session(req,res);
    if(!s||req.headers.origin!==origin||!verifyCsrf({...req,method:'POST',headers:{...req.headers,'x-csrf-token':String(req.body.csrf||'')}},s))return page(res,403,'دسترسی نامعتبر','');
    if(typeof req.body.id==='string')db.prepare('UPDATE mcp_grants SET revoked_at=? WHERE id=? AND user_id=? AND revoked_at IS NULL').run(now(),req.body.id,s.userId);
    res.set('Cache-Control','no-store').redirect(303,'/mcp/manage');
  });
  // The registration store intentionally supports public PKCE clients only.
  // Advertise exactly that capability instead of the SDK's broader defaults.
  const oauthOptions={provider,issuerUrl:new URL(origin),resourceServerUrl:resource,scopesSupported:[...ALL_SCOPES],resourceName:'Karnama',authorizationOptions:{rateLimit:false},clientRegistrationOptions:{rateLimit:false},tokenOptions:{rateLimit:false},revocationOptions:{rateLimit:false}};
  app.get('/.well-known/oauth-authorization-server',(req,res)=>res.set('Cache-Control','no-store').json({...createOAuthMetadata(oauthOptions),token_endpoint_auth_methods_supported:['none'],revocation_endpoint_auth_methods_supported:['none']}));
  app.use(mcpAuthRouter(oauthOptions));
  app.get('/.well-known/oauth-protected-resource',(req,res)=>res.json({resource:resourceId,authorization_servers:[new URL(origin).href],scopes_supported:[...ALL_SCOPES],resource_name:'Karnama'}));
  const budgets=new Map();
  app.all('/mcp',express.json({limit:'64kb'}),async(req,res)=>{
    res.set('Cache-Control','no-store');
    if(req.headers.origin&&req.headers.origin!==origin)return res.status(403).json({error:'invalid_origin'});
    const m=/^Bearer (kmcp_at_[A-Za-z0-9_-]{43})$/.exec(req.headers.authorization||'');
    let auth;
    try{auth=await provider.verifyAccessToken(m?.[1]);}catch{return res.set('WWW-Authenticate','Bearer resource_metadata="'+meta+'", scope="'+ALL_SCOPES.join(' ')+'"').status(401).json({error:'unauthorized'});}
    const t=now(),key=auth.extra.user.id;
    const budget=budgets.get(key)||{start:t,count:0};if(t-budget.start>=60000){budget.start=t;budget.count=0;}if(++budget.count>120)return res.status(429).json({error:'rate_limited'});
    budgets.set(key,budget);
    if(budgets.size>1000)for(const [k,v]of budgets)if(t-v.start>=60000)budgets.delete(k);
    if(req.method!=='POST')return res.set('Allow','POST').status(405).end();
    // One stateless transport per authenticated request: no cross-account sessions.
    const audit=ev=>{try{console.log(JSON.stringify({event:'mcp_tool',ts:new Date().toISOString(),...ev}));}catch{}};
    const server=createKarnamaMcpServer(domain,auth.extra.user,auth.scopes,{audit,grantId:auth.extra.grantId});
    const transport=new StreamableHTTPServerTransport({sessionIdGenerator:undefined,enableJsonResponse:true});
    res.on('close',()=>{void transport.close();void server.close();});
    try{await server.connect(transport);await transport.handleRequest(req,res,req.body);}
    catch{if(!res.headersSent)res.status(500).json({error:'internal'});else res.end();}
  });
  app.use((err,req,res,next)=>{if(!res.headersSent)res.status(err?.status===413?413:400).json({error:'invalid_request'});else res.end();});
  return {matches:path=>paths.has(path),handle:(req,res)=>new Promise((resolve,reject)=>{res.once('finish',resolve);res.once('close',resolve);app(req,res,err=>{if(err)reject(err);else{if(!res.headersSent)res.writeHead(404);res.end();resolve();}});})};
}
