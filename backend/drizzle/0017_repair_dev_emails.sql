-- Production has no record of 0004: a later migration was applied there first, and drizzle-kit skips
-- any migration older than the newest one applied. This redoes 0004 wherever that happened and
-- records it. On a database that did run 0004, every statement here does nothing.
CREATE TABLE IF NOT EXISTS "dev_emails" (
	"email" text PRIMARY KEY NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "dev_emails_lowercase" CHECK ("dev_emails"."email" = lower("dev_emails"."email"))
);
--> statement-breakpoint
-- No policy on purpose, as in 0004: only the backend's own connection may read developers' emails.
ALTER TABLE "dev_emails" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
INSERT INTO drizzle.__drizzle_migrations (hash, created_at)
SELECT 'a5445d78515378999ae25436305a11718534e6b04459e870991750566442cef7', 1786145944335
WHERE NOT EXISTS (SELECT 1 FROM drizzle.__drizzle_migrations WHERE created_at = 1786145944335);
