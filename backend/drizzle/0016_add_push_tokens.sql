CREATE TABLE IF NOT EXISTS "push_tokens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"token" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "push_tokens" ADD CONSTRAINT "push_tokens_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "push_tokens_token_unique" ON "push_tokens" USING btree ("token");--> statement-breakpoint
-- The blanket policy loop in 0001 only covers tables that existed when it ran, so `push_tokens`
-- needs its own. Same shape: RLS on, one FOR ALL owner policy on auth.uid(). The backend writes
-- this table through its own database connection (pushTokenRepository), which RLS doesn't apply
-- to; the policy keeps the table closed to direct client access all the same.
ALTER TABLE public.push_tokens ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP POLICY IF EXISTS "push_tokens_owner" ON public.push_tokens;--> statement-breakpoint
CREATE POLICY "push_tokens_owner" ON public.push_tokens FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
