CREATE INDEX IF NOT EXISTS "budgets_category_idx" ON "budgets" USING btree ("category_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "categories_user_name_idx" ON "categories" USING btree ("user_id","name");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "manual_transactions_user_date_idx" ON "manual_transactions" USING btree ("user_id","date");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "manual_transactions_category_idx" ON "manual_transactions" USING btree ("category_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "manual_transactions_subcategory_idx" ON "manual_transactions" USING btree ("subcategory_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "plaid_category_mappings_category_idx" ON "plaid_category_mappings" USING btree ("category_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "plaid_items_user_item_idx" ON "plaid_items" USING btree ("user_id","item_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "push_tokens_user_idx" ON "push_tokens" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "subcategories_user_name_idx" ON "subcategories" USING btree ("user_id","name");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "subcategories_category_idx" ON "subcategories" USING btree ("category_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "transaction_group_members_user_idx" ON "transaction_group_members" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "transaction_group_members_group_idx" ON "transaction_group_members" USING btree ("group_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "transaction_group_members_manual_idx" ON "transaction_group_members" USING btree ("manual_transaction_id") WHERE "transaction_group_members"."manual_transaction_id" IS NOT NULL;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "transaction_groups_user_created_idx" ON "transaction_groups" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "transaction_overrides_category_idx" ON "transaction_overrides" USING btree ("category_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "transaction_overrides_subcategory_idx" ON "transaction_overrides" USING btree ("subcategory_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "transfers_user_idx" ON "transfers" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "transfers_expense_manual_idx" ON "transfers" USING btree ("expense_manual_transaction_id") WHERE "transfers"."expense_manual_transaction_id" IS NOT NULL;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "transfers_income_manual_idx" ON "transfers" USING btree ("income_manual_transaction_id") WHERE "transfers"."income_manual_transaction_id" IS NOT NULL;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "vendor_mappings_user_vendor_idx" ON "vendor_mappings" USING btree ("user_id","vendor_name");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "vendor_mappings_category_idx" ON "vendor_mappings" USING btree ("category_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "vendor_mappings_subcategory_idx" ON "vendor_mappings" USING btree ("subcategory_id");