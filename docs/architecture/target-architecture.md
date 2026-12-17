# Target Architecture (Karnama Private Edition)

## Overview

Karnama Private Edition is a self-hosted, local-first personal & small-team workspace running on a unified Node.js backend with SQLite.

## Core Principles

- **Self-Hosted Deployment**: Single-origin or configurable Node.js server serving both static PWA assets and `/api/*` endpoints.
- **Local-First with Personal Sync**: Frontend continues using `localStorage` for instant responsiveness and offline capability, syncing personal and team state with the self-hosted backend.
- **Node.js + SQLite Backend**: Port `worker.js` capabilities (`/team/*`, `/calendar/*`, `/ai/parse-task`, `/schedule`, `/key`) into Node.js using `node:sqlite` with `PRAGMA foreign_keys = ON`.
- **Single Private Workspace**: One private workspace per deployment instance; no public multi-tenant team creation.
- **Invite-Only Membership**: Admin-issued invite codes required for new member onboarding.
- **Device Pairing Authentication**: Short-lived, single-use pairing codes for linking additional devices, with device token listing and revocation.
- **Existing Decision Engine**: Preserve `decision.js`, `memory.js`, `behavior.js`, and `study.js` scoring and learning behavior.
- **Optional Gemini Parser**: Authenticated `/ai/parse-task` endpoint; gracefully disabled when `GEMINI_API_KEY` is not configured.
