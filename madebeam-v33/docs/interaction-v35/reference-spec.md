# Madebeam interaction system V3.5

Status: **gallery reviewed and V3.3 source integration enabled**. See `integration.md` for actual verification and limitations. The internal V3.5 component name does not change the CRM baseline version.

Review refinement: all gallery glyphs now use the locally bundled official [Iconoir](https://iconoir.com/) SVG subset with `stroke-width="2"`, except the retained company-picker and board glyphs. `ICONOIR-LICENSE.txt` carries the MIT notice. Composer attachment and emoji use Iconoir `attachment` and `emoji`; the deal value uses `lot-of-cash`, whose five paths match the user-supplied SVG. The native time input is replaced with the shared custom time picker below.

## Source map and boundaries

Primary component reference: the authenticated Attio app, inspected on 31 October 2026 at a 1224 × 659 CSS-pixel viewport. Surfaces: Notes, Companies, Tasks, search/quick actions, company/deal records and the existing Kanban view. DOM, computed styles, geometry, keyboard-visible state and screenshots supplied evidence. No reference records were edited, moved or deleted. A blank task form was inspected and cancelled.

Madebeam is the source of truth for ABC Diatype, the 14/16/18/20/22 type scale, 400/500/600 weights, existing semantic accents, record content and acquisition behavior. The current application is native HTML/CSS/JavaScript; no framework or dependency was added.

`Computed` means read from computed CSS; `Measured` means bounding-box geometry; `Adopted` means a deliberate Madebeam rule. Gallery family labels identify their main reference evidence, not a claim that every state or dimension was observed in Attio.

## Literal observations and adopted rules

| Surface | Reference observation | Provenance | Madebeam implementation |
|---|---|---|---|
| Notes primary toolbar button | approximately 28px high, radius 8px, padding 4px 8px 4px 6px, icon gap 6px | Measured / Computed | 28px compact controls, 4px 8px standard padding, 6px icon gap |
| Button text | Inter 14px / 20px, weight 500 on inner label | Computed | ABC Diatype 14px / 20px, weight 500 |
| Toolbar/tab selection | pale inset perimeter, quiet neutral surface | Computed | inset 1px neutral outline; existing blue for explicit pressed/filter states |
| Notes sort menu | width 230px; outer radius 12px; padding 4px; rows approximately 32px with 8px radius and 6px 8px padding | Measured / Computed | 240px default menu; content-specific widths; same padding/radii/density |
| Menu elevation | `0 0 0 1px rgba(28,40,64,.04), 0 4px 8px -4px rgba(28,40,64,.12), 0 4px 12px -2px rgba(24,41,75,.16)` | Computed | same layered neutral shadow |
| Checkbox | 16px square, 6px radius, approximately 1px low-opacity border | Measured / Computed | 16px control, radius 6px, native checkbox semantics and mixed state |
| Switch | 24 × 16px, 12px white knob | Measured / Computed | same geometry; Madebeam blue enabled state |
| Record picker | width 350px, search row approximately 36px, plain input 14px / 20px, subtle bottom divider | Measured / Computed | 350px desired width, clamped to usable viewport; local asynchronous demo source |
| Date picker | width 268px; padding 16px; radius 12px; same menu elevation; Monday-first calendar and quick dates | Measured / Computed | same shell; explicit ISO date entry with Enter; native button/grid keyboard behavior |
| Floating note/command shells | radius 16px, 3px translucent shell, layered large shadow; command width approximately 748px | Measured / Computed | same shell/elevation; command 748px; form 560px; confirmation 440px, all viewport-clamped |
| Floating shell elevation | `0 8px 28px -6px rgba(28,40,64,.12), 0 18px 88px -4px rgba(28,40,64,.16), 0 0 1px rgba(28,40,64,.16)` | Computed | same shadow; neutral modal dimming is adopted |
| Record overlay | fills main content beside sidebar, approximately 949 × 659px; radius 0; no floating shadow | Measured / Computed | existing full-record page structure remains; narrow 480px contextual drawer is an adopted variant |
| Kanban card | approximately 246 × 174px; radius 12px; white; `0 0 0 1px rgba(0,0,0,.06)` | Measured / Computed | same surface language; card height follows actual content; stage colors remain bright |
| Motion | toolbar transition 200ms for background/color/shadow | Computed | adopted 160ms controls; no entrance choreography; reduced motion removes transitions/spinner animation |

No destructive confirmation, detailed time-zone scheduling UI or tooltip dimensions were measured. Their gallery treatment is **Adopted**, not exact extraction. The current plain-text note toolbar is also adapted; rich-document editing is excluded.

## Component contracts

| Family | Native contract and state behavior |
|---|---|
| Buttons / links | semantic button or anchor; primary, secondary, ghost, icon, destructive; focus/hover/press/disabled/busy states; label required for icon-only controls |
| Tabs / segments | tablist/tab/tabpanel, selected state, roving tabindex, arrows/Home/End, disabled tab skipped |
| Selection / toggles | native checkbox supports mixed state; switch exposes `aria-checked`; label and Space activation |
| Dropdowns | shared menu surface; arrows/Home/End/typeahead; Enter selection; disabled items skipped; Tab dismisses; focus returns |
| Record pickers | host `source(query,{signal})` returns `{id,label,description,disabled?}[]`; cancellable, stale results discarded; active descendant; loading/empty/error/retry; host selection callback |
| Date pickers | `YYYY-MM-DD` in/out; Monday-first grid, arrow/day/week navigation, PageUp/Down, direct ISO entry with Enter, validation, optional clear |
| Time / scheduling | `openTimePicker` uses the shared 268px popover, 15-minute suggestions, AM/PM and 24-hour entry with arbitrary exact minutes; Enter/click commits, Escape/Tab dismisses; invalid entry stays open with an error. Host owns stored UTC instant and IANA zone; wall-time conversion rejects DST gaps and returns both repeated occurrences; explicit occurrence selection; no silent timestamp reinterpretation |
| Search / command | combobox/listbox; Ctrl/Cmd K, search, empty state, arrows/Home/End/Enter; no mutation on typing |
| Filters / sorting | local demo state; nested attribute menus; clear action; sorting never changes record identity |
| View / columns | checked visibility, required Company field, up/down order controls, narrow-screen wrapping |
| Context menus | shared overlay manager; mouse and Shift F10/context key; nested Right/Left navigation; Escape closes one layer; leaf selection closes the menu chain |
| Tooltips | hover/focus after adopted 350ms delay; role tooltip and described-by; no focus transfer; closes on blur/leave/Escape |
| Forms | shared modal shell; labeled fields, visible validation, explicit submit/cancel; save callbacks remain host-owned |
| Confirmations | alertdialog; precise consequence; initial focus Cancel; explicit destructive action; demo affects only reversible fictional state |
| Drawers | 480px maximum, full width when narrower; fixed header/footer, internal body scrolling; nested overlays; focus containment and return |
| Bulk actions | exact selected IDs; select-all/mixed/clear; contextual toolbar; no invented records or hidden selection changes |
| Kanban | pointer drag and equivalent move menu share one request handler; cancellation/rejection leaves stage intact; gallery mock requires evidence; production uses existing server validation |
| Composers | plain text; explicit save; unsent text survives other gallery interactions but not page reload; mention/emoji/text insertion; 1MB allowed-type attachment metadata only, no upload |
| Disclosures | native details/summary; Enter/Space; expanded state; no acquisition side effects |

Every card has an inert visual state laboratory. It is a style reference, not a substitute for the live interaction above it. The laboratory excludes states that do not apply to tooltips/disclosures. Actual loading/empty/error/retry are available through the record-picker scenario menu, and validation is exercised in forms, dates, scheduling and board moves.

## Interfaces, isolation and compatibility

- New authenticated GET `/component-gallery` plus four allowlisted shared/gallery asset URLs. No business API or schema change.
- `OverlayManager.open/close` owns positioning, stack, focus, background inertness, scroll locking, collision handling and restoration. Nested popovers stay usable inside a modal; only the top layer dismisses on Escape.
- `openMenu`, `openPicker`, `openDatePicker`, `openTimePicker`, `parseClockTime`, `formatClockTime`, `bindTabs`, `bindTooltips`, `icon`, and pure date/time functions are exported. Host callbacks commit selections; the shared module does not know CRM records or endpoints.
- Both new scripts avoid network and storage APIs. Gallery HTML has no CRM bootstrap. Response CSP sets `connect-src 'none'`, `form-action 'none'`, self-only scripts, and blocks frames/objects. Inline styles are allowed for measured overlay positions; inline scripts are not allowed.
- Everything is opt-in under `.mb35` and `m35-` classes. Existing stylesheet and inline-style hashes remain unchanged. The production index does not load this layer yet.
- Only private installed ABC Diatype is requested. No Attio source, customer data, licensed font, proprietary icon sprite or authenticated bundle is copied into the project.

## Responsive and accessibility rules

At 1050px the gallery becomes one column. At 700px its navigation becomes a horizontal row. Overlay desired widths are clamped to the document's usable viewport with 12px margins, including scrollbars; placement flips above when needed. Kanban scrolls horizontally inside its frame. Dialogs scroll internally, long drawer content cannot compress tabs, and body scrolling is locked while a modal is open.

Keep semantic controls and visible focus rings. Disabled items cannot commit. Escape does not discard a different lower layer. Close/select returns focus to the invoking control where it still exists; hosts must provide a replacement focus target if a committed action removes its trigger.

## Review and rollout

Review the gallery before production integration. The subsequent order is shared controls/overlays → Records/toolbars/bulk → composers/scheduling → calling/cadence → opportunities/Kanban. Preserve current data/event hooks, explicit saves, authoritative revenue transitions and callback timestamps. Do not add a second active event path beside a legacy handler. Actual API callback adapters and full production-flow regression are later work, not implied by this gallery.

See `verification.md` for automated and observed browser evidence, including limitations. No visual approval has been recorded yet.
