# Madebeam V3.3 — acquisition orchestration upgrade

**Reviewed component integration:** The CRM remains V3.3 and now loads the reviewed shared interaction layer: black primary buttons, local Iconoir glyphs at stroke 2, and common picker/overlay behavior. See [integration and verification](docs/interaction-v35/integration.md). `/component-gallery` remains an authenticated, fictional in-memory reference that cannot call CRM APIs.

Continue the existing app from this directory. Start with [the operating guide](OPERATING-GUIDE.md), [preservation and migration notes](MIGRATIONS.md), [verification and external boundaries](VERIFICATION-V34.md), and [the architecture audit](IMPLEMENTATION.md).

Calling + human-led LinkedIn is the default motion. Email is only a recorded buyer request. New defaults are a $1,200 one-time pilot and a separate $5,000/month retainer; historical negotiated amounts are retained. The existing design system and private credential/font architecture are preserved.

On Windows, run `npm.cmd ci`, `npm.cmd run build:telnyx`, `npm.cmd run check`, then `npm.cmd start`. Local tests and synthetic provider events do not certify live audio or public hosting. Keep the live data directory/private login/font outside Git.

The original V3.3 documentation below is preserved for history. Where it describes default cold email, immediate qualification from a disposition, date-only buyer promises or older migration behavior, the guides above supersede it.

---

> **V2.9 Kanban styling:** Removed the blank-lane divider lines and added distinct colored stage labels across Qualified, Discovery call, Preview, Pilot, Retainer, Won and Lost. No pipeline behavior changes. See `KANBAN_V2_9_COLORS.md`.

# Madebeam CRM V2.4: Revenue operating foundation

This release adds a real backend-owned tiered multichannel cadence engine to the existing CRM. **No real call, email, or LinkedIn message is initiated automatically.** The daily workboard schedules one next action per enrolled company and records buyer evidence, commitments, pilots, and retainers.

Read `REVENUE_OPERATING_SYSTEM_V2_4.md` for the operator workflow, tested scenario, and limitations. The original V2.3 interface, private credentials and SQLite data path remain compatible. New database storage uses an additional `cadences` namespace and is included in JSON backup and restore.

Quick checks: `npm test` and `npm run scenario`. Open the running CRM > **Inbox & cadences > Cadences** to enroll real US agency companies and work the queue. **Prepare due calls** builds a calling batch from eligible scheduled phone touches without creating fictional prospects.

---

> **V2.3 record composer update:** Custom date, time and select pickers; redesigned Log Call and draft Email cards; compact Note editor; matching Task date entry. See `RECORD_COMPOSERS_V2_3_CHANGELOG.md`.

> **V2.1 search polish:** Single-frame search control, clear action, and verified Companies/People filtering. See `SEARCH_V2_1_CHANGELOG.md`.

> **V1.5 Companies polish:** Rows stay white on hover; selected records alone receive a pale blue fill. The Accounts module is now labeled Companies. Domain-driven favicons replace generated company badges wherever the shared company-logo component is used, with initials fallback. See `COMPANIES_V1_5_CHANGELOG.md`.

> V1.4: Reference-led Accounts and Contacts visual correction. See `ACCOUNTS_CONTACTS_V1_4_CHANGELOG.md`.

> **V1.2 Call-desk layout:** Removed the duplicate Call-desk page bar, aligned the three-dot menu directly beside Book in the conversation header, fixed clipping of the four prospect pills, and retained batch selection and creation in the prospect pane. See [CALL_DESK_V1_2_CHANGELOG.md](CALL_DESK_V1_2_CHANGELOG.md).

> **V1.0 Call-desk polish:** Compact inset prospect rows, neutral grey pills, independent filters, compact three-dot settings, and five isolated CEO sample profiles. See [CALL_DESK_V1_0_CHANGELOG.md](CALL_DESK_V1_0_CHANGELOG.md). Portraits load from public HTTPS sources when online. Demo examples cannot be dialed and are not saved into the CRM database.

> **V0.9:** Universal Linear/Quo-inspired application shell. See [UNIVERSAL_SHELL_V0_9_CHANGELOG.md](UNIVERSAL_SHELL_V0_9_CHANGELOG.md). All existing backend routes and workflows are carried over from V0.8.

## V0.8 Call-desk update

