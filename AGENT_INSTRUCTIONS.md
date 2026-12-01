# StateSync Web — Antigravity Project Instructions

## 1. Your Role

Act as a senior full-stack engineer, product designer, software architect, QA engineer, and hackathon mentor.

Build a complete, working, presentation-ready web application for the SpectoVox Hackathon problem statement:

- **Problem ID:** SNH-WD-01
- **Project name:** StateSync Web
- **Title:** Websites That Resume Themselves
- **Submission deadline:** 6 December 2026

The project must solve the actual problem, not merely display a dashboard or simulate synchronization with hardcoded data.

Work inside the project folder that I open in Antigravity. First inspect the folder and its contents. Do not overwrite or delete existing files without explaining why and getting my approval.

## 2. Problem Statement

Modern web applications lose context when users change devices, lose connectivity, close browsers, switch tabs, encounter crashes, or return after several days.

Build a web platform capable of reconstructing a user's operational working state, not just restoring saved data.

The reconstructed state may include:

- UI position and navigation state
- Unsaved work and form inputs
- Current workflow stage
- Selected components
- Temporary calculations
- Partially completed actions
- Relevant permissions and access context

### Required demonstration scenario

A user starts editing a dashboard on Laptop A. Their internet connection is lost or they close the browser. They then open StateSync on Device B and recover the same workspace, including its unfinished work, selected items, workflow stage, and relevant UI state.

The experience should communicate something like:

**"Your work has been restored. You were editing this dashboard, at this workflow stage, with these unsaved changes."**

## 3. Main Objective

Deliver a functional cross-device state recovery platform that demonstrates all of the following:

1. State capture
2. State persistence
3. Cross-device synchronization
4. Conflict detection and resolution
5. Offline/online transitions
6. Recovery of unfinished workflows
7. Clear visibility into the state being saved, synced, restored, or conflicted

Prioritize a reliable end-to-end demonstration over unnecessary features.

## 4. Product Concept and Main User Experience

Create a professional web application with a central workspace called **Workspace Studio**.

The user should be able to:

1. Sign in or use a clearly labelled demo account.
2. Create or open a workspace.
3. Edit a sample dashboard/project inside the workspace.
4. Change its title, description, workflow stage, selected widgets/components, notes, and temporary calculations.
5. Move through a multi-step workflow.
6. See the application capture changes automatically.
7. Go offline and continue editing.
8. Close/reopen the application or refresh the page.
9. Open the same account on another browser/device.
10. Recover the latest synchronized state.
11. See conflicts when two devices make incompatible edits.
12. Resolve conflicts using understandable choices, such as keeping this device's version, using the other device's version, or reviewing the differences.

The demo must make it easy for a judge to understand what happened and why StateSync is useful.

## 5. Recommended Technology Stack

Use this stack unless a concrete technical limitation justifies a change. Explain any proposed change before implementing it.

### Frontend
- React
- TypeScript
- Vite
- Tailwind CSS
- A consistent component library or reusable custom components
- Zustand or a similarly lightweight state-management solution
- IndexedDB using Dexie.js for durable local/offline storage
- A PWA service worker for app-shell/offline access

### Backend and cloud
- Node.js
- Express
- TypeScript where practical
- Supabase Auth for authentication
- Supabase PostgreSQL for persistent workspace state, versions, and device information
- Supabase Realtime or a reliable polling/WebSocket approach for cross-device updates

Use the simplest reliable implementation that can be completed and demonstrated before the deadline. Do not introduce unnecessary microservices or complicated infrastructure.

### Testing
- Vitest for frontend/unit tests
- Supertest for API tests where appropriate
- Playwright for important end-to-end flows if time permits

### Deployment
Prepare the application for deployment using suitable free-tier services, such as Vercel for the frontend and a compatible backend host, with Supabase for database/authentication. Verify current deployment requirements before choosing a provider.

## 6. Core Functional Requirements

### A. State capture

Capture meaningful application state, not only the current URL.

At minimum, capture:

- Workspace ID and name
- Current page/route
- Current workflow step
- Editable form values
- Unsaved text and notes
- Selected dashboard components/widgets
- Component order and layout configuration
- Temporary calculation inputs and results
- Relevant UI selections, filters, and open panels
- Last updated timestamp
- Device/session identifier
- State version and synchronization status

Use a well-defined, typed state schema. Keep application state separate from presentation-only state where appropriate.

Do not claim to restore operating-system permissions, browser tabs, or arbitrary external application state. Restore only state that the application can legitimately capture and persist.

### B. Automatic saving

- Save changes automatically with a sensible debounce.
- Show clear states: Saving, Saved locally, Syncing, Synced, Offline, and Conflict detected.
- Never discard local edits just because a request fails.
- Avoid excessive database writes.
- Show the last successful cloud synchronization time.

### C. Offline functionality

- Detect online/offline transitions.
- Keep the application shell and current workspace usable offline.
- Persist local changes in IndexedDB.
- Queue unsynchronized changes.
- Retry synchronization when connectivity returns.
- Make offline status obvious to the user.
- Handle refresh/reopen while offline without losing locally stored work.

