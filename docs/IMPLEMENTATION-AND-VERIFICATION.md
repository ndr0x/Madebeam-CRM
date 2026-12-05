# Production backend audit and release status

Updated 2026-11-02. Production has **not** been replaced.

## Baselines and reuse decisions

The current vanilla-JavaScript CRM remains the UI and business authority. Its Node server originally uses synchronous SQLite, namespace revisions, private local configuration, and one Basic Auth identity. The older `beam-crm` uses a Sites/Vinext/Workers host, D1/R2, Sites identity headers, membership roles, revision-checked records, and best-effort LinkedIn media helpers. Its README contains historical descriptions that are not all current; implementation files were treated as the source of truth.

Reused: the existing Sites project/domain and build integration, D1/R2 capabilities, role/invitation concepts, and public LinkedIn photo validation patterns. Retained: current acquisition, qualification, commercial, Lists, call ledger, and evidence handlers. Not imported: the old sales engine, old records, old provider secrets, legacy billing/number purchasing, calendar integration, or browser-local legacy storage.

Relevant legacy baseline: 32 tests passed. Current baseline before the port: 148 tests passed.

## Implemented

- An async D1 adapter with prefixed `mbv33_` tables, atomic batch writes and a shared epoch compare-and-swap guard. It rejects overlapping stale writes rather than merging them silently. A partial unique index also prevents a second open call.
- Large logical namespaces are stored in bounded D1 chunks, hydrated transparently, and replaced in the same atomic batch as their revision. Unicode boundaries are preserved. CSV preview bodies live in private R2 objects and are removed on successful import/preview pruning; D1 keeps only preview metadata. JSON transport accepts up to 12 MB while the CSV limit remains 5 MB / 5,000 rows.
- A generated async transport port of the existing handlers, not a second hand-maintained sales engine. A source fingerprint regression test requires regeneration when authoritative handlers or the generator change. Local SQLite handlers remain available; both transports now reject preparing a new call while a previous outcome is unresolved.
- Additive production/auth migrations, independently tested against SQLite and the Cloudflare D1 emulator. Existing legacy tables are not dropped or overwritten.
- Better Auth 1.7.15 with a D1 Drizzle adapter, invite-only email/password access, one-time password setup/reset links, secure production cookies, origin protection, persistent auth rate limits, membership checks, role boundaries, logout, and session invalidation on disable.
- Owner bootstrap is restricted to `nordin@madebeam.com`, a one-time bootstrap service token, and an empty owner membership. No production password is supplied or stored in source.
- Native Settings sections and server endpoints for workspace metadata/display time zone, current acquisition policy, Team, integration configuration status, service health, and export. Settings navigation now has the approved icons and a full-height native split layout. Acquisition goals/offers remain the current fixed 22 working days / three retainers / $1,200 pilot / $5,000 retainer. Configurable holiday/offer/target editors were not introduced.
- Private R2 attachments and manual person-photo uploads, validated formats, public LinkedIn profile lookup through Microlink, caching and retry limits, manual precedence, and source-identity invalidation. Company domains continue using the existing favicon helper. Initials remain the fallback. Automatic photo lookup never delays record saving or initiates outreach.
- Authenticated record exports include a private-file manifest. R2 objects must be backed up separately; JSON export alone is not a complete file backup.
- The new login has the supplied centered-card structure, Madebeam mark, ABC Diatype, black primary actions, password recovery/setup states, and no public signup/SSO/magic-link controls.

## Verification evidence

- Full current regression suite: **159 passed, 0 failed**, `qa/production-full-tests-final.log`. This includes the original acquisition suites and new hosted API/storage/auth tests.
- Source validation: **85 source files and 9 inline scripts** at the final recorded check.
- Hosted tests cover owner setup/reset with mocked email, invite-only registration, membership, logout, disabling access, protected pages/downloads, role escalation, stale membership edits, Lists import/live links, D1 rollback/stale requests, private file validation/access/manifest, cached photo lookup/manual precedence, and an exact-person failed-call session with safe retry and no automatic dialing.
- Sites production build passes. Final build log: `qa/production-sites-build-final.log`. Framework source-map warnings remain; no build failure was reported.
- A 5,000-company / 2,387,821-byte CSV was previewed, committed and reopened through the actual built Cloudflare Worker with local D1/R2. Preview took approximately 3.3 seconds and commit 3.7 seconds in that emulator run. The source and test data remain isolated from the review preview and production. Evidence: `qa/production-worker-large-import.json`.
- Actual local Cloudflare Worker build was run with isolated D1/R2 bindings. All 12 available migrations applied locally. Login, private-page protection, the application bootstrap, Lists, membership, and settings returned expected results using a fictional user. This is stronger than Node-only emulation, but does not test live hosted secrets, provider delivery, or production cookies on HTTPS.
- Browser runtime worked after a reset. Desktop login, sign-in, Settings/Team navigation, and 390px containment were inspected; screenshots are saved in `qa/login-v38-{desktop,mobile}.jpg` and `qa/settings-v38-{desktop,mobile}.jpg`. A later browser-runtime initialization attempt failed again. The screenshots are genuine captures, but broader interactive browser sign-off is incomplete.
- Dependency installation originally reported two high advisories. Compatible overrides pin `undici` 7.30.1 and `follow-redirects` 1.16.2; the resulting install audit reports no high/critical advisories and 11 moderate advisories in the inherited hosting tree. The standalone current CRM reports three moderate advisories. No forced downgrades or framework major changes were applied. Remaining moderate advisories require release review, including SDK/build-tool transitive dependencies.
- The built package was checked for the fictional preview login strings; none were found. No real carrier request, email delivery, or LinkedIn sending was performed.

## Approved data decision

The operator explicitly chose to exclude all 20 local technology-company records as test data and start production clean. The inventory and approval are in `migration-inventory.md` and `.json`. Local databases and historical batch identities remain untouched. No legacy or local prospect data has been imported to hosted storage.

## Remaining release prerequisites

1. Operator supplies `RESEND_API_KEY` and a verified `RESEND_FROM_EMAIL` through Site runtime settings. They explicitly said they will add these later. Live invitation/reset delivery is unverified.
2. Generate `BETTER_AUTH_SECRET` and `CRM_BOOTSTRAP_TOKEN` securely at cutover; set `CRM_PUBLIC_ORIGIN=https://crm.madebeam.com`. These values must never be committed, printed, or shipped to the client.
3. Complete the outstanding browser workflows and review the remaining moderate dependency advisories. The intermittent browser runtime is an explicit sign-off limitation.
4. Back up the existing hosted D1/R2 state, publish the exact reviewed build to the existing Site, bootstrap the real owner, verify email receipt, and hand password entry to the owner. Remove the bootstrap token after successful setup.
5. Install the licensed ABC Diatype WOFF2 into the private R2 brand key through authenticated `POST /api/admin/brand-font`; verify the public font route. The font is intentionally absent from source packages. Local previews serve the operator's existing licensed installation.
6. Verify authenticated HTTPS operation and durable cross-session writes at `crm.madebeam.com`. Live Telnyx audio/carrier/microphone and external booking remain separate checks.

The existing live Site and its environment variables were not modified. Source/build preparation is local; no new Site version was published or deployed.
