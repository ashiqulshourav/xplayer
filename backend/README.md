# XPLAYER Backend

Lightweight Node.js + Express + strict TypeScript backend foundation for XPLAYER.
Database access uses native PostgreSQL through `pg`; there is no ORM.

## Local setup

1. Use Node.js 22.9+ (verified on Node.js 24).
2. Copy the repository-root `.env.example` to `.env` and replace the `CHANGE_ME`
   placeholders locally. Do not commit `.env`.
3. Install dependencies:

   ```sh
   cd backend
   npm install
   ```

4. Run checks:

   ```sh
   npm run typecheck
   npm run build
   npm test
   ```

The runtime server requires `DATABASE_URL` using `xplayer_app`. The migration CLI
requires `MIGRATION_DATABASE_URL` using `xplayer_migrator`. Do not use the
`postgres` superuser for runtime access, and never give migration credentials to
the API process or clients.

## Scripts

| Script | Purpose |
|---|---|
| `npm run typecheck` | Strict TypeScript check with no emit |
| `npm run build` | Compile `src/` and `tests/` to `dist/` |
| `npm test` | Run all tests serially (PostgreSQL integration tests run when test URLs are configured, otherwise skip) |
| `npm run test:integration` | Run only PostgreSQL integration tests serially against the configured isolated test database |
| `npm start` | Start the API/health server from `dist/` |
| `npm run db:status` | Show applied/pending migrations without modifying the database |
| `npm run db:migrate` | Apply pending SQL migrations |
| `npm run db:rollback` | Roll back the latest migration |

All scripts load the repository-root `.env` when present. Migrations are read
from `backend/migrations`; set `MIGRATIONS_DIR` to override.

## Database foundation

- `src/config/env.ts` — Zod-validated runtime and migration configurations.
- `src/db/pool.ts` — `pg` connection pools for runtime and migration roles.
- `src/db/transaction.ts` — `withTransaction` with commit/rollback/error handling.
- `src/db/health.ts` — database connectivity check used by readiness.
- `src/db/role-guard.ts` — rejects superuser or migration-role runtime sessions.
- `src/lib/shutdown.ts` — idempotent graceful shutdown for server + pool.
- `src/migrations/` — checksummed, advisory-locked, transactional SQL runner.
- `src/app.ts`, `src/server.ts` — minimal Express app exposing `/health` (liveness)
  and `/health/ready` (database readiness).

Migration history is stored in `infra.schema_migrations`. The runner bootstraps
that table, takes a PostgreSQL advisory lock, verifies SHA-256 checksums and runs
each migration in its own transaction. See `migrations/README.md` and
`docs/DATABASE_DESIGN.md` for conventions and append-only permission patterns.

## PostgreSQL integration tests

Integration tests create and remove uniquely named temporary tables and migration
history rows, so run them only against an isolated test database (not staging or
production) whose roles are `xplayer_migrator` and `xplayer_app` and whose `app`
and `infra` schemas mirror the local setup. The test harness aborts before opening
any connection unless both test URLs target local `xplayer_test` with the exact
`xplayer_migrator` / `xplayer_app` roles. They cover migration ordering,
idempotency, checksum drift, advisory-lock concurrency, transactional failure,
rollback, runtime permission restrictions, database health and graceful shutdown.

Configure locally in the repository-root `.env` (or exported environment
variables), outside chat and without committing secrets:

```dotenv
TEST_DATABASE_URL=postgresql://xplayer_app:CHANGE_ME@localhost:5432/xplayer_test
TEST_MIGRATION_DATABASE_URL=postgresql://xplayer_migrator:CHANGE_ME@localhost:5432/xplayer_test
```

Then run `npm run test:integration`. Without those variables, the suite is
reported as skipped from `npm test` as well.

## Privilege review

Run the read-only review script with the migration connection when credentials
are available:

```sh
psql "$MIGRATION_DATABASE_URL" -f sql/inspect_privileges.sql
```

On PowerShell, pass the URL from your local environment as appropriate. Never
paste credentials into chat or commit outputs containing secrets.
