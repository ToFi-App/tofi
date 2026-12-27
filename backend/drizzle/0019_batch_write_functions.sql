-- Two writes that took one request per row, as functions the backend calls once per batch.
--
-- Both are SECURITY INVOKER (the default, spelled out because it is what keeps them safe): they run
-- as the signed-in user, so the owner policies on every table still decide which rows they can touch.
-- Anyone holding a user's JWT could already make the same writes row by row.

-- Pending-to-posted: repoints a user's overrides, transfer legs and group members from each old
-- transaction id to its new one (transactionIdMigrationRepository).
--
-- A row whose new id is already taken stays put, rather than failing the whole batch on the unique
-- index: the edit made on the posted transaction is the newer one.
CREATE OR REPLACE FUNCTION public.migrate_transaction_ids(p_old_ids text[], p_new_ids text[])
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_user uuid := auth.uid();
BEGIN
  UPDATE public.transaction_overrides t
  SET plaid_transaction_id = m.new_id
  FROM (SELECT DISTINCT ON (old_id) old_id, new_id FROM unnest(p_old_ids, p_new_ids) AS u(old_id, new_id)) m
  WHERE t.user_id = v_user
    AND t.plaid_transaction_id = m.old_id
    AND NOT EXISTS (
      SELECT 1 FROM public.transaction_overrides x
      WHERE x.user_id = v_user AND x.plaid_transaction_id = m.new_id
    );

  UPDATE public.transaction_group_members t
  SET plaid_transaction_id = m.new_id
  FROM (SELECT DISTINCT ON (old_id) old_id, new_id FROM unnest(p_old_ids, p_new_ids) AS u(old_id, new_id)) m
  WHERE t.user_id = v_user
    AND t.plaid_transaction_id = m.old_id
    AND NOT EXISTS (
      SELECT 1 FROM public.transaction_group_members x
      WHERE x.user_id = v_user AND x.plaid_transaction_id = m.new_id
    );

  -- Reimbursements may share a leg, so only the other kinds can clash.
  UPDATE public.transfers t
  SET expense_plaid_transaction_id = m.new_id
  FROM (SELECT DISTINCT ON (old_id) old_id, new_id FROM unnest(p_old_ids, p_new_ids) AS u(old_id, new_id)) m
  WHERE t.user_id = v_user
    AND t.expense_plaid_transaction_id = m.old_id
    AND (t.kind = 'reimbursement' OR NOT EXISTS (
      SELECT 1 FROM public.transfers x
      WHERE x.user_id = v_user AND x.kind <> 'reimbursement' AND x.expense_plaid_transaction_id = m.new_id
    ));

  UPDATE public.transfers t
  SET income_plaid_transaction_id = m.new_id
  FROM (SELECT DISTINCT ON (old_id) old_id, new_id FROM unnest(p_old_ids, p_new_ids) AS u(old_id, new_id)) m
  WHERE t.user_id = v_user
    AND t.income_plaid_transaction_id = m.old_id
    AND (t.kind = 'reimbursement' OR NOT EXISTS (
      SELECT 1 FROM public.transfers x
      WHERE x.user_id = v_user AND x.kind <> 'reimbursement' AND x.income_plaid_transaction_id = m.new_id
    ));
END $$;
--> statement-breakpoint
-- Auto-detected transfers (transferRepository.createMany). Each row gets its own exception block, so
-- one bad row never takes the others with it: a leg already in a transfer counts as skipped, anything
-- else as failed.
CREATE OR REPLACE FUNCTION public.create_auto_transfers(p_transfers jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_input jsonb;
  v_row public.transfers;
  v_created jsonb := '[]'::jsonb;
  v_skipped integer := 0;
  v_failed integer := 0;
BEGIN
  FOR v_input IN SELECT value FROM jsonb_array_elements(p_transfers)
  LOOP
    BEGIN
      INSERT INTO public.transfers (user_id, kind, source, expense_plaid_transaction_id, income_plaid_transaction_id, amount)
      VALUES (
        auth.uid(),
        v_input->>'kind',
        'auto',
        v_input->>'expense_plaid_transaction_id',
        v_input->>'income_plaid_transaction_id',
        (v_input->>'amount')::numeric
      )
      RETURNING * INTO v_row;
      v_created := v_created || to_jsonb(v_row);
    EXCEPTION
      WHEN unique_violation THEN v_skipped := v_skipped + 1;
      WHEN OTHERS THEN v_failed := v_failed + 1;
    END;
  END LOOP;

  RETURN jsonb_build_object('created', v_created, 'skipped', v_skipped, 'failed', v_failed);
END $$;
--> statement-breakpoint
-- Functions are callable by everyone by default, and Supabase also grants new ones to anon by name.
REVOKE ALL ON FUNCTION public.migrate_transaction_ids(text[], text[]) FROM PUBLIC, anon;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.migrate_transaction_ids(text[], text[]) TO authenticated;--> statement-breakpoint
REVOKE ALL ON FUNCTION public.create_auto_transfers(jsonb) FROM PUBLIC, anon;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.create_auto_transfers(jsonb) TO authenticated;
