# Madebeam daily Call-desk workspace

Implemented against the existing V3.3 application; `v36` identifies the additive workspace layer, not a replacement CRM. Original inline stylesheet blocks, existing records, credentials architecture, and authoritative acquisition handlers are retained.

## Experience

- Updated founder preference: Calling list is the default and its current prospect drives the workspace; there is no required separate buyer-selection step. Needs attention remains an optional queue. Recovery, overdue commitments, today’s commitments, buyer decisions, due outreach, and collapsed upcoming work compose the attention view.
- Exact account/contact selection is independent of saved list membership. Inspecting another stakeholder does not rewrite a calling-list entry. Dialing an inspected person requires the matching verified list entry or explicit callback preparation.
- Activity and Account context retain their earlier timeline/brief presentation, alongside LinkedIn and Notes. Next actions live in the buyer task list and Account context commitment row; Add task opens the existing task composer. The separate next-action card is removed. Other stakeholders’ tasks and unassigned account tasks are separately labeled.
- Buyer and opportunity pickers open the existing evidence-gated workflows. Opportunity menu labels use existing semantic stage colors. Discovery remains optional.
- The retained post-call overlay now presents a contextual outcome picker. Routine failed attempts advance selection after authoritative save; meaningful outcomes retain buyer context. There is no auto-dial.
- Callback scheduling uses shared date/time helpers with buyer-local input and an explicit UTC instant choice for repeated DST times. The chosen instant is passed to the existing call disposition endpoint.
- LinkedIn uses the same mounted social form and save handler as buyer review. Profile opening records no touch. Drafts retain their exact buyer scope.
- Review later updates one canonical Qualification task and preserves the intent-review hold. It is not equivalent to closing the drawer.
- On narrower layouts, live queue/profile nodes move into shared overlays and return on close; they are not cloned into duplicate forms. Existing keyboard, overlay, and reduced-motion machinery is reused. No visible focus rings are added.

Build calling list is in the session toolbar beside Connection. The Buyer workspace block and choose-buyer empty state are removed. Existing telephony configuration, suppression, save integrity, and caller identity checks remain authoritative.

## Interfaces and persistence

`GET /api/call-desk?batchId=…&contactId=…` is authenticated. It composes attention groups, exact-buyer next actions, authority evidence, recovery, readiness, and core/cadence revisions. It creates no parallel queue store.

`POST /api/call-desk/review-deferral` accepts `accountId`, `contactId`, `due`, `eventId`, `revision`, and `coreRevision`. It validates an open intent review and prior buyer conversation, updates `cadence:buyer:<enrollmentId>`, and records an event in a single SQLite transaction. Identical retries return success without another task/event. Conflicting IDs and stale revisions are rejected.

Existing JSON stores are extended compatibly. No SQL migration is introduced. Browser review-deferral retry IDs persist in tab storage until success. Cadence, social, qualification, suppression, and monetary mutations retain their original server endpoints and evidence gates.

Two attribution fixes accompany the workspace: cadence task lookup now requires the enrolled contact ID, and callback-task equivalence requires the same contact rather than only the company/date.

## Verified

- Full serial regression suite: **135 tests passed**, including original style-preservation, typography, acquisition, commercial, and interaction checks. Log: `qa/daily-workspace-tests.log`.
- Added controlled-clock projection tests for exact-buyer attribution, upcoming callbacks, missing next actions without invented dates, wrong-number/stakeholder research, classification evidence, and next-morning deferred review.
- Added an isolated authenticated HTTP scenario that saves a buyer conversation, rejects stale/wrong-buyer deferrals, retries idempotently, restarts the server, and verifies one durable review task with outreach still held. Both new static assets are authenticated and served.
- Added a runtime bootstrap check against the retained constant contact resolver, including stakeholder inspection without list edits and contextual wrap-up rendering.
- Source syntax check covers 60 source files and nine inline scripts. Relevant runtime/projection tests were rerun after UI refinements.

## Still requires verification

Browser automation could not initialize: the local computer-use runtime reported a missing kernel-assets path. Consequently, **new desktop/mobile screenshots, computed layout checks, and complete browser keyboard/overlay scenarios were not captured or certified**. The runtime bootstrap test is not a substitute for those checks.

Before commercial sign-off, review the running localhost UI at desktop and narrow widths: menus, queue/profile drawers, linked stage dialogs, callback scheduling nested over wrap-up, draft preservation, and focus return. Then conduct a controlled real Telnyx call to verify microphone permission, two-way audio, stats, disconnect recovery, and carrier delivery. External booking delivery remains separate. No real prospect was contacted during implementation tests.
