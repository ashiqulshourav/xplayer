# Database Design — Initial Proposal

**Status:** Conceptual draft only. This is not an approved schema and must not be applied as a production migration without review.

## 1. Design principles

- PostgreSQL relational model with migrations.
- Repository layer hides provider-specific persistence details.
- Use stable primary keys (UUID recommended; confirm convention).
- Store timestamps in UTC; keep user-facing timezone/locale at presentation boundaries.
- Preserve match event history; corrections should be auditable.
- Use database constraints for uniqueness and referential integrity, not application checks alone.
- Avoid storing precise location longer than necessary; retention/access policy is OPEN.

## 2. Candidate entities

| Table | Purpose | Candidate key relationships |
|---|---|---|
| `users` | Authentication identity | One-to-one/one-to-many profile relation TBD |
| `player_profiles` | Public/player-specific profile | `user_id` unique FK |
| `venues` | Playing grounds and geofence metadata | Created by user; coordinates/location metadata |
| `teams` | Team identity and metadata | Created/administered by users |
| `team_members` | Membership and roles | Unique `(team_id, user_id)`; role |
| `matches` | Match metadata and lifecycle | Venue, creator, sport, mode, controller |
| `match_participants` | Players/teams participating in a match | Match + participant identity |
| `match_events` | Append-only scoring and lifecycle events | Match, actor, clientEventId, sequence |
| `match_event_audit` | Corrections/undo audit if not fully represented by events | Original/corrective event references |
| `match_verifications` | Confirm/dispute decisions | Match, user/side, decision, timestamp |
| `controller_assignments` | Current/history of scoring controller | Match, user/device, assignment epoch |
| `ranking_snapshots` | Versioned ranking outputs | Sport, scope/region, entity, period/version |

Some tables may be combined or split after detailed domain modeling. Do not treat this list as final.

## 3. Important constraints to design

- Unique event idempotency key, e.g. `(match_id, client_event_id)` or a stronger scoped key after threat review.
- Unique team membership per user/team.
- Match participant uniqueness rules appropriate to sport/mode.
- At most one active controller lease per match/epoch, with explicit handover history.
- Verification decision uniqueness/updates must preserve audit history.
- Match state transitions enforced in services and, where practical, transactional constraints.
- Tournament roster cap 15 per team where the tournament model applies; friendly match participation may be smaller.

## 4. Event record fields (candidate)

`id`, `match_id`, `client_event_id`, `actor_user_id`, `controller_epoch`, `event_type`, `payload_json`, `client_created_at`, `server_received_at`, `server_sequence`, `schema_version`, `status`, `supersedes_event_id`.

Payload must be validated against the sport-specific event schema. Do not trust client timestamps, user IDs, controller IDs or calculated totals without server-side authorization and validation.

## 5. Open schema decisions

- UUID strategy and ID exposure policy.
- Whether auth users and player profiles are separate tables.
- How teams are represented as match participants.
- Sport-specific event payload storage vs normalized event tables.
- Geospatial extension/index choice and geofence precision.
- Controller lease/epoch model.
- Verification state/history and dispute case model.
- Ranking ledger vs snapshots/materialized aggregates.
- Location/audit retention, deletion and privacy requirements.
- Tournament entities and bracket/fixture schema.

## 6. Migration discipline

Every migration must be reversible where practical, reviewed, tested against staging data, and accompanied by updates to `API_CONTRACT.md`, `SYSTEM_ARCHITECTURE.md` and this file when behavior/contracts change. Never edit an already-applied production migration in place; add a new migration.

## 7. Database foundation implemented (DB-01 — locally accepted 2026-12-24; staging verification pending)

The lightweight TypeScript database foundation lives under `backend/` and uses
native PostgreSQL SQL migrations without an ORM.

### Credentials and environment

- `DATABASE_URL` is the runtime connection and must use `xplayer_app`; the
  runtime configuration rejects the `postgres` superuser and the migration role.
- `MIGRATION_DATABASE_URL` is used only by the migration CLI and must use
  `xplayer_migrator`; it is never loaded by the runtime server or clients.
- Environment validation uses Zod. Templates contain placeholders only; no
  credentials are stored in the repository.
- Startup verifies that the runtime connection is not a superuser and does not
  inherit the migration role.

### Connection, transactions and shutdown

