# Solution Notes

## AI Tool Disclosure

Built with **Claude Code** (claude-sonnet-4-6) as the primary coding assistant — Anthropic's CLI tool running in an interactive session. Claude wrote the initial implementation of all files; I directed the architecture, reviewed output, caught bugs (e.g. MUI v9 and Next.js 16 breaking changes mid-build), and iterated on gaps against the spec. Roughly 85–90% of the code was AI-generated under my direction.

---

## What's Implemented

### Required

| Item | Status |
|---|---|
| Ingest readings, alerts, recoveries from JSON | ✅ |
| Validate + deduplicate + flag threshold breaches | ✅ |
| Graceful malformed message handling | ✅ (4 caught in test data) |
| `GET /alerts` with all filters | ✅ |
| `GET /alerts/:id` | ✅ |
| `GET /devices`, `GET /devices/:id` | ✅ |
| `GET /devices/:id/readings` (timezone-aware) | ✅ |
| `GET /users` | ✅ |
| `POST /alerts/:id/acknowledge` | ✅ |
| `POST /alerts/:id/assign` | ✅ |
| `POST /alerts/:id/resolve` | ✅ |
| `POST /alerts/:id/notes` | ✅ |
| Status transitions enforced server-side (409) | ✅ |
| Multi-tenant company scoping | ✅ |
| Bearer token auth with user timeline logging | ✅ |
| Alert Queue screen | ✅ |
| Alert Detail screen | ✅ |
| Resolve Dialog (Formik + Yup) | ✅ |
| Assign Dialog | ✅ |
| Dark / light theme toggle | ✅ |
| Brand colours | ✅ |
| Strict TypeScript (zero `any`) | ✅ |
| Live API calls — no mock data | ✅ |

### Bonus (also implemented)

| Item | Status |
|---|---|
| `POST /alerts/:id/dismiss` + Dismiss button on detail | ✅ |
| `POST /alerts/:id/reopen` + Reopen button on detail | ✅ |
| `POST /alerts/bulk/acknowledge` + bulk UI bar | ✅ |
| `POST /alerts/bulk/assign` | ✅ |
| Pagination on `GET /alerts` | ✅ |
| `GET /alerts/stats` (MTTR, severity breakdown) | ✅ |
| `GET /devices/:id/stats` (daily avg/min/max per reading type) | ✅ |
| Timeline connecting line | ✅ |
| Sortable table columns (severity, time, status) | ✅ |

### Not implemented (bonus only)

- Docker Compose
- Analytics/charts tab (ECharts)
- Tests
- Optimistic UI updates with rollback
- Keyboard shortcuts
- Accessibility pass

---

## Storage Choice & Schema

**SQLite** with five tables: `devices`, `users`, `readings`, `alerts`, `timeline_entries`.

**Why SQLite:**
- Zero-configuration — no Docker or separate DB process needed for evaluation
- Single file, easy to inspect (`sqlite3 api/knaq.db`) or reset (just delete it)
- Sufficient for ~800 messages and the query patterns here
- WAL mode handles concurrent readers correctly

**Schema decisions:**

`readings` — append-only, indexed on `(device_id, timestamp)`. `UNIQUE(device_id, timestamp, input_name)` deduplicates. Breach flags are stored inline (`is_breach`, `breach_type`) so threshold analysis is O(1) at query time, not re-evaluated per request.

`alerts` — triage state is inline rather than in a separate table. Every alert read needs both the signal data and the triage state, so a join on every list/detail request at this scale would be pure overhead. In a high-volume production system I'd separate them to avoid write contention on the triage columns while time-series data is still arriving.

`timeline_entries` — separate append-only table. Keeps the alerts row narrow and makes the audit trail independently queryable and streamed in order.

---

## Duplicate Handling

**Readings:** `UNIQUE(device_id, timestamp, input_name)` + `INSERT OR IGNORE`. Identical device + timestamp + sensor name = duplicate.

**Alerts:** `UNIQUE(device_id, triggered_at, alert_type)` + `INSERT OR IGNORE`. Same device, same alert type, same millisecond = duplicate.

**Recoveries:** Not deduplicated. Each recovery appends a `recovery_received` timeline entry to the matching open alert. Multiple recoveries are benign (extra audit entries).

**Ingest is idempotent** — running it multiple times on the same data produces the same final DB state.

---

## Malformed Message Handling

`api/ingest.py` wraps every message in try/except. Specific checks at parse time:

| Condition | Action |
|---|---|
| Missing `device_id`, `message_type`, or `timestamp` | Log warning, skip |
| `null` timestamp | Log warning, skip |
| Unknown `device_id` (not in registry) | Log warning, skip |
| Alert missing `severity` | Log warning, skip |
| Reading with `inputs: []` or missing `inputs` | Log warning, skip |
| Reading with unknown `input_name` for device | Log warning, store anyway (device may have been reconfigured) |

