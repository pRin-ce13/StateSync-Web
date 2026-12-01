# StateSync Web — Architecture & Sync Design

## 1. Monorepo Structure

- `shared/` (`@statesync/shared`): Typed `WorkspaceSnapshotPayload` schema, Zod validation schemas, `computeStateDiffs`, `mergeSnapshots`, and `computeCalculatorMetrics`.
- `server/` (`@statesync/server`): Express + TypeScript API server enforcing auth, Zod validation, optimistic version concurrency, history persistence, and SSE live broadcasting.
- `client/` (`@statesync/client`): React + Vite + Tailwind CSS + Zustand + Dexie.js + `vite-plugin-pwa` frontend.
- `supabase/migrations/001_init.sql`: PostgreSQL tables, indexes, and Row Level Security policies.

---

## 2. State Schema Separation

Operational working state (`WorkspaceSnapshotPayload`) is kept separate from transient sync metadata:

- **Operational State (synced across devices):**
  - `name`, `description`, `currentRoute`, `workflowStep` (1–5)
  - `formValues` (`projectOwner`, `environment`, `layoutDensity`, `refreshIntervalSec`, `targetLaunchDate`, `budgetLimitUsd`, `publicSummary`)
  - `unsavedNotes`
  - `widgets` (order, enabled flag, column span, title, threshold)
  - `filters` (`dateRange`, `region`, `severity`, `searchQuery`, `sortBy`)
  - `calculator` (`monthlyVisitors`, `conversionRatePct`, `avgOrderValueUsd`, `infraCostMonthlyUsd`)
  - `uiSelection` (`activePanel`, `selectedWidgetId`, `inspectorOpen`, `sidebarCollapsed`)
  - `publishChecklist`, `isPublished`, `publishedAt`
- **Sync & Device Metadata:**
  - `baseVersion`, `currentVersion`, `deviceId`, `deviceName`, `syncStatus`, `lastSavedLocalAt`, `lastSyncedAt`.

---

## 3. Persistence & Offline Outbox Flow

1. **Immediate in-memory update:** Every user edit updates Zustand state immediately so typing has zero lag.
2. **Debounced local save (`150ms`) + `pagehide` / `visibilitychange` flush:** Writes the snapshot into IndexedDB (`localDb.drafts` with `isDirty: true`) and records a local checkpoint (`localDb.localHistory`).
3. **Debounced cloud sync (`1000ms` when online):** Sends `PUT /api/workspaces/:id/sync` with `{ baseVersion, deviceId, deviceName, snapshot }`.
4. **Offline / Failed Request Queue:** If offline or if a network request fails, the latest snapshot is stored in `localDb.outbox`. When `window` fires `online` (or the user reconnects), `flushOutbox()` replays queued syncs automatically.

---

## 4. Conflict Detection & Resolution Strategy

StateSync uses **optimistic concurrency control** paired with **3-way field-level diffing** (`computeStateDiffs`):

1. Every client tracks `baseVersion` (the cloud version it originally loaded or last synced).
2. On `PUT /api/workspaces/:id/sync`, the server compares `req.baseVersion` with `current.currentVersion`:
   - If equal, the server saves `nextVersion = current.currentVersion + 1`, appends to `state_versions`, and broadcasts `workspace_updated` via SSE (`/api/stream`) to other active devices of the same user.
   - If unequal (`req.baseVersion !== current.currentVersion`), the server does **not** overwrite cloud state. It fetches the `baseVersion` snapshot from `state_versions` (when available) and returns `409 Conflict` with a `ConflictPayload` containing `localSnapshot`, `cloudSnapshot`, `baseSnapshot`, and per-field diffs (`local_only`, `cloud_only`, `both_same`, `conflict`).
3. The client opens `ConflictModal` where the user can keep this device's version, accept the cloud version, or choose field-by-field and apply a merged snapshot (`forceOverwrite: true` against the latest `cloudVersion`).

### Limitations of This Strategy
- Complex nested arrays (`widgets` array or `formValues` object) are diffed at the top-level snapshot property granularity rather than individual array item CRDTs. For single-user cross-device workflows, field-level 3-way diffing is predictable and easy to inspect.

---

## 5. Security & Authorization

- **API Validation:** All request bodies are validated with Zod (`SyncRequestSchema`, `CreateWorkspaceBodySchema`, `RestoreVersionBodySchema`).
- **User Isolation:** Every workspace, version, and device query filters explicitly by `req.user.id`.
- **Supabase RLS:** `supabase/migrations/001_init.sql` enables Row Level Security on `workspaces`, `workspace_states`, `state_versions`, and `device_sessions` with `auth.uid() = user_id`.
- **Demo Mode Isolation:** Demo Mode uses an explicit `demo:demo-judge` bearer token mapped to a fixed demo UUID, clearly labelled in the UI, and disabled if `ENABLE_DEMO_MODE=false`.
- **Secrets Hygiene:** `SUPABASE_SERVICE_ROLE_KEY` is only read on the backend (`server/src/config/env.ts`) and never prefixed with `VITE_`.
