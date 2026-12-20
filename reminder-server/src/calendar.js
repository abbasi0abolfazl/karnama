import {createHash, randomUUID} from 'node:crypto';
import {parseValidDate, parseValidTime, DELEGATION_SELECT, formatDelegation} from './team-contract.js';
const CALENDAR_SCOPE = 'openid email https://www.googleapis.com/auth/calendar.app.created';
const CALENDAR_DEFAULT_NAME = 'chika';
const CALENDAR_DEFAULT_TZ = 'Asia/Tehran';
const CALENDAR_DONE_COLOR_ID = '8';
const GOOGLE_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const GOOGLE_REVOKE_URL = 'https://oauth2.googleapis.com/revoke';
const GOOGLE_USERINFO_URL = 'https://www.googleapis.com/oauth2/v3/userinfo';
const GOOGLE_CALENDAR_API = 'https://www.googleapis.com/calendar/v3';

function toBase64Url(bytes) {
  let bin = '';
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  for (let i = 0; i < view.length; i++) bin += String.fromCharCode(view[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(str) {
  const padded = String(str || '').replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(String(str || '').length / 4) * 4, '=');
  const bin = atob(padded);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function calendarSecretSource(env) {
  const secret = env?.CALENDAR_ENCRYPTION_KEY;
  if (!secret || typeof secret !== 'string' || !secret.trim()) {
    throw new Error('calendar_secret_missing');
  }
  return secret.trim();
}

async function importCalendarAesKey(env) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(calendarSecretSource(env)));
  return crypto.subtle.importKey('raw', digest, 'AES-GCM', false, ['encrypt', 'decrypt']);
}

async function importCalendarHmacKey(env) {
  const secret = String(env.GOOGLE_STATE_SECRET);
  const raw = new TextEncoder().encode(secret);
  return crypto.subtle.importKey('raw', raw, {name: 'HMAC', hash: 'SHA-256'}, false, ['sign', 'verify']);
}

async function encryptCalendarSecret(plain, env) {
  const key = await importCalendarAesKey(env);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt({name: 'AES-GCM', iv}, key, new TextEncoder().encode(String(plain || '')));
  return `v1:${toBase64Url(iv)}:${toBase64Url(encrypted)}`;
}

async function decryptCalendarSecret(cipher, env) {
  const parts = String(cipher || '').split(':');
  if (parts.length !== 3 || parts[0] !== 'v1') throw new Error('invalid_cipher');
  const key = await importCalendarAesKey(env);
  const iv = fromBase64Url(parts[1]);
  const data = fromBase64Url(parts[2]);
  const decrypted = await crypto.subtle.decrypt({name: 'AES-GCM', iv}, key, data);
  return new TextDecoder().decode(decrypted);
}

async function signOAuthState(payload, env) {
  const encoded = toBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const key = await importCalendarHmacKey(env);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(encoded));
  return `${encoded}.${toBase64Url(sig)}`;
}

async function verifyOAuthState(token, env) {
  const parts = String(token || '').split('.');
  if (parts.length !== 2) return null;
  const key = await importCalendarHmacKey(env);
  const ok = await crypto.subtle.verify('HMAC', key, fromBase64Url(parts[1]), new TextEncoder().encode(parts[0]));
  if (!ok) return null;
  try {
    const parsed = JSON.parse(new TextDecoder().decode(fromBase64Url(parts[0])));
    if (!parsed || typeof parsed.userId !== 'string' || !Number.isFinite(parsed.exp) || parsed.exp < Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function safeCalendarReturnUrl(rawUrl, appOrigin) {
  const base = String(appOrigin || '').replace(/\/+$/g, '');
  if (!base) return '/';
  const fallback = `${base}/`;
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return fallback;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.origin !== base) return fallback;
    parsed.searchParams.delete('gcal');
    parsed.searchParams.delete('reason');
    return parsed.href;
  } catch {
    return fallback;
  }
}

function redirectCalendarResult(returnUrl, status, reason = '') {
  const target = new URL(returnUrl);
  target.searchParams.set('gcal', status);
  if (reason) target.searchParams.set('reason', reason);
  return new Response(null, {status: 302, headers: {Location: target.href, 'Cache-Control': 'no-store'}});
}

function safeTimeZone(tz) {
  if (typeof tz !== 'string' || !tz.trim()) return CALENDAR_DEFAULT_TZ;
  try {
    new Intl.DateTimeFormat('en-US', {timeZone: tz.trim()});
    return tz.trim();
  } catch {
    return CALENDAR_DEFAULT_TZ;
  }
}

function todayInTimeZone(timeZone = CALENDAR_DEFAULT_TZ) {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: safeTimeZone(timeZone),
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date());
    const map = Object.fromEntries(parts.map(p => [p.type, p.value]));
    return `${map.year}-${map.month}-${map.day}`;
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

function addDaysToIso(dateStr, deltaDays) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const pad = n => String(n).padStart(2, '0');
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}