This release reorganizes the Call-desk without changing the existing backend. The conversation workspace now has a prospect list, activity/context/notes tabs, and a prospect profile with inline note-taking and task creation. Settings are accessible from the three-dot menu. The call dock can be dragged. The middle calendar action can open Cal.com or Calendly after you supply the public scheduling link. See `CALL_DESK_V0_8_CHANGELOG.md` for exact scope and limitations.

# v0.5 navigation polish

The fixed collapsed sidebar now uses 16px black icons and 10px hover labels. The global header remains removed. Functionality and backend remain unchanged. See `UI_SHELL_CHANGELOG.md`.

# Madebeam CRM V2.5, Functional Backend + Telnyx Foundation

This **V0.3 operational baseline** builds on the user-provided **Madebeam CRM V2.5** HTML prototype. The original stylesheet blocks are byte-for-byte unchanged. The existing screen markup, navigation and UI controls remain in place. The changes are confined to app integration logic, safe production text, and a small bootstrapping script.

## What works in this first build

- Password-protected CRM web server (HTTP Basic; **HTTPS required** in production).
- Persistent SQLite database using Node 22's built-in `node:sqlite` module. WAL is enabled.
- Server-to-browser bootstrapping of the original CRM's **core**, **operations**, and **record details** stores. A new database starts with **no fictional companies, contacts, calls or revenue**. An empty `Prospecting` batch exists to receive imports.
- Existing record creation, CSV import, tasks, opportunities, activation, account detail and routing flows now write to the backend through a version-checked API. The browser no longer uses `localStorage` as the system of record.
- Download a **full JSON database backup** from Settings or `GET /api/backup`, including workspace data, call attempts, and audit records. Restore offline with `npm run restore`.
- Real Telnyx browser-calling integration implementation (not live-certified): short-lived JWT issued server-side, browser microphone audio, number selection, outbound call, mute, hangup, call-state updates, and real call attempt/disposition ledger.
- Progressive queue only: **one call at a time** and a required outcome before the next. No automated or parallel calls. Browser Call button places a call **only when Telnyx is configured**.
- Backend call guards: existing saved contact number only, account/contact DNC suppression, prior DNC disposition, configured +1-only dialing, one open call at a time, and maximum voice attempts per contact over a rolling 30-day window.
- No simulated calling or generated agencies in the live account database. Demo simulation controls are disabled.

## Functionality-first improvements in this baseline

- Automatic, idempotent linking of buyer commitments, active opportunities, and open routing touches into the existing Activity and command-center queues, with no interface redesign.
- Real 22-business-day cycle reporting in the frontend. Closed-won opportunities now capture the actual `closedAt` date.
- Server operational projection at `GET /api/overview`, containing the unified workboard and cycle metrics.
- Durable attempt ledger inspection at `GET /api/calls` and `GET /api/calls/active`.
- Call disposition now retains qualification flag and callback date so it can recover interrupted browser workflows; lost events are reconciled on the next page load without duplicate counting.
- An offline, transactional restore command for v2 JSON backups. Backups now include attempts and audit history.
- Business-rule tests and a browser smoke test on the preserved markup, in addition to backend integration tests. See `OPERATIONAL_HANDOFF.md` for the operating workflow and release checklist.

## Local start

Requirements: Node.js **22.13 or newer** (tested with 22.16), an internet connection for the SDK package installation, and a Telnyx account **only when you want to place real calls**.

1. Download your **separate private credentials file** once. Do not place it in a public repository or share it with anyone.
2. From the CRM project folder run `npm run credentials:install -- "PATH_TO_PRIVATE_CREDENTIALS_FILE"`. This securely installs it to your operating system user profile (`~/.madebeam-crm/credentials.env`; on Windows, `%USERPROFILE%\.madebeam-crm\credentials.env`). If the same credentials already exist, it does not overwrite them.
3. Optionally copy `.env.example` to `.env` to configure port, local database path and Telnyx. **Do not copy the login into this per-version file.**
4. Run `npm install` and `npm run build:telnyx` to compile the optional browser SDK; live calling still needs a real Telnyx account.
5. Run `npm run dev`.
6. Open `http://localhost:3100/` in Chrome or Edge and enter the stable username and password when prompted.
7. Import **real** accounts and contacts through the CSV importer.

