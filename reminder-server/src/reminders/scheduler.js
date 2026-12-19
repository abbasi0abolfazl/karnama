const DAY_MS = 86_400_000;
const SHORT_MS = 5 * 60_000;

export function validSubscription(subscription) {
  if (!subscription || typeof subscription.endpoint !== 'string' || subscription.endpoint.length > 2048) return false;
  let endpoint;
  try { endpoint = new URL(subscription.endpoint); } catch { return false; }
  if (endpoint.protocol !== 'https:' || endpoint.port || endpoint.username || endpoint.password || endpoint.search || endpoint.hash) return false;
  const host = endpoint.hostname.toLowerCase();
  const allowed = host === 'fcm.googleapis.com' || host === 'web.push.apple.com'
    || host === 'updates.push.services.mozilla.com' || host.endsWith('.notify.windows.com');
  return allowed && endpoint.pathname.length > 1
    && /^[\w-]{87}$/.test(subscription.keys?.p256dh)
    && /^[\w-]{22}$/.test(subscription.keys?.auth);
}
function nextReminder(schedule,now) {
  let next=null;
  for(const item of schedule) {
    if(item.due<=now||item.sentFive) continue;
    const minutes=!item.sent&&item.due-now>SHORT_MS?15:5;
    const at=item.due-minutes*60_000;
    if(!next||at<next.at) next={due:item.due,minutes,at};
  }
  return next;
}
export function scheduleStatus(db,tokenHash,now=Date.now()) {
  const row=db.prepare('SELECT * FROM personal_reminders WHERE token_hash=?').get(tokenHash);
  const schedule=JSON.parse(row?.schedule_json||'[]');
  const next=nextReminder(schedule,now);
  return {schedule,next:next?.due??null,nextAt:next?.at??null,pending:schedule.filter(x=>x.due>now&&!x.sentFive).length,diagnostic:JSON.parse(row?.diagnostic_json||'null')};
}
export function saveReminderSchedule(db, tokenHash, subscription, times, now = Date.now()) {
  const existing=db.prepare('SELECT * FROM personal_reminders WHERE token_hash=?').get(tokenHash);
  const serialized=JSON.stringify(subscription);
  const previous=existing?.subscription_json===serialized?JSON.parse(existing.schedule_json):[];
  const states=new Map(previous.map(item=>[item.due,item]));
  const schedule=[...new Set(times)].filter(due=>due>now&&due<now+31*DAY_MS).sort((a,b)=>a-b)
    .map(due=>({due,sent:Boolean(states.get(due)?.sent),sentFive:Boolean(states.get(due)?.sentFive)}));
  db.prepare('INSERT INTO personal_reminders (token_hash,subscription_json,schedule_json,expires_at,diagnostic_json) VALUES (?,?,?,?,?) ON CONFLICT(token_hash) DO UPDATE SET subscription_json=excluded.subscription_json,schedule_json=excluded.schedule_json,expires_at=excluded.expires_at,diagnostic_json=excluded.diagnostic_json')
    .run(tokenHash,serialized,JSON.stringify(schedule),now+31*DAY_MS,existing?.subscription_json===serialized?existing.diagnostic_json:null);
  return schedule;
}
export function startScheduler(db, config, {send, clock=Date.now, interval=15000}={}) {
  let webPushMod=null,sending=false;
  const sendPush=send|| (async(subscription,payload,options)=>{
    if(!webPushMod) {
      webPushMod=(await import('web-push')).default;
      webPushMod.setVapidDetails(config.vapidSubject,config.vapidPublicKey,config.vapidPrivateKey);
    }
    return webPushMod.sendNotification(subscription,JSON.stringify(payload),options);
  });
  async function dispatch() {
    if(sending) return;
    sending=true;
    try {
      // Expired-row cleanup always runs, even without VAPID config.
      db.prepare('DELETE FROM personal_reminders WHERE expires_at<=?').run(clock());
      if(!send&&(!config.vapidPublicKey||!config.vapidPrivateKey||!config.vapidSubject)) return;
      for(const row of db.prepare('SELECT * FROM personal_reminders').all()) {
        const next=nextReminder(JSON.parse(row.schedule_json),clock());
        if(!next||next.at>clock()) continue;
        const previous=JSON.parse(row.diagnostic_json||'null');
        if(previous?.due===next.due&&previous.minutes===next.minutes&&!(previous.status>=200&&previous.status<300)&&clock()-previous.at<60000) continue;
        let status=null;
        try {
          const result=await sendPush(JSON.parse(row.subscription_json),{due:next.due,minutes:next.minutes},{TTL:Math.max(1,Math.ceil((next.due-clock()-(next.minutes===15?SHORT_MS:0))/1000)),urgency:'high',timeout:5000});
          status=result?.statusCode??201;
        } catch(e) {status=e.statusCode??null;}
        const latest=db.prepare('SELECT * FROM personal_reminders WHERE token_hash=?').get(row.token_hash);
        if(!latest||latest.subscription_json!==row.subscription_json) continue;
        if([404,410].includes(status)) { db.prepare('DELETE FROM personal_reminders WHERE token_hash=?').run(row.token_hash);continue; }
        const schedule=JSON.parse(latest.schedule_json);
        const item=schedule.find(x=>x.due===next.due);
        if(!item) continue;
        if(status>=200&&status<300) {if(next.minutes===15)item.sent=true;else item.sentFive=true;}
        db.prepare('UPDATE personal_reminders SET schedule_json=?,diagnostic_json=? WHERE token_hash=?').run(JSON.stringify(schedule),JSON.stringify({due:next.due,minutes:next.minutes,status,at:clock()}),row.token_hash);
      }
    } finally {sending=false;}
  }
  const timer=setInterval(()=>dispatch().catch(()=>{}),interval);
  timer.unref?.();
  return {dispatch,stop:()=>clearInterval(timer)};
}
