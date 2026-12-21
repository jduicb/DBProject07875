# PR 6 — Independent follow-up review

## Scope and evidence

- Original local validation commit: `e212f37e8932d82a9e5eda8f4a1357f4345971e6`.
- Follow-up code commit: `f1ea46b682126ba0cfbfc3477d0666c5133d3a86`.
- The original PR reports 29/29 native Node tests, npm ci, lint/build/preview, PostgreSQL 18 restore, SQL regressions, CRUD and browser acceptance. Those are the local agent's reported results, not a second independent database execution.
- Verified the PR's Git tree includes the package lockfile, backend/frontend changes, README acceptance matrix and 14 PNG screenshot files. Visually opened screenshots 01 (home and navigation), 08 (verified identity link and names), 13 (audit records). They corroborate the displayed workflows, not every assertion in the acceptance matrix.
- No GitHub Actions pull_request run was returned for the original validation commit. The PR contains no separate machine-readable E2E scripts or raw test logs. A README assertion alone is not independently replayable evidence.

## Findings and fixes

| Finding | Severity | Fix |
|---|---|---|
| A successful mutation followed by a failed snapshot refresh was reported as a failed write, potentially inviting a duplicate retry. | Medium | Distinguish mutation failure from refresh failure in LabDataContext. A committed mutation returns success; a failed refresh produces an explicit warning. |
| Changing an order's status sent an entire previously loaded order, potentially overwriting a newer priority, patient, technician or timestamp. | Medium | Add PATCH /api/lab/orders/status and a parameterized, atomic status-only UPDATE. Validate both values; return 404 on a missing order. Existing full-record CRUD remains available. |
| The review report describes successful local execution but does not retain the full executable acceptance harness or raw logs. | Evidence gap | Keep the local report attributed to its tested commit. Capture reproducible scripts/logs in the next local run if available. |

## Independent tests performed

Loaded the exact server module/test sources, two JSON catalogs and Stage B Queries.sql from the follow-up code commit via GitHub. Executed all existing test callbacks in a V8 JavaScript isolate using an in-memory module loader, fixtures and adapters for the subset of node:test, node:assert/strict and node:fs used by these tests. No PostgreSQL connection, npm installation or native Node test runner was used in this replay.

| Suite | Cases | Replay |
|---|---:|---|
| queries.test.mjs | 4 | 4/4 |
| crud.test.mjs | 10 | 10/10 |
| operating.test.mjs | 7 | 7/7 |
| reports.test.mjs | 10 | 10/10 |
| Total | 31 | 31/31 |

The two new regressions verify the exact status-only SQL/parameters and that invalid status/ID and a missing row are rejected. The refresh-failure fix was reviewed statically and still requires browser/API fault-injection verification.

The execution environment has Node 22.16.0 and npm 10.9.2 but no Docker, psql or pg_restore. Direct DNS/network access to github.com and registry.npmjs.org failed, and the npm cache was empty. GitHub connector access enabled repository review and changes, but not a local clone/install/restore. No second end-to-end execution is claimed.

## Final local recheck before approval

- Run npm ci, npm test (31 expected), npm run lint, npm run build, npm run preview.
- On the existing isolated restored databases, change an order's priority in a second session after loading the order in the UI, then change its status. Verify the priority and other fields are preserved.
- Force a snapshot-fetch failure after a successful create/update. Verify the database commit, the warning and the absence of a misleading failure/retry state.
- Retain actual test/SQL/browser evidence (with synthetic data and no credentials). Re-run affected acceptance scenarios after the follow-up patch.
- Confirm the instructor accepts indirect management of audit/control data; Audit remains append-only through its trigger, without arbitrary update/delete. Confirm all FK labels are appropriate; primary keys may remain visible for lookup.
- Advisory locking coordinates participating API writes, not external SQL writes or a distributed transaction. Do not present it as an unconditional cross-database invariant.
- Do not merge PR #6 or create the submission tag before explicit approval.

## Local recheck executed (2026-12-21)

Executed against merged `main` (commit `93af1a4`, containing follow-up patch `f1ea46b`) using Node `v22.17.1`, npm `11.11.0`, ephemeral `postgres:18` Docker containers (cleaned up after verification), live Express API (`127.0.0.1:3001`), `vite preview` (`127.0.0.1:4173`), and headless Google Chrome via Python Playwright:

| Check | Result | Evidence |
| --- | --- | --- |
| `npm ci` | **PASS** | Clean install of 196 packages from `package-lock.json` |
| `npm test` | **PASS (31/31)** | Native `node --test server/*.test.mjs` (492ms) |
| `npm run lint` | **PASS** | `tsc --noEmit` — 0 errors |
| `npm run build` | **PASS** | `dist/assets/index-C35C8DqQ.js` (372.37 kB, 1.27s) |
| Isolated `PostgreSQL 18` restore + SQL regressions | **PASS** | `backup4_operating.dump` + `RemoteReader.sql` + `backup4_lab.sql` + `USER MAPPING`; `שלב ג/Verify.sql`, `שלב ד/Verify.sql` (F1/P1/F2/T1/P2/T2), and `RegressionCheck_StageB.sql` all passed |
| `/api/health` | **PASS** | HTTP `200`, `{"laboratory": true, "operating": true}` |
| `PATCH /api/lab/orders/status` negative checks | **PASS** | Invalid status → `400`, invalid ID → `400`, missing order (`9999998`) → `404` |
| Concurrent priority change + field-scoped status update (order `9999001`) | **PASS** | Session 2 updated `priority` `3→1` and `requested_department` `'Original Dept'→'Session2 Dept'` while UI modal held stale snapshot; UI status change `pending→in_progress` returned HTTP `200` and preserved `priority=1`, `requested_department='Session2 Dept'`, `patient_id=1`, `technician_id=1`, `ordered_at='2026-06-15 10:00:00'` |
| Forced snapshot outage (`HTTP 503`) after `COMMIT` (order `9999001`) | **PASS** | Intercepted `/api/lab/snapshot` with HTTP `503` after `PATCH` (`in_progress→completed`) returned HTTP `200`; DB committed `order_status='completed'`, UI showed explicit warning toast (`הרענון נכשל; יש לרענן את הנתונים לפני פעולה נוספת.`), kept `completed` selected, showed no misleading write-failure message, `localStorage.length === 0`, 0 unexpected console errors |

Remaining non-code items before creating tag `שלב_ה`:
- Confirm instructor acceptance of indirect management of `stage_d_order_review_audit` / `stage_d_surgery_review` (append-only audit via trigger, no arbitrary manual edit/delete).
- Explicit user approval to create and push submission tag `שלב_ה`.