The test data contains exactly 4 malformed messages that hit these paths, all logged at WARNING level.

---

## Threshold-Breach Flagging

Each reading input is checked against `device.alert_thresholds` at ingest time:
- If `input_value > {name}_high` → `is_breach=1`, `breach_type="{name}_high"`
- If `input_value < {name}_low` → `is_breach=1`, `breach_type="{name}_low"`

Stored inline on the readings row. The readings endpoint exposes `is_breach` and `breach_type` so clients can highlight out-of-range values without re-evaluating thresholds.

---

## Status Transition Enforcement

Enforced **server-side** in `api/routes/alerts.py`. The frontend never drives state — it re-fetches after every mutation via RTK Query tag invalidation.

| Mutation | Precondition | Error |
|---|---|---|
| `acknowledge` | `status == 'new'` | 409 |
| `resolve` | `status == 'acknowledged'` | 409 |
| `assign` | `status not in {resolved, dismissed}` | 409 |
| `dismiss` | `status not in {resolved, dismissed}` | 409 |
| `reopen` | `status in {resolved, dismissed}` | 409 |

Why server-side only: the frontend shows the right buttons for the current status, which prevents most accidental invalid transitions, but the server is the single source of truth. A stale client, a race condition, or a direct API call must all get the same 409.

---

## Redux / RTK Query Architecture

**RTK Query** (`createApi`) for all server state — three APIs with independent caches:
- `alertsApi` — alert CRUD + all mutations; tag-based invalidation (`Alert`, `AlertList`)
- `devicesApi` — device list/detail; rarely invalidated
- `usersApi` — team member list for assign dialog

**Redux slices** for client-only state:
- `filtersSlice` — severity, status[], device_id, search query, page, sort field + direction
- `selectionSlice` — bulk-selected alert IDs

**Source of truth:** Server. All mutations are **pessimistic** — the UI waits for the confirmed server response before updating. `.unwrap()` surfaces API errors (409, 422, 401) to the component so errors are shown and the displayed state stays consistent with server reality.

---

## Timezone Handling

Readings are stored as UTC epoch milliseconds. `GET /devices/:id/readings`:

1. Accepts `start` + `end` as ISO 8601 strings, interpreted in the **device's local IANA timezone** via `pytz.timezone(device.timezone).localize(...)`
2. Converts to epoch ms for the SQLite range query
3. Converts response timestamps back to device-local ISO strings

Result: callers always work in local time for that building, regardless of where the server runs.

---

## Trade-offs Under Time Cap

- **No Docker Compose** — SQLite eliminates the need for a containerised DB at this scale. Would add with Postgres for production.
- **No tests** — Would add: `pytest` + `httpx` integration tests for all six status transitions, one `pytest` test for duplicate ingest idempotency, one React Testing Library test for the ResolveDialog Yup validation.
- **No analytics tab** — `GET /alerts/stats` (MTTR + severity counts) and `GET /devices/:id/stats` (daily aggregates) exist on the backend. The frontend ECharts tab would consume them.
- **Bulk assign UI is simplified** — clicking "Assign" in the bulk bar opens the assign dialog for the first selected alert and fans out via the `/bulk/assign` endpoint. Would build a dedicated bulk-assign flow with more time.
- **"In Progress" label** — the spec summary bar lists "In Progress" but the data model (per the spec's own note) has no such status; `acknowledged` is the working state. I surface `acknowledged` in the summary bar and note this in the UI.

---

## What I'd Improve With Another Week

1. **Postgres + proper indexing** — partial indexes on `is_breach`, composite indexes on `(company, status, triggered_at)` for the primary list query
2. **Real JWT auth** — short-lived tokens with refresh flow, or an IdP integration; the lookup table is demonstration-grade only
3. **Optimistic updates** — RTK Query supports rollback; I'd add optimistic acknowledge/assign (fast, low-risk) but keep resolve pessimistic (form submission, user expects a round-trip)
4. **Analytics screen** — ECharts with `/alerts/stats` + a new `/alerts/timeseries` endpoint bucketing alert volume by day and severity
5. **Out-of-order message handling** — sort messages by timestamp before processing; handle recovery arriving before its alert by deferring or creating a placeholder
6. **WebSocket / SSE** — push new alerts to the queue in real time instead of requiring a manual refresh

---

## Additional Libraries

| Library | Why |
|---|---|
| `pytz` | Reliable IANA timezone conversion for device-local timestamps — `datetime.timezone` doesn't support IANA names |
| `date-fns` | Lightweight `formatDistanceToNow` for relative timestamps in the UI |
| `formik` + `yup` | Per-field validation with touched-state feedback for the Resolve dialog — avoids hand-rolling validation state |
