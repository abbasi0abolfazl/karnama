import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {openDatabase} from '../src/db/database.js';
import {loadConfig} from '../src/config.js';
import {createApp} from '../src/app.js';
import {buildGoogleEventResource} from '../src/calendar.js';
import {saveReminderSchedule,scheduleStatus,startScheduler,validSubscription} from '../src/reminders/scheduler.js';

// Legacy /team/* is opt-in since wave 2.6; this suite exercises it.
const config=loadConfig({APP_ORIGIN:'https://private.example',GOOGLE_CLIENT_ID:'synthetic-id',GOOGLE_CLIENT_SECRET:'synthetic-secret',GOOGLE_STATE_SECRET:'s'.repeat(32),CALENDAR_ENCRYPTION_KEY:'e'.repeat(32),LEGACY_TEAM_ENABLED:'true'});
async function harness(t,fetchImpl, pushImpl) {
  const db=openDatabase(':memory:');
  const app=createApp({db,config,fetchImpl,pushImpl});
  const server=createServer((req,res)=>app(req,res).catch(e=>{res.writeHead(500);res.end(JSON.stringify({error:e.message}));}));
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  t.after(async()=>{await new Promise(r=>server.close(r));db.close();});
  const api=async(path,method='GET',token,body,headers={})=>{
    const r=await fetch('http://127.0.0.1:'+server.address().port+path,{method,redirect:'manual',headers:{...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{}),...headers},...(body?{body:JSON.stringify(body)}:{})});
    return {status:r.status,data:await r.json().catch(()=>({})),location:r.headers.get('location')};
  };
  const user=async name=>(await api('/team/auth','POST',null,{displayName:name})).data;
  return {api,user,db};
}

