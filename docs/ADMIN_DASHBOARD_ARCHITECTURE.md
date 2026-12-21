# XPLAYER Management Dashboard Architecture

**Status:** APPROVED DIRECTION — planning only; implementation has not started  
**Date:** 2026-12-21  
**Reference project:** https://github.com/ashiqulshourav/back-stage

## 1. Purpose

XPLAYER will have a separate web-based Management Dashboard for authorized staff to operate and monitor the sports platform. It is distinct from the player-facing React Native application.

The user selected Vue because they have practical experience building and maintaining the `back-stage` Vue + TypeScript project. XPLAYER should follow familiar, effective engineering patterns from that project while keeping XPLAYER's own domain model, visual identity, security rules, and lightweight scope.

## 2. Technology direction

- Vue 3
- TypeScript (strict typing)
- Vite
- Vue Router
- Pinia, only for state that genuinely needs to be shared
- Fetch/Axios API client, selected after reviewing backend contract and bundle needs
- Reusable, focused components
- Feature/module-based organization
- Theme-aware UI; Dark default and Light optional
- Responsive desktop-first management experience

Do not add dependencies merely because they exist in the reference project. Choose the smallest suitable set for each feature. UI component library selection remains open until a small proof-of-concept and bundle review.

## 3. System boundaries

```text
React Native + Expo Player App ─┐
                               ├── Node.js + Express + TypeScript API
Vue 3 + TypeScript Admin App ──┘             |
                                             v
                                    PostgreSQL / Supabase
```

- The player app and management dashboard use the same versioned backend API.
- Vue is the management frontend, not the backend.
- Node.js + Express remains the only application backend and owns business rules and authorization.
- PostgreSQL remains the source of truth.
- Do not connect the Vue app directly to privileged database credentials.
- Supabase Auth may provide identity/token issuance; the Express API must validate tokens and enforce permissions for every protected operation.

## 4. Reference project review

The reference repository is `ashiqulshourav/back-stage`, default branch `dpg317`. Its inspected patterns include:

- Vue 3 + TypeScript + Vite.
- Feature-oriented views under `src/views/`.
- API functions separated from API type definitions under `src/api/`.
- Pinia stores for user, permission, and settings state.
- Vue Router with route metadata and permission-aware navigation.
- Reusable page components, search forms, table column definitions, dialogs, and hooks.
- Type checking through `tsc` and `vue-tsc`.

These are reference patterns, not a code-import instruction. XPLAYER will be a fresh repository and will not copy the old application's betting implementation or domain logic.

## 5. Explicit exclusions — no betting or gambling

XPLAYER must not contain betting or gambling functionality. Do not import, reproduce, or adapt any of the following from the reference project:

- Betting center, betting APIs, betting stores, betting screens, odds, wagers, or gambling workflows.
- Betting settlement, stake, payout, balance, wallet, or gambling transaction logic.
- Betting risk controls, betting delay controls, bookmaker/tenant betting operations, or related reports.
- Any betting-specific database tables, API contracts, permissions, terminology, or UI components.

Only generic administration patterns may be considered for reuse after review. Sports match management, score verification, dispute handling, player/team administration, venue management, rankings, and audit history are XPLAYER-specific domains and must be designed independently.

## 6. Proposed module structure

```text
admin/src/
  api/
    auth/
    users/
    teams/
    matches/
    venues/
    rankings/
    verification/
    system/
  components/
    forms/
    tables/
    dialogs/
    feedback/
  layouts/
  modules/
    dashboard/
    userManager/
    teamManager/
    matchManager/
    venueManager/
    rankingManager/
    verificationCenter/
    disputeCenter/
    roleManager/
    operationLog/
  router/
  stores/
  types/
  utils/
  styles/
```

Each feature module should own its page-level components, API calls/types where appropriate, validation, and tests. Shared components should remain generic and small. Avoid premature abstraction and oversized global stores.

## 7. Management capabilities in scope for planning

- Dashboard and system overview.
- User/player account and profile management.
- Team and membership administration.
- Sport and format configuration.
- Location hierarchy and venue verification.
- Match lookup and operational review.
- Match confirmation and dispute workflows.
- Ranking integrity and calculation monitoring.
- Staff roles, permissions, and geographic scopes.
- Append-only administrative audit logs.
- Notifications and support tools.
- System health and synchronization monitoring.

Exact capabilities and write permissions must be defined in the API and authorization contracts before implementation. Admins must not silently edit scores or rankings; corrections require explicit audited workflows.

## 8. Authorization and security requirements

- Enforce authorization in the backend on every protected endpoint; frontend route guards and hidden buttons are usability features only.
- Model staff roles and granular permissions. Geographic scope must constrain country/regional managers to assigned areas.
- Record actor, action, target, timestamp, and relevant before/after context for sensitive administrative actions.
- Apply least privilege to database and service credentials.
- Never expose Supabase service-role keys or other privileged secrets to the browser.
- Protect sensitive operations with server-side validation, audit history, and appropriate confirmation/re-authentication.

## 9. Performance and maintainability

- Keep the admin bundle and dependency set lean.
- Lazy-load feature routes and heavy charts/tables.
- Paginate and filter large datasets server-side.
- Avoid fetching full datasets when summaries or cursor pagination suffice.
- Use Pinia only for shared session, permission, and UI state that needs it.
- Use strict TypeScript and shared API contracts generated/maintained from the approved backend contract.
- Keep modules independently understandable and testable.

## 10. Delivery order and implementation gate

The approved overall order remains:

1. Database requirements, detailed ERD, schema, constraints, indexes, and migrations.
2. API contracts, including authentication, role/permission scopes, and management endpoints.
3. Node.js + Express backend modules and acceptance tests.
4. Vue management dashboard and React Native player app against the accepted API contracts.

The management dashboard may be implemented incrementally alongside mobile after the backend contracts and relevant modules are accepted. It must not cause the database/API-first sequence to be bypassed.

## 11. Status

This document records the selected architecture and reference patterns only. It does not claim that the Vue admin application, backend, database, or management APIs have been implemented.