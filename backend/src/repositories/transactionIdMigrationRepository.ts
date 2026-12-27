import { getScopedClient } from '../lib/supabase/scopedClient.js'

export interface TransactionIdMigration {
  oldId: string
  newId: string
}

export const transactionIdMigrationRepository = {
  /**
   * Pending-to-posted: repoints everything keyed on a Plaid transaction id — overrides, both transfer
   * legs, group members — at the posted id.
   *
   * One database function (drizzle/0019) instead of an UPDATE per id per column, which came to 2,000
   * round trips for a full batch. It is all-or-nothing, and runs with the caller's own rights, so RLS
   * keeps it to their rows.
   */
  async migrate(jwt: string, migrations: TransactionIdMigration[]): Promise<void> {
    const client = getScopedClient(jwt)
    const { error } = await client.rpc('migrate_transaction_ids', {
      p_old_ids: migrations.map((m) => m.oldId),
      p_new_ids: migrations.map((m) => m.newId),
    })
    if (error) throw error
  },
}
