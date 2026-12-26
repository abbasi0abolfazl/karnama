# Task-Centric Architecture Contract — Phase 2.1

- **Authoritative references:**
  - `Karnama-Unified-Task-Calendar-Final-v1.html` (`SHA-256: 4b181cc25dbc8a0146d6f2d23a1d839a85645db20770272387f7e10be7a41de1`)
  - `Karnama-UIUX-Desktop-Visual-v4.html` (`SHA-256: 61fc33bf9fa257c4a3aec6b8f939f8d544d645dadbf14af82697926edb100325`)
  - `Karnama-UIUX-Compact-MobileFirst-v2.html` (`SHA-256: 70f279f9dbea69af3f94993063ff0bd92511e022927c0f2455c925289ed90646`)
  - `Karnama-Phase2-Task-Composer-Shortcuts-v6.html` (`SHA-256: f0a1a2706ee987f5e4d5e138e045afe7b6b977cc2622b2c922c980c2f9c47c06`)
- **Service Worker cache:** `karnama-v146-phase2-1-task-centric`

## Canonical Scheduling Rules
1. **Single active user-facing entity:** `Task` is the exclusive active work and scheduling entity across Today, Tasks, Calendar (Day/Week/Month), Workspaces, and Composer.
2. **Optional execution fields:** `planned`, `plannedEnd`, `plannedStartMin`, `plannedEndMin`, `due`, `reminder`, `reminderAt` remain independent optional attributes on a Task.
3. **Scoped Today-default execution date (Owner-requested rule):**
   - When creating a new task (`openTaskForm`) from the `امروز` (`today`) view without an explicit slot date, `تاریخ انجام` (`planned`) defaults to `امروز` (`dstr(0)`).
   - If the user sets an independent `سررسید` (`#tf-p-due`) or `یادآور` (`#tf-rem-date` / `#tf-hour` / `#tf-minute` / `#tf-quick-time`) without explicitly picking `تاریخ انجام`, the implicit Today default clears automatically so deadline-only and reminder-only tasks stay unscheduled.
   - Creating tasks from `کارها`, `فضاها`, `پروژه‌ها`, or follow-up multi-line input (`کارهای پیرو`) leaves `تاریخ انجام` empty unless chosen.
4. **No invented durations:** Start-time-only tasks (`plannedStartMin !== null && plannedEndMin === null`) display their start time (`ساعت HH:MM`) without synthesizing an end time or duration.
5. **Half-open overlap detection:** `conflictsFor(date)` computes overlap strictly using `a.start < b.end && b.start < a.end` across active scheduled Tasks with explicit intervals; adjacent intervals (e.g., `10:00–11:30` and `11:30–12:30`) do not overlap, and warnings are nonblocking.
6. **No active legacy block workflows:** Independent block creation, editing, deletion, task-to-block linking (`#tf-block`), and historical conversion dialogs are removed from active user workflows.
