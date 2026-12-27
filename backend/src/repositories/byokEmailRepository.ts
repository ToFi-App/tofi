import { eq } from 'drizzle-orm'
import { db } from '../lib/db/client.js'
import { byokEmails } from '../lib/db/schema.js'

export const byokEmailRepository = {
  async isAllowed(email: string | null): Promise<boolean> {
    if (!email) return false
    const rows = await db.select().from(byokEmails).where(eq(byokEmails.email, email.trim().toLowerCase()))
    return rows.length > 0
  },
}
