# Phase 2 — UI/UX flow proposal (Pending Approval)

1. **First-Time Owner Setup**: Minimal Persian-first card in Settings/Team when `bootstrapped === false`, asking only for Workspace Name, Owner Display Name, Device Name, and required one-time Bootstrap Secret (operator-provided; never retained by browser).
2. **Invitation Onboarding**: `?invite=<token>` welcome card showing workspace name, asking for Display Name and Device Name, redeeming into an `HttpOnly` session.
3. **Workspace Member Management (Owner)**: List of active/revoked members with one-tap «لغو دسترسی» (Revoke) confirmation modal that preserves historical tasks.
4. **Device Management & Pairing**: List of user's devices with «دستگاه فعلی» badge, «لغو دستگاه» button, and «افزودن دستگاه جدید» (generates a one-time 5-minute 8-char pairing code from an active device; the new device redeems it without a prior session).
5. **Session Expiration & Error States**: Non-destructive banner when session expires («نشست منقضی شده؛ کارهای شخصی آفلاین در دسترس هستند»).

6. **No Google login**: Calendar connection is optional and is not part of identity or onboarding.
7. **Legacy database**: never auto-create a second owner when existing users have data. Show a migration-required state; explicit owner selection and safe re-enrollment remain unimplemented.
8. **Approval gate**: this document is a flow description, not an interactive visual prototype; no production UI was changed.
