# Unified Task Calendar Contract — Phase 2.1 (`v146`)

- **Authoritative prototype:** `Karnama-Unified-Task-Calendar-Final-v1.html` (`SHA-256: 4b181cc25dbc8a0146d6f2d23a1d839a85645db20770272387f7e10be7a41de1`)
- **Service Worker cache:** `karnama-v146-phase2-1-task-centric`
- **Default calendar view:** `week` (`ui.calTab = 'week'`); explicit `day`, `week`, `month` tabs preserved.

## Canonical Entity Rule
- `Task` is the exclusive user-facing entity for creating and displaying actionable scheduled work across Today, Tasks, Calendar (`day`/`week`/`month`), Workspaces (`برنامهٔ مشترک پیش رو`), and Composer.
- Independent legacy time-block forms (`blockFormHTML`, `openBlockForm`, `#tf-block`), `edit-block`/`delete-block` actions, «مرور بلوک‌های تاریخی» modal, and temporary conversion routes were removed.
- Opening `افزودن کار` from `امروز` prefills `planned = TODAY()` implicitly (cleared automatically if the user chooses an independent deadline or reminder); creating tasks from `کارها`, `فضاها`, `پروژه‌ها`, or follow-ups keeps dates empty by default.

## Calendar Semantics
- **Day & Today timeline:** projects scheduled Tasks (`taskIntervalOn`, `scheduledTasksOn`), displays `ساعت HH:MM` for start-time-only tasks without inventing duration, computes half-open `[start, end)` overlap warnings (`conflictsFor`), and lets free gaps open `new-task-slot`.
- **Week & Month views:** render exclusively Tasks filtered by workspace toggles and `cal-toggle-done` (`نمایش انجام‌شده‌ها`); mobile month cells render `.evdot` task dots (`U04`) and drill down to Day view (`U05`).
