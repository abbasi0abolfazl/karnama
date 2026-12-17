# Karnama Stabilization (Phase 0)

This directory contains the Phase 0 repository audit, baseline verification, test matrix, and bug backlog for Karnama before implementing **Karnama Private Edition**.

## Documents

- [BASELINE.md](BASELINE.md) — Verified Git baseline, environment, and repository inventory.
- [BUG_BACKLOG.md](BUG_BACKLOG.md) — Confirmed bugs, security findings, architectural limitations, and feature requests with remediation and acceptance criteria.
- [TEST_MATRIX.md](TEST_MATRIX.md) — Automated test suites, execution results, and environment blockers.
- [AUDIT_WORKFLOW.md](AUDIT_WORKFLOW.md) — Reproducible audit and verification workflow.
- [reports/initial-audit.md](reports/initial-audit.md) — Executive summary of the Phase 0 audit.
- [reports/initial-audit.json](reports/initial-audit.json) — Machine-readable audit report.

## Rules

- Do not modify `upstream` or `main`.
- Do not fix product code during Phase 0 without explicit approval.
- Do not commit, push, merge, or deploy automatically.
