# Changelog

All notable project-plan and implementation changes should be recorded here. Newest entries first.

## 2026-12-24 — DB-01 final local verification and acceptance

- Verification completed with operator-configured local credentials (no secrets printed or committed): runtime `xplayer_app` on local `xplayer_dev`; migrations `xplayer_migrator` on local `xplayer_dev`; integration tests restricted to local `xplayer_test` only.
- Reviewed `xplayer_dev` and `xplayer_test` privileges read-only: non-superuser roles with no memberships; runtime `USAGE` only on `app`, no `infra` access; default privileges in `app` grant `xplayer_app` table `arwd` (`INSERT, SELECT, UPDATE, DELETE`) and sequence `rU` (`SELECT, USAGE`).
- Confirmed future append-only `match_events` and `match_event_audit` migrations must explicitly revoke `PUBLIC` and `xplayer_app` table/sequence privileges and grant only `SELECT, INSERT` (or `USAGE, SELECT` for sequences); documented in `backend/migrations/README.md` and `docs/DATABASE_DESIGN.md`.
- Defects/coverage fixes within DB-01:
  - Added hard integration-test target guard: aborts before connecting unless both test URLs target local `xplayer_test` with exact `xplayer_migrator`/`xplayer_app` roles; verified wrong target abort.
  - Added migration ordering rejection coverage, real database health/graceful-shutdown integration coverage, runtime migration-history privilege assertions, and database URL host/name helpers.
  - Enforced serial test execution (`--test-concurrency=1`) for lower resource use and deterministic database tests.
- Acceptance evidence (owner/agent: OpenCode implementation agent; working tree uncommitted):
  - `npm run typecheck` — pass.
  - `npm run build` — pass.
  - `npm test` — 37 passed, 0 failed, 0 skipped.
  - `npm run test:integration` — 12 passed, 0 failed, 0 skipped, serial on `xplayer_test` (migration history, idempotency, ordering rejection, checksum drift, advisory-lock concurrency, failed-migration transaction rollback, down/re-apply rollback, application transactions, restricted runtime permissions/append-only behavior, health check, graceful shutdown, full rollback cleanup).
  - `git diff --check` — clean.
  - Actual server health/shutdown verification against `xplayer_dev` (read-only `SELECT 1`): `/health` 200, `/health/ready` 200, database `ok`, graceful shutdown `ok` without timeout.
- Status: `XPL-DB-01` marked `ACCEPTED` (local). Added `XPL-DB-01-STAGING` as `PLANNED` / pending separate staging verification. No destructive operations against `xplayer_dev`; no business-domain tables created.
- Next recommended task: detailed database requirements and ERD design, not premature API or mobile UI implementation.

## 2026-12-24 — DB-01 local database foundation implemented (verification pending credentials)

- Status change: added `XPL-DB-01` as `IN_PROGRESS`; owner/agent: OpenCode implementation agent; working tree uncommitted.
- Added `backend/` strict TypeScript foundation using Node.js + Express, Zod, `pg` and native PostgreSQL SQL migrations without an ORM.
- Added separate runtime (`xplayer_app`) and migration (`xplayer_migrator`) environment validation/pools, runtime superuser/migration-role guard, transaction helper, database health checks (`/health`, `/health/ready`) and graceful shutdown.
- Added checksummed, advisory-locked, transactional migration runner with history in `infra.schema_migrations`, rollback support and runtime access revocation.
- Added unit tests plus opt-in PostgreSQL integration tests covering migrations, idempotency, concurrency, checksum drift, transactional failure, rollback and restricted runtime append-only permissions.
- Added placeholder-only root `.env.example`, backend/migration documentation and read-only `backend/sql/inspect_privileges.sql` review script; documented explicit append-only permission pattern for future match-event/audit tables.
- Evidence: `npm run typecheck` pass; `npm run build` pass; `npm test` 25 passed, 1 skipped (PostgreSQL integration suite skipped because local credentials were not configured); `git diff --check` clean. Local default-privilege review and integration tests remain pending operator-configured credentials, so DB-01 is not accepted/complete.

## 2026-12-21 — Vue management dashboard direction recorded

- Added `ADMIN_DASHBOARD_ARCHITECTURE.md` with Vue 3 + TypeScript + Vite, lightweight feature modules, shared API contracts, permissions and management capabilities.
- Recorded `back-stage` as a reference for generic administration engineering patterns only.
- Explicitly prohibited betting/gambling features, code, APIs, stores, schema, odds, settlement, wallets and related risk controls.
- Updated README, Master Plan, System Architecture, Development Roadmap and Decision Log.
- Database/API-first implementation priority remains unchanged; no application implementation is claimed.

## 2026-12-21 — Initial documentation pack

- Created a consolidated project documentation structure for the fresh XPLAYER repository.
- Preserved the supplied master handoff as `PROJECT_HANDOFF.md`.
- Added master plan, feature registry, roadmap, architecture, initial database/API drafts, security plan, test strategy and decision log.
- Brand naming intentionally left undecided.
- No application implementation or production database migration is claimed by this documentation update.


## 2026-12-21 — UI/UX direction recorded

- Added `UI_UX_DESIGN_SPEC.md` with Facebook-inspired navigation patterns adapted for a sports utility app.
- Recorded Dark mode as default and Light mode as an available Appearance setting.
- Reaffirmed no social posting feed and database/API-first implementation order.
- Updated README, Master Plan, Development Roadmap, and Decision Log references.
