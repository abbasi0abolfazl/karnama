# Self-Host Production (Debian + Docker)
1. Install Docker Engine + Compose plugin. Clone repo, checkout release branch.
2. cp .env.example .env; set APP_ORIGIN=https://your-domain, WORKSPACE_BOOTSTRAP_SECRET (≥32 random chars), optional VAPID/Google/Gemini secrets. Never commit .env.
3. docker compose up -d --build; check curl http://127.0.0.1:8080/ready.
4. Put HTTPS reverse proxy (Caddy/nginx/Traefik) in front of 127.0.0.1:8080; set APP_ORIGIN to the public origin; restart backend.
5. Open site, bootstrap owner with the secret, create shared workspace/teams, invite members.
Upgrade: backup first (scripts/backup.sh), git pull, docker compose up -d --build (migrations auto-apply), verify /ready + login.
Rollback: stop stack, restore pre-upgrade backup (scripts/restore.sh), checkout previous release, rebuild. Note: additive migrations may leave new tables; old code ignores them.

## Live sync (SSE) behind a host reverse proxy

Live updates use Server-Sent Events at `/api/v5/events`. The bundled
docker nginx already disables buffering for that path, but if a host
reverse proxy (the TLS terminator in front of the loopback port) also
buffers responses, events are held back and sync appears broken until
the client's safety pull. The host proxy MUST disable buffering and
allow long-lived connections for `/api/v5/events`:

Also allow sync-sized request bodies on the host proxy: whole-state
sync (`POST /api/v5/sync`) can exceed nginx's 1m default, so set
`client_max_body_size 4m;` in the host server block (the bundled docker
nginx and the backend both cap at 4 MiB). Caddy has no small default
body limit to raise.

Cache headers come from the bundled docker nginx: the app shell
(`/`, `/v5.html`, `/index.html`), all JS/CSS/JSON and `sw.js` are
`Cache-Control: no-cache` (deploys apply on next load), while icons
(30d) and the vendored `qr.js` (7d) get a long cache. A host proxy in
front must not add its own caching for these paths.

nginx (host):

```nginx
# in the server block:
client_max_body_size 4m;

location = /api/v5/events {
    proxy_pass http://127.0.0.1:8080;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_buffering off;
    proxy_cache off;
    proxy_read_timeout 3600s;
    chunked_transfer_encoding on;
}
```

Caddy (host) — Caddy streams by default; use `flush_interval -1` to be
explicit for the events path:

```caddyfile
@events path /api/v5/events
handle @events {
    reverse_proxy 127.0.0.1:8080 {
        flush_interval -1
    }
}
handle {
    reverse_proxy 127.0.0.1:8080
}
```

The app also sends an initial padding comment and a named `ping`
event every 20s, and the client watchdog reconnects if no event
arrives for 45s, so a buffering proxy degrades to slower sync rather
than none — but correct proxy config gives ~1s live updates.
