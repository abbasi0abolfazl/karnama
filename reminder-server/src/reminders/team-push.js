import {createPushSender} from './push.js';

// Legacy team delegation push. Shares the sender (device-active guard,
// 404/410 cleanup, loud partial-VAPID warning) with V5 notifications.
export function createTeamPush(db,config,send) {
  const sender=createPushSender(db,config,{send});
  async function dispatch(userIds,payload) {
    if(!sender.configured) { sender.warnPartialOnce(); return; }
    for(const id of [...new Set(userIds)]) {
      await sender.sendToUser(id,payload,{options:{TTL:86400}});
    }
  }
  return dispatch;
}