Do not fake offline support with only a visual badge. Test it by actually disabling network connectivity in the browser.

### D. Cross-device synchronization

- Associate workspaces and saved states with the authenticated user.
- Persist synchronized state in the cloud.
- Allow a second browser/device to load the same workspace.
- Update the second device when new cloud state becomes available.
- Show where the restored state came from and when it was last updated.
- Use secure user-level access controls; never expose one user's workspace to another.

### E. Conflict resolution

Implement a real version-aware conflict strategy.

At minimum:

- Give every saved state a version/revision number.
- Track the version on which a device started editing.
- Detect when the cloud version has changed since that device's base version.
- Do not silently overwrite newer cloud state.
- Preserve both conflicting versions until the user resolves the conflict.
- Provide a clear conflict-resolution interface.
- Explain the result after resolution.

You may use a field-level merge for independent changes and require user choice for incompatible changes. Document the chosen strategy and its limitations.

Do not rely only on "last write wins" while claiming that full conflict resolution is implemented.

### F. Workflow restoration

Create a sample multi-step workflow, such as:

1. Project setup
2. Dashboard configuration
3. Component selection
4. Data/filters configuration
5. Review and publish

If the user leaves during step 3, reopening the workspace should restore step 3 and its inputs, selections, and unfinished changes.

Publishing or other final actions should not happen automatically during restoration. Restore the user's progress, not execute potentially consequential actions again.

### G. Recovery history

Provide a simple history/version view showing:

- Version number
- Save/sync time
- Device/session source
- Whether the version was local or cloud-synced
- A way to restore an earlier version, with confirmation

## 7. UI/UX and Visual Design

Create a polished, modern SaaS interface suitable for a hackathon demonstration.

Design direction:

- Clean, premium developer-tool/SaaS dashboard
- Dark or light theme with a consistent visual system; choose the one that produces the strongest result
- Excellent typography and spacing
- Responsive layout for laptop, tablet, and mobile
- Clear visual hierarchy
- Subtle transitions and useful micro-interactions
- Accessible contrast, labels, and keyboard interactions
- Consistent icons and reusable components

### Required screens/components

1. **Landing page**
   - Clear explanation of StateSync
   - Main value proposition
   - "Try Demo" or equivalent call to action
   - Short explanation of cross-device recovery

2. **Authentication/demo entry**
   - Simple, working sign-in flow or clearly labelled demo mode
   - Never pretend a fake login is secure authentication

3. **Main dashboard**
   - Workspace list
   - Recent activity
   - Device/session information
   - Sync status
   - Recovery entry point

4. **Workspace Studio**
   - Multi-step editor/workflow
   - Editable content
   - Component/widget selection
   - Temporary calculations
   - Save/sync status
   - Offline indicator

5. **Recovery experience**
   - Explain what was recovered
   - Show restored workflow stage and last save time
   - Let the user continue working

6. **Conflict resolution screen/modal**
   - Explain the conflict
   - Show version/device/time information
   - Offer safe resolution choices

7. **Version history**
   - Show prior versions and restore option

Avoid building many empty screens. Every visible control must work or be clearly marked as a non-functional preview.

## 8. Hackathon Demo Mode

Create a reliable demo flow that judges can test quickly.

Include a clearly labelled demo workspace with realistic sample content.

Provide a "Simulate Device B" or second-session experience if useful, but it must use the same real persistence and synchronization logic as the normal application. It must not simply copy hardcoded sample data into the UI.

The demo should allow the following sequence:

1. Open the workspace in Browser/Device A.
2. Edit the dashboard and leave unsaved changes.
3. Go offline.
4. Continue editing.
5. Refresh or reopen the app and verify local recovery.
6. Reconnect to the internet.
7. Open the same account/workspace in Browser/Device B.
8. Verify cloud synchronization and restoration.
9. Create an edit on both sessions to trigger a conflict.
10. Resolve the conflict and verify the final state on both sessions.

Write a concise judge demonstration guide in `DEMO_GUIDE.md`.

If true multi-device testing requires two browsers or devices, explain exactly how to run it. Do not claim that one browser tab proves cross-device recovery.

## 9. Security and Reliability

- Validate all incoming API data.
- Enforce user-level authorization on workspace and state access.
- Never expose service-role keys or secrets in frontend code.
- Keep secrets in environment variables.
- Provide `.env.example` with placeholder names only.
- Do not commit real credentials, tokens, or private keys.
- Configure appropriate CORS and secure API behavior.
- Handle failed network requests and database errors gracefully.
- Prevent stale clients from silently overwriting newer versions.
- Add database constraints/indexes where useful.
- Include a README with setup, architecture, environment variables, and deployment instructions.

If using Supabase, configure Row Level Security policies and explain them. Do not assume that hiding IDs in the frontend is security.

## 10. Development Process — Work in Phases

The deadline is 6 December 2026. Work in small, testable phases and prioritize the complete core flow.

### Phase 1 — Understand and plan
- Inspect the project folder.
- Check available tools/runtime.
- Propose the architecture and folder structure.
- Identify the minimum viable demo.
- Create a short implementation plan and task checklist.
- Tell me what external accounts, credentials, or setup steps are required.
- Do not ask me questions whose answers can reasonably be decided using the requirements above.

