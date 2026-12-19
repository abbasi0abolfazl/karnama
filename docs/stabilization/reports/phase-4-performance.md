# Phase 4 — Performance & Resource Measurements

Measured on live Docker Compose staging rehearsal (`karnama-p4-stage`, Node.js `v24.24.0`, Nginx Alpine, SQLite WAL mode).

| Metric | Measured Value | Target / Budget |
|---|---:|---|
| Cold startup to both containers healthy | **14.86 s** (`14,859 ms`) | < 30 s |
| Restart recovery to `/ready` 200 | **0.90 s** (`904 ms`) | < 5 s |
| Idle memory (`backend` / `web` / total) | **18.6 MiB** / **10.34 MiB** / **28.94 MiB** | 8 GB VPS budget |
| Post-load memory (`backend` / `web` / total) | **31.89 MiB** / **11.32 MiB** / **43.21 MiB** | 8 GB VPS budget |
| Idle / post-load CPU | **0.00%** | — |
| 8 concurrent users × 12 mixed API ops (96 reqs) | **0 errors**, total **1,484 ms** | 5–10 concurrent users, 0 SQLite locks |
| Concurrent API latency (`p50` / `p95` / `p99` / `max`) | **126.1 ms** / **138.4 ms** / **168.1 ms** / **168.1 ms** | < 500 ms |
| SQLite DB size (after 8 users, 25 tasks, 24 habits) | **432 KB** (`+4.0 MB` WAL) | — |
| Consistent backup (`backup.sh`, `VACUUM INTO` + checks) | **277 ms** | — |
| Isolated restore (`restore.sh` + integrity/FK checks) | **75 ms** | — |
| Backend log lines (during full benchmark) | **2 lines** (0 errors) | — |
