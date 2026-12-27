CREATE TABLE IF NOT EXISTS "byok_emails" (
	"email" text PRIMARY KEY NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "byok_emails_lowercase" CHECK ("byok_emails"."email" = lower("byok_emails"."email"))
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "subscriptions" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"period" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"will_renew" boolean NOT NULL,
	"trial_banks_used" integer DEFAULT 0 NOT NULL,
	"trial_brokerages_used" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "subscription_period_valid" CHECK ("subscriptions"."period" IN ('trial', 'paid'))
);
--> statement-breakpoint
ALTER TABLE "plaid_items" ADD COLUMN "uses_tofi_key" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "plaid_items" ADD COLUMN "kind" text;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
ALTER TABLE "plaid_items" ADD CONSTRAINT "plaid_item_kind_valid" CHECK ("plaid_items"."kind" IN ('bank', 'brokerage'));--> statement-breakpoint
ALTER TABLE "plaid_items" ADD CONSTRAINT "plaid_item_tofi_key_has_kind" CHECK (NOT "plaid_items"."uses_tofi_key" OR "plaid_items"."kind" IS NOT NULL);--> statement-breakpoint
-- No policy on either table, unlike the other user-scoped ones. An owner policy covers writes, so it
-- would let a signed-in user call the data API and mark themselves paid, or reset their trial count.
-- Only the backend's own connection reads and writes these.
ALTER TABLE public.byok_emails ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
-- plaid_items loses its owner policy for the same reason: deleting a row there directly would leave
-- ToFi paying for a connection it can no longer remove. Nothing reads it through the data API.
DROP POLICY IF EXISTS "plaid_items_owner" ON public.plaid_items;--> statement-breakpoint
-- Everyone already using their own Plaid keys may keep doing so.
INSERT INTO byok_emails (email)
SELECT DISTINCT lower(u.email) FROM plaid_credentials c JOIN auth.users u ON u.id = c.user_id
WHERE u.email IS NOT NULL AND u.email <> ''
ON CONFLICT DO NOTHING;
