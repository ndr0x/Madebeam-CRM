# Component integration into Madebeam CRM V3.3

The application baseline is **V3.3**. The `v35` asset suffix identifies the reviewed interaction system; it is not a new CRM release number. The founder approved integration after reviewing the gallery, Iconoir glyphs, 2px strokes, supplied filter/attachment shapes and black primary buttons. No Git commit or live database migration was performed.

## Implementation

The operational index now loads the shared token layer and a scoped V3.3 adapter. Original stylesheets and inline style blocks remain byte-identical to the supplied baseline. Existing typography, records, private credentials, note formats, Telnyx architecture and business API contracts are retained.

- Buttons, tabs, checkboxes, inputs, toolbar controls, menus, record pickers, drawers, composers, disclosures and opportunity cards receive the reviewed geometry/surfaces. Primary actions use black; semantic stage, selection and call-status colors remain.
- Icons use the CRM's existing `MB_ICON_MAP` extension hook, local Iconoir SVGs at stroke 2, the supplied filter/attachment shapes and the user-supplied three-column board geometry. No read-only global icon function is reassigned.
- An early capture guard intercepts only shared picker triggers and top-layer Escape. Existing legacy click/save actions retain ownership of records and revenue; the adapter makes no API or store writes.
- Date, time and select controls commit through the existing source input and its original change contract. Date-only strings and exact UTC/time-zone semantics are not reinterpreted.
- Existing modal DOM is adopted rather than cloned, preserving typed values and save handlers. Owner markers remove adopted dialogs when their original renderer replaces the screen. Nested focus, Escape and scroll locking share the gallery manager.
- Existing record pickers and configuration menus retain their data/linking handlers, receive the reviewed surfaces and gain keyboard navigation. Tab arrows activate the original action once. Tooltips use the shared focus/hover layer.
- A conflicting legacy `#main > div {height:100%}` rule was overridden for the calling-list header so the actual calling workspace stays visible below it.

## Verification

`npm run check` passes **115 tests**, parsing 53 source files plus nine inline scripts. This includes authenticated asset delivery, early-guard order, icon-hook compatibility, absence of independent adapter writes, original style hashes, exact buyer identity, callbacks, qualification, revenue evidence and restart/restore regressions. The fictional 18-agency scenario also passes; its hypothetical revenue is not real performance evidence.

Browser checks used a snapshot of the existing fictional QA database on port 3212, with provider credentials disabled. No live prospects were contacted and no operational database was opened for migration.

- Actual opportunity form: changing Revenue type through the shared dropdown updated the original amount logic to $5,000; no opportunity was saved. Nested date-picker Escape left its form open.
- Existing note composer: a fictional titled note saved through the original handler and was independently found in the records namespace after reload.
- Calling desk: the saved exact alternate stakeholder remained selected; the queue, notes, commitments and call controls stayed visible after fixing the header-height conflict.
- Actual opportunity tracker: attempting Won without payment evidence produced the server error and retained Discovery call. No optimistic stage or revenue mutation occurred.
- The daily workboard still returned six real actions from the fictional fixture after these operations.
- At a requested 390 × 844 viewport, the integrated opportunity form fit horizontally and scrolled internally with its actions reachable. This is a narrow-screen smoke check, not a complete device matrix.

Captured evidence is under ignored `qa/screenshots/`, including `integrated-v33-revenue-gate.png`, `integrated-v33-overview.png` and `integrated-v33-mobile-form.png`.

## Limits and operation

The adapter deliberately retains legacy record-picker data logic, calendar/booking delivery, native browser confirmation prompts where still used, and the existing Kanban transaction handler. The full 19-family visual integration does not assert that every browser, screen-reader, rare popup combination or provider interaction has been certified. Live Telnyx audio/carrier/reconnect testing remains outstanding as previously documented.

The port-3212 preview is isolated fictional QA storage, not the operator database. Restart the normal CRM server to load the new asset allowlist when applying the source to the operational instance. No schema migration is required for this component change. Removing the three adapter references and the early guard reference from the index disables the new production layer while retaining the original UI source and business state.

## Task and record-list refinement

The task composer now uses one shared date picker directly, searchable linked records, shared type/assignee menus and a contained modal with right-aligned black Save/Cancel actions. Legacy due-date menus stay closed, preventing stacked calendars. Add to list is a searchable checkbox dropdown with Apply/Cancel; existing and unknown saved memberships are preserved and the original record-list save handler remains authoritative. Browser QA created a fictional linked task and confirmed a membership after reopening. The suite passes 116 tests. Captures: `integrated-task-composer.png` and `integrated-list-dropdown.png`.

## Board containment refinement

Opportunity lanes use the gallery's neutral contained surface. Following the founder's updated preference, all seven stages remain in a single horizontal row. The board scrolls horizontally with a hidden scrollbar, and its focusable container supports native keyboard scrolling. Drag-target feedback retains a quiet inset neutral edge without the former blue shell. The gallery board follows the same horizontal behavior; state laboratories retain their contained, responsive layout. The supplied kanban-filled.svg geometry replaces the Board icon, keeping the approved 16px canvas with solid current-color columns. Business handlers are unchanged.

## Legacy family completion pass — 2026-10-31

Applied the RT Component skill with the existing gallery as the visual reference. Exact tokens remain gallery-owned: 28px controls, 8px controls/menu rows, 12px popovers, 16px dialogs, restrained perimeter/elevation shadows. Existing V3.3 screen layouts and state handlers remain authoritative.

Expanded adapters cover the previously missed Records create/list buttons, calendar actions and activity form, buyer activation buttons/tabs, legacy context/settings/filter menus, record composer controls, confirmation actions, segmented groups, empty/error surfaces and toasts. Primary actions are black, including the destructive confirmation action; destructive text/context remains explicit. Existing stage pills, lighter composer icons, supplied board and inbox icons, horizontal board and edge-to-edge opportunity table remain intact. Visible keyboard focus rings stay suppressed by founder preference, with keyboard behavior retained.

Saving operations in the commercial stage editor, calling-list creation, manual call logging and cadence actions expose actual pending state with aria-busy. The shared CSS supplies the gallery spinner without replacing button labels or children. The daily queue has a status loader and escaped error state with an existing-handler retry action. No synthetic delay, global fetch wrapper, provider credential or data-schema change was introduced. Reduced motion stops the spinner animation while retaining the busy label/state.

Fixed tooltip/picker coexistence, suppressed late tooltips on open picker triggers, and ensured Escape dismisses transient tooltips plus the top interactive overlay while preserving the parent form. Removed an active-state transform that displaced positioned date triggers during a mouse click. Added an executable regression for nested Escape behavior.

Browser QA used the isolated fictional port-3212 instance. Navigated Records, Call-desk, Buyer activation, Opportunities, Outreach, Activity, Calendar, Analytics and Settings; all had no document-width overflow. Opened the calendar activity form, clicked its shared calendar, dismissed the nested calendar while preserving the form, and cancelled. Confirmed the primary action computed to rgb(23,24,28). At a requested 390px viewport the activity dialog measured about 355px with no document overflow. Exercised bulk selection and opened/cancelled deletion without deleting; opened command search. Screenshots: gallery-integrated-calendar.png, gallery-integrated-calendar-mobile.png, gallery-integrated-confirmation.png.

Verification is scoped to these screen checks and the regression suite. No live call, LinkedIn action, commercial save or destructive deletion was performed in browser QA. Slow external requests, audio/carrier behavior, provider recovery and exhaustive device/screen-reader combinations remain external/manual acceptance work. Existing per-screen records/query/save handlers are deliberately retained behind the shared visuals; this is not a rewrite of their business logic.
