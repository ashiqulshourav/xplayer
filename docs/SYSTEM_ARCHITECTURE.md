# System Architecture

## 1. High-level components

```text
React Native / Expo App
  ├── Screens and reusable UI
  ├── API client + auth/session handling
  ├── Local SQLite event queue
  ├── Sync worker (clientEventId, retry, reconciliation)
  └── Active match/controller state
             │ HTTPS / JSON
             ▼
Node.js + Express API (/api/v1)
  ├── Routes (HTTP mapping)
  ├── Controllers (request/response)
  ├── Services (domain rules and workflows)
  ├── Repositories (persistence abstraction)
  ├── Middleware (auth, rate limit, validation, geo checks)
  └── Background jobs (notifications, ranking aggregation as needed)
             │
             ▼
PostgreSQL
  ├── Users / profiles
  ├── Venues
  ├── Teams / memberships
  ├── Matches / participants
  ├── Match events / audit records
  ├── Verification decisions / disputes
  └── Ranking/statistics records
```

## 2. Mobile application

React Native + Expo; Android first, iOS after Android validation. Suggested modules: `api/`, `offline/`, `screens/`, `components/`, `state/`. Store queued events durably in SQLite. UI must clearly distinguish locally saved, queued, synced, rejected and conflict states. Do not report an event as server-accepted until the server acknowledges it.

## 3. Backend layering

- `routes/`: route definitions and middleware composition.
- `controllers/`: parse/validate request boundary and format response.
- `services/`: business workflows, authorization decisions and domain invariants.
- `repositories/`: database access behind interfaces; avoid Supabase-specific calls in domain services.
- `middleware/`: authentication, authorization, rate limiting, input validation and location checks.
- `migrations/`: versioned SQL schema changes.

## 4. Core domain boundaries

- Identity & Access
- Player Profiles
- Teams & Membership
- Venues & Check-in
- Match Lifecycle
- Sport Rules / Scoring Engines
- Match Event Ledger & Audit
- Controller Assignment / Handover
- Verification & Disputes
- Offline Synchronization
- Statistics & Ranking
- Notifications

Sport-specific scoring should be isolated behind clear interfaces. Shared infrastructure can manage match lifecycle and event transport, but cricket overs/balls, football goals/cards, badminton games/sets and chess results/clocks must not be forced into one generic scoring rule set.

## 5. Match lifecycle (initial proposal)

`DRAFT → READY → LIVE → SUBMITTED → PENDING_CONFIRMATION → VERIFIED`

Alternative terminal/exception states may include `CANCELLED`, `DISPUTED`, `UNVERIFIED` and `ABANDONED`. Exact transitions, who can trigger them, deadlines and reopening rules are OPEN and must be approved in the API contract. A dispute must not be represented as a verified result.

## 6. Event processing principles

- Events are immutable facts once accepted; corrections are new events referencing the event being corrected.
- Each client-originated event has a globally unique/stable client event identifier scoped to the submitting installation/user as appropriate.
- Server validates match state, controller authorization, event ordering and sport rules.
- Idempotency prevents duplicate effects on retries.
- Concurrent controllers require explicit lease/epoch/version rules; last-write-wins is not acceptable for score events.
- Server response must identify accepted, duplicate, rejected and conflict events individually.

## 7. Environment and deployment

- `dev`: local development; Docker optional.
- `staging`: separate cloud environment and staging DB.
- `main`: production release and separate production DB.
- Use `.env.example` with variable names only. Keep secrets in local environment/secret manager.
- Verify current Supabase plan limits, backups, pause behavior and pricing before production commitments; values in the original blueprint are planning notes, not guaranteed current provider terms.

## 8. Operational concerns

Plan for structured logs with request/correlation IDs, match/event IDs, health/readiness endpoints, database migrations, backups and restore drills, monitoring for sync failures and stale queues, and safe shutdown. Define retention/deletion policy for location and audit data before launch.


## 9. Management dashboard

A separate management web app is planned using Vue 3 + TypeScript + Vite. It uses the same Node.js + Express API as the React Native player app; it is not a second backend and must not connect to privileged database credentials directly.

Use feature-based modules, focused reusable components, API/type separation, Vue Router and Pinia only where shared state is needed. Keep dependencies lean, lazy-load feature routes, and paginate/filter large data sets server-side. Backend authorization, role permissions and geographic scopes must be enforced on every protected endpoint; frontend route guards are not security boundaries.

The reference project `ashiqulshourav/back-stage` is for generic Vue/TypeScript administration patterns only. Betting/gambling code, APIs, stores, screens, schema, settlement, odds, wagers, wallets/balances and betting risk controls are explicitly excluded.

Detailed direction: `docs/ADMIN_DASHBOARD_ARCHITECTURE.md`.

## Deployment domains — confirmed 2026-12-21

- `xplayer.devnotation.com`: public landing and downloads.
- `apix.devnotation.com`: central backend API (`/api/v1/*`).
- `adminx.devnotation.com`: management dashboard.

These are planned hostnames, not evidence of DNS or deployment configuration.
