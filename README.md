# XPLAYER

**Working product name:** XPLAYER (final public brand name is intentionally undecided)  
**Product:** Global on-field sports performance, match verification, talent discovery and ranking platform.

XPLAYER aims to make verified sports participation and performance measurable for amateur and professional players, including informal/local matches that are rarely recorded. The platform is mobile-first (Android first, then iOS), offline-first for match events, and designed around verified match records rather than a social posting feed.

## Project source of truth

- `docs/PROJECT_HANDOFF.md` — original master handoff/blueprint supplied for this project.
- `docs/MASTER_PLAN.md` — consolidated product scope and delivery plan.
- `docs/FEATURE_REGISTRY.md` — feature inventory, dependencies and status.
- `docs/DEVELOPMENT_ROADMAP.md` — proposed delivery sequence and gates.
- `docs/SYSTEM_ARCHITECTURE.md` — high-level architecture and boundaries.
- `docs/ADMIN_DASHBOARD_ARCHITECTURE.md` — Vue 3 + TypeScript management dashboard architecture, reference patterns and explicit no-betting boundary.
- `docs/DATABASE_DESIGN.md` — initial data model proposal; not an approved migration.
- `docs/API_CONTRACT.md` — initial API surface and payload principles; schemas remain to be finalized.
- `docs/SECURITY_AND_ANTICHEAT.md` — threat areas and planned controls.
- `docs/TESTING_AND_ACCEPTANCE.md` — test strategy and acceptance expectations.
- `docs/DECISION_LOG.md` — decisions stated in the supplied blueprint and open decisions.
- `docs/CHANGELOG.md` — documentation and project change history.

## Current planning status

This pack establishes the planning baseline plus the initial DB-01 database
foundation under `backend/`. DB-01 is locally accepted against `xplayer_dev` and
`xplayer_test` as of 2026-12-24 (typecheck, build, unit tests, serial PostgreSQL
integration suite, privilege inspection, health check and graceful shutdown
passed). Staging verification remains pending. The mobile app, full API, ranking
engine and match engine are not implemented. Feature statuses are marked
`PLANNED`, `PROPOSED`, `OPEN`, `IN_PROGRESS` or `ACCEPTED` only with recorded
evidence.

## Local database foundation (DB-01)

- Environment template: copy `.env.example` to `.env` at the repository root and
  fill placeholders locally. Never commit credentials.
- Runtime role: `DATABASE_URL` must use `xplayer_app` (never `postgres`).
- Migration role: `MIGRATION_DATABASE_URL` must use `xplayer_migrator`; keep it
  separate from runtime credentials.
- Backend commands (run from `backend/`): `npm install`, `npm run typecheck`,
  `npm run build`, `npm test`, `npm run db:status`, `npm run db:migrate`,
  `npm run db:rollback`.
- Health endpoints: `GET /health` (liveness) and `GET /health/ready` (database
  readiness).
- See `backend/README.md` and `docs/DATABASE_DESIGN.md` for migration conventions,
  integration-test setup, and the explicit append-only permission pattern for
  future match-event and audit tables.
- Local acceptance evidence and staging-pending status are recorded in
  `docs/DATABASE_DESIGN.md`, `docs/FEATURE_REGISTRY.md`, `docs/CHANGELOG.md` and
  `docs/PROJECT_HANDOFF.md`.

## Technology direction

- Mobile: React Native + Expo; Android validation first, then iOS.
- Management dashboard: Vue 3 + TypeScript + Vite; lightweight modular admin client sharing the same backend API. The `back-stage` project is a generic engineering reference only; betting/gambling functionality is excluded.
- Backend: Node.js + Express, API-first under `/api/v1/*`.
- Database: PostgreSQL, initially using Supabase Free for development/staging evaluation.
- Mobile offline event queue: SQLite with client-generated `clientEventId` values.
- Backend layering: routes/controllers/services/repositories, keeping business logic independent of the database provider.

## Environments and branches

The intended flow is `dev` (local development) → `staging` (review and cloud staging DB) → `main` (production after acceptance). Environment secrets must not be committed. See `docs/MASTER_PLAN.md` and `docs/SYSTEM_ARCHITECTURE.md`.

## Working rules

1. Read `docs/PROJECT_HANDOFF.md` before making architectural changes.
2. Update the relevant docs in the same pull request/commit as API, schema, or rule changes.
3. Never mark a feature complete without test/acceptance evidence.
4. Keep open decisions visible; do not silently invent product rules.
5. Do not import code from the older `player` or `playerx` prototypes.
6. Keep this project separate from unrelated repositories and workstreams.

## Suggested first implementation milestones

1. Confirm the product requirements and open decisions.
2. Create PostgreSQL schema migrations for the initial entities.
3. Finalize API contracts for match events, handover, confirmation/dispute and sync.
4. Build an Expo proof of concept for field check-in → local event queue → server sync.
5. Add sport-specific match engines incrementally.

See `docs/DEVELOPMENT_ROADMAP.md` for proposed phases and exit criteria.
