// Explicit isolated container smoke. Never use on a real account/production.
import assert from 'node:assert/strict';
import {createHash,randomBytes} from 'node:crypto';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StreamableHTTPClientTransport} from '@modelcontextprotocol/sdk/client/streamableHttp.js';
const origin=new URL(process.env.MCP_QA_URL||'http://127.0.0.1:38430');
assert.equal(origin.hostname,'127.0.0.1');
assert.ok(process.env.MCP_QA_BOOTSTRAP_SECRET);
const resource=new URL('/mcp',origin);
const req=async(path,{method='GET',cookie,form,body,csrf}={})=>{
  const headers={Origin:origin.origin};if(cookie)headers.Cookie=cookie;if(csrf)headers['X-CSRF-Token']=csrf;
  if(form){headers['Content-Type']='application/x-www-form-urlencoded';body=new URLSearchParams(form);}
  else if(body){headers['Content-Type']='application/json';body=JSON.stringify(body);}
  const r=await fetch(new URL(path,origin),{method,headers,body,redirect:'manual'});
  const text=await r.text();let data;try{data=JSON.parse(text)}catch{data=text;}
  return {status:r.status,headers:r.headers,data,cookie:r.headers.getSetCookie().map(c=>c.split(';')[0]).join('; ')};
};
const metadata=await req('/.well-known/oauth-protected-resource/mcp');assert.equal(metadata.data.resource,resource.href);
assert.equal((await req('/mcp')).status,401);
const boot=await req('/workspace/bootstrap',{method:'POST',body:{displayName:'Synthetic proxy QA',bootstrapSecret:process.env.MCP_QA_BOOTSTRAP_SECRET,deviceName:'isolated-test'}});
assert.equal(boot.status,201);
const reg=await req('/register',{method:'POST',body:{client_name:'Synthetic proxy QA',redirect_uris:['https://example.test/callback'],token_endpoint_auth_method:'none'}});
assert.equal(reg.status,201);
const verifier=randomBytes(32).toString('base64url'),challenge=createHash('sha256').update(verifier).digest('base64url'),client_id=reg.data.client_id,redirect_uri=reg.data.redirect_uris[0];
const auth=await req('/authorize?'+new URLSearchParams({response_type:'code',client_id,redirect_uri,resource:resource.href,scope:'karnama:read karnama:write',code_challenge:challenge,code_challenge_method:'S256',state:'synthetic-proxy-test'}),{cookie:boot.cookie});
assert.equal(auth.status,200);
assert.match(auth.headers.get('content-security-policy'),/form-action 'self' https:\/\/example\.test/);
assert.equal(auth.headers.get('cache-control'),'no-store');
const nonce=auth.data.match(/name="nonce" value="([^"]+)"/)[1],csrf=auth.data.match(/name="csrf" value="([^"]+)"/)[1];
const approve=await req('/mcp/consent',{method:'POST',cookie:boot.cookie,form:{nonce,csrf,decision:'approve'}});
assert.equal(approve.status,303);
const redirect=new URL(approve.headers.get('location'));assert.equal(redirect.searchParams.get('state'),'synthetic-proxy-test');
const token=await req('/token',{method:'POST',form:{grant_type:'authorization_code',client_id,redirect_uri,resource:resource.href,code:redirect.searchParams.get('code'),code_verifier:verifier}});
assert.equal(token.status,200);
const client=new Client({name:'proxy-smoke',version:'1.0.0'});
await client.connect(new StreamableHTTPClientTransport(resource,{requestInit:{headers:{Authorization:'Bearer '+token.data.access_token}}}));
try{
 const list=await client.callTool({name:'list_workspaces',arguments:{}});
 assert.ok(!list.isError);const workspaceId=list.structuredContent.items[0].id;
 const created=await client.callTool({name:'create_task',arguments:{workspaceId,title:'Synthetic proxy task',idempotencyKey:'proxy-test-only'}});
 assert.ok(!created.isError);
 const done=await client.callTool({name:'complete_task',arguments:{taskId:created.structuredContent.task.id}});
 assert.equal(done.structuredContent.task.status,'done');
 const revoke=await req('/revoke',{method:'POST',form:{client_id,token:token.data.refresh_token}});
 assert.equal(revoke.status,200);
 const result=await fetch(resource,{headers:{Authorization:'Bearer '+token.data.access_token}});
 assert.equal(result.status,401);
}finally{await client.close();}
console.log('MCP_PROXY_OAUTH_TOOL_REVOKE_PASS');
