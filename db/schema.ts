import {sqliteTable, text, integer} from 'drizzle-orm/sqlite-core';

// Only telephony state lives here. The existing CRM records remain browser-local.
export const voiceSessions = sqliteTable('voice_sessions', {
  id: text('id').primaryKey(), contactId: text('contact_id').notNull(), phone: text('phone').notNull(),
  owner: text('owner').notNull(), state: text('state').notNull(), createdAt: integer('created_at').notNull(),
  agentId: text('agent_id'), callId: text('call_id'), dialStarted: integer('dial_started').notNull().default(0),
  answeredAt: integer('answered_at'), endedAt: integer('ended_at'), outcome: text('outcome'),
  note: text('note'), cause: text('cause'), stopped: integer('stopped').notNull().default(0),
});
export const voiceLock = sqliteTable('voice_lock', {id: integer('id').primaryKey(), sessionId: text('session_id').notNull()});
export const voiceEvents = sqliteTable('voice_events', {id: text('id').primaryKey(), processed: integer('processed').notNull().default(0), receivedAt: integer('received_at').notNull()});
export const voiceSuppression = sqliteTable('voice_suppression', {phone: text('phone').primaryKey(), createdAt: integer('created_at').notNull()});
