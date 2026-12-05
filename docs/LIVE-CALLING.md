# Live calling integration

The default Calls experience is a simulator. The Twilio browser integration and deployable gateway are now implemented. Live activation is incomplete because the user has no caller ID configured and has not supplied account configuration or deployed the gateway. No real call was placed or verified.

See [the complete setup guide](../voice/README.md). Calls → Connection includes the same flow and a downloadable gateway kit.

## Implemented

- Official Twilio Voice SDK, bundled locally and loaded only when connecting.
- Ten-minute browser tokens; account/API secrets remain in Twilio Functions environment variables.
- Power batches of one, parallel batches of 2–4 with native Twilio first-answer routing and cancellation.
- Protected voice/progress/complete Functions, account and parent-call binding, one-time batch claims.
- Twilio Sync session lock with optimistic revision retries; one active batch per operator key.
- US number validation, reserved sample-number rejection, configured calling window and server DNC suppression.
- Monotonic provider progress, Call API reconciliation, live versus simulated history, notes and dispositions.
- Stop/hang-up through the provider API and browser media; preparation/stop race handling.
- Recording disabled, 15-minute per-call ceiling, short-lived batch records and permanent DNC records.

The gateway runs in Twilio rather than under the CRM's private Sites authentication wall, so signed Twilio webhook requests can reach it without making the CRM public. Its browser API requires an exact allowed origin and a separate 32+ character operator access key. This key is held in tab memory and is not a Twilio account credential.

## Not claimed

No answering-machine detection, automatic voicemail drops, recipient-local-time discovery, global DNC registry lookup, shared CRM database, multi-agent account management, or completed live operational test. An answering machine may win a parallel batch. Twilio usage charges still apply; live mode is disabled by default in the gateway template.

CRM records remain browser-local. Twilio Sync holds short-lived call coordination records, not the full CRM. Per-batch Sync records expire after 24 hours. DNC phone suppression is retained until an administrator removes it. Use the account's own call records, budget controls and campaign settings alongside this operator interface.
