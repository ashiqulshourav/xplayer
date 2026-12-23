# Database migrations

This directory contains PostgreSQL-native SQL migrations applied by
`backend/src/migrations/runner.ts`. Do not add ORM-generated migrations.

## Naming and pairing

- Up migration: `NNNN_snake_case.sql`
- Optional reversible down migration: `NNNN_snake_case.down.sql`
- Versions are four digits and must be unique. Use the next available number.
- Every `.sql` file in this directory must match one of the two patterns.
- Never edit an applied migration. Add a new version instead; the runner stores a
  SHA-256 checksum (normalized to LF line endings) in `infra.schema_migrations`
  and refuses checksum drift.

## Execution contract

- The migration CLI connects with `MIGRATION_DATABASE_URL` (`xplayer_migrator`),
  never the runtime role.
- Migrations run inside a transaction provided by the runner. Do not include
  `BEGIN`, `COMMIT`, `ROLLBACK` or statements that cannot run in a transaction
  (for example `CREATE INDEX CONCURRENTLY`).
- A session-level PostgreSQL advisory lock serializes concurrent runners.
- Each migration and its history row commit atomically. If the SQL or history
  insert fails, both are rolled back.
- The runner bootstraps `infra.schema_migrations` and revokes access from
  `PUBLIC` and `xplayer_app`.

## Append-only tables (future audit and match-event tables)

Reviewed local default privileges for `xplayer_migrator` in schema `app` grant
`xplayer_app` `INSERT, SELECT, UPDATE, DELETE` (`arwd`) on new tables and
`SELECT, USAGE` (`rU`) on new sequences. This blanket table DML is not safe for
append-only tables by itself.

Every migration that creates `match_events`, `match_event_audit`, or another
append-only table must include explicit restrictive grants in the same migration:

```sql
REVOKE ALL ON TABLE app.match_events FROM PUBLIC, xplayer_app;
GRANT SELECT, INSERT ON TABLE app.match_events TO xplayer_app;

REVOKE ALL ON TABLE app.match_event_audit FROM PUBLIC, xplayer_app;
GRANT SELECT, INSERT ON TABLE app.match_event_audit TO xplayer_app;
```

Do not grant `UPDATE`, `DELETE`, `TRUNCATE` or schema `CREATE` to `xplayer_app`
on these tables. If a table uses a sequence, revoke `ALL` on the sequence from
`PUBLIC, xplayer_app` and grant only `USAGE, SELECT` to `xplayer_app`. The
runtime role must remain unable to modify `infra.schema_migrations` and must not
receive `CREATE` on `app` or access to `infra`.

No business-domain tables exist yet. Add them only after the related schema
decisions in `docs/DATABASE_DESIGN.md` are reviewed and approved.
