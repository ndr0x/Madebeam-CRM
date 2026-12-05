# V3.5 gallery verification — 31 October 2026

This report records the gallery milestone. The founder subsequently approved integration; see [the V3.3 integration report](integration.md) for the active application layer and its 115-test verification. Earlier gallery screenshots below remain historical evidence.

## Automated evidence

- `npm run check`: **114 tests pass**, including the previous 105 tests and nine gallery/date-time/icon/security cases. Syntax check covers **51 source files and nine existing inline scripts**.
- Gallery HTML and all four new assets require existing HTTP Basic authentication. Unknown asset paths remain unavailable.
- Response CSP uses `connect-src 'none'`, `form-action 'none'`, self-only scripts, no frames/objects and no inline scripts. No CRM bootstrap or production runtime is loaded.
- Gallery/shared scripts contain no API client or persistent storage. A server test snapshots persisted CRM rows/revisions before and after gallery requests and verifies equality.
- Date/time tests cover leap days, year/month changes, invalid dates/zones/times, UTC round trips, an Eastern DST gap and both occurrences of an Eastern DST overlap.
- Existing V3.3 stylesheet/inline-style hashes and acquisition tests still pass. No schema, migration, credential or SDK changes; no production activation.

## Observed browser checks

The in-app browser used fictional data and an isolated QA database, with provider credentials explicitly empty.

| Scenario | Observed result |
|---|---|
| Dropdown keyboard | ArrowDown/Enter selected Tier B, closed the menu and returned focus |
| Record search | “Signal” returned the exact fictional agency; Enter selected it |
| Picker scenarios | Loading, empty, error/retry control and normal result states rendered |
| Tabs | Arrows selected Activity and skipped disabled Emails when returning to Overview |
| Switch and bulk | Toggle operated; exact selected agency revealed the contextual toolbar |
| Columns | Owner visibility/order changed only the local preview |
| Context menu | Shift F10 opened actions from the fictional row |
| Nested filters | Tier B filtered to Signal Demand; leaf selection closed both menus |
| Nested overlays | Escape closed the picker, retained its dialog/drawer and restored focus to its field |
| Focus containment | Shift Tab wrapped from the first modal control to its footer |
| Confirmation | `alertdialog` initially focused Cancel; Escape preserved the row |
| Form | Empty submission showed an error and focused the missing field; filled form saved in memory |
| Direct date | Invalid 2026-02-29 rejected; 2026-11-04 retained as the same date-only string |
| Exact callback | 2026-11-03 10:30 New York remained exactly 15:30 UTC |
| Custom time picker | 10:07 AM retained exact minutes; invalid 25:90 stayed open with an error; 14:37 saved exactly 19:37 UTC; Tab closed only the picker and focused the time-zone control |
| Icon refinement | Official Iconoir SVGs bundled locally at stroke width 2; company-picker/board shapes retained; supplied cash, three-line filter and attachment paths tested |
| DST UI | 2026-03-08 02:30 rejected; 2026-11-01 01:30 required occurrence choice; later saved exactly 06:30 UTC |
| Composer | Text, emoji insertion and explicit Save produced a local note |
| Kanban menu | Missing payment evidence rejected; fictional evidence allowed the move |
| Pointer drag | Actual Qualified → Pilot drag opened the guarded dialog; cancelling retained the stage |
| Command search | Empty search rendered; Date pickers + Enter focused the correct family |
| Tooltip | Keyboard focus created the described-by tooltip without moving focus |
| Narrow layout | Requested 390 × 844: all 19 families present; no page-level horizontal overflow |
| Long drawer | Fixed header/footer, approximately 34px tab height, independent body scrolling |
| Mobile popup | Final bounds inside usable viewport with 12px edge margins |

Visual QA corrected scrollbar-aware placement, asynchronous result placement and long-drawer flex compression. Modal background scrolling locks and restores. Reduced-motion rules cover transitions, spinners and gallery anchor scrolling; OS preference emulation was not performed.

The Iconoir/time-picker refinement was also checked on desktop and at 390 × 844: the custom popup stayed within the viewport; arbitrary-minute entry and Tab dismissal preserved the parent dialog. New raw captures: `v35-custom-time.png`, `v35-custom-time-mobile.png`, `v35-iconoir-board.png` and `v35-iconoir-composer.png`. SVG DOM checks confirmed that only the requested company-picker/board exceptions use preserved glyphs; cash, attachment and emoji use the official local Iconoir subset. The subsequent stroke refinement confirmed computed `2px` on all rendered SVG icons, unchanged 16px dimensions, the supplied three-line filter paths and paperclip attachment control; see `v35-icons-2px-composer.png`. No browser errors were observed.

Raw gallery captures are stored locally under ignored `qa/screenshots/`: `v35-desktop.png`, `v35-menu.png`, `v35-mobile-drawer.png` and `v35-mobile-picker.png`. These are not pixel-diff certification. The original Attio extraction viewport was 1224 × 659; gallery desktop captures use the browser's current default viewport. Reference screenshots were inspected during the earlier live study but were not saved into this pack; the reference tab became unavailable to automation when a local comparison capture was attempted. Measured observations are retained in `reference-spec.md`.

## Limits and review

The native attachment file chooser was not exercised. Gallery attachments are local metadata only; existing production upload tests remain passing. No screen-reader session or comprehensive browser/device matrix was run.

Production component adapters, live Telnyx, actual records/drafts and acquisition operation under the new layer are later work. The operational CRM still uses its original components. Adopted controls are not claimed as exact Attio measurements, and no private Attio source was downloaded.

On the normal CRM server, sign in and visit `/component-gallery`. The port-3210 review preview uses isolated QA storage and fictional credentials cached in the review browser; it is not the operational CRM. Refresh resets all examples and unsent text. Review the gallery before production integration.