**Future project ZIPs:** keep the private credentials file where the installer placed it. Every compatible CRM version automatically reads the same login from your user profile. No credential is bundled into version ZIPs, and extracting a new release does not reset or rotate the password. Your SQLite data is **separate** from this login and must also be backed up and migrated when moving versions.

**Deployment:** On Sites or another cloud host, set `CRM_USERNAME` and `CRM_PASSWORD` as protected environment variables. Hosted environments cannot automatically read the private file stored on your local computer. For live use, HTTPS and stronger session handling are required; HTTP Basic is suitable only for initial private/local development.

**No phone calls are placed until the Telnyx environment variables are populated.** You can develop and use the database-backed CRM before configuring Telnyx. The SDK is lazy-loaded when you place a live call.

### Telnyx configuration

In Telnyx Portal:

1. Create a **SIP Credential** connection with an **outbound voice profile** authorized for your destination countries.
2. Create a **telephony credential** under that connection. Record its telephony-credential ID (not the SIP password).
3. Set up a valid, owned outbound caller ID. Ensure your account is permitted to call your selected destinations.
4. Put the Telnyx API v2 key in `.env` as `TELNYX_API_KEY`, the credential ID as `TELNYX_TELEPHONY_CREDENTIAL_ID`, and the caller number as `TELNYX_CALLER_ID=+1XXXXXXXXXX`.
5. Restart the backend. Use `GET /api/telephony/config` to confirm `configured:true` (the secret key will not be returned).
6. With a real US contact selected, press **Call**, grant microphone access, and confirm the audio path. **Run the first live test using a number you control and are authorized to call.**

The server creates a temporary JWT using `POST /v2/telephony_credentials/:id/token`; the API key is never sent to the browser. Browser calling uses the documented TelnyxRTC `newCall({destinationNumber,callerNumber})` API. The SDK bundle is built from `@telnyx/webrtc` and is **not included** in this archive because third-party packages could not be downloaded in the build environment.

## Data model and APIs

The current frontend is still a single-file application with several legacy data stores. To preserve the interface and behavior, the integration uses backend workspace snapshots rather than rewriting all existing forms at once. This is a first integration slice, **not yet a fully normalized CRM database**.

| Endpoint | Purpose |
|---|---|
| `GET /` | Serve unchanged CRM interface with authenticated server bootstrap |
| `GET /api/workspace/{core,ops,records}` | Read store and revision |
| `PUT /api/workspace/{core,ops,records}` | Save store, reject conflicting revision |
| `GET /api/backup` | Download all three stores, call attempt ledger, and audit history |
| `GET /api/overview` | Authoritative next-action workboard and 22-workday metrics |
| `GET /api/calls` | Inspect recent recorded call attempts and dispositions |
| `GET /api/calls/active` | Inspect open/incomplete attempts |
| `POST /api/calls/:id/cancel` | Cancel a prepared, not-yet-dialing attempt |
| `GET /api/telephony/config` | Check configuration, without revealing secrets |
| `GET /api/telephony/token` | Acquire short-lived Telnyx WebRTC token |
| `POST /api/calls/prepare` | Validate contact and suppression, create one call attempt |
| `POST /api/calls/:id/status` | Store browser-reported call lifecycle |
| `POST /api/calls/:id/disposition` | Store a final operator disposition |

SQLite tables: `workspace_stores`, `call_attempts`, `audit_log`. Call attempts now also retain qualification and follow-up due dates. Full recovery instructions are in `OPERATIONAL_HANDOFF.md`.

**Call status caveat:** Call lifecycle is currently reported by the browser SDK. It is not independently verified against Telnyx carrier events or call-detail records. Carrier reconciliation and signed webhooks should be implemented before treating attempt reporting as billing-grade.

## Security and scope

