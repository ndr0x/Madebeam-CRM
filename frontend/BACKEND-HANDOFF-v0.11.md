# Madebeam CRM — Frontend workflow & backend handoff (v0.11)

## Scope
This is still a **frontend-only prototype**. It uses React component state and browser `localStorage`; no backend requests, authentication, telephony, calendar invites, email delivery, consent verification, or production data have been added. The existing customer's CRM backend is the intended data source once the UI is validated.

## Working user journeys
1. **Daily action queue:** Command Center shows overdue/due/upcoming tasks. Reps can complete tasks (which writes a task activity to the contact timeline) or open the contact record.
2. **Calling Desk wrap-up:** Finish a **simulated** call; choose an outcome compatible with answered/unanswered state; capture notes; optionally create a dated follow-up; save; then continue the session. The UI builds one `CallWrapUpCommand`. In the prototype, corresponding contact, activity, and task changes are written to separate browser-local stores.
3. **Opportunity work:** Open a deal's details from either the Kanban or Table view. Edit stage, amount, target date and next action; optionally create a linked contact task; complete related tasks inside the deal detail. Stage changes log a contact activity.
4. **Global search:** Search pages, companies, contacts, opportunities, and open tasks. Contact search results use stable contact IDs. Deal search opens its detail view.

## Server-side contract to implement next

### Read
- `GET /workspace`: or equivalent existing CRM endpoints returning **accounts**, **contacts**, **tasks**, **opportunities**, **activities**, **batches**, and the session user's allowed actions.
- Account record should have a stable **accountId**. Current prototype routes use a *company name*, which is not a safe production key (renames, shared names, and merged companies will collide). Maintain `accountId` on contacts and opportunities.
- Contact, opportunity and task records require stable identifiers; represent timestamps with explicit time zones and return dates as ISO calendar dates.

### Commands
- `POST /calls/wrap-up` (transactional, idempotent): accept `{contactId, dispositionId, connected, note, followUp?: {title, due}}`; validate call/session/auth/permission and persist **call activity + optional task + contact status** as one backend transaction. Return saved records + authoritative IDs. Use a request idempotency key to prevent duplicate logs.
- `PATCH /tasks/{id}`: complete/reopen with optimistic concurrency or `updatedAt`. Record audit event on server.
- `POST /tasks`: create a task with owner/assignment, contactId and optional opportunityId.
- `PATCH /opportunities/{id}`: update fields with stage validation and a concurrency token; emit a timeline activity on the server.
- `GET /search?q=`: search accounts, contacts, deals, and tasks with permissions and pagination. The prototype's local search implementation is only for small demo datasets.

## Frontend-to-backend data mapping
| Prototype | Backend requirement | Risk / note |
|---|---|---|
| `Contact.company` text | `Account.id` foreign key | Normalize before introducing real records; display name remains a field |
| `Contact.status` | Verified calling eligibility, DNC/suppression, time-window evaluation | Current flags are manually simulated. Do not treat as real compliance signals |
| `Activity.type='call'` | Call ID, dialer state, disposition, actor, duration, timestamp, auditing | Current simulated call timer is not a telephony record |
| `Task.due` YYYY-MM-DD | Due date + optional local timezone, owner and priority | Date is intentionally local-to-user in the prototype |
| `Opportunity.amount`, `revenueType`, `stage` | Currency, value, type, stage dictionary, close date | Won ≠ paid: separate receipts/billing state |

## Migration strategy
1. Validate prototype journeys with sales reps and adjust field labels/stages to the existing backend vocabulary.
2. Add adapter services at the App boundary for read/query and commands; **do not put fetch calls in UI components**. Keep `src/lib/sales-workflow.ts` pure and reuse its validation for immediate UI feedback; the server remains authoritative.
3. Use optimistic UI only with error recovery and rollback; show failed-write states instead of silently treating changes as saved. Persist durable operations on your backend, not localStorage.
4. Integrate your existing dialer/telephony and compliance engine; implement real session/account permissions, calling hours, consent and suppression checks before enabling actual dialing.
5. Test multi-user updates, network failures, duplicate submit, object deletion, concurrent edits, identity merges, role permissions and stale client data.

## Do not confuse prototype with production readiness
The v0.11 workflows are interactive and locally persistent **inside this prototype**. They have not been wired to a real backend or used to initiate a real call. In particular, local call log + task writes are not an atomic database transaction until implemented server-side.
