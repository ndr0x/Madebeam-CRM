# Release and recovery procedure

The existing Sites project is `appgprj_6add27d562c08191ac12bae5235ac0ef`, with domain `crm.madebeam.com`. Preserve its project ID, audience, D1 binding `DB`, and R2 binding `BUCKET`.

## Local work

Current source: `madebeam-crm-v33`. Hosting checkout: sibling `beam-crm`, with current files staged under `madebeam-v33`. The older source stays available for reference.

1. From current source run `npm ci`, `npm run build:hosted-runtime`, source checks, and the full regression suite. Tests should use an isolated temp directory on the workspace drive.
2. Run `npm run stage:sites`; this checks the exact Site ID, copies only current application/business/production files, excludes local databases/credentials/font files, and appends additive migration entries. It refuses to rewrite an existing migration with differing contents.
3. From the hosting checkout run `npm run build`. Do not publish a build made from a different staged source state.
4. Use the Sites source helper and a fresh repo credential to prepare/push/package the exact reviewed source; preserve its returned commit SHA and archive. No secrets belong in that archive.

## Cutover

The operator chose a clean workspace. Do not import preview/QA records or mutate old legacy tables. Before publication, export the existing hosted D1 database and copy the entire R2 prefix to a protected recovery location using the supported Site/Cloudflare storage controls. Record the snapshot time and old version ID. Retain the original local databases as independent recovery evidence.

Configure the verified Resend sender/key. Generate the auth secret and bootstrap token in secure session memory and install them as runtime secrets using native Sites tools. Do not create a password for the operator. Confirm that migrations are additive and the prefixed tables have no unintended records.

Publish the saved exact build through Sites. From a trusted service context call `POST /api/admin/bootstrap` with its server-only bootstrap token; it can create only the configured owner. Verify the email reaches `nordin@madebeam.com`. The owner follows the single-use setup link and enters their own password. Remove the bootstrap token after setup. No public signup endpoint is exposed.

Upload the licensed WOFF2 using an authenticated owner/admin session to `POST /api/admin/brand-font` with raw font bytes. Verify font loading, cookies, login/logout, team access, JSON/file downloads, origin checks, and persistence across a new browser session. Never enable calling by copying old provider settings. Configure and test only the intended provider account.

## Backups

`GET /api/backup` is authenticated and admin-only. It exports canonical namespaces, call/provider history and drafts, plus a private-file manifest. It intentionally omits auth credentials and file bytes. A complete recovery therefore also requires a hosted D1 backup (including auth/member tables) and R2 objects under `v33/`, including the brand asset. Large namespace chunks must be restored together with their manifest rows and revisions. Import-preview CSV objects are transient; missing preview files require a new upload rather than inferred matches. Protect those backups as sensitive workspace data.

Do not use the old local-only JSON restore script as a hosted full restore. Restore a compatible D1 snapshot and its matching R2 objects together, while writes are paused. Check revisions, memberships, list references, call IDs, file IDs, active-call state and recovery notices before reopening access. Retain snapshots after validation; do not substitute another person for a missing identity.

## Rollback

Pause writes/enter maintenance before any rollback. Returning to an older frontend is safe only if its APIs and schema remain compatible with the current stored state. Do not switch back to the legacy public/identity-header runtime after new data has been written. Prefer repairing the secured release forward. For a full rollback, restore a verified matching D1/R2 snapshot and a secured compatible release together; verify owner access and call recovery before enabling writes.

Keep `crm.madebeam.com` on the existing Site. No DNS change is required for this plan. Actual production email, HTTPS behavior, media lookup, audio, microphone and external booking delivery are separately recorded integration results, not inferred from configuration booleans.
