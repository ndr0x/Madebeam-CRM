CREATE TABLE `voice_events` (
	`id` text PRIMARY KEY NOT NULL,
	`processed` integer DEFAULT 0 NOT NULL,
	`received_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `voice_lock` (
	`id` integer PRIMARY KEY NOT NULL,
	`session_id` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `voice_sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`contact_id` text NOT NULL,
	`phone` text NOT NULL,
	`owner` text NOT NULL,
	`state` text NOT NULL,
	`created_at` integer NOT NULL,
	`agent_id` text,
	`call_id` text,
	`dial_started` integer DEFAULT 0 NOT NULL,
	`answered_at` integer,
	`ended_at` integer,
	`outcome` text,
	`note` text,
	`cause` text,
	`stopped` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `voice_suppression` (
	`phone` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL
);