function addMinutesToLocalIso(dateStr, timeStr, minutes, offset) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm] = timeStr.split(':').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, hh, mm + minutes, 0));
  const pad = n => String(n).padStart(2, '0');
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}T${pad(dt.getUTCHours())}:${pad(dt.getUTCMinutes())}:00${offset}`;
}

function calendarRecurrenceRule(rep, until) {
  const freq = rep === 'هر روز' || rep === 'هر چند ساعت' ? 'DAILY'
    : rep === 'هر هفته' ? 'WEEKLY'
    : rep === 'هر ماه' ? 'MONTHLY'
    : '';
  if (!freq) return undefined;
  let rule = `RRULE:FREQ=${freq}`;
  if (typeof until === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(until)) {
    rule += `;UNTIL=${until.replace(/-/g, '')}T235959Z`;
  }
  return [rule];
}

function buildGoogleEventResource(item, timeZone = CALENDAR_DEFAULT_TZ) {
  const tz = safeTimeZone(timeZone);
  const date = parseValidDate(item.date);
  if (!date.ok || !date.value) return null;
  const parsedTime = parseValidTime(item.time);
  if (!parsedTime.ok) return null;
  const timeVal = parsedTime.value;
  const done = !item.rep && Boolean(item.done || item.status === 'done');
  const title = String(item.title || '').trim();
  if (!title) return null;

  const summary = `${done ? '✓ ' : ''}${title}`.slice(0, 500);
  const descLines = [];
  if (item.sourceKind === 'delegated') {
    if (item.fromName) descLines.push(`از طرف: ${item.fromName}`);
    if (item.teamName) descLines.push(`تیم: ${item.teamName}`);
  }
  if (item.projectName) descLines.push(`پروژه: ${item.projectName}`);
  const cleanNote = String(item.note || '').trim();
  if (cleanNote && cleanNote !== title) descLines.push(cleanNote);
  if (descLines.length) descLines.push('');
  descLines.push(item.sourceLabel || 'ثبت‌شده در chika');

  let start;
  let end;
  if (timeVal) {
    const durationMin = Number.isSafeInteger(item.durationMin) && item.durationMin >= 5 && item.durationMin <= 720
      ? item.durationMin : 30;
    const offset = '';
    start = {dateTime: `${date.value}T${timeVal}:00${offset}`, timeZone: tz};
    end = {dateTime: addMinutesToLocalIso(date.value, timeVal, durationMin, offset), timeZone: tz};
  } else {
    start = {date: date.value};
    end = {date: addDaysToIso(date.value, 1)};
  }

  const event = {
    summary,
    description: descLines.join('\n').slice(0, 3000),
    start,
    end,
    // Timed tasks get explicit reminders, independent of calendar defaults.
    // An all-day task has no chosen reminder time; do not invent one.
    reminders: {
      useDefault: false,
      overrides: !item.noReminders && timeVal && (!done || item.rep || item.recurrenceRule)
        ? [{method: 'popup', minutes: 15}, {method: 'popup', minutes: 5}] : [],
    },
    extendedProperties: {
      private: {
        chikaSourceKind: String(item.sourceKind || 'personal'),
        chikaSourceId: String(item.sourceId),
      },
    },
  };
  if (done) event.colorId = CALENDAR_DONE_COLOR_ID;
  const recurrence = item.recurrenceRule
    ? [item.recurrenceRule]
    : calendarRecurrenceRule(item.rep, item.until);
  event.recurrence = recurrence || [];
  return event;
}


// V5 block recurrence ('روزانه' | 'هفتگی' | 'سفارشی' + Saturday-first
// weekdays) as an RRULE for the dedicated Google calendar.
const BYDAY = ['SA', 'SU', 'MO', 'TU', 'WE', 'TH', 'FR'];
function v5BlockRecurrenceRule(block) {
  if (block.recurrence === 'روزانه') return 'RRULE:FREQ=DAILY';
  if (block.recurrence === 'هفتگی') return 'RRULE:FREQ=WEEKLY';
  if (block.recurrence === 'سفارشی') {
    let days = [];
    try { days = JSON.parse(block.weekdays_json || '[]'); } catch { days = []; }
    const byday = [...new Set(days.map(Number).filter(i => i >= 0 && i <= 6))]
      .sort((a, b) => a - b).map(i => BYDAY[i]);
    if (byday.length) return `RRULE:FREQ=WEEKLY;BYDAY=${byday.join(',')}`;
  }
  return null;
}
const minutesToHHMM = min => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

// Only this process writes the local connection/map. Serialise provider work per user;
// Google requests are bounded and no absence from a browser snapshot implies deletion.
export function createCalendarService({db, config, fetchImpl = fetch}) {
  const env = {
    APP_ORIGIN: config.appOrigin, GOOGLE_CLIENT_ID: config.googleClientId,
    GOOGLE_CLIENT_SECRET: config.googleClientSecret, GOOGLE_STATE_SECRET: config.googleStateSecret,
    CALENDAR_ENCRYPTION_KEY: config.calendarEncryptionKey,
  };
  // A malformed APP_ORIGIN must never crash startup: calendar is disabled
  // with a clear configError until the operator fixes the origin.
  let originValid = config.appOriginValid !== false;
  let redirectUri = null;
  if (originValid) {
    try {
      redirectUri = new URL('/calendar/google/callback', env.APP_ORIGIN).href;
    } catch {
      originValid = false;
    }
  }
  const googleConfigured = Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
    && (env.GOOGLE_STATE_SECRET || '').length >= 32 && (env.CALENDAR_ENCRYPTION_KEY || '').length >= 32);
  const configured = googleConfigured && originValid;
  const configError = configured ? null
    : (!originValid ? 'app_origin_invalid' : 'google_config_missing');
  const connection = id => db.prepare('SELECT * FROM calendar_connections WHERE user_id=?').get(id);
  const canSync = id => !db.prepare('SELECT 1 FROM workspaces WHERE bootstrap_completed=1 LIMIT 1').get() || !!db.prepare(`SELECT 1 FROM workspace_memberships WHERE user_id=? AND status='active'`).get(id);
  const active = new Set();
  const json = (status,data) => Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
  const google = async (url, options={}) => {
    const res = await fetchImpl(url, {...options, redirect:'error', signal:AbortSignal.timeout(7000)});
    return {ok:res.ok,status:res.status,data:await res.json().catch(()=>({}))};
  };
  const tokenRequest = (params) => google(GOOGLE_TOKEN_URL,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams(params).toString()});
  const markError = (id,error) => db.prepare('UPDATE calendar_connections SET last_error=?, updated_at=? WHERE user_id=?').run(error,new Date().toISOString(),id);
  const providerError = (code) => Object.assign(new Error(code),{calendarCode:code});

  async function access(conn, force=false) {
    if (!force && conn.access_token && Date.parse(conn.access_expires_at)-Date.now()>60_000)
      return decryptCalendarSecret(conn.access_token,env);
    const res=await tokenRequest({client_id:env.GOOGLE_CLIENT_ID,client_secret:env.GOOGLE_CLIENT_SECRET,refresh_token:await decryptCalendarSecret(conn.refresh_token,env),grant_type:'refresh_token'});
    if (!res.ok || !res.data.access_token) throw providerError(res.data.error==='invalid_grant'?'google_revoked':'token_refresh_failed');
    conn.access_token=await encryptCalendarSecret(res.data.access_token,env);
    conn.access_expires_at=new Date(Date.now()+Math.max(60,Number(res.data.expires_in)||3600)*1000).toISOString();
    db.prepare('UPDATE calendar_connections SET access_token=?,access_expires_at=?,updated_at=? WHERE user_id=?').run(conn.access_token,conn.access_expires_at,new Date().toISOString(),conn.user_id);
    return res.data.access_token;
  }
  async function call(conn, path, method='GET', body) {
    const run = async force => google(GOOGLE_CALENDAR_API+path,{method,headers:{Authorization:'Bearer '+await access(conn,force),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
    let r=await run(false);
    if (r.status===401) r=await run(true);
    if (r.status===401) throw providerError('google_revoked');
    return r;
  }
  async function ensureCalendar(conn) {
    if (conn.calendar_id) return conn.calendar_id;
    // Do not adopt a calendar by name: only use calendars created for this connection.
    const r=await call(conn,'/calendars','POST',{summary:'chika',timeZone:safeTimeZone(conn.sync_timezone)});
    if (!r.ok || typeof r.data.id!=='string') throw providerError('calendar_create_failed');
    conn.calendar_id=r.data.id;
    db.prepare('UPDATE calendar_connections SET calendar_id=?,updated_at=? WHERE user_id=?').run(conn.calendar_id,new Date().toISOString(),conn.user_id);
    return conn.calendar_id;
  }
  const digest = value=>createHash('sha256').update(value).digest('hex');
  async function upsert(conn,item) {
    const resource=buildGoogleEventResource(item,conn.sync_timezone);
    if (!resource) return 'skipped';
    const hash=digest(JSON.stringify(resource)), calId=await ensureCalendar(conn);
    const sourceId=String(item.sourceId);
    const mapping=db.prepare('SELECT * FROM calendar_event_map WHERE user_id=? AND source_kind=? AND source_id=?').get(conn.user_id,item.sourceKind,sourceId);
    if (mapping?.google_calendar_id===calId && mapping.payload_hash===hash) return 'unchanged';
    const base='/calendars/'+encodeURIComponent(calId)+'/events';
    const stableId=digest(JSON.stringify([conn.user_id,item.sourceKind,sourceId]));
    const eventId=mapping?.google_calendar_id===calId?mapping.google_event_id:stableId;
    let r;
    if (mapping?.google_calendar_id===calId) {
      r=await call(conn,base+'/'+encodeURIComponent(eventId),'PATCH',resource);
      if (!r.ok && ![404,410].includes(r.status)) throw providerError('event_patch_'+r.status);
    }
    if (!r?.ok) {
      // Stable IDs deduplicate a retry after an insert succeeded but its response was lost.
      r=await call(conn,base,'POST',{...resource,id:stableId});
      if (r.status===409) r=await call(conn,base+'/'+stableId,'PATCH',resource);
      if (!r.ok || !r.data.id) throw providerError('event_create_'+r.status);
    }
    const now=new Date().toISOString();
    db.prepare('INSERT INTO calendar_event_map (id,user_id,source_kind,source_id,google_calendar_id,google_event_id,payload_hash,updated_at) VALUES (?,?,?,?,?,?,?,?) ON CONFLICT(user_id,source_kind,source_id) DO UPDATE SET google_calendar_id=excluded.google_calendar_id,google_event_id=excluded.google_event_id,payload_hash=excluded.payload_hash,updated_at=excluded.updated_at').run(randomUUID(),conn.user_id,item.sourceKind,sourceId,calId,r.data.id||eventId,hash,now);
    return mapping?'updated':'created';
  }
  async function deleteMapped(conn, sourceKind, id) {
    const mapping=db.prepare('SELECT * FROM calendar_event_map WHERE user_id=? AND source_kind=? AND source_id=?').get(conn.user_id,sourceKind,id);
    if (!mapping) return false;
    const r=await call(conn,'/calendars/'+encodeURIComponent(mapping.google_calendar_id)+'/events/'+encodeURIComponent(mapping.google_event_id),'DELETE');
    if (!r.ok && ![404,410].includes(r.status)) throw providerError('event_delete_'+r.status);
    db.prepare('DELETE FROM calendar_event_map WHERE id=?').run(mapping.id);
    return true;
  }
  const deleteDelegated = (conn, id) => deleteMapped(conn, 'delegated', id);
  // One-way Karnama -> Google sync of the caller's own V5 time blocks
  // (personal and shared blocks they created) into the dedicated
  // calendar. Server-owned rows, so reconciliation is safe: edits patch
  // the mapped event, deletions propagate, and an unchanged payload hash
  // (e.g. after reconnecting the same Google account) creates nothing.
  async function syncV5Blocks(conn) {
    let synced=0, deleted=0;
    const rows=db.prepare(
      `SELECT b.*, p.name AS project_name FROM time_blocks b
       LEFT JOIN projects p ON p.id=b.project_id AND p.deleted_at IS NULL
       WHERE b.owner_id=? AND b.deleted_at IS NULL AND b.date IS NOT NULL
       ORDER BY b.date, b.start_min`,
    ).all(conn.user_id);
    for (const block of rows) {
      const action=await upsert(conn,{
        sourceKind:'v5block', sourceId:block.id, title:block.title, date:block.date,
        time:minutesToHHMM(block.start_min),
        durationMin:Math.max(5, Math.min(720, block.end_min - block.start_min)),
        recurrenceRule:v5BlockRecurrenceRule(block),
        projectName:block.project_name || null,
        note:block.visibility==='shared' ? 'بلوک مشترک کارنامه' : 'بلوک زمانی کارنامه',
        sourceLabel:'ثبت‌شده در کارنامه', noReminders:true,
      });
      if (['created','updated'].includes(action)) synced++;
    }
    const removed=db.prepare(
      `SELECT m.source_id FROM calendar_event_map m
       LEFT JOIN time_blocks b ON b.id=m.source_id AND b.owner_id=m.user_id
         AND b.deleted_at IS NULL AND b.date IS NOT NULL
       WHERE m.user_id=? AND m.source_kind='v5block' AND b.id IS NULL`,
    ).all(conn.user_id);
    for (const row of removed) if (await deleteMapped(conn,'v5block',row.source_id)) deleted++;
    return {synced,deleted};
  }
  async function syncDelegated(conn) {
    let synced=0, deleted=0;
    const today=todayInTimeZone(conn.sync_timezone);
    const rows=db.prepare(DELEGATION_SELECT+' WHERE dt.to_user_id=? AND dt.date>=? ORDER BY dt.date').all(conn.user_id,today);
    for (const row of rows) {
      const d=formatDelegation(row);
      const action=await upsert(conn,{...d,sourceKind:'delegated',sourceId:d.id,done:d.status==='done'});
      if (['created','updated'].includes(action)) synced++;
    }
    // Server-owned delegations can be safely reconciled. Personal tasks cannot.
    const removed=db.prepare("SELECT m.source_id FROM calendar_event_map m LEFT JOIN delegated_tasks d ON d.id=m.source_id AND d.to_user_id=m.user_id WHERE m.user_id=? AND m.source_kind='delegated' AND (d.id IS NULL OR d.date IS NULL)").all(conn.user_id);
    for (const row of removed) if (await deleteDelegated(conn,row.source_id)) deleted++;
    return {synced,deleted};
  }
  const locked=async(id,fn)=>{
    if(active.has(id)) return json(409,{error:'calendar_sync_in_progress'});
    active.add(id);
    try {return await fn();}
    catch(e) {
      const code=e.calendarCode||'calendar_provider_failed';
      markError(id,code);
      return json(code==='google_revoked'?401:502,{error:code,lastError:code});
    } finally {active.delete(id);}
  };
  async function callback(url) {
    if (!configured) {
      if (!originValid) return json(503,{error:'calendar_not_configured',configError});
      return redirectCalendarResult(safeCalendarReturnUrl(null,env.APP_ORIGIN),'error','calendar_not_configured');
    }
    const fallback=safeCalendarReturnUrl(null,env.APP_ORIGIN);
    let state;
    try {state=await verifyOAuthState(url.searchParams.get('state'),env);} catch {}
    if (!state || !state.nonce || !db.prepare('SELECT 1 FROM users WHERE id=? AND disabled_at IS NULL').get(state.userId) || !canSync(state.userId)) return redirectCalendarResult(fallback,'error','invalid_oauth_callback');
    const returnUrl=safeCalendarReturnUrl(state.returnUrl,env.APP_ORIGIN);
    // Atomic single-use state, only after signature verification.
    const consumed=db.prepare('DELETE FROM calendar_oauth_states WHERE nonce=? AND user_id=? AND expires_at>=?').run(state.nonce,state.userId,Date.now());
    if (!consumed.changes) return redirectCalendarResult(returnUrl,'error','invalid_oauth_callback');
    if (url.searchParams.get('error')==='access_denied') return redirectCalendarResult(returnUrl,'cancelled');
    if (!url.searchParams.get('code') || active.has(state.userId)) return redirectCalendarResult(returnUrl,'error','invalid_oauth_callback');
    active.add(state.userId);
    try {
      const token=await tokenRequest({code:url.searchParams.get('code'),client_id:env.GOOGLE_CLIENT_ID,client_secret:env.GOOGLE_CLIENT_SECRET,redirect_uri:redirectUri,grant_type:'authorization_code'});
      if (!token.ok || !token.data.access_token || !token.data.refresh_token) return redirectCalendarResult(returnUrl,'error','token_exchange_failed');
      const info=await google(GOOGLE_USERINFO_URL,{headers:{Authorization:'Bearer '+token.data.access_token}});
      if (!info.ok || typeof info.data.email!=='string') return redirectCalendarResult(returnUrl,'error','google_identity_failed');
      if (!canSync(state.userId)) return redirectCalendarResult(returnUrl,'error','invalid_oauth_callback');
      const existing=connection(state.userId);
      // Avoid reusing an old connection or its event map under another Google identity.
      if(existing && existing.email!==info.data.email) return redirectCalendarResult(returnUrl,'error','disconnect_first');
      const now=new Date().toISOString();
      db.prepare("INSERT INTO calendar_connections (user_id,provider,email,refresh_token,access_token,access_expires_at,sync_timezone,created_at,updated_at) VALUES (?,'google',?,?,?,?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET email=excluded.email,refresh_token=excluded.refresh_token,access_token=excluded.access_token,access_expires_at=excluded.access_expires_at,sync_timezone=excluded.sync_timezone,last_error=NULL,updated_at=excluded.updated_at").run(state.userId,info.data.email,await encryptCalendarSecret(token.data.refresh_token,env),await encryptCalendarSecret(token.data.access_token,env),new Date(Date.now()+Math.max(60,Number(token.data.expires_in)||3600)*1000).toISOString(),safeTimeZone(state.timeZone),now,now);
      const conn=connection(state.userId);
      await ensureCalendar(conn);
      // Initial one-way sync of existing V5 blocks (and legacy
      // delegations). A provider failure here does not undo the
      // connection; it is recorded as lastError and retried on the next
      // sync trigger.
      try {
        await syncV5Blocks(conn);
        await syncDelegated(conn);
        db.prepare('UPDATE calendar_connections SET last_sync_at=?,last_error=NULL,updated_at=? WHERE user_id=?')
          .run(new Date().toISOString(),new Date().toISOString(),state.userId);
      } catch(e) {
        markError(state.userId,e.calendarCode||'calendar_provider_failed');
      }
      return redirectCalendarResult(returnUrl,'connected');
    } catch(e) {
      markError(state.userId,e.calendarCode||'calendar_provider_failed');
      return redirectCalendarResult(returnUrl,'error',e.calendarCode||'calendar_provider_failed');
    } finally {active.delete(state.userId);}
  }
  async function handle(path,method,user,body={}) {
    const id=user.id, conn=connection(id);
    if(path==='/calendar/status' && method==='GET') return json(200,{configured,configError,connected:Boolean(configured&&conn?.calendar_id&&conn.last_error!=='google_revoked'),email:conn?.email||null,calendarId:conn?.calendar_id||null,lastSyncAt:conn?.last_sync_at||null,lastError:conn?.last_error||null,syncsV5Blocks:true});
    if(!configured) return json(503,{error:'calendar_not_configured',configError});
    if(path==='/calendar/google/start'&&method==='POST') {
      const nonce=randomUUID(),exp=Date.now()+15*60_000;
      db.prepare('DELETE FROM calendar_oauth_states WHERE expires_at<? OR user_id=?').run(Date.now(),id);
      db.prepare('INSERT INTO calendar_oauth_states VALUES (?,?,?)').run(nonce,id,exp);
      const state=await signOAuthState({userId:id,nonce,exp,returnUrl:safeCalendarReturnUrl(body?.returnUrl,env.APP_ORIGIN),timeZone:safeTimeZone(body?.timeZone)},env);
      const url=new URL(GOOGLE_AUTH_URL);
      for(const [k,v] of Object.entries({client_id:env.GOOGLE_CLIENT_ID,redirect_uri:redirectUri,response_type:'code',scope:CALENDAR_SCOPE,access_type:'offline',prompt:'consent',state})) url.searchParams.set(k,v);
      return json(200,{authUrl:url.href});
    }
    if(path==='/calendar/sync'&&method==='POST') {
      if(!conn) return json(404,{error:'calendar_not_connected'});
      if(!Array.isArray(body?.tasks)||body.tasks.length>400) return json(400,{error:'invalid_calendar_tasks'});
      return locked(id,async()=>{
        if(typeof body.timeZone==='string') {
          conn.sync_timezone=safeTimeZone(body.timeZone);
          db.prepare('UPDATE calendar_connections SET sync_timezone=? WHERE user_id=?').run(conn.sync_timezone,id);
        }
        let synced=0,deleted=0;
        for(const task of body.tasks) {
          if(!task || task.id==null || !task.date) continue;
          const action=await upsert(conn,{...task, sourceKind:'personal',sourceId:String(task.id)});
          if(['created','updated'].includes(action)) synced++;
        }
        // Never delete personal mappings based on a partial client snapshot.
        const d=await syncDelegated(conn); synced+=d.synced; deleted+=d.deleted;
        const v=await syncV5Blocks(conn); synced+=v.synced; deleted+=v.deleted;
        const now=new Date().toISOString();
        db.prepare('UPDATE calendar_connections SET last_sync_at=?,last_error=NULL,updated_at=? WHERE user_id=?').run(now,now,id);
        return json(200,{ok:true,synced,deleted,lastSyncAt:now,lastError:null});
      });
    }
    if(path==='/calendar/sync-v5'&&method==='POST') {
      if(!conn) return json(404,{error:'calendar_not_connected'});
      return locked(id,async()=>{
        const v=await syncV5Blocks(conn);
        const d=await syncDelegated(conn);
        const now=new Date().toISOString();
        db.prepare('UPDATE calendar_connections SET last_sync_at=?,last_error=NULL,updated_at=? WHERE user_id=?').run(now,now,id);
        return json(200,{ok:true,synced:v.synced+d.synced,deleted:v.deleted+d.deleted,lastSyncAt:now,lastError:null});
      });
    }
    if(path==='/calendar/connection'&&method==='DELETE') {
      if(!conn) return json(200,{ok:true});
      return locked(id,async()=>{
        const token=await decryptCalendarSecret(conn.refresh_token,env);
        const r=await google(GOOGLE_REVOKE_URL,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({token}).toString()});
        if(!r.ok && r.data.error!=='invalid_token') throw providerError('calendar_revoke_failed');
        db.exec('BEGIN IMMEDIATE');
        try {db.prepare('DELETE FROM calendar_event_map WHERE user_id=?').run(id);db.prepare('DELETE FROM calendar_connections WHERE user_id=?').run(id);db.exec('COMMIT');}
        catch(e){db.exec('ROLLBACK');throw e;}
        return json(200,{ok:true});
      });
    }
    return json(404,{error:'not_found'});
  }
  // Best-effort sync on team changes; failure is recorded, not allowed to roll back accepted tasks.
  async function syncUser(id) {
    if(!configured || !canSync(id) || !connection(id) || active.has(id)) return;
    await locked(id,async()=>{
      const conn=connection(id);
      await syncV5Blocks(conn);
      await syncDelegated(conn);
      db.prepare('UPDATE calendar_connections SET last_sync_at=?,last_error=NULL,updated_at=? WHERE user_id=?')
        .run(new Date().toISOString(),new Date().toISOString(),id);
      return json(200,{ok:true});
    });
  }
  return {handle,callback,syncUser};
}
export {buildGoogleEventResource, v5BlockRecurrenceRule};