test('Phase 1.1-R Calendar: authenticated OAuth, single-use state, real upserts with timed popups, retries and no snapshot deletion',async t=>{
  const events=new Map(),calls=[];
  let lost=true, fail=false;
  const fake=async(url,opts={})=>{
    calls.push({url,method:opts.method||'GET'});
    const respond=(data,status=200)=>Response.json(data,{status});
    if(url.includes('oauth2.googleapis.com/token')) return respond({access_token:'synthetic-access',refresh_token:'synthetic-refresh',expires_in:3600});
    if(url.includes('oauth2/v3/userinfo')) return respond({email:'fake@example.test'});
    if(url.endsWith('/calendars')) return respond({id:'synthetic-calendar'});
    if(url.includes('/events')) {
      if(fail)return respond({},503);
      const body=JSON.parse(opts.body||'{}');
      if(opts.method==='POST'){
        if(events.has(body.id)) return respond({},409);
        events.set(body.id,body);
        if(lost){lost=false;throw Error('lost provider response');}
        return respond({id:body.id});
      }
      if(opts.method==='PATCH'){
        const id=url.split('/').at(-1);
        if(!events.has(id))return respond({},404);
        events.set(id,{...events.get(id),...body});return respond({id});
      }
    }
    if(url.endsWith('/revoke'))return respond({});
    throw Error('Unexpected provider request: '+url);
  };
  const {api,user,db}=await harness(t,fake);
  const a=await user('Test A'),b=await user('Test B');
  assert.equal((await api('/calendar/google/start','POST',null,{})).status,401);
  const start=await api('/calendar/google/start','POST',a.token,{returnUrl:'https://evil.example/',timeZone:'Asia/Tehran'});
  assert.equal(start.status,200);
  const u=new URL(start.data.authUrl);
  assert.equal(u.searchParams.get('redirect_uri'),'https://private.example/calendar/google/callback');
  const callback='/calendar/google/callback?code=fake&state='+encodeURIComponent(u.searchParams.get('state'));
  const connected=await api(callback);
  assert.equal(connected.status,302);
  assert.equal(new URL(connected.location).origin,'https://private.example');
  assert.equal(new URL(connected.location).searchParams.get('gcal'),'connected');
  assert.equal((await api('/calendar/status','GET',a.token)).data.connected,true);
  assert.equal((await api('/calendar/status','GET',b.token)).data.connected,false);
  assert.match(db.prepare('SELECT refresh_token FROM calendar_connections').get().refresh_token,/^v1:/);
  assert.equal(new URL((await api(callback)).location).searchParams.get('reason'),'invalid_oauth_callback');
  const task={id:'one',title:'جلسه',date:'2027-01-20',time:'10:30',done:false};
  const sync=(tasks,liveIds=[])=>api('/calendar/sync','POST',a.token,{tasks,liveIds,timeZone:'Asia/Tehran'});
  assert.equal((await sync([task])).status,502);
  assert.equal(events.size,1);
  assert.equal((await sync([task])).status,200);
  assert.equal(events.size,1);
  const event=[...events.values()][0];
  assert.deepEqual(event.reminders,{useDefault:false,overrides:[{method:'popup',minutes:15},{method:'popup',minutes:5}]});
  assert.equal(event.start.timeZone,'Asia/Tehran');
  assert.match(event.start.dateTime,/T10:30/);
  const before=calls.length;
  assert.equal((await sync([task])).data.synced,0);
  assert.equal(calls.length,before);
  assert.equal((await sync([])).status,200);
  assert.equal(events.size,1);
  assert.equal((await sync([{...task,done:true}])).status,200);
  assert.deepEqual([...events.values()][0].reminders.overrides,[]);
  fail=true;
  const failed=await sync([{...task,time:'12:00'}]);
  assert.equal(failed.status,502);
  assert.match((await api('/calendar/status','GET',a.token)).data.lastError,/event_patch/);
  assert.equal((await api('/calendar/connection','DELETE',a.token)).status,200);
  assert.equal((await api('/calendar/status','GET',a.token)).data.connected,false);
});
test('Calendar event resource: date-only, completed, recurrence, invalid time and midnight rollover',()=>{
  const base={sourceId:'1',title:'Task',date:'2027-01-20'};
  const untimed=buildGoogleEventResource(base);
  assert.deepEqual(untimed.start,{date:'2027-01-20'});
  assert.deepEqual(untimed.reminders.overrides,[]);
  assert.equal(buildGoogleEventResource({...base,time:'25:00'}),null);
  const late=buildGoogleEventResource({...base,time:'23:50',durationMin:30,rep:'هر روز',done:true});
  assert.match(late.end.dateTime,/2027-01-21T00:20/);
  assert.equal(late.reminders.overrides.length,2);
  assert.deepEqual(late.recurrence,['RRULE:FREQ=DAILY']);
});
test('Phase 1.1-R Team contract: batch atomicity, metadata, permissions, idempotent multi-recipient retry',async t=>{
  const notifications=[];
  const {api,user,db}=await harness(t,async()=>{throw Error('unexpected network')},async(sub,payload)=>notifications.push(payload));
  const a=await user('A'),b=await user('B'),c=await user('C'),outsider=await user('Other');
  const team=(await api('/team/teams','POST',a.token,{name:'Team'})).data.team;
  for(const x of [b,c]) assert.equal((await api('/team/join','POST',x.token,{inviteCode:team.inviteCode})).status,200);
  assert.equal((await api('/team/invite/'+team.inviteCode)).data.memberCount,3);
  const member='/team/teams/'+team.id+'/members/';
  assert.equal((await api(member+a.user.id,'PATCH',a.token,{isLead:true})).status,200);
  assert.equal((await api(member+b.user.id,'PATCH',a.token,{isLead:true})).status,200);
  assert.equal((await api(member+c.user.id,'PATCH',b.token,{isLead:true})).status,403);
  const project=(await api('/team/teams/'+team.id+'/projects','POST',a.token,{name:'A project',color:'#112233'})).data.project;
  const me=(await api('/team/me','GET',a.token)).data;
  assert.equal(me.teams[0].members.length,3);
  assert.equal(me.teammates.length,2);
  assert.equal(me.teamProjects[0].teamName,'Team');
  const body={title:'Review',note:'details',teamId:team.id,toUserIds:[b.user.id,c.user.id],projectId:project.id,date:'2027-01-20',time:'12:30',priority:1,slot:1};
  const create=(body,key)=>api('/team/delegations','POST',a.token,body,{'Idempotency-Key':key});
  assert.equal((await create({...body,toUserIds:[b.user.id,outsider.user.id]},'invalid')).status,403);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM delegated_tasks').get().n,0);
  assert.equal((await api('/team/push','POST',b.token,{subscription:{endpoint:'https://web.push.apple.com/abc',keys:{p256dh:'A'.repeat(87),auth:'B'.repeat(22)}}})).status,200);
  const [r1,r2]=await Promise.all([create(body,'batch-key'),create(body,'batch-key')]);
  assert.equal(r1.status,201); assert.deepEqual(r1.data,r2.data);
  assert.equal(r1.data.delegations.length,2);
  assert.equal(r1.data.delegation.projectName,'A project');
  assert.equal((await create({...body,title:'Changed'},'batch-key')).status,409);
  const inbox=(await api('/team/delegations','GET',b.token)).data.inbox;
  assert.equal(inbox[0].fromName,'A');assert.equal(inbox[0].time,'12:30');
  const item='/team/delegations/'+inbox[0].id;
  assert.equal((await api(item,'PATCH',outsider.token,{status:'done'})).status,403);
  assert.equal((await api(item,'PATCH',b.token,{title:'not allowed'})).status,403);
  assert.equal((await api(item,'PATCH',b.token,{status:'invalid'})).status,400);
  assert.ok((await api(item,'PATCH',b.token,{status:'done'})).data.delegation.completedAt);
  assert.equal((await api(item,'PATCH',b.token,{status:'pending'})).data.delegation.completedAt,null);
  assert.equal((await api(item,'PATCH',b.token,{rescheduleDate:'2027-01-21',rescheduleTime:'14:00'})).data.delegation.rescheduleDate,'2027-01-21');
  const batch='/team/delegations/batch/'+r1.data.batchId;
  assert.equal((await api(batch,'PATCH',b.token,{title:'Forbidden'})).status,403);
  assert.equal((await api(batch,'PATCH',a.token,{title:'Updated',clearReschedule:true})).data.delegations[0].title,'Updated');
  assert.equal((await api('/team/teams/'+team.id+'/projects/'+project.id,'DELETE',a.token)).status,200);
  assert.equal((await api('/team/delegations','GET',b.token)).data.inbox[0].projectName,null);
  assert.equal((await api(batch,'DELETE',a.token)).data.deleted,2);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM delegated_tasks').get().n,0);
  assert.ok(notifications.some(x=>x.type==='delegation'));
});
test('Scheduler: 15/5 stages, diagnostic and in-flight schedule update without stale overwrite',async()=>{
  const db=openDatabase(':memory:');
  try {
    let now=1_800_000_000_000;
    const due=now+15*60000,sub={endpoint:'https://web.push.apple.com/abc',keys:{p256dh:'A'.repeat(87),auth:'B'.repeat(22)}};
    assert.equal(validSubscription({...sub,endpoint:'https://web.push.apple.com:9999/abc'}),false);
    saveReminderSchedule(db,'token',sub,[due],now);
    const messages=[];
    const scheduler=startScheduler(db,{}, {clock:()=>now,send:async(_,payload)=>{
      messages.push(payload);
      if(payload.minutes===15) saveReminderSchedule(db,'token',sub,[due,due+600000],now);
      return {statusCode:201};
    }});
    try{
      assert.equal(scheduleStatus(db,'token',now).next,due);
      await scheduler.dispatch();
      assert.equal(scheduleStatus(db,'token',now).schedule.length,2);
      assert.equal(scheduleStatus(db,'token',now).diagnostic.minutes,15);
      now=due-5*60000;
      await scheduler.dispatch();
      // At this time both tasks are eligible; dispatch executes earliest alarm first.
      await scheduler.dispatch();
      assert.ok(messages.some(x=>x.due===due&&x.minutes===5));
      assert.equal(messages.filter(x=>x.due===due&&x.minutes===15).length,1);
    }finally{scheduler.stop();}
  }finally{db.close();}
});
