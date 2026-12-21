# Development Roadmap

This is a proposed sequence, not a promise of dates. Each phase has an exit gate. Do not start downstream work while its required contracts or integrity prerequisites remain unresolved.

## Phase 0 — Planning and product decisions

**Work:** confirm scope, define user roles, match lifecycle, venue/location policy, dispute handling, ranking eligibility and MVP sport. Review this documentation pack.

**Exit gate:** decisions are recorded in `DECISION_LOG.md`; unresolved questions have an owner and are not hidden inside implementation assumptions.

## Phase 1 — Repository and platform foundation

**Work:** backend Node/Express skeleton; Expo mobile skeleton; environment configuration; lint/typecheck/test/build scripts; migrations framework; CI; dev/staging/main workflow.

**Exit gate:** clean setup from README, health endpoint, app starts on Android emulator/device, staging isolated from production, no secrets committed.

## Phase 2 — Identity, player, team and venue foundation

**Work:** auth/session flows; player profile; teams/roles/membership; venue registry and duplicate checks; initial location permission UX.

**Exit gate:** authorization tests cover role boundaries; privacy disclosures and location retention policy approved; venue data can be created and retrieved.

## Phase 3 — Match core and one sport vertical slice

**Work:** match lifecycle; controller assignment; event model; audit log; first selected sport/mode end-to-end. The source blueprint lists cricket as a key use case but does not explicitly approve an MVP order; confirm before locking it.

**Exit gate:** create → score → correct/undo with audit → finish match works; sport rules are documented and covered by tests.

## Phase 4 — Offline-first sync and verification

**Work:** SQLite event queue; stable `clientEventId`; batch sync; server idempotency; reconnect/retry; controller handover; opponent Confirm/Dispute; unverified state.

**Exit gate:** airplane-mode match, reconnect sync, duplicate batch replay, partial failure, conflicting controller and dispute scenarios pass; no duplicate score effects.

## Phase 5 — Ranking and statistics

**Work:** player/team statistics; geographic hierarchy; Country/Worldwide views; approved rating formula and ranking ledger.

**Exit gate:** formula approved and versioned; only eligible verified matches count; recomputation is reproducible and auditable; anti-farming tests pass.

## Phase 6 — Additional sports

**Work:** football, badminton and chess as separate sport-specific modules, each with rules, event schema, UI and tests.

**Exit gate:** each sport has documented rules and independent acceptance evidence; shared platform logic does not erase sport-specific semantics.

## Phase 7 — Release hardening and launch

**Work:** security review, privacy/terms, monitoring, backup/restore drills, load and offline reliability tests, Play Store release, then iOS validation/release.

**Exit gate:** production checklist signed off; restore tested; operational ownership and incident response documented.

## Cross-phase rules

- Keep API and schema docs in sync with implementation.
- Prefer vertical slices over building every screen before a working match flow.
- Do not build production ranking before verification and ranking rules are approved.
- Treat offline sync, event audit and controller concurrency as core correctness requirements, not later polish.


## UI planning note

The UI direction is documented in `UI_UX_DESIGN_SPEC.md`: familiar Facebook-inspired navigation pattern, XPLAYER-specific sports utility content, Dark default and optional Light mode. This is planning only. It does not move mobile UI ahead of database and API work.


## Management dashboard track (after API foundations)

Once the relevant backend contracts and authorization model are accepted, implement the Vue 3 + TypeScript + Vite management dashboard incrementally alongside the mobile client. Begin with authenticated shell, permission-aware navigation, dashboard summaries, then user/team/venue/match/verification/ranking administration and audit views. The dashboard must consume the shared Express API; do not add a separate backend or direct privileged database access.

See `docs/ADMIN_DASHBOARD_ARCHITECTURE.md`. This track does not change the database/API-first gate.
