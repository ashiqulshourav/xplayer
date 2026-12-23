# Feature Registry

**Status vocabulary**
- `PLANNED` — in intended scope, not implemented/accepted.
- `PROPOSED` — candidate design; requires review/approval.
- `OPEN` — product/technical decision unresolved.
- `IN_PROGRESS` — implementation underway with evidence linked.
- `TESTED` — implementation tested; acceptance evidence recorded.
- `ACCEPTED` — explicit acceptance criteria passed and documented.
- `DEFERRED` / `BLOCKED` — intentionally postponed / waiting on prerequisite.

No implementation status is inferred from this planning pack. All features begin as PLANNED, PROPOSED or OPEN.

| ID | Area | Feature | Initial status | Dependencies / notes |
|---|---|---|---|---|
| XPL-FOUND-01 | Foundation | Fresh repository and documentation baseline | IN_PROGRESS | This pack is the initial baseline; verify after local commit |
| XPL-FOUND-02 | Foundation | Node.js + Express API skeleton | PLANNED | Environment and API conventions |
| XPL-FOUND-03 | Foundation | Expo mobile app skeleton | PLANNED | Android-first |
| XPL-FOUND-04 | Foundation | dev/staging/main workflow | PLANNED | Separate DBs and secrets |
| XPL-DB-01 | Database | Local PostgreSQL foundation: Zod env, pg pools, transactions, checksummed SQL migrations, health checks, graceful shutdown | ACCEPTED | Locally accepted 2026-12-24: typecheck/build pass; 37/37 tests pass; 12/12 serial PostgreSQL integration tests pass on local xplayer_test; xplayer_dev privilege review passed read-only; evidence in DATABASE_DESIGN.md and CHANGELOG.md. Staging verification tracked separately as pending |
| XPL-DB-01-STAGING | Database | DB-01 staging verification | PLANNED | Pending staging credentials/environment; local acceptance does not claim staging or production |
| XPL-AUTH-01 | Identity | Registration and login | PLANNED | OTP/email verification and anti-bot design |
| XPL-AUTH-02 | Identity | Token refresh and session handling | PLANNED | Auth threat model |
| XPL-USER-01 | Player | Player profile and sport/location data | PLANNED | Identity and privacy decisions |
| XPL-TEAM-01 | Team | Team roles and membership | PLANNED | Admin/captain/assistant; join requests |
| XPL-TEAM-02 | Team | 15-player tournament squad cap | PLANNED | Sport/match rules |
| XPL-VENUE-01 | Venue | Venue creation and duplicate detection | PLANNED | Geographic data model |
| XPL-VENUE-02 | Venue | GPS/geofence check-in | PROPOSED | Radius, accuracy and spoofing policy OPEN |
| XPL-MATCH-01 | Match | Match creation and lifecycle | PLANNED | Sport and format rules |
| XPL-MATCH-02 | Cricket | Cricket team mode (3–11 per side) | PLANNED | Detailed scoring contract OPEN |
| XPL-MATCH-03 | Cricket | Cricket numbering mode | PLANNED | Ordered batting list and rules OPEN |
| XPL-MATCH-04 | Football | Football up to 11 per side | PLANNED | Detailed event model OPEN |
| XPL-MATCH-05 | Badminton | Singles and doubles | PLANNED | Scoring/rules contract OPEN |
| XPL-MATCH-06 | Chess | One-vs-one match | PLANNED | Clock/result model OPEN |
| XPL-CONTROL-01 | Match integrity | Controller assignment by sport/context | PLANNED | Role/authorization matrix |
| XPL-CONTROL-02 | Match integrity | Secure controller handover | PLANNED | Handover payload and concurrency rules OPEN |
| XPL-AUDIT-01 | Match integrity | Append-only audit log and undo | PLANNED | Event-sourcing/audit design |
| XPL-VERIFY-01 | Verification | Opponent Confirm / Dispute | PLANNED | State transitions and deadlines OPEN |
| XPL-VERIFY-02 | Verification | Unverified matches excluded from ranking | PLANNED | Ranking eligibility policy |
| XPL-SYNC-01 | Offline | SQLite local event queue | PLANNED | Client event schema |
| XPL-SYNC-02 | Offline | Idempotent event batch sync | PLANNED | Unique `clientEventId`; conflict rules OPEN |
| XPL-RANK-01 | Ranking | Geographic hierarchy | PLANNED | Village to Global |
| XPL-RANK-02 | Ranking | Player and team ranking | PLANNED | Formula OPEN; do not invent |
| XPL-RANK-03 | Ranking | Country / Worldwide toggle | PLANNED | Ranking dimensions |
| XPL-STAT-01 | Statistics | Player/team performance statistics | PLANNED | Sport-specific aggregates |
| XPL-NOTIF-01 | Engagement | Match request/confirmation/dispute notifications | PROPOSED | Notification channels OPEN |
| XPL-MSG-01 | Communication | Basic messaging | DEFERRED | Later phase; no video call |
| XPL-TOUR-01 | Competition | Tournament/league management | OPEN | Scope not defined in master blueprint |
| XPL-SOC-01 | Product scope | No social feed / likes / comments | ACCEPTED | Explicit product constraint in blueprint |
| XPL-WEB-01 | Web | Landing/download/privacy/terms/sharing site | PLANNED | Not a web application platform |

## Status update rule

For every status change, record date, evidence, owner/agent and relevant commit/PR in `CHANGELOG.md`. `TESTED` and `ACCEPTED` require reproducible evidence; do not use them for code that merely compiles.
