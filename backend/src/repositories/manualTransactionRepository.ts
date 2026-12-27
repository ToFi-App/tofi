import { fetchAllRows } from '../lib/supabase/fetchAllRows.js'
import { getScopedClient } from '../lib/supabase/scopedClient.js'

export interface ManualTransaction {
  id: string
  amount: string
  type: 'expense' | 'income'
  categoryId: string | null
  subcategoryId: string | null
  date: string
  note: string | null
}

function fromRow(row: {
  id: string
  amount: string
  type: string
  category_id: string | null
  subcategory_id: string | null
  date: string
  note: string | null
}): ManualTransaction {
  return {
    id: row.id,
    amount: row.amount,
    type: row.type as 'expense' | 'income',
    categoryId: row.category_id,
    subcategoryId: row.subcategory_id,
    date: row.date,
    note: row.note,
  }
}

const COLUMNS = 'id, amount, type, category_id, subcategory_id, date, note'

export const manualTransactionRepository = {
  async findById(jwt: string, id: string): Promise<ManualTransaction | null> {
    const client = getScopedClient(jwt)
    const { data, error } = await client.from('manual_transactions').select(COLUMNS).eq('id', id).maybeSingle()
    if (error) throw error
    return data ? fromRow(data) : null
  },

  /** Which of these ids exist in the caller's own scope, in one query. */
  async findExistingIds(jwt: string, ids: string[]): Promise<Set<string>> {
    const client = getScopedClient(jwt)
    const { data, error } = await client.from('manual_transactions').select('id').in('id', ids)
    if (error) throw error
    return new Set(data.map((row) => row.id))
  },

  async list(jwt: string): Promise<ManualTransaction[]> {
    const client = getScopedClient(jwt)
    const rows = await fetchAllRows((from, to) =>
      client.from('manual_transactions').select(COLUMNS).order('date', { ascending: false }).order('id').range(from, to),
    )
    return rows.map(fromRow)
  },

  /** Given an id the caller already has, returns that row: the retry of a create whose answer was lost. */
  async create(
    jwt: string,
    userId: string,
    input: { id?: string; amount: string; type: 'expense' | 'income'; categoryId: string | null; subcategoryId: string | null; date: string; note: string | null },
  ): Promise<ManualTransaction> {
    const client = getScopedClient(jwt)
    const { data, error } = await client
      .from('manual_transactions')
      .insert({
        user_id: userId,
        ...(input.id ? { id: input.id } : {}),
        amount: input.amount,
        type: input.type,
        category_id: input.categoryId,
        subcategory_id: input.subcategoryId,
        date: input.date,
        note: input.note,
      })
      .select(COLUMNS)
      .single()
    if (error?.code === '23505' && input.id) {
      const existing = await manualTransactionRepository.findById(jwt, input.id)
      if (existing) return existing
    }
    if (error) throw error
    return fromRow(data)
  },

  /** Null when it is gone, or was never the caller's. */
  async update(
    jwt: string,
    id: string,
    input: Partial<{ amount: string; type: 'expense' | 'income'; categoryId: string | null; subcategoryId: string | null; date: string; note: string | null }>,
  ): Promise<ManualTransaction | null> {
    const client = getScopedClient(jwt)
    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() }
    if (input.amount !== undefined) patch.amount = input.amount
    if (input.type !== undefined) patch.type = input.type
    if (input.categoryId !== undefined) patch.category_id = input.categoryId
    if (input.subcategoryId !== undefined) patch.subcategory_id = input.subcategoryId
    if (input.date !== undefined) patch.date = input.date
    if (input.note !== undefined) patch.note = input.note

    const { data, error } = await client.from('manual_transactions').update(patch).eq('id', id).select(COLUMNS).maybeSingle()
    if (error) throw error
    return data ? fromRow(data) : null
  },

  async delete(jwt: string, id: string): Promise<void> {
    const client = getScopedClient(jwt)
    const { error } = await client.from('manual_transactions').delete().eq('id', id)
    if (error) throw error
  },
}
