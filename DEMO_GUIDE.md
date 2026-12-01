# StateSync Web — Judge Demonstration Guide

This guide walks through the complete end-to-end demonstration of **StateSync Web** (`SNH-WD-01`), including true two-browser cross-device sync, offline recovery, and conflict resolution.

> **Note on Multi-Device Testing:** Do not rely on two tabs in the same normal browser window to prove cross-device sync, because tabs in the same browser profile share `localStorage` and `IndexedDB`. To test genuinely separate devices on one computer, use **two separate browser profiles** (for example: **Chrome** as Laptop A and **Edge** or **Chrome Incognito** as Device B).

---

## Prerequisites
Start the application locally (`npm run dev` or production preview):
- Web app: `http://localhost:5173` (or `http://localhost:4173` in preview mode)
- API health check: `http://localhost:4000/api/health`

---

## 10-Step Judge Demo Flow

### Part 1: Capture & Offline Local Recovery (Device A)
1. **Open Browser A (e.g., Chrome):** Visit `http://localhost:5173` and click **Try Demo Workspace**.
2. **Name this session:** On the Dashboard, click **Rename** in the *This Browser / Device* card and set it to `Laptop A (Chrome)`.
3. **Open the Demo Workspace:** Click **Open Studio** on *Q4 Revenue & Resilience Telemetry*.
4. **Edit across workflow steps:**
   - Advance to **Step 3 (Component Selection)**, toggle a widget, or reorder widgets.
   - Open the **Unsaved Notes** tab on the right and type a note (e.g. `"Investigating eu-west spike"`).
   - Notice the status pill transitions: `Saving locally…` → `Saved locally` → `Synced`.
5. **Go Offline:** Click **Go Offline** in the top bar (or open Chrome DevTools → **Network** → **Offline**).
6. **Continue editing while offline:**
   - Move to **Step 4 (Data & Filters)** and change **Edge Region** to `EU-West` and **Conversion Rate %** to `4.2`.
   - Notice the badge turns **Offline · Local IndexedDB (1 queued)**.
7. **Refresh the page while offline (`F5`):**
   - Verify the app reloads at Step 4 with `EU-West`, `4.2%`, and your unsaved notes intact, along with the green **Working State Restored (Local IndexedDB Draft)** banner.

### Part 2: Reconnect & Cross-Device Recovery (Device B)
8. **Reconnect Device A:** Turn off Offline mode (click **Reconnect** or restore Network to *No throttling* in DevTools).
   - Watch the queued outbox flush automatically (`Syncing to cloud…` → `Synced`).
9. **Open Browser B (e.g., Edge or Chrome Incognito):**
   - Visit `http://localhost:5173`, click **Try Demo Workspace**, and rename this device to `Device B (Edge)`.
   - Open the same workspace.
   - Verify it opens directly at **Step 4**, with `EU-West`, `4.2%`, and your notes restored, showing:
     > *"Your work has been restored from Laptop A (Chrome). You were editing at Step 4 (Data & Filters)."*

### Part 3: Conflict Detection & Resolution
10. **Create a real concurrent conflict:**
    - On **Device A**, click **Go Offline** (or disable network) and change **Unsaved Notes** and **Workspace Title** (in Step 1) to `"Laptop A Offline Edit"`.
    - On **Device B** (while still online), edit **Unsaved Notes** and **Workspace Title** to `"Device B Cloud Edit"` and let it sync (`v` increments in the header).
    - Now reconnect **Device A**.
11. **Inspect & Resolve Conflict:**
    - Device A detects `baseVersion !== cloudVersion` (`409 Conflict`) and automatically opens the **Sync Conflict Detected** modal showing side-by-side field diffs.
    - Choose **Use This Device**, **Use Cloud Version**, or pick per-field and click **Apply Merged Selection**.
    - Verify both **Device A** and **Device B** converge on the final resolved state and the new revision appears in **History**.
