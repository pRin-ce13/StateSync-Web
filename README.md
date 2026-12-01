# StateSync Web — Websites That Resume Themselves

**Problem ID:** `SNH-WD-01` (SpectoVox Hackathon)

StateSync Web is a cross-device operational state recovery platform. Instead of saving only final database records, it continuously captures a user's **live working context**—active workflow step, unsaved form inputs, scratchpad notes, selected dashboard widgets and layout order, active filters, temporary ROI calculations, and UI panel selection—persists it locally in IndexedDB, synchronizes versioned snapshots to the cloud, and detects/resolves multi-device conflicts safely.

---

## Key Capabilities

1. **Operational State Capture (`@statesync/shared`):** Typed `WorkspaceSnapshotPayload` validated with Zod on every API call.
2. **Offline-First Local Persistence (`Dexie.js` + PWA):** Debounced auto-save to IndexedDB (`localDb.drafts`, `localDb.outbox`, `localDb.localHistory`) and Workbox service worker (`vite-plugin-pwa`) for offline app-shell access.
3. **Cross-Device Synchronization & Live Updates:** Express REST API + Server-Sent Events (`/api/stream`) notify other active browser sessions when a workspace changes, displaying *"Your work has been restored from [Device] at [Step X]"*.
4. **Version-Aware Conflict Detection & Resolution:** Every sync verifies `baseVersion` against `currentVersion`. Stale writes return `409 Conflict` with 3-way field diffs (`computeStateDiffs`) and preserve both versions until resolved (*Keep This Device*, *Use Cloud Version*, or *Field-Level Merge*).
5. **Safe Recovery History:** View cloud revisions and local IndexedDB checkpoints, and restore any prior version safely without re-executing final actions like publishing.

---

## Tech Stack

- **Frontend (`client/`):** React 19, TypeScript, Vite 6, Tailwind CSS v4, Zustand, Dexie.js (IndexedDB), `vite-plugin-pwa`, Lucide Icons.
- **Backend (`server/`):** Node.js, Express, TypeScript, Zod, Server-Sent Events (SSE), `@supabase/supabase-js`.
- **Shared (`shared/`):** Shared TypeScript contracts, Zod schemas, 3-way diff/merge helpers.
- **Database & Auth:** Supabase Auth + Supabase PostgreSQL with Row Level Security (`supabase/migrations/001_init.sql`), plus a local JSON persistence fallback (`server/.data/statesync-dev.json`) and an isolated Demo Mode for immediate local evaluation.
- **Testing:** Vitest + Supertest.

---

## Local Setup & Running

### Prerequisites
- Node.js 20+ (tested on `v26.13.1`)
- npm 10+ (tested on `11.20.0`)

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment (Optional for local Demo Mode)
Copy `.env.example` to `.env` if you want to connect Supabase Auth and PostgreSQL:
```bash
cp .env.example .env
```
If Supabase variables are left as placeholders, the server runs in **Local Dev Store** mode (`server/.data/statesync-dev.json`) and supports the isolated **Hackathon Demo Account** (`ENABLE_DEMO_MODE=true`).

### 3. Run in Development
```bash
npm run dev
```
- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:4000` (health check: `http://localhost:4000/api/health`)

### 4. Run Build, Typecheck, and Tests
```bash
npm run build
npm run typecheck
npm test
```

---

## Supabase Cloud Setup (Database + Auth + RLS)

1. Create a free project at [supabase.com](https://supabase.com).
2. Open the **SQL Editor** in Supabase and run `supabase/migrations/001_init.sql`. This creates:
   - `workspaces`, `workspace_states`, `state_versions`, `device_sessions`
   - Indexes on `(user_id, updated_at)` and `(workspace_id, version)`
   - **Row Level Security (RLS)** policies (`auth.uid() = user_id`) on all four tables so users can never read or modify another user's workspaces.
3. Add your Supabase URL and keys to `.env` (never commit `.env`, and never expose `SUPABASE_SERVICE_ROLE_KEY` with a `VITE_` prefix).

---

## Deployment Guide

- **Frontend (`client/` -> Vercel):**
  - Root directory: `client` (or build from monorepo root with `npm run build --workspace=shared && npm run build --workspace=client`)
  - Output directory: `client/dist` (`client/vercel.json` handles SPA rewrites)
  - Set `VITE_API_BASE_URL` to your deployed backend URL, plus `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
- **Backend (`server/` -> Render / Railway free tier):**
  - Build command: `npm install && npm run build --workspace=shared && npm run build --workspace=server`
  - Start command: `node server/dist/index.js`
  - Environment variables: `PORT`, `CORS_ORIGIN` (your Vercel URL), `ENABLE_DEMO_MODE`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`.
