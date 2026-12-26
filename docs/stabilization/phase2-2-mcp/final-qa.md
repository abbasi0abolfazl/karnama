# Final pre-release validation

Node.js v24.24.0: 318/318 passed, zero failed/skipped/cancelled. Backup scheduled script, migration 018 upgrade and restore, npm audit (0 known vulnerabilities), Docker build and Nginx configuration all passed.

Full browser suite (Chromium, Playwright 1.66.1):

```text
advisor-card-chips.test.py EXIT=0
advisor-date-only.test.py EXIT=0
clock24.test.py EXIT=0
phase1-offline-save.test.py EXIT=0
phase2-1-uiux.test.py EXIT=0
phase2-1-unified-calendar.test.py EXIT=0
phase2-taskflow.test.py EXIT=0
phase3-1-browser.test.py EXIT=0
phase3-e2e.test.py EXIT=0
picker-legacy.test.py EXIT=0
project-assignment.test.py EXIT=0
project-task-dates.test.py EXIT=0
shared-menu.test.py EXIT=0
storage-failure.test.py EXIT=0
task-sheet-actions.test.py EXIT=0
ux-workspaces.test.py EXIT=0
weekly-series.test.py EXIT=0
mcp-consent.browser.py EXIT=0
taskflow repeat 1 fa-IR PASS
taskflow repeat 2 fa-IR PASS
taskflow repeat 3 en-US PASS
MCP_CONSENT_BROWSER_PASS widths=320,390,1440 errors= {'page': [], 'console': [], 'http': [], 'request': [], 'dialog': [], 'rejection': []}
MCP_PROXY_OAUTH_TOOL_REVOKE_PASS
```

Phase1 offline: 66/66 checks, zero unexpected page/console/dialog/HTTP/request/rejection errors. Earlier follow-up timeout recorded; independent rerun, final suite and three additional repetitions (fa-IR twice and en-US once) passed. Firefox/WebKit and physical devices not tested; external ChatGPT OAuth requires owner connection after deployment.
