# Madebeam commercial workflow rehearsal — 2026-10-31

Verdict: the local acquisition engine passes its tested state and revenue invariants. The experience is suitable for a controlled pilot, but is not yet certified as a commercially ready live calling operation. The remaining work is operational coherence and live-provider acceptance, not more component styling.

## Scope and evidence

- Re-ran source verification and all 117 regression tests: passed. Logs: qa/commercial-audit-tests.log.
- Re-ran the existing 18-account, 22-working-day simulation: passed. Its three retainers, $3,600 pilot revenue and $15,000 MRR are deliberately scripted outcomes, not conversion forecasts, throughput evidence or actual revenue. Log: qa/commercial-audit-scenario.log.
- Created a SQLite backup of the existing fictional integration fixture, then served that independent copy on port 3213. All Telnyx configuration was empty. No operational database or private credential file was used. No real calls, emails or LinkedIn interactions occurred.
- Exercised the actual browser UI: overview to calling desk; blocked dialing preflight; meeting booking setup; account brief; manual no-answer logging; manual LinkedIn conversation; qualification; opportunity stage editor; unpaid Won rejection; reload and daily overview.
- Independently read the clone's canonical records through the API and SQLite. Evidence: qa/commercial-audit-browser-state.json and qa/commercial-audit-next-morning.json. The latter evaluates persisted state at 2026-11-02 14:00 UTC; it does not claim we waited until Monday or made a live Monday call.
- Browser screenshots: commercial-audit-live-context.png, commercial-audit-rejected-win.png and commercial-audit-overview.png under qa/screenshots.

## What actually happened

| Rehearsal | Observed result | Evidence level |
|---|---|---|
| Open saved calling session | Correct alternate stakeholder restored. Queue, agency, history and notes visible. | Browser |
| Attempt Call with setup incomplete | No call placed. Calling-policy review blocked the action; the desk also said Telnyx configuration required. | Browser, provider disabled |
| Buyer asks for a meeting | Book opens a Cal.com/Calendly URL setup dialog, offering manual CRM calendar instead. Scheduling/delivery was not tested. | Browser |
| Failed contact | Logged a clearly labelled fictional no-answer for Agency 2. Company remained Prospecting. Next Tier C call moved to November 10; history preserved the attestation. | Browser plus independent API |
| Meaningful LinkedIn conversation | Logged fictional COO evidence for Agency 3. Cold-call sequence paused for intent review, without automatically qualifying it. | Browser plus API |
| Evidence-based qualification | Selected confirmed signals and a precise November 2 next action. One $1,200 Qualified pilot opportunity and one linked follow-up appeared. | Browser plus API |
| Premature commercial win | Tried Qualified to Won without payment evidence. Server rejected it with “Pilot stage and payment evidence required before Won.” | Browser |
| Return after reload / simulated next working morning | Qualified buyer retained its exact next action. Monday's workboard contained that action exactly once as due today. | Browser reload plus persisted-state date simulation |
| Callback, wrong person/number, opt-out, requested email, nurture, pilot-to-retainer, restart/restore, duplicate carrier events | Automated suite passed these scenarios, including exact-person callbacks, separate payment/MRR records and idempotency. | Synthetic integration/unit tests, not all individually repeated in browser |

The browser clone ended with the new qualified opportunity still open, no won pilot/payment, no added MRR, and no forecast cash asserted without buyer-backed cash evidence.

## Findings to discuss before fixes

### 1. Live telephony readiness remains a release gate

We have synthetic signature, event ordering, exact-contact and disposition tests. We have not certified real token issuance, microphone permissions/devices, two-way audio, caller identity, actual provider-leg correlation, voicemail/carrier outcomes, reconnect, refresh during a call or a sustained session. The UI showed an enabled Call action and “Select a prospect and press Call” while configuration was incomplete; clicking surfaced a separate policy blocker. This is safe blocking but poor operator orientation.

Proposed direction: one persistent session readiness panel showing provider, microphone/device readiness, caller ID, saved calling policy, buyer-local eligibility, outstanding prior call and connection status. Give a direct fix path per blocker. Run controlled calls only to explicitly designated test recipients, followed by a representative session. Do not change calling windows just to make tests green.

### 2. A conversation still requires switching mental contexts

The live desk holds call/history/notes, while Outreach holds intent classification, manual LinkedIn outcomes and commercial commitments, and Opportunities holds stage/payment/forecast changes. The browser rehearsal completed the handoff, but required leaving the calling workspace. Tests protect state; they do not establish that this is fast enough while a buyer is speaking.

Proposed direction: a single post-call panel rooted in the exact contact and attempt. Offer outcome, buyer's words, next action and callback/time-zone or requested-email details; route meaningful conversations into a short qualification review. Commit through the existing authoritative transaction. Save successfully before advancing. Keep “not enough evidence yet” and nurture distinct from disqualification. Preserve the ability to log unscheduled interactions explicitly.

