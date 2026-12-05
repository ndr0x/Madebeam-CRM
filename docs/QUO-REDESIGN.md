# Madebeam 0.5.0 — QUO workspaces

The redesign uses the supplied 98 QUO screenshots as its visual contract. Main anchors: 41–42 (shell and calls), 142/148 (contacts), 43/105/111 (tasks), 181/184 (analytics), 228/232/240 (settings), and 196–203 (sequence editor adaptation).

## Navigation and presentation

Calling opens by default. Activity groups Today, Tasks, and Calendar; Contacts groups People and Companies; Campaigns groups Lists and Sequences. Existing hash routes remain supported. Saved call lists have direct queue shortcuts, real membership counts, and optional emojis. The top Madebeam mark retains its 22.4 × 20 px size.

One stylesheet, `dist/styles.css`, owns the workspace. The earlier Apollo/Lightfield/calling override files are no longer loaded by the application. The exact approved SVG registry and dropdown value pairings are retained. Stable avatar colors are independent of semantic record stages. Blue now also identifies selected controls and useful links, superseding the previous CTA-only rule.

People defaults to the QUO-style list with a contextual inspector. View options retains the advanced table, sorting, property visibility, density, and saved views. Inspector fields support validated inline edits, with the complete contact editor available from its action menu. Company inspectors retain website/favicons, linked contacts, and deal data.

The existing visual-system marker is upgraded once to `quo-workspaces-v1` and the landing page is set to Calling. Subsequent preference changes are preserved. Browser records and the `beam.workspace.v1` storage key are unchanged. Emoji metadata is optional and old backups remain valid.

## Calling behavior

The queue, call activity, scripts, notes, and inspector share a divided workspace. Call history filters use stored outcome, source, and date fields. Simulation is explicitly labeled.

An active session has a floating charcoal controller across routes, with actual participant identity, elapsed duration, expand/collapse, DTMF keypad, live microphone control, and end/finish actions. Browsing another record never switches the active call. Note drafts are keyed by person; active-call notes are saved through wrap-up. Power/parallel modes use the existing queue and provider logic. Manual advancement pauses after saved wrap-up; automatic advancement continues only after saving.

Live Twilio calling still needs an actual configured caller ID and deployed gateway. No live call was placed during redesign verification. Recording, hold, transfer, inbound routing, messaging, and AI controls are not included.

## Other workspaces

- Today presents overdue, current, and upcoming tasks plus scheduled events.
- Calendar retains month/week/agenda, event drawers, drag/move/resize, keyboard resizing, and ICS imports/exports.
- Sequences use a focused node list and selected-step properties pane, with add/remove/reorder and contact enrollment. Sequences remain manually executed draft plans.
- Deals retains board/list modes and stage movement.
- Analytics shows real workspace totals and clearly separates live/simulated calls; exports use the existing formula-safe CSV serializer.
- Settings uses internal navigation and readable form groups. Provider cards accurately distinguish Twilio gateway setup from calendar/CSV file imports.
- Global search includes contacts, companies, tasks, deals, lists, sequences, and saved call notes.

## Verification

`npm run check` covers syntax and 55 regression tests, including new active-call identity, wrap-up notes, per-person draft isolation, stored history filters, icon rendering across workspaces, and optional-emoji backup compatibility.

Browser checks covered every main route at 1512, 1280, 768, and nominal 390 px (the browser reports approximately 391 CSS px at that override). No document-level horizontal overflow or browser console errors were observed. Light/dark layouts, list/inspector patterns, settings, calendar, sequence editing, custom menus, and mobile queue-to-detail navigation were inspected. Simulated two-line parallel dialing, expanded participant status, keypad digits, wrap-up, manual pause, and history outcomes were exercised; no live calls were made.

Screenshots are saved outside the repository in `../qa/quo-redesign/`. These use isolated localhost sample records; they do not import or change the hosted browser's customer records.

## 0.5.1 — Linear tones and brighter signals

Measured the user’s open Linear dark interface on 2026-10-26: base #121213, sidebar #09090A; secondary/tertiary surfaces lch(7.32% 0.85 272) and lch(8.22% 1.3 272), borders lch(9.84% 1.48 272). These replace the purple charcoal surfaces. Light semantic pills use vivid signal dots, brighter tints, and separately contrasted text; identity avatars use brighter backgrounds and dark initials, with matching tinted identities in dark mode.

The floating controller uses a pure-black body/footer, neutral-gray keypad keys and disabled digits, a neutral identity circle, and monochrome controls. The native emoji in this controller’s header is replaced by its existing SVG phone glyph.

Outcome and contact-stage dropdowns now map values to the exact extracted Linear SVGs already in the approved registry. Any outcome uses Linear’s Filter; Contacted uses IssueStatusStarted; Qualified uses IssueStatusDone. Inline data-person-stage controls and the full drawer share this mapping. Runtime and build-source policies are synchronized. All existing SVG geometry is unchanged.

Validation: 56 passing tests; checked inline/drawer glyphs, outcome menu options, both palettes, black expanded wrap-up/keypad, and narrow layout. No live calls were placed.

Sidebar follow-up: light sidebar #F9F9FA; navigation/list labels and section titles 13 px; navigation SVGs 14 px; emoji shortcuts 14 px. Navigation stays at weight 400 in idle, hover, and selected states; selection is indicated by its background. Dark sidebar retains Linear’s #09090A.

Sidebar density follow-up: the shared .nav-item rule now gives Search, main navigation, call-list shortcuts, and Settings the same 30 px desktop row height. Existing 14 px glyphs and constant 400 weight are retained. The existing coarse-pointer rule keeps 44 px touch targets.
