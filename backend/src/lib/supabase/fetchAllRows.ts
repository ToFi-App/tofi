/** PostgREST returns at most this many rows per request unless the project raises it. */
export const PAGE_SIZE = 1000

/**
 * Every row of a query, however many there are. A plain select stops at PAGE_SIZE without an error,
 * so any list that grows with the user's transactions has to be read through this.
 *
 * `page` must build a new query each time and sort it by something unique (the id, last): without a
 * fixed order, the pages can repeat some rows and miss others.
 */
export async function fetchAllRows<T>(
  page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
): Promise<T[]> {
  const rows: T[] = []
  for (;;) {
    const { data, error } = await page(rows.length, rows.length + PAGE_SIZE - 1)
    if (error) throw error
    if (!data) return rows
    rows.push(...data)
    if (data.length < PAGE_SIZE) return rows
  }
}