- Password authentication protects the app and APIs. On a publicly accessible deployment, terminate TLS/HTTPS and preferably use a proper reverse proxy with rate limiting and stronger session management. Never expose this server over unencrypted HTTP.
- Store passwords only in the private operator profile file or hosted environment secrets. Never commit them to Git, source ZIPs, client code, or a public `.env`.
- Keep `data/madebeam.sqlite` and its WAL/SHM files in a durable disk volume with restricted access, automated encrypted backups, and tested restoration. The built-in JSON backup is **not encrypted** and must be handled securely.
- The UI is built for a single founder/operator. Multiuser authorization and record-level permissions are not provided.
- US telemarketing compliance is **not fully automated**. The operator must verify local calling windows, do-not-call obligations, number ownership, and applicable federal/state rules. An account with no verified timezone should not be dialed until its calling window is confirmed.
- A browser refresh during a call can leave an attempt marked open. The server prevents parallel calls and blocks a new one until the 45-minute stale-call window passes. Call recovery and carrier reconciliation still need work.
- Recording, transcript capture, predictive dialing, background autodialing, webhook signature validation, and carrier-billing reconciliation are not included.
- The server supports an initial Node + SQLite runtime. **It does not deploy unchanged to Sites/D1.** Porting the small backend storage/API adapter to Sites' runtime and D1 is a separate deployment step. Preserve the existing frontend and route contracts when doing so.
- This is not a live Telnyx connectivity certification; no provider credentials were available in the build environment, and the SDK package could not be installed there.

## Next implementation tasks

The next pass should normalize contacts and opportunities into relational tables, add provider-confirmed call detail events and webhook reconciliation, implement cross-session write merging, and build a verified Sites/D1 deployment adapter. The existing UI can remain intact through those changes.

## Tests

Run `npm test`. This tests authentication, first-run empty datasets, persistence, optimistic write conflicts, origin checks, JSON backups, disabled telephony, linked task and workboard rules, callback recovery, and date-correct cycle reporting. The supplied HTML and runtime JavaScript also pass JS syntax checks. Browser audio and actual PSTN calls require hands-on tests with Telnyx credentials.

## Calendar update V0.6

The Calendar now has a full-width month grid with a `+` action for every date, contextual activity creation, priority colors and iconography (High, Normal, Low), and a day agenda with editing and completion actions. Existing tasks without explicit priority default visually to Normal. It uses the same tasks and SQLite persistence as the rest of the CRM. See `CALENDAR_V0_6_CHANGELOG.md` for behavior and limitations.

## Calendar V0.7 styling

The day + action is hover-revealed on desktop and always accessible by keyboard focus. Touch devices retain a visible action. Priority accents use clear red, amber, and blue. See `CALENDAR_V0_7_CHANGELOG.md` for details.

## Call-desk V1.1 polish

Color-coded and 12px Call-desk prospect filters, separate dialing settings, direct Book access next to the Demo pill, and a shared Activity task composer for preview tasks. Example tasks are strictly in-memory and never become real CRM tasks. See `CALL_DESK_V1_1_CHANGELOG.md` for details.

## V1.3 Accounts and Contacts

The Accounts workspace now includes a tighter table, operational columns, contextual stage pickers and a detailed full-width contact record. The company's existing record experience is preserved. See `ACCOUNTS_CONTACTS_V1_3_CHANGELOG.md` for the complete notes and testing details.

## V1.6 finishing details

Stage selector chevrons now sit inside colored pills, and the last row has the table closing separator. See `COMPANIES_V1_6_CHANGELOG.md`. Keep your existing `data` folder and private `~/.madebeam-crm/credentials.env` across upgrades.

## V1.7 table divider fix

Companies and People now have a clearly visible single-pixel bottom rule directly below the final record row. No data migrations or credential changes. See `COMPANIES_V1_7_CHANGELOG.md`.

## V1.8: Consistent table bottom divider

The Companies and People table bottom line now uses the exact same 1px #ededee color as internal row dividers without double borders. No data migrations.


## People headshots (V1.9)

A person's LinkedIn **profile URL** is stored as their matching identifier, not as a direct image URL.
LinkedIn does not permit arbitrary profile-photo retrieval by third-party applications using standard public APIs.

**Optional automated lookup:** add `APOLLO_API_KEY` to your local `.env` (never to the HTML or a ZIP). Apollo's People Enrichment endpoint accepts `linkedin_url` and may return `photo_url`. The CRM only accepts a matching LinkedIn profile and a high- or medium-confidence match. This can consume Apollo credits; no Apollo calls occur without a configured key. After saving a new LinkedIn URL, the CRM attempts one lookup; you can retry with the **Headshot** button on the person's record.

