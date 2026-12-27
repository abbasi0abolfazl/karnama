# Baseline Audit — Karnama Phase 3.1 (MCP v0.2.0)

- **Baseline Branch:** `private/phase2-2-mcp-account-access` (`a692f2accdc38cac16e84f60630776f406cf918d`)
- **Development Branch:** `private/phase3-1-mcp-v020`
- **Worktree:** `/home/abolfazl/workSpace/devSpace/karnama-mcp-v020`
- **Ancestry Verified:** Contains `51d8a36` (v148 UI/UX stabilization), `b37c5e9` (all 4 approved prototype HTMLs archived & checksum-verified), `ad40980` (Task-centric calendar), `2f17ffb` (V6 composer), `0395e8c` (Phase 1 offline save).
- **MCP Version Before:** `0.1.0` -> **After:** `0.2.0`
- **Service Worker Cache:** `karnama-v149-mcp-account-access` (unchanged — backend/MCP-only expansion)
- **Database Migration:** `018_mcp_grants.sql` (no new migration required; `scopes` TEXT column supports granular scopes cleanly)

## Approved Prototypes (`git ls-files` + SHA-256 Verified)
- `docs/prototypes/phase2-1/Karnama-UIUX-Desktop-Visual-v4.html`: `61fc33bf9fa257c4a3aec6b8f939f8d544d645dadbf14af82697926edb100325`
- `docs/prototypes/phase2-1/Karnama-UIUX-Compact-MobileFirst-v2.html`: `70f279f9dbea69af3f94993063ff0bd92511e022927c0f2455c925289ed90646`
- `docs/prototypes/phase2-1/Karnama-Unified-Task-Calendar-Final-v1.html`: `4b181cc25dbc8a0146d6f2d23a1d839a85645db20770272387f7e10be7a41de1`
- `docs/prototypes/phase2/Karnama-Phase2-Task-Composer-Shortcuts-v6.html`: `f0a1a2706ee987f5e4d5e138e045afe7b6b977cc2622b2c922c980c2f9c47c06`
