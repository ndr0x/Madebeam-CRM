# Reload startup and Lists icon

The original page renders its baseline repeatedly while later component adapters load. Those intermediate renders could paint before the approved styles and controls were installed.

The authenticated app now starts inert and visually hidden, with an early critical loading surface. It waits for DOM/styles, explicit Lists/component/production script readiness and ABC Diatype readiness, then performs the final render before revealing the UI. Missing assets or a 20-second startup timeout show a reload action and keep the partial legacy UI hidden. Existing inline stylesheet hashes remain unchanged.

The Lists destination and semantic library icons use the supplied scroll/document SVG paths, locally embedded at the established 16px control size with the supplied 1.5px stroke. Table/list view-control icons are unchanged.

Validation: 162 regression tests passed (`qa/startup-v38-regression.log`); Sites bundle built (`qa/startup-v38-sites-build.log`); private preview served HTML, boot JS/CSS and the updated Lists asset with HTTP 200. Startup tests exercise delayed module/font readiness, a single reveal, asset failure, timeout recovery, and preservation of original styles. A fresh visual browser recheck remains blocked by the recurring browser-runtime initialization failure.

Sites was checked directly: the live project remains version 17 at `https://crm.madebeam.com`. Neither `RESEND_API_KEY` nor `RESEND_FROM_EMAIL` is configured. No publication or production environment changes were made. Backend implementation/testing is local; production owner setup, delivery verification and cutover remain outstanding.
