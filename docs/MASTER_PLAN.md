# XPLAYER — Master Project Plan

**Plan status:** Planning baseline  
**Updated:** 2026-12-21  
**Product name:** XPLAYER (working name; final brand naming deferred)  
**Canonical repository:** `https://github.com/ashiqulshourav/xplayer`

## 1. Product vision

Build a global, mobile-first on-field sports performance and talent discovery network. Players should be able to record real matches played on local grounds—even matches that are not covered by clubs, leagues, broadcasters or existing scorekeeping systems. Credible match records can contribute to player/team statistics and geographic rankings.

The product is not intended to be a general social network. Its core value is trusted sports participation data: who played, where the match took place, what happened, whether both sides accepted the result, and how the verified performance contributes to a player's record.

## 2. Product principles

1. **On-field participation:** match participation is associated with a venue and a check-in process using location signals/geofencing.
2. **Verified records:** disputed or unconfirmed matches must not silently become ranking-eligible results.
3. **Offline-first scoring:** a match must be scoreable when connectivity is poor; events are queued locally and synchronized later.
4. **Idempotent synchronization:** retrying an event batch must not create duplicate match effects.
5. **Sport-specific rules:** cricket, football, badminton and chess need distinct rules and event models where appropriate.
6. **Inclusive participation:** support informal and small-sided play, not only formal 11-a-side/team competitions.
7. **Lean product scope:** no social post feed, public media feed, likes or comments in the planned core product.
8. **Documented evolution:** schema, API and product-rule changes require same-change documentation updates.

## 3. Target platform and architecture

- Android-first mobile app built with React Native and Expo; iOS follows after Android validation.
- Node.js + Express API, versioned under `/api/v1/*`.
- PostgreSQL as the relational database; Supabase Free is the initial development/staging option, with paid capacity considered as usage grows.
- Repository/service boundaries keep domain logic independent of Supabase-specific APIs.
- SQLite on-device queue for offline match events.
- Web presence at `devnotation.com` is limited to landing, downloads, privacy/terms and sharing; it is not the primary application platform.

## 4. User and organization concepts

- Player profile: identity, location, sports, stats, ranking badge and contact method.
- Team: team profile, admin/captain/assistant roles, roster, join requests, match history and voting/selection list.
- Venue: named playing location with geographic verification configuration and duplicate detection.
- Match: sport, mode, venue, participants, controller, lifecycle, events, result and verification state.
- Match controller: an authorized person/device allowed to submit scoring events; the match creator is not required to be the scorer.
- Officials: optional/role-based match oversight, especially for larger or tournament matches.

## 5. Supported sports and match formats in the current blueprint

| Sport | Planned format | Roster / participant limits stated in blueprint |
|---|---|---|
| Cricket — Team Mode | Team vs team | 3–11 active players per side; tournament squad cap 15 per team |
| Cricket — Numbering Mode | Sequential batting order among available players | `match_mode: numbering`; ordered player list; example supports 5 players |
| Football | Team vs team | Up to 11 active players per side; tournament squad cap 15 per team |
| Badminton | Singles or doubles | 1 vs 1 or 2 vs 2 |
| Chess | Head-to-head | 1 vs 1 |

Friendly matches may use fewer players where the sport format permits. Exact sport rules, substitutions, innings/period rules and scoring event schemas remain to be specified in sport-specific contracts.

## 6. Match control and integrity

- Match controller can be a player or an official, depending on sport and match context.
- Cricket: a player on the batting side may control a casual match; an umpire/official may control larger matches.
- Football: an external referee/controller is preferred; an approved controller/captain may score friendly matches.
- Badminton: external controller preferred; player device is fallback.
- Chess: player device for casual play; referee for tournaments.
- Score corrections use append-only audit history: edits/undo actions record actor, time, prior value and new value; prior events are not erased.
- Opposing captain/player is asked to Confirm or Dispute at relevant checkpoints/end of match.
- A match not confirmed by both sides remains `UNVERIFIED` and is excluded from ranking points under the current blueprint.
- A dispute flag must be available to the opposing side. Dispute resolution workflow and authority are still open decisions.

## 7. Venue and location verification

The blueprint calls for GPS/geofence checks to reduce remote/fake match entry. Location is a verification signal, not proof by itself. The precise geofence radius, location accuracy threshold, spoofing response, privacy/retention policy, low-GPS fallback and appeal process must be decided before production.

## 8. Offline-first event synchronization

1. User checks in at the venue and starts an eligible match.
2. Scoring events are stored locally in SQLite when offline or online.
3. Each client event carries a stable `clientEventId` generated on the device.
4. When connectivity returns, the client uploads batches to `POST /api/v1/sync/events`.
5. Server enforces uniqueness/idempotency for the event identity and returns per-event acceptance/rejection status.
6. Conflicting or invalid events must be surfaced for reconciliation; do not silently overwrite match history.

Ordering, concurrent controllers, conflict resolution, event signatures and batch limits remain to be finalized in the API contract.

