import { describe, expect, it } from 'vitest'
import {
  chartOmissionNote,
  combineTradesStatus,
  holdingsMessage,
  holdingsStatus,
  isNewConnection,
  RECHECK_MS,
  recheckInterval,
  shouldReloadInvestments,
  tradesNote,
  tradesStatus,
  worstHoldingsStatus,
} from './availability'

const NOW = Date.parse('2026-08-08T12:00:00Z')
const JUST_NOW = '2026-08-08T11:58:00Z'
const LAST_WEEK = '2026-08-01T12:00:00Z'
const TODAY = '2026-08-08'

describe('isNewConnection', () => {
  it('lasts ten minutes, and an unknown date never counts', () => {
    expect(isNewConnection('2026-08-08T11:51:00Z', NOW)).toBe(true)
    expect(isNewConnection('2026-08-08T11:49:00Z', NOW)).toBe(false)
    expect(isNewConnection(null, NOW)).toBe(false)
    expect(isNewConnection(undefined, NOW)).toBe(false)
  })
})

describe('holdingsStatus', () => {
  const base = { count: 0, failed: false, errorCode: undefined, balance: 500, isNew: false }

  it('waits for the first answer', () => {
    expect(holdingsStatus({ ...base, count: undefined })).toBe('fetching')
  })
  it('reads an empty list against the balance', () => {
    expect(holdingsStatus(base)).toBe('missing')
    expect(holdingsStatus({ ...base, isNew: true })).toBe('loading')
    // Emptied out and closed: nothing is missing, and its past still belongs in the chart.
    expect(holdingsStatus({ ...base, balance: 0 })).toBe('ready')
    expect(holdingsStatus({ ...base, count: 3 })).toBe('ready')
  })
  it('knows a bank connection on a ToFi plan never brings holdings', () => {
    expect(holdingsStatus({ ...base, isBankConnection: true, isNew: true })).toBe('bank-only')
    expect(holdingsStatus({ ...base, isBankConnection: true, balance: 0 })).toBe('ready')
    expect(holdingsMessage('bank-only')).toContain('Connect investments')
  })
  it('tells a failure that will pass from one that needs the user', () => {
    const failed = { ...base, count: undefined, failed: true }
    expect(holdingsStatus(failed)).toBe('failed')
    expect(holdingsStatus({ ...failed, isNew: true })).toBe('loading')
    expect(holdingsStatus({ ...failed, errorCode: 'PRODUCT_NOT_READY' })).toBe('loading')
    expect(holdingsStatus({ ...failed, isNew: true, errorCode: 'ADDITIONAL_CONSENT_REQUIRED' })).toBe('relink')
    expect(holdingsStatus({ ...failed, isNew: true, errorCode: 'PRODUCTS_NOT_SUPPORTED' })).toBe('failed')
  })
  it('keeps showing holdings it has when a later check fails', () => {
    expect(holdingsStatus({ ...base, count: 3, failed: true })).toBe('ready')
  })
})

describe('tradesStatus', () => {
  const base = { dates: ['2026-08-01', '2025-03-01'], failed: false, errorCode: undefined, incomplete: false, isNew: false, today: TODAY }

  it('is ready once history reaches past the last month', () => {
    expect(tradesStatus(base)).toBe('ready')
    expect(tradesStatus({ ...base, isNew: true })).toBe('ready')
  })
  it('treats recent-only trades on a new connection as still loading', () => {
    expect(tradesStatus({ ...base, dates: ['2026-08-01'], isNew: true })).toBe('loading')
    expect(tradesStatus({ ...base, dates: [], isNew: true })).toBe('loading')
    expect(tradesStatus({ ...base, dates: ['2026-08-01'] })).toBe('ready')
  })
  it('separates none, missing some, and not available', () => {
    expect(tradesStatus({ ...base, dates: [] })).toBe('none')
    expect(tradesStatus({ ...base, incomplete: true })).toBe('incomplete')
    expect(tradesStatus({ ...base, dates: undefined, failed: true })).toBe('unavailable')
    expect(tradesStatus({ ...base, dates: undefined, failed: true, errorCode: 'PRODUCT_NOT_READY' })).toBe('loading')
    expect(tradesStatus({ ...base, dates: undefined })).toBe('fetching')
  })
})

describe('recheckInterval', () => {
  it('asks again only while a new connection is still loading', () => {
    expect(recheckInterval('loading', JUST_NOW, NOW)).toBe(RECHECK_MS)
    expect(recheckInterval('ready', JUST_NOW, NOW)).toBe(false)
    expect(recheckInterval('loading', LAST_WEEK, NOW)).toBe(false)
  })
})

describe('shouldReloadInvestments', () => {
  it('ignores a repeat pull within half a minute', () => {
    expect(shouldReloadInvestments(null, NOW)).toBe(true)
    expect(shouldReloadInvestments(NOW - 29_000, NOW)).toBe(false)
    expect(shouldReloadInvestments(NOW - 30_000, NOW)).toBe(true)
  })
})

describe('several accounts together', () => {
  it('says the thing most worth knowing', () => {
    expect(worstHoldingsStatus(['missing', 'loading', 'ready'])).toBe('loading')
    expect(worstHoldingsStatus(['missing', 'relink'])).toBe('relink')
    expect(worstHoldingsStatus([])).toBe('ready')
    expect(combineTradesStatus(['ready', 'incomplete', 'loading'])).toBe('loading')
    expect(combineTradesStatus(['ready', 'none', 'unavailable'])).toBe('unavailable')
    expect(combineTradesStatus(['ready'])).toBe('ready')
  })
})

describe('what the user is told', () => {
  it('has words for every gap and none when there is nothing to say', () => {
    expect(holdingsMessage('loading')).toMatch(/still loading/i)
    expect(holdingsMessage('relink')).toMatch(/Settings → Institutions/)
    expect(holdingsMessage('missing')).toMatch(/hasn’t shared/)
    expect(tradesNote('ready', false)).toBeNull()
    expect(tradesNote('fetching', false)).toBeNull()
    expect(tradesNote('loading', false)).toMatch(/still loading/i)
    expect(tradesNote('incomplete', false)).toMatch(/may be off/)
    expect(tradesNote('unavailable', true)).toMatch(/some of these accounts/)
  })
  it('names the one account left out of the chart, or counts several', () => {
    expect(chartOmissionNote([])).toBeNull()
    expect(chartOmissionNote([{ name: 'Roth IRA', status: 'loading' }])).toBe(
      'Roth IRA isn’t in this chart yet. Its holdings are still loading.',
    )
    expect(chartOmissionNote([{ name: 'Roth IRA', status: 'missing' }])).toBe(
      'Roth IRA isn’t in this chart because its holdings aren’t available.',
    )
    expect(chartOmissionNote([{ name: 'A', status: 'missing' }, { name: 'B', status: 'failed' }])).toBe(
      '2 accounts aren’t in this chart because their holdings aren’t available.',
    )
  })
})
