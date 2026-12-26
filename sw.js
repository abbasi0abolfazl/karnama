const C = 'karnama-v149-mcp-account-access';
const FILES = ['./', './v5.html', './v5-app.js', './picker.js', './picker.css', './qr.js', './core.js', './manifest.json', './icon-192.png', './icon-512.png', './icon-maskable.png', './logo-karnama.png', './index.html', './core.js?v=114', './memory.js?v=114', './behavior.js?v=114', './study.js?v=114', './graph.js?v=114', './decision.js?v=114', './clarify.js?v=114', './team.js?v=114', './views.js?v=114', './style.css?v=114', './manifest.json?v=114', './icon-192.png?v=114', './icon-512.png?v=114', './icon-maskable.png?v=114', './logo-karnama.png?v=114'];
const PUBLIC_ASSET_PATHS = new Set(['/', '/v5.html', '/v5-app.js', '/picker.js', '/picker.css', '/qr.js', '/index.html', '/core.js', '/memory.js', '/behavior.js', '/study.js', '/graph.js', '/decision.js', '/clarify.js', '/team.js', '/views.js', '/style.css', '/manifest.json', '/icon-192.png', '/icon-512.png', '/icon-maskable.png', '/logo-karnama.png']);
self.addEventListener('install', e => {
  e.waitUntil(caches.open(C).then(c => Promise.all(FILES.map(f => c.add(f).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('karnama-') && x !== C && x !== 'karnama-push-v1').map(x => caches.delete(x)))).then(() => self.clients.claim()));
});
function isApiRequest(url, request) {
  if (request.headers && typeof request.headers.has === 'function' && request.headers.has('Authorization')) return true;
  const p = url.pathname;
  return p === '/mcp' || p.startsWith('/mcp/') || ['/authorize','/token','/register','/revoke'].includes(p) || p.startsWith('/.well-known/oauth-') || p.startsWith('/api/') || p.startsWith('/team/') || p === '/team' || p.startsWith('/calendar/') || p === '/calendar' || p.startsWith('/workspace/') || p === '/workspace' || p.startsWith('/site/') || p === '/site' || p.startsWith('/ai/') || p === '/schedule' || p === '/key' || p === '/health' || p === '/ready';
}
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  const same = url.origin === location.origin;
  if (!same || isApiRequest(url, e.request)) return;
  // Cache key is the clean pathname only: query strings (e.g. legacy
  // invite links) must never create distinct cached entries, and
  // fragments never reach the worker at all.
  const cleanUrl = url.origin + url.pathname;
  const req = new Request(cleanUrl, {cache: 'reload', mode: 'same-origin'});
  e.respondWith(
    fetch(req).then(r => {
      if (r && r.ok && same && PUBLIC_ASSET_PATHS.has(url.pathname)) { const cp = r.clone(); caches.open(C).then(c => c.put(cleanUrl, cp)); }
      return r;
    }).catch(() => caches.match(cleanUrl).then(r => {
      if (r) return r;
      if (e.request.mode === 'navigate') return caches.match('./v5.html').then(r => r || caches.match('./'));
      return Response.error();
    }))
  );
});
self.addEventListener('push', event => event.waitUntil(showReminder(event)));

// The push service rotated/expired this subscription: resubscribe with
// the same application server key and re-register server-side so the
// user+device row keeps pointing at a live endpoint. Registration needs
// the session CSRF token, fetched same-origin from /workspace/status.
// If anything fails here, the app re-registers the current subscription
// on next open (syncPushSubscription in v5-app.js).
self.addEventListener('pushsubscriptionchange', event => {
  event.waitUntil((async () => {
    try {
      const key = event.oldSubscription?.options?.applicationServerKey;
      const subscription = event.newSubscription
        || await self.registration.pushManager.subscribe({
          userVisibleOnly: true,
          ...(key ? {applicationServerKey: key} : {}),
        });
      if (!subscription) return;
      const statusRes = await fetch(new URL('./workspace/status', self.registration.scope), {credentials: 'same-origin'});
      const status = await statusRes.json().catch(() => ({}));
      if (!status.authenticated || !status.csrfToken) return;
      await fetch(new URL('./api/v5/notifications/subscription', self.registration.scope), {
        method: 'POST',
        credentials: 'same-origin',
        headers: {'Content-Type': 'application/json', 'X-CSRF-Token': status.csrfToken},
        body: JSON.stringify({subscription: subscription.toJSON ? subscription.toJSON() : subscription}),
      });
    } catch {}
  })());
});

async function showDelegationNotification(data) {
  let title;
  let body;
  if (data.type === 'delegation') {
    title = `کار جدید از طرف ${data.fromName || 'هم‌تیمی'}`;
  } else if (data.type === 'delegation-reschedule') {
    title = `پیشنهاد تغییر زمان از طرف ${data.toName || 'هم‌تیمی'}`;
  } else if (data.type === 'delegation-done') {
    title = `انجام کار توسط ${data.toName || 'هم‌تیمی'}`;
  } else if (data.type === 'delegation-updated') {
    title = 'به‌روزرسانی کار تیمی';
  } else if (data.type === 'delegation-deleted') {
    title = 'لغو کار تیمی';
  } else if (data.type === 'team-joined') {
    title = 'عضو جدید در تیم';
    const member = data.memberName || 'هم‌تیمی';
    body = data.teamName
      ? `${member} به تیم ${data.teamName} پیوست`
      : `${member} به تیم پیوست`;
  } else {
    return;
  }
  if (body === undefined) {
    body = data.teamName
      ? `${data.title || ''} · تیم ${data.teamName}`
      : (data.title || '');
  }
  await self.registration.showNotification(title, {
    body,
    icon: new URL('./icon-192.png', self.registration.scope).href,
    tag: data.type === 'team-joined'
      ? `karnama-team-joined-${data.teamId || 'team'}-${data.memberId || data.memberName || 'member'}`
      : `karnama-${data.type}-${data.id || 'item'}`,
    data: {
      page: new URL('./index.html', self.registration.scope).href,
      type: data.type,
      id: data.id || data.teamId,
    },
  });
  if (self.clients?.matchAll) {
    try {
      const windows = await self.clients.matchAll({type:'window', includeUncontrolled:true});
      for (const client of windows) {
        if (client.url.startsWith(self.registration.scope)) {
          client.postMessage({type:'team-sync', delegationType:data.type, id:data.id || data.teamId});
        }
      }
    } catch {}
  }
}

