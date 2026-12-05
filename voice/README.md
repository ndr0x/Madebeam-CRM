# Beam · Twilio power and parallel dialers

This kit is the live telephony gateway for Beam CRM. It runs in your Twilio account, separately from the private CRM site. No Twilio account secrets are included in the CRM browser bundle.

The gateway is implemented and tested with provider doubles. It has not been deployed to your Twilio account or tested with a real call. A caller ID and your account configuration are still required. Live calling defaults to disabled.

## 1. Prepare your Twilio resources

In your own [Twilio Console](https://console.twilio.com/):

1. Obtain a voice-capable Twilio number, or verify a number you already control as an outgoing caller ID. Number rental and calling may cost money. This kit does not purchase a number.
2. Create a Standard API Key for Voice SDK access tokens. Keep the key SID and secret on Twilio, not in the CRM.
3. Create a TwiML App. Its Voice URL will be `https://YOUR-GATEWAY.twil.io/voice`, method **POST**. The URL can be filled in after deployment.
4. Create a Sync Service to hold call session locks, provider status and do-not-call suppression.

The account, API key, application, Sync service and caller ID must belong to the same Twilio account. On a trial account, Twilio also restricts which destination numbers can be called.

## 2. Configure and deploy

Requires Node.js 22 or newer. From this kit's folder:

```powershell
Copy-Item .env.example .env
npm.cmd install
```

Edit `.env` locally and enter the resource identifiers and secrets. `.env` is ignored by the source repository. Do not paste it into chat or commit it. Generate a random operator access key for `BEAM_ACCESS_KEY`, for example with:

```powershell
node -e "process.stdout.write(require('node:crypto').randomBytes(32).toString('hex'))"
```

`BEAM_ACCESS_KEY` is a separate gateway login credential. It is the only key you enter in the CRM connection form. Do not reuse your Twilio Auth Token or API key secret.

Keep `BEAM_LIVE_ENABLED=false` while setting up. Review the caller ID, allowed origins, destination countries, calling window/timezone and Twilio destination permissions. The initial window is 09:00–17:00 America/New_York. This is an operator-configured campaign window, not automatic recipient-local-time detection. The default destination country is **US**; Canadian and other NANP numbers are not implicitly included.

Deploy using the pinned official Twilio Serverless Toolkit:

```powershell
npm.cmd run deploy
```

Record the returned `https://…twil.io` service address. Set your TwiML App's Voice URL to that address plus `/voice`, method POST. Confirm the webhook visibility remains **protected** for `/voice`, `/progress` and `/complete`; the toolkit derives this from the `.protected.js` filenames. `/shared` is private. `/api` is public but requires the exact allowed CRM origin and operator access key in a JSON POST.

When ready, change `BEAM_LIVE_ENABLED=true` in `.env` and deploy again. The gateway refuses live dialing if required configuration is missing.

## 3. Connect Beam

Open Calls → Connection. Enter the gateway's HTTPS address and `BEAM_ACCESS_KEY`, then choose Connect Twilio. The address is saved as a preference; the operator key and Voice SDK token stay in memory for the current tab. Connecting does not place a call. Microphone permission is requested only when you start a live call.

Select a list of your own contacts with real phone numbers. The initial `.example` contacts and reserved 555-0100–0199 phone numbers cannot be dialed live. Start with **Power** and one destination you control. Choose **Parallel** for 2–4 simultaneous destinations once that test succeeds. No test calls are placed automatically by this kit.

## Implemented behavior

- Power: one destination, manual disposition and notes, then the next eligible person.
- Parallel: Twilio `<Dial>` with 2–4 `<Number>` nouns. The first answered call is bridged; Twilio cancels the remaining attempts. An answering machine can win. Human detection and voicemail drops are not implemented.
- Incoming webhook authentication is enforced by Twilio's protected Functions. Account, browser identity, parent call SID and one-time batch claim are also checked by the handlers.
- Server do-not-call checks and US number validation occur before preparing a batch. A Do not call disposition creates durable phone-level suppression in Sync as well as changing the local CRM record.
- A Sync revision lock limits the operator key to one active batch across browser tabs. Replayed voice requests from another parent call are refused. Lock expiry is longer than the maximum 15-minute call.
- Provider callbacks are ordered by sequence and reconciled with Twilio's Call API. Canceled, busy and failed lines are not invented as voicemail outcomes.
- Stop and hang-up terminate the parent call through Twilio as well as closing browser media. A stop racing with batch preparation prevents a late SDK call.
- Recording is off. Caller ID cannot be supplied or overridden by the browser.
- Per-batch Sync records expire after 24 hours. DNC suppression is retained until explicitly removed by an administrator. Saved CRM call history remains browser-local; Twilio retains its own provider call records according to your account policies.

This is an operator-controlled outbound dialer, not a complete shared CRM backend or an automated compliance service. Configure your campaign permissions, suppression sources, calling windows and Twilio spending controls before operational use. Carrier, browser voice, Functions and Sync charges are separate from the CRM's hosting cost.

## Official references

- [Twilio Voice JavaScript SDK](https://www.twilio.com/docs/voice/sdks/javascript)
- [Simultaneous dialing with `<Number>`](https://www.twilio.com/docs/voice/twiml/number)
- [Caller ID requirements](https://www.twilio.com/docs/voice/twiml/dial#callerid)
- [Function visibility and deployment](https://www.twilio.com/docs/labs/serverless-toolkit/general-usage)
- [Deploying the Serverless Toolkit](https://www.twilio.com/docs/labs/serverless-toolkit/deploying)
- [Sync revision control](https://www.twilio.com/docs/usage/mutation-and-conflict-resolution)
