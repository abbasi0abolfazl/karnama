// Shared Web Push plumbing: VAPID configuration state, subscription
// validation, and the injectable sender used by the legacy scheduler,
// legacy team push, V5 notifications and the settings test button.
//
// VAPID is a trio (public key, private key, subject). A partial trio is
// a misconfiguration and must fail loud (503 on the key endpoints,
// startup/dispatch warnings, "not configured" in Settings) instead of
// silently swallowing every notification. No trio at all simply means
// the feature is off; Settings still reports it as not configured.
export function vapidStatus(config = {}) {
  const present = {
    VAPID_PUBLIC_KEY: Boolean(String(config.vapidPublicKey || '').trim()),
    VAPID_PRIVATE_KEY: Boolean(String(config.vapidPrivateKey || '').trim()),
    VAPID_SUBJECT: Boolean(String(config.vapidSubject || '').trim()),
  };
  const missing = Object.keys(present).filter(k => !present[k]);
  return {
    configured: missing.length === 0,
    partial: missing.length > 0 && missing.length < 3,
    missing,
  };
}

export function vapidWarning(config = {}) {
  const status = vapidStatus(config);
  if (!status.partial) return null;
  return `Web Push is partially configured: missing ${status.missing.join(', ')}. `
    + 'Notifications are DISABLED until all of VAPID_PUBLIC_KEY, '
    + 'VAPID_PRIVATE_KEY and VAPID_SUBJECT are set (keep the same key pair '
    + 'across deployments) and the server is restarted.';
}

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

// send: injectable/mockable transport (subscription, payload, options)
// => Promise<{statusCode?}>; throws an error with .statusCode on HTTP
// failure, exactly like web-push. When omitted, the real web-push
// library is loaded lazily and only used when the VAPID trio is complete.
export function createPushSender(db, config = {}, {send, logger = console} = {}) {
  const status = vapidStatus(config);
  const configured = Boolean(send) || status.configured;
  let provider = null;
  let warnedPartial = false;

  function warnPartialOnce() {
    if (warnedPartial || send) return;
    const warning = vapidWarning(config);
    if (warning) {
      warnedPartial = true;
      logger.warn(`[karnama] ${warning}`);
    }
  }

  async function sendRaw(subscription, payload, options = {}) {
    if (send) return send(subscription, payload, options);
    if (!status.configured) {
      warnPartialOnce();
      const err = new Error('push_not_configured');
      err.code = 'push_not_configured';
      throw err;
    }
    provider ||= (await import('web-push')).default;
    return provider.sendNotification(subscription, JSON.stringify(payload), {
      vapidDetails: {
        subject: config.vapidSubject,
        publicKey: config.vapidPublicKey,
        privateKey: config.vapidPrivateKey,
      },
      TTL: 3600,
      urgency: 'high',
      timeout: 5000,
      ...options,
    });
  }

  // Subscription rows for a user. Once the workspace is bootstrapped a
  // subscription only counts while its device is still active (revoking
  // a device stops its pushes immediately); pre-bootstrap legacy rows
  // have no device and keep working.
  function devicesForUser(userId, deviceId = null) {
    const bootstrapped = db.prepare(
      'SELECT 1 FROM workspaces WHERE bootstrap_completed = 1 LIMIT 1',
    ).get();
    let rows = bootstrapped
      ? db.prepare(`SELECT p.* FROM push_devices p
          JOIN devices d ON d.id = p.device_id AND d.user_id = p.user_id
          WHERE p.user_id = ? AND d.status = 'active'`).all(userId)
      : db.prepare('SELECT * FROM push_devices WHERE user_id = ?').all(userId);
    if (deviceId) rows = rows.filter(r => r.device_id === deviceId);
    return rows;
  }

  // Send one payload to every (optionally: one device's) subscription of
  // a user. Dead subscriptions (404/410 from the push service) are
  // deleted. Never throws for per-device failures; the caller decides
  // retry/drop from the returned counts.
  async function sendToUser(userId, payload, {deviceId = null, options = {}} = {}) {
    const result = {configured, devices: 0, sent: 0, gone: 0, failed: 0, errors: []};
    if (!configured) {
      warnPartialOnce();
      return result;
    }
    // A removed-from-every-workspace user receives nothing (same guard
    // the legacy team push has always applied).
    const bootstrapped = db.prepare(
      'SELECT 1 FROM workspaces WHERE bootstrap_completed = 1 LIMIT 1',
    ).get();
    if (bootstrapped && !db.prepare(
      "SELECT 1 FROM workspace_memberships WHERE user_id = ? AND status = 'active'",
    ).get(userId) && !db.prepare(
      'SELECT 1 FROM workspaces WHERE owner_user_id = ? LIMIT 1',
    ).get(userId)) {
      return result;
    }
    for (const device of devicesForUser(userId, deviceId)) {
      let subscription;
      try { subscription = JSON.parse(device.subscription_json); } catch { continue; }
      if (!validSubscription(subscription)) continue;
      result.devices += 1;
      try {
        await sendRaw(subscription, payload, options);
        result.sent += 1;
      } catch (err) {
        if ([404, 410].includes(err?.statusCode)) {
          db.prepare('DELETE FROM push_devices WHERE id = ? AND subscription_json = ? AND user_id = ?')
            .run(device.id, device.subscription_json, userId);
          result.gone += 1;
        } else {
          result.failed += 1;
          result.errors.push(err?.statusCode ? `http_${err.statusCode}` : String(err?.code || err?.message || 'send_failed'));
        }
      }
    }
    return result;
  }

  return {configured, vapid: status, sendRaw, sendToUser, devicesForUser, warnPartialOnce};
}
