# Verification — 24 October 2026

## Automated checks

`npm.cmd run check`: passed. JavaScript syntax checks plus 7 Node tests cover:

1. CSV BOM, quoted commas, escaped quotes, multiline fields and unclosed quotes.
2. Import header aliases, valid/invalid emails, case-insensitive and within-file deduplication.
3. CSV formula neutralization and quote escaping.
4. Contact search, list/saved views, AND/OR filtering.
5. Queue exclusion of missing-phone, unqualified and do-not-call contacts.
6. Backup round-trip and rejection of duplicate IDs, invalid dates, malformed notes and negative deal values.
7. HTML escaping of user-entered content.

## Browser workflow checks

Verified using the requested in-app Browser against the local server:

- Created a test contact; searched for it; changed its stage; saved a note; reloaded and read back the saved note.
- Created and completed tasks; found the result in Completed.
- Previewed/imported a CSV containing a duplicate email; confirmed exactly one new contact.
- Applied the Qualified filter and verified 12 matching sample contacts.
- Selected the imported contact and added it to an existing list through bulk actions.
- Updated a deal stage, reloaded, switched to list view and read back `Proposal` from its stage control.
- Created a draft sequence with a call step; verified it in the sequence list.
- Used command search to find a test contact and opened its detail drawer with Enter.
- Ran a one-contact power simulation, captured notes and a Meeting booked disposition, and verified session completion/history.
- Ran a three-line parallel simulation and verified separate Connected, No answer and Voicemail history rows, all labeled Simulated. Stopped the subsequent session.
- Deleted the imported test contact through its confirmation dialog and verified no search result remained.
- Verified light/dark theme token changes, including body background `rgb(21, 21, 24)` in dark appearance, and visually inspected both themes.
- At the requested mobile test size of 390×844 (reported CSS width 391 after browser scaling), document/body scroll widths equaled viewport width; the table remained internally scrollable. The mobile navigation control and single-column layout were present. Screenshot capture was unavailable for that temporary override, so mobile verification was DOM/geometry-based. The viewport override was reset afterward.
- Browser error/warning logs were empty at the final inspection.

QA used a separate localhost origin for the later tests, so test mutations are not included in the hosted app's seed data. The earlier local preview may contain a clearly named QA contact. Production starts with the unmodified illustrative seed in `dist/data.js`.

## Limits

No real calling, microphone/audio transport, carrier billing, real answering-machine detection, collision handling, email delivery, account authentication, shared database, or multi-user authorization was tested or implemented. Drag-and-drop is implemented; the equivalent stage-select workflow was the browser-verified path. Backup validation was tested in Node; the file-picker restore workflow was not exercised end to end. Hosted publication is confirmed separately by the Sites deployment result.

## Lightfield / People / Calls redesign and Twilio integration

The current source passes 18 tests: the nine CRM tests plus gateway authorization, US/sample/DNC/window controls, power/parallel TwiML, out-of-order callbacks, Sync revision retries, a mocked complete Function lifecycle, gateway-origin restriction, a stop/prepare race, and stale-poll isolation. Twilio provider calls in tests are doubles; these are not live-call tests.

Browser checks for this revision:

- Measured the new 24px / 6px / 0 1px 3px controls against Lightfield; verified flat neutral surfaces and Iconoir paths.
- People filter returned the expected 12 Qualified sample records. Display choices survived a reload.
- Created a contact and saved a note; read it in Activity.
- Created a task and edited a person, verifying return to the same detail panel.
- Verified that the floating People composer is absent and inline Find in view remains available.
- Completed a power simulation with a note and Meeting booked outcome, then found it through history search.
- Verified an empty intersection of history text/outcome filters and cleared it.
- Filtered the queue to an empty result, selected a named list, and ran a three-line parallel simulation. Verified Connected / No answer / Voicemail records and explicit simulation labels.
- At a requested 390x844 responsive test override, the browser reported CSS width 391; body/document widths matched it, Calls stacked vertically, and the primary action stayed inside the viewport. Reset the override afterward.

Live Twilio activation and audio verification remain pending caller ID, account configuration, gateway deployment, and an operator-selected test destination. No purchase, microphone prompt or real call was made during QA.

## Custom icon family / account images / calling workbench

The current revision passes 24 tests. Six media tests cover safe URL normalization, LinkedIn identity matching, source precedence, provider failure/rate-limit handling, CSV and backup preservation, and avatar escaping/fallback behavior.

Browser verification for this revision:

- Created an account with github.com; reloaded and verified the stored favicon source. The image loaded successfully in People and the contact context.
- Added a contact with a public LinkedIn person URL; the lookup returned a LinkedIn-hosted profile photo and it rendered successfully in the table and record panel. Confirmed the canonical source URL in the panel. These test records are local only.
- Chose Adam Brooks from the queue; saved a contact note in the calling pane; started a power simulation and confirmed Adam was the first call. Saved Meeting booked with a note and found the row in history search.
- Ran a three-line parallel simulation; verified three rendered line states, saved the disposition and found the resulting Parallel call in history.
- Tested a 390x844 mobile override. The browser reported CSS width 391; document width matched it and the internal workbench had no horizontal overflow. The primary start button remained inside the viewport. Reset the override afterward.
- No browser error or warning logs were present at the final workflow inspection.

Live Twilio activation remains pending the same account/caller-ID configuration documented above. No real call was made. Photo capture is best effort and respects source availability and the free provider's rate limit; a missing photo remains initials and can be supplied manually.

## 2026-10-25 Apollo interface revision

Verified in the in-app browser against the local build: Apollo-style People grid in both light and restored neutral dark themes; grouped navigation; custom event-type and searchable time dropdowns; calendar creation, event detail drawer, date editing, week view, pointer resizing (end time changed from 10:00 to 10:30) and drag-to-move (Oct 26 to Oct 27); calling preference save, two-line parallel simulation, personalized call script, notes, disposition, Save & pause, next-contact state and history search with the saved note. Integrations are available only in Settings and accurately show file-import or gateway setup states. No live Twilio call was placed.

Automated checks cover calendar date math, event validation, overlapping placement, iCalendar escaping/round-trip, UTC conversion, recurrence/unsupported-zone skipping, import deduplication, task/event combination, backup validation, preferences and guarded DTMF, plus the existing CSV, media and Twilio tests. UI preview test records were created only on the separate local test origin.

## 2026-10-25 theme refinement (0.4.1)

Started from hosted version 8, commit c4321bff56b2ea2db1f07930ce6339f02551b6c4, preserving the production icon registry and geometry. Verified 14 px navigation and 12 px data glyphs, 22 px status pills with 2 x 6 px padding/4 px gaps, semantic contact stages and calling wrap-up/connected states, neutral dropdown selection, and the replacement Appearance legend.

Browser audits covered Home, People, Companies, Lists, Calls, Calendar and Settings in both modes at phone width (390 CSS px) with no document overflow or offscreen primary actions. Desktop audits covered neutral dashboard tiles, data-grid controls, contact drawers, settings, dropdowns, calendar and parallel simulation. A narrow contact drawer fits the viewport without property-grid overflow. Blue-background scans found only designated primary CTA buttons. All semantic label/tint combinations meet at least 4.5:1 contrast; blue/white CTA contrast is 5.20:1.

The regression suite has 49 passing tests, including exact icon geometry, approved dropdown pairings, calendar backward compatibility, preferences, media, CSV and Twilio transport safeguards. No live calls were placed. Existing records are not migrated or rewritten to change their displayed colors.
