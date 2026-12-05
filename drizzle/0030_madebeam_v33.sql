CREATE TABLE IF NOT EXISTS mbv33_epoch(id INTEGER PRIMARY KEY CHECK(id=1), revision INTEGER NOT NULL);
--> statement-breakpoint
INSERT OR IGNORE INTO mbv33_epoch(id,revision) VALUES(1,0);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS mbv33_workspace_stores(namespace TEXT PRIMARY KEY,data TEXT NOT NULL,revision INTEGER NOT NULL DEFAULT 0,saved_at TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS mbv33_call_attempts(id TEXT PRIMARY KEY,account_id TEXT NOT NULL,contact_id TEXT NOT NULL,phone TEXT NOT NULL,batch_id TEXT,status TEXT NOT NULL CHECK(status IN ('prepared','dialing','ringing','connected','ended','failed')),client_call_id TEXT,created_at TEXT NOT NULL,connected_at TEXT,ended_at TEXT,disposition TEXT,note TEXT,duration_seconds INTEGER,qualified INTEGER DEFAULT 0,follow_up_due TEXT,provider_leg_id TEXT,provider_session_id TEXT);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS mbv33_call_account ON mbv33_call_attempts(account_id,created_at);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS mbv33_provider_leg ON mbv33_call_attempts(provider_leg_id) WHERE provider_leg_id IS NOT NULL AND provider_leg_id!='';
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS mbv33_one_open_call ON mbv33_call_attempts((1)) WHERE status IN ('prepared','dialing','ringing','connected');
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS mbv33_audit_log(id INTEGER PRIMARY KEY AUTOINCREMENT,event TEXT NOT NULL,ref TEXT,details TEXT,at TEXT NOT NULL,actor TEXT);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS mbv33_provider_events(id TEXT PRIMARY KEY,call_id TEXT,payload TEXT NOT NULL,occurred_at TEXT NOT NULL,received_at TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS mbv33_note_drafts(account_id TEXT PRIMARY KEY,text TEXT NOT NULL,revision INTEGER NOT NULL,updated_at TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS mbv33_files(id TEXT PRIMARY KEY,name TEXT NOT NULL,mime TEXT NOT NULL,size INTEGER NOT NULL,kind TEXT NOT NULL,record_id TEXT,created_at TEXT NOT NULL,actor TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS mbv33_members(id TEXT PRIMARY KEY,email TEXT NOT NULL UNIQUE,name TEXT NOT NULL,role TEXT NOT NULL CHECK(role IN ('owner','admin','member')),status TEXT NOT NULL CHECK(status IN ('invited','active','disabled','revoked')),revision INTEGER NOT NULL DEFAULT 1,created_at TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS mbv33_invitations(id TEXT PRIMARY KEY,member_id TEXT NOT NULL,token_hash TEXT NOT NULL UNIQUE,expires_at INTEGER NOT NULL,used_at INTEGER,created_by TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS mbv33_rate_limits(key TEXT PRIMARY KEY,count INTEGER NOT NULL,reset_at INTEGER NOT NULL);
