# XPLAYER UI/UX Design Specification

**Status:** PROPOSED — visual direction only; not an implementation specification  
**Date:** 2026-12-21  
**Product working name:** XPLAYER

## 1. Design direction

Use a familiar, Facebook-inspired information architecture and navigation pattern, adapted for a sports utility platform. This means recognizable top-level navigation, clear tabs, compact headers, card-based content groups, familiar icons, and predictable settings categories.

This is a pattern reference only. Do not copy Facebook branding, assets, proprietary visual details, or social-network features. XPLAYER remains a sports performance, match verification, talent discovery, and ranking product.

## 2. Non-negotiable product boundary

XPLAYER has **no social posting feed**. Do not add user posts, photo/video posting feed, likes, comments, reactions, or social engagement mechanics. Content on Home must be useful sports information: the user's sports, quick match actions, recent matches, invitations, verified performance, nearby fields (with permission), and ranking highlights.

## 3. Theme behavior

- Dark mode is the default for a new installation.
- Light mode is available as a user-selectable option in Settings → Appearance.
- A future System Default option may follow the device preference; it is not required for the first implementation unless implementation planning approves it.
- The selected theme preference must persist across app restarts and devices only if account-level preference sync is later approved. Initial storage scope remains an open implementation decision.
- Build semantic design tokens so components support both themes without duplicating screen implementations.

### Proposed dark palette

| Token | Proposed value | Usage |
|---|---|---|
| `background` | `#18191A` | Main screen background |
| `surface` | `#242526` | Cards and grouped sections |
| `surface-elevated` | `#303133` | Nested cards / controls |
| `text-primary` | `#FFFFFF` | Main text |
| `text-secondary` | `#B0B3B8` | Supporting text |
| `border` | `#3A3B3C` | Dividers and outlines |
| `accent` | `#4599FF` | Primary actions and selected navigation |
| `danger` | `#F02849` | Destructive / error states |
| `success` | `#31A24C` | Verified / success states |

### Proposed light palette

| Token | Proposed value | Usage |
|---|---|---|
| `background` | `#F0F2F5` | Main screen background |
| `surface` | `#FFFFFF` | Cards and grouped sections |
| `surface-elevated` | `#FFFFFF` | Nested cards / controls |
| `text-primary` | `#1C1E21` | Main text |
| `text-secondary` | `#65676B` | Supporting text |
| `border` | `#CED0D4` | Dividers and outlines |
| `accent` | `#1877F2` | Primary actions and selected navigation |
| `danger` | `#D93025` | Destructive / error states |
| `success` | `#248A3D` | Verified / success states |

Palette values are proposals and require accessibility contrast review before implementation.

## 4. Primary navigation

Proposed five-item bottom navigation:

1. **Home** — personal sports dashboard and relevant sports activity.
2. **Matches** — create, join, live matches, and match history.
3. **Ranks** — player/team rankings, sport filter, Country/Worldwide scope.
4. **Notifications** — invitations, confirmations, disputes, team requests, and system alerts.
5. **Menu** — profile, teams, fields/venues, search, settings, help, and account actions.

Keep navigation labels visible. The active item must have a clear selected state in both themes. Do not overload the bottom bar with every destination; secondary destinations belong under Menu or contextual page tabs.

## 5. Home page content

Home is a dashboard, not a social feed. Proposed sections:

- Header: app identity, search, messages/contact entry (if messaging is enabled), notifications, profile shortcut.
- Welcome / player identity summary.
- Quick actions: Create Match, Join Match, Find Field.
- My Sports: sports the player follows or participates in; prioritize the most-played sport only after the product rule is finalized.
- Active match card: current match state, score/status, and resume action where applicable.
- Match invitations and pending confirmations/disputes.
- Recent match history with verification state.
- Personal performance summary: matches, wins/losses/draws, sport-specific statistics.
- Ranking preview: player/team and Country/Worldwide context.
- Nearby fields or local activity only when location permission and relevance are established.

Do not invent rankings, scores, nearby locations, or performance data. Empty states should explain how to create/join a first match.

## 6. Matches area

Tabs or grouped destinations:

- Discover / Join
- Create Match
- Live / Active
- History
- Pending Confirmation / Disputes

Match creation must support the approved sport-specific modes and player limits in `PROJECT_HANDOFF.md`. The UI must not replace backend validation.

## 7. Ranks area

Provide:

- Player / Team switch
- Sport filter
- Country / Worldwide scope
- Geographic hierarchy: Village → Union → Upazila → District → Country → Global, subject to verified location and ranking rules
- Rank detail with verified-match basis and sport-specific statistics

Unverified matches must not contribute to ranking points.

## 8. Notifications area

Group actionable items by type: match invitation, match confirmation, dispute, team join request, controller handover, and system/security notices. Each notification should deep-link to the relevant match, team, or settings page. Provide read/unread state and clear action outcomes.

## 9. Menu and Settings

Menu destinations may include Profile, Teams, Venues/Fields, Player Search, Settings, Help, and About.

Settings categories:

- Account & Personal Information
- Password & Security / verification / active sessions
- Privacy & Contact Preferences
- Notifications
- Appearance (Dark / Light; Dark default)
- Language & Region
- Location & GPS Permissions
- Sports Preferences
- Offline Data & Sync (pending events, last sync, failures, retry status)
- Help & Support
- Terms, Privacy Policy, About, Log Out

Do not expose controls that have no implemented backend behavior. Mark planned settings as future scope until their APIs and permission rules exist.

## 10. Reusable UI components

Plan reusable components for app header, bottom navigation, tabs, cards, list rows, status chips, empty states, loading states, error/retry states, confirmation dialogs, match score panels, player/team rows, and theme-aware form controls.

## 11. Accessibility and responsive behavior

- Maintain readable contrast in both themes.
- Do not use color alone to communicate verified, pending, disputed, success, or error states; pair color with text/icon.
- Support text scaling, screen readers, touch target sizing, and Android/iOS safe areas.
- Use the same information architecture on Android and iOS, adapting platform conventions where necessary.

## 12. Implementation gate

This document records a proposed design direction only. **Database architecture and API contracts remain the first implementation priority.** Do not begin mobile UI implementation until the core data model, API contracts, match lifecycle, offline sync semantics, and verification rules are reviewed and accepted. After that gate, implement the design system and screens against real API contracts.

## 13. Open decisions

- Whether messages are in the first release or later phase.
- Whether bottom navigation remains five items after usability testing.
- Whether Home includes nearby activity by default or only after explicit opt-in.
- Whether theme preference is device-local or synced to the user account.
- Final typography, spacing, icon set, and contrast-validated color values.
- Exact ranking preview and personal statistics shown on Home.
