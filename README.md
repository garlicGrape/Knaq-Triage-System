# Knaq IoT Alert Triage System

Full-stack alert triage system: FastAPI + SQLite backend, Next.js 16 frontend.

---

## Requirements

- **Python 3.10+** (tested on 3.14)
- **Node.js 18+** (tested on 24)

---

## Setup & Run

### 1 — Backend

From the **project root** (the folder containing `api/` and `data/`):

```bash
pip install -r api/requirements.txt
python -m uvicorn api.main:app --host 0.0.0.0 --port 8000 --reload
```

On first startup the server will:
1. Create `api/knaq.db` (SQLite — auto-created, no setup needed)
2. Seed 6 users across 3 companies
3. Ingest all 10 devices and ~800 sensor messages from `data/`

You will see log output like:
```
INFO:api.ingest:Ingested 10 devices
WARNING:api.ingest:Malformed message ...   ← expected, test data has 4 bad records
INFO:api.ingest:Ingest complete: 1725 readings, 25 alerts, 4 skipped/malformed
```

Verify: `curl http://localhost:8000/health` → `{"status":"ok"}`

> **Windows note:** use `python` or `python3` depending on your PATH. If `python` is not found, try `py -m uvicorn api.main:app ...`

### 2 — Frontend

```bash
cd web
npm install
npm run dev
```

Visit **http://localhost:3000** — it redirects to the alert queue automatically.

The frontend is pre-configured for `token-alice` (Brookfield Properties) via `web/.env.local`. No changes needed.

---

## Environment Variables

`web/.env.local` is included in the zip and pre-filled:

```
NEXT_PUBLIC_API_URL=http://localhost:8000
NEXT_PUBLIC_API_TOKEN=token-alice
```

To switch users, change `NEXT_PUBLIC_API_TOKEN` to any token from the table below and restart the dev server.

---

## Seeded Users & Bearer Tokens

| Token | Name | Role | Company |
|---|---|---|---|
| `token-alice` | Alice Johnson | building_manager | Brookfield Properties |
| `token-bob` | Bob Smith | technician | Brookfield Properties |
| `token-carol` | Carol Davis | building_manager | Hines |
| `token-david` | David Lee | technician | Hines |
| `token-emma` | Emma Wilson | building_manager | Mitsui Fudosan |
| `token-frank` | Frank Chen | technician | Mitsui Fudosan |

Company scoping is enforced server-side — `token-carol` sees only Hines devices and alerts.

---

## API Quick Reference

```bash
# Health check
curl http://localhost:8000/health

# List alerts (Brookfield Properties scope)
curl -H "Authorization: Bearer token-alice" http://localhost:8000/alerts

# Filter: critical alerts only
curl -H "Authorization: Bearer token-alice" "http://localhost:8000/alerts?severity=critical"

# Get alert detail + timeline
curl -H "Authorization: Bearer token-alice" http://localhost:8000/alerts/1

# Acknowledge
curl -X POST -H "Authorization: Bearer token-alice" http://localhost:8000/alerts/3/acknowledge

# Assign
curl -X POST -H "Authorization: Bearer token-alice" \
  -H "Content-Type: application/json" \
  -d '{"assignee_id":"usr-002","note":"You handle compressors"}' \
  http://localhost:8000/alerts/3/assign

# Resolve
curl -X POST -H "Authorization: Bearer token-alice" \
  -H "Content-Type: application/json" \
  -d '{"resolution_type":"fixed","root_cause":"Worn capacitors","action_taken":"Replaced unit"}' \
  http://localhost:8000/alerts/3/resolve

# Cross-company access (expect 404)
curl -H "Authorization: Bearer token-carol" http://localhost:8000/alerts/3

# Invalid token (expect 401)
curl -H "Authorization: Bearer bad-token" http://localhost:8000/alerts
```

---

## Project Structure

```
full-stack-take-home-assignment/
  api/
    main.py           # FastAPI app + startup lifecycle
    database.py       # SQLite schema (auto-created)
    auth.py           # Bearer token auth + user seeding
    ingest.py         # Reads data/ → validates → persists
    routes/
      alerts.py       # All alert endpoints + mutations
      devices.py      # Device list, detail, readings, stats
      users.py        # User list
    requirements.txt
  web/
    src/
      app/
        alerts/       # Alert queue page (Screen 1)
        alerts/[id]/  # Alert detail page (Screen 2)
        layout.tsx
        page.tsx      # Redirects / → /alerts
      features/alerts/
        api/          # RTK Query: alertsApi, devicesApi, usersApi
        components/   # AlertRow, ResolveDialog, AssignDialog, TimelinePanel
        slices/       # filtersSlice (filters + sort), selectionSlice (bulk)
        types/        # Shared TypeScript interfaces
      components/     # SeverityChip, StatusChip, RelativeTime, UserAvatar, AppShell
      lib/
        store/        # Redux store
        theme/        # MUI theme with brand colours
        auth/         # API URL + token config
    .env.local        # Pre-filled for local use
  data/
    devices.json
    sensor_messages.json
  .gitignore
  README.md
  SOLUTION.md
  ASSIGNMENT.md
```

---

## What to Exclude When Zipping

The `.gitignore` lists these — exclude them manually if your zip tool doesn't honour it:

| Path | Why |
|---|---|
| `api/knaq.db` | Runtime DB — auto-created on first start |
| `api/__pycache__/` | Python bytecode cache |
| `web/node_modules/` | Installed by `npm install` |
| `web/.next/` | Build cache — recreated by `npm run dev` |
