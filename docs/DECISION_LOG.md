# Decision Log

This log distinguishes decisions explicitly stated in the supplied blueprint from decisions still awaiting approval.

## Confirmed by the current master blueprint

| ID | Decision | Rationale / consequence | Status |
|---|---|---|---|
| ADR-001 | Working project/app name is `xplayer`; final public brand name deferred | Avoid blocking engineering on branding | CONFIRMED |
| ADR-002 | Fresh `xplayer` repository; do not import code from old `player` or `playerx` prototypes | Clean project baseline | CONFIRMED |
| ADR-003 | Mobile-only primary product: React Native + Expo, Android validation before iOS | Focus on field usage | CONFIRMED |
| ADR-004 | Web presence is for landing/download/privacy/terms/sharing, not primary app | Mobile-first product | CONFIRMED |
| ADR-005 | Backend is Node.js + Express, API-first under `/api/v1/*` | Stable mobile/backend contract | CONFIRMED |
| ADR-006 | PostgreSQL with DB-agnostic services/repositories | Portability and clean domain boundaries | CONFIRMED |
| ADR-007 | Offline scoring uses local SQLite queue and `clientEventId` idempotency | Field connectivity is unreliable | CONFIRMED |
| ADR-008 | No social posting feed, likes or comments | Keep product focused and storage/moderation lean | CONFIRMED |
| ADR-009 | Unverified matches do not contribute ranking points | Ranking integrity | CONFIRMED |
| ADR-010 | Corrections/undo retain audit history | Accountability | CONFIRMED |
| ADR-011 | Cricket, football, badminton and chess are initial sports in scope | Multi-sport platform | CONFIRMED |
| ADR-012 | Basic messaging may be a future feature; video calling out of scope | Controlled communication scope | CONFIRMED |

## Open decisions — require explicit approval

| ID | Question | Why it matters | Status |
|---|---|---|---|
| OPEN-001 | Which sport/mode is the first MVP vertical slice? | Controls implementation order and test scope | OPEN |
| OPEN-002 | Exact match lifecycle states and transition permissions? | API, audit and concurrency | OPEN |
| OPEN-003 | Ranking formula, weights, seasons, decay and minimum sample? | Ranking fairness and reproducibility | OPEN |
| OPEN-004 | Dispute resolution authority, evidence and deadlines? | Trust and abuse handling | OPEN |
| OPEN-005 | Geofence radius, GPS accuracy, spoof detection and fallback? | Field verification and usability | OPEN |
| OPEN-006 | Location precision, access and retention policy? | Privacy and legal compliance | OPEN |
| OPEN-007 | Controller lease/epoch and handover protocol? | Prevent stale/competing score writers | OPEN |
| OPEN-008 | Event conflict/order semantics for multiple offline devices? | Correct synchronization | OPEN |
| OPEN-009 | Identity verification and duplicate-account controls? | Player record integrity | OPEN |
| OPEN-010 | Tournament/league scope and data model? | Significant product/architecture expansion | OPEN |
| OPEN-011 | Notification channels/providers? | User experience and operating cost | OPEN |
| OPEN-012 | Supabase plan/hosting and backup policy at launch? | Reliability and cost | OPEN |
| OPEN-013 | Minor-user policy and target-market compliance? | Safety and legal readiness | OPEN |

## Change procedure

A new decision should include context, considered options, selected option, consequences, date and approving person. Supersede old decisions rather than silently rewriting history.


## DEC-UI-001 — Facebook-inspired navigation pattern with XPLAYER-specific UX

- **Status:** PROPOSED / accepted as current design direction by product owner on 2026-12-21.
- Use familiar top-level navigation, tabs, card-based sections, and category-based settings. This is an interaction-pattern reference only; do not copy Facebook branding or social features.
- XPLAYER remains a sports utility product with no social posting feed, posts, likes, or comments.
- Dark mode is the default; Light mode is available in Settings → Appearance.
- Proposed five-item navigation: Home, Matches, Ranks, Notifications, Menu.
- Database and API design remain ahead of mobile UI implementation.
- Details: `docs/UI_UX_DESIGN_SPEC.md`.
