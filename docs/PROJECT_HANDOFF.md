# xplayer — মাস্টার প্রজেক্ট হ্যান্ডঅফ ও ব্লুপ্রিন্ট (Master Handoff)

> **Purpose:** Single-source-of-truth handoff document for any developer or AI coding agent working on the fresh **`xplayer`** repository.

**স্ট্যাটাস:** ফ্রেশ নতুন রিপোজিটরি (`xplayer`) — পুরোনো `player` বা `playerx` প্রোটোটাইপ/রেপো থেকে কোনো কোড টেনে আনা হবে না  
**অ্যাপের নাম:** আপাতত `xplayer` (ফাইনাল নাম পরে ঠিক হবে)  
**প্ল্যাটফর্ম নীতি:** **Totally Apps** (Android ও iOS via React Native / Expo); ওয়েব/ডোমেইন (`devnotation.com`) শুধু ল্যান্ডিং, ডাউনলোড, প্রাইভেসি/টার্মস ও শেয়ারিংয়ের জন্য।  
**Last Updated:** 2026-12-24 | **Repo:** `xplayer`

---

## ১. প্রজেক্টের মূল লক্ষ্য (Executive Summary & Goal)

মাঠে উপস্থিত খেলোয়াড়দের মাধ্যমে রিয়েল-টাইম ম্যাচ ও পারফরম্যান্স ডেটা সংগ্রহ করা—যাতে এটি একটি গ্লোবাল **অন-ফিল্ড ট্যালেন্ট স্কাউট ও র‍্যাংকিং লেজার** হিসেবে কাজ করে (রাতের বা লোকাল ম্যাচসহ যেগুলো কোথাও রেকর্ড হয় না)।

* **On-Field Verification:** রিমোট ফেক এন্ট্রি বন্ধ করতে ম্যাচ ও মাঠের কাজ GPS/Geo-fence দিয়ে যাচাই করা হবে।
* **Ranking Hierarchy:** `Village → Union → Upazila → District → Country → Global` (Country/Worldwide টগল ও প্লেয়ারের সবচেয়ে বেশি খেলা স্পোর্টসের প্রায়োরিটি)।
* **Zero-Capital Scaling:** শুরুতে ফ্রি টায়ারে (Supabase Free) রিয়েল-টাইম ডেটা দিয়ে চালু করে ইউজার/ম্যাচ বাড়লে Pro/Paid-এ যাওয়া হবে।

---

## ২. চূড়ান্ত টেক স্ট্যাক ও এনভায়রনমেন্ট (Tech Stack & Pipeline)

* **Backend:** Node.js + Express (**API-first**, `/api/v1/*`)
* **Mobile App:** React Native (**Expo**) — Android আগে ভ্যালিডেট করে তারপর iOS
* **Database:** **PostgreSQL** (শুরুতে Supabase Free দিয়ে টেস্ট/স্টেজিং → গ্রোথ এলে Pro/Paid)। কোডে DB-agnostic `services/` ও `repositories/` লেয়ার রাখা বাধ্যতামূলক।
* **Local / Dev / Staging / Prod Pipeline:**
  * `dev` ব্রাঞ্চ → লোকাল Node.js/Express (`npm run dev`, Docker বাধ্যতামূলক নয়)
  * `staging` ব্রাঞ্চ → কোড রিভিউয়ের পর merge; আলাদা Cloud Staging DB (টেস্ট ডেটা, `.env.staging`)
  * `main` ব্রাঞ্চ → সব টেস্ট পাস করলে Production release (আলাদা Production DB, `.env.production`)
* **Free-Tier Guardrails:** ৭ দিনের inactivity auto-pause মাথায় রাখা, নিয়মিত `pg_dump`/JSON ব্যাকআপ, আর DB ৩৫০–৪০০ MB হলে বা পাবলিক টুর্নামেন্ট শুরু হলে Paid-এ যাওয়া।

---

## ৩. নতুন `xplayer` রিপোজিটরি কাঠামো (Fresh Folder Structure)

