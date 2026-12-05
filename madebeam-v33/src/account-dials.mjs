// A Telnyx attempt and its saved disposition refer to the same dial.
export function accountDialCounts(attempts, events) {
 const counts = new Map(), seen = new Set();
 function add(accountId, dialId) {
  if (!accountId || !dialId || seen.has(dialId)) return;
  seen.add(dialId);
  counts.set(accountId, (counts.get(accountId) || 0) + 1);
 }
 for (const attempt of attempts) add(attempt.account_id, 'telnyx:' + attempt.id);
 for (const event of events) {
  if (event.simulated || event.demo || event.source === 'simulation') continue;
  const dialId = event.telnyxAttemptId ? 'telnyx:' + event.telnyxAttemptId : event.id;
  add(event.accountId, dialId);
 }
 return Object.fromEntries(counts);
}

export function accountAttemptCounts(attempts, core, cadenceEvents) {
 const events = [...(core.callEvents || [])];
 for (const event of cadenceEvents) {
  if (event.kind === 'social' && event.channel === 'linkedin' && event.result === 'invitation_sent') {
   events.push(event);
  }
  if (event.kind === 'touch' && ['linkedin', 'email'].includes(event.channel) && event.result === 'sent') {
   events.push(event);
  }
 }
 for (const task of core.tasks || []) {
  if (task.type === 'Requested email' && task.deliveryStatus === 'operator-confirmed-sent') {
   events.push({accountId: task.accountId, id: 'email-task:' + task.id});
  }
 }
 return accountDialCounts(attempts, events);
}
