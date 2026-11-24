# Routing, Sensitivity & Seasonal Priority — UI Implementation Plan

Sources (the docs win where they differ from earlier verbal notes):
- `OAN_Grievance_Changes_Required.docx` (10 Nov 2026) — "the doc"
- `OAN_Grievance-Routing-Matrix_D2_WIP.xlsx` — "the matrix"

Scope: this repo (`oan_grievance_ui`) only. Routing, timers, escalation and emails run in `oan_grievance_service`; the UI shows, filters and configures them.

## 1. Rules the UI must reflect

| Topic | Rule (from the docs) |
|---|---|
| Levels | L1 Kebele → L2 Woreda → L3 Zone → L4 Regional Bureau (final, terminal). Escalation goes to the **same department** at the next level, office head copied. |
| Sensitive | `is_sensitive` is set per category/sub-type, plus a per-case flag an officer can set (C04 when coercion is alleged). A sensitive case **skips Kebele only**: it starts at the Woreda head / focal person, is hidden from Kebele officers and from the person complained about, and escalates **head to head** (Zone head → Regional bureau head). |
| Sensitive sub-types | C13 (all), C15 (all), C16-01. C16-02 "Wrong personal data" is **not** sensitive. |
| Start level | C13, C15, C16, C17, C18 start at Woreda (L2); all others at Kebele (L1). |
| Seasonal urgency | Per-category window (start/end month, shown in Gregorian and Ethiopian calendars). Inside the window the case priority is Urgent. Woreda override for Belg regions. |
| Windows | C01 15 May–31 Aug (Belg: Feb–Apr); C02 and C07 Oct–Apr; C09 Oct–Dec (Standard, priority High); C17 all year. |
| Referred to Region | Case escalated from Zone to Region. Regional Head receives an escalation report/email; case is tagged. |
| SLA | Working-day timer per level (matrix columns SLA L1 / L2). Reminders at 50% and 80%, auto-escalation at 100%; breach emails to the receiving officer and (N5) the submitter. |
| "Other" | System catch-all (SYS), triage officer; not a normal desk. |
| Anonymous | Allowed; mandatory option for C13 and C15; PIN status check; no third-party messages for sensitive/anonymous cases. |

Open points where the two docs disagree (confirm before building): C01 window start (doc: Jun, matrix: 15 May — plan uses the matrix); Ethics as its own department D13 vs merged into D12; extra category C19 / dept D16 only in the matrix.

## 2. Work packages

### WP1 — Types, levels and labels (foundation)
- Add level enum `kebele | woreda | zone | region` and a `handling_class` / `priority` / `is_sensitive` / `referred_to_region` field set to the grievance types and Zod schemas in `all-grievances/types.ts` and the API schemas; tolerate missing fields (older backend).
- Map backend role levels to labels: Kebele Nodal Officer (L1), Woreda Nodal Officer (L2), Zone Department (L3), Regional Bureau (L4).
- Add copy to every file in `messages/*.json` (`messages.test.ts` enforces all locales).

### WP2 — KPIs (requested)
- **Sensitive** and **Referred to Region** KPI cards on All Grievances (extend `summaryMetrics`) and the Dashboard.
- Dashboard: add chart ids to the `GET /charts` request (e.g. `grvSensitive`, `grvReferredToRegion` — names to be agreed with backend), parsed with their own Zod schemas; `null` renders as "unavailable", never zero.
- Analytics: add Sensitive count and Referred-to-Region rate to the performance KPIs, and an escalations-by-level view if the service provides it.
- Optional later: Urgent (seasonal) KPI.
- Tests: `summaryMetrics.test.ts` cases, mapper tests, locale keys.

### WP3 — Tags and filters in the grievance views
- Badges: Sensitive, Urgent (seasonal), Referred to Region, current level.
- All Grievances: filters for sensitive, referred to region, level, priority; KPI cards act as filters.
- Case sidebar: current level and office, per-level SLA and due date, escalation history (who/when/level), referral banner.
- Visibility: rely on the backend to hide sensitive cases from Kebele officers; the UI must not cache or show them elsewhere (lists, recent grievances, realtime notifications).

### WP4 — Submit Grievance
- Show a notice when a sensitive category/sub-type is chosen; offer anonymous submission (required option for C13/C15) with PIN shown after submit.
- "Person complained about" field (CR-05).
- Pre-filled category list from the new C01–C18 metadata, with sub-types.

### WP5 — Category & SLA configuration (Administration)
- Extend the existing `category-sla-configuration` tab: sensitive flag, handling class, start level, SLA per level, external-referral office.
- Seasonal calendar editor: per category start/end (Gregorian with Ethiopian equivalent), Belg Woreda override, resulting handling class in window.
- Requires backend endpoints; build against the doc's field names (`is_sensitive`, `handling_class`, `start_level`, urgency windows) and confirm.

### WP6 — SLA breach and escalation notifications
- Server sends the emails (reminders, 80% at-risk, 100% breach, Zone→Region referral report, N5 to the submitter).
- UI work: notification-centre entries and realtime `notification` events for these types; in-app copy; an escalation/breach history on the case. No email code in this repo.

### WP7 — Officer scope and oversight
- Woreda head ("Review Officer") Woreda-wide view and copy-on-escalation indicator (CR-21).
- Region Bureau role: landing route and `ROUTE_ROLES` entries in `features/auth/rbac.ts`; `proxy.ts` unaffected (roles only).

## 3. Order of delivery
1. WP1 (types, copy) — unblocks everything.
2. WP2 + WP3 — KPIs, tags, filters, sidebar (smallest, most visible).
3. WP4 — submit flow.
4. WP5 — admin configuration and seasonal calendar.
5. WP6, WP7 — as backend lands.

## 4. Dependencies on `oan_grievance_service`
- Fields: `is_sensitive` (category + case), `handling_class`, `priority`, `start_level`, `referred_to_region`, urgency windows, per-level SLA, current level.
- Chart ids for the new KPIs; filters for sensitive / referred / level on the grievance list.
- Region role and Zone/Region desk structure; email templates and the breach job.
- Until these exist the UI treats missing fields as "unavailable" and hides the new cards rather than showing zeros.

## 5. Definition of done (per AGENTS.md §16)
`pnpm typecheck`, `pnpm lint`, `pnpm test` pass; strings in every `messages/*.json`; Zod parsing at each boundary; a test per changed behaviour; update the CLAUDE.md sections (Dashboard, Analytics) when the new charts land.

## 6. Decisions to confirm
1. Sensitive start level: Woreda (docs) — confirmed as the plan's default.
2. C01 season start: 15 May (matrix) vs Jun (doc).
3. Chart/field names with the backend team.
4. Whether Ethics (D13) stays a department.
5. Whether "Referred to Region" is a status, a tag, or both.
