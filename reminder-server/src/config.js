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
  };
}
