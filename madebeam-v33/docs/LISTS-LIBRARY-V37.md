# Lists implementation and verification

Implemented on 2026-11-01 in the existing vanilla-JavaScript V3.3 application. The v37 asset names identify this component layer, not a replacement CRM.

## Delivered

- Separate Lists sidebar destination with library cards, search, folders, favorites, archive, duplication, and previous-batch conversion.
- CSV template and AI preparation guide; server preview, explicit identity resolution, partial import with excluded-row reports, fill-empty-only metadata updates, and atomic revision-checked/idempotent commits.
- CRM-record compilation, live linked Companies/People tables, per-list view preferences, status Kanban, explicit primary-person pickers, and unavailable-member retention.
- Fixed calling-session snapshots, readiness reporting, 120-person session cap, existing call ledger and disposition workflows, and a draggable/minimizable shared Call-desk middle workspace. No call starts automatically when starting or advancing a session.
- Lists and import-preview namespaces in SQLite JSON storage and backup/restore. Existing prospect stores remain authoritative.

CSV limits are 5 MB and 5,000 data rows. Membership has a separate 10,000-entry guard. People are explicitly included; company membership does not automatically include all stakeholders. The CRM compiler can include an existing saved primary or a sole known contact, without guessing from job titles. Missing designated buyers are never substituted.

## Interfaces

Authenticated GET `/api/lists`, `/api/lists/:id`, `/api/lists/template.csv`, and `/api/lists/preparation-guide.md`.

Authenticated POST `/api/lists/create`, `/api/lists/folder`, `/api/lists/update`, `/api/lists/from-batch`, `/api/lists/import-preview`, `/api/lists/import-commit`, and `/api/lists/session`.

Mutations use stable operation IDs and revisions; session/import operations additionally check their source store revisions. Existing call, cadence, qualification, and commercial endpoints still own business changes. The Lists namespace is not exposed through generic workspace PUT.

## Verified

- Full serial regression run: **147 passed, 0 failed**; log: `qa/lists-v37-tests-final.log`.
- Source validation: **66 source files and 9 inline scripts**.
- After the final view-preference/primary-label correction, the focused Lists/runtime suite passed **10/10**, and source validation passed again.
- Isolated database HTTP tests cover authentication, CSV preview without writes, stale rejection, atomic partial commit, operation retry, cross-route operation ID conflicts, preserved conflicts, filled blank fields, import reports, namespace backup/CLI restore/restart, exact-person session snapshots, synthetic call wrap-up, active-call exclusion, and archive protections.
- Pure service/runtime tests cover quoted CSV/BOM/CRLF/multiline parsing, invalid bounds, ambiguous identities, cross-company collisions, duplicate imports, primary-person safety, live membership resolution, scope separation from master Records, and library rendering without mutations or dialing.
- Three older HTTP test fixtures now wait explicitly for server readiness instead of proceeding after approximately 2.5 seconds. The initial full run exposed these startup races; the final full run is clean.
- Restarted synthetic preview at `http://localhost:3212/`: health, authenticated Lists API, both assets, and application HTML return 200. The preview has zero library lists and three previous batches; no prospect data was seeded or reassigned.

## Sign-off blockers and remaining checks

Browser control fails during initialization with `failed to write kernel assets: The system cannot find the path specified. (os error 3)`. Consequently **desktop/narrow-screen visual review, screenshots, real browser drag/minimize/docking, nested overlay keyboard/focus behavior, and browser draft preservation are not verified**. Runtime tests are not a substitute for those checks.

The existing regression suite exercises the underlying qualification, callbacks/DST, nurture, commercial gates, recovery, and next-morning logic. A complete interactive pass through those workflows from the new Lists card remains required once browser control works, including refresh during wrap-up, explicit review deferral, and multiple-stakeholder draft attribution.

Live Telnyx audio, microphone permissions, carrier delivery, and external booking delivery remain controlled integration checks. No external dialing, LinkedIn sending, cold email infrastructure, or deployment was performed. This implementation is available for review, but is **not signed off as commercially ready**.

## Review locally

Open `http://localhost:3212/`, refresh the application, and choose **Lists** in the sidebar. Synthetic preview credentials: `gallery-review` / `fictional-gallery-review-2026`.

Use **New → From CRM records** or **Import CSV**. Existing saved batches are under **Previous calling lists**; unresolved historical identities remain labeled for review.