- `pg` connection pooling is created separately for runtime and migration use.
- `withTransaction` provides commit/rollback handling and destroys the client if
  rollback itself fails.
- Graceful shutdown runs server close and pool end idempotently with a timeout.
- `GET /health` reports process liveness; `GET /health/ready` runs a `SELECT 1`
  database health check and returns `503` when unavailable. Responses do not
  expose connection details.

### Versioned SQL migration runner

- Migrations are PostgreSQL-native SQL files named `NNNN_snake_case.sql`, with
  optional `NNNN_snake_case.down.sql` rollback files.
- The runner stores history in `infra.schema_migrations` with version, name,
  SHA-256 checksum (LF-normalized), applied timestamp, applying role and
  execution time.
- A PostgreSQL advisory lock serializes concurrent migration runs.
- Each migration executes inside a transaction with its history row; SQL failure
  rolls back both. Applied-migration checksum drift and missing applied files
  are rejected. Rollback executes the down file and removes the history row in
  one transaction.
- The runner bootstraps `infra.schema_migrations` and revokes access from
  `PUBLIC` and `xplayer_app`; the runtime role cannot read or modify migration
  history.
- No business-domain tables are created in DB-01.

### Default privileges and append-only tables

Existing `app`/`infra` schemas, roles and default privileges are owned by the
local database setup and are not recreated by the application. Default
privileges may grant `xplayer_app` broad table DML, so every future append-only
audit or match-event table must explicitly revoke runtime privileges in its
creating migration and grant only `SELECT, INSERT`, for example:

```sql
REVOKE ALL ON TABLE app.match_events FROM PUBLIC, xplayer_app;
GRANT SELECT, INSERT ON TABLE app.match_events TO xplayer_app;
REVOKE ALL ON TABLE app.match_event_audit FROM PUBLIC, xplayer_app;
GRANT SELECT, INSERT ON TABLE app.match_event_audit TO xplayer_app;
```

`UPDATE`, `DELETE`, `TRUNCATE` and schema `CREATE` must remain unavailable to
`xplayer_app` on these tables. The read-only review script is
`backend/sql/inspect_privileges.sql`. No secrets should be pasted into chat or
committed.

### Local acceptance evidence (2026-12-24)

Reviewed `xplayer_dev` and `xplayer_test` with the migration role (read-only
`inspect_privileges.sql` and integration assertions):

- `xplayer_app` and `xplayer_migrator` are non-superuser login roles with no
  role memberships.
- Runtime role schema privileges: `USAGE` on `app` without `CREATE`; no `USAGE`
  or `CREATE` on `infra`.
- Blanket default privileges for `xplayer_migrator` in schema `app`: tables
  grant `xplayer_app` `arwd` (`INSERT, SELECT, UPDATE, DELETE`; no `TRUNCATE`,
  `REFERENCES` or `TRIGGER`) and sequences grant `rU` (`SELECT, USAGE`).
  Therefore future `match_events` and `match_event_audit` migrations must include
  the explicit restrictive revoke/grant pattern above; this is enforced by
  migration review and covered by the integration permission tests.
- Environment URLs verified without printing secrets: runtime uses local
  `xplayer_app` against `xplayer_dev`; migrations use local `xplayer_migrator`
  against `xplayer_dev`; integration URLs use the same roles against local
  `xplayer_test` only. The integration harness aborts before connecting if a
  test URL targets any database other than local `xplayer_test` or another role.
- Serial integration suite on `xplayer_test`: 12 passed, 0 failed (migration
  history, idempotency, out-of-order rejection, checksum drift, advisory-lock
  concurrency, failed-migration transaction rollback, down/re-apply rollback,
  transaction commit/rollback, restricted runtime permissions/append-only
  behavior, database health, graceful shutdown and full rollback cleanup).
- Complete `npm test` run: 37 passed, 0 failed, 0 skipped. Typecheck and build
  passed; `git diff --check` clean. Read-only health verification against
  `xplayer_dev` returned liveness/readiness 200 with database health `ok` and
  graceful shutdown completed without timeout. No destructive operations were
  run against `xplayer_dev` and no business-domain tables were created.
- **Staging verification: PENDING.** Local acceptance does not claim staging,
  production or Supabase verification; those require separate approved
  credentials/environment checks.
