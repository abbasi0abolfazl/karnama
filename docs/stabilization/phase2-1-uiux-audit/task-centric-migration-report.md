# Task-Centric Migration & Data Preservation Report

- **Production DB touched:** No (strictly forbidden pending owner approval).
- **Destructive production migration applied:** No.

## Schema & Data Disposition
1. Existing historical tables (`time_blocks`, `task_block_links`) and `reminder-server/migrations/017_legacy_block_conversion.sql` remain intact and forward-only so existing database history and schema migrations remain consistent.
2. Temporary Phase 2.1 block conversion endpoints (`GET /api/v5/blocks/convertible`, `POST /api/v5/blocks/:id/convert`) and the «مرور بلوک‌های تاریخی» UI modal were removed per the explicit owner architectural decision to eliminate legacy scheduling workflows.
3. No automatic background or silent migration converts or deletes production rows.
4. In an isolated SQLite test (`reminder-server/tests/phase2-1-task-centric.test.mjs`), clearing legacy block references (`UPDATE private_plans SET block_id = NULL`) and deleting `task_block_links` / `time_blocks` rows deletes **zero** `tasks` rows, preserves all `private_plans` execution dates, times, reminders, and private notes, and passes `PRAGMA integrity_check = ok` and `PRAGMA foreign_key_check = 0`.
