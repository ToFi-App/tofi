import { describe, expect, it } from 'vitest'
import { dropSharedTwice } from './overlap.js'

const account = (id: string, type: string, mask: string | null, name = id) => ({ account_id: id, type, mask, name })
const bank = (accounts: ReturnType<typeof account>[], institutionId = 'ins_1') => ({ kind: 'bank' as const, institutionId, accounts })
const brokerage = (accounts: ReturnType<typeof account>[], institutionId = 'ins_1') => ({ kind: 'brokerage' as const, institutionId, accounts })
const ids = (connections: Array<{ account_id: string }[]>) => connections.map((accounts) => accounts.map((a) => a.account_id))

describe('dropSharedTwice', () => {
  it('keeps each account on the connection that can read it when both share it', () => {
    const result = dropSharedTwice([
      bank([account('b-check', 'depository', '1'), account('b-ira', 'investment', '2')]),
      brokerage([account('i-check', 'depository', '1'), account('i-ira', 'investment', '2')]),
    ])
    expect(ids(result)).toEqual([['b-check'], ['i-ira']])
  })

  it('keeps an account only one of them shares, whatever its type', () => {
    const result = dropSharedTwice([
      bank([account('b-ira', 'investment', '2')]),
      brokerage([account('i-other', 'investment', '9'), account('i-cash', 'depository', '3')]),
    ])
    expect(ids(result)).toEqual([['b-ira'], ['i-other', 'i-cash']])
  })

  it('tells accounts without a mask apart by name', () => {
    const result = dropSharedTwice([
      bank([account('b1', 'investment', null, 'IRA'), account('b2', 'investment', null, 'Brokerage')]),
      brokerage([account('i1', 'investment', null, 'IRA')]),
    ])
    expect(ids(result)).toEqual([['b2'], ['i1']])
  })

  it("leaves other institutions and a user's own key alone", () => {
    const own = { kind: null, institutionId: 'ins_1', accounts: [account('o-ira', 'investment', '2')] }
    const result = dropSharedTwice([own, bank([account('b-ira', 'investment', '2')], 'ins_2'), brokerage([account('i-ira', 'investment', '2')])])
    expect(ids(result)).toEqual([['o-ira'], ['b-ira'], ['i-ira']])
  })
})
