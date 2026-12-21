# API Contract — Initial Outline

**Status:** Route groups and behavioral requirements only. Request/response JSON schemas are not finalized.

## 1. Conventions to approve

- Base path: `/api/v1`.
- HTTPS in staging/production.
- JSON request/response bodies.
- Consistent error envelope with machine-readable code, safe message, request ID and field details where appropriate.
- Authentication and role authorization on every protected operation.
- Pagination conventions for collection endpoints.
- UTC timestamps in ISO 8601 format.
- Explicit schema versioning for queued match events.

## 2. Initial route groups

| Group | Candidate routes | Responsibility |
|---|---|---|
| Auth | `/auth/register`, `/auth/verify`, `/auth/login`, `/auth/refresh`, `/auth/logout` | Identity/session lifecycle |
| Users | `/users/me`, `/users/:id` | Profile and public player data |
| Ranks | `/ranks/players`, `/ranks/teams` | Ranking views and filters |
| Venues | `/venues`, `/venues/:id`, `/venues/check-in` | Venue search/create/check-in |
| Teams | `/teams`, `/teams/:id`, `/teams/:id/members`, `/teams/:id/join-requests` | Team and roster management |
| Matches | `/matches`, `/matches/:id`, `/matches/:id/events`, `/matches/:id/controller-handover`, `/matches/:id/confirm`, `/matches/:id/dispute` | Match lifecycle and control |
| Sync | `POST /sync/events` | Idempotent offline event batch upload |

These are candidate paths; exact HTTP methods and resource shapes need approval.

## 3. Event sync requirements

Each event should include, at minimum, a stable `clientEventId`, `matchId`, event schema version, event type, sport-specific payload and client creation timestamp. Actor/controller identity must be derived from authenticated server context or validated against it, not blindly trusted from the body.

The sync endpoint should:

1. Authenticate the submitting user/device.
2. Validate batch size and payload schemas.
3. Verify match membership/state and active controller authorization.
4. Enforce idempotency for each event.
5. Apply accepted events transactionally and assign server sequence numbers.
6. Return a per-event outcome: accepted, duplicate, rejected or conflict.
7. Provide enough information for the device to safely retry only unresolved events.

## 4. Controller handover contract requirements

Must define current controller, target controller, authorization, handover token/nonce, controller epoch/version, expiry, acceptance, revocation and race handling. Only one controller should be authoritative for a given epoch. Old controllers must be unable to submit new authoritative events after handover is committed.

## 5. Confirm / dispute requirements

Must define which users represent each side, who may confirm, whether confirmation is per period and/or final result, allowed decision transitions, dispute reason/evidence, time windows, resolution authority and whether a verified result can later be reopened.

## 6. Open contract decisions

- Access/refresh token format, expiry, rotation and revocation.
- OTP/email provider and anti-bot challenge.
- Error codes and rate limits.
- Match state machine and event ordering semantics.
- Event conflict response and client reconciliation behavior.
- Handover atomicity and concurrency semantics.
- Confirm/dispute workflow and timeout policy.
- Ranking read filters and pagination.
- Venue search and location privacy behavior.
- API version compatibility and deprecation policy.

Do not implement clients against guessed payloads. Finalize schemas and examples before the first end-to-end vertical slice.