async function showV5Notification(data) {
  let title;
  let body;
  let tag;
  if (data.type === 'v5-assignment') {
    title = 'کار جدید در صندوق دریافتی';
    body = data.workspaceName ? `${data.title || ''} · ${data.workspaceName}` : (data.title || '');
    tag = `karnama-v5-assignment-${data.taskId || 'task'}`;
  } else if (data.type === 'v5-reminder') {
    title = data.title || 'یادآور کارنما';
    body = data.kind === 'habit' ? 'یادآور عادت' : 'یادآور کار';
    tag = `karnama-v5-reminder-${data.kind || 'task'}-${data.taskId || data.habitId || 'item'}`;
  } else if (data.type === 'v5-test') {
    title = data.title || 'اعلان آزمایشی کارنما';
    body = 'اعلان‌های کارنما روی این دستگاه فعال‌اند.';
    tag = 'karnama-v5-test';
  } else {
    return;
  }
  // V5 notifications open the V5 app root (never /legacy), deep-linked
  // via a fragment the app understands (#view=tasks&tab=inbox etc.).
  const page = new URL(data.url || './#view=today', self.registration.scope).href;
  await self.registration.showNotification(title, {
    body,
    icon: new URL('./icon-192.png', self.registration.scope).href,
    tag,
    data: {page, type: data.type, id: data.taskId || data.habitId || null, url: data.url || null},
  });
  if (self.clients?.matchAll) {
    try {
      const windows = await self.clients.matchAll({type: 'window', includeUncontrolled: true});
      for (const client of windows) {
        if (client.url.startsWith(self.registration.scope)) {
          client.postMessage({type: 'karnama-push', pushType: data.type, id: data.taskId || data.habitId || null});
        }
      }
    } catch {}
  }
}

async function showReminder(event) {
  let data;
  try { data = event.data?.json() || {}; } catch { return; }
  if (data.type === 'v5-assignment' || data.type === 'v5-reminder' || data.type === 'v5-test') {
    return showV5Notification(data);
  }
  if (data.type === 'delegation' || data.type === 'delegation-reschedule' || data.type === 'delegation-done' || data.type === 'delegation-updated' || data.type === 'delegation-deleted' || data.type === 'team-joined') {
    return showDelegationNotification(data);
  }
  const {due, minutes:stage} = data;
  if (!Number.isSafeInteger(due) || due <= Date.now()) return;
  const minutes = stage === 5 || stage === 15 ? stage : Math.ceil((due - Date.now()) / 60_000);
  const label = new Intl.NumberFormat('fa-IR').format(minutes);
  const receipt = {due, minutes:stage, at:Date.now(), displayed:false};
  const cache = await caches.open('karnama-push-v1');
  let titles;
  try {
    const cached = await cache.match(new URL('./__push-titles', self.registration.scope));
    titles = cached && (await cached.json())[due];
  } catch {}
  // A rescheduled, completed or deleted task can still have a push in flight.
  if (!Array.isArray(titles) || !titles.length) return;
  try {
    await Promise.all(titles.map((title, index) => self.registration.showNotification(title, {
      body: `${label} دقیقه تا زمان انجام کار`,
      icon: new URL('./icon-192.png', self.registration.scope).href,
      tag: `karnama-upcoming-${due}-${stage || 'legacy'}-${index}`,
      data: {page: new URL('./index.html', self.registration.scope).href},
    })));
    receipt.displayed = true;
  } catch (error) {
    receipt.error = error.name;
  }
  await cache.put(new URL('./__push-receipt', self.registration.scope), Response.json(receipt));
}
self.addEventListener('notificationclick', event => {
  const data = event.notification.data || {};
  const page = data.page;
  if (!page) return;
  event.notification.close();
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({type:'window', includeUncontrolled:true});
    const existing = windows.find(client => client.url.startsWith(self.registration.scope));
    if (existing) {
      if (typeof data.type === 'string' && (data.type.startsWith('delegation') || data.type === 'team-joined')) {
        try { existing.postMessage({type:'team-sync', delegationType:data.type, id:data.id}); } catch {}
      } else if (typeof data.type === 'string' && data.type.startsWith('v5-')) {
        // Deep-link the already-open V5 app instead of just focusing it.
        try { existing.postMessage({type:'karnama-navigate', url:data.url || null, page}); } catch {}
        if (typeof existing.navigate === 'function') {
          try { await existing.navigate(page); } catch {}
        }
      }
      await existing.focus();
    } else {
      await self.clients.openWindow(page);
    }
  })());
});
