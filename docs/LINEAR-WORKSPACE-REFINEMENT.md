# Linear workspace refinement — 26 October 2026

The existing Madebeam CRM, Site, operational workflows, approved SVG geometry, logo size, browser-local records, and Telnyx power-calling backend are retained. No customer data was imported from another service.

## Reference evidence

- Previously captured authenticated Linear screenshot: `../reference/linear-issues.png` in the parent CRM workspace.
- Previously extracted Linear stylesheet and browser asset inventory: `linear-observed.css` and `linear-assets.json` in that same reference directory.
- Public reference modules identified by the saved inventory: `https://static.linear.app/client/assets/startup-entry.BE06AaNu.js` and `https://static.linear.app/client/assets/startup-root.CoJ0UYtf.js`.
- Linear's current design explanation: https://linear.app/now/behind-the-latest-design-refresh

Browser and desktop tools both failed to initialize with Windows kernel asset path error 3. The current signed-in Linear tab could not be reinspected in this turn. The public reference modules were read as design evidence; they are not bundled with Madebeam.

## Applied system

The sidebar uses compact 30px navigation rows, 13px labels, 14px icons, muted inactive text, neutral selections, workspace/call-list groups, a compact workspace switcher, search/create controls, and the existing 22.4×20px symbol. Active links retain the same font weight. Touch sizing remains larger.

The captured Linear theme factory defines low, medium, and high shadows separately for light/dark surfaces. Those geometric stacks and normal-contrast black alpha values are used as shared tokens. Light medium: `0 6px 18px / .02`, `0 3px 9px / .04`, `0 1px 1px / .04`; dark medium: `0 3px 8px / .125`, `0 2px 5px / .125`, `0 1px 1px / .125`. Menus use medium elevation and dialogs/drawers use high elevation. The existing vivid semantic colors and blue CTA are preserved.

Feedback follows the extracted 80–100ms control transitions and 250ms surface timing. Menus, drawers, navigation, and charts use short opacity/transform motion with reduced-motion support. No animation drives calling state or data changes.

## Overview and Accounts

`#/overview` adds period-based won deal value, the current open pipeline, separate live/simulated call outcomes, and customer accounts. Charts animate and allow revenue-bucket drill-down. Revenue means saved won deal value, not cash receipts or recurring revenue. Calls are grouped using the workspace timezone. No targets, growth percentages, or retention claims are invented.

`#/accounts` contains explicit customers and companies with won deals, once per company. Closed and Retained tabs, search, sorting, editable relationship, optional customer/renewal dates, related people/deals, and a responsive inspector are functional. Retained status is explicit; multiple won deals do not infer retention.

Existing Companies remain under Contacts. Today's agenda remains at `#/home` under Activity. Existing calling, tasks, calendar, sequences, deals, analytics, settings, imports/exports, and hash routes remain accessible. Accounts and Overview can optionally be selected as the start page; the user's existing start-page preference is preserved.

Optional customer lifecycle fields survive backup/restore, while old backups remain valid. No server schema, telephony configuration, or public voice API changes are included.

## Verification scope

Existing regressions plus data/render and isolated DOM interaction tests cover the added workflows, both theme preferences, narrow inspector behavior, keyboard tabs, and call/note continuity. DOM integration tests do not establish pixel fidelity or actual browser animation smoothness. The production build and served assets are checked separately. Live visual QA and screenshots remain unverified because browser inspection is unavailable.