```text
xplayer/
├── backend/                # Node.js + Express (API-first)
│   ├── src/
│   │   ├── config/         # env, postgres/supabase connection
│   │   ├── middleware/     # auth (JWT), rate-limit, geo-check
│   │   ├── routes/         # /api/v1/auth, venues, teams, matches, sync, ranks
│   │   ├── controllers/    # request/response handlers
│   │   ├── services/       # business logic & controller handover rules
│   │   └── repositories/   # DB-agnostic layer (PostgreSQL/Supabase)
│   ├── migrations/         # SQL schema migrations (dev → staging → prod)
│   └── .env.example        # DATABASE_URL, JWT_SECRET, PORT, NODE_ENV
│
├── mobile/                 # React Native (Expo) — "Totally Apps"
│   ├── src/
│   │   ├── api/            # axios/fetch client + token refresh
│   │   ├── offline/        # local queue (SQLite) + clientEventId sync worker
│   │   ├── screens/        # Home, MatchMaking, LiveMatch, Team, Profile, Ranks
│   │   ├── components/     # reusable UI, handover modal, geo-badge
│   │   └── state/          # auth & active controller state
│   └── app.json
│
└── docs/
    ├── PROJECT_HANDOFF.md  # এই ফাইল (Single Source of Truth)
    ├── CHANGELOG_BN.md     # কাজের ও সিদ্ধান্তের আপডেট লগ
    └── API_CONTRACT.md     # matches, match_events (sync), handover payloads
```

---

## ৪. লক করা ম্যাচ সাইজ ও খেলার মোড (Match Sizing & Modes)

* **Cricket (Team Mode):** প্রতি টিমে ৩/৪/৫ থেকে সর্বোচ্চ ১১ জন খেলতে পারবে (`11 + 11 = 22` জন)। টিম রোস্টার/টুর্নামেন্ট স্কোয়াড ক্যাপ **১৫ জন** (ফ্রেন্ডলি ম্যাচে কম প্লেয়ার নিয়েই খেলা যাবে)।
* **Cricket (Numbering Mode):** মাঠে ধরো ৫ জন আছে, সবাই `1, 2, 3, 4, 5` নাম্বারিং করে খেলবে। যে `1` সে আগে ব্যাটিং করবে, আউট হলে `2`, `3`... এভাবে শেষ জন পর্যন্ত। (`match_mode: 'numbering'`, `player_order: [...]`)।
* **Football:** প্রতি টিমে সর্বোচ্চ ১১ জন খেলবে (`11 + 11 = 22` জন), টুর্নামেন্ট স্কোয়াড ক্যাপ **১৫ জন**।
* **Badminton:** Singles (`1 vs 1 = 2` জন) অথবা Doubles/Team (`2 vs 2 = 4` জন)।
* **Chess:** সবসময় `1 vs 1 = 2` জন।

---

## ৫. রিমোট কন্ট্রোল ও চিটিং/ভুল প্রতিরোধ (Controller & Anti-Cheat)

যেকোনো প্লেয়ার/অফিসিয়াল রিমোট কন্ট্রোল নিতে পারবে (ম্যাচ ক্রিয়েটরকেই স্কোর করতে হবে এমন নয়):
* **Cricket:** ব্যাটিং সাইডের যেকোনো প্লেয়ারের ফোন; বড় ম্যাচে আলাদা আম্পায়ার/অফিসিয়াল।
* **Football:** বাইরের কেউ বা রেফারি (ফ্রেন্ডলিতে অনুমোদিত কন্ট্রোলার/ক্যাপ্টেন)।
* **Badminton:** বাইরের কন্ট্রোলার অগ্রাধিকার; কেউ না থাকলে প্লেয়ারের ফোন।
* **Chess:** প্লেয়ারের ফোন (টুর্নামেন্টে রেফারি)।

**ভুল বা ইচ্ছাকৃত চিটিং (Bias) ঠেকানোর ৩ স্তরের নিরাপত্তা:**
1. **Undo + Audit Log:** কন্ট্রোলার কোনো বল/গোল এডিট বা Undo করলে পুরোনো ডেটা মুছবে না—`match_events`-এ কে, কখন, কী বদলালো তার লগ থাকবে।
2. **Opposition Confirmation:** ওভার/হাফ-টাইম/ম্যাচ শেষে প্রতিপক্ষের ক্যাপ্টেন/প্লেয়ারের ফোনে **"Confirm / Dispute"** যাবে। দুপক্ষ Confirm না করলে ম্যাচ **"Unverified"** থাকবে এবং র‍্যাংকিং পয়েন্টে যোগ হবে না।
3. **Dispute Flag:** কোনো স্কোর নিয়ে সন্দেহ হলে প্রতিপক্ষ সাথে সাথে `Dispute` (আপত্তি) দিতে পারবে।

