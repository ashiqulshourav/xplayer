# Security, Privacy and Anti-Cheat Plan

**Status:** Threat areas and intended controls; detailed threat model and policies remain OPEN.

## 1. Threats to consider

- Remote/fake match creation and GPS spoofing.
- Fake or duplicate player accounts.
- Unauthorized score entry or controller impersonation.
- Controller handover races or stale controller submissions.
- Score manipulation, event deletion or forged timestamps.
- Replayed sync requests and duplicate financial/data effects (here, duplicate match scoring effects).
- Collusion between participants to inflate rankings.
- Disputed match abuse, harassment or retaliation.
- API abuse, credential theft, brute force and automated account creation.
- Exposure or misuse of precise location and personal contact information.

## 2. Controls stated in the blueprint

- GPS/geofence check-in associated with match/venue.
- Append-only match event/audit history for score edits and undo.
- Opponent Confirm/Dispute flow.
- Unverified matches excluded from ranking points.
- Authorized controller rules by sport/context.

## 3. Additional controls to design and validate

- Server-side authorization for every event and state transition.
- Short-lived controller lease with monotonically increasing epoch/version.
- Idempotency keys and replay-safe sync.
- Server-assigned event sequence; do not rely on client clock for ordering.
- Rate limits and abuse detection for auth, match creation, venue creation and disputes.
- Device/session security and refresh-token rotation.
- Audit actor, timestamp, reason and before/after references for corrections.
- Risk signals for impossible travel, repeated venue anomalies and suspicious match patterns; avoid automatic punitive action without review/appeal.
- Minimize precise location collection; separate verification from public profile location; restrict access and define retention/deletion.
- Secure secrets, TLS, database least privilege, backups and restore testing.

## 4. GPS limitations

GPS/geofencing is a signal, not proof of physical presence. Accuracy varies indoors and by device/network; mock-location and rooted/jailbroken-device bypasses exist. Design fallback and review paths. Do not claim that GPS alone prevents cheating.

## 5. Privacy decisions required before launch

- Exact location collected, precision, purpose and retention duration.
- Whether venue coordinates are public and how private grounds are handled.
- Who can see a player's location and contact details.
- Consent and parental/minor-user requirements for target markets.
- Data export, account deletion and dispute/audit retention rules.
- Cross-border processing and applicable legal requirements.

## 6. Security acceptance expectations

- Unauthorized users/controllers cannot write match events.
- Old controller cannot write after committed handover.
- Duplicate sync requests do not duplicate effects.
- Event corrections preserve history.
- Unverified/disputed results cannot enter ranking calculations.
- Location and personal data access is tested against role/consent policy.
- Auth and sensitive endpoints have rate limits and abuse monitoring.
