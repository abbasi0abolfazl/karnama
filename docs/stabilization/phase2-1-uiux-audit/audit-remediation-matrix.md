# Audit Remediation Matrix — Phase 2.1 (`U01`–`U24`)

- **Audit source:** `Karnama-UI-UX-Audit-0395e8c.md` (`SHA-256: c6076d247ddcf886ff82bd53c0d33b587fb97900816846355446fc9fe5fcd2ac`)
- **Baseline:** `2f17ffbe5132c364980306b631a1753135073030` (`private/phase2-unified-task-flow`)
- **Development branch:** `private/phase2-1-uiux-audit-remediation`
- **Calendar reference:** `Karnama-Unified-Task-Calendar-Final-v1.html` (`SHA-256: 4b181cc25dbc8a0146d6f2d23a1d839a85645db20770272387f7e10be7a41de1`)
- **Desktop reference:** `Karnama-UIUX-Desktop-Visual-v4.html` (`SHA-256: 61fc33bf9fa257c4a3aec6b8f939f8d544d645dadbf14af82697926edb100325`)
- **Mobile frozen reference (non-calendar):** `Karnama-UIUX-Compact-MobileFirst-v2.html` (`SHA-256: 70f279f9dbea69af3f94993063ff0bd92511e022927c0f2455c925289ed90646`)

| Audit ID | Severity | Resolution Summary | Final Status |
|---|---|---|---|
| U01 | P1 | Undated `in_progress` visible on Today; `unfinished` filter in Tasks | **Resolved** (Phase 2 baseline) |
| U02 | P1 | Unified Task + 4 V6 shortcuts + independent `reminderAt` + scoped Today default | **Resolved** |
| U03 | P1 | Hash routing (`#/today`, `#/tasks`, `#/tasks/:id`, `#/calendar?view=...`) preserving `deploy/nginx.conf` | **Resolved** (`phase2-1-uiux.test.py`) |
| U04 | P1 | Month mobile task indicator dots (`.evdot`) + accessible day counts (Tasks-only) | **Resolved** (`phase2-1-unified-calendar.test.py`) |
| U05 | P1 | Month day click & `+N مورد دیگر` drill down into canonical Day view (`cal-day-open`) | **Resolved** (`phase2-1-unified-calendar.test.py`) |
| U06 | P1 | Logical `[role="tab"]` focus restored across `render()` DOM replacement | **Resolved** (`phase2-1-uiux.test.py`) |
| U07 | P1 | Initial composer focus lands on `#tf-title` | **Resolved** (Phase 2 baseline) |
| U08 | P1 | Roving `tabindex` (`0`/`-1`) + RTL `ArrowLeft`/`ArrowRight`/`Home`/`End` on `[role="tablist"]` | **Resolved** (`phase2-1-uiux.test.py`) |
| U09 | P1 | Non-destructive `normSearchFa()` folding Yeh/Kaf, digits, ZWNJ, diacritics | **Resolved** (`phase2-1-uiux.test.py`) |
| U10 | P1 | Filtered empty state + `clear-filters` clearing `ui.query` | **Resolved** (`phase2-1-uiux.test.py`) |
| U11 | P2 | 7-day week window (`planned` OR `due` inside `0..6` days) | **Resolved** |
| U12 | P1 | `aria-describedby` linking task row button to metadata block | **Resolved** (`phase2-1-uiux.test.py`) |
| U13 | P2 | Desktop (`>=768px`) row actions kept visible (`opacity: 1`) | **Resolved** |
| U14 | P2 | Accessible `aria-haspopup`/`aria-expanded`/`aria-current` on mobile `بیشتر` | **Resolved** (`phase2-1-uiux.test.py`) |
| U15 | P2 | Mobile healthy sync status indicator on frozen non-calendar header | **Owner-deferred (non-calendar mobile freeze)** |
| U16 | P2 | Desktop V4 contrast/border/focus tokens inside `@media(min-width:768px)` | **Resolved** (Desktop V4 CSS) |
| U17 | P2 | Removed `"orientation": "portrait"` lock in `manifest.json` | **Resolved** |
| U18 | P1 (cond.) | Removed `maximum-scale=1,user-scalable=no` in `index.html` | **Resolved** |
| U19 | P1 | Canonical brand `کارنما / Karnama` | **Resolved** (Phase 2 baseline) |
| U20 | P2 | Non-native inline dirty-close protection (`#tf-dirty-bar`) & draft preservation | **Resolved** (`phase2-1-unified-calendar.test.py`) |
| U21 | P2 | Single-char shortcut disable flag & editable element guards | **Resolved** |
| U22 | P2 | Polite `role="status"` live `#task-result-count` on Tasks view | **Resolved** (`phase2-1-uiux.test.py`) |
| U23 | P2 | Mobile non-calendar button touch-target resize | **Owner-deferred (non-calendar mobile freeze)** |
| U24 | P2 | Independent follow-up provenance (`source_task_id`), zero cascade delete | **Resolved** (Phase 2 baseline) |

**Totals:** 22 resolved, 2 explicitly owner-deferred (`U15`, `U23`), 0 partially resolved.
