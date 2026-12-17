import {validSubscription} from './scheduler.js';
export function createTeamPush(db,config,send) {
  let provider;
  async function dispatch(userIds,payload) {
    if(!send&&!(config.vapidPublicKey&&config.vapidPrivateKey&&config.vapidSubject)) return;
    const ids=[...new Set(userIds)];
    for(const id of ids) {
      const privateMode=!!db.prepare('SELECT 1 FROM workspaces WHERE bootstrap_completed=1 LIMIT 1').get();
      if(privateMode && !db.prepare(`SELECT 1 FROM workspace_memberships WHERE user_id=? AND status='active'`).get(id)) continue;
      const devices=privateMode ? db.prepare(`SELECT p.* FROM push_devices p JOIN devices d ON d.id=p.device_id AND d.user_id=p.user_id WHERE p.user_id=? AND d.status='active'`).all(id) : db.prepare('SELECT * FROM push_devices WHERE user_id=?').all(id);
      for(const device of devices) {
        const sub=JSON.parse(device.subscription_json);
        if(!validSubscription(sub)) continue;
        try {
          if(send) await send(sub,payload);
          else {
            provider ||= (await import('web-push')).default;
            await provider.sendNotification(sub,JSON.stringify(payload),{vapidDetails:{subject:config.vapidSubject,publicKey:config.vapidPublicKey,privateKey:config.vapidPrivateKey},TTL:86400,urgency:'high',timeout:5000});
          }
        } catch(e) {
          if([404,410].includes(e.statusCode)) db.prepare('DELETE FROM push_devices WHERE id=? AND subscription_json=? AND user_id=?').run(device.id,device.subscription_json,id);
        }
      }
    }
  }
  return dispatch;
}
