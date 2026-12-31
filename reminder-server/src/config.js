// APP_ORIGIN must be an exact origin (scheme://host[:port]) because it is
// compared byte-for-byte with the browser Origin header and used to build
// the Google OAuth redirect URI. A trailing slash is normalized away; a
// malformed value never crashes startup — it is kept verbatim (so Origin
// checks fail closed), flagged invalid, and disables Google Calendar with
// a clear warning instead of a stack trace.
export function normalizeAppOrigin(raw) {
  const trimmed = String(raw ?? '').trim().replace(/\/+$/, '');
  if (!trimmed) return {origin: '', valid: false};
  try {
    const url = new URL(trimmed);
    if (!['http:', 'https:'].includes(url.protocol)
      || url.pathname !== '/' || url.search || url.hash
      || url.username || url.password) {
      return {origin: trimmed, valid: false};
    }
    return {origin: url.origin, valid: true};
  } catch {
    return {origin: trimmed, valid: false};
  }
}

export function loadConfig(env = process.env) {
  const appOrigin = normalizeAppOrigin(env.APP_ORIGIN || 'http://localhost:8080');
  if (!appOrigin.valid) {
    console.warn('[karnama] APP_ORIGIN is malformed: set it to the exact public '
      + 'origin (e.g. https://karnama.example.com, no path). Google Calendar '
      + 'is disabled and Origin checks will fail until it is fixed.');
  }
  return {
    port: Number(env.PORT || 8080),
    bind: env.BIND || '127.0.0.1',
    dbPath: env.REMINDER_DB || env.DB_PATH || 'karnama.sqlite',
    appOrigin: appOrigin.origin,
    appOriginValid: appOrigin.valid,
    mcpEnabled: env.KARNAMA_MCP_ENABLED === 'true',
    bootstrapSecret: (env.WORKSPACE_BOOTSTRAP_SECRET || '').trim(),
    vapidPublicKey: (env.VAPID_PUBLIC_KEY || '').trim(),
    vapidPrivateKey: (env.VAPID_PRIVATE_KEY || '').trim(),
    vapidSubject: (env.VAPID_SUBJECT || '').trim(),
    geminiApiKey: (env.GEMINI_API_KEY || '').trim(),
    calendarEncryptionKey: (env.CALENDAR_ENCRYPTION_KEY || '').trim(),
    googleStateSecret: (env.GOOGLE_STATE_SECRET || '').trim(),
    googleClientId: (env.GOOGLE_CLIENT_ID || '').trim(),
    googleClientSecret: (env.GOOGLE_CLIENT_SECRET || '').trim(),
    trustProxy: env.TRUST_PROXY === 'true' || env.TRUST_PROXY === '1',
    // Legacy /team/* surface (pre-V5 delegations, permanent invite codes,
    // bearer-token auth) is OFF unless explicitly enabled. V5 never calls
    // it; enabling it re-opens the old routes for /legacy clients only.
    legacyTeamEnabled: env.LEGACY_TEAM_ENABLED === 'true' || env.LEGACY_TEAM_ENABLED === '1',
    // Legacy bearer-token auth follows the same switch: no legacy team
    // surface, no legacy tokens accepted anywhere.
    allowLegacyAuth: env.LEGACY_TEAM_ENABLED === 'true' || env.LEGACY_TEAM_ENABLED === '1',
    authRateWindowMs: Number(env.AUTH_RATE_WINDOW_MS || 300_000),
    bootstrapRateLimit: Number(env.BOOTSTRAP_RATE_LIMIT || 20),
    inviteRateLimit: Number(env.INVITE_RATE_LIMIT || 30),
    pairRateLimit: Number(env.PAIR_RATE_LIMIT || 100),
    // Failed pairing redemptions allowed per IP and per account inside
    // the window before redemption locks (429 + Retry-After).
    pairAttemptLimit: Number(env.PAIR_ATTEMPT_LIMIT || 10),
    pairAttemptWindowMs: Number(env.PAIR_ATTEMPT_WINDOW_MS || 900_000),
    scheduleRateLimit: Number(env.SCHEDULE_RATE_LIMIT || 120),
    scheduleMaxRows: Number(env.SCHEDULE_MAX_ROWS || 10000),
    sseHeartbeatMs: Number(env.SSE_HEARTBEAT_MS || 20000),
    // Generous per-user token bucket for GET /api/v5/state + POST
    // /api/v5/sync only (not MCP, not SSE): burst capacity + refill/s.
    syncRateCapacity: Number(env.SYNC_RATE_CAPACITY || 240),
    syncRateRefillPerSec: Number(env.SYNC_RATE_REFILL_PER_SEC || 4),
    // Scheduled-backup status file written by scripts/backup-scheduled.sh
    // (host copy + a copy inside the data volume). Read-only here; a
    // missing file means "unknown", never a readiness failure.
    backupStatusPath: (env.BACKUP_STATUS_PATH || '/data/backup-status.json').trim(),
  };
}