---

## ৬. নো-পোস্টিং নীতি ও যোগাযোগ (No Social Feed)

* **কোনো পোস্ট ফিড নেই:** কোনো সোশ্যাল পোস্ট, ছবি/ভিডিও আপলোড ফিড বা লাইক-কমেন্ট সিস্টেম থাকবে না। এতে অ্যাপ হালকা থাকবে ও স্টোরেজ খরচ প্রায় শূন্য থাকবে।
* **Direct Contact:** প্রোফাইল ও টিম পেজে শুধু ম্যাচ/যোগাযোগের জন্য কন্টাক্ট বাটন থাকবে।
* **Messaging:** ভবিষ্যতের ধাপে শুধু সাধারণ মেসেজিং যোগ হবে (**ভিডিও কল নয়**)।

---

## ৭. খাতার নোট অনুযায়ী মূল স্ক্রিন ফ্লো (UI/UX Blueprint)

1. **Profile & About:** নাম, লোকেশন, খেলা, Rank badge (Country/Worldwide), টিমের নাম, স্ট্যাটস ও কন্টাক্ট বাটন।
2. **Rank Page:** Country/Worldwide টগল, Profile/Team ট্যাব, যে খেলা বেশি খেলা হবে তার র‍্যাংক আগে।
3. **Navigation / Menubar:** Home, Match Making + Field, Profile, Rank, Settings, Notifications।
4. **Match Making & Field:** Team বনাম Self/Numbering, খেলা, মাঠ সার্চ (GPS/Geo-fence সহ), প্লেয়ার/টিম সিলেকশন।
5. **Team Page & Roles:** Admin / Captain / Assistant রোল, ১৫ জনের স্কোয়াড ক্যাপ, ভোটিং লিস্ট, Win/Loss/Draw হিস্ট্রি, জয়েন রিকোয়েস্ট।

---

## ৮. অফলাইন-ফার্স্ট সিঙ্ক ও কোর API (`/api/v1`)

**Offline Flow:**
1. মাঠে GPS চেক-ইন করে ম্যাচ শুরু।
2. নেট না থাকলেও প্রতিটা ইভেন্ট ফোনের লোকাল SQLite কিউ-তে সেভ হবে (`clientEventId` সহ)।
3. নেট ফিরলে `/api/v1/sync/events`-এ ব্যাচ আপলোড হবে (সার্ভার `clientEventId` দিয়ে ডুপ্লিকেট বাদ দেবে)।

**Core API Groups:**
* `/api/v1/auth/*` — রেজিস্ট্রেশন, OTP/ইমেইল ভেরিফিকেশন, লগইন, রিফ্রেশ, অ্যান্টি-বট গেট
* `/api/v1/users/*`, `/api/v1/ranks/*` — প্রোফাইল, রোল স্ট্যাটস, র‍্যাংকিং
* `/api/v1/venues/*` — Geo-fence মাঠ তৈরি, ডুপ্লিকেট চেক
* `/api/v1/teams/*` — টিম, রোল, ১৫ জনের রোস্টার, হিস্ট্রি
* `/api/v1/matches/*` — ম্যাচ সেটআপ, নাম্বারিং/টিম মোড, কন্ট্রোলার হ্যান্ডওভার, Confirm/Dispute
* `/api/v1/sync/events` — Idempotent অফলাইন ব্যাচ সিঙ্ক

---

## ৯. Living Docs নিয়ম (বাধ্যতামূলক)

* নতুন কোনো API, ডেটাবেজ স্কিমা বা রুল বদলালে **একই PR/কমিটে** `docs/` আপডেট করতে হবে।
* যেকোনো নতুন ডেভেলপার বা AI এজেন্ট কাজ শুরু করার আগে এই `PROJECT_HANDOFF.md` ফাইলটি পড়ে নেবে।

---

## ১০. পরবর্তী ধাপ (Immediate Next Steps)

