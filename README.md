# ClassRescue — AI-Powered Smart College Timetable Management System
**AIgnite 2026 | JSPM's Rajarshi Shahu College of Engineering, Tathawade, Pune**
*Department of Computer Engineering*

ClassRescue is a full-stack, conflict-verified timetable management and disruption rescheduling system designed as an official extension of JSPM's RSCOE web portals (`#8a3a3a` maroon, `#eac262` mustard gold, `Inter` typography, white institutional masthead, flat bordered layout).

## Key Capabilities
- **Institutional Dashboard**: Live KPIs (classes today, faculty availability, classrooms & labs, affected classes, resolved disruptions), hourly stacked chart (Recharts), quick disruption reporting, and recent change log.
- **Interactive Daily Timetable**: Searchable & filterable schedule (by class, faculty, room, status) with color-coded badges (Scheduled / Modified / Conflict / Available) and original-vs-updated diff inspection.
- **AI Natural-Language Disruption Parser**: Uses **Google Gemini API** (`GEMINI_API_KEY`) to extract structured JSON disruptions from everyday language. When no API key is configured or the API fails, transparently falls back to a clearly labeled **Deterministic Fallback Parser** (never pretends an API call succeeded). Handles ambiguous inputs by asking targeted clarification questions instead of guessing.
- **Deterministic Conflict Detection & Scheduling Engine**: Independently validates every proposed change against:
  1. **Faculty Conflict** (no teacher in two classes simultaneously)
  2. **Class Conflict** (no student batch in two lectures simultaneously)
  3. **Room Conflict** (no room/lab double-booked)
  4. **Laboratory Constraint** (lab sessions must be assigned to laboratories)
  5. **Strict Declared Free Periods** (never invents availability outside declared free windows)
- **Second Disruption Handling**: Subsequent disruptions always evaluate against the latest persisted SQLite timetable, preserving earlier modifications and unavailability blocks inside atomic transactions.
- **Student Notification Generator**: Automatically produces concise, official notices after every update with one-click Copy Notification support.
- **Persistent SQLite Database**: Survives page refreshes and server restarts; includes a confirmed **Reset Sample Timetable** action for repeatable hackathon demos.

## Project Structure
```
clg-pro/
├── package.json              # Root scripts (dev, build, start, test)
├── .env.example              # Environment template
├── server/                   # Node.js + Express + TypeScript + SQLite (better-sqlite3)
│   └── src/
│       ├── config.ts
│       ├── index.ts
│       ├── db/               # database.ts (9-table schema), seed.ts (AIgnite 2026 data)
│       ├── services/         # schedulingEngine.ts, aiService.ts, notificationService.ts
│       ├── controllers/      # dashboard, timetable, disruption, resource, notification
│       ├── routes/api.ts
│       └── tests/engine.test.ts
└── client/                   # React 18 + Vite + TypeScript + Tailwind CSS v3 + Recharts
    └── src/
        ├── components/       # Header, Sidebar, Footer, StatusBadge, SectionCard, Tables, AI views
        ├── pages/            # Dashboard, Timetable, Disruption, History, Notifications, Resources
        └── services/api.ts
```

## Exact AIgnite 2026 Sample Dataset
| Time | Class | Subject | Faculty | Room |
|---|---|---|---|---|
| 10:00–11:00 | SY-A | DSA | Prof. Patil | Room 301 |
| 11:00–12:00 | SY-A | DBMS Lab | Prof. Kulkarni | Lab 2 |
| 11:00–12:00 | SY-B | DSA | Prof. Patil | Room 302 |
| 12:00–13:00 | SY-B | Maths | Prof. Joshi | Room 302 |

**Declared Free Periods (strictly enforced):**
- Prof. Joshi: `10:00–12:00`
- Prof. Deshmukh: `11:00–13:00`
- Prof. Kulkarni: `12:00–13:00`
- Room 303 (Classroom): `10:00–13:00`
- Lab 1 (Laboratory): `12:00–13:00`

### Built-in Demo Scenarios
1. **Scenario 1**: `"Patil sir is on leave after 11."` → Identifies `SY-B DSA (11–12)`, leaves `SY-A DSA (10–11)` untouched, validates both `Deshmukh` and `Joshi`, recommends **Prof. Deshmukh** (lowest load / no back-to-back fatigue), updates DB, and generates student notice.
2. **Scenario 2 (Second Disruption)**: `"Lab 2 computers are down today."` → Runs on top of the already-updated timetable (preserving `SY-B DSA -> Deshmukh`), identifies `SY-A DBMS Lab (11–12)`, **refuses** to assign `Lab 1` at `11–12` (only free `12–1`) and **refuses** `Room 303` (classroom, not a lab), clearly reports no same-slot replacement, and offers a separate validated **optional time-slot shift** (`12:00–13:00` in `Lab 1` with `Kulkarni`) or **Flag Unresolved Conflict**.

## Local Setup & Commands
```bash
# 1. Install all dependencies
npm run install:all

# 2. (Optional) Configure Gemini AI API key
cp .env.example .env
# Edit .env and set GEMINI_API_KEY=<your-key>

# 3. Run automated scheduling & conflict engine tests
npm test

# 4. Run development servers (API on :3001, Vite UI on :5173)
npm run dev

# 5. Production build & run (single-server mode)
npm run build
npm start
```

> **Note on Official Logos**: ClassRescue ships with crisp maroon/mustard SVG academic crests matching JSPM's RSCOE visual palette. To display official raster emblems instead, place `jspm_logo.png` and `rscoe_logo.png` into `client/public/assets/` and swap the `<CollegeEmblem />` elements in `client/src/components/layout/InstitutionalHeader.tsx`.

## Deployment Guide
- **Render / Railway / Cloud VM (Recommended for SQLite persistence)**:
  - Build command: `npm run install:all && npm run build`
  - Start command: `npm start`
  - Attach a persistent disk mounted at `/app/server/data` and set `DB_PATH=/app/server/data/classrescue.db`.
  - Set `GEMINI_API_KEY` (optional) and `NODE_ENV=production`.
  - Express automatically serves the built React app from `client/dist` alongside `/api/*`.
- **Separate Hosting (Vercel Frontend + Render Backend)**:
  - Deploy `client/` to Vercel with `VITE_API_BASE_URL=https://<your-backend-url>`.
  - Deploy `server/` to Render with `CORS_ORIGIN=https://<your-vercel-domain>`.