## 9. Ranking and statistics

Geographic ranking hierarchy:

`Village → Union → Upazila → District → Country → Global`

Planned ranking dimensions include players and teams, with Country/Worldwide selection and sport prioritization based on the player's most-played sport. Ranking eligibility is restricted to verified matches under the current policy.

**Not yet specified:** rating formula, performance weights, match-quality weighting, inactivity/decay, minimum sample size, ties, anti-farming rules, cross-region normalization, age/gender divisions (if any), season boundaries and appeals. Do not implement a production ranking formula until these are explicitly approved.

## 10. Product navigation and key screens

- Home
- Match Making + Field / venue search
- Live Match
- Team
- Profile / About
- Ranks (player/team tabs; Country/Worldwide toggle)
- Settings
- Notifications

Team page includes roles, roster cap, join requests, match history and voting/selection list. Profile includes name, location, sports, team, statistics, ranking badge and match/contact action.

## 11. Communication and non-goals

- No social post feed, photo/video posting feed, likes or comments.
- Contact buttons support match-related contact.
- Basic messaging may be considered in a later phase.
- Video calling is explicitly out of scope in the current blueprint.
- Tournament/league features are not fully specified and must be scoped separately before implementation.

## 12. Backend API groups (initial outline)

- `/api/v1/auth/*` — registration, OTP/email verification, login, refresh, anti-bot gate.
- `/api/v1/users/*` — player profile and statistics.
- `/api/v1/ranks/*` — player/team ranking.
- `/api/v1/venues/*` — venue creation, geofence and duplicate checks.
- `/api/v1/teams/*` — teams, roles, roster, history and join requests.
- `/api/v1/matches/*` — setup, modes, controller handover, confirmation/dispute and match lifecycle.
- `/api/v1/sync/events` — idempotent offline event batch synchronization.

Exact routes, HTTP methods, payloads, errors, auth scopes and pagination must be finalized in `API_CONTRACT.md` before implementation.

## 13. Delivery and environment strategy

- `dev`: local Node.js/Express development; Docker is not mandatory.
- `staging`: reviewed code deployed against a separate cloud staging database and staging environment variables.
- `main`: production release only after tests and acceptance pass, using a separate production database and secrets.
- Never commit `.env` files or credentials.
- Supabase Free constraints noted in the source blueprint: inactivity auto-pause, backup discipline and growth thresholds. Verify current provider limits and pricing before relying on specific thresholds.

## 14. Initial next steps

1. Establish the repository documentation baseline.
2. Confirm core product decisions and open questions.
3. Design and review initial PostgreSQL schema/migrations.
4. Finalize API contracts for match events, handover, confirm/dispute and sync.
5. Build Expo prototype for venue check-in → local SQLite queue → sync.
6. Validate Android field workflow before expanding to iOS and additional sports.

## 15. Definition of project success

The first useful release should reliably allow a small group to create a match at a venue, record sport events with or without connectivity, synchronize without duplicates, hand over scoring control safely, obtain opponent confirmation, and view an accurate player/team record. Ranking should only be introduced after verification and scoring rules are auditable.


## UI/UX Direction (Planning Only)

The current proposed direction uses familiar Facebook-inspired navigation patterns (top-level navigation, tabs, grouped cards, and category-based settings) without copying Facebook branding or social-feed features. XPLAYER has no social posting feed, posts, likes, or comments. Dark mode is the default and Light mode is selectable in Settings → Appearance. Proposed navigation: Home, Matches, Ranks, Notifications, Menu. See `docs/UI_UX_DESIGN_SPEC.md` for the screen/content plan and open decisions.

**Implementation order remains unchanged:** database architecture and API contracts first; mobile UI implementation only after the core backend contracts and match/sync/verification rules are reviewed and accepted.


## Management Dashboard Architecture

A separate web-based management dashboard will be built with Vue 3 + TypeScript + Vite. This choice reflects the product owner's hands-on experience with the `back-stage` Vue/TypeScript project. Use its effective patterns (feature modules, API/type separation, reusable components, Pinia, Vue Router, permission-aware navigation) as references, not as a code-import requirement.

The Vue dashboard and React Native player app will use the same Node.js + Express + TypeScript API and PostgreSQL database. Vue is not a replacement for the backend. No privileged database credentials may be exposed to the browser.

The management dashboard will cover player/team administration, venues, matches, verification/disputes, ranking oversight, staff roles/permissions, audit logs and system health. Backend authorization and geographic scope enforcement are mandatory; frontend route guards alone are insufficient.

**Strict exclusion:** no betting/gambling functionality, betting APIs, odds, wagers, settlement, wallet/balance, gambling risk controls, betting-specific tables, permissions, screens or code may be imported from the reference project. Only generic admin engineering patterns may be considered.

See `docs/ADMIN_DASHBOARD_ARCHITECTURE.md`. The implementation sequence remains Database → API contracts → Backend → Admin and Mobile clients.