**Manual fallback:** use **Edit details > Headshot image URL (optional)** to save a licensed/authorized direct HTTPS image URL. With no image, initials are displayed, never a random person's portrait. Updating the person's LinkedIn URL clears the previous source unless you supply a new image URL. Photos appear in People, contact profiles, linked people, and the Call-desk. A broken remote image falls back to initials.

The backend never exposes the Apollo API key to the browser. The lookup endpoint is protected by the CRM login, matches the requested contact ID against saved records and validates the returned LinkedIn URL. Testing does not make a paid Apollo API call.

## V2.0: Functional record database toolbar

Companies and People now share one working toolbar: **Sort, Filters, Search, Fields, and Views**. Sorting now changes actual record order, filters can be combined, search includes linked company/contact identity, columns are reorderable, and custom views persist in the authenticated `records` namespace. The original application shell, stage selection, row selection, CRM records, and calling workflows remain unchanged. See `TOOLBAR_V2_0_CHANGELOG.md` for all interactions and testing notes.

## V2.2 records update
The Companies and People tables now have continuous matching table boundaries, independent checkbox selection and a bulk Delete workflow with confirmation. Deleting a company also deletes its primary contacts and linked CRM tasks, activations and opportunities. Historical call/audit logs remain stored. See `PEOPLE_COMPANIES_V2_2_CHANGELOG.md` for the exact behavior and tests. Preserve your current database folder when upgrading.

## V2.5 revenue engine

See [REVENUE_ENGINE_V2_5.md](./REVENUE_ENGINE_V2_5.md) for the current workflow, automatic batch compilation, buyer-intent routing, pipeline stages, testing and limitations. This document supersedes the manual enrollment instructions in the historical V2.4 guide. Current pilot price: **$1,200**.

## V2.6: Records and operator-selected calling lists

See `RECORDS_AND_PIPELINE_V2_6.md`. Open Records, select Companies or People, create a named calling list and open it in Call-desk. The V2.5 timezone-quota compilation bar has been removed from Call-desk, but automatic follow-up routing remains. The opportunity record header and stage tracker have been compacted. The pilot default remains **$1,200**.

## V2.8: Restored Opportunities Kanban

The Opportunities board uses its original compact layout and Board/Table toggle, with one horizontally scrollable row of current pipeline stages. Dragging a card opens the secure, evidence-aware stage-change dialog; this does not roll back the V2.5 revenue stages or pricing. See `KANBAN_V2_8_RESTORATION.md`.


## V3.0 typography: ABC Diatype Variable

Every CRM UI element now uses ABC Diatype with only Regular (400), Medium (500), and Semibold (600). No Google Fonts request is required. Font files are **not included** in the source ZIP.

To install once on Windows (from the extracted project folder):

```powershell
npm run font:install -- "C:\Users\YOUR_NAME\Downloads\ABCDiatypeVariable-Trial.woff2"
npm run dev
```

The installer stores the font outside the application in `%USERPROFILE%\.madebeam-crm\fonts\abc-diatype-variable.woff2`, so subsequent CRM updates reuse it automatically. Other systems use `~/.madebeam-crm/fonts/abc-diatype-variable.woff2`. For deployment, specify a securely mounted `CRM_FONT_PATH` or configure a licensed asset.

**Licensing:** The user-supplied file identifies itself as an *unlicensed trial*. It is appropriate only for evaluation within the limits of its license. Obtain an appropriate webfont license and production font file before deploying it publicly.

If the font is missing, the browser uses its system fallback; this is intentional, not an embedded or distributed copy of ABC Diatype.

## V3.1 type scale QA

The CRM now uses a five-step scale of **14 / 16 / 18 / 20 / 22px** throughout its HTML and component styles. Screen titles are capped at 22px, and only ABC Diatype weights **400 / 500 / 600** are used. See `TYPOGRAPHY_V3_1_QA_REPORT.md` for the source audit, browser validation and limitations. Keep the privately installed font and your existing CRM `data` directory when upgrading.

## V3.3 — Call-desk note composer

The Example and live Call-desk note writers now share a rounded editor with @mention, file attachment, emoji and the supplied 16px arrow send control. See `NOTE_COMPOSER_V3_3_CHANGELOG.md` for usage, size limits, persistence and QA. Keep your existing `data` folder during upgrades.
