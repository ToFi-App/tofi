import { getScopedClient } from '../lib/supabase/scopedClient.js'

export interface Category {
  id: string
  name: string
  color: string
  icon: string
  /** True for the rows onboarding seeds from DEFAULT_PFC_MAPPING. Their names are not editable. */
  isDefault: boolean
}

// PostgREST returns raw column names, so is_default is aliased here rather than remapped at every
// call site.
const COLUMNS = 'id, name, color, icon, isDefault:is_default'

export const categoryRepository = {
  async list(jwt: string): Promise<Category[]> {
    const client = getScopedClient(jwt)
    const { data, error } = await client.from('categories').select(COLUMNS).order('name')
    if (error) throw error
    return data
  },

  async findById(jwt: string, id: string): Promise<Category | null> {
    const client = getScopedClient(jwt)
    const { data, error } = await client.from('categories').select(COLUMNS).eq('id', id).maybeSingle()
    if (error) throw error
    return data
  },

  /** Given an id the caller already has, returns that row: the retry of a create whose answer was lost. */
  async create(
    jwt: string,
    userId: string,
    input: { id?: string; name: string; color: string; icon: string; isDefault?: boolean },
  ): Promise<Category> {
    const client = getScopedClient(jwt)
    const { isDefault, ...rest } = input
    const { data, error } = await client
      .from('categories')
      .insert({ user_id: userId, ...rest, ...(isDefault === undefined ? {} : { is_default: isDefault }) })
      .select(COLUMNS)
      .single()
    if (error?.code === '23505' && input.id) {
      const existing = await categoryRepository.findById(jwt, input.id)
      if (existing) return existing
    }
    if (error) throw error
    return data
  },

  /** Inserts every row in one statement. Rows come back in no promised order: match them by name. */
  async createMany(
    jwt: string,
    userId: string,
    inputs: Array<{ name: string; color: string; icon: string; isDefault: boolean }>,
  ): Promise<Category[]> {
    if (inputs.length === 0) return []
    const client = getScopedClient(jwt)
    const { data, error } = await client
      .from('categories')
      .insert(inputs.map(({ isDefault, ...rest }) => ({ user_id: userId, ...rest, is_default: isDefault })))
      .select(COLUMNS)
    if (error) throw error
    return data
  },

  /** Null when it is gone, or was never the caller's. */
  async update(jwt: string, id: string, input: Partial<{ name: string; color: string; icon: string }>): Promise<Category | null> {
    const client = getScopedClient(jwt)
    const { data, error } = await client.from('categories').update(input).eq('id', id).select(COLUMNS).maybeSingle()
    if (error) throw error
    return data
  },

  async delete(jwt: string, id: string): Promise<void> {
    const client = getScopedClient(jwt)
    const { error } = await client.from('categories').delete().eq('id', id)
    if (error) throw error
  },
}
