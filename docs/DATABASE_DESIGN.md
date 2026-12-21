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