1. **`xplayer` রিপো তৈরি:** ওপরের ক্লিন ফোল্ডার কাঠামো (`backend/`, `mobile/`, `docs/`) সেটআপ করা।
2. **PostgreSQL কোর স্কিমা:** `users`, `venues`, `teams`, `team_members`, `matches`, `match_events` টেবিলের SQL তৈরি করে Staging DB-তে বসানো।
3. **API Contract:** `matches`, `handover`, `confirm/dispute`, এবং `sync/events`-এর JSON payload চূড়ান্ত করা।
4. **Expo Prototype:** React Native (Expo)-তে Quick Match Check-in → Local Queue → Sync ফ্লো টেস্ট করা।

## ১১. বর্তমান ইমপ্লিমেন্টেশন ও হ্যান্ডঅফ (2026-12-24 — DB-01 locally accepted, staging pending)

- `backend/` foundation যোগ করা হয়েছে: strict TypeScript, Zod environment validation, `pg` runtime/migration pools, transaction helper, graceful shutdown, health checks (`/health`, `/health/ready`) এবং minimal Express app.
- PostgreSQL-native migration runner যোগ করা হয়েছে: versioned `.sql` + optional `.down.sql`, SHA-256 checksums, advisory-lock concurrency protection, per-migration transactions, history in `infra.schema_migrations`, runtime role থেকে history access revoke করা হয়েছে।
- Runtime credential (`DATABASE_URL`, role `xplayer_app`) এবং migration credential (`MIGRATION_DATABASE_URL`, role `xplayer_migrator`) আলাদা; `postgres` superuser runtime-এ নিষিদ্ধ এবং startup role guard আছে।
- Root `.env.example`-এ placeholders only রাখা হয়েছে; `backend/README.md`, `backend/migrations/README.md`, `backend/sql/inspect_privileges.sql` এবং `docs/DATABASE_DESIGN.md`-এ setup, migration conventions এবং future audit/match-event append-only permission pattern documented।
- Automated unit tests (env, discovery, transactions, health, shutdown, health endpoints) pass; typecheck/build pass. Local PostgreSQL integration tests (migrations, idempotency, concurrency, checksum drift, rollback, transaction failure, restricted runtime permissions) লেখা হয়েছে কিন্তু local credentials configure না থাকায় skip হয়েছে।
- **Local acceptance (2026-12-24):** operator-configured local `.env` verified without printing secrets. Runtime connection uses `xplayer_app` on `xplayer_dev`; migrations use `xplayer_migrator` on `xplayer_dev`; integration tests use the same two roles on local `xplayer_test` only and abort before connecting for any other database/role. Read-only privilege inspection passed on `xplayer_dev`; `npm run db:status` worked from `backend/`.
- **Privilege review:** roles are non-superuser with no memberships; runtime has `USAGE` (no `CREATE`) on `app` and no access to `infra`. Default privileges for `xplayer_migrator` in `app` grant `xplayer_app` table `arwd` (`INSERT, SELECT, UPDATE, DELETE`) and sequence `rU` (`SELECT, USAGE`). Future `match_events` and `match_event_audit` migrations must explicitly `REVOKE ALL ... FROM PUBLIC, xplayer_app` and grant only `SELECT, INSERT`; documented in `backend/migrations/README.md` and `docs/DATABASE_DESIGN.md`.
- **Verification evidence:** `npm run typecheck` pass; `npm run build` pass; `npm test` 37 passed / 0 failed / 0 skipped; `npm run test:integration` 12 passed; `git diff --check` clean. Actual runtime health check returned `/health` 200, `/health/ready` 200 with database `ok`, and graceful shutdown succeeded without timeout against `xplayer_dev` (read-only `SELECT 1` only; no destructive operations; no business tables created).
- **Status:** `XPL-DB-01` locally `ACCEPTED` (2026-12-24). `XPL-DB-01-STAGING` remains `PLANNED` / pending separate staging verification; local acceptance does not claim staging, production or Supabase.
- **Next recommended task:** detailed database requirements and ERD design (entity relationships, constraints, append-only event/audit model, verification/dispute/controller epochs, ranking storage and identity model), not premature API or mobile UI implementation. Resolve relevant `DECISION_LOG.md` open decisions before adding business-domain migrations.