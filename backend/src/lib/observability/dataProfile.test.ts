import { describe, expect, it } from 'vitest'
import { accountRef, countedFilter, DataProfile, shapeKey, token } from './dataProfile.js'

const TODAY = '2026-06-30'

describe('token', () => {
  it('keeps short enum-like values, lowercased', () => {
    expect(token('Cash')).toBe('cash')
    expect(token('non-qualified dividend')).toBe('non-qualified dividend')
    expect(token('401k')).toBe('401k')
  })

  it('turns free text and id-like strings into other', () => {
    expect(token('ACH DEPOSIT FROM SOME EMPLOYER PAYROLL 0042')).toBe('other')
    expect(token('acct 12345678')).toBe('other')
    expect(token('a$b')).toBe('other')
  })

  it('reads missing values as none', () => {
    expect(token(null)).toBe('none')
    expect(token(undefined)).toBe('none')
    expect(token('')).toBe('none')
  })
})

describe('shapeKey', () => {
  it('builds the shape from allowlisted fields, keeping only the sign of an amount', () => {
    expect(shapeKey({ type: 'cash', subtype: 'deposit', securityType: 'none', amount: -1234.56 })).toBe('cash/deposit security=none sign=in')
    expect(shapeKey({ type: 'online', subtype: null, amount: 12, pending: true })).toBe('online/none sign=out pending')
    expect(shapeKey({ type: 'buy', subtype: 'buy', classification: 'not-transfer:security' })).toBe('buy/buy as=not-transfer:security')
  })

  it('ignores fields outside the allowlist', () => {
    const row = { type: 'cash', subtype: 'deposit', name: 'Transfer from checking', merchant: 'Somewhere' }
    expect(shapeKey(row)).toBe('cash/deposit')
  })
})

describe('accountRef', () => {
  it('is stable and does not contain the id', () => {
    expect(accountRef('acc-abc')).toBe(accountRef('acc-abc'))
    expect(accountRef('acc-abc')).not.toContain('abc')
    expect(accountRef('acc-abc')).toHaveLength(12)
  })
})

describe('DataProfile', () => {
  it('reports an account the response lists but sent no rows for', () => {
    const profile = new DataProfile('investments.transactions', TODAY)
    profile.noteAccount('acc-quiet', { type: 'investment', subtype: 'ira' })
    const [account] = profile.summary().accounts
    expect(account).toMatchObject({ account: accountRef('acc-quiet'), accountType: 'investment', accountSubtype: 'ira', received: 0, kept: 0, oldestDaysAgo: null })
  })

  it('records how far back rows reach and what the oldest day held', () => {
    const profile = new DataProfile('investments.activity', TODAY)
    profile.record({ accountId: 'a', date: '2026-06-28', shape: { type: 'buy', subtype: 'buy', amount: 50 } })
    profile.record({ accountId: 'a', date: '2026-03-18', shape: { type: 'cash', subtype: 'deposit', amount: -100 } })
    profile.record({ accountId: 'a', date: '2026-03-18', shape: { type: 'cash', subtype: 'withdrawal', amount: 3 } })
    const [account] = profile.summary().accounts
    expect(account.oldestDaysAgo).toBe(104)
    expect(account.newestDaysAgo).toBe(2)
    expect(account.ageBands).toEqual({ '0-30d': 1, '91-180d': 2 })
    expect(account.firstDayShapes).toEqual(
      expect.arrayContaining([
        { shape: 'cash/deposit sign=in', outcome: 'kept', count: 1 },
        { shape: 'cash/withdrawal sign=out', outcome: 'kept', count: 1 },
      ]),
    )
    expect(account.firstDayShapes).toHaveLength(2)
  })

  it('caps distinct shapes per account, folding the rest into one bucket', () => {
    const profile = new DataProfile('transactions.sync', TODAY)
    for (let i = 0; i < 60; i++) profile.record({ accountId: 'a', shape: { type: `t${String.fromCharCode(97 + (i % 26))}${i}`, subtype: 'x' } })
    const [account] = profile.summary().accounts
    expect(account.shapes).toHaveLength(41)
    expect(account.shapes.find((s) => s.shape === 'other-shapes')?.count).toBe(20)
  })

  it('never carries an amount, a date or a raw account id into the summary', () => {
    const profile = new DataProfile('investments.transactions', TODAY)
    profile.setContext('windowDays', 730)
    profile.record({ accountId: 'acc-secret-id', date: '2026-01-15', shape: { type: 'cash', subtype: 'deposit', amount: -9876.54 } })
    const json = JSON.stringify(profile.summary())
    expect(json).not.toContain('9876')
    expect(json).not.toContain('2026-01-15')
    expect(json).not.toContain('acc-secret-id')
  })
})

describe('countedFilter', () => {
  const rows = [
    { id: 1, accountId: 'a', kind: 'deposit' },
    { id: 2, accountId: 'a', kind: 'buy' },
    { id: 3, accountId: 'b', kind: 'buy' },
  ]
  const facts = (r: (typeof rows)[number]) => ({ accountId: r.accountId, shape: { type: 'cash', subtype: r.kind } })
  const reject = (r: (typeof rows)[number]) => (r.kind === 'buy' ? 'not-cash' : null)

  it('filters like Array.filter without a profile', () => {
    expect(countedFilter(rows, undefined, 'stage', facts, reject).map((r) => r.id)).toEqual([1])
  })

  it('attributes every drop to its stage and reason, per account', () => {
    const profile = new DataProfile('investments.transactions', TODAY)
    countedFilter(rows, profile, 'cash-transfer', facts, reject)
    const byRef = new Map(profile.summary().accounts.map((a) => [a.account, a]))
    expect(byRef.get(accountRef('a'))).toMatchObject({ received: 2, kept: 1, dropped: { 'cash-transfer:not-cash': 1 } })
    expect(byRef.get(accountRef('b'))).toMatchObject({ received: 1, kept: 0, dropped: { 'cash-transfer:not-cash': 1 } })
    expect(byRef.get(accountRef('b'))?.shapes).toEqual([{ shape: 'cash/buy', outcome: 'dropped:cash-transfer:not-cash', count: 1 }])
  })
})
