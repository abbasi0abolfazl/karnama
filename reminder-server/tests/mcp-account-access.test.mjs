import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {createHash,randomBytes} from 'node:crypto';
import {openDatabase} from '../src/db/database.js';
import {createApp} from '../src/app.js';
import {loadConfig} from '../src/config.js';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StreamableHTTPClientTransport} from '@modelcontextprotocol/sdk/client/streamableHttp.js';

for (const callback of ['http://127.0.0.1:9999/callback','https://chatgpt.com/connector/oauth/qa-test']) test('MCP: OAuth PKCE, scopes, isolation and revocation — '+callback, async t=>{
  const db=openDatabase(':memory:');
  let app;
  const srv=createServer((req,res)=>app(req,res));
  await new Promise(r=>srv.listen(0,'127.0.0.1',r));
  const origin='http://127.0.0.1:'+srv.address().port,resource=origin+'/mcp';
  app=createApp({db,config:loadConfig({APP_ORIGIN:origin,WORKSPACE_BOOTSTRAP_SECRET:'mcp-isolated-test-bootstrap-0123456789',KARNAMA_MCP_ENABLED:'true'})});
  t.after(async()=>{srv.closeAllConnections();await new Promise(r=>srv.close(r));db.close();});
  const req=async(p,{method='GET',body,form,cookie,csrf,bearer,redirect='manual',originHeader=origin}={})=>{
    const headers={Origin:originHeader};
    if(cookie)headers.Cookie=cookie;
    if(csrf)headers['X-CSRF-Token']=csrf;
    if(bearer)headers.Authorization='Bearer '+bearer;
    if(body!==undefined){headers['Content-Type']='application/json';body=JSON.stringify(body);}
    if(form){headers['Content-Type']='application/x-www-form-urlencoded';body=new URLSearchParams(form);}
    const r=await fetch(origin+p,{method,headers,body,redirect});
    const text=await r.text();let data;try{data=JSON.parse(text);}catch{data=text;}
    return {status:r.status,headers:r.headers,data,cookie:r.headers.getSetCookie().map(c=>c.split(';')[0]).join('; ')};
  };
  const boot=await req('/workspace/bootstrap',{method:'POST',body:{displayName:'مالک آزمایش',bootstrapSecret:'mcp-isolated-test-bootstrap-0123456789',deviceName:'MCP QA'}});
  assert.equal(boot.status,201,JSON.stringify(boot.data));const ca=boot.cookie,csrf=boot.data.csrfToken;
  const s=await req('/api/v5/state',{cookie:ca});assert.equal(s.status,200);
  const personal=s.data.workspaces[0].id;
  const reg=await req('/register',{method:'POST',body:{client_name:'MCP QA',redirect_uris:[callback],token_endpoint_auth_method:'none',grant_types:['authorization_code','refresh_token'],response_types:['code']}});
  assert.equal(reg.status,201,JSON.stringify(reg.data));const clientId=reg.data.client_id;
  assert.equal((await req('/mcp',{method:'POST',body:{}})).status,401);
  const metadata=await req('/.well-known/oauth-protected-resource/mcp');assert.equal(metadata.data.resource,resource);
  assert.equal((await req('/.well-known/oauth-authorization-server')).data.code_challenge_methods_supported[0],'S256');
  async function grant(cookie,scope){
    const verifier=randomBytes(32).toString('base64url'),challenge=createHash('sha256').update(verifier).digest('base64url');
    const redirectUri=reg.data.redirect_uris[0];
    const query=new URLSearchParams({client_id:clientId,response_type:'code',redirect_uri:redirectUri,code_challenge:challenge,code_challenge_method:'S256',resource,scope,state:'qa-state'});
    const p=await req('/authorize?'+query,{cookie});assert.equal(p.status,200,JSON.stringify(p.data).slice(0,300));
    const nonce=p.data.match(/name="nonce" value="([^"]+)"/)[1],ct=p.data.match(/name="csrf" value="([^"]+)"/)[1];
    let res=await req('/mcp/consent',{method:'POST',cookie,form:{nonce,csrf:'incorrect',decision:'approve'}});assert.equal(res.status,403);
    res=await req('/mcp/consent',{method:'POST',cookie,form:{nonce,csrf:ct,decision:'approve'}});assert.equal(res.status,303,JSON.stringify(res.data));
    const cb=new URL(res.headers.get('location'));assert.equal(cb.origin,new URL(redirectUri).origin);assert.equal(cb.pathname,new URL(redirectUri).pathname);assert.equal(cb.searchParams.get('state'),'qa-state');
    const code=cb.searchParams.get('code');
    const form={grant_type:'authorization_code',client_id:clientId,code,code_verifier:verifier,redirect_uri:redirectUri,resource};
    const wrong=await req('/token',{method:'POST',form:{...form,code_verifier:randomBytes(32).toString('base64url')}});assert.equal(wrong.status,400);
    const token=await req('/token',{method:'POST',form});assert.equal(token.status,200,JSON.stringify(token.data));assert.ok(token.data.access_token.startsWith('kmcp_at_'));
    assert.equal((await req('/token',{method:'POST',form})).status,400);
    return token.data;
  }
  const tokens=await grant(ca,'karnama:read karnama:write');
  // MCP tokens MUST NOT authenticate a legacy or normal browser API.
  assert.equal((await req('/api/v5/state',{bearer:tokens.access_token})).status,401);
  assert.equal((await req('/mcp',{method:'POST',bearer:tokens.access_token,originHeader:'https://untrusted.example',body:{}})).status,403);
  const connect=async token=>{
    const c=new Client({name:'karnama-qa',version:'1.0.0'});
    const transport=new StreamableHTTPClientTransport(new URL(resource),{requestInit:{headers:{Authorization:'Bearer '+token}}});
    await c.connect(transport);t.after(()=>c.close());return c;
  };
  const c=await connect(tokens.access_token);
  assert.equal(metadata.headers.get('cache-control'),'no-store');
  const invalidRegistration=await req('/register',{method:'POST',body:{client_name:'Bad callback',redirect_uris:['http://untrusted.example/callback'],token_endpoint_auth_method:'none'}});
  assert.equal(invalidRegistration.status,400);
  db.prepare('INSERT INTO mcp_clients(id,info_json,created_at) VALUES(?,?,?)').run('abandoned-test','{}',Date.now()-2*86400000);
  assert.equal((await req('/register',{method:'POST',body:{client_name:'Cleanup test',redirect_uris:['https://example.test/callback'],token_endpoint_auth_method:'none'}})).status,201);
  assert.equal(db.prepare('SELECT count(*) n FROM mcp_clients WHERE id=?').get('abandoned-test').n,0);
  const tools=(await c.listTools()).tools.map(x=>x.name);
  assert.ok(tools.includes('create_task'));assert.ok(tools.includes('complete_task'));assert.ok(!tools.some(x=>x.includes('delete')||x.includes('purge')));
  const createArgs={workspaceId:personal,title:'MCP QA task',idempotencyKey:'mcp-qa-idempotency',plannedDate:'2026-12-26',plannedStartMin:600,plannedEndMin:660,dueDate:'2026-12-27'};
  const created=await c.callTool({name:'create_task',arguments:createArgs});assert.ok(!created.isError,JSON.stringify(created));const taskId=created.structuredContent.task.id;
  const dup=await c.callTool({name:'create_task',arguments:createArgs});assert.equal(dup.structuredContent.task.id,taskId);
  assert.equal(db.prepare('SELECT count(*) n FROM tasks WHERE id=?').get(taskId).n,1);
  const cal=await c.callTool({name:'list_calendar',arguments:{from:'2026-12-26',to:'2026-12-27'}});assert.ok(cal.structuredContent.items.some(t=>t.id===taskId&&t.executionInRange&&t.deadlineInRange));
  const invalidField=await c.callTool({name:'update_task',arguments:{taskId,workspaceId:'other',title:'Must not change'}});
  assert.ok(invalidField.isError);
  const oldVersion=await c.callTool({name:'update_task',arguments:{taskId,expectedVersion:-1,title:'Must not change'}});
  assert.ok(oldVersion.isError);
  const upd=await c.callTool({name:'update_task',arguments:{taskId,title:'MCP QA updated'}});assert.equal(upd.structuredContent.task.title,'MCP QA updated',JSON.stringify(upd));
  const done=await c.callTool({name:'complete_task',arguments:{taskId}});assert.equal(done.structuredContent.task.status,'done',JSON.stringify(done));
  const inv=await req('/site/invitations',{method:'POST',cookie:ca,csrf,body:{}});assert.equal(inv.status,201);
  const b=await req('/site/invitations/redeem',{method:'POST',body:{token:inv.data.token,displayName:'عضو ب',deviceName:'B'}});assert.equal(b.status,201);
  // Same canonical authorization as V5: shared workspace becomes visible,
  // but the creator's private execution plan is not shared.
  const ws=await req('/api/v5/workspaces',{method:'POST',cookie:ca,csrf,body:{name:'Shared MCP QA',color:'#80AACC'}});
  assert.equal(ws.status,201);
  const sharedId=ws.data.workspace.id;
  const wi=await req('/workspace/invitations',{method:'POST',cookie:ca,csrf,body:{workspaceId:sharedId}});assert.equal(wi.status,201);
  const join=await req('/workspace/invitations/join',{method:'POST',cookie:b.cookie,csrf:b.data.csrfToken,body:{token:wi.data.token||wi.data.invitation?.token}});assert.equal(join.status,200);
  const shared=await c.callTool({name:'create_task',arguments:{...createArgs,workspaceId:sharedId,title:'MCP shared QA',idempotencyKey:'mcp-shared-qa-key'}});
  assert.ok(!shared.isError,JSON.stringify(shared));
  const sharedTask=shared.structuredContent.task.id;
  const bTokens=await grant(b.cookie,'karnama:read');const cb=await connect(bTokens.access_token);
  assert.ok(!(await cb.listTools()).tools.some(x=>x.name==='create_task'));
  const hidden=await cb.callTool({name:'get_task',arguments:{taskId}});assert.ok(hidden.isError);assert.match(hidden.content[0].text,/task_not_found/);
  const rejected=await cb.callTool({name:'create_task',arguments:createArgs});assert.ok(rejected.isError);
  const visible=await cb.callTool({name:'get_task',arguments:{taskId:sharedTask}});
  assert.equal(visible.structuredContent.task.title,'MCP shared QA');
  assert.equal(visible.structuredContent.task.planned,null);
  assert.equal(visible.structuredContent.task.plannedStartMin,null);
  const escalation=await req('/token',{method:'POST',form:{grant_type:'refresh_token',client_id:clientId,refresh_token:bTokens.refresh_token,resource,scope:'karnama:read karnama:write'}});
  assert.equal(escalation.status,400);
  const bWrite=await grant(b.cookie,'karnama:read karnama:write');
  const cw=await connect(bWrite.access_token);
  const forbidden=await cw.callTool({name:'update_task',arguments:{taskId:sharedTask,title:'unauthorized member edit'}});
  assert.ok(forbidden.isError,JSON.stringify(forbidden));
  assert.equal(db.prepare('SELECT title FROM tasks WHERE id=?').get(sharedTask).title,'MCP shared QA');
  const removed=await req('/workspace/members?'+new URLSearchParams({workspaceId:sharedId,userId:b.data.user.id}),{method:'DELETE',cookie:ca,csrf});
  assert.equal(removed.status,200);
  const afterRemoval=await cw.callTool({name:'get_task',arguments:{taskId:sharedTask}});
  assert.ok(afterRemoval.isError);
  assert.match(afterRemoval.content[0].text,/task_not_found/);
  const afterRemovalWrite=await cw.callTool({name:'create_task',arguments:{...createArgs,workspaceId:sharedId,idempotencyKey:'revoked-membership-write'}});
  assert.ok(afterRemovalWrite.isError);
  const badResource=await req('/token',{method:'POST',form:{grant_type:'refresh_token',client_id:clientId,refresh_token:bWrite.refresh_token,resource:origin+'/other'}});
  assert.equal(badResource.status,400);

  const refreshForm={grant_type:'refresh_token',client_id:clientId,refresh_token:tokens.refresh_token,resource};
  const rotated=await req('/token',{method:'POST',form:refreshForm});assert.equal(rotated.status,200,JSON.stringify(rotated.data));
  assert.equal((await req('/mcp',{method:'POST',bearer:tokens.access_token,body:{}})).status,401);
  assert.equal((await req('/token',{method:'POST',form:refreshForm})).status,400);
  assert.equal((await req('/mcp',{method:'POST',bearer:rotated.data.access_token,body:{}})).status,401);
  const managed=await req('/mcp/manage',{cookie:b.cookie});assert.equal(managed.status,200);
  const revId=db.prepare('SELECT id FROM mcp_grants WHERE access_hash=?').get(createHash('sha256').update(bTokens.access_token).digest('hex')).id;
  assert.ok(managed.data.includes(revId));
  const otherGrantId=db.prepare('SELECT id FROM mcp_grants WHERE user_id=? AND revoked_at IS NULL').get(b.data.user.id).id;
  assert.equal((await req('/mcp/manage/revoke',{method:'POST',cookie:ca,form:{id:otherGrantId,csrf}})).status,303);
  assert.equal(db.prepare('SELECT revoked_at FROM mcp_grants WHERE id=?').get(otherGrantId).revoked_at,null);
  const revCsrf=managed.data.match(/name="csrf" value="([^"]+)"/)[1];
  assert.equal((await req('/mcp/manage/revoke',{method:'POST',cookie:b.cookie,form:{id:revId,csrf:revCsrf}})).status,303);
  assert.equal((await req('/mcp',{method:'POST',bearer:bTokens.access_token,body:{}})).status,401);
  const bId=b.data.user.id;
  const off=await req('/site/users/'+bId+'/disable',{method:'POST',cookie:ca,csrf,body:{}});assert.equal(off.status,200);
  assert.equal((await req('/mcp',{method:'POST',bearer:bWrite.access_token,body:{}})).status,401);
  const on=await req('/site/users/'+bId+'/enable',{method:'POST',cookie:ca,csrf,body:{}});assert.equal(on.status,200);
  assert.equal((await req('/mcp',{method:'POST',bearer:bWrite.access_token,body:{}})).status,401);
  assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
  assert.equal(db.prepare('PRAGMA foreign_key_check').all().length,0);
  // An unauthenticated caller cannot evade DCR limits by forging forwarded headers.
  let limited=false;
  for(let i=0;i<25;i++){
    const rr=await fetch(origin+'/register',{method:'POST',headers:{'Content-Type':'application/json','X-Forwarded-For':'203.0.113.'+(i+1)},body:JSON.stringify({client_name:'rate test',redirect_uris:['https://example.test/callback'],token_endpoint_auth_method:'none'})});
    if(rr.status===429){limited=true;assert.ok(rr.headers.get('retry-after'));break;}
  }
  assert.ok(limited);
  await c.close();await cb.close();await cw.close();
});
