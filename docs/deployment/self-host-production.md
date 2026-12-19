# Self-Host Production (Debian + Docker)
1. Install Docker Engine + Compose plugin. Clone repo, checkout release branch.
2. cp .env.example .env; set APP_ORIGIN=https://your-domain, WORKSPACE_BOOTSTRAP_SECRET (≥32 random chars), optional VAPID/Google/Gemini secrets. Never commit .env.
3. docker compose up -d --build; check curl http://127.0.0.1:8080/ready.
4. Put HTTPS reverse proxy (Caddy/nginx/Traefik) in front of 127.0.0.1:8080; set APP_ORIGIN to the public origin; restart backend.
5. Open site, bootstrap owner with the secret, create shared workspace/teams, invite members.
Upgrade: backup first (scripts/backup.sh), git pull, docker compose up -d --build (migrations auto-apply), verify /ready + login.
Rollback: stop stack, restore pre-upgrade backup (scripts/restore.sh), checkout previous release, rebuild. Note: additive migrations may leave new tables; old code ignores them.
