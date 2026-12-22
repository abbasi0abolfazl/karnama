# Workspace directory, Persian dates, and task edit history

This update extends the current V5 app rather than replacing its screens. The **فضاها** destination opens the workspace directory on desktop and mobile; **عادت‌ها** remains in the mobile navigation. Enter an existing space to reach its original task, block, project and team actions. Workspace member/invite actions are available in **اعضا و دعوت‌ها**, and an owner can rename, recolor or check deletion eligibility from **تنظیمات فضا**.

- A personal or bootstrap workspace cannot be deleted. Before deleting a shared workspace, the owner sees affected categories (tasks, blocks, projects, teams, members); exact private counts are not exposed. The server rechecks all categories inside the deletion transaction. The UI asks for the workspace name and does not remove workspaces or clear pending task changes merely because a request was attempted.
- Calendar day/week/month keep their existing behavior. The exact-date controls for V5 task editing, setting a deadline, and editing a time block, and the legacy outbox editor use Jalali dates with Persian digits. ISO dates and timestamps still cross the API and integrations. This does not change the Google Calendar app's own language or settings.
- The existing server-owned history records committed task field changes (both PATCH and state sync). No-op saves do not add edit entries. Workspace moves suppress earlier workspace values from the new audience. Private planning changes name only affected fields in the editor's separate private history; note content does not enter either history log. The existing latest-200 history projection bounds UI response size; this does not delete earlier database rows. Time in history is shown in Tehran time.
- Existing reports, subtasks, reminders, recurring tasks, calendar and sync paths are retained. The service worker cache is versioned so installed clients update.

No schema migration or reset is needed. Rollback to the previously deployed compatible commit leaves task and history data intact. The new history format will not have its new labels on older frontends.

Local verification with disposable data:

```sh
cd reminder-server && npm ci && cd ..
TZ=UTC node --test --test-concurrency=1 ./*.test.js ./reminder-server/*.test.cjs ./reminder-server/tests/*.test.mjs
python ux-workspaces.test.py
```

The browser test uses Playwright Chromium and a disposable SQLite database (localhost only). Optionally set `KARNAMA_CHROMIUM` to the path of an installed Chromium executable. Browser sizes: 320, 390, 768 and 1440 CSS pixels.