### 3. Commercial copy is inconsistent with the offer

Buyer activation still displays “$1.8k pilot → $5k/month retainer” and “$1.8k Pilot” on cards. Qualification correctly created a $1,200 opportunity in this rehearsal. This is a confirmed UI/data mismatch, not evidence that the ledger booked $1,800. Source: vmBuyerBoard in public/index.html.

Proposed direction: use one offer configuration for explanatory copy/defaults: $1,200 pilot, $5,000 growth retainer, and the $3,500 standard retainer only where deliberately offered. Preserve negotiated opportunity values and historical signed terms.

### 4. Session counts and funnel labels need reconciliation

At entry the calling strip said six waiting, the queue said five remaining, and the footer said zero attempts logged while historical call activity was visible. Some differences may legitimately be list membership versus remaining contacts versus session-only activity; the current labels do not explain those denominators. Treat as a reproducible display inconsistency until definitions are reconciled, not proof of lost records.

After social qualification, Overview showed one decision-maker conversation and two qualified accounts. Phone conversation metrics and cross-channel qualifications can legitimately differ. Showing them as consecutive conversion-funnel stages is misleading unless the cohort/channel/window is explicit.

Proposed direction: separate total list, eligible now, deferred, suppressed/completed and attempts this session. Define phone funnel versus all-channel commercial funnel, with shared period/cohort labels. Show why a prospect is excluded. Do not force unrelated counts to match.

### 5. Upcoming touches remain easy to consume early

After recording no-answer, Agency 2 correctly moved to Upcoming / November 10. The selected detail still exposed another Record outcome action with the new step token. Source act() validates token/state and evidence, but has no general due-date check. Early manual touches can be legitimate, so this is not necessarily a server defect; the UI does not distinguish an unscheduled actual interaction from completing today's plan. Repeated clicks after reload could consume cadence steps if the operator mistakes this for a save retry.

Proposed direction: future planned actions should show their due date prominently. Offer a separate “Log an unscheduled interaction” path with occurrence time and reason rather than presenting the next planned step as today's default. Keep genuine retry idempotency and don't prohibit incoming buyer responses.

### 6. Rapport context is too shallow for an effortless live call

The account brief exposes signal, agency category/location, stakeholder title, latest account note and next task/opportunity. That is useful, but it does not yet guide the founder through a concise signal-to-relevance opener, source/date of the trigger, known bottleneck, stakeholder authority, unresolved buyer question and agreed next step. Latest account note is not necessarily the strongest evidence. These are recommendations from the displayed brief and renderer, not a claim that no research fields exist elsewhere.

The fictional fixture uses role whereas several screens read title, causing “Role not recorded” despite a COO/Founder value in fixture data. Verify actual import mappings before treating this fixture incompatibility as a production data defect.

Proposed direction: a compact, editable pre-call brief built from saved evidence, with unknowns clearly marked and buyer words separated from operator hypotheses. No invented personalization or automatic LinkedIn sending.

## Commercial visibility and target

The engine separates pilot receipts, signed MRR, active MRR and buyer-attested 7/30/60-day cash. An unqualified or unpriced forecast should not be made optimistic just to populate a chart. Improve visibility of missing cash evidence, stale commitments and why a deal needs attention.

Three retainers per 22 working days is an operating target, not something this test can validate. A credible required-volume model needs observed contactability, economic-buyer conversations, qualification, pilot acceptance/payment, pilot-to-retainer conversion, cycle time, average handle time and actual daily capacity. The scripted scenario supplies no evidence for these rates. Instrument outcomes by cohort/channel and lost/deferred reason before making a numerical throughput promise.

## Proposed release acceptance order

1. Resolve commercial copy, count definitions and session preflight before an operator calling day.
2. Test controlled live Telnyx calls with approved recipients: answer, no-answer/voicemail, callback, mic denial, connection loss, reload and disposition retry. Confirm exact recipient, one attempt/disposition, no parallel accidental calls, and visible recovery.
3. Rehearse the consolidated conversation-to-next-action flow with realistic interruptions and notes. Measure clicks, time, duplicate entry and failure recovery rather than using aesthetic approval as acceptance.
4. Verify one complete buyer-requested scheduling handoff, one requested-email task, one human LinkedIn conversation, and one real next-morning return. Manual actions must remain explicit; meetings and email are not independently delivered by the CRM today.
5. Run a representative founder calling session, then a week of operation. Reconcile calls, promises, paid pilots, separate retainers and cash evidence against the actual source records. Confirm off-device backup/restore and operating ownership before expanding usage or public deployment.

No product workflow fixes were made during this audit. The only writes were synthetic outcomes in the disposable rehearsal database and audit artifacts. The regular preview and operator records were not changed.
