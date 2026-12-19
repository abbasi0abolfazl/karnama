# Karnama V5 Self-Hosted — Debian Private Staging Deployment Runbook

Target: Private Debian 12+ VPS or home server (~2–8 GB RAM, no GPU, Docker Engine + Compose v2 plugin).  
Core features require **no** GitHub Pages, Cloudflare Workers, Google OAuth, or Gemini API keys.

---

## 1. Prerequisites & Repository Checkout

```bash
sudo apt-get update && sudo apt-get install -y git curl ca-certificates
# Install Docker Engine + Compose plugin per https://docs.docker.com/engine/install/debian/
docker --version && docker compose version

sudo mkdir -p /opt/karnama && sudo chown "$USER":"$USER" /opt/karnama
git clone https://github.com/abbasi0abolfazl/karnama.git /opt/karnama
cd /opt/karnama
git fetch --tags
git checkout v5.0.0-rc.1   # or the exact approved release commit SHA
```

## 2. Environment Configuration & Secret Generation

```bash
cp .env.example .env
chmod 600 .env
```

Generate a 48-character random bootstrap secret (never commit `.env`):

```bash
openssl rand -hex 24
```

Edit `.env`:

```dotenv
APP_ORIGIN=https://karnama.your-private-domain.example
PORT=8080
BIND=0.0.0.0
DB_PATH=/data/karnama.sqlite
WORKSPACE_BOOTSTRAP_SECRET=<paste-48-hex-char-secret>

# Optional integrations (leave blank to keep disabled; core app works fully without them)
VAPID_PUBLIC_KEY=
VAPID_PRIVATE_KEY=
VAPID_SUBJECT=mailto:admin@your-private-domain.example
GEMINI_API_KEY=
CALENDAR_ENCRYPTION_KEY=
GOOGLE_STATE_SECRET=
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
```

> **Secrets Recovery:** `.env` is **not** included in SQLite database backups. Store `WORKSPACE_BOOTSTRAP_SECRET` and any optional VAPID/Google/Gemini/Calendar encryption keys in an offline password manager.

## 3. Start Stack & Verify Health

`docker-compose.yml` binds the web proxy only to `127.0.0.1:8080` (never exposes backend port `8080` publicly) and persists SQLite in the named volume `karnama_data` (`/data/karnama.sqlite`) under non-root `uid=1000(node)`.

```bash
docker compose up -d --build --wait
docker compose ps
curl -fsS http://127.0.0.1:8080/health   # {"ok":true}
curl -fsS http://127.0.0.1:8080/ready    # {"ok":true}
```

## 4. HTTPS Reverse Proxy (Caddy Example)

Do **not** expose HTTP port 8080 directly to the public internet. Terminate TLS with Caddy (or Nginx/Tailscale) in front of `127.0.0.1:8080`:

```caddyfile
karnama.your-private-domain.example {
    reverse_proxy 127.0.0.1:8080 {
        header_up X-Real-IP {remote_host}
        header_up X-Forwarded-Proto {scheme}
    }
}
```

Ensure `APP_ORIGIN` in `.env` matches the exact HTTPS origin (`https://karnama.your-private-domain.example`) so `Secure` session cookies and Origin checks work properly.

## 5. Owner Initialization, Device Pairing & Invitations

1. Open `https://karnama.your-private-domain.example/` (serves V5; legacy UI remains at `/legacy`).
2. Complete the **«راه‌اندازی کارنامه»** owner bootstrap form using `WORKSPACE_BOOTSTRAP_SECRET`. Once completed, public registration is permanently disabled (`403 public_registration_disabled`).
3. **Pair a second device:** Settings → **«دستگاه‌ها»** → **«جفت‌سازی دستگاه جدید»** → enter the 8-character short-lived code on the new device.
4. **Invite a member:** Settings → **«دعوت عضو»** → share the single-use invitation token privately with the trusted user.

## 6. Scheduled Backups (Cron / Systemd Timer)

Run consistent SQLite `VACUUM INTO` snapshots with integrity + FK verification:

```bash
sudo mkdir -p /var/backups/karnama && sudo chmod 700 /var/backups/karnama
```

Daily backup script (`/usr/local/bin/karnama-backup.sh`):

```bash
#!/usr/bin/env bash
set -euo pipefail
STAMP=$(date +%Y%m%d-%H%M%S)
docker cp /opt/karnama/scripts/backup.sh karnama-backend-1:/tmp/backup.sh
docker exec karnama-backend-1 bash /tmp/backup.sh /data/karnama.sqlite "/tmp/karnama-${STAMP}.sqlite"
docker cp "karnama-backend-1:/tmp/karnama-${STAMP}.sqlite" "/var/backups/karnama/karnama-${STAMP}.sqlite"
docker exec karnama-backend-1 rm -f "/tmp/karnama-${STAMP}.sqlite"
find /var/backups/karnama -name 'karnama-*.sqlite' -mtime +30 -delete
```

## 7. Restore Procedure (Verified Isolated First)

1. Always test restore into an isolated file first:
   ```bash
   bash /opt/karnama/scripts/restore.sh /var/backups/karnama/karnama-YYYYMMDD-HHMMSS.sqlite /tmp/karnama-verify.sqlite
   ```
2. Production restore (stop backend first so no WAL/SHM sidecars exist):
   ```bash
   cd /opt/karnama
   docker compose stop backend
   docker run --rm -v karnama_karnama_data:/data -v /var/backups/karnama:/backups:ro -v /opt/karnama/scripts:/scripts:ro \
     node:24-slim bash /scripts/restore.sh /backups/karnama-YYYYMMDD-HHMMSS.sqlite /data/karnama.sqlite
   docker compose start backend
   curl -fsS http://127.0.0.1:8080/ready
   ```

## 8. Upgrade & Rollback

### Upgrade
```bash
/usr/local/bin/karnama-backup.sh
cd /opt/karnama
git fetch --tags
git checkout <new-release-tag>
docker compose up -d --build --wait
curl -fsS http://127.0.0.1:8080/ready
```

### Rollback
```bash
cd /opt/karnama
docker compose stop backend
# Restore the pre-upgrade backup using Step 7 above
git checkout <previous-release-tag>
docker compose up -d --build --wait
curl -fsS http://127.0.0.1:8080/ready
```

## 9. Log Inspection

```bash
docker compose logs --tail=100 -f backend
docker compose logs --tail=100 -f web
```
