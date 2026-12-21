# Testing and Acceptance Strategy

**Status:** Test strategy proposal. No test execution is claimed by this document.

## 1. Test layers

- Unit tests: sport rules, state transitions, ranking eligibility, idempotency and validation.
- Repository/integration tests: PostgreSQL constraints, transactions, migrations and rollback behavior.
- API tests: auth, authorization, error envelopes, pagination, match lifecycle, sync and verification.
- Mobile tests: offline queue persistence, app restart recovery, retries, duplicate responses and UI sync states.
- End-to-end tests: venue check-in → create match → score offline → reconnect → sync → opponent confirm → verified record.
- Security tests: unauthorized controller, replay, stale controller, role escalation, location spoof signals and rate limits.
- Operational tests: backup/restore, staging deployment, migrations, monitoring and safe shutdown.

## 2. Critical acceptance scenarios

1. A permitted user can create a venue/match within approved location policy.
2. A match can record events without network connectivity.
3. App process termination/restart does not lose queued events.
4. Replaying the same batch does not apply an event twice.
5. Partial batch failure can be retried without duplicating accepted events.
6. Unauthorized and stale controllers cannot submit authoritative events.
7. Handover changes controller authority atomically.
8. Undo/correction preserves the original event and records who changed what and why.
9. Opponent confirmation is recorded with actor and timestamp.
10. Disputed/unverified matches are excluded from ranking eligibility.
11. Sport-specific scoring rules match approved rule documents.
12. Player/team rankings can be reproduced from eligible source records once a formula is approved.

## 3. Release gates

- Automated tests pass in CI.
- Typecheck/lint/build pass where applicable.
- Migrations tested on a clean DB and staging-like data.
- No unresolved critical/high security findings.
- Offline and duplicate-sync acceptance scenarios pass on representative Android devices.
- Documentation and changelog updated in the same PR/commit.
- Product owner explicitly accepts the milestone.

## 4. Evidence recording template

For each milestone record: date, commit SHA, environment/device, commands, test counts, pass/fail, known limitations, logs/artifacts and acceptance decision. A green build alone is not proof of product acceptance.
