# Prototype Conformance Matrix — Phase 2.1 Correction

| Reference | SHA-256 | Available on Debian | Conformance Status |
|---|---|---|---|
| `Karnama-Phase2-Task-Composer-Shortcuts-v6.html` | `f0a1a2706ee987f5e4d5e138e045afe7b6b977cc2622b2c922c980c2f9c47c06` | Yes (`docs/prototypes/phase2/`) | Preserved; no `#tf-block`, scoped Today default intact |
| `Karnama-UIUX-Desktop-Visual-v4.html` | `61fc33bf9fa257c4a3aec6b8f939f8d544d645dadbf14af82697926edb100325` | **No (missing on host)** | Code-level desktop width, density, duplicate-control fixes applied; pixel-level diff against HTML reference requires prototype file |
| `Karnama-UIUX-Compact-MobileFirst-v2.html` | `70f279f9dbea69af3f94993063ff0bd92511e022927c0f2455c925289ed90646` | **No (missing on host)** | All CSS changes scoped strictly to `@media(min-width:768px)` (non-calendar mobile `<768px` untouched) |
| `Karnama-Unified-Task-Calendar-Final-v1.html` | `4b181cc25dbc8a0146d6f2d23a1d839a85645db20770272387f7e10be7a41de1` | **No (missing on host)** | Empty timeline time axis (`08:00`–`22:00`), free-slot task creation, completed scheduled task muted display, active-only conflicts implemented |
