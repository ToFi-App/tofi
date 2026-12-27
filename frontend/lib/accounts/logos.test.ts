import { expect, it } from 'vitest'
import { withInstitutionLogos } from './logos'

type Result = Parameters<typeof withInstitutionLogos>[0]
const account = (account_id: string, itemId: string, institutionLogo: string | null = null) => ({ account_id, itemId, institutionLogo })
const logosOf = (result: object) => withInstitutionLogos(result as Result).accounts.map((a) => a.institutionLogo)

it('gives every account its bank’s logo', () => {
  const accounts = [account('checking', 'chase'), account('savings', 'chase'), account('card', 'amex'), account('loan', 'plain')]
  expect(logosOf({ accounts, itemErrors: [], institutionLogos: { chase: 'CHASE', amex: 'AMEX' } })).toEqual(['CHASE', 'CHASE', 'AMEX', null])
})

it('keeps the logos of a server that still sends them on each account', () => {
  expect(logosOf({ accounts: [account('checking', 'chase', 'CHASE')], itemErrors: [] })).toEqual(['CHASE'])
})
