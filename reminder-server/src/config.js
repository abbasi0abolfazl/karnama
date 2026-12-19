export function loadConfig(env = process.env) {
  return {
    port: Number(env.PORT || 8080),
    bind: env.BIND || '127.0.0.1',
    dbPath: env.REMINDER_DB || env.DB_PATH || 'karnama.sqlite',
    appOrigin: env.APP_ORIGIN || 'http://localhost:8080',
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
    authRateWindowMs: Number(env.AUTH_RATE_WINDOW_MS || 300_000),
    bootstrapRateLimit: Number(env.BOOTSTRAP_RATE_LIMIT || 20),
    inviteRateLimit: Number(env.INVITE_RATE_LIMIT || 30),
    pairRateLimit: Number(env.PAIR_RATE_LIMIT || 100),
    scheduleRateLimit: Number(env.SCHEDULE_RATE_LIMIT || 120),
    scheduleMaxRows: Number(env.SCHEDULE_MAX_ROWS || 10000),
  };
}
