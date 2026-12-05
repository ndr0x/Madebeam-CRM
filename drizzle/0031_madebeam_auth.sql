CREATE TABLE IF NOT EXISTS mbv33_auth_user(id TEXT PRIMARY KEY,name TEXT NOT NULL,email TEXT NOT NULL UNIQUE,email_verified INTEGER NOT NULL DEFAULT 0,image TEXT,created_at INTEGER NOT NULL,updated_at INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS mbv33_auth_session(id TEXT PRIMARY KEY,expires_at INTEGER NOT NULL,token TEXT NOT NULL UNIQUE,created_at INTEGER NOT NULL,updated_at INTEGER NOT NULL,ip_address TEXT,user_agent TEXT,user_id TEXT NOT NULL REFERENCES mbv33_auth_user(id) ON DELETE CASCADE);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS mbv33_auth_session_user ON mbv33_auth_session(user_id);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS mbv33_auth_account(id TEXT PRIMARY KEY,account_id TEXT NOT NULL,provider_id TEXT NOT NULL,user_id TEXT NOT NULL REFERENCES mbv33_auth_user(id) ON DELETE CASCADE,access_token TEXT,refresh_token TEXT,id_token TEXT,access_token_expires_at INTEGER,refresh_token_expires_at INTEGER,scope TEXT,password TEXT,created_at INTEGER NOT NULL,updated_at INTEGER NOT NULL);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS mbv33_auth_credential ON mbv33_auth_account(provider_id,account_id);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS mbv33_auth_verification(id TEXT PRIMARY KEY,identifier TEXT NOT NULL,value TEXT NOT NULL,expires_at INTEGER NOT NULL,created_at INTEGER NOT NULL,updated_at INTEGER NOT NULL);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS mbv33_auth_verification_identifier ON mbv33_auth_verification(identifier);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS mbv33_single_owner ON mbv33_members(role) WHERE role='owner';
