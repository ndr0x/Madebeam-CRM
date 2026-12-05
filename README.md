# Beam CRM

A custom outbound CRM with QUO-inspired workspaces and the user's approved SVG icon family. Calling uses a queue, contact activity, contextual inspector, and a floating session controller.

## Run locally

Requires Node.js 22.13+ and the pinned dependencies (`npm.cmd ci`). Frontend source is in `web/`; `public/` and `dist/` are generated for the hosted calling service.

```powershell
cd C:\Users\Lenovo\Documents\ChatGPT\CRM\beam-crm
npm.cmd run dev
```

Open the Local URL printed by the development server. Use `npm run dev:static` for the browser-only interface on loopback port 4173. Calling configuration and hosted deployment instructions are in `TELNYX-SETUP.md`.

## Included

- Contact creation and editing, notes, saved contacts, stage changes and deletion.
- Account website favicons and automatic public LinkedIn photo capture, with manual photo URLs/uploads. See `docs/MEDIA.md`.
- Search, filtering, sorting, pagination, display properties, selection and bulk actions.
- Company grouping and contact lists.
- CSV import with preview, header mapping, duplicate-email suppression and invalid-row reporting.
- CSV export and validated JSON backup/restore.
- Tasks with due dates and completion.
- Deal pipeline with board/list modes, drag-and-drop and accessible stage controls.
- Draft sequences with editable call/email/task steps and contact membership.
- Power dialer with separate simulation, disposition capture, notes, searchable history and session progression.
- Telnyx browser calling and a same-origin hosted Voice API service; activation requires your own voice-enabled caller ID and account configuration. See `TELNYX-SETUP.md`.
- Analytics calculated from the workspace's own records.
- Command search, light/dark appearance, density settings, responsive layouts and design-system specimens.

## Scope of this build

The CRM records remain browser-local. Calling opens with Telnyx setup until connected; simulation is an explicit separate choice. Live Telnyx calling has not been activated or verified with real audio: the account still needs a voice-enabled caller ID and configured connections. Telephony state and number-level DNC suppression use D1. The UI labels simulated versus live history separately. It does not send email, access Apollo's prospect database, sync user accounts or provide a multi-user CRM backend. Draft sequences do not execute.

The initial records are illustrative sample data, with `.example` email domains and reserved 555 phone numbers. No connected Apollo records were imported.

Records persist in `localStorage` under `beam.workspace.v1`. Each origin/browser profile has its own workspace. Clearing browser/site data removes it. Export regular JSON backups through Settings → Data & backup. The Site’s audience controls access to the application; it does not turn browser-local data into a shared database. This version should not be the only copy of operational customer data.

## Validation

```powershell
npm.cmd run check
```

Runs syntax checks and meaningful tests for CSV edge cases, duplicate handling, formula-safe export, contact filtering, do-not-call queue suppression, backup validation and escaping. Browser workflow verification is recorded in `docs/VERIFICATION.md`.

## Next implementation boundary

For shared CRM operation: a server-side record database, workspace authorization, audit events and managed backups. The hosted Telnyx service includes temporary browser tokens, signed webhooks, durable session locking, provider reconciliation and server do-not-call suppression. See `TELNYX-SETUP.md`. The older `voice/` Twilio kit remains historical source and regression coverage.

The reference audit and compiled UI contract are in `docs/DESIGN-SYSTEM.md`. Asset origins and distribution considerations are recorded in `docs/ASSET-PROVENANCE.md`.

## Interface and calendar update (0.4.0)

Apollo-style grouped navigation, record grids and view controls; Madebeam branding; blue primary actions; previous neutral dark surfaces; custom dropdowns and date pickers. Calendar events and tasks support month/week/agenda planning, contact-linked event drawers, rescheduling, resizing and iCalendar files. Calling adds personalized scripts, follow-up planning, preserved note drafts, queue ordering, manual continuation and a guarded keypad. Settings now centralizes all integration management. Details: `docs/APOLLO-REDESIGN.md`.

### 0.4.1 theme refinement

Linear-like light/dark neutral surfaces, semantic stage/outcome/calendar colors, blue limited to primary actions and confirmations, preserved production SVG artwork at 14/12 px, standardized pills and control spacing, and a semantic legend replacing global accent customization. See `docs/APOLLO-REDESIGN.md`.

## 0.5.0 QUO workspace redesign

Calling is the opening workspace. Activity groups Today/Tasks/Calendar, Contacts groups People/Companies, and Campaigns groups Lists/Sequences. Contact lists, inline inspectors, a focused sequence editor, semantic colors, light/dark themes, custom controls, and mobile pane transitions share one stylesheet. Active power/parallel sessions persist while browsing other pages. See `docs/QUO-REDESIGN.md` for reference anchors, compatibility, and verification.

### 0.5.1 appearance corrections

Dark surfaces now match the measured Linear reference. Brighter semantic signals and identity avatars adapt across themes; the floating dialer is black and monochrome. Outcome and stage dropdowns use value-specific Linear icons.
