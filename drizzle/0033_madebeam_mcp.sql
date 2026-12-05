CREATE TABLE IF NOT EXISTS mbv33_mcp_pairings (
  site_user_id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  code_hash TEXT NOT NULL UNIQUE,
  expires_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS mbv33_mcp_links (
  member_id TEXT PRIMARY KEY,
  site_user_id TEXT NOT NULL UNIQUE,
  site_email TEXT NOT NULL,
  read_granted INTEGER NOT NULL CHECK (read_granted IN (0, 1)),
  write_granted INTEGER NOT NULL CHECK (write_granted IN (0, 1)),
  CHECK (write_granted <= read_granted)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS mbv33_api_replays (
  member_id TEXT NOT NULL,
  operation TEXT NOT NULL,
  key TEXT NOT NULL,
  request_hash TEXT NOT NULL,
  response TEXT NOT NULL,
  PRIMARY KEY (member_id, operation, key)
);
