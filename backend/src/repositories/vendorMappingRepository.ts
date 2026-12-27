import { getScopedClient } from '../lib/supabase/scopedClient.js'

export interface VendorMapping {
  id: string
  vendorName: string
  categoryId: string
  subcategoryId: string | null
  source: 'plaid_auto' | 'user_defined'
}

function fromRow(row: {
  id: string
  vendor_name: string
  category_id: string
  subcategory_id: string | null
  source: string
}): VendorMapping {
  return {
    id: row.id,
    vendorName: row.vendor_name,
    categoryId: row.category_id,
    subcategoryId: row.subcategory_id,
    source: row.source as 'plaid_auto' | 'user_defined',
  }
}

/** PostgREST returns at most this many rows per request unless the project raises it. */
const PAGE_SIZE = 1000

export const vendorMappingRepository = {
  async list(jwt: string): Promise<VendorMapping[]> {
    const client = getScopedClient(jwt)
    const { data, error } = await client.from('vendor_mappings').select('id, vendor_name, category_id, subcategory_id, source')
    if (error) throw error
    return data.map(fromRow)
  },

  async upsert(
    jwt: string,
    userId: string,
    input: { vendorName: string; categoryId: string; subcategoryId: string | null; source: 'plaid_auto' | 'user_defined' },
  ): Promise<VendorMapping> {
    const client = getScopedClient(jwt)
    const existing = await client
      .from('vendor_mappings')
      .select('id')
      .eq('user_id', userId)
      .eq('vendor_name', input.vendorName)
      .maybeSingle()

    const values = {
      user_id: userId,
      vendor_name: input.vendorName,
      category_id: input.categoryId,
      subcategory_id: input.subcategoryId,
      source: input.source,
    }

    const query = existing.data
      ? client.from('vendor_mappings').update(values).eq('id', existing.data.id)
      : client.from('vendor_mappings').insert(values)

    const { data, error } = await query.select('id, vendor_name, category_id, subcategory_id, source').single()
    if (error) throw error
    return fromRow(data)
  },

  /**
   * `upsert` for many vendors at once: one read to learn which already have a row, then one write for
   * the new ones and one for the rest. Split because there is no unique constraint on
   * (user_id, vendor_name) for a single ON CONFLICT to target. Vendor names must be distinct.
   */
  async upsertMany(
    jwt: string,
    userId: string,
    inputs: Array<{ vendorName: string; categoryId: string; subcategoryId: string | null; source: 'plaid_auto' | 'user_defined' }>,
  ): Promise<void> {
    if (inputs.length === 0) return
    const client = getScopedClient(jwt)

    // Read whole rather than filtered by name: a sync can name hundreds of merchants, and they would
    // all have to fit in the request's URL.
    const idByVendor = new Map<string, string>()
    for (let from = 0; ; from += PAGE_SIZE) {
      const { data, error } = await client
        .from('vendor_mappings')
        .select('id, vendor_name')
        .order('id')
        .range(from, from + PAGE_SIZE - 1)
      if (error) throw error
      for (const row of data) idByVendor.set(row.vendor_name, row.id)
      if (data.length < PAGE_SIZE) break
    }

    const rows = inputs.map((input) => ({
      user_id: userId,
      vendor_name: input.vendorName,
      category_id: input.categoryId,
      subcategory_id: input.subcategoryId,
      source: input.source,
    }))
    const created = rows.filter((row) => !idByVendor.has(row.vendor_name))
    const updated = rows.flatMap((row) => {
      const id = idByVendor.get(row.vendor_name)
      return id ? [{ id, ...row }] : []
    })

    if (created.length > 0) {
      const { error } = await client.from('vendor_mappings').insert(created)
      if (error) throw error
    }
    if (updated.length > 0) {
      const { error } = await client.from('vendor_mappings').upsert(updated, { onConflict: 'id' })
      if (error) throw error
    }
  },

  // Bulk-write transaction_overrides for every given plaidTransactionId of this vendor (local cache IDs
  // supplied by the client, since Plaid transactions aren't persisted server-side — see architecture.md).
  async bulkRecategorize(
    jwt: string,
    userId: string,
    input: { vendorName: string; plaidTransactionIds: string[]; categoryId: string; subcategoryId: string | null },
  ): Promise<{ updatedCount: number }> {
    const client = getScopedClient(jwt)
    const rows = input.plaidTransactionIds.map((plaidTransactionId) => ({
      user_id: userId,
      plaid_transaction_id: plaidTransactionId,
      category_id: input.categoryId,
      subcategory_id: input.subcategoryId,
    }))
    const { error } = await client.from('transaction_overrides').upsert(rows, { onConflict: 'user_id,plaid_transaction_id' })
    if (error) throw error
    return { updatedCount: rows.length }
  },
}