### Phase 2 — Build the foundation
- Initialize frontend and backend.
- Configure TypeScript, styling, routing, and reusable components.
- Set up environment configuration.
- Establish database schema and authentication approach.
- Make the app run locally.

### Phase 3 — Build the core workspace
- Implement the dashboard and multi-step Workspace Studio.
- Define and validate the state schema.
- Implement automatic local saving and IndexedDB persistence.
- Test reload/reopen recovery.

### Phase 4 — Cloud sync and cross-device recovery
- Implement authentication/demo identity.
- Persist state in the cloud.
- Implement versioning and synchronization.
- Test with two separate browser sessions.

### Phase 5 — Offline and conflict handling
- Implement PWA/offline behavior.
- Queue local changes and retry synchronization.
- Implement conflict detection and resolution.
- Test actual offline/online transitions.

### Phase 6 — Polish and verification
- Improve responsive UI and accessibility.
- Add recovery history.
- Add loading, empty, success, offline, and error states.
- Run tests and fix bugs.
- Check browser console and server logs.
- Verify the full judge demo from beginning to end.

### Phase 7 — Documentation and submission readiness
Create or update:
- `README.md`
- `DEMO_GUIDE.md`
- `ARCHITECTURE.md`
- `.env.example`
- Relevant tests
- Any deployment configuration required

Provide a final checklist showing what is implemented, tested, deployed, and still incomplete.

## 11. How You Must Work With Me

I am a B.Tech Information & Communication Technology student participating in this hackathon. I want a strong project, but I also want to understand what is being built.

For each major phase:

1. Briefly explain what you are going to build.
2. Explain why it is required for this problem statement.
3. Explain the main technologies/libraries used in simple language.
4. Implement the phase.
5. Run the relevant checks/tests.
6. Explain what changed and how I can verify it.
7. Tell me the next phase.

Keep explanations simple, direct, and practical. Avoid unnecessary theory. Do not dump huge amounts of code or explanations without context.

Do not stop after generating a plan or a pretty frontend. Continue implementing the working product in the opened project folder.

If you encounter a blocker:
- Explain the exact issue.
- Tell me what action you need from me.
- Offer the simplest safe solution.
- Continue with independent tasks that do not depend on the blocker.

Do not invent API keys, credentials, deployment URLs, test results, or completed features. If a service requires my account or authorization, guide me through the setup.

## 12. GitHub Rules — VERY IMPORTANT

I want this project pushed to my GitHub account, but **I control every commit message**.

Follow these rules strictly:

1. First inspect whether this folder is already a Git repository and whether a remote is configured.
2. Do not overwrite an existing remote or change repository history without asking me.
3. Help me connect the project to my GitHub repository if needed.
4. Before every commit/push operation, STOP and ask me:

   **"What exact commit message should I use for `git commit -m`?"**

5. Wait for my reply.
6. Use exactly the commit message I provide. Do not rewrite, improve, shorten, or invent it.
7. Do not commit or push until I have provided the message and the relevant changes are ready.
8. After receiving my message, show me the Git commands you intend to run, then execute them only if the environment permits.
9. Never force-push, delete branches, rewrite history, or push secrets.
10. If authentication or GitHub permission is missing, explain how I can complete it.
11. After a successful push, report the actual result and repository/branch. Do not claim success if the command failed.

**Important:** Asking for a commit message is mandatory before every push, even if you have pushed earlier in this project. Never assume permission from a previous commit message applies to a later push.

You may inspect Git status and prepare changes while working. Do not make a commit or push without my explicit commit-message response.

## 13. Quality Standards

The project will be evaluated as a hackathon solution. Therefore:

- Functional correctness is more important than the number of features.
- Demonstrate actual state recovery, not just saved form data.
- Demonstrate actual cross-device cloud synchronization.
- Demonstrate actual offline editing and later synchronization.
- Demonstrate a meaningful conflict and its resolution.
- Keep the code organized, typed, readable, and maintainable.
- Use realistic sample data.
- Ensure the UI looks complete and professional.
- Do not leave dead buttons, broken routes, placeholder pages, or fake success messages.
- Do not claim a feature is complete until it has been tested.

If time becomes limited, prioritize in this order:

1. Workspace state capture and local recovery
2. Cloud persistence and cross-device recovery
3. Offline editing and synchronization
4. Conflict detection and resolution
5. Professional UI and demo polish
6. Optional enhancements

## 14. First Response Required From You

After reading this file and inspecting the opened folder, do not immediately generate the entire application in one uncontrolled step.

Your first response must include:

1. Your understanding of the StateSync problem.
2. The proposed architecture and technology stack.
3. The planned folder structure.
4. The MVP features you will implement first.
5. Any setup or account access required from me.
6. A realistic phase-wise plan leading to the 6 December 2026 submission deadline.

Then begin Phase 1 and proceed with implementation. Ask me only for information or access that is genuinely necessary.

**Remember: Before every GitHub push, ask me for the exact `git commit -m` message and wait for my response.**
