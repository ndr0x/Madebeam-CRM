# Production release verification — 2026-11-02

The current CRM is published to the existing Sites project at `crm.madebeam.com`. The approved clean start excludes all 20 localhost technology-company fixtures. No legacy records were imported.

## Verified

- Resend credentials are stored as Sites secrets. The account-email check was accepted by Resend and receipt was confirmed by the owner.
- Owner setup invitation completed; `nordin@madebeam.com` has an active owner membership. The owner chose their own password. The one-time bootstrap token was removed from Sites and the environment change deployed.
- HTTPS login renders on the custom domain. Unauthenticated CRM pages redirect to login; private APIs, downloads, media, and legacy APIs reject unauthenticated requests.
- Licensed ABC Diatype was uploaded through the authenticated administrator route to R2. Its production URL returns a valid 302,504-byte WOFF2 file. The font is excluded from source archives.
- Current source checks pass. All 165 regression tests pass. The isolated Sites release builds successfully.
- Browser review exercised startup gating, Lists menus/import layout, Settings, narrow-screen containment, calling setup, Escape dismissal and focus restoration. A rerender-related focus-return failure was fixed and rechecked.
- Production reload exposed an epoch race. GET requests now retry a bounded number of times on a competing workspace update. Each SQL read still validates its snapshot; atomic writes still reject stale revisions. Finishing a request no longer reports a successful committed save as failed merely because another writer committed afterward. Regression tests cover both cases.

## Data and recovery evidence

The pre-cutover snapshot is retained locally in `qa/pre-cutover-v17-snapshot.json`. The four legacy user tables were empty. Version 17 had no R2 binding. The prior published source and archive are retained by Sites. The release uses only the existing initial legacy migration and the additive `mbv33_` migrations; unrelated unfinished legacy migrations were excluded.

The release was prepared in an isolated checkout under `qa/sites-release`, preserving unrelated edits in the older `beam-crm` checkout. Runtime secrets and local databases were excluded. Use the full D1/R2 recovery procedure in RELEASE-AND-RECOVERY.md once production data is present; a record export alone does not include authentication tables or file bytes.

## Remaining operational checks

Live Telnyx audio, microphone permissions, carrier delivery, real LinkedIn photo availability and external booking delivery are separate integration checks. Telnyx has not been configured or tested by this release. No live calls, LinkedIn messages or sales emails were initiated. Authentication delivery was tested with the owner's account only; no additional real teammate invitations were sent.

Existing moderate dependency advisories remain documented in the implementation report. This release does not claim that every external integration or a complete disaster-recovery restore has been verified in production.
